/**
 * ARCANA RTX — Dual-Source PBR Texture Factory for Cards, Velvet & Antique Walnut
 * 1. Loads verified disk PBR maps (e.g., Nano Banana 3 / ComfyUI / procedural pilots in /pbr_pilots/)
 *    whenever available for a card or card back.
 * 2. Synthesizes high-resolution 3-map PBR sets (albedo + ORM + OpenGL tangent normal map with
 *    woven 350gsm linen grain & hot-foil embossing bevel) on the fly for cards awaiting AI art.
 * 3. Generates tactile velvet tablecloth & carved walnut wood PBR textures.
 */
import * as THREE from 'three/webgpu';
import type { OfficialCardEntry } from '../data/schema.ts';

export interface CardPBRTextureSet {
  albedo: THREE.Texture;
  normal: THREE.Texture;
  orm: THREE.Texture; // R=AO, G=Roughness, B=Metalness
}

const PLANET_PALETTES: Record<string, { glyph: string; accent: string; tint: string }> = {
  Soleil: { glyph: '☉', accent: '#9E4C04', tint: '#DCC18A' },
  Lune: { glyph: '☽', accent: '#1B3A6B', tint: '#C2CEDE' },
  Mercure: { glyph: '☿', accent: '#125448', tint: '#BFD6CC' },
  Vénus: { glyph: '♀', accent: '#7D193B', tint: '#DEC0C9' },
  Mars: { glyph: '♂', accent: '#7E1610', tint: '#DFBEB5' },
  Jupiter: { glyph: '♃', accent: '#332075', tint: '#C9C0DE' },
  Saturne: { glyph: '♄', accent: '#232B3A', tint: '#C2C8D1' },
  'Hors-Série': { glyph: '✦', accent: '#6B430C', tint: '#D7C398' },
};

const textureLoader = new THREE.TextureLoader();

function configureTexture(tex: THREE.Texture, isColor: boolean, anisotropy = 8): THREE.Texture {
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  // CRITICAL for Three.js WebGPU: only mark needsUpdate when image is actually populated!
  if (tex.image) {
    tex.needsUpdate = true;
  }
  return tex;
}

/**
 * Asynchronously loads a real disk-backed 3-map PBR set (albedo + normal + ORM) from publicDir (/pbr_pilots/...).
 * Awaits full image decode so WebGPURenderer never encounters a null-image texture.
 */
export async function loadDiskPBRSetAsync(baseUrlPrefix: string): Promise<CardPBRTextureSet> {
  const [albedo, normal, orm] = await Promise.all([
    textureLoader.loadAsync(`${baseUrlPrefix}_albedo.png`),
    textureLoader.loadAsync(`${baseUrlPrefix}_normal.png`),
    textureLoader.loadAsync(`${baseUrlPrefix}_orm.png`),
  ]);
  return {
    albedo: configureTexture(albedo, true),
    normal: configureTexture(normal, false),
    orm: configureTexture(orm, false),
  };
}

/**
 * Draws an ornate 19th-century symbolic emblem tailored to each Belline card's planet & polarity.
 */
function drawSymbolicCenterpiece(
  ctx: CanvasRenderingContext2D,
  foilCtx: CanvasRenderingContext2D,
  card: OfficialCardEntry,
  cx: number,
  cy: number,
  accent: string,
): void {
  const gold = '#D8A234';
  const brightGold = '#F4D278';
  const ink = '#191008';

  // Rich hand-tinted 19th-century medallion halo
  const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 195);
  grad.addColorStop(0, `${accent}78`);
  grad.addColorStop(0.65, `${accent}34`);
  grad.addColorStop(1, `${accent}00`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, 195, 0, Math.PI * 2);
  ctx.fill();

  // Bold engraved outer copperplate frame + gold foil celestial rings
  ctx.strokeStyle = ink;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, 158, 0, Math.PI * 2);
  ctx.stroke();

  for (const target of [ctx, foilCtx]) {
    const isFoil = target === foilCtx;
    target.strokeStyle = isFoil ? '#FFFFFF' : gold;
    target.lineWidth = isFoil ? 6 : 5;
    target.beginPath();
    target.arc(cx, cy, 150, 0, Math.PI * 2);
    target.stroke();

    target.lineWidth = isFoil ? 3.5 : 3;
    target.beginPath();
    target.arc(cx, cy, 130, 0, Math.PI * 2);
    target.stroke();
  }

  // Radiating fine engraving rays (count & geometry deterministic per card number)
  const num = card.number ?? 0;
  const rays = card.groupOrSuit === 'Soleil' ? 16 : card.groupOrSuit === 'Saturne' ? 8 : 12;
  for (let i = 0; i < rays; i++) {
    const ang = (i * Math.PI * 2) / rays + (num % 5) * 0.08;
    const r0 = 64;
    const r1 = i % 2 === 0 ? 128 : 108;
    const x0 = cx + Math.cos(ang) * r0;
    const y0 = cy + Math.sin(ang) * r0;
    const x1 = cx + Math.cos(ang) * r1;
    const y1 = cy + Math.sin(ang) * r1;

    ctx.strokeStyle = i % 2 === 0 ? ink : accent;
    ctx.lineWidth = i % 2 === 0 ? 4.2 : 2.8;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    if (i % 2 === 0) {
      foilCtx.strokeStyle = '#FFFFFF';
      foilCtx.lineWidth = 3.6;
      foilCtx.beginPath();
      foilCtx.moveTo(x0, y0);
      foilCtx.lineTo(x1, y1);
      foilCtx.stroke();
    }
  }

  // Sacred geometric polygon (sacred seal of the card's planet)
  const sides =
    card.groupOrSuit === 'Soleil' ? 6 :
    card.groupOrSuit === 'Vénus' ? 5 :
    card.groupOrSuit === 'Mars' ? 3 :
    card.groupOrSuit === 'Jupiter' ? 4 :
    card.groupOrSuit === 'Saturne' ? 8 : 6;

  for (const rot of [0, Math.PI / sides]) {
    ctx.strokeStyle = rot === 0 ? ink : accent;
    ctx.lineWidth = rot === 0 ? 4.2 : 3.2;
    ctx.beginPath();
    for (let s = 0; s <= sides; s++) {
      const a = (s * Math.PI * 2) / sides - Math.PI / 2 + rot;
      const px = cx + Math.cos(a) * 90;
      const py = cy + Math.sin(a) * 90;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // Jewel-toned central planetary seal with luminous embossed gold glyph!
  const palette = PLANET_PALETTES[card.groupOrSuit ?? 'Hors-Série'] ?? PLANET_PALETTES['Hors-Série'];
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 64, 0, Math.PI * 2);
  ctx.stroke();

  for (const target of [ctx, foilCtx]) {
    const isFoil = target === foilCtx;
    target.strokeStyle = isFoil ? '#FFFFFF' : brightGold;
    target.lineWidth = isFoil ? 5 : 4;
    target.beginPath();
    target.arc(cx, cy, 58, 0, Math.PI * 2);
    target.stroke();

    target.fillStyle = isFoil ? '#FFFFFF' : brightGold;
    target.font = '700 72px Georgia, "Times New Roman", serif';
    target.textAlign = 'center';
    target.textBaseline = 'middle';
    target.fillText(palette.glyph, cx, cy + 4);
  }

  // Subtitle keyword ribbon inside the central scene
  const kw = card.meanings.upright.keywords.slice(0, 2).join(' · ').toUpperCase();
  ctx.fillStyle = '#18100A';
  ctx.font = '700 22px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.fillText(kw, cx, cy + 206);
}

/**
 * Generates a full 3-map PBR set (albedo + ORM + normal) for any Belline card.
 * Uses preloaded disk PBR set when provided (e.g., La Carte Bleue or Nano Banana 3 cards).
 */
export function buildBellineCardTextures(card: OfficialCardEntry, preloadedOverrides?: ReadonlyMap<string, CardPBRTextureSet>): CardPBRTextureSet;
export function buildBellineCardTextures(card: OfficialCardEntry, preloadedOverrides: undefined, flatOnly: true): HTMLCanvasElement;
export function buildBellineCardTextures(
  card: OfficialCardEntry,
  preloadedOverrides?: ReadonlyMap<string, CardPBRTextureSet>,
  flatOnly = false,
): CardPBRTextureSet | HTMLCanvasElement {
  const override = preloadedOverrides?.get(card.id);
  if (override && !flatOnly) {
    return override;
  }

  const W = 512;
  const H = 866; // Exact 29:49 Belline physical proportion
  const palette = PLANET_PALETTES[card.groupOrSuit ?? 'Hors-Série'] ?? PLANET_PALETTES['Hors-Série'];
  const gold = '#C28A20'; // Deep antique burnished gold -> strong visual contrast on vellum under bright WebGPU sunlight!
  const ink = '#18100A';

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = W;
  albedoCanvas.height = H;
  const ctx = albedoCanvas.getContext('2d')!;

  const foilCanvas = document.createElement('canvas');
  foilCanvas.width = W;
  foilCanvas.height = H;
  const foilCtx = foilCanvas.getContext('2d')!;
  foilCtx.fillStyle = '#000000';
  foilCtx.fillRect(0, 0, W, H);

  // 1. Aged cream cotton parchment base with subtle linen tone
  ctx.fillStyle = palette.tint;
  ctx.fillRect(0, 0, W, H);

  // Subtle parchment warm edge aging (never glossy)
  const vig = ctx.createRadialGradient(W / 2, H / 2, W * 0.25, W / 2, H / 2, H * 0.62);
  vig.addColorStop(0, 'rgba(255, 250, 238, 0.28)');
  vig.addColorStop(1, 'rgba(130, 102, 68, 0.22)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // 2. Ornate 19th-century double gold-leaf border + bold dark copperplate hairline for crisp distance readability
  const m = 24;
  ctx.strokeStyle = 'rgba(24, 16, 10, 0.72)';
  ctx.lineWidth = 8;
  ctx.strokeRect(m, m, W - 2 * m, H - 2 * m);
  for (const target of [ctx, foilCtx]) {
    const isFoil = target === foilCtx;
    target.strokeStyle = isFoil ? '#FFFFFF' : gold;
    target.lineWidth = isFoil ? 6 : 5;
    target.strokeRect(m, m, W - 2 * m, H - 2 * m);
    target.lineWidth = isFoil ? 3 : 2.5;
    target.strokeRect(m + 10, m + 10, W - 2 * (m + 10), H - 2 * (m + 10));

    // Corner floral rosettes
    const corners = [
      [m + 22, m + 22],
      [W - m - 22, m + 22],
      [m + 22, H - m - 22],
      [W - m - 22, H - m - 22],
    ];
    for (const [qx, qy] of corners) {
      target.beginPath();
      target.arc(qx, qy, 9, 0, Math.PI * 2);
      target.stroke();
    }
  }

  // 3. Top-left circular medallion: exact Arabic number (1..52)
  const rMed = 36;
  const medY = m + 56;
  const leftX = m + 58;
  const rightX = W - m - 58;

  for (const target of [ctx, foilCtx]) {
    const isFoil = target === foilCtx;
    target.strokeStyle = isFoil ? '#FFFFFF' : gold;
    target.lineWidth = isFoil ? 4 : 3;
    target.beginPath();
    target.arc(leftX, medY, rMed, 0, Math.PI * 2);
    target.stroke();
  }
  ctx.fillStyle = ink;
  ctx.font = '700 32px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(card.displayNumeral, leftX, medY + 2);

  // 4. Top-right circular medallion: exact planetary glyph (empty for Hors-Série 1-3)
  if (card.category === 'planet') {
    for (const target of [ctx, foilCtx]) {
      const isFoil = target === foilCtx;
      target.strokeStyle = isFoil ? '#FFFFFF' : gold;
      target.lineWidth = isFoil ? 4 : 3;
      target.beginPath();
      target.arc(rightX, medY, rMed, 0, Math.PI * 2);
      target.stroke();

      target.fillStyle = isFoil ? '#FFFFFF' : gold;
      target.font = '700 36px Georgia, "Times New Roman", serif';
      target.textAlign = 'center';
      target.textBaseline = 'middle';
      target.fillText(palette.glyph, rightX, medY + 2);
    }
  }

  // Planet name subtle top inscription
  ctx.fillStyle = `${ink}AA`;
  ctx.font = '600 14px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.fillText((card.groupOrSuit ?? 'HORS-SÉRIE').toUpperCase(), W / 2, medY);

  // 5. Symbolic engraved centerpiece
  drawSymbolicCenterpiece(ctx, foilCtx, card, W / 2, H * 0.47, palette.accent);

  // 6. Bottom engraved dark-walnut cartouche with gleaming gold Didot serif capitals (100% readable from afar!)
  const botH = 84;
  const botY = H - m - botH - 16;
  ctx.fillStyle = '#1E140B';
  ctx.fillRect(m + 20, botY, W - 2 * (m + 20), botH);

  for (const target of [ctx, foilCtx]) {
    const isFoil = target === foilCtx;
    target.strokeStyle = isFoil ? '#FFFFFF' : '#E8C05A';
    target.lineWidth = isFoil ? 4 : 3.2;
    target.strokeRect(m + 20, botY, W - 2 * (m + 20), botH);
  }

  ctx.fillStyle = '#F7DF9A';
  const title = card.nameFr.toUpperCase();
  ctx.font = title.length > 15
    ? '700 25px Georgia, "Times New Roman", serif'
    : '700 32px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, W / 2, botY + botH / 2 + 2);

  if(flatOnly)return albedoCanvas;

  // 7. Derive ORM (R=AO, G=Roughness, B=Metalness) & Embossed Normal Map from foil + linen grain
  const foilImg = foilCtx.getImageData(0, 0, W, H).data;
  const ormCanvas = document.createElement('canvas');
  ormCanvas.width = W;
  ormCanvas.height = H;
  const ormCtx = ormCanvas.getContext('2d')!;
  const ormImg = ormCtx.createImageData(W, H);

  const normCanvas = document.createElement('canvas');
  normCanvas.width = W;
  normCanvas.height = H;
  const normCtx = normCanvas.getContext('2d')!;
  const normImg = normCtx.createImageData(W, H);

  const heightBuf = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const mVal = foilImg[i * 4] / 255;
      // Woven 350gsm linen grain
      const grain = (Math.sin(x * 1.4) * Math.cos(y * 1.4)) * 0.5 + 0.5;
      const rough = Math.max(0.09, Math.min(0.88, (0.76 + (grain - 0.5) * 0.08) * (1 - mVal) + 0.11 * mVal));
      const ao = 1.0 - (1 - grain) * 0.06;

      ormImg.data[i * 4] = Math.round(ao * 255);        // R: AO
      ormImg.data[i * 4 + 1] = Math.round(rough * 255); // G: Roughness
      ormImg.data[i * 4 + 2] = Math.round(mVal * 255);  // B: Metalness
      ormImg.data[i * 4 + 3] = 255;

      heightBuf[i] = grain * 0.07 * (1 - mVal * 0.7) + mVal * 0.72;
    }
  }
  ormCtx.putImageData(ormImg, 0, 0);

  // Tangent-space OpenGL (+Y up) normal map via central differences
  const strength = 2.8;
  for (let y = 0; y < H; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < H - 1 ? y + 1 : H - 1;
    for (let x = 0; x < W; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < W - 1 ? x + 1 : W - 1;

      const dX = heightBuf[y * W + xp] - heightBuf[y * W + xm];
      const dY = heightBuf[yp * W + x] - heightBuf[ym * W + x];
      let nx = -dX * strength;
      let ny = dY * strength;
      let nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;

      const idx = (y * W + x) * 4;
      normImg.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      normImg.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normImg.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normImg.data[idx + 3] = 255;
    }
  }
  normCtx.putImageData(normImg, 0, 0);

  return {
    albedo: configureTexture(new THREE.CanvasTexture(albedoCanvas), true),
    normal: configureTexture(new THREE.CanvasTexture(normCanvas), false),
    orm: configureTexture(new THREE.CanvasTexture(ormCanvas), false),
  };
}

/**
 * Helper to derive ORM + tangent-space embossed normal map from any albedo + foil mask canvases.
 */
function finalizeCanvasPBR(
  albedoCanvas: HTMLCanvasElement,
  foilCanvas: HTMLCanvasElement,
): CardPBRTextureSet {
  const W = albedoCanvas.width;
  const H = albedoCanvas.height;
  const foilImg = foilCanvas.getContext('2d')!.getImageData(0, 0, W, H).data;

  const ormCanvas = document.createElement('canvas');
  ormCanvas.width = W;
  ormCanvas.height = H;
  const ormCtx = ormCanvas.getContext('2d')!;
  const ormImg = ormCtx.createImageData(W, H);

  const normCanvas = document.createElement('canvas');
  normCanvas.width = W;
  normCanvas.height = H;
  const normCtx = normCanvas.getContext('2d')!;
  const normImg = normCtx.createImageData(W, H);
  const heightBuf = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const mVal = foilImg[i * 4] / 255;
      const grain = (Math.sin(x * 1.4) * Math.cos(y * 1.4)) * 0.5 + 0.5;
      const rough = Math.max(0.09, Math.min(0.88, (0.76 + (grain - 0.5) * 0.08) * (1 - mVal) + 0.11 * mVal));
      const ao = 1.0 - (1 - grain) * 0.06;

      ormImg.data[i * 4] = Math.round(ao * 255);
      ormImg.data[i * 4 + 1] = Math.round(rough * 255);
      ormImg.data[i * 4 + 2] = Math.round(mVal * 255);
      ormImg.data[i * 4 + 3] = 255;
      heightBuf[i] = grain * 0.07 * (1 - mVal * 0.7) + mVal * 0.72;
    }
  }
  ormCtx.putImageData(ormImg, 0, 0);

  const strength = 2.8;
  for (let y = 0; y < H; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y < H - 1 ? y + 1 : H - 1;
    for (let x = 0; x < W; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x < W - 1 ? x + 1 : W - 1;
      const dX = heightBuf[y * W + xp] - heightBuf[y * W + xm];
      const dY = heightBuf[yp * W + x] - heightBuf[ym * W + x];
      let nx = -dX * strength;
      let ny = dY * strength;
      let nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;
      const idx = (y * W + x) * 4;
      normImg.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      normImg.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normImg.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normImg.data[idx + 3] = 255;
    }
  }
  normCtx.putImageData(normImg, 0, 0);

  return {
    albedo: configureTexture(new THREE.CanvasTexture(albedoCanvas), true),
    normal: configureTexture(new THREE.CanvasTexture(normCanvas), false),
    orm: configureTexture(new THREE.CanvasTexture(ormCanvas), false),
  };
}

/**
 * Generates an authentic 19th-century Biedermeier Petit Lenormand card PBR set
 * complete with exact French playing-card miniature inset (6 to Ace ♥♦♠♣).
 */
function buildLenormandCardTextures(card: OfficialCardEntry): CardPBRTextureSet;
function buildLenormandCardTextures(card: OfficialCardEntry, flatOnly: true): HTMLCanvasElement;
function buildLenormandCardTextures(card: OfficialCardEntry, flatOnly = false): CardPBRTextureSet | HTMLCanvasElement {
  const W = 512;
  const H = 814; // Exact 56:89 Lenormand physical ratio
  const gold = '#DEC06C';
  const ink = '#1F1A17';

  const alb = document.createElement('canvas');
  alb.width = W;
  alb.height = H;
  const ctx = alb.getContext('2d')!;

  const foil = document.createElement('canvas');
  foil.width = W;
  foil.height = H;
  const fCtx = foil.getContext('2d')!;
  fCtx.fillStyle = '#000000';
  fCtx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#F4ECD8';
  ctx.fillRect(0, 0, W, H);

  const m = 22;
  for (const t of [ctx, fCtx]) {
    const isF = t === fCtx;
    t.strokeStyle = isF ? '#FFFFFF' : gold;
    t.lineWidth = isF ? 5 : 4;
    t.strokeRect(m, m, W - 2 * m, H - 2 * m);
    t.lineWidth = isF ? 2.2 : 1.8;
    t.strokeRect(m + 9, m + 9, W - 2 * (m + 9), H - 2 * (m + 9));
  }

  // Top-left card number (1..36)
  ctx.fillStyle = ink;
  ctx.font = '700 34px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(card.displayNumeral, m + 28, m + 56);

  // Top-right authentic French playing-card miniature inset!
  if (card.playingCardInset) {
    const suitMap: Record<string, { sym: string; col: string }> = {
      Coeur: { sym: '♥', col: '#A81E24' },
      Carreau: { sym: '♦', col: '#A81E24' },
      Pique: { sym: '♠', col: '#181820' },
      Trèfle: { sym: '♣', col: '#181820' },
    };
    const info = suitMap[card.playingCardInset.suit];
    const bx = W - m - 108;
    const by = m + 22;
    ctx.fillStyle = '#FCF8EE';
    ctx.fillRect(bx, by, 84, 110);
    for (const t of [ctx, fCtx]) {
      t.strokeStyle = t === fCtx ? '#FFFFFF' : gold;
      t.lineWidth = 2.4;
      t.strokeRect(bx, by, 84, 110);
    }
    ctx.fillStyle = info.col;
    ctx.font = '700 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(card.playingCardInset.rank, bx + 42, by + 34);
    ctx.font = '400 44px Georgia, serif';
    ctx.fillText(info.sym, bx + 42, by + 78);
  }

  // Central parlor cameo medallion
  const cx = W / 2;
  const cy = H * 0.49;
  const tintByPol: Record<string, string> = {
    très_favorable: '#C88D22',
    favorable: '#2E6E58',
    neutre: '#3F5C86',
    défi: '#8A4E2A',
    difficile: '#5A3044',
  };
  const accent = tintByPol[card.correspondences.polarity] ?? '#2E6E58';

  const rad = ctx.createRadialGradient(cx, cy, 16, cx, cy, 168);
  rad.addColorStop(0, `${accent}30`);
  rad.addColorStop(1, `${accent}00`);
  ctx.fillStyle = rad;
  ctx.beginPath();
  ctx.arc(cx, cy, 168, 0, Math.PI * 2);
  ctx.fill();

  for (const t of [ctx, fCtx]) {
    t.strokeStyle = t === fCtx ? '#FFFFFF' : gold;
    t.lineWidth = t === fCtx ? 4 : 3;
    t.beginPath();
    t.ellipse(cx, cy, 136, 166, 0, 0, Math.PI * 2);
    t.stroke();
  }

  ctx.fillStyle = accent;
  ctx.font = '700 58px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`M${card.displayNumeral}`, cx, cy - 18);

  ctx.fillStyle = ink;
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText(card.meanings.upright.keywords.slice(0, 2).join(' · '), cx, cy + 52);

  // Bottom French title ribbon
  const botH = 68;
  const botY = H - m - botH - 18;
  ctx.fillStyle = 'rgba(250, 244, 228, 0.9)';
  ctx.fillRect(m + 24, botY, W - 2 * (m + 24), botH);
  for (const t of [ctx, fCtx]) {
    t.strokeStyle = t === fCtx ? '#FFFFFF' : gold;
    t.lineWidth = 2.6;
    t.strokeRect(m + 24, botY, W - 2 * (m + 24), botH);
  }
  ctx.fillStyle = ink;
  ctx.font = '700 28px Georgia, serif';
  ctx.fillText(card.nameFr.toUpperCase(), W / 2, botY + botH / 2 + 2);

  return flatOnly?alb:finalizeCanvasPBR(alb, foil);
}

/**
 * Generates an authentic 17th-century French woodcut Tarot de Marseille Major Arcanum PBR set
 * (empty top cartouche for Le Mat, empty bottom banner for Arcane XIII!).
 */
function buildMarseilleCardTextures(card: OfficialCardEntry): CardPBRTextureSet;
function buildMarseilleCardTextures(card: OfficialCardEntry, flatOnly: true): HTMLCanvasElement;
function buildMarseilleCardTextures(card: OfficialCardEntry, flatOnly = false): CardPBRTextureSet | HTMLCanvasElement {
  const W = 512;
  const H = 930; // Exact 11:20 Tarot de Marseille ratio
  const gold = '#E5C158';
  const ink = '#171412';

  const alb = document.createElement('canvas');
  alb.width = W;
  alb.height = H;
  const ctx = alb.getContext('2d')!;

  const foil = document.createElement('canvas');
  foil.width = W;
  foil.height = H;
  const fCtx = foil.getContext('2d')!;
  fCtx.fillStyle = '#000000';
  fCtx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#F2E8D2';
  ctx.fillRect(0, 0, W, H);

  const m = 24;
  // Woodcut double ink + gold border
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.strokeRect(m, m, W - 2 * m, H - 2 * m);
  for (const t of [ctx, fCtx]) {
    t.strokeStyle = t === fCtx ? '#FFFFFF' : gold;
    t.lineWidth = 3;
    t.strokeRect(m + 8, m + 8, W - 2 * (m + 8), H - 2 * (m + 8));
  }

  // Top cartouche (EMPTY for Le Mat!)
  const topH = 72;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.5;
  ctx.strokeRect(m + 8, m + 8, W - 2 * (m + 8), topH);
  if (card.displayNumeral) {
    ctx.fillStyle = ink;
    ctx.font = '700 38px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(card.displayNumeral, W / 2, m + 8 + topH / 2 + 2);
  }

  // Historic primary pigment woodcut arch centerpiece (Vermilion, Prussian blue, Ochre gold)
  const cx = W / 2;
  const cy = H * 0.49;
  const elColor: Record<string, string> = {
    Feu: '#C42E22',
    Eau: '#1C4B82',
    Air: '#D9A42E',
    Terre: '#2D6B48',
    Éther: '#6C3B7E',
  };
  const primary = elColor[card.correspondences.element ?? 'Feu'] ?? '#C42E22';

  ctx.fillStyle = `${primary}24`;
  ctx.fillRect(m + 26, m + topH + 28, W - 2 * (m + 26), H - topH - 168);

  // Radiating historic woodcut sun/rose medallion
  for (let i = 0; i < 16; i++) {
    const ang = (i * Math.PI * 2) / 16;
    const isGoldRay = i % 2 === 0;
    const r0 = 72;
    const r1 = isGoldRay ? 172 : 146;
    const x0 = cx + Math.cos(ang) * r0;
    const y0 = cy + Math.sin(ang) * r0;
    const x1 = cx + Math.cos(ang) * r1;
    const y1 = cy + Math.sin(ang) * r1;
    ctx.strokeStyle = isGoldRay ? gold : primary;
    ctx.lineWidth = isGoldRay ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    if (isGoldRay) {
      fCtx.strokeStyle = '#FFFFFF';
      fCtx.lineWidth = 5;
      fCtx.beginPath();
      fCtx.moveTo(x0, y0);
      fCtx.lineTo(x1, y1);
      fCtx.stroke();
    }
  }

  ctx.fillStyle = '#F2E8D2';
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.stroke();

  for (const t of [ctx, fCtx]) {
    t.strokeStyle = t === fCtx ? '#FFFFFF' : gold;
    t.lineWidth = 4;
    t.beginPath();
    t.arc(cx, cy, 68, 0, Math.PI * 2);
    t.stroke();
  }

  ctx.fillStyle = primary;
  ctx.font = '700 48px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(card.displayNumeral || 'MAT', cx, cy + 2);

  ctx.fillStyle = ink;
  ctx.font = 'italic 18px Georgia, serif';
  ctx.fillText(card.meanings.upright.keywords.slice(0, 2).join(' · ').toUpperCase(), cx, cy + 215);

  // Bottom title cartouche (authentically EMPTY for Arcane XIII Sans Nom!)
  const botH = 82;
  const botY = H - m - botH - 8;
  ctx.fillStyle = '#F2E8D2';
  ctx.fillRect(m + 8, botY, W - 2 * (m + 8), botH);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.5;
  ctx.strokeRect(m + 8, botY, W - 2 * (m + 8), botH);

  if (card.nameOriginal !== '') {
    ctx.fillStyle = ink;
    const title = card.nameFr.toUpperCase();
    ctx.font = title.length > 14 ? '700 25px Georgia, serif' : '700 32px Georgia, serif';
    ctx.fillText(title, W / 2, botY + botH / 2 + 2);
  }

  return flatOnly?alb:finalizeCanvasPBR(alb, foil);
}

/**
 * Generates authentic deck-specific card back PBR textures (Marseille indigo domino-rosette
 * & Lenormand Viennese burgundy damask).
 */
export function buildProceduralDeckBack(deckId: 'marseille' | 'lenormand' | 'belline'): CardPBRTextureSet;
export function buildProceduralDeckBack(deckId: 'marseille' | 'lenormand' | 'belline', flatOnly: true): HTMLCanvasElement;
export function buildProceduralDeckBack(deckId: 'marseille' | 'lenormand' | 'belline',flatOnly=false): CardPBRTextureSet | HTMLCanvasElement {
  const W = 512;
  const H = deckId === 'marseille' ? 930 : 814;
  const bg = deckId === 'belline' ? '#102731' : deckId === 'marseille' ? '#141D38' : '#4D1522';
  const gold = deckId === 'marseille' ? '#E5C158' : '#DEC06C';

  const alb = document.createElement('canvas');
  alb.width = W;
  alb.height = H;
  const ctx = alb.getContext('2d')!;
  const foil = document.createElement('canvas');
  foil.width = W;
  foil.height = H;
  const fCtx = foil.getContext('2d')!;
  fCtx.fillStyle = '#000000';
  fCtx.fillRect(0, 0, W, H);

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const m = 24;
  for (const t of [ctx, fCtx]) {
    const isF = t === fCtx;
    t.strokeStyle = isF ? '#FFFFFF' : gold;
    t.lineWidth = 4;
    t.strokeRect(m, m, W - 2 * m, H - 2 * m);
    t.lineWidth = 2;
    t.strokeRect(m + 10, m + 10, W - 2 * (m + 10), H - 2 * (m + 10));

    if (deckId === 'belline') {
      t.save();
      t.translate(W/2,H/2);
      for(const r of [155,181]) {
        t.beginPath(); t.arc(0,0,r,0,Math.PI*2); t.stroke();
      }
      t.fillStyle = isF ? 'white' : '#f4cc85';
      for(let i=0;i<8;i++){
        t.rotate(Math.PI/4);
        const size = i%2===0 ? 11 : 4;
        t.fillRect(-size,-169,size*2,3);
        t.fillRect(-1,-168-size,3,size*2);
      }
      t.rotate(.43);
      t.lineWidth=7;
      t.beginPath(); t.moveTo(0,290); t.quadraticCurveTo(-40,10,26,-287); t.stroke();
      for(const side of [-1,1]){
        for(let i=0;i<23;i++){
          const u=i/22, y=195-u*465;
          const x=-13+36*(u-.14)**2;
          const d=side*(8+73*Math.sin(u*Math.PI)**.72)*(i%13===0?.81:1);
          t.lineWidth=4;
          t.beginPath(); t.moveTo(x,y);
          t.quadraticCurveTo(x+d*.85,y-23,x+d,y-40-35*Math.sin(u*Math.PI)); t.stroke();
        }
      }
      t.restore();
      continue;
    }
    // Symmetrical floral/geometric lattice
    const step = 64;
    t.lineWidth = 1.6;
    for (let y = m + 42; y < H - m - 24; y += step) {
      for (let x = m + 42; x < W - m - 24; x += step) {
        t.beginPath();
        t.arc(x, y, 20, 0, Math.PI * 2);
        t.stroke();
        t.beginPath();
        t.moveTo(x - 14, y);
        t.lineTo(x + 14, y);
        t.moveTo(x, y - 14);
        t.lineTo(x, y + 14);
        t.stroke();
      }
    }

    // Central medallion rosette
    t.lineWidth = 3.5;
    t.beginPath();
    t.arc(W / 2, H / 2, 92, 0, Math.PI * 2);
    t.stroke();
    t.beginPath();
    t.arc(W / 2, H / 2, 68, 0, Math.PI * 2);
    t.stroke();
  }

  return flatOnly?alb:finalizeCanvasPBR(alb, foil);
}

/**
 * Universal dispatcher building/fetching PBR maps for any of our official decks.
 */
export function buildDeckCardTextures(
  card: OfficialCardEntry,
  preloadedOverrides?: ReadonlyMap<string, CardPBRTextureSet>,
): CardPBRTextureSet {
  const override = preloadedOverrides?.get(card.id);
  if (override) return override;
  if (card.deckId === 'lenormand') return buildLenormandCardTextures(card);
  if (card.deckId === 'marseille') return buildMarseilleCardTextures(card);
  return buildBellineCardTextures(card, preloadedOverrides);
}

/** Reuse the exact procedural card artwork without deriving GPU material maps. */
export function buildFlatCardFace(card:OfficialCardEntry):HTMLCanvasElement{
  if(card.deckId==='lenormand')return buildLenormandCardTextures(card,true);
  if(card.deckId==='marseille')return buildMarseilleCardTextures(card,true);
  return buildBellineCardTextures(card,undefined,true);
}

/**
 * Generates deep enchanted forest-moss botanical embroidered velvet tablecloth textures (albedo + woven normal).
 * Rich dark woodland emerald-moss base with antique gold fern & lunar-phase embroidery — warm, organic,
 * and high-contrast beneath gold-foiled Tarot & Oracle cards!
 */
export function buildVelvetTableclothTextures(): { albedo: THREE.Texture; normal: THREE.Texture } {
  const S = 1024;
  const alb = document.createElement('canvas');
  alb.width = S;
  alb.height = S;
  const ctx = alb.getContext('2d')!;

  // Rich sunlit woodland moss-emerald velvet radial gradient (warm cozy herbalist aesthetic)
  const grad = ctx.createRadialGradient(S / 2, S / 2, 40, S / 2, S / 2, S * 0.5);
  grad.addColorStop(0, '#1B3120');
  grad.addColorStop(0.65, '#132418');
  grad.addColorStop(1, '#0B160E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Fine antique gold botanical compass & lunar-phase embroidery rings
  ctx.strokeStyle = 'rgba(226, 190, 96, 0.38)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S * 0.43, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(226, 190, 96, 0.24)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S * 0.408, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S * 0.24, 0, Math.PI * 2);
  ctx.stroke();

  // 12 botanical leaf-and-star divisions around the golden border
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    const x0 = S / 2 + Math.cos(a) * S * 0.408;
    const y0 = S / 2 + Math.sin(a) * S * 0.408;
    const x1 = S / 2 + Math.cos(a) * S * 0.43;
    const y1 = S / 2 + Math.sin(a) * S * 0.43;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Small embroidered golden botanical leaf buds flanking each mark
    ctx.save();
    ctx.translate(S / 2 + Math.cos(a + 0.13) * S * 0.419, S / 2 + Math.sin(a + 0.13) * S * 0.419);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = 'rgba(226, 190, 96, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Velvet micro-weave normal map
  const norm = document.createElement('canvas');
  norm.width = 256;
  norm.height = 256;
  const nCtx = norm.getContext('2d')!;
  const nImg = nCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4;
      const nx = Math.sin(x * 1.9 + Math.cos(y * 0.7)) * 0.22;
      const ny = Math.cos(y * 1.9 + Math.sin(x * 0.7)) * 0.22;
      nImg.data[i] = Math.round((nx * 0.5 + 0.5) * 255);
      nImg.data[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nImg.data[i + 2] = 248;
      nImg.data[i + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const normalTex = configureTexture(new THREE.CanvasTexture(norm), false);
  normalTex.wrapS = THREE.RepeatWrapping;
  normalTex.wrapT = THREE.RepeatWrapping;
  normalTex.repeat.set(16, 16);

  return {
    albedo: configureTexture(new THREE.CanvasTexture(alb), true),
    normal: normalTex,
  };
}

/**
 * Generates polished antique French walnut wood grain textures for the octagonal table rim.
 */
export function buildWalnutWoodTextures(): { albedo: THREE.Texture; roughness: THREE.Texture } {
  const S = 512;
  const alb = document.createElement('canvas');
  alb.width = S;
  alb.height = S;
  const ctx = alb.getContext('2d')!;
  const rgh = document.createElement('canvas');
  rgh.width = S;
  rgh.height = S;
  const rCtx = rgh.getContext('2d')!;

  const aImg = ctx.createImageData(S, S);
  const rImg = rCtx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const warp = Math.sin(x * 0.04) * 14 + Math.sin(y * 0.025) * 6;
      const ring = Math.sin((y + warp) * 0.22) * 0.5 + 0.5;
      const fine = Math.sin(x * 0.9 + y * 0.12) * 0.5 + 0.5;
      const g = ring * 0.72 + fine * 0.28;

      const i = (y * S + x) * 4;
      // Rich warm aged woodland oak (golden honey-chestnut bark tones matching the witch cabin!)
      aImg.data[i] = Math.round(62 + g * 58);
      aImg.data[i + 1] = Math.round(39 + g * 38);
      aImg.data[i + 2] = Math.round(22 + g * 20);
      aImg.data[i + 3] = 255;

      // Hand-oiled natural rustic oak (warm satin sheen ~0.34..0.52)
      const rv = Math.round((0.34 + (1 - g) * 0.20) * 255);
      rImg.data[i] = rv;
      rImg.data[i + 1] = rv;
      rImg.data[i + 2] = rv;
      rImg.data[i + 3] = 255;
    }
  }
  ctx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const albedo = configureTexture(new THREE.CanvasTexture(alb), true);
  const roughness = configureTexture(new THREE.CanvasTexture(rgh), false);
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(3, 3);
  roughness.repeat.set(3, 3);
  return { albedo, roughness };
}

/** Shared Canvas2D artwork. No Three.js or GPU dependency. */
import type { OfficialCardEntry } from '../data/schema.ts';

export interface CardCanvases { albedo: HTMLCanvasElement; foil: HTMLCanvasElement }
export type RenderedDeckId = 'belline' | 'marseille' | 'lenormand';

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

function drawBelline(card: OfficialCardEntry): CardCanvases {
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

  return {albedo: albedoCanvas, foil: foilCanvas};
}

function drawLenormand(card: OfficialCardEntry): CardCanvases {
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

  return {albedo: alb, foil};
}

function drawMarseille(card: OfficialCardEntry): CardCanvases {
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

  return {albedo: alb, foil};
}

export function drawDeckBack(deckId: RenderedDeckId): CardCanvases {
  const W = 512;
  const H = deckId === 'marseille' ? 930 : deckId==='belline'?865:814;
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

  // The approved cabin concept: aged ink on blue paper, gold-coloured
  // engraving, a diagonal feather and botanical wreath (not shiny foil).
  if(deckId==='belline'){
    ctx.fillStyle='#AA946A';ctx.fillRect(0,0,W,H);
    ctx.fillStyle='#253D48';ctx.fillRect(13,13,W-26,H-26);
    for(const t of [ctx,fCtx]){
      const mask=t===fCtx;
      t.strokeStyle=mask?'#303030':'#AD9566';
      t.fillStyle=mask?'#303030':'#AD9566';
      t.lineWidth=2.3;t.strokeRect(22,22,W-44,H-44);
      t.lineWidth=1;t.strokeRect(30,30,W-60,H-60);
      // A laurel wreath in two asymmetric engraved branches.
      t.save();t.translate(W/2,H/2);
      for(const side of [-1,1]){
        t.lineWidth=2.6;t.beginPath();t.moveTo(side*8,182);
        t.bezierCurveTo(side*205,126,side*217,-112,side*44,-196);t.stroke();
        for(let i=0;i<13;i++){
          const a=.27+i*.199;
          const x=side*158*Math.sin(a),y=188*Math.cos(a)-10;
          for(const d of [-1,1]){
            t.save();t.translate(x,y);t.rotate(side*(a*.62+d*.68));
            t.beginPath();t.moveTo(0,0);t.quadraticCurveTo(d*19,-15,d*9,-34);
            t.quadraticCurveTo(d*-5,-18,0,0);t.stroke();t.restore();
          }
        }
      }
      t.rotate(.59);
      t.lineWidth=3.8;t.beginPath();t.moveTo(-2,159);t.quadraticCurveTo(4,-15,12,-160);t.stroke();
      for(const side of [-1,1]){
        for(let i=0;i<32;i++){
          const u=i/31,y=110-u*265,x=2+10*u;
          const span=(10+61*Math.sin(u*Math.PI)**.78)*(i%9===0?.85:1);
          t.lineWidth=1.55;t.beginPath();t.moveTo(x,y);
          t.quadraticCurveTo(x+side*span*.44,y-7,x+side*span,y-35-9*Math.sin(u*Math.PI));t.stroke();
        }
      }
      t.restore();
    }
    // Printed wear, deliberately stable per texture rebuild. Far smaller
    // than legible details; leaves the motif intact at mobile resolution.
    let seed=68491;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};
    for(let i=0;i<15500;i++){
      const x=rand()*W,y=rand()*H,w=.25+rand()*1.7;
      ctx.fillStyle=i%3===0?'rgba(209,186,128,.15)':'rgba(15,21,24,.13)';
      ctx.fillRect(x,y,w,.40+rand()*1.8);
    }
    for(let i=0;i<180;i++){
      const x=rand()*W,y=rand()*H;
      if(Math.min(x,y,W-x,H-y)<21){ctx.fillStyle='rgba(225,201,156,.22)';ctx.fillRect(x,y,1+rand()*4,1+rand()*3);}
    }
    return {albedo:alb,foil};
  }

  const m = 24;
  for (const t of [ctx, fCtx]) {
    const isF = t === fCtx;
    t.strokeStyle = isF ? '#FFFFFF' : gold;
    t.lineWidth = 4;
    t.strokeRect(m, m, W - 2 * m, H - 2 * m);
    t.lineWidth = 2;
    t.strokeRect(m + 10, m + 10, W - 2 * (m + 10), H - 2 * (m + 10));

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

  return {albedo: alb, foil};
}

export function drawCardFace(card: OfficialCardEntry): CardCanvases {
  if(card.deckId==='lenormand')return drawLenormand(card);
  if(card.deckId==='marseille')return drawMarseille(card);
  return drawBelline(card);
}
export function buildFlatCardFace(card: OfficialCardEntry): HTMLCanvasElement {
  return drawCardFace(card).albedo;
}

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
import { drawCardFace, drawDeckBack, type RenderedDeckId } from './CardCanvasArt.ts';

export interface CardPBRTextureSet {
  albedo: THREE.Texture;
  normal: THREE.Texture;
  orm: THREE.Texture; // R=AO, G=Roughness, B=Metalness
}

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
export async function loadDiskPBRSetAsync(baseUrlPrefix: string, extension: 'png'|'webp' = 'png', materialPrefix = baseUrlPrefix): Promise<CardPBRTextureSet> {
  const results = await Promise.allSettled([
    textureLoader.loadAsync(`${baseUrlPrefix}_albedo.${extension}`),
    textureLoader.loadAsync(`${materialPrefix}_normal.${extension}`),
    textureLoader.loadAsync(`${materialPrefix}_orm.${extension}`),
  ]);
  if(results.some(result=>result.status==='rejected')){
    for(const result of results)if(result.status==='fulfilled')result.value.dispose();
    throw new Error('Incomplete card texture set: '+baseUrlPrefix);
  }
  const [albedo,normal,orm] = results.map(result=>(result as PromiseFulfilledResult<THREE.Texture>).value);
  return {
    albedo: configureTexture(albedo, true),
    normal: configureTexture(normal, false),
    orm: configureTexture(orm, false),
  };
}

/**
 * Helper to derive ORM + tangent-space embossed normal map from any albedo + foil mask canvases.
 */
function finalizeCanvasPBR(
  albedoCanvas: HTMLCanvasElement,
  foilCanvas: HTMLCanvasElement,
  compact = false,
): CardPBRTextureSet {
  // Mobile keeps the full 512px illustration but generates the micro-relief
  // and material channels at half resolution. These do not carry text.
  if(compact){
    const small=document.createElement('canvas');
    small.width=Math.round(foilCanvas.width/2);
    small.height=Math.round(foilCanvas.height/2);
    small.getContext('2d')!.drawImage(foilCanvas,0,0,small.width,small.height);
    foilCanvas=small;
  }
  const W = foilCanvas.width;
  const H = foilCanvas.height;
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

/** Generate physical maps from the same artwork as the lightweight renderer. */
export function buildDeckCardTextures(card: OfficialCardEntry, preloadedOverrides?: ReadonlyMap<string, CardPBRTextureSet>, compact = false): CardPBRTextureSet {
  const override = preloadedOverrides?.get(card.id);
  if (override) return override;
  const {albedo, foil} = drawCardFace(card);
  return finalizeCanvasPBR(albedo, foil, compact);
}

export function buildProceduralDeckBack(deckId: RenderedDeckId, compact = false): CardPBRTextureSet {
  const {albedo, foil} = drawDeckBack(deckId);
  return finalizeCanvasPBR(albedo, foil, compact);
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

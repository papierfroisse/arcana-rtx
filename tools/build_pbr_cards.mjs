/**
 * ARCANA RTX — Action 3: Automated 4-Map PBR Card Extractor & ORM Packer
 * Converts flat orthographic tarot/oracle card PNGs into physically-based maps ready for
 * Three.js r180+ WebGPU MeshPhysicalNodeMaterial:
 *   - albedo.png     : Cleaned sRGB diffuse texture
 *   - metallic.png   : Isolated hot-foil gold / silver metallic mask (0 = paper, 255 = pure foil)
 *   - roughness.png  : Matte woven cardstock (~0.76) vs satin ink (~0.56) vs glossy foil (~0.11)
 *   - normal.png     : Tangent-space OpenGL (+Y up) normal map combining linen paper grain +
 *                      Gaussian-bevelled hot-foil embossing + ink relief
 *   - orm.png        : Channel-packed texture (R = AO, G = Roughness, B = Metalness) for 1-fetch TSL
 * Also emits KTX2 toktx compression commands & manifest_pbr.json.
 *
 * Usage: node tools/build_pbr_cards.mjs [inputDir] [outputDir]
 */
import fs from 'node:fs';
import path from 'node:path';
import { readPng, writePng } from './png_codec.mjs';

const INPUT_DIR = path.resolve(process.argv[2] || path.resolve(import.meta.dirname, '../assets/pilots'));
const OUTPUT_DIR = path.resolve(process.argv[3] || path.resolve(import.meta.dirname, '../assets/pbr_pilots'));

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function rgbToHsv(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 1e-5) {
    if (max === rn) h = 60 * (((gn - bn) / d) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / d + 2);
    else h = 60 * ((rn - gn) / d + 4);
  }
  if (h < 0) h += 360;
  const s = max > 1e-5 ? d / max : 0;
  return [h, s, max];
}

// Fast separable box blur (3 passes approximates Gaussian smoothly)
function blurFloat(src, w, h, radius) {
  if (radius <= 0) return new Float32Array(src);
  const tmp = new Float32Array(w * h);
  const dst = new Float32Array(w * h);
  const win = 2 * radius + 1;

  // Horizontal
  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += src[row + clamp(k, 0, w - 1)];
    }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = sum / win;
      sum -= src[row + clamp(x - radius, 0, w - 1)];
      sum += src[row + clamp(x + radius + 1, 0, w - 1)];
    }
  }
  // Vertical
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) {
      sum += tmp[clamp(k, 0, h - 1) * w + x];
    }
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = sum / win;
      sum -= tmp[clamp(y - radius, 0, h - 1) * w + x];
      sum += tmp[clamp(y + radius + 1, 0, h - 1) * w + x];
    }
  }
  return dst;
}

// Deterministic woven 350gsm linen cardstock micro-grain in [0..1]
function linenPaperGrain(x, y) {
  const warp = Math.sin(x * 1.15) * 0.5 + 0.5;
  const weft = Math.sin(y * 1.15) * 0.5 + 0.5;
  const weave = ((x + y) & 1) ? warp * 0.65 + weft * 0.35 : weft * 0.65 + warp * 0.35;
  // Deterministic hash micro-fiber noise
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  const fiber = ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  return weave * 0.55 + fiber * 0.45;
}

function processCard(filePath, outDir) {
  const baseName = path.basename(filePath, '.png').replace(/_raw$/i, '');
  const isBlueCard = baseName.includes('carte_bleue');
  const { width: w, height: h, data: rgba } = readPng(filePath);
  const total = w * h;

  const albedoRgb = new Uint8Array(total * 3);
  const rawFoil = new Float32Array(total);
  const luma = new Float32Array(total);

  // Pass 1: Extract luminance & detect hot-foil gold / silver-pearlescent regions
  for (let i = 0; i < total; i++) {
    const r = rgba[i * 4];
    const g = rgba[i * 4 + 1];
    const b = rgba[i * 4 + 2];

    albedoRgb[i * 3] = r;
    albedoRgb[i * 3 + 1] = g;
    albedoRgb[i * 3 + 2] = b;

    const yLum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    luma[i] = yLum;

    const [hue, sat, val] = rgbToHsv(r, g, b);

    // Antique / warm gold-leaf detection in HSV space (hue 30°..56°, clear warmth, non-cream saturation)
    let goldScore = 0;
    if (hue >= 28 && hue <= 58 && sat >= 0.30 && sat <= 0.88 && val >= 0.46) {
      const hWeight = 1.0 - Math.min(1.0, Math.abs(hue - 43) / 16);
      const sWeight = clamp((sat - 0.30) / 0.25, 0, 1);
      const vWeight = clamp((val - 0.46) / 0.28, 0, 1);
      goldScore = hWeight * sWeight * vWeight;
    }

    // For La Carte Bleue, also catch subtle silver/pearlescent celestial filigree on deep cobalt
    if (isBlueCard && val >= 0.52 && sat <= 0.42 && (r + g) > b * 1.15) {
      goldScore = Math.max(goldScore, clamp((val - 0.50) * 2.2, 0, 1));
    }

    rawFoil[i] = goldScore;
  }

  // Smooth & sharpen foil mask to remove isolated single-pixel noise while preserving fine filigree
  const foilSmooth = blurFloat(rawFoil, w, h, 1);
  const metallicFloat = new Float32Array(total);
  let foilPixelCount = 0;
  for (let i = 0; i < total; i++) {
    const m = clamp((foilSmooth[i] - 0.22) / 0.38, 0, 1);
    metallicFloat[i] = m;
    if (m > 0.5) foilPixelCount++;
  }

  // Pass 2: Build composite height map for hot-foil embossing + linen grain + ink engraving relief
  const foilBevel = blurFloat(metallicFloat, w, h, 2);
  const heightMap = new Float32Array(total);
  const metallicGray = new Uint8Array(total);
  const roughnessGray = new Uint8Array(total);
  const ormRgb = new Uint8Array(total * 3);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const m = metallicFloat[i];
      const grain = linenPaperGrain(x, y);

      // Roughness: cardstock ~0.76 (+/- grain), ink ~0.58, hot-foil gold ~0.11 (directional micro-brush)
      const paperRough = 0.76 + (grain - 0.5) * 0.09 - (1.0 - luma[i]) * 0.14;
      const foilRough = 0.11 + (grain - 0.5) * 0.04;
      const rough = clamp(paperRough * (1.0 - m) + foilRough * m, 0.08, 0.92);

      // Ambient occlusion: subtle micro-crevice darkening along embossed foil edges & dark linework
      const edgeDelta = Math.abs(m - foilBevel[i]);
      const ao = clamp(1.0 - edgeDelta * 0.45 - (1.0 - grain) * 0.06, 0.65, 1.0);

      // Height: paper grain + strong hot-foil bevel emboss + fine copperplate/woodcut ink relief
      const inkRelief = (1.0 - luma[i]) * 0.16;
      heightMap[i] = grain * 0.08 * (1.0 - m * 0.7) + foilBevel[i] * 0.72 + inkRelief * (1.0 - m);

      const mByte = Math.round(m * 255);
      const rByte = Math.round(rough * 255);
      const aoByte = Math.round(ao * 255);

      metallicGray[i] = mByte;
      roughnessGray[i] = rByte;
      ormRgb[i * 3] = aoByte;    // R: Ambient Occlusion
      ormRgb[i * 3 + 1] = rByte; // G: Roughness
      ormRgb[i * 3 + 2] = mByte; // B: Metalness
    }
  }

  // Pass 3: Compute tangent-space OpenGL (+Y up) Normal Map via Sobel operator
  const normalRgb = new Uint8Array(total * 3);
  const strength = 3.2;

  for (let y = 0; y < h; y++) {
    const ym = clamp(y - 1, 0, h - 1);
    const yp = clamp(y + 1, 0, h - 1);
    for (let x = 0; x < w; x++) {
      const xm = clamp(x - 1, 0, w - 1);
      const xp = clamp(x + 1, 0, w - 1);

      const tl = heightMap[ym * w + xm];
      const tc = heightMap[ym * w + x];
      const tr = heightMap[ym * w + xp];
      const ml = heightMap[y * w + xm];
      const mr = heightMap[y * w + xp];
      const bl = heightMap[yp * w + xm];
      const bc = heightMap[yp * w + x];
      const br = heightMap[yp * w + xp];

      const dX = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
      const dY = (bl + 2 * bc + br) - (tl + 2 * tc + tr);

      // OpenGL tangent-space convention (+X right, +Y up, +Z out of card)
      let nx = -dX * strength;
      let ny = dY * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 3;
      normalRgb[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      normalRgb[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normalRgb[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
    }
  }

  const cardOutDir = path.join(outDir, baseName);
  fs.mkdirSync(cardOutDir, { recursive: true });
  writePng(path.join(cardOutDir, `${baseName}_albedo.png`), w, h, albedoRgb, 'rgb');
  writePng(path.join(cardOutDir, `${baseName}_metallic.png`), w, h, metallicGray, 'gray');
  writePng(path.join(cardOutDir, `${baseName}_roughness.png`), w, h, roughnessGray, 'gray');
  writePng(path.join(cardOutDir, `${baseName}_normal.png`), w, h, normalRgb, 'rgb');
  writePng(path.join(cardOutDir, `${baseName}_orm.png`), w, h, ormRgb, 'rgb');

  const foilCoveragePct = +((foilPixelCount / total) * 100).toFixed(2);
  return {
    cardId: baseName,
    resolution: [w, h],
    foilCoveragePct,
    maps: {
      albedo: `${baseName}/${baseName}_albedo.png`,
      metallic: `${baseName}/${baseName}_metallic.png`,
      roughness: `${baseName}/${baseName}_roughness.png`,
      normal: `${baseName}/${baseName}_normal.png`,
      orm: `${baseName}/${baseName}_orm.png`,
    },
    ktx2Commands: [
      `toktx --t2 --bcmp --clevel 3 --qlevel 220 --genmipmap --assign_oetf srgb ${baseName}_albedo.ktx2 ${baseName}_albedo.png`,
      `toktx --t2 --uastc 2 --zcmp 18 --genmipmap --normal_mode --assign_oetf linear ${baseName}_normal.ktx2 ${baseName}_normal.png`,
      `toktx --t2 --uastc 2 --zcmp 18 --genmipmap --assign_oetf linear ${baseName}_orm.ktx2 ${baseName}_orm.png`,
    ],
  };
}

if (!fs.existsSync(INPUT_DIR)) {
  console.error(`Input directory does not exist: ${INPUT_DIR}`);
  process.exit(1);
}

const files = fs.readdirSync(INPUT_DIR)
  .filter((f) => f.toLowerCase().endsWith('.png'))
  .sort();

if (files.length === 0) {
  console.log(`No PNG files found in ${INPUT_DIR}`);
  process.exit(0);
}

fs.mkdirSync(OUTPUT_DIR, { recursive: true });
const results = [];
for (const file of files) {
  const res = processCard(path.join(INPUT_DIR, file), OUTPUT_DIR);
  results.push(res);
  console.log(`[PBR OK] ${res.cardId} (${res.resolution[0]}x${res.resolution[1]}) — foil coverage: ${res.foilCoveragePct}%`);
}

fs.writeFileSync(
  path.join(OUTPUT_DIR, 'manifest_pbr.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), count: results.length, cards: results }, null, 2),
  'utf8',
);
console.log(`Saved PBR manifest for ${results.length} cards in ${OUTPUT_DIR}`);

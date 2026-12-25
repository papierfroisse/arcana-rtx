/**
 * ARCANA RTX — Action 1: ControlNet Structural Template & Foil Frame Mask Generator
 * Generates exact proportional Canny lineart templates + foil border masks + SVG safe-zone guides
 * for all 6 official decks (Tarot de Marseille, Rider-Waite-Smith, Oracle de Belline,
 * Petit Lenormand, Tarot de Thoth, Oracle Gé).
 */
import fs from 'node:fs';
import path from 'node:path';
import { writePng } from './png_codec.mjs';

const OUT_ROOT = path.resolve(import.meta.dirname, '../assets/templates');

export const DECK_SPECS = [
  {
    id: 'marseille',
    name: 'Tarot de Marseille',
    cards: 78,
    mm: [66, 120],
    width: 1408,
    height: 2560,
    edgeColor: '#C6A253',
    layout: 'marseille',
  },
  {
    id: 'rws',
    name: 'Tarot Rider-Waite-Smith',
    cards: 78,
    mm: [70, 120],
    width: 1496,
    height: 2560,
    edgeColor: '#D4AF37',
    layout: 'rws',
  },
  {
    id: 'belline',
    name: 'Oracle de Belline',
    cards: 53,
    mm: [58, 98],
    width: 1512,
    height: 2560,
    edgeColor: '#E0B84C',
    layout: 'belline',
  },
  {
    id: 'lenormand',
    name: 'Petit Lenormand',
    cards: 36,
    mm: [56, 89],
    width: 1608,
    height: 2560,
    edgeColor: '#D8C89B',
    layout: 'lenormand',
  },
  {
    id: 'thoth',
    name: 'Tarot de Thoth',
    cards: 78,
    mm: [70, 110],
    width: 1632,
    height: 2560,
    edgeColor: '#F2C94C',
    layout: 'thoth',
  },
  {
    id: 'oracle_ge',
    name: 'Oracle Gé',
    cards: 61,
    mm: [60, 95],
    width: 1616,
    height: 2560,
    edgeColor: '#CFA062',
    layout: 'oracle_ge',
  },
];

// Simple anti-aliased rasterizer on 8-bit grayscale buffer
class GrayCanvas {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.buf = new Uint8Array(w * h);
  }
  setMax(x, y, val) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    const idx = iy * this.w + ix;
    if (val > this.buf[idx]) this.buf[idx] = val;
  }
  drawRect(x, y, w, h, thickness = 4, val = 255) {
    const t = Math.max(1, Math.round(thickness));
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = Math.round(x + w);
    const y1 = Math.round(y + h);
    for (let dy = 0; dy < t; dy++) {
      for (let px = x0; px <= x1; px++) {
        this.setMax(px, y0 + dy, val);
        this.setMax(px, y1 - dy, val);
      }
    }
    for (let dx = 0; dx < t; dx++) {
      for (let py = y0; py <= y1; py++) {
        this.setMax(x0 + dx, py, val);
        this.setMax(x1 - dx, py, val);
      }
    }
  }
  drawCircle(cx, cy, r, thickness = 4, val = 255) {
    const rOuter = r + thickness * 0.5;
    const rInner = Math.max(0, r - thickness * 0.5);
    const x0 = Math.max(0, Math.floor(cx - rOuter - 1));
    const x1 = Math.min(this.w - 1, Math.ceil(cx + rOuter + 1));
    const y0 = Math.max(0, Math.floor(cy - rOuter - 1));
    const y1 = Math.min(this.h - 1, Math.ceil(cy + rOuter + 1));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d >= rInner && d <= rOuter) {
          this.setMax(x, y, val);
        }
      }
    }
  }
  drawEllipse(cx, cy, rx, ry, thickness = 4, val = 255) {
    const x0 = Math.max(0, Math.floor(cx - rx - thickness));
    const x1 = Math.min(this.w - 1, Math.ceil(cx + rx + thickness));
    const y0 = Math.max(0, Math.floor(cy - ry - thickness));
    const y1 = Math.min(this.h - 1, Math.ceil(cy + ry + thickness));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        const e = Math.hypot(nx, ny);
        const avgR = (rx + ry) * 0.5;
        const band = (thickness * 0.5) / avgR;
        if (Math.abs(e - 1.0) <= band) {
          this.setMax(x, y, val);
        }
      }
    }
  }
  drawCornerRosettes(x, y, w, h, radius, thickness = 4) {
    const pts = [
      [x + radius * 1.4, y + radius * 1.4],
      [x + w - radius * 1.4, y + radius * 1.4],
      [x + radius * 1.4, y + h - radius * 1.4],
      [x + w - radius * 1.4, y + h - radius * 1.4],
    ];
    for (const [cx, cy] of pts) {
      this.drawCircle(cx, cy, radius, thickness);
      this.drawCircle(cx, cy, radius * 0.45, Math.max(2, thickness - 1));
    }
  }
}

function buildDeckTemplate(spec) {
  const { width: W, height: H, layout } = spec;
  const canny = new GrayCanvas(W, H);
  const foil = new GrayCanvas(W, H);
  const svgShapes = [];

  const m = Math.round(W * 0.055); // Outer safe margin ~5.5%
  const innerM = m + Math.round(W * 0.018);

  const addRect = (x, y, w, h, stroke, toFoil = true, label = '') => {
    canny.drawRect(x, y, w, h, stroke);
    if (toFoil) foil.drawRect(x, y, w, h, stroke + 2);
    svgShapes.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${toFoil ? '#E6BE53' : '#FFFFFF'}" stroke-width="${stroke}" />`);
    if (label) {
      svgShapes.push(`<text x="${x + w / 2}" y="${y + h / 2 + 12}" fill="#E6BE53" font-family="serif" font-size="36" text-anchor="middle">${label}</text>`);
    }
  };

  // Base double border common to all luxury tarot/oracle decks
  addRect(m, m, W - 2 * m, H - 2 * m, 6, true);
  addRect(innerM, innerM, W - 2 * innerM, H - 2 * innerM, 3, true);

  if (layout === 'marseille') {
    const topH = Math.round(H * 0.08);
    const botH = Math.round(H * 0.095);
    addRect(innerM, innerM, W - 2 * innerM, topH, 4, true, 'CHIFFRE ROMAIN (VIDE POUR LE MAT)');
    addRect(innerM, H - innerM - botH, W - 2 * innerM, botH, 4, true, 'TITRE (VIDE POUR ARCANE XIII)');
  } else if (layout === 'rws') {
    const topH = Math.round(H * 0.065);
    const botH = Math.round(H * 0.085);
    addRect(innerM + 14, innerM + 14, W - 2 * (innerM + 14), topH, 3, true, 'NUMÉRO');
    addRect(innerM + 14, H - innerM - botH - 14, W - 2 * (innerM + 14), botH, 4, true, 'TITRE RIDER-WAITE-SMITH');
  } else if (layout === 'belline') {
    const r = Math.round(W * 0.068);
    const cxL = innerM + r + 32;
    const cxR = W - innerM - r - 32;
    const cy = innerM + r + 32;
    // Top-left number medallion & top-right planetary glyph medallion
    canny.drawCircle(cxL, cy, r, 5);
    foil.drawCircle(cxL, cy, r, 7);
    canny.drawCircle(cxR, cy, r, 5);
    foil.drawCircle(cxR, cy, r, 7);
    svgShapes.push(`<circle cx="${cxL}" cy="${cy}" r="${r}" fill="none" stroke="#E6BE53" stroke-width="6"/>`);
    svgShapes.push(`<text x="${cxL}" y="${cy + 12}" fill="#E6BE53" font-size="30" text-anchor="middle">N° 1-52</text>`);
    svgShapes.push(`<circle cx="${cxR}" cy="${cy}" r="${r}" fill="none" stroke="#E6BE53" stroke-width="6"/>`);
    svgShapes.push(`<text x="${cxR}" y="${cy + 12}" fill="#E6BE53" font-size="30" text-anchor="middle">PLANÈTE</text>`);
    // 4 baroque corner rosettes + bottom banner
    canny.drawCornerRosettes(innerM, innerM, W - 2 * innerM, H - 2 * innerM, 26, 4);
    foil.drawCornerRosettes(innerM, innerM, W - 2 * innerM, H - 2 * innerM, 26, 5);
    const botH = Math.round(H * 0.09);
    addRect(innerM + 40, H - innerM - botH - 20, W - 2 * (innerM + 40), botH, 4, true, 'TITRE BELLINE (VIDE CARTE BLEUE)');
  } else if (layout === 'lenormand') {
    const topH = Math.round(H * 0.14);
    const insetW = Math.round(W * 0.22);
    const insetH = Math.round(H * 0.155);
    // Number box left + playing card miniature inset right
    addRect(innerM + 26, innerM + 26, Math.round(W * 0.14), Math.round(H * 0.075), 4, true, '1-36');
    addRect(W - innerM - insetW - 26, innerM + 26, insetW, insetH, 4, true, 'CARTE À JOUER');
    const botH = Math.round(H * 0.085);
    addRect(innerM + 26, H - innerM - botH - 22, W - 2 * (innerM + 26), botH, 4, true, 'TITRE PETIT LENORMAND');
  } else if (layout === 'thoth') {
    // Art Deco geometric double frame + top symbol headers + bottom title
    addRect(innerM + 18, innerM + 18, W - 2 * (innerM + 18), H - 2 * (innerM + 18), 3, true);
    const topH = Math.round(H * 0.075);
    const botH = Math.round(H * 0.09);
    addRect(innerM + 18, innerM + 18, W - 2 * (innerM + 18), topH, 3, true, 'NUMÉRO / HÉBREU / DÉCAN');
    addRect(innerM + 18, H - innerM - botH - 18, W - 2 * (innerM + 18), botH, 4, true, 'TITRE ÉSOTÉRIQUE THOTH');
  } else if (layout === 'oracle_ge') {
    const rx = Math.round(W * 0.085);
    const ry = Math.round(H * 0.036);
    const cy = innerM + ry + 26;
    canny.drawEllipse(W / 2, cy, rx, ry, 5);
    foil.drawEllipse(W / 2, cy, rx, ry, 7);
    svgShapes.push(`<ellipse cx="${W / 2}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="#E6BE53" stroke-width="6"/>`);
    svgShapes.push(`<text x="${W / 2}" y="${cy + 12}" fill="#E6BE53" font-size="30" text-anchor="middle">1-61</text>`);
    const botH = Math.round(H * 0.085);
    addRect(innerM + 36, H - innerM - botH - 24, W - 2 * (innerM + 36), botH, 4, true, 'TITRE ORACLE GÉ');
  }

  const deckDir = path.join(OUT_ROOT, spec.id);
  fs.mkdirSync(deckDir, { recursive: true });
  writePng(path.join(deckDir, `${spec.id}_canny_template.png`), W, H, canny.buf, 'gray');
  writePng(path.join(deckDir, `${spec.id}_foil_frame_mask.png`), W, H, foil.buf, 'gray');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <rect width="100%" height="100%" fill="#0B0D14"/>
  ${svgShapes.join('\n  ')}
</svg>`;
  fs.writeFileSync(path.join(deckDir, `${spec.id}_safe_zone_guide.svg`), svg, 'utf8');

  return {
    deckId: spec.id,
    name: spec.name,
    cards: spec.cards,
    physicalMm: spec.mm,
    resolution: [W, H],
    aspectRatio: +(W / H).toFixed(4),
    edgeColor: spec.edgeColor,
    files: {
      cannyTemplate: `${spec.id}_canny_template.png`,
      foilFrameMask: `${spec.id}_foil_frame_mask.png`,
      safeZoneGuide: `${spec.id}_safe_zone_guide.svg`,
    },
  };
}

// Run when executed directly
const manifest = DECK_SPECS.map(buildDeckTemplate);
fs.writeFileSync(
  path.join(OUT_ROOT, 'templates_manifest.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), decks: manifest }, null, 2),
  'utf8',
);
console.log(`Generated ControlNet templates & foil masks for ${manifest.length} decks in ${OUT_ROOT}`);

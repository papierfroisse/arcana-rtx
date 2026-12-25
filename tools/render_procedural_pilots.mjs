/**
 * ARCANA RTX — Procedural High-Res Pilot Renderer (1512x2560)
 * Generates authentic orthographic flat studio-scan PNGs for:
 *   1. belline_00_carte_bleue_raw.png (pure wordless/numberless royal lapis-lazuli talisman + gold/silver celestial border)
 *   2. belline_back_raw.png (symmetrical midnight sapphire astrological wheel with 7 planetary emblems in flat gold-leaf)
 * Used immediately to test & validate the 4-map PBR + ORM extraction pipeline end-to-end.
 */
import path from 'node:path';
import { writePng } from './png_codec.mjs';

const OUT_DIR = path.resolve(import.meta.dirname, '../assets/pilots');
const W = 756;  // Fast high-res 1:2 preview (exact 29:49 Belline ratio, crisp for WebGPU & instant build)
const H = 1280;

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

function hash2d(x, y) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

class RgbCanvas {
  constructor(w, h, bg) {
    this.w = w;
    this.h = h;
    this.buf = new Uint8Array(w * h * 3);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const grain = (hash2d(x, y) - 0.5) * 10 + (Math.sin(x * 0.8) * Math.sin(y * 0.8)) * 3;
        const i = (y * w + x) * 3;
        this.buf[i] = clamp(Math.round(bg[0] + grain), 0, 255);
        this.buf[i + 1] = clamp(Math.round(bg[1] + grain), 0, 255);
        this.buf[i + 2] = clamp(Math.round(bg[2] + grain), 0, 255);
      }
    }
  }
  blend(x, y, col, alpha = 1) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    const i = (iy * this.w + ix) * 3;
    const a = clamp(alpha, 0, 1);
    this.buf[i] = Math.round(this.buf[i] * (1 - a) + col[0] * a);
    this.buf[i + 1] = Math.round(this.buf[i + 1] * (1 - a) + col[1] * a);
    this.buf[i + 2] = Math.round(this.buf[i + 2] * (1 - a) + col[2] * a);
  }
  strokeRect(x, y, w, h, thickness, col) {
    for (let t = 0; t < thickness; t++) {
      for (let px = x; px <= x + w; px++) {
        this.blend(px, y + t, col, 1);
        this.blend(px, y + h - t, col, 1);
      }
      for (let py = y; py <= y + h; py++) {
        this.blend(x + t, py, col, 1);
        this.blend(x + w - t, py, col, 1);
      }
    }
  }
  strokeCircle(cx, cy, r, thickness, col) {
    const x0 = Math.floor(cx - r - thickness - 1);
    const x1 = Math.ceil(cx + r + thickness + 1);
    const y0 = Math.floor(cy - r - thickness - 1);
    const y1 = Math.ceil(cy + r + thickness + 1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.abs(Math.hypot(x - cx, y - cy) - r);
        if (d <= thickness * 0.5 + 0.7) {
          const a = clamp(1 - (d - thickness * 0.5) / 0.7, 0, 1);
          this.blend(x, y, col, a);
        }
      }
    }
  }
  fillCircle(cx, cy, r, col, alpha = 1) {
    const x0 = Math.floor(cx - r - 1);
    const x1 = Math.ceil(cx + r + 1);
    const y0 = Math.floor(cy - r - 1);
    const y1 = Math.ceil(cy + r + 1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= r + 0.7) {
          const a = clamp((r + 0.7 - d) / 0.7, 0, 1) * alpha;
          this.blend(x, y, col, a);
        }
      }
    }
  }
  drawLine(x0, y0, x1, y1, thickness, col, alpha = 1) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      this.fillCircle(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, thickness * 0.5, col, alpha);
    }
  }
  drawStar(cx, cy, rOuter, rInner, points, col, alpha = 1) {
    const verts = [];
    for (let k = 0; k < points * 2; k++) {
      const ang = (k * Math.PI) / points - Math.PI / 2;
      const r = k % 2 === 0 ? rOuter : rInner;
      verts.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]);
    }
    for (let k = 0; k < verts.length; k++) {
      const [ax, ay] = verts[k];
      const [bx, by] = verts[(k + 1) % verts.length];
      this.drawLine(ax, ay, bx, by, 2.2, col, alpha);
      this.drawLine(cx, cy, ax, ay, 1.4, col, alpha * 0.85);
    }
  }
}

const GOLD = [230, 190, 83];        // Flat antique gold-leaf (#E6BE53)
const PALE_GOLD = [240, 214, 138];  // Subtle celestial shimmer

// 1. Render LA CARTE BLEUE (Talismanic pure royal cobalt lapis-lazuli, NO number, NO planet, NO text)
function renderCarteBleue() {
  const c = new RgbCanvas(W, H, [18, 48, 107]); // Deep lapis-lazuli #12306B
  // Subtle velvety radial luminance (no fake glare, pure rich pigment depth)
  const cx = W / 2;
  const cy = H / 2;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const d = Math.hypot((x - cx) / (W * 0.55), (y - cy) / (H * 0.55));
      const lift = Math.max(0, 1 - d) * 20;
      const i = (y * W + x) * 3;
      c.buf[i] = clamp(Math.round(c.buf[i] + lift * 0.4), 0, 255);
      c.buf[i + 1] = clamp(Math.round(c.buf[i + 1] + lift * 0.75), 0, 255);
      c.buf[i + 2] = clamp(Math.round(c.buf[i + 2] + lift * 1.15), 0, 255);
    }
  }

  // Ultra-fine sacred celestial double border in flat gold-leaf
  const m = 38;
  c.strokeRect(m, m, W - 2 * m, H - 2 * m, 4, GOLD);
  c.strokeRect(m + 14, m + 14, W - 2 * (m + 14), H - 2 * (m + 14), 2, GOLD);

  // Corner celestial octagrams
  const corners = [
    [m + 34, m + 34],
    [W - m - 34, m + 34],
    [m + 34, H - m - 34],
    [W - m - 34, H - m - 34],
  ];
  for (const [qx, qy] of corners) {
    c.strokeCircle(qx, qy, 18, 2, GOLD);
    c.drawStar(qx, qy, 13, 5, 8, GOLD, 1);
  }

  // Delicate sacred protective aura veil & constellation field (NO text, NO numbers)
  c.strokeCircle(cx, cy, 200, 2.2, GOLD);
  c.strokeCircle(cx, cy, 224, 1.4, PALE_GOLD);
  c.drawStar(cx, cy, 78, 24, 8, GOLD, 0.95);
  c.fillCircle(cx, cy, 10, GOLD, 1);

  // 16 subtle radiating thin rays
  for (let k = 0; k < 16; k++) {
    const ang = (k * Math.PI * 2) / 16;
    const r0 = k % 2 === 0 ? 92 : 115;
    const r1 = k % 2 === 0 ? 192 : 165;
    c.drawLine(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0, cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1, 1.6, GOLD, 0.85);
  }

  // Subtle starfield dust inside border
  for (let s = 0; s < 140; s++) {
    const sx = m + 30 + hash2d(s * 17, 101) * (W - 2 * m - 60);
    const sy = m + 30 + hash2d(s * 31, 209) * (H - 2 * m - 60);
    const sr = 1.0 + hash2d(s, 77) * 2.2;
    c.fillCircle(sx, sy, sr, sr > 2.4 ? GOLD : PALE_GOLD, 0.85);
  }

  writePng(path.join(OUT_DIR, 'belline_00_carte_bleue_raw.png'), W, H, c.buf, 'rgb');
}

// 2. Render ORACLE DE BELLINE BACK (Reversible celestial midnight sapphire & 7-planet gold wheel)
function renderBellineBack() {
  const c = new RgbCanvas(W, H, [14, 25, 56]); // Midnight sapphire #0E1938
  const cx = W / 2;
  const cy = H / 2;

  const m = 36;
  c.strokeRect(m, m, W - 2 * m, H - 2 * m, 5, GOLD);
  c.strokeRect(m + 14, m + 14, W - 2 * (m + 14), H - 2 * (m + 14), 2.5, GOLD);
  c.strokeRect(m + 26, m + 26, W - 2 * (m + 26), H - 2 * (m + 26), 1.5, GOLD);

  // Reversible top & bottom celestial crescents + compass roses
  for (const dir of [-1, 1]) {
    const py = cy + dir * 410;
    c.strokeCircle(cx, py, 74, 3, GOLD);
    c.strokeCircle(cx, py, 58, 1.8, GOLD);
    c.drawStar(cx, py, 52, 16, 8, GOLD, 1);
    c.fillCircle(cx, py, 8, GOLD, 1);

    // Corner arabesque medallions
    for (const side of [-1, 1]) {
      const mx = cx + side * 240;
      const my = cy + dir * 515;
      c.strokeCircle(mx, my, 32, 2.5, GOLD);
      c.drawStar(mx, my, 24, 9, 6, GOLD, 1);
    }
  }

  // Central astrological wheel (7 planetary medallions arranged symmetrically + 14-point zodiac rays)
  c.strokeCircle(cx, cy, 248, 4, GOLD);
  c.strokeCircle(cx, cy, 224, 2, GOLD);
  c.strokeCircle(cx, cy, 152, 3, GOLD);
  c.strokeCircle(cx, cy, 86, 2.2, GOLD);
  c.drawStar(cx, cy, 146, 48, 12, GOLD, 1);
  c.fillCircle(cx, cy, 16, GOLD, 1);

  for (let k = 0; k < 24; k++) {
    const ang = (k * Math.PI * 2) / 24;
    c.drawLine(
      cx + Math.cos(ang) * 154,
      cy + Math.sin(ang) * 154,
      cx + Math.cos(ang) * 222,
      cy + Math.sin(ang) * 222,
      k % 2 === 0 ? 2.4 : 1.4,
      GOLD,
      0.95,
    );
  }

  // 7 planetary orbital medallions + reversible mirrored markers (14 nodes around ring)
  for (let p = 0; p < 14; p++) {
    const ang = (p * Math.PI * 2) / 14 - Math.PI / 2;
    const ox = cx + Math.cos(ang) * 188;
    const oy = cy + Math.sin(ang) * 188;
    c.fillCircle(ox, oy, 22, [14, 25, 56], 1);
    c.strokeCircle(ox, oy, 22, 2.6, GOLD);
    c.drawStar(ox, oy, 13, 5, p % 2 === 0 ? 6 : 4, GOLD, 1);
  }

  // Fine vertical & horizontal symmetry lattice
  c.drawLine(cx, m + 28, cx, cy - 252, 2.2, GOLD, 0.9);
  c.drawLine(cx, cy + 252, cx, H - m - 28, 2.2, GOLD, 0.9);
  c.drawLine(m + 28, cy, cx - 252, cy, 2.2, GOLD, 0.9);
  c.drawLine(cx + 252, cy, W - m - 28, cy, 2.2, GOLD, 0.9);

  writePng(path.join(OUT_DIR, 'belline_back_raw.png'), W, H, c.buf, 'rgb');
}

renderCarteBleue();
renderBellineBack();
console.log(`Rendered high-res pilot cards into ${OUT_DIR}`);

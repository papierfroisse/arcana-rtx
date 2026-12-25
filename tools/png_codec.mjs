/**
 * ARCANA RTX — Pure Node.js PNG Codec (Zero dependencies, uses native node:zlib)
 * Supports 8-bit RGB (colorType 2), RGBA (colorType 6), Grayscale (colorType 0),
 * Grayscale+Alpha (colorType 4), and Palette (colorType 3) non-interlaced PNGs.
 */
import fs from 'node:fs';
import zlib from 'node:zlib';

const PNG_SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

// Precompute CRC32 table
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/**
 * Decode a PNG file into { width, height, data: Uint8Array (RGBA) }
 */
export function readPng(filePath) {
  const buf = fs.readFileSync(filePath);
  if (buf.length < 8 || !buf.subarray(0, 8).equals(PNG_SIG)) {
    throw new Error(`Invalid PNG signature: ${filePath}`);
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let palette = null;
  let trns = null;
  const idatChunks = [];

  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString('ascii');
    const data = buf.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'PLTE') {
      palette = data;
    } else if (type === 'tRNS') {
      trns = data;
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }

  if (interlace !== 0) {
    throw new Error(`Interlaced PNG not supported: ${filePath}`);
  }
  if (bitDepth !== 8 && bitDepth !== 16) {
    throw new Error(`Unsupported PNG bitDepth=${bitDepth}: ${filePath}`);
  }

  const raw = zlib.inflateSync(Buffer.concat(idatChunks));
  const bytesPerChannel = bitDepth === 16 ? 2 : 1;
  const channelsByType = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const channels = channelsByType[colorType];
  if (!channels) {
    throw new Error(`Unsupported PNG colorType=${colorType}: ${filePath}`);
  }

  const bpp = channels * bytesPerChannel;
  const stride = width * bpp;
  const recon = new Uint8Array(height * stride);

  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    const filter = raw[rowStart];
    const outRow = y * stride;
    const prevRow = (y - 1) * stride;

    for (let x = 0; x < stride; x++) {
      const filtByte = raw[rowStart + 1 + x];
      const a = x >= bpp ? recon[outRow + x - bpp] : 0;
      const b = y > 0 ? recon[prevRow + x] : 0;
      const c = (x >= bpp && y > 0) ? recon[prevRow + x - bpp] : 0;

      let val = filtByte;
      if (filter === 1) val = (filtByte + a) & 0xff;
      else if (filter === 2) val = (filtByte + b) & 0xff;
      else if (filter === 3) val = (filtByte + ((a + b) >>> 1)) & 0xff;
      else if (filter === 4) val = (filtByte + paethPredictor(a, b, c)) & 0xff;
      else if (filter !== 0) throw new Error(`Unknown PNG filter ${filter}`);

      recon[outRow + x] = val;
    }
  }

  // Convert to 8-bit RGBA
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const src = i * bpp;
    const dst = i * 4;
    if (colorType === 6) {
      rgba[dst] = recon[src];
      rgba[dst + 1] = recon[src + bytesPerChannel];
      rgba[dst + 2] = recon[src + 2 * bytesPerChannel];
      rgba[dst + 3] = recon[src + 3 * bytesPerChannel];
    } else if (colorType === 2) {
      rgba[dst] = recon[src];
      rgba[dst + 1] = recon[src + bytesPerChannel];
      rgba[dst + 2] = recon[src + 2 * bytesPerChannel];
      rgba[dst + 3] = 255;
    } else if (colorType === 0) {
      const g = recon[src];
      rgba[dst] = g;
      rgba[dst + 1] = g;
      rgba[dst + 2] = g;
      rgba[dst + 3] = 255;
    } else if (colorType === 4) {
      const g = recon[src];
      rgba[dst] = g;
      rgba[dst + 1] = g;
      rgba[dst + 2] = g;
      rgba[dst + 3] = recon[src + bytesPerChannel];
    } else if (colorType === 3) {
      const idx = recon[src];
      rgba[dst] = palette[idx * 3];
      rgba[dst + 1] = palette[idx * 3 + 1];
      rgba[dst + 2] = palette[idx * 3 + 2];
      rgba[dst + 3] = (trns && idx < trns.length) ? trns[idx] : 255;
    }
  }

  return { width, height, data: rgba };
}

/**
 * Write an 8-bit RGB or RGBA or Grayscale PNG file.
 * @param {string} filePath
 * @param {number} width
 * @param {number} height
 * @param {Uint8Array} data - length width*height*channels
 * @param {'rgb'|'rgba'|'gray'} format
 */
export function writePng(filePath, width, height, data, format = 'rgba') {
  const colorType = format === 'gray' ? 0 : format === 'rgb' ? 2 : 6;
  const channels = format === 'gray' ? 1 : format === 'rgb' ? 3 : 4;
  const stride = width * channels;

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = colorType;
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  // Apply Sub filter (1) for better compression on smooth/PBR images
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    const outRow = y * (stride + 1);
    const inRow = y * stride;
    raw[outRow] = 1; // Filter type Sub
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? data[inRow + x - channels] : 0;
      raw[outRow + 1 + x] = (data[inRow + x] - left) & 0xff;
    }
  }

  const compressed = zlib.deflateSync(raw, { level: 6 });
  const png = Buffer.concat([
    PNG_SIG,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);

  fs.mkdirSync(filePath.replace(/[\\/][^\\/]+$/, ''), { recursive: true });
  fs.writeFileSync(filePath, png);
}

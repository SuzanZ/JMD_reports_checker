import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

// CRC32 table for valid PNG chunks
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

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function insideShield(x, y) {
  // Normalized coordinates in [-1, 1] space
  const ax = Math.abs(x);
  if (y < -0.68 || y > 0.72) return false;
  if (y < -0.48) {
    // Sloped top roof of shield: from (0, -0.68) to (0.56, -0.48)
    const maxX = ((y + 0.68) / 0.20) * 0.56;
    return ax <= maxX;
  }
  if (y <= 0.02) {
    return ax <= 0.56;
  }
  // Tapered bottom curve from y=0.02 (x=0.56) to y=0.72 (x=0)
  const t = (y - 0.02) / 0.70;
  const maxX = 0.56 * (1 - t * t * 0.85 - t * 0.15);
  return ax <= maxX;
}

function sampleColor(u, v, maskable) {
  // u, v in [0, 1]
  // Full-bleed navy gradient background
  const g = (u + v) * 0.5;
  let r = 15 + g * 10;
  let gr = 41 + g * 22;
  let b = 66 + g * 35;

  // Rounded corner mask only for non-maskable icons (keep maskable full-bleed!)
  if (!maskable) {
    const rad = 0.18;
    const cx = Math.max(rad, Math.min(1 - rad, u));
    const cy = Math.max(rad, Math.min(1 - rad, v));
    if (Math.hypot(u - cx, v - cy) > rad) {
      return [0, 0, 0, 0];
    }
  }

  // Scale inner artwork down by 0.76 for maskable safe-zone (12%+ padding on all sides)
  const scale = maskable ? 0.72 : 0.92;
  const x = (u - 0.5) * 2 / scale;
  const y = (v - 0.5) * 2 / scale;

  // Outer shield border + fill
  const inOuter = insideShield(x * 0.94, y * 0.94);
  const inInner = insideShield(x, y);

  if (inOuter && !inInner) {
    // Crisp sky-blue border #7DD3FC
    r = 125; gr = 211; b = 252;
  } else if (inInner) {
    // Royal blue gradient #2B7AD4 -> #1D5FA7
    const sg = Math.max(0, Math.min(1, (y + 0.68) / 1.4));
    r = 43 - sg * 14;
    gr = 122 - sg * 27;
    b = 212 - sg * 45;

    // Subtle radar ring inside shield
    const ringDist = Math.abs(Math.hypot(x, y + 0.04) - 0.34);
    if (ringDist < 0.025) {
      r = r * 0.72 + 224 * 0.28;
      gr = gr * 0.72 + 242 * 0.28;
      b = b * 0.72 + 254 * 0.28;
    }

    // Crisp white checkmark
    const d1 = distToSegment(x, y, -0.24, -0.02, -0.06, 0.16);
    const d2 = distToSegment(x, y, -0.06, 0.16, 0.26, -0.20);
    if (Math.min(d1, d2) < 0.075) {
      r = 255; gr = 255; b = 255;
    }

    // Accent bar below checkmark
    if (Math.abs(x) < 0.22 && Math.abs(y - 0.38) < 0.035) {
      r = 125; gr = 211; b = 252;
    }
  }

  return [Math.round(r), Math.round(gr), Math.round(b), 255];
}

function renderIconPng(size, maskable) {
  const rgba = Buffer.alloc(size * size * 4);
  const sub = 2; // 2x2 supersampling for crisp edges
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < sub; sy++) {
        for (let sx = 0; sx < sub; sx++) {
          const u = (x + (sx + 0.5) / sub) / size;
          const v = (y + (sy + 0.5) / sub) / size;
          const [sr, sg, sb, sa] = sampleColor(u, v, maskable);
          r += sr; g += sg; b += sb; a += sa;
        }
      }
      const n = sub * sub;
      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(r / n);
      rgba[idx + 1] = Math.round(g / n);
      rgba[idx + 2] = Math.round(b / n);
      rgba[idx + 3] = Math.round(a / n);
    }
  }
  return encodePng(size, size, rgba);
}

// Wrap a 32x32 PNG into a valid ICO container (supported by all modern browsers & Windows)
function createIcoFromPng(pngBuf, size = 32) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type 1 = ICO
  header.writeUInt16LE(1, 4); // Image count

  const entry = Buffer.alloc(16);
  entry[0] = size === 256 ? 0 : size;
  entry[1] = size === 256 ? 0 : size;
  entry[2] = 0;
  entry[3] = 0;
  entry.writeUInt16LE(1, 4); // Color planes
  entry.writeUInt16LE(32, 6); // Bits per pixel
  entry.writeUInt32LE(pngBuf.length, 8);
  entry.writeUInt32LE(22, 12); // Offset = 6 + 16

  return Buffer.concat([header, entry, pngBuf]);
}

fs.mkdirSync(PUBLIC_DIR, { recursive: true });

fs.writeFileSync(path.join(PUBLIC_DIR, 'pwa-192x192.png'), renderIconPng(192, false));
fs.writeFileSync(path.join(PUBLIC_DIR, 'pwa-512x512.png'), renderIconPng(512, false));
fs.writeFileSync(path.join(PUBLIC_DIR, 'pwa-maskable-512x512.png'), renderIconPng(512, true));
fs.writeFileSync(path.join(PUBLIC_DIR, 'apple-touch-icon.png'), renderIconPng(180, true));
fs.writeFileSync(path.join(PUBLIC_DIR, 'favicon.ico'), createIcoFromPng(renderIconPng(32, false), 32));

console.log('Generated PWA PNG & ICO icons in public/.');

import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// Precompute CRC32 table for valid PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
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

function pointToSegmentDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function createMarkoraPng256() {
  const W = 256;
  const H = 256;
  const raw = Buffer.alloc((W * 4 + 1) * H);

  const pad = 16;
  const radius = 52;

  // Segments for stylized 'M' + underline bar inside 256x256 icon
  const mSegments = [
    [68, 178, 68, 76],
    [68, 76, 128, 144],
    [128, 144, 188, 76],
    [188, 76, 188, 178]
  ];
  const barSeg = [88, 200, 168, 200];

  for (let y = 0; y < H; y++) {
    const rowOffset = y * (W * 4 + 1);
    raw[rowOffset] = 0; // Filter type 0 (None)

    for (let x = 0; x < W; x++) {
      const pxOffset = rowOffset + 1 + x * 4;

      // Signed distance to rounded rectangle [pad, W-pad]
      const cx = Math.max(pad + radius, Math.min(W - pad - radius, x));
      const cy = Math.max(pad + radius, Math.min(H - pad - radius, y));
      const inBoxX = x >= pad && x <= W - pad;
      const inBoxY = y >= pad && y <= H - pad;

      let sdRound = 999;
      if (inBoxX && inBoxY) {
        const dx = Math.max(0, Math.abs(x - 128) - (128 - pad - radius));
        const dy = Math.max(0, Math.abs(y - 128) - (128 - pad - radius));
        sdRound = Math.hypot(dx, dy) - radius;
      } else {
        sdRound = Math.hypot(x - cx, y - cy) - radius;
      }

      if (sdRound > 1.0) {
        raw[pxOffset] = 0;
        raw[pxOffset + 1] = 0;
        raw[pxOffset + 2] = 0;
        raw[pxOffset + 3] = 0;
        continue;
      }

      const bgAlpha = sdRound < -0.5 ? 255 : Math.round(255 * Math.max(0, (1.0 - sdRound) / 1.5));

      // Subtle deep slate-blue gradient background
      const gradT = (x + y) / (W + H);
      let r = Math.round(24 + gradT * 18);
      let g = Math.round(32 + gradT * 42);
      let b = Math.round(48 + gradT * 78);

      // Measure distance to 'M' strokes
      let minMDist = 999;
      for (const [ax, ay, bx, by] of mSegments) {
        minMDist = Math.min(minMDist, pointToSegmentDist(x, y, ax, ay, bx, by));
      }
      const strokeRadius = 11.5;
      if (minMDist <= strokeRadius + 1.2) {
        const cov = Math.max(0, Math.min(1, strokeRadius + 0.6 - minMDist));
        r = Math.round(r * (1 - cov) + 250 * cov);
        g = Math.round(g * (1 - cov) + 252 * cov);
        b = Math.round(b * (1 - cov) + 255 * cov);
      }

      // Accent cyan-blue bar underneath 'M'
      const barDist = pointToSegmentDist(x, y, barSeg[0], barSeg[1], barSeg[2], barSeg[3]);
      if (barDist <= 6.5) {
        const cov = Math.max(0, Math.min(1, 5.8 - barDist));
        r = Math.round(r * (1 - cov) + 56 * cov);
        g = Math.round(g * (1 - cov) + 168 * cov);
        b = Math.round(b * (1 - cov) + 255 * cov);
      }

      raw[pxOffset] = r;
      raw[pxOffset + 1] = g;
      raw[pxOffset + 2] = b;
      raw[pxOffset + 3] = bgAlpha;
    }
  }

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0))
  ]);
}

function wrapPngInIco(pngBuf) {
  // ICONDIR (6 bytes) + 1 ICONDIRENTRY (16 bytes) = 22 bytes
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type 1 = ICO
  header.writeUInt16LE(1, 4); // 1 image

  header[6] = 0; // width 0 means 256px
  header[7] = 0; // height 0 means 256px
  header[8] = 0; // palette
  header[9] = 0; // reserved
  header.writeUInt16LE(1, 10); // color planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(pngBuf.length, 14); // image byte size
  header.writeUInt32LE(22, 18); // offset

  return Buffer.concat([header, pngBuf]);
}

const outDir = path.resolve('build');
fs.mkdirSync(outDir, { recursive: true });
const png = createMarkoraPng256();
const ico = wrapPngInIco(png);
fs.writeFileSync(path.join(outDir, 'icon.png'), png);
fs.writeFileSync(path.join(outDir, 'icon.ico'), ico);
console.log('Generated build/icon.png and build/icon.ico successfully.');

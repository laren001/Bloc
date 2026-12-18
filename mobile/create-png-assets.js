const fs = require('fs');
const zlib = require('zlib');
const path = require('path');

const dir = path.join(__dirname, 'assets');

// PNG signature
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);

function crc32(buf) {
  // Simple CRC32 implementation
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const combined = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crc]);
}

function ihdr(width, height) {
  const data = Buffer.alloc(13);
  data.writeUInt32BE(width, 0);
  data.writeUInt32BE(height, 4);
  data[8] = 8;  // bit depth
  data[9] = 2;  // color type: RGB
  data[10] = 0; // compression
  data[11] = 0; // filter
  data[12] = 0; // interlace
  return chunk('IHDR', data);
}

function idat(rawData) {
  return chunk('IDAT', zlib.deflateSync(rawData));
}

function iend() {
  return chunk('IEND', Buffer.alloc(0));
}

function makePng(width, height, rgb) {
  const r = rgb[0], g = rgb[1], b = rgb[2];
  const rowSize = 1 + width * 3; // 1 filter byte + RGB per pixel
  const raw = Buffer.alloc(height * rowSize);
  for (let y = 0; y < height; y++) {
    const offset = y * rowSize;
    raw[offset] = 0; // filter: none
    for (let x = 0; x < width; x++) {
      raw[offset + 1 + x * 3] = r;
      raw[offset + 2 + x * 3] = g;
      raw[offset + 3 + x * 3] = b;
    }
  }
  const idatChunk = idat(raw);
  return Buffer.concat([
    PNG_SIGNATURE,
    ihdr(width, height),
    idatChunk,
    iend(),
  ]);
}

// Parse hex color to RGB
function hexToRgb(hex) {
  const c = hex.replace('#', '');
  return [parseInt(c.substr(0, 2), 16), parseInt(c.substr(2, 2), 16), parseInt(c.substr(4, 2), 16)];
}

// icon.png — 1024x1024 burnt orange background
fs.writeFileSync(
  path.join(dir, 'icon.png'),
  makePng(1024, 1024, hexToRgb('#C9622A'))
);

// splash.png — 2048x2048 dark green background
fs.writeFileSync(
  path.join(dir, 'splash.png'),
  makePng(2048, 2048, hexToRgb('#14251C'))
);

// adaptive-icon.png — 1024x1024 burnt orange background
fs.writeFileSync(
  path.join(dir, 'adaptive-icon.png'),
  makePng(1024, 1024, hexToRgb('#C9622A'))
);

console.log('PNG assets created:');
console.log('  assets/icon.png:', fs.statSync(path.join(dir, 'icon.png')).size, 'bytes');
console.log('  assets/splash.png:', fs.statSync(path.join(dir, 'splash.png')).size, 'bytes');
console.log('  assets/adaptive-icon.png:', fs.statSync(path.join(dir, 'adaptive-icon.png')).size, 'bytes');

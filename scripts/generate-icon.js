const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const assetsDir = path.join(__dirname, '..', 'assets');
if (!fs.existsSync(assetsDir)) {
  fs.mkdirSync(assetsDir, { recursive: true });
}

// Generate 256x256 RGBA pixel buffer for PinNote icon
const size = 256;
const rgba = Buffer.alloc(size * size * 4);

function setPixel(x, y, r, g, b, a) {
  if (x < 0 || x >= size || y < 0 || y >= size) return;
  const idx = (y * size + x) * 4;
  rgba[idx] = r;
  rgba[idx + 1] = g;
  rgba[idx + 2] = b;
  rgba[idx + 3] = a;
}

function insideRoundedRect(x, y, left, top, right, bottom, radius) {
  if (x < left || x > right || y < top || y > bottom) return false;
  const cx = Math.max(left + radius, Math.min(x, right - radius));
  const cy = Math.max(top + radius, Math.min(y, bottom - radius));
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= radius * radius;
}

for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    if (insideRoundedRect(x, y, 20, 20, 235, 235, 42)) {
      // Folded bottom-right corner
      if (x > 180 && y > 180 && (x - 180) + (y - 180) > 55) {
        setPixel(x, y, 0, 0, 0, 0);
      } else if (x > 180 && y > 180) {
        setPixel(x, y, 245, 196, 40, 255);
      } else if (y < 72) {
        // Header strip
        setPixel(x, y, 253, 224, 71, 255);
      } else {
        // Body
        setPixel(x, y, 254, 249, 195, 255);
      }

      // Pin circle in center-top
      const pdx = x - 128;
      const pdy = y - 46;
      if (pdx * pdx + pdy * pdy <= 14 * 14) {
        setPixel(x, y, 217, 119, 6, 255);
      }

      // Subtle text lines
      if (y >= 108 && y <= 118 && x >= 52 && x <= 198) setPixel(x, y, 161, 98, 7, 180);
      if (y >= 142 && y <= 152 && x >= 52 && x <= 172) setPixel(x, y, 161, 98, 7, 150);
      if (y >= 176 && y <= 186 && x >= 52 && x <= 140) setPixel(x, y, 161, 98, 7, 130);
    }
  }
}

// Encode PNG
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

const rawRows = Buffer.alloc(size * (1 + size * 4));
for (let y = 0; y < size; y++) {
  const rowStart = y * (1 + size * 4);
  rawRows[rowStart] = 0; // filter none
  rgba.copy(rawRows, rowStart + 1, y * size * 4, (y + 1) * size * 4);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(size, 0);
ihdr.writeUInt32BE(size, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(rawRows)),
  chunk('IEND', Buffer.alloc(0)),
]);

fs.writeFileSync(path.join(assetsDir, 'icon.png'), png);

// Wrap PNG inside a standard Windows ICO container (Vista+ PNG-in-ICO)
const icoHeader = Buffer.alloc(6);
icoHeader.writeUInt16LE(0, 0); // reserved
icoHeader.writeUInt16LE(1, 2); // ICO type
icoHeader.writeUInt16LE(1, 4); // 1 image

const dirEntry = Buffer.alloc(16);
dirEntry[0] = 0; // 256px
dirEntry[1] = 0; // 256px
dirEntry[2] = 0;
dirEntry[3] = 0;
dirEntry.writeUInt16LE(1, 4); // planes
dirEntry.writeUInt16LE(32, 6); // bpp
dirEntry.writeUInt32LE(png.length, 8);
dirEntry.writeUInt32LE(22, 12); // offset = 6 + 16

fs.writeFileSync(path.join(assetsDir, 'icon.ico'), Buffer.concat([icoHeader, dirEntry, png]));
console.log('Generated assets/icon.png and assets/icon.ico');

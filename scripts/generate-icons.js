// Copyright (C) 2026 刘睦辰
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.
// Zero-dependency PNG icon generator for the Expo app.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const SIZE = 1024;

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let index = 0; index < buffer.length; index++) {
    crc ^= buffer[index];
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width, height, pixels) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const rows = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    rows[rowStart] = 0;
    pixels.copy(rows, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function mix(a, b, t) {
  return Math.round(a + (b - a) * Math.max(0, Math.min(1, t)));
}

function blend(pixels, x, y, r, g, b, alpha) {
  if (x < 0 || y < 0 || x >= SIZE || y >= SIZE || alpha <= 0) return;
  const offset = (y * SIZE + x) * 4;
  const dstA = pixels[offset + 3] / 255;
  const outA = alpha + dstA * (1 - alpha);
  if (outA <= 0) return;
  pixels[offset] = Math.round((r * alpha + pixels[offset] * dstA * (1 - alpha)) / outA);
  pixels[offset + 1] = Math.round((g * alpha + pixels[offset + 1] * dstA * (1 - alpha)) / outA);
  pixels[offset + 2] = Math.round((b * alpha + pixels[offset + 2] * dstA * (1 - alpha)) / outA);
  pixels[offset + 3] = Math.round(outA * 255);
}

function roundedRectSdf(px, py, x0, y0, x1, y1, radius) {
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const qx = Math.abs(px - cx) - ((x1 - x0) / 2 - radius);
  const qy = Math.abs(py - cy) - ((y1 - y0) / 2 - radius);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
}

function paintRoundedRect(pixels, x0, y0, x1, y1, radius, colorAt, opacity = 1) {
  const startX = Math.max(0, Math.floor(x0 - 2));
  const endX = Math.min(SIZE - 1, Math.ceil(x1 + 2));
  const startY = Math.max(0, Math.floor(y0 - 2));
  const endY = Math.min(SIZE - 1, Math.ceil(y1 + 2));
  for (let y = startY; y <= endY; y++) {
    for (let x = startX; x <= endX; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const distance = roundedRectSdf(px, py, x0, y0, x1, y1, radius);
      const coverage = Math.max(0, Math.min(1, 0.5 - distance));
      if (coverage <= 0) continue;
      const color = colorAt(px, py);
      blend(pixels, x, y, color[0], color[1], color[2], coverage * opacity * (color[3] === undefined ? 1 : color[3]));
    }
  }
}

function lerpColor(from, to, t) {
  return [mix(from[0], to[0], t), mix(from[1], to[1], t), mix(from[2], to[2], t)];
}

function createIcon(transparent) {
  const pixels = Buffer.alloc(SIZE * SIZE * 4);
  if (!transparent) {
    const start = [91, 124, 255];
    const middle = [126, 91, 255];
    const end = [155, 91, 255];
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const t = Math.max(0, Math.min(1, (x * 0.55 + y * 0.45) / SIZE));
        const color = t < 0.55 ? lerpColor(start, middle, t / 0.55) : lerpColor(middle, end, (t - 0.55) / 0.45);
        const offset = (y * SIZE + x) * 4;
        pixels[offset] = color[0];
        pixels[offset + 1] = color[1];
        pixels[offset + 2] = color[2];
        pixels[offset + 3] = 255;
      }
    }
  }

  const cardX0 = 220;
  const cardY0 = 220;
  const cardX1 = 804;
  const cardY1 = 804;
  const radius = 132;

  // Soft shadow made from layered rounded rectangles.
  for (let layer = 5; layer >= 1; layer--) {
    paintRoundedRect(
      pixels,
      cardX0 - layer * 7,
      cardY0 + layer * 11,
      cardX1 + layer * 7,
      cardY1 + layer * 17,
      radius + layer * 5,
      () => [16, 22, 67],
      0.035
    );
  }

  paintRoundedRect(pixels, cardX0, cardY0, cardX1, cardY1, radius, () => [255, 255, 255], 1);

  const blue = [91, 124, 255];
  const deepBlue = [61, 90, 254];
  const violet = [126, 91, 255];
  const gradientInCard = (x0, y0, x1, y1) => (px, py) => {
    const t = Math.max(0, Math.min(1, ((px - x0) / (x1 - x0)) * 0.55 + ((py - y0) / (y1 - y0)) * 0.45));
    return t < 0.5 ? lerpColor(blue, deepBlue, t * 2) : lerpColor(deepBlue, violet, (t - 0.5) * 2);
  };

  // Calendar / gradebook tiles inside the white card.
  paintRoundedRect(pixels, 302, 304, 722, 404, 42, gradientInCard(302, 304, 722, 404), 1);
  paintRoundedRect(pixels, 356, 338, 406, 370, 16, () => [255, 255, 255], 0.94);
  paintRoundedRect(pixels, 487, 338, 537, 370, 16, () => [255, 255, 255], 0.94);
  paintRoundedRect(pixels, 618, 338, 668, 370, 16, () => [255, 255, 255], 0.94);

  const tiles = [
    [302, 460, 488, 570],
    [536, 460, 722, 570],
    [302, 620, 488, 720],
    [536, 620, 722, 720],
  ];
  tiles.forEach(([x0, y0, x1, y1], index) => {
    const paint = gradientInCard(x0, y0, x1, y1);
    paintRoundedRect(pixels, x0, y0, x1, y1, 34, paint, index === 3 ? 0.62 : 0.92);
  });
  return encodePng(SIZE, SIZE, pixels);
}

const assetsDir = path.resolve(__dirname, '..', 'assets');
fs.mkdirSync(assetsDir, { recursive: true });
fs.writeFileSync(path.join(assetsDir, 'icon.png'), createIcon(false));
fs.writeFileSync(path.join(assetsDir, 'adaptive-icon.png'), createIcon(true));
console.log('Generated assets/icon.png and assets/adaptive-icon.png');


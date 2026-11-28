// Pure Node.js Dynamic 32x32 System Tray PNG Generator (Zero native dependencies)
const zlib = require("zlib");

const ACCENTS = [
  [59, 130, 246],   // Blue
  [16, 185, 129],   // Emerald
  [139, 92, 246],   // Violet
  [245, 158, 11],   // Amber
  [236, 72, 153],   // Pink
  [6, 182, 212],    // Cyan
  [239, 68, 68],    // Red
  [99, 102, 241]    // Indigo
];

// Clean 5x7 pixel font for Latin digits 0-9
const LATIN_GLYPHS = {
  "0": ["01110","10001","10011","10101","11001","10001","01110"],
  "1": ["00100","01100","00100","00100","00100","00100","01110"],
  "2": ["01110","10001","00001","00110","01000","10000","11111"],
  "3": ["11110","00001","00001","01110","00001","00001","11110"],
  "4": ["00010","00110","01010","10010","11111","00010","00010"],
  "5": ["11111","10000","11110","00001","00001","10001","01110"],
  "6": ["00110","01000","10000","11110","10001","10001","01110"],
  "7": ["11111","00001","00010","00100","01000","01000","01000"],
  "8": ["01110","10001","10001","01110","10001","10001","01110"],
  "9": ["01110","10001","10001","01111","00001","00010","01100"]
};

// Clean 5x7 pixel font for Persian digits 0-9 (۰ ۱ ۲ ۳ ۴ ۵ ۶ ۷ ۸ ۹)
const PERSIAN_GLYPHS = {
  "0": ["00000","00100","01110","01110","00100","00000","00000"],
  "1": ["00100","00100","00100","00100","00100","00100","00100"],
  "2": ["10001","10010","11100","10000","10000","10000","10000"],
  "3": ["10101","10101","11111","10000","10000","10000","10000"],
  "4": ["00110","01000","11100","00110","00010","00100","00100"],
  "5": ["00100","01010","10001","10101","10101","01010","00000"],
  "6": ["00011","00100","01000","11100","00100","00100","00100"],
  "7": ["10001","10001","10001","01010","01010","00100","00100"],
  "8": ["00100","00100","01010","01010","10001","10001","10001"],
  "9": ["01110","10001","10001","01111","00001","00001","00010"]
};

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodeRGBAtoPNG(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0; // filter none
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}

function createDayTrayPngBuffer(dayNumber, usePersianDigits = true, colorIndex = 0, isLight = false) {
  const W = 32, H = 32;
  const rgba = Buffer.alloc(W * H * 4);
  const accent = ACCENTS[Number(colorIndex) || 0] || ACCENTS[0];
  const bg = isLight ? [255, 255, 255] : [15, 23, 42];
  const border = isLight ? [180, 195, 215] : [71, 85, 105];
  const fg = isLight ? [15, 23, 42] : [248, 250, 252];

  const setPx = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const idx = (y * W + x) * 4;
    rgba[idx] = r; rgba[idx + 1] = g; rgba[idx + 2] = b; rgba[idx + 3] = a;
  };

  // Draw rounded calendar card (radius 7)
  const rad = 7;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      let dx = 0, dy = 0;
      if (x < 1 + rad) dx = (1 + rad) - x;
      else if (x > W - 2 - rad) dx = x - (W - 2 - rad);
      if (y < 1 + rad) dy = (1 + rad) - y;
      else if (y > H - 2 - rad) dy = y - (H - 2 - rad);
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= rad) {
        const isEdge = (x === 1 || x === W - 2 || y === 1 || y === H - 2 || dist > rad - 1.2);
        const col = isEdge ? border : bg;
        setPx(x, y, col[0], col[1], col[2], 255);
      }
    }
  }

  // Draw top accent pill bar (y: 4..8, x: 6..25)
  for (let y = 4; y <= 8; y++) {
    for (let x = 6; x <= 25; x++) {
      if ((y === 4 || y === 8) && (x === 6 || x === 25)) continue;
      setPx(x, y, accent[0], accent[1], accent[2], 255);
    }
  }

  // Draw crisp day digits (2x scale = 10x14 per digit)
  const str = String(dayNumber).replace(/[^0-9]/g, "") || "1";
  const glyphSet = usePersianDigits ? PERSIAN_GLYPHS : LATIN_GLYPHS;
  const scale = 2;
  const charW = 5 * scale;
  const gap = 2;
  const totalW = str.length * charW + (str.length - 1) * gap;
  const startX = Math.floor((W - totalW) / 2);
  const startY = 12;

  for (let i = 0; i < str.length; i++) {
    const glyph = glyphSet[str[i]] || LATIN_GLYPHS[str[i]];
    if (!glyph) continue;
    const gx = startX + i * (charW + gap);
    for (let row = 0; row < glyph.length; row++) {
      for (let col = 0; col < glyph[row].length; col++) {
        if (glyph[row][col] === "1") {
          for (let sy = 0; sy < scale; sy++) {
            for (let sx = 0; sx < scale; sx++) {
              setPx(gx + col * scale + sx, startY + row * scale + sy, fg[0], fg[1], fg[2], 255);
            }
          }
        }
      }
    }
  }

  return encodeRGBAtoPNG(W, H, rgba);
}

module.exports = { createDayTrayPngBuffer };

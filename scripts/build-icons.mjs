import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

// 32x32 hand-crafted pixel-art winter icon:
// Rounded deep-navy badge (~10% transparent outer margin), luminous crescent moon,
// twinkling snow dots, snowy ridge, and cute chibi snowman with red scarf & top hat.
const ICON_MATRIX = [
  "................................",
  "................................",
  "................................",
  ".....bbbbbbbbbbbbbbbbbbbbbb.....",
  "....bNNNNNNNNNNNNNNNNNNNNNNb....",
  "...bNNNNNNNNNNNNNNNNNNNNNNNNb...",
  "...bNNNNMWYNNNNNNOOOOOONNNNNb...",
  "...bNNNMWYNNNNNNOOKKKKOONNNNb...",
  "...bNNNMWNNNNNNNOKKKKKKONNNNb...",
  "...bNNNNMWYNNNNNORRRRRGONNNNb...",
  "...bNNNNNWYNNNNNOOKKKKOONNNNb...",
  "...bNNNNNNNNNNNNOOOOOOOONNNNb...",
  "...bNNNNWNNNNNNOOWWWWWWOONNNb...",
  "...bNNNNNNNNNNOWWWWWWWWWIONNb...",
  "...bNNNSNNNNNNOWWKWWWWKWIONNb...",
  "...bNNNNNNNNNNOWPWWCCCWPIONNb...",
  "...bNNNNWNNNNNOWWWWCCWWWIONNb...",
  "...bNNNNNNNNNNNOOWWWWWWIIONNb...",
  "...bNNNNNTNNNNNNOORRRRROONNNb...",
  "...bNNNNNTTNNNOOWWWWWWrrONNNb...",
  "...bNNNNNNTNNOOWWWWWWWrrTONNb...",
  "...bNNNSNNNNNOWWWWKWWWWOTNNNb...",
  "...bNNNNNNNNNOWWWWWWWWWIONNNb...",
  "...bNNNNNNNNNOWWWWKWWWWIIONNb...",
  "...bNNNNNNNNNNOOWWWWWWIOONNNb...",
  "...bWWWWWWIIIIOOWWWWWWIOIWWWb...",
  "...bDDDDDDDDDDDDDDDDDDDDDDDDb...",
  "....bDDDDDDDDDDDDDDDDDDDDDDb....",
  ".....bbbbbbbbbbbbbbbbbbbbbb.....",
  "................................",
  "................................",
  "................................",
];

const PALETTE = {
  ".": [0, 0, 0, 0],
  b: [58, 74, 102, 255],
  N: [24, 31, 46, 255],
  O: [18, 22, 33, 255],
  W: [255, 255, 255, 255],
  I: [219, 234, 254, 255],
  D: [158, 192, 236, 255],
  S: [191, 219, 254, 255],
  M: [255, 253, 235, 255],
  Y: [253, 224, 71, 255],
  K: [30, 41, 59, 255],
  R: [225, 29, 72, 255],
  r: [159, 18, 57, 255],
  G: [34, 197, 94, 255],
  P: [253, 164, 175, 255],
  C: [249, 115, 22, 255],
  T: [120, 53, 15, 255],
};

// Verify matrix dimensions at load time
if (ICON_MATRIX.length !== 32) {
  throw new Error(`Expected 32 rows, got ${ICON_MATRIX.length}`);
}
for (let y = 0; y < 32; y += 1) {
  if (ICON_MATRIX[y].length !== 32) {
    throw new Error(`Row ${y} has length ${ICON_MATRIX[y].length}, expected 32`);
  }
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBytes = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 0);
  return Buffer.concat([len, typeBytes, data, crcBuf]);
}

function encodePng(rgba, width, height) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter type None
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function renderIconRgba(size) {
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    const sy = Math.min(31, Math.floor((y * 32) / size));
    const row = ICON_MATRIX[sy];
    for (let x = 0; x < size; x += 1) {
      const sx = Math.min(31, Math.floor((x * 32) / size));
      const ch = row[sx];
      const [r, g, b, a] = PALETTE[ch] ?? [0, 0, 0, 0];
      const idx = (y * size + x) * 4;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = a;
    }
  }
  return buf;
}

function renderIconPng(size) {
  return encodePng(renderIconRgba(size), size, size);
}

function buildIco(sizes) {
  const images = sizes.map((size) => ({ size, png: renderIconPng(size) }));
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = ICO
  header.writeUInt16LE(images.length, 4);

  const dirEntries = [];
  let offset = 6 + images.length * 16;
  for (const { size, png } of images) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0; // palette colors
    entry[3] = 0; // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...images.map((i) => i.png)]);
}

function buildIcns() {
  // Standard PNG-backed Apple ICNS types
  const chunks = [
    ["icp4", 16],
    ["icp5", 32],
    ["icp6", 64],
    ["ic07", 128],
    ["ic08", 256],
    ["ic09", 512],
    ["ic10", 1024],
  ].map(([ostype, size]) => {
    const png = renderIconPng(size);
    const entryHeader = Buffer.alloc(8);
    entryHeader.write(ostype, 0, 4, "ascii");
    entryHeader.writeUInt32BE(8 + png.length, 4);
    return Buffer.concat([entryHeader, png]);
  });

  const body = Buffer.concat(chunks);
  const header = Buffer.alloc(8);
  header.write("icns", 0, 4, "ascii");
  header.writeUInt32BE(8 + body.length, 4);
  return Buffer.concat([header, body]);
}

async function main() {
  const assetsDir = path.join(REPO_ROOT, "assets");
  await fs.mkdir(assetsDir, { recursive: true });

  // 1. 512x512 PNG preview & reference asset
  const pngPath = path.join(assetsDir, "AppIcon.png");
  await fs.writeFile(pngPath, renderIconPng(512));

  // 2. Multi-resolution Windows .ico (16, 32, 48, 256)
  const icoPath = path.join(assetsDir, "AppIcon.ico");
  await fs.writeFile(icoPath, buildIco([16, 32, 48, 256]));

  // 3. Multi-resolution macOS .icns (16..1024)
  const icnsPath = path.join(assetsDir, "AppIcon.icns");
  await fs.writeFile(icnsPath, buildIcns());

  console.log("Generated icons:", pngPath, icoPath, icnsPath);
}

main().catch((err) => {
  console.error("Icon build failed:", err);
  process.exit(1);
});

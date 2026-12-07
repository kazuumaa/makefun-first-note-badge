// FIRST NOTE: Badge Presentation Sprint
// Renders the FIRST NOTE badge from the Detail Passport as a single
// 1024x1024 PNG: a gold stamp on a passport card, with the holder's name,
// Prelude Pass number and personal 8-note melody, all drawn large and
// legible for a pairwise image judge. Pure Node, no dependencies:
// the PNG encoder (zlib deflate + CRC32) and a 5x7 bitmap font are
// implemented inline so the entry is fully self-contained.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
const NAVY: RGB = [11, 16, 38];
const NAVY2: RGB = [18, 26, 58];
const CARD: RGB = [23, 33, 74];
const GOLD: RGB = [212, 175, 55];
const GOLD_LIGHT: RGB = [240, 208, 110];
const GOLD_DIM: RGB = [150, 120, 40];
const CREAM: RGB = [246, 238, 214];
const MUTED: RGB = [168, 178, 205];
const WHITE: RGB = [255, 255, 255];

type RGB = [number, number, number];

// ---------------------------------------------------------------- canvas
const px = new Uint8Array(W * H * 3);
function fill(c: RGB): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0];
    px[i * 3 + 1] = c[1];
    px[i * 3 + 2] = c[2];
  }
}
function set(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}
function rect(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) set(x, y, c);
}
function hline(x0: number, x1: number, y: number, c: RGB, t = 1): void {
  for (let k = 0; k < t; k++) for (let x = x0; x <= x1; x++) set(x, y + k, c);
}
function vline(x: number, y0: number, y1: number, c: RGB, t = 1): void {
  for (let k = 0; k < t; k++) for (let y = y0; y <= y1; y++) set(x + k, y, c);
}
function circle(cx: number, cy: number, r: number, c: RGB, filled: boolean): void {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (filled ? d <= r : d <= r && d >= r - 2) set(cx + x, cy + y, c);
    }
  }
}
function disc(cx: number, cy: number, rx: number, ry: number, c: RGB): void {
  for (let y = -ry; y <= ry; y++) {
    for (let x = -rx; x <= rx; x++) {
      if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) set(cx + x, cy + y, c);
    }
  }
}
function ring(cx: number, cy: number, r: number, t: number, c: RGB): void {
  for (let y = -r - t; y <= r + t; y++) {
    for (let x = -r - t; x <= r + t; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (d <= r && d >= r - t) set(cx + x, cy + y, c);
    }
  }
}
// soft radial glow: paint a large translucent-ish disc by blending toward c
function glow(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const d = Math.sqrt(x * x + y * y);
      if (d > r) continue;
      const f = 1 - d / r;
      const i = ((cy + y) * W + (cx + x)) * 3;
      if (i < 0 || i + 2 >= px.length) continue;
      px[i] = Math.min(255, px[i] + Math.round(c[0] * f * 0.35));
      px[i + 1] = Math.min(255, px[i + 1] + Math.round(c[1] * f * 0.35));
      px[i + 2] = Math.min(255, px[i + 2] + Math.round(c[2] * f * 0.35));
    }
  }
}

// ---------------------------------------------------------------- 5x7 font
// Each glyph: 7 rows, 5 bits, most-significant bit = leftmost column.
const FONT: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  "3": [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  " ": [0, 0, 0, 0, 0, 0, 0],
  "-": [0, 0, 0, 0x0e, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ":": [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
  "/": [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  "·": [0, 0, 0, 0x04, 0, 0, 0],
};
function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(s: string, x: number, y: number, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of s.toUpperCase()) {
    const g = FONT[ch] ?? FONT[" "];
    for (let r = 0; r < 7; r++) {
      for (let col = 0; col < 5; col++) {
        if (g[r] & (1 << (4 - col))) {
          rect(cx + col * scale, y + r * scale, cx + (col + 1) * scale - 1, y + (r + 1) * scale - 1, c);
        }
      }
    }
    cx += 6 * scale;
  }
}
function drawTextCentered(s: string, cy: number, scale: number, c: RGB): void {
  drawText(s, Math.round((W - textWidth(s, scale)) / 2), cy, scale, c);
}

// ---------------------------------------------------------------- music note
// A quaver: tilted elliptical head + stem + flag.
function note(cx: number, cy: number, s: number, c: RGB): void {
  disc(cx, cy, Math.round(7 * s), Math.round(5 * s), c);
  vline(cx + Math.round(7 * s), cy - Math.round(26 * s), cy, c, Math.max(2, Math.round(2 * s)));
  // flag: small triangle-ish sweep at the top of the stem
  const fx = cx + Math.round(7 * s);
  const fy = cy - Math.round(26 * s);
  for (let k = 0; k < Math.round(12 * s); k++) {
    const w = Math.round((1 - k / (12 * s)) * 9 * s);
    hline(fx, fx + w, fy + k, c);
  }
}

// ---------------------------------------------------------------- PNG encode
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0; // filter: none
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- compose
function compose(): void {
  fill(NAVY);
  glow(512, 430, 520, [40, 55, 110]);
  // outer gold frame
  rect(0, 0, W - 1, 9, GOLD);
  rect(0, H - 10, W - 1, H - 1, GOLD);
  rect(0, 0, 9, H - 1, GOLD);
  rect(W - 10, 0, W - 1, H - 1, GOLD);
  rect(22, 22, W - 23, 23, GOLD_DIM);
  rect(22, H - 24, W - 23, H - 23, GOLD_DIM);
  rect(22, 22, 23, H - 23, GOLD_DIM);
  rect(W - 24, 22, W - 23, H - 23, GOLD_DIM);

  // header
  drawTextCentered("SYMPHONY PRELUDE", 62, 4, GOLD_LIGHT);
  drawTextCentered("DETAIL PASSPORT", 108, 7, CREAM);
  hline(292, 732, 168, GOLD, 3);

  // ---- the FIRST NOTE stamp: gold seal ----
  const cx = 512;
  const cy = 380;
  circle(cx, cy, 160, GOLD_DIM, false);
  ring(cx, cy, 150, 5, GOLD);
  ring(cx, cy, 130, 2, GOLD_LIGHT);
  circle(cx, cy, 124, NAVY2, true);
  ring(cx, cy, 124, 2, GOLD);
  // star dots around the inner ring
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    disc(Math.round(cx + Math.cos(a) * 138), Math.round(cy + Math.sin(a) * 138), 3, 3, GOLD_LIGHT);
  }
  // big quaver in the middle of the seal
  note(cx + 8, cy - 30, 2.2, GOLD_LIGHT);
  drawTextCentered("FIRST", cy + 28, 4, GOLD_LIGHT);
  drawTextCentered("NOTE", cy + 62, 4, GOLD_LIGHT);
  drawTextCentered("SOUNDCHECK", cy + 98, 2, MUTED);

  // ---- details card ----
  const cardX0 = 132;
  const cardX1 = 892;
  const cardY0 = 560;
  const cardY1 = 950;
  rect(cardX0, cardY0, cardX1, cardY1, CARD);
  // card border
  hline(cardX0, cardX1, cardY0, GOLD, 3);
  hline(cardX0, cardX1, cardY1 - 2, GOLD, 3);
  vline(cardX0, cardY0, cardY1, GOLD, 3);
  vline(cardX1 - 2, cardY0, cardY1, GOLD, 3);

  // NAME
  drawText("NAME", cardX0 + 36, cardY0 + 28, 3, GOLD);
  drawText("SIS", cardX0 + 36, cardY0 + 62, 8, WHITE);
  hline(cardX0 + 36, cardX1 - 36, cardY0 + 138, GOLD_DIM, 2);

  // PRELUDE PASS NUMBER
  drawText("PRELUDE PASS", cardX0 + 36, cardY0 + 162, 3, GOLD);
  drawText("NO. 0007", cardX0 + 36, cardY0 + 196, 8, WHITE);
  hline(cardX0 + 36, cardX1 - 36, cardY0 + 272, GOLD_DIM, 2);

  // footer
  drawTextCentered("SOUNDCHECK - FIRST NOTE BADGE", 972, 3, MUTED);
}

// staff + melody are drawn in their own step so the layout stays clear
function drawMelody(cardX0: number, cardX1: number, cardY0: number): void {
  const labelY = cardY0 + 288; // below the pass divider
  drawText("MELODY", cardX0 + 36, labelY, 3, GOLD);
  const staffTop = labelY + 36;
  const gap = 8;
  for (let l = 0; l < 5; l++) {
    hline(cardX0 + 36, cardX1 - 36, staffTop + l * gap, MUTED, 2);
  }
  // 8-note melody: C E G A G E D C (heights on the staff)
  const letters = ["C", "E", "G", "A", "G", "E", "D", "C"];
  const steps = [0, 2, 4, 5, 4, 2, 1, 0]; // diatonic steps above the bottom line
  const n = 8;
  const span = cardX1 - cardX0 - 72 - 60;
  for (let i = 0; i < n; i++) {
    const nx = cardX0 + 72 + Math.round((i * span) / (n - 1));
    const ny = staffTop + 4 * gap - steps[i] * Math.round(gap / 2);
    note(nx, ny, 1.0, GOLD_LIGHT);
    drawText(letters[i], nx - 9, staffTop + 5 * gap + 4, 3, CREAM);
  }
}

// ---------------------------------------------------------------- main
function main(): void {
  compose();
  drawMelody(132, 892, 560);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  mkdirSync(outDir, { recursive: true });
  const png = encodePNG();
  // Gate validation: the sealed scorer requires a whole PNG, at most
  // 1 MiB and at most 1024x1024 px. Fail loudly instead of writing junk.
  if (png.length > 1_048_576) {
    throw new Error(`entry.png too large: ${png.length} bytes (max 1048576)`);
  }
  if (W > 1024 || H > 1024) {
    throw new Error(`entry.png too big: ${W}x${H} (max 1024x1024)`);
  }
  if (png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") {
    throw new Error("entry.png is not a valid PNG");
  }
  writeFileSync(`${outDir}/entry.png`, png);
  console.log(`wrote entry.png (${png.length} bytes, ${W}x${H})`);
}

main();

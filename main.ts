// The Cat Who Definitely Didn't Touch the Sofa
// One deterministic image, drawn entirely from code. No dependencies,
// no fonts, no text: the joke has to read from shapes alone.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const W = 1280;
const H = 960;

type RGBA = [number, number, number, number];
const px = new Uint8Array(W * H * 4);

function paint(x: number, y: number, c: RGBA): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  const a = c[3] / 255;
  px[i] = Math.round(c[0] * a + px[i] * (1 - a));
  px[i + 1] = Math.round(c[1] * a + px[i + 1] * (1 - a));
  px[i + 2] = Math.round(c[2] * a + px[i + 2] * (1 - a));
  px[i + 3] = 255;
}

const solid = (r: number, g: number, b: number): RGBA => [r, g, b, 255];
const veil = (r: number, g: number, b: number, a: number): RGBA => [r, g, b, a];

function rect(x0: number, y0: number, x1: number, y1: number, c: RGBA): void {
  for (let y = Math.floor(y0); y < y1; y++)
    for (let x = Math.floor(x0); x < x1; x++) paint(x, y, c);
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGBA): void {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) paint(x, y, c);
    }
}

function disc(cx: number, cy: number, r: number, c: RGBA): void {
  ellipse(cx, cy, r, r, c);
}

// Rounded rectangle via four corner discs plus the cross of rects.
function slab(x0: number, y0: number, x1: number, y1: number, r: number, c: RGBA): void {
  rect(x0 + r, y0, x1 - r, y1, c);
  rect(x0, y0 + r, x1, y1 - r, c);
  disc(x0 + r, y0 + r, r, c);
  disc(x1 - r, y0 + r, r, c);
  disc(x0 + r, y1 - r, r, c);
  disc(x1 - r, y1 - r, r, c);
}

// Rotated rounded slab (for the toppled cushion): test each pixel in
// the rotated frame instead of transforming the shape.
function tiltedSlab(
  cx: number, cy: number, w: number, h: number, r: number,
  angleDeg: number, c: RGBA,
): void {
  const t = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(t);
  const sin = Math.sin(t);
  const reach = Math.hypot(w, h) / 2 + 2;
  for (let y = Math.floor(cy - reach); y <= cy + reach; y++)
    for (let x = Math.floor(cx - reach); x <= cx + reach; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const u = Math.abs(dx * cos + dy * sin);
      const v = Math.abs(-dx * sin + dy * cos);
      const qu = Math.max(u - (w / 2 - r), 0);
      const qv = Math.max(v - (h / 2 - r), 0);
      if (qu * qu + qv * qv <= r * r && u <= w / 2 && v <= h / 2) paint(x, y, c);
    }
}

function tri(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, c: RGBA,
): void {
  const minX = Math.floor(Math.min(ax, bx, cx));
  const maxX = Math.ceil(Math.max(ax, bx, cx));
  const minY = Math.floor(Math.min(ay, by, cy));
  const maxY = Math.ceil(Math.max(ay, by, cy));
  const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const w0 = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area;
      const w1 = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area;
      const w2 = 1 - w0 - w1;
      if (w0 >= 0 && w1 >= 0 && w2 >= 0) paint(x, y, c);
    }
}

// Thick line segment with round caps, drawn by stamping discs.
function stroke(
  x0: number, y0: number, x1: number, y1: number, width: number, c: RGBA,
): void {
  const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    disc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, width / 2, c);
  }
}

// Quadratic curve, same stamping trick.
function curve(
  x0: number, y0: number, cx: number, cy: number,
  x1: number, y1: number, width: number, c: RGBA,
): void {
  const steps = 90;
  let prevX = x0;
  let prevY = y0;
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const u = 1 - t;
    const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
    const y = u * u * y0 + 2 * u * t * cy + t * t * y1;
    stroke(prevX, prevY, x, y, width, c);
    prevX = x;
    prevY = y;
  }
}

// --- PNG encoding (own encoder, zlib only for the IDAT stream) ---

const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let v = n;
  for (let k = 0; k < 8; k++) v = v & 1 ? 0xedb88320 ^ (v >>> 1) : v >>> 1;
  crcTable[n] = v;
}

function crc32(buf: Uint8Array): number {
  let v = 0xffffffff;
  for (let i = 0; i < buf.length; i++)
    v = crcTable[(v ^ buf[i]) & 0xff] ^ (v >>> 8);
  return (v ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function encodePng(): Uint8Array {
  const ihdr = new Uint8Array(13);
  const hv = new DataView(ihdr.buffer);
  hv.setUint32(0, W);
  hv.setUint32(4, H);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = new Uint8Array(H * (1 + W * 4));
  for (let y = 0; y < H; y++)
    raw.set(px.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", new Uint8Array(0)),
  ];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const png = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    png.set(p, at);
    at += p.length;
  }
  return png;
}

// --- Palette ---
const WALL = solid(243, 227, 198);
const WALL_SHADE = solid(232, 211, 176);
const FLOOR = solid(176, 122, 74);
const FLOOR_LINE = solid(150, 100, 58);
const RUG = solid(196, 90, 70);
const RUG_RING = solid(222, 150, 104);
const SOFA = solid(31, 111, 107);
const SOFA_DARK = solid(22, 84, 82);
const SOFA_LIGHT = solid(47, 135, 129);
const SOFA_DEEP = solid(15, 62, 61);
const MUSTARD = solid(232, 170, 60);
const CORAL = solid(226, 110, 84);
const STUFFING = solid(250, 246, 236);
const CLAW = solid(240, 232, 200);
const CAT = solid(238, 146, 58);
const CAT_DARK = solid(205, 108, 36);
const CAT_CREAM = solid(253, 231, 196);
const PINK = solid(240, 140, 150);
const INK = solid(46, 34, 28);
const WHITE = solid(255, 255, 255);

// A little burst of shed fur: three short strokes fanning out.
function tuft(x: number, y: number, s: number, c: RGBA): void {
  stroke(x - 14 * s, y + 4 * s, x + 2 * s, y - 8 * s, 5 * s, c);
  stroke(x - 4 * s, y + 7 * s, x + 10 * s, y - 7 * s, 5 * s, c);
  stroke(x + 6 * s, y + 6 * s, x + 18 * s, y - 3 * s, 5 * s, c);
}

// Cotton stuffing escaping from a tear: a cluster of pale puffs.
function stuffingPuff(x: number, y: number, s: number): void {
  disc(x, y, 20 * s, STUFFING);
  disc(x - 18 * s, y + 7 * s, 14 * s, STUFFING);
  disc(x + 18 * s, y + 6 * s, 15 * s, STUFFING);
  disc(x + 2 * s, y - 13 * s, 13 * s, STUFFING);
}

// Four parallel claw slashes, the classic signature.
function clawMarks(x: number, y: number, len: number, gap: number, width: number): void {
  for (let i = 0; i < 4; i++) {
    const sx = x + i * gap;
    curve(sx, y, sx + len * 0.28, y + len * 0.45, sx + len * 0.34, y + len, width, CLAW);
  }
}

function pawPrint(x: number, y: number, s: number, c: RGBA): void {
  ellipse(x, y, 17 * s, 13 * s, c);
  disc(x - 20 * s, y - 14 * s, 7 * s, c);
  disc(x - 7 * s, y - 20 * s, 7 * s, c);
  disc(x + 7 * s, y - 20 * s, 7 * s, c);
  disc(x + 20 * s, y - 14 * s, 7 * s, c);
}

function drawRoom(): void {
  rect(0, 0, W, 648, WALL);
  rect(0, 600, W, 648, WALL_SHADE);
  rect(0, 648, W, H, FLOOR);
  for (let y = 700; y < H; y += 56) rect(0, y, W, y + 5, FLOOR_LINE);
  for (let x = 120; x < W; x += 260) rect(x, 648, x + 5, H, FLOOR_LINE);

  // Picture frame hanging crooked — something climbed past it.
  tiltedSlab(268, 168, 300, 210, 10, -7, solid(120, 78, 46));
  tiltedSlab(268, 168, 262, 174, 6, -7, solid(174, 205, 214));
  disc(205, 128, 34, MUSTARD);
  tri(160, 238, 268, 150, 380, 238, solid(96, 140, 110));

  // Wall clock knocked crooked, hands frozen at the moment of the crime.
  disc(1064, 152, 76, solid(120, 78, 46));
  disc(1064, 152, 62, STUFFING);
  stroke(1064, 152, 1032, 116, 9, INK);
  stroke(1064, 152, 1104, 176, 9, INK);
  disc(1064, 152, 9, CORAL);
  disc(1064, 104, 6, INK);
  disc(1112, 152, 6, INK);
  disc(1064, 200, 6, INK);
  disc(1016, 152, 6, INK);

  // Rug under everything.
  ellipse(600, 862, 560, 98, RUG);
  ellipse(600, 862, 492, 80, RUG_RING);
  ellipse(600, 862, 424, 62, RUG);
}

function drawSofa(): void {
  ellipse(490, 752, 450, 44, veil(90, 50, 30, 90)); // ground shadow

  slab(118, 292, 872, 640, 56, SOFA_DARK); // backrest shell
  slab(206, 330, 508, 566, 40, SOFA); // left back cushion
  slab(522, 330, 788, 566, 40, SOFA); // right back cushion
  slab(196, 540, 516, 700, 34, SOFA_LIGHT); // left seat cushion
  slab(516, 540, 800, 700, 34, SOFA_LIGHT); // right seat cushion
  slab(66, 424, 238, 736, 52, SOFA); // left arm
  slab(752, 424, 924, 736, 52, SOFA); // right arm
  slab(120, 690, 872, 748, 22, SOFA_DARK); // base rail
  rect(168, 744, 196, 786, solid(80, 54, 36));
  rect(796, 744, 824, 786, solid(80, 54, 36));

  // Seam piping on the cushions.
  stroke(206, 566, 508, 566, 6, SOFA_DARK);
  stroke(522, 566, 788, 566, 6, SOFA_DARK);
  stroke(516, 552, 516, 692, 6, SOFA);

  // A mustard throw pillow, shoved sideways.
  tiltedSlab(300, 462, 168, 168, 38, 14, MUSTARD);
  tiltedSlab(300, 462, 126, 126, 30, 14, solid(240, 186, 86));
}

function drawEvidence(): void {
  // 1) The cat-shaped dent pressed into the right back cushion:
  //    body hollow, head hollow, two ear points. Nobody sat here. Sure.
  const DENT = solid(24, 78, 76);
  ellipse(657, 474, 100, 78, DENT);
  disc(657, 386, 54, DENT);
  tri(618, 356, 626, 314, 650, 344, DENT);
  tri(696, 356, 688, 314, 664, 344, DENT);
  // Fabric creases radiating from the hollow sell "pressed in".
  stroke(560, 430, 596, 452, 7, SOFA_DARK);
  stroke(754, 430, 718, 452, 7, SOFA_DARK);
  stroke(566, 522, 600, 508, 7, SOFA_DARK);
  stroke(748, 522, 714, 508, 7, SOFA_DARK);
  stroke(657, 330, 657, 356, 7, SOFA_DARK);
  // Rim light under the hollow so it reads as pressed-in, not painted.
  curve(578, 512, 657, 566, 738, 512, 9, SOFA_LIGHT);
  tuft(620, 452, 1.5, CAT_CREAM);
  tuft(688, 492, 1.3, CAT);
  tuft(652, 392, 1.2, CAT_CREAM);

  // 2) Claw slashes across the left seat cushion, stuffing escaping.
  clawMarks(356, 570, 88, 32, 11);
  stuffingPuff(452, 646, 1.15);
  stuffingPuff(398, 620, 0.8);

  // 3) Fresh scratches down the right armrest — the climbing route.
  clawMarks(786, 470, 108, 27, 10);
  tuft(848, 640, 1.4, CAT);
  tuft(792, 690, 1.2, CAT_CREAM);

  // 4) The coral cushion that "fell" — face-down on the floor,
  //    torn corner, stuffing spilling onto the rug.
  ellipse(300, 846, 190, 30, veil(90, 50, 30, 90));
  tiltedSlab(296, 788, 330, 150, 44, -13, CORAL);
  tiltedSlab(296, 788, 272, 104, 36, -13, solid(236, 130, 104));
  clawMarks(196, 736, 78, 30, 10);
  stuffingPuff(430, 826, 1.25);
  stuffingPuff(478, 856, 0.9);
  tuft(352, 760, 1.4, CAT_CREAM);
  tuft(238, 818, 1.3, CAT);

  // 5) Shed fur absolutely everywhere it shouldn't be.
  const furSpots: Array<[number, number, number]> = [
    [262, 372, 1.2], [452, 408, 1.1], [560, 612, 1.3], [700, 648, 1.2],
    [150, 520, 1.3], [880, 560, 1.2], [520, 820, 1.4], [640, 872, 1.2],
    [760, 806, 1.3], [120, 880, 1.2], [430, 900, 1.1], [590, 356, 1.0],
  ];
  furSpots.forEach(([x, y, s], i) => tuft(x, y, s, i % 2 ? CAT : CAT_CREAM));

  // 6) A trail of paw prints leading away from the scene of the crime,
  //    straight to where a certain someone is sitting.
  const printInk = veil(96, 48, 34, 150);
  pawPrint(528, 800, 1.0, printInk);
  pawPrint(624, 844, 1.05, printInk);
  pawPrint(724, 806, 1.1, printInk);
  pawPrint(818, 852, 1.15, printInk);
}

function drawCat(): void {
  const cx = 1046;
  ellipse(cx, 902, 196, 34, veil(90, 50, 30, 100)); // shadow

  // Tail curled around the front, tip resting by the paws.
  curve(cx + 128, 820, cx + 238, 872, cx + 60, 916, 52, CAT);
  curve(cx + 60, 916, cx - 60, 930, cx - 168, 892, 52, CAT);
  stroke(cx + 196, 852, cx + 176, 892, 16, CAT_DARK);
  stroke(cx + 120, 896, cx + 104, 926, 16, CAT_DARK);
  stroke(cx - 120, 908, cx - 104, 880, 16, CAT_DARK);

  // Haunches and upright body — sitting like a little statue of innocence.
  ellipse(cx - 128, 800, 82, 104, CAT);
  ellipse(cx + 128, 800, 82, 104, CAT);
  ellipse(cx, 742, 152, 178, CAT);
  ellipse(cx, 770, 96, 132, CAT_CREAM); // chest bib
  stroke(cx - 138, 700, cx - 104, 716, 13, CAT_DARK); // flank stripes
  stroke(cx + 138, 700, cx + 104, 716, 13, CAT_DARK);
  stroke(cx - 146, 758, cx - 112, 772, 13, CAT_DARK);
  stroke(cx + 146, 758, cx + 112, 772, 13, CAT_DARK);

  // Front legs planted neatly together, paws side by side.
  slab(cx - 88, 716, cx - 14, 892, 34, CAT);
  slab(cx + 14, 716, cx + 88, 892, 34, CAT);
  ellipse(cx - 51, 892, 52, 26, CAT);
  ellipse(cx + 51, 892, 52, 26, CAT);
  curve(cx - 88, 740, cx - 96, 820, cx - 92, 884, 7, CAT_DARK);
  curve(cx + 88, 740, cx + 96, 820, cx + 92, 884, 7, CAT_DARK);
  curve(cx - 14, 748, cx - 10, 826, cx - 14, 886, 7, CAT_DARK);
  curve(cx + 14, 748, cx + 10, 826, cx + 14, 886, 7, CAT_DARK);
  stroke(cx - 66, 884, cx - 66, 902, 6, CAT_DARK); // toe lines
  stroke(cx - 38, 884, cx - 38, 902, 6, CAT_DARK);
  stroke(cx + 38, 884, cx + 38, 902, 6, CAT_DARK);
  stroke(cx + 66, 884, cx + 66, 902, 6, CAT_DARK);

  // Tail wrapped around the front of the paws, striped tip on show.
  curve(cx + 172, 848, cx + 56, 916, cx - 116, 904, 44, CAT);
  stroke(cx + 98, 888, cx + 84, 916, 14, CAT_DARK);
  stroke(cx + 24, 902, cx + 12, 928, 14, CAT_DARK);
  stroke(cx - 50, 902, cx - 58, 926, 14, CAT_DARK);
  disc(cx - 124, 902, 23, CAT_CREAM);

  // Ears up, alert and blameless.
  tri(cx - 138, 428, cx - 118, 272, cx - 28, 372, CAT);
  tri(cx + 138, 428, cx + 118, 272, cx + 28, 372, CAT);
  tri(cx - 112, 404, cx - 102, 316, cx - 52, 374, PINK);
  tri(cx + 112, 404, cx + 102, 316, cx + 52, 374, PINK);

  // Head: round, front-facing, staring straight at the viewer.
  disc(cx, 478, 152, CAT);
  ellipse(cx - 96, 540, 58, 46, CAT);
  ellipse(cx + 96, 540, 58, 46, CAT);
  // Forehead stripes.
  stroke(cx - 44, 352, cx - 40, 392, 12, CAT_DARK);
  stroke(cx, 344, cx, 386, 12, CAT_DARK);
  stroke(cx + 44, 352, cx + 40, 392, 12, CAT_DARK);
  // Cheek stripes.
  stroke(cx - 148, 500, cx - 112, 510, 11, CAT_DARK);
  stroke(cx + 148, 500, cx + 112, 510, 11, CAT_DARK);

  // The face of total innocence: huge round eyes, raised brows,
  // tiny mouth. Not a flicker of guilt anywhere.
  curve(cx - 96, 420, cx - 62, 398, cx - 28, 420, 9, CAT_DARK); // brows
  curve(cx + 28, 420, cx + 62, 398, cx + 96, 420, 9, CAT_DARK);
  ellipse(cx - 62, 478, 38, 46, WHITE);
  ellipse(cx + 62, 478, 38, 46, WHITE);
  ellipse(cx - 62, 482, 20, 28, INK);
  ellipse(cx + 62, 482, 20, 28, INK);
  disc(cx - 70, 466, 9, WHITE); // catchlights
  disc(cx + 54, 466, 9, WHITE);
  disc(cx - 54, 494, 5, WHITE);
  disc(cx + 70, 494, 5, WHITE);

  ellipse(cx, 566, 76, 50, CAT_CREAM); // muzzle
  tri(cx - 18, 540, cx + 18, 540, cx, 562, PINK); // nose
  curve(cx, 562, cx - 4, 584, cx - 30, 586, 7, INK); // mouth, left half
  curve(cx, 562, cx + 4, 584, cx + 30, 586, 7, INK); // mouth, right half
  ellipse(cx - 108, 552, 26, 15, veil(240, 140, 150, 110)); // blush
  ellipse(cx + 108, 552, 26, 15, veil(240, 140, 150, 110));

  // Whiskers, fanned wide and unbothered.
  const whisker = solid(250, 248, 242);
  stroke(cx - 70, 548, cx - 196, 522, 6, whisker);
  stroke(cx - 72, 566, cx - 200, 566, 6, whisker);
  stroke(cx - 70, 584, cx - 192, 612, 6, whisker);
  stroke(cx + 70, 548, cx + 196, 522, 6, whisker);
  stroke(cx + 72, 566, cx + 200, 566, 6, whisker);
  stroke(cx + 70, 584, cx + 192, 612, 6, whisker);

  // Punchline: a wad of sofa stuffing still stuck on top of the head,
  // and a smaller tuft caught on one whisker. The cat has not noticed.
  stuffingPuff(cx + 34, 330, 1.05);
  stuffingPuff(cx - 168, 560, 0.55);
  tuft(cx - 51, 872, 1.0, STUFFING);
}

drawRoom();
drawSofa();
drawEvidence();
drawCat();

const outPath = process.env.OUTPUT_PATH ?? process.argv[2] ?? "/output/entry.png";
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, encodePng());
console.log(`wrote ${outPath} (${W}x${H})`);

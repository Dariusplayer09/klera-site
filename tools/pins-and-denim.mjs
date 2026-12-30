/* Makes two things for the company page, with nothing but Node and cwebp:
   - our own symbols for the pins (a sum, a triangle, a root), as outlines in assets/kit/pin3d/pins.json;
   - the app's denim (NeuraBoard/Pins/DenimWeave.swift) as a tile that repeats, assets/company/denim.webp.

     node tools/pins-and-denim.mjs

   A symbol is a few straight or bent lines with one width and round ends, on the pins' square of 768. */
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname;

// ---------------------------------------------------------------- the pins
const SYMBOLS = {
  sum: { wide: 33, lines: [[[532, 262], [528, 196], [246, 196], [412, 384], [246, 572], [532, 572], [538, 502]]] },
  triangle: { wide: 34, lines: [[[384, 178], [604, 560], [164, 560], [384, 178]]] },
  root: { wide: 32, lines: [[[150, 424], [220, 386], [306, 566], [412, 216], [622, 216]]] },
};

function outline({ wide, lines }) {
  const n = 384, u = 768 / n, f = new Float64Array(n * n);
  const segs = lines.flatMap((l) => l.slice(1).map((b, i) => [l[i], b]));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let best = 1e9;
    for (const [[ax, ay], [bx, by]] of segs) {
      const px = (x + .5) * u, py = (y + .5) * u, dx = bx - ax, dy = by - ay;
      const t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
      best = Math.min(best, Math.hypot(px - ax - t * dx, py - ay - t * dy));
    }
    f[y * n + x] = wide - best;
  }
  // Round the crossings of the outline into loops (marching squares).
  const next = new Map(), key = (p) => p[2];
  const cut = (x0, y0, x1, y1) => { const a = f[y0 * n + x0], b = f[y1 * n + x1], t = a / (a - b); return [(x0 + t * (x1 - x0) + .5) * u, (y0 + t * (y1 - y0) + .5) * u, `${x0},${y0},${x1},${y1}`]; };
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) {
    const on = [f[y * n + x] > 0, f[y * n + x + 1] > 0, f[(y + 1) * n + x + 1] > 0, f[(y + 1) * n + x] > 0];
    const edges = [on[0] !== on[1] && cut(x, y, x + 1, y), on[1] !== on[2] && cut(x + 1, y, x + 1, y + 1), on[3] !== on[2] && cut(x, y + 1, x + 1, y + 1), on[0] !== on[3] && cut(x, y, x, y + 1)].filter(Boolean);
    for (let i = 0; i + 1 < edges.length; i += 2) for (const [a, b] of [[edges[i], edges[i + 1]], [edges[i + 1], edges[i]]]) next.set(key(a), [...(next.get(key(a)) || []), b]);
  }
  const loops = [], seen = new Set();
  for (const [start, ends] of next) {
    if (seen.has(start)) continue;
    const loop = []; let at = ends[0], from = start;
    while (at && !seen.has(at[2])) { seen.add(at[2]); loop.push([at[0], at[1]]); const go = next.get(at[2]).find((p) => p[2] !== from && !seen.has(p[2])); from = at[2]; at = go; }
    if (loop.length > 20) loops.push(simple(loop));
  }
  return loops;
}
/* Fewer points where the outline is straight. */
function simple(loop) {
  const half = loop.length >> 1, run = (p) => {
    if (p.length < 3) return p;
    const [a, b] = [p[0], p.at(-1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let far = 0, at = 0;
    p.forEach((q, i) => { const d = Math.abs((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / l; if (d > far) { far = d; at = i; } });
    return far < .3 ? [a, b] : [...run(p.slice(0, at + 1)).slice(0, -1), ...run(p.slice(at))];
  };
  return [...run(loop.slice(0, half + 1)).slice(0, -1), ...run([...loop.slice(half), loop[0]]).slice(0, -1)];
}
/* The data file's way of writing: start, then control, control, end, each as a step from the last, in 1/32. */
function curves(loop) {
  const p = loop.map((q) => q.map((v) => Math.round(v * 32))), out = [...p[0]];
  for (let i = 0; i < p.length; i++) {
    const [a, b] = [p[i], p[(i + 1) % p.length]], d = [b[0] - a[0], b[1] - a[1]], one = d.map((v) => Math.round(v / 3)), two = d.map((v) => Math.round(v * 2 / 3));
    out.push(...one, two[0] - one[0], two[1] - one[1], d[0] - two[0], d[1] - two[1]);
  }
  return out;
}
const file = join(root, "assets/kit/pin3d/pins.json"), data = JSON.parse(readFileSync(file, "utf8"));
data.about = "Outlines of our own drawings as cubic curves (the infinity sign and the bulb from the app, the rest from tools/pins-and-denim.mjs): start, then control, control, end; steps of 1/32 on a square of 768, y down.";
for (const [name, s] of Object.entries(SYMBOLS)) { data.shapes[name] = outline(s).map(curves); console.log(name, data.shapes[name].length, "loops", data.shapes[name].flat().length, "numbers"); }
writeFileSync(file, JSON.stringify(data) + "\n");

// ---------------------------------------------------------------- the denim
const n = 384, low = [0x1D, 0x33, 0x54], high = [0x7C, 0x9C, 0xC4], turn = 2 * Math.PI, mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) & 0xFFFF) / 65535; };
const noise = (x, y, px, py) => { const i = Math.floor(x), j = Math.floor(y), s = (v) => v * v * (3 - 2 * v), u = s(x - i), v = s(y - j), h = (a, b) => hash(((a % px) + px) % px, ((b % py) + py) % py); return mix(mix(h(i, j), h(i + 1, j), u), mix(h(i, j + 1), h(i + 1, j + 1), u), v); };
const height = new Float64Array(n * n), light = new Float64Array(n * n), k = 512 / n;
for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
  const X = x * k, Y = y * k;
  const twill = .5 + .5 * Math.sin((X + Y * .875 + noise(X * 10 / 512, Y * 10 / 512, 10, 10) * 5) * turn / 8);
  const yarn = .5 + .5 * Math.sin(X * turn * 96 / 512 + noise(X * 51 / 512, Y * 5 / 512, 51, 5) * 3);
  height[y * n + x] = .7 * twill + .3 * yarn;
  light[y * n + x] = .44 + .36 * twill * (.6 + .4 * yarn);
}
const px = Buffer.alloc(n * n * 3);
for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
  const at = (a, b) => height[((b + n) % n) * n + (a + n) % n], slope = (at(x - 1, y) - at(x + 1, y)) * .16 + (at(x, y - 1) - at(x, y + 1)) * .2;
  const grain = .88 + .24 * hash(x, y), b = light[y * n + x];
  for (let c = 0; c < 3; c++) px[(y * n + x) * 3 + c] = Math.max(0, Math.min(255, mix(low[c], high[c], b) * grain * (1 + slope)));
}
const raw = join(tmpdir(), `denim-${process.pid}.ppm`);
writeFileSync(raw, Buffer.concat([Buffer.from(`P6\n${n} ${n}\n255\n`), px]));
execFileSync("cwebp", ["-quiet", "-q", "62", "-m", "6", raw, "-o", join(root, "assets/company/denim.webp")]);
rmSync(raw);

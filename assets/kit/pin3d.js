/* Klera's pins in three dimensions: hard enamel, or engraved metal under coloured foil, cut and lit as in the app
   (NeuraBoard/Pins). One plain file, WebGL2, no libraries. The outlines are in pin3d/pins.json next to it.

   const pin = KleraPin.mount(canvas, "foil-infinity", { spin: true, onturn(angle, held) {} })
     null when the browser can't draw it well: whatever picture the page shows stays as it is. The canvas is empty until
     onready, so show the picture until then.
     Names: infinity, and infinity-foil. The app has more pins, but their symbols are Apple's SF Symbols, which may not be
     used outside an app; the infinity sign in pins.json is drawn by us. Draw any other symbol yourself before adding it.
     spin: turns slowly by itself. onturn: called with every new angle, in radians; held says a finger is on it.
     onready: called once, when the first picture is on the canvas (which also gets data-pin="ready").
     A finger or the mouse turns it, a tap turns it over, the arrow keys turn it when it has the focus.
   pin.set(name)      another pin, turned in edge-on
   pin.turnTo(angle)  turns there and stays; radians, 0 is the face, Math.PI the back
   pin.stop()  pin.start()  pin.destroy()

   The canvas keeps the size the page's CSS gives it, and its background is see-through. All pins share one WebGL
   context, which nothing uses while they rest or are off the screen. The arithmetic runs in a worker made from a blob;
   where a page forbids that (Content-Security-Policy without worker-src blob:) it runs on the page instead. */
(() => {
"use strict";

const home = document.currentScript?.src || [...document.scripts].map((s) => s.src).find((s) => /\/pin3d\.js(\?|$)/.test(s)) || new URL("kit/pin3d.js", location.href).href;
const DATA = new URL("pin3d/pins.json", home).href;

// ---------------------------------------------------------------- the pins (PinDesign.swift)

const GOLD = [1, 0.80, 0.42], SILVER = [0.93, 0.94, 0.96], ROSE = [0.98, 0.66, 0.52];
const PAINTS = [[0x2F6FD6, 0x123A86, GOLD], [0xC5302F, 0x6B0F16, ROSE], [0x0E9A78, 0x04513F, GOLD], [0xE08A12, 0x8A3E06, GOLD],
  [0x6A3FC4, 0x33176E, SILVER], [0x1794B8, 0x07485F, SILVER], [0xDF5A24, 0x7B1F0A, GOLD], [0xC43A83, 0x6A1245, ROSE],
  [0x3853C8, 0x16236B, ROSE], [0x3E8E3C, 0x1B4F1C, GOLD], [0x12A3A0, 0x065654, SILVER], [0xB9861B, 0x68460A, GOLD]];
const ORDER = ["angle", "function", "sum", "triangle", "infinity", "atom", "wave", "root", "bolt", "dice", "magnet"];
const rgb = (h) => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];

function design(name) {
  const text = String(name), foil = /^foil-|-foil$/.test(text), shape = text.replace(/^foil-|-foil$/, ""), place = ORDER.indexOf(shape);
  if (place < 0) return null;
  const [color, deep, metal] = PAINTS[place % PAINTS.length];
  return { key: (foil ? "foil-" : "") + shape, shape, foil, plate: place % 6, color: rgb(color), deep: rgb(deep), metal };
}

// ---------------------------------------------------------------- the workshop

/** The pin's square, and how far its back lies below its edge: a straight side, then a small bevel. */
const SIZES = { SQUARE: 768, SIDE: 5, BEVEL: 6 }, { SQUARE, SIDE, BEVEL } = SIZES;

/** All the arithmetic, and nothing from outside: it is sent to a worker as text, so that the page never waits for it. */
const workshop = ({ SQUARE, SIDE, BEVEL }) => {
  // ---------------------------------------------------------------- shapes, on the app's square of 768, y down

  const MID = SQUARE / 2;

  /** Curves from the data file as short straight pieces: [x0, y0, x1, y1, …]. */
  function pieces(loops, scale) {
    const out = [];
    for (const v of loops) {
      let x = v[0], y = v[1];
      const at = (n) => MID + (n / 32 - MID) * scale;
      for (let i = 2; i < v.length; i += 6) {
        const x1 = x + v[i], y1 = y + v[i + 1], x2 = x1 + v[i + 2], y2 = y1 + v[i + 3], x3 = x2 + v[i + 4], y3 = y2 + v[i + 5];
        const long = (Math.hypot(x1 - x, y1 - y) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2)) / 32 * scale;
        const flat = Math.abs((x1 - x) * (y3 - y) - (y1 - y) * (x3 - x)) + Math.abs((x2 - x) * (y3 - y) - (y2 - y) * (x3 - x)) < 40;
        const n = flat ? 1 : Math.max(2, Math.ceil(long / 1.1));
        let px = x, py = y;
        for (let k = 1; k <= n; k++) {
          const t = k / n, s = 1 - t, a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, d = t * t * t;
          const qx = a * x + b * x1 + c * x2 + d * x3, qy = a * y + b * y1 + c * y2 + d * y3;
          out.push(at(px), at(py), at(qx), at(qy));
          px = qx; py = qy;
        }
        x = x3; y = y3;
      }
    }
    return new Float64Array(out);
  }

  /** The outline of a foil pin (PinForge.plate): hexagon, flower, shield, sun, diamond, octagon. */
  function plate(kind) {
    const big = 330, points = [];
    const ring = (count, radius, turn = Math.PI / 2) => {
      for (let i = 0; i < count; i++) { const a = turn + i / count * 2 * Math.PI, r = radius(i); points.push([MID + Math.cos(a) * r, MID - Math.sin(a) * r]); }
    };
    const curve = (...c) => { for (let k = 1; k <= 160; k++) { const t = k / 160, s = 1 - t; points.push([0, 1].map((j) => s * s * s * c[0][j] + 3 * s * s * t * c[1][j] + 3 * s * t * t * c[2][j] + t * t * t * c[3][j])); } };
    const quad = (a, q, b) => curve(a, [a[0] + (q[0] - a[0]) * 2 / 3, a[1] + (q[1] - a[1]) * 2 / 3], [b[0] + (q[0] - b[0]) * 2 / 3, b[1] + (q[1] - b[1]) * 2 / 3], b);
    const p = (x, y) => [MID + x, MID + y];
    if (kind === 0) ring(6, () => big);
    else if (kind === 1) ring(720, (i) => big * (0.93 + 0.05 * Math.abs(Math.cos(i / 720 * 12 * Math.PI))));
    else if (kind === 2) {
      quad(p(-270, -250), p(-120, -250), p(0, -310)); quad(p(0, -310), p(120, -250), p(270, -250));
      curve(p(270, -250), p(290, 60), p(170, 240), p(0, 330)); curve(p(0, 330), p(-170, 240), p(-290, 60), p(-270, -250));
    } else if (kind === 3) ring(32, (i) => i % 2 ? big * 0.88 : big);
    else if (kind === 4) ring(4, () => big * 1.06);
    else ring(8, () => big, Math.PI / 8);
    return new Float64Array(points.flatMap((a, i) => [...a, ...points[(i + 1) % points.length]]));
  }

  /** How far each point of an n × n grid is from the outline, positive inside. Exact: each point keeps its nearest piece. */
  function distance(segs, n) {
    const u = SQUARE / n, count = segs.length / 4, near = new Int32Array(n * n).fill(-1), best = new Float32Array(n * n).fill(1e12);
    const dx = new Float64Array(count), dy = new Float64Array(count), inv = new Float64Array(count);
    for (let s = 0; s < count; s++) { dx[s] = segs[s * 4 + 2] - segs[s * 4]; dy[s] = segs[s * 4 + 3] - segs[s * 4 + 1]; inv[s] = 1 / Math.max(dx[s] * dx[s] + dy[s] * dy[s], 1e-12); }
    const look = (i, x, y, s) => {
      const ax = (x + 0.5) * u - segs[s * 4], ay = (y + 0.5) * u - segs[s * 4 + 1];
      let t = (ax * dx[s] + ay * dy[s]) * inv[s];
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = ax - dx[s] * t, ey = ay - dy[s] * t, q = ex * ex + ey * ey;
      if (q < best[i]) { best[i] = q; near[i] = s; }
    };
    const clamp = (v) => Math.min(Math.max(v, 0), n - 1);
    for (let s = 0; s < count; s++) {
      const x0 = segs[s * 4], y0 = segs[s * 4 + 1], x1 = segs[s * 4 + 2], y1 = segs[s * 4 + 3];
      const l = clamp(Math.floor(Math.min(x0, x1) / u) - 1), r = clamp(Math.ceil(Math.max(x0, x1) / u)), t = clamp(Math.floor(Math.min(y0, y1) / u) - 1), b = clamp(Math.ceil(Math.max(y0, y1) / u));
      for (let y = t; y <= b; y++) for (let x = l; x <= r; x++) look(y * n + x, x, y, s);
    }
    const pass = (y, dir, other) => {
      const row = y * n;
      if (other >= 0 && other < n) for (let x = 0; x < n; x++) {
        const i = row + x, o = other * n + x;
        for (let k = x ? -1 : 0; k <= (x < n - 1 ? 1 : 0); k++) { const s = near[o + k]; if (s >= 0 && s !== near[i]) look(i, x, y, s); }
      }
      for (let x = 1; x < n; x++) { const s = near[row + x - 1]; if (s >= 0 && s !== near[row + x]) look(row + x, x, y, s); }
      for (let x = n - 2; x >= 0; x--) { const s = near[row + x + 1]; if (s >= 0 && s !== near[row + x]) look(row + x, x, y, s); }
    };
    for (let y = 0; y < n; y++) pass(y, 1, y - 1);
    for (let y = n - 1; y >= 0; y--) pass(y, -1, y + 1);
    // Inside or outside: how many edges lie to the left.
    const cross = Array.from({ length: n }, () => []);
    for (let s = 0; s < count; s++) {
      const y0 = segs[s * 4 + 1], y1 = segs[s * 4 + 3], low = Math.min(y0, y1), high = Math.max(y0, y1);
      for (let y = Math.max(0, Math.ceil(low / u - 0.5)); y < n && (y + 0.5) * u < high; y++) cross[y].push(segs[s * 4] + ((y + 0.5) * u - y0) / (y1 - y0) * dx[s]);
    }
    for (let y = 0; y < n; y++) {
      const c = cross[y].sort((a, b) => a - b);
      for (let x = 0, k = 0; x < n; x++) {
        while (k < c.length && c[k] < (x + 0.5) * u) k++;
        best[y * n + x] = Math.sqrt(best[y * n + x]) * (k & 1 ? 1 : -1);
      }
    }
    return best;
  }

  /** Softened by a bell of `sigma` units: three running means, or the bell itself when it is small. */
  function blur(field, n, sigma) {
    const s = sigma * n / SQUARE;
    let from = field, to = new Float32Array(n * n);
    if (s < 2.5) {
      const r = Math.ceil(s * 3), bell = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-0.5 * ((i - r) / s) ** 2)), sum = bell.reduce((a, b) => a + b);
      for (let turn = 0; turn < 2; turn++) {
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          let v = 0;
          for (let k = -r; k <= r; k++) { const q = x + k; v += bell[k + r] * from[y * n + (q < 0 ? 0 : q >= n ? n - 1 : q)]; }
          to[x * n + y] = v / sum;
        }
        [from, to] = [to, turn ? from : new Float32Array(n * n)];
      }
      return from;
    }
    const r = Math.round((Math.sqrt(4 * s * s + 1) - 1) / 2), share = 1 / (2 * r + 1);
    for (let turn = 0; turn < 6; turn++) {   // each turn also swaps rows and columns
      for (let y = 0; y < n; y++) {
        const row = y * n, first = from[row], last = from[row + n - 1];
        let sum = first * r;
        for (let k = 0; k < r; k++) sum += from[row + k];
        for (let x = 0; x < n; x++) {
          sum += (x + r < n ? from[row + x + r] : last);
          to[x * n + y] = sum * share;
          sum -= (x - r >= 0 ? from[row + x - r] : first);
        }
      }
      [from, to] = [to, turn ? from : new Float32Array(n * n)];
    }
    return from;
  }

  /** Fills holes: a pin is one piece of metal. Deep inside, the distance is then to the outer edge. */
  function solid(d, n) {
    const out = new Uint8Array(n * n), todo = [0];
    out[0] = 1;
    while (todo.length) {
      const i = todo.pop(), x = i % n;
      for (const k of [x < n - 1 ? i + 1 : -1, x ? i - 1 : -1, i + n, i - n]) if (k >= 0 && k < n * n && !out[k] && d[k] <= 0) { out[k] = 1; todo.push(k); }
    }
    let holes = false;
    for (let i = 0; i < n * n && !holes; i++) holes = !out[i] && d[i] <= 0;
    if (!holes) return d;
    const u = SQUARE / n, dots = [];
    for (let y = 1; y < n; y++) for (let x = 1; x < n; x++) {
      const i = y * n + x;
      if (out[i] !== out[i - 1]) { const t = d[i - 1] / (d[i - 1] - d[i]), p = (x - 0.5 + t) * u; dots.push(p, (y + 0.5) * u, p + 1e-3, (y + 0.5) * u); }
      if (out[i] !== out[i - n]) { const t = d[i - n] / (d[i - n] - d[i]), p = (y - 0.5 + t) * u; dots.push((x + 0.5) * u, p, (x + 0.5) * u, p + 1e-3); }
    }
    const far = distance(new Float64Array(dots), n);
    return d.map((v, i) => { const f = out[i] ? 0 : Math.abs(far[i]), t = Math.min(Math.max((f - 8) / 10, 0), 1); return v + (f - v) * t * t * (3 - 2 * t); });
  }

  const nap = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });

  /** Everything a pin is drawn from. In steps, so that a scrolling page never waits long for it. */
  async function forge(kind, shape, n) {
    const segs = pieces(shape, kind.foil ? 400 / 470 : 1);
    await nap();
    const raw = distance(segs, n);
    await nap();
    const g = blur(raw, n, 1.5);
    await nap();
    let d;
    if (kind.foil) {
      d = distance(plate(kind.plate), n);
      await nap();
      d = blur(d, n, 11);
    } else {
      d = blur(raw, n, 7.3).map((v) => v + 62);
      await nap();
      d = solid(d, n);
    }
    await nap();
    // The symbol on a foil pin is a round bar: as round as it is wide.
    let widest = 0;
    for (let i = 0; i < n * n; i++) if (g[i] > widest) widest = g[i];
    const bar = Math.min(34, widest + 6.5);
    const near = new Float32Array(n * n * 4), lean = new Float32Array(n * n * 4), k = n / SQUARE / 2;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, l = x ? i - 1 : i, r = x < n - 1 ? i + 1 : i, t = y ? i - n : i, b = y < n - 1 ? i + n : i;
      near[i * 4] = d[i]; near[i * 4 + 1] = g[i];
      lean[i * 4] = (d[r] - d[l]) * k; lean[i * 4 + 1] = (d[t] - d[b]) * k; lean[i * 4 + 2] = (g[r] - g[l]) * k; lean[i * 4 + 3] = (g[t] - g[b]) * k;
    }
    await nap();
    const cut = sheets(kind, d, g, n, bar);
    await nap();
    return { n, near, lean, bar, ...cut, ...places(d, n) };
  }

  // ---------------------------------------------------------------- the metal

  /** Heights in units of the square. A foil pin's rim, its floor and its symbol; an enamel pin's rim. The back lies below. */
  const RIM = { foil: { wide: 22, high: 46 }, enamel: { wide: 30, high: 50 } }, BAR = 38;
  const step = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
  const round = (d, r) => { const t = Math.min(Math.max(d / r, 0), 1); return Math.sqrt(1 - (1 - t) * (1 - t)); };
  /** Distances at which a quarter round turns by the same angle each time. */
  const arc = (r, n) => Array.from({ length: n + 1 }, (_, i) => r * (1 - Math.cos(i / n * Math.PI / 2)));

  /** The face and the back as triangles, cut exactly along the outline and along lines of equal height, so that a rim is
      round and an edge is smooth however large the pin is drawn. */
  function sheets(kind, d, g, n, bar) {
    const m = n > 300 ? 192 : 96, pitch = SQUARE / m, w = m + 1, D = new Float64Array(w * w), G = new Float64Array(w * w);
    const read = (f, x, y) => {
      const u = Math.min(Math.max(x * n / SQUARE - 0.5, 0), n - 1.001), v = Math.min(Math.max(y * n / SQUARE - 0.5, 0), n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i;
      return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + n] * (1 - a) + f[k + n + 1] * a) * b;
    };
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { D[j * w + i] = read(d, i * pitch, j * pitch); G[j * w + i] = read(g, i * pitch, j * pitch); }
    const rim = kind.foil ? RIM.foil : RIM.enamel;
    const face = make([...arc(rim.wide, 9), ...(kind.foil ? [30, 33, 36] : [])], kind.foil ? arc(bar, 9).map((v) => v - 6) : null,
      (d, g) => kind.foil ? rim.high * round(d, rim.wide) - 9 * step(30, 36, d) + BAR * round(g + 6, bar) : rim.high * round(d, rim.wide), false);
    const back = make(arc(BEVEL, 4), null, (d) => -SIDE - BEVEL * round(d, BEVEL), true);
    return { face, back };

    function make(byD, byG, height, under) {
      const points = [], corners = [], known = new Int32Array(w * w).fill(-1);
      const put = (x, y, z) => { points.push((x - MID) / SQUARE, (MID - y) / SQUARE, z / SQUARE); return points.length / 3 - 1; };
      const tri = (a, b, c) => under ? corners.push(a, c, b) : corners.push(a, b, c);
      const node = (i) => { if (known[i] < 0) known[i] = put(i % w * pitch, (i / w | 0) * pitch, height(D[i], G[i])); return known[i]; };
      // Keeps the side of a polygon where `value` (2: distance to the outline, 3: to the symbol) is above or below a level.
      const clip = (poly, axis, level, above) => {
        const out = [];
        for (let i = 0; i < poly.length; i++) {
          const p = poly[i], q = poly[(i + 1) % poly.length], a = above ? p[axis] >= level : p[axis] <= level, b = above ? q[axis] >= level : q[axis] <= level;
          if (a) out.push(p);
          if (a !== b && p[axis] !== level && q[axis] !== level) {
            const [s, e] = p[axis] < q[axis] ? [p, q] : [q, p], t = (level - s[axis]) / (e[axis] - s[axis]), v = s.map((c, k) => c + (e[k] - c) * t);
            v[axis] = level;
            out.push(v);
          }
        }
        return out;
      };
      const slice = (polys, axis, levels) => {
        const out = [];
        for (const poly of polys) {
          let low = Infinity, high = -Infinity;
          for (const p of poly) { low = Math.min(low, p[axis]); high = Math.max(high, p[axis]); }
          for (let k = axis === 2 ? 0 : -1; k < levels.length; k++) {
            const from = k < 0 ? -Infinity : levels[k], to = k + 1 < levels.length ? levels[k + 1] : Infinity;
            if (high <= from || low >= to) { if (!(low === high && low === from)) continue; }
            let part = poly;
            if (low < from) part = clip(part, axis, from, true);
            if (high > to) part = clip(part, axis, to, false);
            if (part.length > 2) out.push(part);
          }
        }
        return out;
      };
      const lastD = byD[byD.length - 1];
      const work = (a, b, c) => {
        const low = Math.min(D[a], D[b], D[c]), high = Math.max(D[a], D[b], D[c]);
        if (high <= 0) return;
        const lowG = Math.min(G[a], G[b], G[c]), highG = Math.max(G[a], G[b], G[c]), plain = !byG || highG <= byG[0] || lowG >= byG[byG.length - 1];
        if (low >= lastD && plain) return tri(node(a), node(b), node(c));
        let polys = [[a, b, c].map((i) => [i % w * pitch, (i / w | 0) * pitch, D[i], G[i]])];
        polys = slice(polys, 2, byD);
        if (!plain) polys = slice(polys, 3, byG);
        for (const poly of polys) {
          const ids = poly.map((p) => put(p[0], p[1], height(p[2], p[3])));
          for (let k = 1; k < ids.length - 1; k++) tri(ids[0], ids[k], ids[k + 1]);
          if (under) for (let k = 0; k < poly.length; k++) {   // the side, from the face's edge down to the back's
            const p = poly[k], q = poly[(k + 1) % poly.length];
            if (p[2] === 0 && q[2] === 0) { const e = [put(p[0], p[1], 0), put(q[0], q[1], 0), put(p[0], p[1], -SIDE), put(q[0], q[1], -SIDE)]; corners.push(e[0], e[2], e[1], e[1], e[2], e[3]); }
          }
        }
      };
      // Where it is flat, large squares: a fan round the middle that meets every point a neighbour with small ones has on their side.
      const large = m / 24, blocks = m / large, level = new Uint8Array(blocks * blocks), firstG = byG ? byG[0] : 0, lastG = byG ? byG[byG.length - 1] : 0;
      for (let b = 0; b < blocks * blocks; b++) {
        let low = Infinity, lowG = Infinity, highG = -Infinity;
        for (let y = 0; y <= large; y++) for (let x = 0; x <= large; x++) { const i = ((b / blocks | 0) * large + y) * w + b % blocks * large + x; low = Math.min(low, D[i]); lowG = Math.min(lowG, G[i]); highG = Math.max(highG, G[i]); }
        level[b] = low >= lastD && (!byG || highG <= firstG || lowG >= lastG) ? 1 : 0;
      }
      const isFlat = (x, y) => x >= 0 && y >= 0 && x < blocks && y < blocks && level[y * blocks + x] === 1;
      for (let by = 0; by < blocks; by++) for (let bx = 0; bx < blocks; bx++) {
        const i = bx * large, j = by * large, at = (x, y) => (j + y) * w + i + x;
        if (!isFlat(bx, by)) {
          for (let y = 0; y < large; y++) for (let x = 0; x < large; x++) {
            const a = at(x, y);
            if (Math.max(D[a], D[a + 1], D[a + w], D[a + w + 1]) <= 0) continue;
            work(a, a + w, a + 1);
            work(a + 1, a + w, a + w + 1);
          }
          continue;
        }
        const ring = [], along = [...Array(large).keys()];
        for (const k of along) if (!k || !isFlat(bx - 1, by)) ring.push(at(0, k));
        for (const k of along) if (!k || !isFlat(bx, by + 1)) ring.push(at(k, large));
        for (const k of along) if (!k || !isFlat(bx + 1, by)) ring.push(at(large, large - k));
        for (const k of along) if (!k || !isFlat(bx, by - 1)) ring.push(at(large - k, 0));
        const middle = node(at(large / 2, large / 2));
        for (let k = 0; k < ring.length; k++) tri(middle, node(ring[k]), node(ring[(k + 1) % ring.length]));
      }
      return { points: new Float32Array(points), corners: new Uint32Array(corners) };
    }
  }

  /** On the back: the logo where the pin is widest, the clutch where most room is left beside it (PinBack.places). */
  function places(d, n) {
    const u = SQUARE / n, dots = [];
    for (let y = 1, k = 0; y < n; y++) for (let x = 1; x < n; x++) {
      const i = y * n + x;
      if ((d[i] > 0 !== d[i - 1] > 0 || d[i] > 0 !== d[i - n] > 0) && k++ % 5 === 0) dots.push(x * u, y * u);
    }
    let logo = [MID, MID, 0], clutch = [MID, MID, -1], best = -Infinity;
    const spots = [];
    for (let y = 12; y < SQUARE; y += 12) for (let x = 12; x < SQUARE; x += 12) {
      if (d[Math.floor(y / u) * n + Math.floor(x / u)] <= 0) continue;
      let far = Infinity;
      for (let k = 0; k < dots.length; k += 2) far = Math.min(far, (dots[k] - x) ** 2 + (dots[k + 1] - y) ** 2);
      far = Math.sqrt(far);
      spots.push([x, y, far]);
      const score = far - Math.hypot(x - MID, y - MID) * 0.2;
      if (score > best) { best = score; logo = [x, y, far * 0.94]; }
    }
    for (const [x, y, far] of spots) { const room = Math.min(far, Math.hypot(x - logo[0], y - logo[1]) - logo[2] * 0.86) - x * 0.004; if (room > clutch[2]) clutch = [x, y, room]; }
    const place = ([x, y, r]) => [(x - MID) / SQUARE, (MID - y) / SQUARE, r / SQUARE];
    const spot = place(clutch);
    spot[2] = Math.min(Math.max(spot[2] * 0.72, 0.022), 0.05);
    return { logo: place(logo), clutch: spot };
  }

  /** The clutch, turned on a lathe: a foot, a waist and a cap with a dimple. */
  function lathe() {
    // [radius, height] in clutch radii, and whether the line has a corner there.
    const line = [[1.0, 0, 1], [1.0, 0.16, 0], [0.97, 0.21, 0], [0.92, 0.23, 1], [0.83, 0.25, 0], [0.8, 0.29, 0], [0.8, 0.36, 0], [0.83, 0.4, 0], [0.9, 0.42, 1],
      [0.95, 0.44, 0], [0.98, 0.49, 0], [0.98, 0.94, 0], [0.96, 1.01, 0], [0.91, 1.06, 0], [0.84, 1.08, 1], [0.36, 1.08, 1], [0.31, 1.06, 0], [0.27, 1.0, 0], [0.24, 0.95, 1], [0, 0.95, 1]];
    const sides = 72, points = [], leans = [], corners = [];
    for (let i = 0; i < line.length - 1; i++) {
      const side = (a, b) => { const x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y); return [x / l, y / l]; };
      const own = side(line[i], line[i + 1]);
      for (const [k, other] of [[i, i ? side(line[i - 1], line[i]) : own], [i + 1, line[i + 2] ? side(line[i + 1], line[i + 2]) : own]]) {
        const v = line[k][2] ? own : [own[0] + other[0], own[1] + other[1]], l = Math.hypot(v[0], v[1]);
        for (let s = 0; s <= sides; s++) {
          const a = s / sides * 2 * Math.PI;
          points.push(Math.cos(a) * line[k][0], Math.sin(a) * line[k][0], -line[k][1]);
          leans.push(Math.cos(a) * v[0] / l, Math.sin(a) * v[0] / l, -v[1] / l);
        }
      }
      const base = i * 2 * (sides + 1);
      for (let s = 0; s < sides; s++) { const a = base + s, b = a + sides + 1; corners.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    return { points: new Float32Array(points), leans: new Float32Array(leans), corners: new Uint32Array(corners) };
  }

  /** What the metal and the enamel mirror: the lamps of the app's PinStudio.room, as panels with straight edges in a dim
      room, seen from the pin. `r`: a direction, x to the right, y up, z to the viewer. `a`: how rough the mirror is. */
  const across = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
  const unit = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
  /** A panel lamp: how far round to the right and how far up it hangs, in degrees, its half width and height, its light, and how soft its edge is. */
  const lamp = (round, up, wide, high, light, soft = 0, fall = 0) => {
    const a = round * Math.PI / 180, b = up * Math.PI / 180, c = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], x = unit(across([0, 1, 0], c));
    return { c, x, y: across(c, x), wide, high, light, soft, fall };
  };
  const LAMPS = [
    lamp(-133, 48.6, 0.60, 0.40, [4.60, 4.55, 4.36]),               // the large one, up behind the left shoulder
    lamp(-18, 25, 0.215, 0.70, [2.85, 3.02, 3.30], 0, 0.25),         // a strip beside the viewer: it sweeps over the face as the pin turns
    lamp(137, 14.4, 0.19, 0.80, [2.10, 1.98, 1.72]),                 // a warm strip behind the right shoulder
    lamp(45, 82, 0.60, 0.16, [1.55, 1.50, 1.44]),                    // overhead
    lamp(36, -14, 0.30, 0.42, [0.30, 0.31, 0.34], 0.18),             // a pale wall, low on the right
  ];
  function roomLight(r, a, out, at) {
    const s = 0.03 + a * 2.2, up = r[1], wide = 0.10 + a * 1.2, t = step(-0.62 - wide, 0.42 + wide, up), dark = 1 - 0.30 * Math.exp(-(((up + 0.12) / (0.22 + a)) ** 2));
    let R = (0.115 + 0.215 * t) * dark, G = (0.098 + 0.245 * t) * dark, B = (0.082 + 0.288 * t) * dark;
    for (const { c, x, y, wide, high, light, soft, fall } of LAMPS) {
      const z = r[0] * c[0] + r[1] * c[1] + r[2] * c[2];
      if (z < 0.05) continue;
      const e = s + soft, u = (r[0] * x[0] + r[1] * x[1] + r[2] * x[2]) / z, v = (r[0] * y[0] + r[1] * y[1] + r[2] * y[2]) / z;
      const k = Math.max(step(-e, e, wide + u) + step(-e, e, wide - u) - 1, 0) * Math.max(step(-e, e, high + v) + step(-e, e, high - v) - 1, 0) * step(0.05, 0.3, z) * (1 + fall * v / high);
      R += light[0] * k; G += light[1] * k; B += light[2] * k;
    }
    out[at] = R; out[at + 1] = G; out[at + 2] = B; out[at + 3] = 1;
  }
  /** The room as a cube of pictures, each smaller one as a rougher metal sees it. */
  async function roomCube() {
    const out = [], faces = [(u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1]];
    for (let level = 0, n = 128; n >= 4; level++, n /= 2) for (let f = 0; f < 6; f++) {
      const values = new Float32Array(n * n * 4), a = 0.0064 * 2.6 ** level;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const [p, q, r] = faces[f]((x + 0.5) / n * 2 - 1, (y + 0.5) / n * 2 - 1), l = 1 / Math.sqrt(p * p + q * q + r * r);
        roomLight([p * l, q * l, r * l], a, values, (y * n + x) * 4);
      }
      out.push({ face: f, level, n, values });
      if (n > 60 && f % 2) await nap();
    }
    return out;
  }

  /** Fine lines from a brush, which repeat without a seam: how much the metal leans along and across them. */
  function brushed() {
    const w = 128, h = 1024, z = new Float32Array(w * h), out = new Uint8Array(w * h * 4);
    let seed = 7;
    const any = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const [across, down, high] of [[3, 1024, 0.5], [2, 512, 0.6], [2, 200, 0.7], [1, 60, 0.5]]) {
      const cell = Float32Array.from({ length: across * down }, any);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const u = x / w * across, v = y / h * down, i = u | 0, j = v | 0, a = step(0, 1, u - i), b = step(0, 1, v - j), at = (m, n) => cell[(n % down) * across + m % across];
        z[y * w + x] += high * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
      }
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, dx = z[y * w + (x + 1) % w] - z[y * w + (x + w - 1) % w], dy = z[(y + 1) % h * w + x] - z[(y + h - 1) % h * w + x];
      out[i * 4] = Math.min(Math.max(128 + dx * 900, 0), 255); out[i * 4 + 1] = Math.min(Math.max(128 + dy * 150, 0), 255);
    }
    return { w, h, out };
  }

  /** What every pin shares: the bulb on the back, the brushed lines, the clutch and the room. */
  async function shared(bulb) {
    const n = 384, b = blur(distance(pieces(bulb, 1), n), n, 2.2), near = new Float32Array(n * n * 4), k = n / SQUARE / 2;
    for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const i = y * n + x; near[i * 4] = b[i]; near[i * 4 + 1] = (b[i + 1] - b[i - 1]) * k; near[i * 4 + 2] = (b[i - n] - b[i + n]) * k; }
    for (let i = 0; i < n; i++) for (const j of [i, i * n, (n - 1) * n + i, i * n + n - 1]) near[j * 4] = -50;
    await nap();
    const brush = brushed();
    await nap();
    return { bulb: near, n, brush, clutch: lathe(), room: await roomCube() };
  }

  return { forge, shared };
};

/** Has `forge` or `shared` worked out, in the worker, or here where the page may not have one. */
let hand = null;
function work(job, ...args) { hand ??= helper(); return hand(job, args); }
function helper() {
  let kit = null, count = 0, worker;
  const here = async (job, args) => (kit ??= workshop(SIZES))[job](...args), waiting = new Map();
  const parcels = (v, out = []) => { if (ArrayBuffer.isView(v)) out.push(v.buffer); else if (v && typeof v === "object") Object.values(v).forEach((x) => parcels(x, out)); return out; };
  const text = `const kit = (${workshop})(${JSON.stringify(SIZES)}), parcels = ${parcels}; onmessage = async ({ data: [id, job, args] }) => { try { const r = await kit[job](...args); postMessage([id, r], parcels(r)); } catch (e) { postMessage([id, null, String(e)]); } };`;
  try { worker = new Worker(URL.createObjectURL(new Blob([text], { type: "text/javascript" }))); } catch { return here; }
  worker.onmessage = ({ data: [id, result, error] }) => { const w = waiting.get(id); waiting.delete(id); if (error) w.fail(new Error(error)); else w.done(result); };
  worker.onerror = () => { hand = here; for (const w of waiting.values()) here(w.job, w.args).then(w.done, w.fail); waiting.clear(); };
  return (job, args) => new Promise((done, fail) => { waiting.set(++count, { job, args, done, fail }); worker.postMessage([count, job, args]); });
}

// ---------------------------------------------------------------- light and surfaces

const VERTEX = `#version 300 es
layout(location=0) in vec3 aAt; layout(location=1) in vec3 aLean;
uniform mat3 uTurn; uniform vec4 uView; uniform vec4 uMove;
centroid out vec3 vAt; centroid out vec3 vWorld; centroid out vec3 vLean;   // never read from beside a thin triangle
out vec2 vFlat;   // the same place as vAt, for how much it changes from pixel to pixel
void main() {
  vAt = aAt * uMove.w + uMove.xyz; vFlat = vAt.xy * 768.0; vLean = aLean; vWorld = uTurn * vAt;
  float far = uView.z - vWorld.z;
  gl_Position = vec4(vWorld.xy * uView.xy, (far * 5.0 - 8.0) / 3.0, far);
}`;

const COMMON = `#version 300 es
precision highp float; precision highp sampler2D; precision mediump samplerCube;
centroid in vec3 vAt; centroid in vec3 vWorld; centroid in vec3 vLean; in vec2 vFlat;
uniform mat3 uTurn; uniform vec4 uView;
uniform sampler2D uNear, uLean; uniform samplerCube uRoom;
uniform vec3 uMetal;
out vec4 oColor;
const vec3 LAMP = vec3(-0.27679, 0.48438, 0.82994);
float sat(float x) { return clamp(x, 0.0, 1.0); }
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
// A step that is never narrower than a pixel. w: how much x changes from one pixel to the next.
float edge(float a, float b, float x, float w) { return smoothstep(a - w * 0.5, b + w * 0.5, x); }
float slope(float a, float b, float x) { float t = sat((x - a) / (b - a)); return 6.0 * t * (1.0 - t) / (b - a); }

// The room the pin hangs in (see roomLight), sharper or duller with the roughness of what mirrors it.
vec3 room(vec3 r, float rough) { return textureLod(uRoom, r, log2(max(rough * rough, 0.0064) / 0.0064) * 0.7254).rgb; }
// What a dull surface gathers from the same room.
vec3 glow(vec3 n) {
  vec3 c = mix(vec3(0.23, 0.215, 0.195), vec3(0.61, 0.605, 0.60), smoothstep(-1.0, 1.0, n.y));
  c += vec3(0.34, 0.35, 0.37) * pow(sat(dot(n, normalize(vec3(-0.35, 0.62, 0.55))) * 0.5 + 0.5), 2.0);
  return c;
}
vec3 fresnel(vec3 f0, float nv, float rough) {   // how much is mirrored, with the loss of a rough surface (after Karis)
  vec4 r = rough * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
  float a = min(r.x * r.x, exp2(-9.28 * nv)) * r.x + r.y;
  return f0 * (-1.04 * a + r.z) + 1.04 * a + r.w;
}
float glint(vec3 n, vec3 v, vec3 l, float rough) {
  vec3 h = normalize(l + v); float a = max(rough * rough, 0.002), nh = sat(dot(n, h)), nl = sat(dot(n, l)), nv = max(dot(n, v), 0.02);
  float q = nh * nh * (a * a - 1.0) + 1.0;
  float k = a * 0.5;
  return a * a / (3.14159 * q * q) * 0.25 / ((nl * (1.0 - k) + k) * (nv * (1.0 - k) + k)) * nl;
}
// Tiny curves show as sparkle that jumps from pixel to pixel: they count as roughness instead. turned: by how much the
// surface turns within a pixel, worked out from its shape. Pixel differences would leave dotted lines along sharp bends.
float calmed(float rough, float turned, float more) { float a = rough * rough; return sqrt(sqrt(min(a * a + min(0.22 * turned * turned + more, 0.20), 1.0))); }
float foot(float d, float r, float h) { float c = 1.0 - sat(d / r); return h / r * c / max(sqrt(1.0 - c * c), 0.05); }
float calm(float rough, vec3 n, float more) {
  vec3 x = dFdx(n), y = dFdy(n);
  float a = rough * rough;
  return sqrt(sqrt(min(a * a + min(0.15 * (dot(x, x) + dot(y, y)) + more, 0.20), 1.0)));
}
// The slope of a quarter round: from its height near the foot, where it stands upright, and from the distance higher up.
float bend(float d, float r, float z, float h) {
  float c = 1.0 - sat(d / r), byD = sqrt(max(1.0 - c * c, 0.0)), byZ = sat(z / h);
  float s = max(mix(byZ, byD, smoothstep(0.15, 0.5, byZ)), 0.015);
  return h / r * sqrt(max(1.0 - s * s, 0.0)) / s;
}
vec4 shown(vec3 c) {
  // Each color runs out softly on its own, so bright gold turns yellow and then white, as in a photograph.
  c = mix(c, 1.0 - 0.22 * exp((0.78 - c) / 0.22), step(0.78, c));
  c = mix(12.92 * c, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  return vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

const FACE = `
uniform vec3 uColor, uDeep; uniform float uBar;
void main() {
  vec2 uv = vec2(vAt.x + 0.5, 0.5 - vAt.y), p = vAt.xy * 768.0; float z = vAt.z * 768.0;
  vec2 near = texture(uNear, uv).xy; vec4 lean = texture(uLean, uv);
  vec2 px = dFdx(vFlat), py = dFdy(vFlat);
  float d = near.x, g = near.y, wd = min(abs(dot(lean.xy, px)) + abs(dot(lean.xy, py)), 12.0), wg = min(abs(dot(lean.zw, px)) + abs(dot(lean.zw, py)), 12.0);
  vec3 v = normalize(vec3(0.0, 0.0, uView.z) - vWorld), eye = v * uTurn, lamp = LAMP * uTurn;
  vec3 metal = lin(uMetal);
#ifdef FOIL
  float on = edge(-1.0, 1.0, g + 6.0, wg), rim = 1.0 - edge(30.0, 33.0, d, wd);
  float groove = edge(22.0, 25.0, d, wd) * (1.0 - edge(31.0, 34.0, d, wd)), open = (1.0 - rim) * (1.0 - on), bare = max(rim, on);
  float bed = 46.0 - 9.0 * smoothstep(30.0, 36.0, d);
  vec2 up = lean.xy * ((d < 22.0 ? bend(d, 22.0, z, 46.0) : 0.0) - 9.0 * slope(28.5, 37.0, d));
  if (g > -6.0) up += lean.zw * bend(g + 6.0, uBar, z - bed, 38.0) * step(0.0, g + 6.0);
  vec3 smoothN = normalize(vec3(-up, 1.0));
  // The rays are cut into the metal below the glass, so they shift a little as the pin turns.
  vec2 q = p - clamp(eye.xy / max(eye.z, 0.25), -1.5, 1.5) * 5.0;
  float r = max(length(q), 1.0), turn = atan(-q.y, q.x) * 72.0 + sin(r * 0.05) * 3.2;
  vec2 out1 = q / r, along = vec2(out1.y, -out1.x) * 72.0 / r + out1 * 0.16 * cos(r * 0.05);
  float thin = abs(dot(along, px)) + abs(dot(along, py)), k2 = dot(along, along);
  float keep = exp(-0.10 * thin * thin - k2 * 3.0), deep = 2.6 * smoothstep(10.0, 90.0, r) * open * smoothstep(33.0, 40.0, d);
  vec2 cutUp = along * cos(turn) * deep * keep;
  float lost = 0.5 * k2 * deep * deep * (1.0 - keep * keep) * 0.35;
  vec3 local = normalize(vec3(-up - cutUp, 1.0)), n = uTurn * local, coatN = uTurn * normalize(vec3(-up * (1.0 - open) + p * 0.00028, 1.0));
  vec3 glass = mix(uColor, uDeep, smoothstep(60.0, 340.0, length(p)) * 0.75);
  vec3 base = lin(mix(glass, uMetal, max(rim * (1.0 - groove * 0.4), on)));
  float facing = dot(v, n), hue = facing * 2.6 + uv.x * 0.9 - uv.y * 0.6;
  vec3 rainbow = 0.5 + 0.5 * cos(6.28318 * (hue + vec3(0.0, 0.33, 0.67)));
  base = mix(base, base * 0.55 + rainbow * (0.25 + base * 0.55), open);
  float a0 = d - wd * 0.5, a1 = d + wd * 0.5, b0 = g + 6.0 - wg * 0.5, b1 = b0 + wg;
  float turned = abs(atan(foot(a1, 22.0, 46.0) - 9.0 * slope(28.5, 37.0, a1)) - atan(foot(a0, 22.0, 46.0) - 9.0 * slope(28.5, 37.0, a0)));
  turned += g > -6.0 ? abs(atan(foot(b1, uBar, 38.0)) - atan(foot(b0, uBar, 38.0))) : 0.0;
  turned += deep * keep * sqrt(k2) * abs(sin(turn)) * thin / (1.0 + dot(cutUp, cutUp));
  float full = mix(0.75, 1.0, bare), rough = calmed(mix(0.24, 0.14, bare), turned, lost);
  float nv = max(facing, 0.02);
  // The symbol stands on the plate: it keeps light from it, shades it, and mirrors it in its sides.
  float gap = max(-(g + 6.0), 0.0), shade = 1.0;
  float seam = 1.0 - 0.8 * exp(-abs(g + 6.0) / 1.8);
  float hollow = 1.0 - open * (0.62 * (1.0 - gap / sqrt(gap * gap + 500.0)) + 0.30 * (1.0 - smoothstep(0.0, 14.0, d - 33.0)));
  if (open > 0.01 && lamp.z > 0.05) {
    vec2 go = lamp.xy / lamp.z; float hide = 0.0;
    for (int i = 1; i <= 3; i++) {
      float t = float(i) * 10.0; vec2 at = (p + go * t) / 768.0; vec2 there = textureLod(uNear, vec2(at.x + 0.5, 0.5 - at.y), 0.0).xy;
      float c = 1.0 - sat((there.y + 6.0) / uBar);
      hide = max(hide, smoothstep(-4.0, 10.0, step(-6.0, there.y) * 38.0 * sqrt(1.0 - c * c) - t));
    }
    shade = 1.0 - hide * open;
  }
  vec3 f0 = mix(vec3(0.04), base, full), m = reflect(-v, n), seen = room(m, rough);
  vec3 ml = m * uTurn;
  vec2 hit = p + ml.xy / max(-ml.z, 0.12) * max(z - 37.0, 0.0), move = min(fwidth(hit), 400.0);
  if (on > 0.0 && ml.z < 0.0) {
    float far = max(length(hit), 20.0); vec2 o = hit / far, a2 = vec2(o.y, -o.x) * 72.0 / far + o * 0.16 * cos(far * 0.05);
    float thin2 = dot(abs(a2), move), wave = sin(atan(-hit.y, hit.x) * 72.0 + sin(far * 0.05) * 3.2), blurred = exp(-0.22 * thin2 * thin2);
    vec3 there = lin(mix(uColor, uDeep, smoothstep(60.0, 340.0, far) * 0.75)), tint = 0.5 + 0.5 * cos(6.28318 * (2.42 + uv.x * 0.9 - uv.y * 0.6 + wave * blurred * 0.2 + vec3(0.0, 0.33, 0.67)));
    seen = mix(seen, (there * 0.55 + tint * (0.25 + there * 0.55)) * (0.42 + 0.34 * wave * blurred), smoothstep(0.0, 0.35, -ml.z) * 0.62 * on);
  }
  vec3 c = seen * fresnel(f0, nv, rough) * mix(1.0, hollow, 0.8) + base * (1.0 - full) * (glow(n) * hollow + 0.52 * sat(dot(n, LAMP)) * shade);
  c += f0 * glint(n, v, LAMP, rough) * 1.5 * shade;
  // The crests are polished: they throw back the lamps themselves, white.
  vec3 fire = room(m, calmed(0.1, turned * 0.7, lost * 0.5));
  c += max(fire - 0.9, 0.0) * 0.27 * open * mix(0.35, 1.0, shade) * hollow;
  // Clear glass over the rays.
  float cv = max(dot(coatN, v), 0.02), cf = (0.04 + 0.96 * pow(1.0 - cv, 5.0)) * open;
  vec3 cm = reflect(-v, coatN);
  c *= seam;
  c = c * (1.0 - cf) + room(cm, 0.06) * cf * mix(1.0, hollow, 0.5) + glint(coatN, v, LAMP, 0.10) * 0.09 * open * shade;
#else
  float ag = abs(g), wall = max(1.0 - edge(20.0, 23.0, d, wd), 1.0 - edge(5.5, 8.0, ag, wg));
  vec2 up = lean.xy * bend(d, 30.0, z, 50.0) * step(d, 30.0);
  up += (lean.xy * -slope(17.0, 24.0, d) + lean.zw * -sign(g) * slope(0.0, 9.0, ag)) * 3.0;
  vec3 local = normalize(vec3(-up + p * 0.00022, 1.0)), n = uTurn * local;
  float light = smoothstep(-300.0, 300.0, p.y);
  vec3 cream = vec3(0.9294, 0.8902, 0.8118), glass = mix(mix(uDeep, uColor, 0.3 + 0.55 * light), cream, edge(-1.0, 1.0, g, wg));
  vec3 base = lin(mix(glass, uMetal, wall));
  float turned = abs(atan(foot(d + wd * 0.5, 30.0, 50.0) - 2.8 * slope(17.0, 24.0, d + wd * 0.5)) - atan(foot(d - wd * 0.5, 30.0, 50.0) - 2.8 * slope(17.0, 24.0, d - wd * 0.5)))
    + abs(atan(3.0 * slope(0.0, 9.0, ag + wg * 0.5)) - atan(3.0 * slope(0.0, 9.0, abs(ag - wg * 0.5)))),
    rough = calmed(mix(0.10, 0.17, wall), turned, 0.0), nv = max(dot(n, v), 0.02);
  vec3 f0 = mix(vec3(0.045), base, wall);
  vec3 c = room(reflect(-v, n), rough) * fresnel(f0, nv, rough) + base * (1.0 - wall) * (glow(n) + 0.5 * sat(dot(n, LAMP)));
  c += f0 * glint(n, v, LAMP, rough) * 1.5;
#endif
  oColor = shown(c);
}`;

const BACK = `
uniform sampler2D uBulb, uBrush; uniform vec3 uLogo; uniform float uPart;
void main() {
  vec2 uv = vec2(vAt.x + 0.5, 0.5 - vAt.y), p = vAt.xy * 768.0; float z = -vAt.z * 768.0;
  vec3 v = normalize(vec3(0.0, 0.0, uView.z) - vWorld), local, metal = lin(uMetal); float rough = 0.17, brush = 0.0, cut = 0.0;
  if (uPart > 0.5) { local = normalize(vLean); metal *= 0.72; rough = 0.2; }
  else {
    float d = texture(uNear, uv).x; vec2 lean = texture(uLean, uv).xy;
    float flat1 = smoothstep(5.0, 7.0, d);
    if (z < 5.0) local = vec3(-lean, 0.0);
    else local = vec3(-lean * bend(d, 6.0, z - 5.0, 6.0) * step(d, 6.0), -1.0);
    local = normalize(local);
    // Klera's bulb, engraved: read from behind, so left and right swap.
    vec2 at = vec2(uLogo.x - vAt.x, uLogo.y - vAt.y) / (2.0 * uLogo.z) + 0.5;
    vec3 bulb = texture(uBulb, at).xyz; float wb = min(fwidth(bulb.x), 12.0);
    cut = edge(-1.0, 1.5, bulb.x, wb) * step(abs(at.x - 0.5), 0.5) * step(abs(at.y - 0.5), 0.5);
    vec2 wall = vec2(-bulb.y, bulb.z) * slope(-2.5, 6.0, bulb.x) * -5.0;
    vec2 line = texture(uBrush, vAt.xy * vec2(0.8, 2.6)).xy - 0.5;
    brush = flat1 * (1.0 - cut);
    local = normalize(local + vec3(p * 0.00085 * flat1 + vec2(line.x * 0.02, line.y * 0.16) * brush - wall * cut * flat1, 0.0));
    metal *= mix(1.0, mix(0.82, 0.30, cut), flat1); rough = mix(0.17, mix(0.30, 0.42, cut), flat1);
  }
  vec3 n = uTurn * local; rough = calm(rough, n, 0.0); float nv = max(dot(n, v), 0.02);
  vec3 c = vec3(0.0);
  if (brush > 0.01) {   // brushed: light is drawn out across the lines
    vec3 across = uTurn[1];
    for (int i = -2; i <= 2; i++) { vec3 k = normalize(n + across * float(i) * 0.11); c += room(reflect(-v, k), rough) * 0.2 + glint(k, v, LAMP, rough) * 0.10; }
  } else c = room(reflect(-v, n), rough) + glint(n, v, LAMP, rough) * 0.5;
  oColor = shown(c * fresnel(metal, nv, rough));
}`;

// ---------------------------------------------------------------- one drawing surface for every pin on the page

const pins = new Set();
let shapes = null, studio = null, tries = 0, quality = 1;

function data() {
  shapes ??= fetch(DATA).then((r) => { if (!r.ok) throw new Error(`${r.status} ${DATA}`); return r.json(); }).then((j) => j.shapes);
  shapes.catch(() => { shapes = null; });
  return shapes;
}

/** The WebGL context, its programs and what the pins share. Null when there is none, or only one that a processor plays. */
function open() {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = 16;
  const gl = sheet.getContext("webgl2", { alpha: true, antialias: true, depth: true, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true });
  if (!gl) return null;
  const at = { gl, sheet, made: new Map(), lost: false, programs: null, side: Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), 4096) };
  sheet.addEventListener("webglcontextlost", (e) => { e.preventDefault(); at.lost = true; if (studio === at) { studio = null; setTimeout(again, 400); } });
  return at;
}
/** After the browser took the graphics away. What was last drawn stays on the page's canvases meanwhile. */
function again() {
  if (studio || !pins.size || document.hidden || tries > 6) return;
  tries += 1;
  studio = open();
  if (!studio) return setTimeout(again, 3000);
  for (const pin of pins) { pin.body = pin.fresh = pin.isLoading = null; pin.load(); }
}

async function ready(at) {
  if (at.programs) return at.programs;
  const { gl } = at, wait = gl.getExtension("KHR_parallel_shader_compile"), build = (code) => {
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, code]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s); }
    gl.linkProgram(program);
    return program;
  };
  at.programs = (async () => {
    const list = { enamel: build(COMMON + FACE), foil: build(COMMON.replace("precision", "#define FOIL\nprecision") + FACE), back: build(COMMON + BACK) };
    for (const [name, program] of Object.entries(list)) {
      // Asking for a program that isn't ready makes the page wait for it.
      while (wait && !at.lost && !gl.getProgramParameter(program, wait.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 12));
      if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error("pin3d " + name + ": " + gl.getAttachedShaders(program).map((s) => gl.getShaderInfoLog(s)).join("\n"));
      const spots = {}, count = gl.isContextLost() ? 0 : gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) { const u = gl.getActiveUniform(program, i); spots[u.name] = gl.getUniformLocation(program, u.name); }
      list[name] = { program, spots };
    }
    const made = await work("shared", (await data()).bulb);
    if (at.lost) throw new Error("lost");
    list.bulb = picture(gl, made.bulb, made.n);
    list.brush = lines(gl, made.brush);
    list.room = cube(gl, made.room);
    list.clutch = solidOf(gl, made.clutch);
    return list;
  })();
  return at.programs;
}

function picture(gl, values, n) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, n, n, 0, gl.RGBA, gl.FLOAT, values);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t;
}
function lines(gl, { w, h, out }) {
  const t = gl.createTexture(), sharp = gl.getExtension("EXT_texture_filter_anisotropic");
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return t;
}
function cube(gl, sides) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
  for (const { face, level, n, values } of sides) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, level, gl.RGBA16F, n, n, 0, gl.RGBA, gl.FLOAT, values);
  for (const [k, v] of [[gl.TEXTURE_MAX_LEVEL, 5], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, k, v);
  return t;
}
function solidOf(gl, { points, leans, corners }) {
  const vao = gl.createVertexArray(), keep = [gl.createBuffer(), gl.createBuffer()];
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, keep[0]);
  gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  if (leans) {
    keep.push(gl.createBuffer());
    gl.bindBuffer(gl.ARRAY_BUFFER, keep[2]);
    gl.bufferData(gl.ARRAY_BUFFER, leans, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, keep[1]);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, corners, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { vao, count: corners.length, keep };
}

/** The pin as it lies in the graphics memory. Made once for all canvases that show it; the last few are kept. One after
    the other, so that the first is there soon. `fine`: for a large canvas. */
let line = Promise.resolve();
function made(at, kind, fine) {
  const key = kind.key + (fine ? "" : " small");
  if (!at.made.has(key)) at.made.set(key, line = line.catch(() => {}).then(async () => {
    const [list, all] = await Promise.all([ready(at), data()]), cut = await work("forge", kind, all[kind.shape], fine ? 512 : 256), { gl } = at;
    if (at.lost) throw new Error("lost");
    return { kind, key, fine, list, bar: cut.bar, logo: cut.logo, clutch: cut.clutch, near: picture(gl, cut.near, cut.n), lean: picture(gl, cut.lean, cut.n), face: solidOf(gl, cut.face), back: solidOf(gl, cut.back) };
  }));
  const body = at.made.get(key);
  at.made.delete(key);
  at.made.set(key, body);
  body.catch(() => at.made.delete(key));
  return body;
}
function tidy(at) {
  const used = new Set([...pins].flatMap((p) => [p.body?.key, p.fresh?.key]));
  for (const [key, body] of at.made) {
    if (at.made.size <= 16) return;
    if (used.has(key)) continue;
    at.made.delete(key);
    body.then(({ near, lean, face, back }) => { const { gl } = at; [near, lean].forEach((t) => gl.deleteTexture(t)); [face, back].forEach((s) => { gl.deleteVertexArray(s.vao); s.keep.forEach((b) => gl.deleteBuffer(b)); }); }, () => {});
  }
}

const EYE = 0.5 / Math.tan(12 * Math.PI / 180), LENS = 1 / Math.tan(12 * Math.PI / 180);

/** Draws what has changed, as many pins at once as fit: carrying the surface over to the page's canvases is the dear part. */
function paint(at, jobs) {
  const { gl, sheet } = at;
  while (jobs.length) {
    const wide = Math.max(2048, ...jobs.map((j) => j.w)), group = [];
    let x = 0, y = 0, row = 0, right = 0;
    while (jobs.length) {
      const { w, h } = jobs[0];
      if (x + w > wide) { x = 0; y += row; row = 0; }
      if (group.length && (y + h > at.side || Math.max(right, x + w) * (y + Math.max(row, h)) > 2.8e6)) break;
      group.push(Object.assign(jobs.shift(), { x, y }));
      x += w; row = Math.max(row, h); right = Math.max(right, x);
    }
    const high = y + row;
    if (sheet.width < right || sheet.height < high) { sheet.width = Math.max(sheet.width, right); sheet.height = Math.max(sheet.height, high); }
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, right, high);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const { body, x, y, w, h, turn, leanX, leanY } of group) { gl.viewport(x, y, w, h); gl.scissor(x, y, w, h); draw(at, body, w, h, turn, leanX, leanY); }
    for (const { pin, x, y, w, h } of group) pin.receive(sheet, x, sheet.height - y - h, w, h);
  }
}
function draw(at, body, w, h, turn, leanX, leanY) {
  const { gl } = at, { list, kind } = body;
  const a = turn + leanX, cy = Math.cos(a), sy = Math.sin(a), cx = Math.cos(leanY), sx = Math.sin(leanY);
  // First about its own upright axis, then leaning to or from the viewer. Columns.
  const matrix = [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy], small = Math.min(w, h);
  const use = ({ program, spots }) => {
    gl.useProgram(program);
    gl.uniformMatrix3fv(spots.uTurn, false, matrix);
    gl.uniform4f(spots.uView, LENS * small / w, LENS * small / h, EYE, small);
    gl.uniform4f(spots.uMove, 0, 0, 0, 1);
    gl.uniform3fv(spots.uMetal, kind.metal);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_CUBE_MAP, list.room); gl.uniform1i(spots.uRoom, 4);
    [[spots.uNear, body.near], [spots.uLean, body.lean], [spots.uBulb, list.bulb], [spots.uBrush, list.brush]].forEach(([spot, t], i) => { if (spot) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(spot, i); } });
    return spots;
  };
  const show = ({ vao, count }) => { gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0); };
  const front = use(kind.foil ? list.foil : list.enamel);
  gl.uniform3fv(front.uColor, kind.color); gl.uniform3fv(front.uDeep, kind.deep);
  if (front.uBar) gl.uniform1f(front.uBar, body.bar);
  show(body.face);
  const back = use(list.back);
  gl.uniform3fv(back.uLogo, body.logo); gl.uniform1f(back.uPart, 0);
  show(body.back);
  gl.uniform1f(back.uPart, 1);
  gl.uniform4f(back.uMove, body.clutch[0], body.clutch[1], -(SIDE + BEVEL - 0.5) / SQUARE, body.clutch[2]);
  show(list.clutch);
}

// ---------------------------------------------------------------- moving

const TAU = 2 * Math.PI, calmly = matchMedia("(prefers-reduced-motion: reduce)");
let asked = 0, before = 0;
const wake = () => { if (!asked && !document.hidden) asked = requestAnimationFrame(frame); };

function frame(now) {
  asked = 0;
  const gap = now - before, dt = Math.min(Math.max(gap, 0), 50) / 1000;
  before = now;
  let busy = false;
  const jobs = [];
  for (const pin of pins) if (pin.isSeen && pin.body && studio && !studio.lost) {
    busy = pin.tick(gap > 200 ? 1 / 60 : dt) || busy;
    const job = pin.plan();
    if (job) jobs.push(job);
  }
  if (jobs.length) paint(studio, jobs);
  if (busy) { watch(gap); wake(); }
}

/** A slow computer gets fewer pixels rather than fewer pictures. If fewer pixels don't help, it isn't the pixels. */
const pace = { times: [], tried: 0, was: 0 };
function watch(gap) {
  if (gap > 200) return;
  pace.times.push(gap);
  if (pace.times.length < 40) return;
  const typical = pace.times.sort((a, b) => a - b)[26];
  pace.times = [];
  if (pace.tried === 1 && typical > pace.was * 0.85) { quality = pace.from; pace.tried = 2; return; }
  if (pace.tried === 1) pace.tried = 0;
  if (pace.tried === 0 && typical > 21 && quality > 0.5) { pace.from = quality; pace.was = typical; quality *= 0.75; pace.tried = 1; }
}

class Pin {
  constructor(canvas, kind, options) {
    Object.assign(this, { canvas, options, kind, next: null, body: null, isSeen: false, isOff: false, isShown: false, turn: 0, speed: 0, goal: 0, lean: [0, 0], leanSpeed: [0, 0], hover: [0, 0], held: null, rest: 0.6, drawn: "", told: NaN });
    this.paper = canvas.getContext("2d");
    if (options.spin && !calmly.matches) this.turn = this.goal = 0.08;   // as the still pictures of the pins have it
    // A canvas without a size in CSS would grow with its pixels: it keeps the size it has now.
    this.size = [canvas.clientWidth, canvas.clientHeight];
    canvas.width += 8; canvas.height += 8;
    if (canvas.clientWidth !== this.size[0] || canvas.clientHeight !== this.size[1]) { canvas.style.width ||= this.size[0] + "px"; canvas.style.height ||= this.size[1] + "px"; }
    if (!canvas.hasAttribute("tabindex")) canvas.tabIndex = 0;
    if (!canvas.hasAttribute("role")) canvas.setAttribute("role", "img");
    if (!canvas.hasAttribute("aria-label") && !canvas.hasAttribute("aria-labelledby")) canvas.setAttribute("aria-label", "Klera pin");
    canvas.style.touchAction = "pan-y";
    canvas.style.cursor ||= "grab";
    canvas.style.userSelect = canvas.style.webkitUserSelect = "none";
    this.off = new AbortController();
    const on = (name, act) => canvas.addEventListener(name, act, { signal: this.off.signal });
    on("pointerdown", (e) => this.take(e)); on("pointermove", (e) => this.drag(e));
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) on(name, (e) => this.drop(e));
    on("pointerleave", () => { this.hover = [0, 0]; wake(); });
    on("keydown", (e) => this.key(e));
    calmly.addEventListener("change", wake, { signal: this.off.signal });
    this.eyes = new IntersectionObserver((all) => { this.isSeen = all.at(-1).isIntersecting; if (this.isSeen) { this.load(); wake(); } }, { rootMargin: "120px" });
    this.eyes.observe(canvas);
    this.ruler = new ResizeObserver(() => { this.size = [canvas.clientWidth, canvas.clientHeight]; this.drawn = ""; if (this.isSeen) this.load(); wake(); });
    this.ruler.observe(canvas);
  }

  async load() {
    const at = studio, kind = this.next ?? this.kind, fine = Math.min(...this.size) * Math.min(devicePixelRatio || 1, 3) > 420, id = kind.key + fine;
    if (!at || !this.size[0] || this.isLoading === id || (this.body && !this.next && (this.body.fine || !fine))) return;
    this.isLoading = id;
    try {
      const body = await made(at, kind, fine);
      if (at !== studio || !pins.has(this) || this.isLoading !== id) return;
      this.fresh = body;
      if (this.body?.kind.key === kind.key || !this.body || calmly.matches || !this.isSeen || this.isOff) this.swap();
      wake();
    } catch (error) { if (!at.lost) { console.warn("pin3d", error); this.canvas.dataset.pin ||= "failed"; } }
    finally { if (this.isLoading === id) this.isLoading = null; }
  }
  swap() { this.kind = this.fresh.kind; this.body = this.fresh; this.fresh = this.next = null; this.drawn = ""; tidy(studio); }

  // How it feels under a finger (PinBench): it follows, swings on when let go, and settles on the nearer side.
  take(e) {
    if (e.button || this.held) return;
    this.held = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, since: e.timeStamp, way: 0 };
    this.speed = 0;
    if (!calmly.matches) { const [x, y] = this.where(e); this.leanSpeed[0] += x * 1.6; this.leanSpeed[1] += y * 1.6; }
    this.canvas.style.cursor = "grabbing";
    try { this.canvas.setPointerCapture(e.pointerId); } catch {}
    wake();
  }
  drag(e) {
    const held = this.held;
    if (!held) { if (e.pointerType === "mouse") { this.hover = this.where(e); wake(); } return; }
    if (held.id !== e.pointerId) return;
    held.way += Math.abs(e.clientX - held.x) + Math.abs(e.clientY - held.y);
    const dx = e.clientX - held.x, dy = e.clientY - held.y, dt = Math.max(e.timeStamp - held.at, 1) / 1000, k = 3.4 / Math.max(Math.min(...this.size), 160);
    this.turn += dx * k;
    this.goal = this.turn;
    this.speed += (Math.min(Math.max(dx * k / dt, -26), 26) - this.speed) * Math.min(dt * 28, 1);
    if (!calmly.matches || e.pointerType === "mouse") held.tip = Math.min(Math.max((held.tip ?? 0) + dy * k * 0.5, -0.7), 0.7);
    [held.x, held.y, held.at] = [e.clientX, e.clientY, e.timeStamp];
    wake();
  }
  drop(e) {
    const held = this.held;
    if (!held || held.id !== e.pointerId) return;
    this.held = null;
    this.canvas.style.cursor = "grab";
    if (e.timeStamp - held.at > 90 || calmly.matches) this.speed = 0;
    this.isFree = !calmly.matches;
    this.settle();
    // A tap turns it over.
    if (e.type === "pointerup" && held.way < 6 && e.timeStamp - held.since < 350) { this.goal += Math.PI; this.isFree = false; }
    this.rest = 1.8;
    wake();
  }
  where(e) { const r = this.canvas.getBoundingClientRect(); return [Math.min(Math.max((e.clientX - r.left) / r.width * 2 - 1, -1), 1), Math.min(Math.max((e.clientY - r.top) / r.height * 2 - 1, -1), 1)]; }
  settle() { this.goal = calmly.matches ? this.turn : Math.round((this.turn + this.speed * 0.2) / Math.PI) * Math.PI; }
  key(e) {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!way || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    this.isFree = false;
    this.goal += way * Math.PI / 6;
    this.rest = 3;
    if (calmly.matches) this.turn = this.goal;
    wake();
  }

  /** One step in time. False when nothing moves any more. */
  tick(dt) {
    const quiet = calmly.matches, spins = this.options.spin && !quiet && !this.isOff && this.isSpinning !== false;
    let busy = !!this.held;
    if (quiet && !this.held) { this.turn = this.goal; this.speed = 0; this.isFree = false; }
    const steps = Math.max(1, Math.ceil(dt * 240)), t = dt / steps;
    for (let i = 0; i < steps && !this.isOff; i++) {
      if (this.fresh && !this.held) {   // another pin: round to the edge, where nobody sees the change
        const was = Math.cos(this.turn);
        this.speed += (11 - this.speed) * Math.min(t * 14, 1);
        this.turn += this.speed * t;
        if (was * Math.cos(this.turn) <= 0) { this.swap(); this.goal = Math.ceil((this.turn + 0.3) / TAU) * TAU; this.rest = 1.2; }
        busy = true;
      } else if (this.held) { /* it follows the finger */ }
      else if (this.isFree && Math.abs(this.speed) > 5) {
        this.speed *= Math.exp(-1.5 * t);
        this.turn += this.speed * t;
        this.settle();
        busy = true;
      } else if (!quiet) {
        this.isFree = false;
        this.rest -= t;
        if (spins && this.rest <= 0) {
          // Slowly round, longer over its face than over its edge.
          const face = Math.cos(this.turn), pace = 0.46 * (1 - 0.42 * Math.max(face, 0) + 0.7 * (1 - face * face));
          this.speed += (pace - this.speed) * Math.min(t * 1.6, 1);
          this.turn += this.speed * t;
          this.goal = this.turn;
          busy = true;
        } else {
          this.speed += ((this.goal - this.turn) * 46 - this.speed * 9.4) * t;
          this.turn += this.speed * t;
          if (Math.abs(this.goal - this.turn) + Math.abs(this.speed) * 0.1 > 0.0015) busy = true; else { this.turn = this.goal; this.speed = 0; }
          busy ||= !!spins;
        }
      }
      for (const k of [0, 1]) {
        const goal = this.held ? (k ? this.held.tip ?? 0 : 0) : quiet || this.isOff ? 0 : this.hover[k] * 0.13;
        this.leanSpeed[k] += ((goal - this.lean[k]) * (this.held ? 260 : 110) - this.leanSpeed[k] * (this.held ? 28 : 11)) * t;
        this.lean[k] += this.leanSpeed[k] * t;
        if (Math.abs(goal - this.lean[k]) + Math.abs(this.leanSpeed[k]) * 0.1 > 0.0008) busy = true; else { this.lean[k] = goal; this.leanSpeed[k] = 0; }
      }
    }
    return busy && !this.isOff;
  }

  /** What to draw, if it looks different from what is on the canvas. */
  plan() {
    const { canvas, body } = this, [cw, ch] = this.size;
    if (!cw || !ch || !studio || studio.lost) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 3), W = Math.round(cw * dpr), H = Math.round(ch * dpr), small = Math.min(W, H);
    // Small pins are drawn larger than they are shown, large ones never with more pixels than the eye can use.
    let k = Math.min(Math.max(1100 / small, 1), dpr > 1.5 ? 1.5 : 2);
    k = Math.min(k, Math.sqrt(3.4e6 / (W * H)), studio.side / Math.max(W, H)) * quality;
    const w = Math.max(Math.round(W * k), 8), h = Math.max(Math.round(H * k), 8);
    const leanX = 0.08 * (this.options.spin ? 0 : 1) + this.lean[0], leanY = -0.06 + this.lean[1], now = [w, h, W, H, this.turn.toFixed(4), leanX.toFixed(4), leanY.toFixed(4)].join();
    if (now === this.drawn) return null;
    this.drawn = now;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    return { pin: this, body, w, h, turn: this.turn, leanX, leanY };
  }
  receive(sheet, x, y, w, h) {
    const { canvas, paper } = this, { width: W, height: H } = canvas;
    paper.globalCompositeOperation = "copy";
    paper.imageSmoothingEnabled = w !== W; paper.imageSmoothingQuality = "high";
    paper.drawImage(sheet, x, y, w, h, 0, 0, W, H);
    tries = 0;
    if (!this.isShown) { this.isShown = true; canvas.dataset.pin = "ready"; this.options.onready?.(); }
    if (this.told !== this.turn) { this.told = this.turn; this.options.onturn?.(this.turn, !!this.held); }
  }
}

document.addEventListener("visibilitychange", () => { if (!document.hidden) { before = tries = 0; if (!studio) again(); wake(); } });
addEventListener("resize", wake);

window.KleraPin = {
  names: ORDER.slice(),
  mount(canvas, name, options = {}) {
    const kind = design(name);
    if (!kind || !canvas?.getContext || !window.WebGL2RenderingContext) return null;
    studio ??= open();
    if (!studio) return null;
    const pin = new Pin(canvas, kind, options ?? {});
    if (!pin.paper) { pin.off.abort(); pin.eyes.disconnect(); pin.ruler.disconnect(); return null; }
    pins.add(pin);
    return {
      set(name) { const kind = design(name); if (!kind || (pin.next ?? pin.kind).key === kind.key) return; pin.next = kind; pin.fresh = null; if (pin.kind.key === kind.key && pin.body) { pin.next = null; return; } pin.isLoading = null; if (pin.isSeen || pin.body) pin.load(); },
      stop() { pin.isOff = true; },
      start() { pin.isOff = false; pin.isSpinning = true; pin.goal = pin.turn; pin.rest = 0; wake(); },
      turnTo(angle) { if (!Number.isFinite(angle)) return; pin.isSpinning = false; pin.isFree = false; pin.goal = angle; if (calmly.matches) pin.turn = angle; wake(); },
      destroy() { pins.delete(pin); pin.off.abort(); pin.eyes.disconnect(); pin.ruler.disconnect(); if (studio) tidy(studio); },
    };
  },
};
})();

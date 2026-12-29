/* One endless board. Native scroll gives a number; the number is a place on a route; the route is a camera over one sheet.
   Everything on the sheet is either HTML (moved by the camera with a transform) or ink, redrawn from its strokes on every
   frame, so it is sharp at any distance. The strokes are Klera's own (assets/kit/ink); nothing here shapes a letter. */
(() => {
  "use strict";
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const root = document.documentElement, stage = $("#stage"), paper = $("#paper"), ctx = paper.getContext("2d", { alpha: false });
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const inOut = (t) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const U = 80;                    // board units per unit of the word that lies under everything
  const DEEP = 300;                // how much closer the camera goes at the tangent: enough for the bend to vanish
  const INK = { k: "#CC9400", s: "#171307" }, FAR = { k: "#8F6300", s: "#171307" };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const blend = (a, b, t) => { const p = hex(a), q = hex(b); return `rgb(${p.map((v, i) => Math.round(mix(v, q[i], t))).join()})`; };

  let narrow = false, phone = false, short = false, vw = 0, vh = 0, dpr = 1, chrome = { top: 64, bottom: 0 };
  let places = [], stops = [], inks = [], filler = [], cam = { x: 0, y: 0, w: 1400, r: 0 };
  let at = 0, p = 0, target = 0, flight = null, intro = null, frame = 0, last = 0, moving = 0, thread = 0, ended = 0, busy = false;

  /* ------------------------------------------------------------------ ink */
  const files = new Map();
  const load = (name) => {
    if (!files.has(name)) files.set(name, fetch(`/assets/kit/ink/${name}.json`).then((r) => { if (!r.ok) throw new Error(name); return r.json(); }));
    return files.get(name);
  };
  const soft = (q) => (q <= 0 ? 0 : q >= 1 ? 1 : q * q * (3 - 2 * q));

  /* A round line through the exported points, up to `part` of them. */
  function trace(path, pts, part = 1) {
    const n = pts.length / 2, end = Math.max(1, Math.round((n - 1) * part));
    path.moveTo(pts[0], pts[1]);
    if (n === 1) { path.lineTo(pts[0] + .01, pts[1]); return path; }
    for (let i = 1; i < end; i++) path.quadraticCurveTo(pts[i * 2], pts[i * 2 + 1], (pts[i * 2] + pts[i * 2 + 2]) / 2, (pts[i * 2 + 1] + pts[i * 2 + 3]) / 2);
    path.lineTo(pts[end * 2], pts[end * 2 + 1]);
    return path;
  }
  /* The export joins its points with short straight lines. Seen from very near, they are rounded off. */
  function round(pts, k) {
    const n = pts.length / 2, out = pts.slice();
    for (let i = 1; i < n - 1; i++) {
      const r = Math.min(k, i, n - 1 - i); let x = 0, y = 0, s = 0;
      for (let j = -r; j <= r; j++) { const w = r + 1 - Math.abs(j); x += pts[(i + j) * 2] * w; y += pts[(i + j) * 2 + 1] * w; s += w; }
      out[i * 2] = x / s; out[i * 2 + 1] = y / s;
    }
    return out;
  }
  const shapes = new WeakMap();
  function shape(data) {
    if (!shapes.has(data)) shapes.set(data, data.strokes.map((s) => {
      let pts = [], w = 0;
      for (let i = 3; i < s.length; i += 3) { pts.push(s[i] / 10, s[i + 1] / 10); w += s[i + 2] / 10; }
      pts = round(pts, 2);
      return { row: s[0], t0: s[1], dur: s[2], pts, w: w / ((s.length - 3) / 3), path: trace(new Path2D(), pts) };
    }));
    return shapes.get(data);
  }

  class Ink {
    constructor(data, o = {}) {
      Object.assign(this, { x: 0, y: 0, s: 1, el: null, place: null, tint: null, row: null }, o);
      this.data = data; this.strokes = shape(data); this.t = 0; this.goal = 0; this.show = 0; this.wait = 0; this.dx = 0; this.w = data.w; this.h = data.h;
      if (o.pick) {
        this.strokes = this.strokes.slice(o.pick[0], o.pick[1] + 1);
        const xs = this.strokes.flatMap((s) => s.pts.filter((_, i) => i % 2 === 0));
        this.dx = Math.min(...xs) - 3; this.w = Math.max(...xs) - this.dx + 3;
      }
      if (this.row !== null) { const own = this.strokes.filter((s) => s.row === this.row), from = own[0].t0; this.strokes = own.map((s) => ({ ...s, t0: s.t0 - from })); }
      const end = this.strokes[this.strokes.length - 1]; this.ms = end.t0 + end.dur;
      this.rate = Math.max(2.4, this.ms / 6500);
    }
    dye(tint) { this.tint = tint; this.whole = null; return this; }
    get merged() {
      if (!this.whole) {
        this.whole = new Map();
        for (const s of this.strokes) { const key = this.who(s) + Math.round(s.w * 2) / 2; if (!this.whole.has(key)) this.whole.set(key, new Path2D()); this.whole.get(key).addPath(s.path); }
      }
      return this.whole;
    }
    who(s) { return this.tint || this.data.rows[s.row].who; }
    rowEnd(r) { return r < 0 ? 0 : r >= this.data.rows.length - 1 ? this.ms : this.data.rows[r].to; }
    write(goal = this.ms, wait = 0) { this.goal = Math.min(goal, this.ms); this.wait = wait; if (still.matches) this.t = this.goal; wake(); }
    rub() { this.t = this.goal = 0; wake(); }
    step(dt, end) {
      if (end) this.show = Math.min(this.ms, this.show + dt * Math.max(8, this.ms / 2600)); else this.show = 0;
      if (this.wait > 0) { this.wait -= dt; return true; }
      if (this.t < this.goal) { this.t = Math.min(this.goal, this.t + dt * this.rate); if (this.t >= this.goal) mini.old = true; }
      return this.t < this.goal || (end && this.show < this.ms);
    }
    draw(c, k, colors, force = false) {          // k: screen pixels per board unit
      const t = force ? this.ms : Math.max(this.t, this.show), s = this.s, least = .8 / (k * s);
      if (t <= 0 || !s) return;
      c.save(); c.translate(this.x - this.dx * s, this.y); c.scale(s, s);
      if (t >= this.ms) for (const [key, path] of this.merged) { c.strokeStyle = colors[key[0]]; c.lineWidth = Math.max(+key.slice(1), least); c.stroke(path); }
      else for (const st of this.strokes) {
        const q = (t - st.t0) / st.dur; if (q <= 0) continue;
        c.strokeStyle = colors[this.who(st)]; c.lineWidth = Math.max(st.w, least);
        c.stroke(q >= 1 ? st.path : trace(new Path2D(), st.pts, soft(q)));
      }
      c.restore();
    }
    sees(b) { return this.x < b.x1 && this.x + this.w * this.s > b.x0 && this.y < b.y1 && this.y + this.h * this.s > b.y0; }
    pen(t) {
      let on = this.strokes[0]; for (const s of this.strokes) if (s.t0 <= t) on = s;
      const i = Math.round((on.pts.length / 2 - 1) * soft((t - on.t0) / on.dur)) * 2;
      return [this.x + (on.pts[i] - this.dx) * this.s, this.y + on.pts[i + 1] * this.s];
    }
  }
  const ink = (id) => inks.find((i) => i.el?.id === id);

  /* Ink takes its size from its file, inside the room the style sheet gives it (--mw, --mh). */
  function fit(el, data) {
    if (data) { el.style.setProperty("--w", data.w); el.style.setProperty("--h", data.h); }
    const css = getComputedStyle(el), num = (n) => parseFloat(css.getPropertyValue(n)), mw = num("--mw");
    if (mw) el.style.setProperty("--s", Math.min(mw / num("--w"), (num("--mh") - (num("--off") || 0)) / num("--h"), 1.25).toFixed(4));
  }
  function seat(i) {
    const pl = i.place, [x, y] = inside(i.el, pl.el);
    i.x = pl.x + x * pl.s; i.y = pl.y + y * pl.s; i.s = i.el.offsetWidth ? i.el.offsetWidth / i.w * pl.s : 0;
  }
  /* A piece of working whose lines are written one at a time, in any order and in either ink. */
  const works = {};
  class Work {
    constructor(el) { this.el = el; this.place = places.find((q) => q.el === el.closest(".place")); this.rows = []; works[el.id] = this; }
    set(data) {
      inks = inks.filter((i) => i.el !== this.el); $$("button", this.el).forEach((b) => b.remove());
      this.data = data; fit(this.el, data);
      this.rows = data.rows.map((_, row) => new Ink(data, { el: this.el, place: this.place, row }));
      this.rows.forEach(seat); inks.push(...this.rows); mini.stale = true; return this;
    }
    write(row, { wait = 0, ms = 1500, tint = null } = {}) { const i = this.rows[row]; i.dye(tint); i.rate = Math.max(1.6, i.ms / ms); i.write(undefined, wait); return wait + i.ms / i.rate; }
    rub(from = 0) { this.rows.slice(from).forEach((i) => i.rub()); }
    has(row) { return this.rows[row].goal > 0; }
    tap(label, act) {
      this.data.rows.forEach((row, n) => { const text = label(row, n); if (!text) return; const b = document.createElement("button"); b.type = "button"; b.dataset.row = n; b.setAttribute("aria-label", text);
        b.style.top = `calc(${row.y - 8}px*var(--s))`; b.style.height = `calc(${row.h + 16}px*var(--s))`; b.onclick = () => act(n, b); this.el.append(b); });
    }
  }

  /* ------------------------------------------------------------------ the word under the board */
  let word = null;
  function makeWord(data) {
    const raw = data.strokes.map((s) => { const q = []; for (let i = 3; i < s.length; i += 3) q.push(s[i] / 10 * U, s[i + 1] / 10 * U); return round(q, 4); });
    const back = []; for (let i = raw[4].length - 2; i >= 0; i -= 2) back.push(raw[4][i], raw[4][i + 1]);
    const hook = raw[4][1] < raw[4][raw[4].length - 1] ? raw[4] : back;
    word = [raw[0], raw[1], raw[2], hook, raw[3]].map((pts) => {
      let len = 0; for (let i = 2; i < pts.length; i += 2) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
      return { pts, len, path: trace(new Path2D(), pts) };
    });
    word.box = { x: 0, y: 0, w: 154 * U, h: 86 * U };
    const d = word[4].pts, xs = d.filter((_, i) => !(i & 1)), ys = d.filter((_, i) => i & 1);
    word.dot = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  }
  function drawWord(k) {
    if (!word) return;
    const far = 1 - smooth(Math.log(.13), Math.log(.42), Math.log(k)), wash = blend("#FCF1C9", "#F3C745", far);
    ctx.lineWidth = 4.7 * U;
    word.forEach((s, i) => {
      const part = clamp(thread - i); if (part <= .002) return;
      ctx.strokeStyle = i === 4 ? "#EDB92E" : wash;
      if (part >= 1) return ctx.stroke(s.path);
      ctx.setLineDash([s.len * part, s.len * 3 + 9999]); ctx.stroke(s.path); ctx.setLineDash([]);
    });
  }

  /* ------------------------------------------------------------------ paper */
  function drawDots(k, b, m) {
    const step = 40 * 2 ** Math.ceil(Math.log2(27 / (40 * k))), gap = step * k;     // 27…54 px apart at every distance
    /* Circles, one path for each half. A small repeated tile looks cheaper, but took twice as long without a graphics chip. */
    const x0 = Math.floor(b.x0 / step), x1 = Math.ceil(b.x1 / step), y0 = Math.floor(b.y0 / step), y1 = Math.ceil(b.y1 / step), r = 1.15 * dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const odd of [0, 1]) { ctx.beginPath();
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { if (((i & 1) || (j & 1) ? 1 : 0) !== odd) continue;
        const x = i * step, y = j * step, sx = m[0] * x + m[2] * y + m[4], sy = m[1] * x + m[3] * y + m[5]; ctx.moveTo(sx + r, sy); ctx.arc(sx, sy, r, 0, 6.3); }
      ctx.fillStyle = `rgba(178,163,118,${.55 * (odd ? smooth(27, 38, gap) : 1)})`; ctx.fill(); }
  }

  /* ------------------------------------------------------------------ the curve you can pull */
  const f = (x) => x ** 3 - 3 * x + 1, slopeAt = (x) => 3 * x * x - 3;
  const graph = { el: $("#graph"), x: 1.5, ox: 0, oy: 0, ux: 1, uy: 1, k: 0 };
  const onGraph = (x, y) => [graph.ox + x * graph.ux, graph.oy - y * graph.uy];
  function drawGraph(k, b) {
    const g = graph; if (!g.w || g.x0 > b.x1 || g.x0 + g.w < b.x0 || g.y0 > b.y1 || g.y0 + g.h < b.y0 || k < .08) return;
    const line = (c, w, pts) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); pts.forEach((q, i) => ctx[i ? "lineTo" : "moveTo"](...q)); ctx.stroke(); };
    if (k < 6) { line("#BDB08A", 1.6, [onGraph(-2.2, 0), onGraph(2.2, 0)]); line("#BDB08A", 1.6, [onGraph(0, -2.3), onGraph(0, 4.5)]);
    ctx.beginPath(); for (let i = -2; i <= 2; i++) if (i) { const [x, y] = onGraph(i, 0); ctx.moveTo(x, y - 6); ctx.lineTo(x, y + 6); } ctx.stroke(); }
    const near = k > 3, a = near ? g.x - 1000 / k / g.ux : -2.12, z = near ? g.x + 1000 / k / g.ux : 2.12, pts = [];
    for (let i = 0; i <= 160; i++) { const x = mix(a, z, i / 160); pts.push(onGraph(x, f(x))); }
    line(INK.s, Math.min(4, 130 / k), pts);
    const m = slopeAt(g.x), y = f(g.x), reach = near ? 1 : 190 / Math.hypot(g.ux, m * g.uy);
    line("#E9B11E", Math.min(mix(3.4, 1.3, smooth(1.5, 12, k)), 44 / k), [onGraph(g.x - reach, y - m * reach), onGraph(g.x + reach, y + m * reach)]);
  }

  /* ------------------------------------------------------------------ layout: where things are on the sheet */
  const inside = (el, place) => { let x = 0, y = 0; for (let e = el; e && e !== place; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };
  function layout() {
    vw = stage.clientWidth; vh = innerHeight; narrow = vw / vh < 1; phone = narrow && vw < 700; short = !narrow && vh < 480;
    for (const [n, on] of Object.entries({ narrow, phone, short, tall: narrow && !phone })) root.classList.toggle(n, on);
    inks.forEach((i) => i.el && !i.pick && fit(i.el));
    const tall = stage.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt((pace.light ? 4e6 : 9e6) / (vw * tall))));
    paper.width = Math.round(vw * dpr); paper.height = Math.round(tall * dpr);
    chrome = narrow ? { top: 60, bottom: 72 } : short ? { top: 46, bottom: 6 } : { top: 56, bottom: 14 };
    stops = [];
    for (const pl of places) {
      const el = pl.el, w = el.offsetWidth, h = el.offsetHeight; pl.w = w; pl.h = h; pl.s = 1;
      if (pl.id === "closer") { pl.s = 1 / DEEP; placeDeep(pl); }
      else {
        const [cx, cy] = (narrow ? el.dataset.narrow : el.dataset.at).split(",").map(Number);
        pl.x = cx * U - w / 2; pl.y = cy * U - (narrow ? 0 : h / 2);
      }
      const add = (x, y, bw, bh, frames) => stops.push({ place: pl, frames, box: { x: pl.x + x * pl.s, y: pl.y + y * pl.s, w: bw * pl.s, h: bh * pl.s }, id: pl.id });
      const frames = short && !el.matches(".deep") ? $$(".frame", el).filter((f) => f.offsetHeight > 60) : [];     // a phone lying down sees one part at a time
      if (frames.length > 1) for (const f of frames) add(f.offsetLeft, f.offsetTop, f.offsetWidth, f.offsetHeight, [f]); else add(0, 0, w, h, null);
    }
    for (const i of inks) if (i.el) seat(i);
    if (word) stops.push({ place: endPlace, id: "end", box: { ...word.box }, end: true });
    const ge = places.find((q) => q.id === "explore"), [gx, gy] = inside(graph.el, ge.el), W = graph.el.offsetWidth, H = graph.el.offsetHeight;
    Object.assign(graph, { x0: ge.x + gx, y0: ge.y + gy, w: W, h: H, ux: W / 4.4, uy: H / 6.8, ox: ge.x + gx + W / 2, oy: ge.y + gy + H * 4.5 / 6.8 });
    movePoint();
    const near = stops.find((q) => q.id === "closer"); placeDeep(near.place); near.box = deepBox(near.place);      // it hangs on the point, so it comes last
    for (const s of stops) s.cam = lens(s);
    let y = 0;
    stops.forEach((s, i) => {
      const same = stops[i + 1]?.place === s.place;
      s.y = y; s.hold = vh * (s.end ? .4 : s.id === "closer" ? .25 : .42);
      if (stops[i + 1]) { s.go = fly(s.cam, stops[i + 1].cam); s.travel = vh * (same ? .5 : clamp(s.go.length * .34, .65, 1.3)); y += s.hold + s.travel; }
    });
    root.style.height = `${Math.round(y + stops[stops.length - 1].hold + vh)}px`;
    scatter(); mini.stale = true; wake();
  }
  /* The camera that shows a stop: its box, clear of the bar and the map. */
  function lens(s) {
    const { box, end } = s, deep = s.place.s || 1;
    if (end) {
      const low = $(".end-text").offsetTop, room = low - 72;                                   // the words at the end sit under w and h
      const k = Math.min(vw / (box.w * (narrow ? 1.07 : 1.1)), narrow ? room / box.h : room / (58 * U), (vh - 100) / box.h);
      const y = narrow ? box.y + box.h / 2 + (vh / 2 - 66 - room / 2) / k : box.y + (vh / 2 - 74) / k;
      lens.floor = y + (low - 14 - vh / 2) / k; lens.roof = y + (72 - vh / 2) / k;
      return { x: box.x + box.w / 2, y, w: vw / k, r: 0 };
    }
    const mx = (phone ? 40 : narrow || short ? 60 : 130) * deep, my = (short ? 16 : narrow ? 14 : 26) * deep;
    const low = !narrow && (vh - chrome.top - 100) / (box.h + my) > vw / (box.w + mx) * .97 ? 100 : chrome.bottom;
    const k = Math.min(vw / (box.w + mx), (vh - chrome.top - low) / (box.h + my), (narrow ? 1.35 : short ? 1.1 : 1.62) / deep);
    return { x: box.x + box.w / 2, y: box.y + box.h / 2 - (chrome.top - low) / 2 / k, w: vw / k, r: 0 };
  }
  const deepBox = (pl) => ({ x: pl.x, y: pl.y, w: pl.w * pl.s, h: pl.h * pl.s });
  function placeDeep(pl) {
    const [x, y] = onGraph(graph.x, f(graph.x)), up = slopeAt(graph.x) >= 0;
    const fr = $(".frame", pl.el);
    pl.el.style.width = pl.el.style.height = ""; pl.w = narrow ? 430 : 1200; pl.h = narrow ? 640 : 760;
    pl.el.style.width = pl.w + "px"; pl.el.style.height = pl.h + "px";
    fr.style.left = narrow ? "15px" : up ? "690px" : "50px"; fr.style.top = narrow ? "400px" : "440px";
    pl.x = x - pl.w * pl.s / 2; pl.y = y - pl.h * pl.s * (narrow ? .3 : .47);
  }

  /* From one view to another as a hand would do it: up a little, across, and down (van Wijk and Nuij's path). */
  function fly(a, b) {
    const rho = 1.15, d = Math.hypot(b.x - a.x, b.y - a.y), w0 = a.w, w1 = b.w;
    if (d < w0 * 1e-3) { const S = Math.abs(Math.log(w1 / w0)) / rho; return { length: S, view: (t) => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), w: w0 * (w1 / w0) ** t, r: 0 }) }; }
    const r2 = rho * rho, b0 = (w1 * w1 - w0 * w0 + r2 * r2 * d * d) / (2 * w0 * r2 * d), b1 = (w1 * w1 - w0 * w0 - r2 * r2 * d * d) / (2 * w1 * r2 * d);
    const r0 = -Math.asinh(b0), r1 = -Math.asinh(b1), S = (r1 - r0) / rho, tilt = clamp((b.x - a.x) / 5200, -1, 1) * .022;
    return { length: S, view: (t) => {
      const s = S * t, u = clamp(w0 / (r2 * d) * (Math.cosh(r0) * Math.tanh(rho * s + r0) - Math.sinh(r0)));
      return { x: mix(a.x, b.x, u), y: mix(a.y, b.y, u), w: w0 * Math.cosh(r0) / Math.cosh(rho * s + r0), r: tilt * Math.sin(Math.PI * t) ** 2 };
    } };
  }
  /* Where the route is at scroll `y`: which stop, how far on, and the view. */
  function route(y) {
    let i = 0; while (i < stops.length - 1 && y >= stops[i + 1].y) i++;
    const s = stops[i], t = s.travel ? clamp((y - s.y - s.hold) / s.travel) : 0;
    if (still.matches) { const j = t > .5 ? i + 1 : i; return { i: j, t: 0, near: j, view: stops[j].cam }; }
    return { i, t, near: t > .5 ? i + 1 : i, view: t > 0 ? s.go.view(inOut(t)) : s.cam };
  }

  /* Formulas in the space between the places. Seeded, so the board is the same board every time. */
  let wall = null, notes = [];
  function scatter() {
    if (!wall || !word) return;
    let seed = 41; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const taken = [{ x: word.dot.x - 420, y: word.dot.y - 400, w: 840, h: 800 }];                 // the dot of the question mark stays clear
    for (const pl of places) {
      if (pl.id === "closer") continue;
      const parts = narrow ? [pl.el] : $$(".frame", pl.el).flatMap((fr) => (fr.matches(".photo,.f-lines,.f-path,.f-graph,.f-proof,.f-work") ? [fr] : [...fr.children]));
      for (const q of parts) { const [x, y] = q === pl.el ? [0, 0] : inside(q, pl.el), m = narrow ? 25 : 46; if (q.offsetWidth) taken.push({ x: pl.x + x - m, y: pl.y + y - m, w: q.offsetWidth + 2 * m, h: q.offsetHeight + 2 * m }); }
    }
    if (!narrow) taken.push({ x: -2000, y: 60 * U, w: 101 * U + 2000, h: 60 * U }, { x: 113 * U, y: 62 * U, w: 60 * U, h: 60 * U });
    const free = (r) => !taken.some((q) => r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y);
    const area = narrow ? [-1, lens.roof / U, 155, lens.floor / U] : [-1, .5, 157, 88], big = phone ? 1.7 : narrow ? 1.25 : 1, put = [];
    const seat = (it, s, gap, spot) => { const w = it.w * s, h = it.h * s, [x, y] = spot(w, h); if (!free({ x: x - gap, y: y - gap * .8, w: w + 2 * gap, h: h + 1.6 * gap })) return false; taken.push({ x, y, w, h }); it.x = x; it.y = y; it.s = s; put.push(it); return true; };
    wall.slice(0, pace.light ? 14 : 26).forEach((it, n) => { for (let i = 0; i < 500; i++) if (seat(it, (n < 3 ? 2.6 : mix(3.7, 1.7, n / wall.length)) * (1 - i / 1100) * big, 90, (w, h) => [mix(area[0] * U, area[2] * U - w, rnd()), mix(area[1] * U, area[3] * U - h, rnd())])) return; });
    if (!narrow) notes.slice(0, pace.light ? 0 : 15).forEach((it, n) => {              // smaller ones, in the margins of the places
      const pl = places.filter((q) => q.s === 1 && q.id !== "check")[n % 10];
      for (let i = 0; i < 160; i++) if (seat(it, mix(1.15, .75, i / 160), 34, (w, h) => [pl.x - 170 + rnd() * (pl.w + 340 - w), pl.y + pl.h / 2 - 440 + rnd() * (900 - h)])) return;
    });
    filler = put; for (const it of [...wall, ...notes]) if (!put.includes(it)) it.s = 0;
  }

  /* ------------------------------------------------------------------ a device that can't keep up
     If frames come late while the board moves, the rest of the visit has fewer formulas in the background, which are what
     costs most (measured), and a canvas of at most four million points. Changed only while the board rests. */
  const pace = { gap: 16, n: 0, light: false, due: false };
  try { pace.light = sessionStorage.getItem("klera-light") === "1"; } catch {}
  function keepPace(gap) {
    if (pace.light || gap < 4 || gap > 250) return;
    pace.gap += (gap - pace.gap) * .1; if (++pace.n > 30 && pace.gap > 24) pace.light = pace.due = true;
  }
  function lighten() { pace.due = false; try { sessionStorage.setItem("klera-light", "1"); } catch {} layout(); }

  /* ------------------------------------------------------------------ the frame */
  let late = 0;                    // when the frame before was drawn; 0 after a rest
  function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } }
  function tick(now) {
    const dt = Math.min(now - last, 60); last = now; frame = 0;
    if (!stops.length) return;
    target = spot();
    const calm = Math.abs(target - p) > vh * 2.6 ? 1e6 : vh / 420;      // one swipe is one quiet move, not a whip; the End key may hurry
    p = still.matches || flight ? target : p + clamp((target - p) * (1 - Math.exp(-dt / 95)), -calm * dt, calm * dt); if (Math.abs(p - target) < .3) p = target;
    let on = route(p), view = on.view, active = p !== target;
    if (intro) { view = intro(now, view); active = true; }
    else if (flight) {
      const t = clamp((now - flight.t0) / flight.ms); view = flight.path.view(inOut(t)); active = true; if (t >= 1) flight = null;
    }
    const shift = Math.abs(view.x - cam.x) + Math.abs(view.y - cam.y) + Math.abs(view.w - cam.w); if (shift / cam.w > 1e-5) { if (late && now - moving < 100) keepPace(now - late); moving = now; } late = now;
    cam = view;
    if (on.near !== at || !tick.once) { const jump = flight || !tick.once; tick.once = true; at = on.near; arrive(stops[at]); if (!jump && !still.matches) hop(now); }
    const s = stops[on.i], n = stops[on.i + 1], here = mark(s), there = n ? mark(n) : here, want = mix(here, there, smooth(.05, .8, on.t));
    thread = still.matches ? want : thread + (want - thread) * (1 - Math.exp(-dt / 160)); if (Math.abs(thread - want) < 1e-3) thread = want; else active = true;
    const e = n?.end ? smooth(.82, .99, on.t) : s.end ? 1 : 0;
    if (e !== ended) { ended = e; endEl.style.opacity = e; endEl.classList.toggle("on", e > 0); $("#map").classList.toggle("gone", (n?.end && on.t > .3) || !!s.end); }
    const whole = !flight && (s.end || (n?.end && on.t > .12));
    for (const i of inks) if (i.step(dt, whole)) active = true;
    const k = vw / cam.w, b = { x0: cam.x - cam.w * .54, x1: cam.x + cam.w * .54, y0: cam.y - vh / k * .56, y1: cam.y + vh / k * .56 };
    for (const i of filler) { if (!i.goal && i.sees(b) && !intro && k < 3) i.write(); if (i.step(dt, whole)) active = true; }
    const calmNow = now - moving >= 160; if (calmNow && pace.due) lighten();
    draw(k, b, calmNow); html(k, b, now); skim();
    if (!calmNow || busy) active = true;
    if (active) wake(); else late = 0;
  }
  const mark = (s) => { const [i, q] = s.place.thread; return i + q; };

  function draw(k, b, calmNow) {
    const c = Math.cos(cam.r) * k * dpr, n = Math.sin(cam.r) * k * dpr, ox = vw * dpr / 2, oy = vh * dpr / 2;
    const m = [c, n, -n, c, ox - c * cam.x + n * cam.y, oy - n * cam.x - c * cam.y];
    b = Math.abs(cam.r) > 1e-4 ? { x0: b.x0 - cam.w * .03, x1: b.x1 + cam.w * .03, y0: b.y0 - cam.w * .03, y1: b.y1 + cam.w * .03 } : b;
    b.y1 += (stage.clientHeight - vh) / k;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = "#FEFCF3"; ctx.fillRect(0, 0, paper.width, paper.height);
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.setTransform(...m); drawWord(k);
    drawDots(k, b, m);
    ctx.setTransform(...m);
    const far = 1 - smooth(Math.log(.14), Math.log(.4), Math.log(k)), colors = { k: blend(INK.k, FAR.k, far), s: INK.s };
    const pencil = { k: blend("#DCC98F", FAR.k, far), s: blend("#CFC5A8", INK.s, far) };   // out of the way while you read, ink from afar
    for (const i of filler) if (i.sees(b)) i.draw(ctx, k, pencil);
    drawGraph(k, b);
    for (const i of inks) if (i.s && i.sees(b)) i.draw(ctx, k, colors);
    draw.k = k;
    if (ended < 1 && (!mini.painted || calmNow || performance.now() - mini.painted > (narrow || pace.light ? 90 : 30))) mini(b, calmNow);
  }
  function html(k, b, now) {
    const travelling = now - moving < 140, c = Math.cos(cam.r), n = Math.sin(cam.r);
    for (const pl of places) {
      const sees = pl.x < b.x1 && pl.x + pl.w * pl.s > b.x0 && pl.y < b.y1 && pl.y + pl.h * pl.s > b.y0 && (pl.s > .1 || k > 5) && !(pl.id === "explore" && k > 9);
      if (!sees) { if (pl.seen !== false) { pl.seen = false; pl.el.style.transform = "translate(-300vw,0)"; pl.el.classList.remove("moving"); } continue; }
      pl.seen = true;
      const z = k * pl.s, dx = (pl.x - cam.x) * k, dy = (pl.y - cam.y) * k;
      pl.el.classList.toggle("moving", travelling && !still.matches);
      pl.el.style.transform = `matrix(${z * c},${z * n},${-z * n},${z * c},${vw / 2 + dx * c - dy * n},${vh / 2 + dx * n + dy * c})`;
    }
  }

  /* ------------------------------------------------------------------ the small map */
  const miniEl = $("#mini"), base = document.createElement("canvas");
  function mini(b, calmNow) {
    const w = miniEl.clientWidth, h = miniEl.clientHeight; if (!w || !word) return;
    const X0 = -5 * U, Y0 = (narrow ? -8 : -5) * U, W = 164 * U, k = Math.min(w / W, h / ((narrow ? 100 : 96) * U)) * dpr, now = performance.now();
    if (miniEl.width !== Math.round(w * dpr)) { miniEl.width = base.width = Math.round(w * dpr); miniEl.height = base.height = Math.round(h * dpr); mini.stale = true; }
    const left = (w * dpr - W * k) / 2; Object.assign(mini, { k: k / dpr, X0, Y0, left: left / dpr, painted: now });
    const world = (c) => c.setTransform(k, 0, 0, k, left - X0 * k, -Y0 * k);
    if (mini.stale || (mini.old && calmNow && now - mini.based > 600)) {         // new ink on the map: only once the board rests
      const c = base.getContext("2d"); mini.based = now; mini.stale = mini.old = false;
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, base.width, base.height); world(c); c.lineCap = "round";
      for (const pl of places) if (pl.s === 1) { c.fillStyle = "#EFE7CD"; c.beginPath(); c.roundRect(pl.x, pl.y, pl.w, Math.min(pl.h, 2400), 160); c.fill(); }
      for (const i of [...filler, ...inks]) if (i.s) i.draw(c, k * 2, { k: "#CC9400", s: "#171307" });
    }
    const c = miniEl.getContext("2d"); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, miniEl.width, miniEl.height); c.drawImage(base, 0, 0);
    world(c); c.lineWidth = 2 * dpr / k; c.strokeStyle = "#171307";
    const least = 9 * dpr / k, bw = Math.max(cam.w, least), bh = Math.max(vh / (vw / cam.w), least * .7);
    c.beginPath(); c.roundRect(cam.x - bw / 2, cam.y - bh / 2, bw, bh, 3 * dpr / k); c.stroke(); c.fillStyle = "#E9B11E40"; c.fill();
  }
  miniEl.addEventListener("click", (e) => {
    if (narrow) return openPlaces();
    const r = miniEl.getBoundingClientRect(), x = (e.clientX - r.left - mini.left) / mini.k + mini.X0, y = (e.clientY - r.top) / mini.k + mini.Y0;
    let best = 0, d = 1e9; stops.forEach((s, i) => { if (s.end || s.id === "closer") return; const q = Math.hypot(s.box.x + s.box.w / 2 - x, s.box.y + s.box.h / 2 - y); if (q < d) { d = q; best = i; } });
    go(best);
  });

  /* ------------------------------------------------------------------ getting about */

  /* One swipe, one place. The page scrolls natively and is never stopped; but the page is only a length of nothing behind a
     fixed sheet, so how far it ran need not be how far the camera goes. A swipe may carry the camera to the next place and
     no further. What it ran beyond that is kept in `spill`, and put right, unseen, when the page has come to rest. */
  let spill = 0, swipe = null, before = null, pushes = [], resting = 0, touching = false;
  const tail = () => stops[stops.length - 1], spot = () => clamp(scrollY - spill, 0, tail().y + tail().hold);
  function heading(from, v) {
    const r = route(v); if (still.matches || r.t <= 0 || r.t >= 1) return v;
    const i = r.i + (r.t > (v > from.from ? .1 : .9) ? 1 : 0); return i ? stops[i].y + stops[i].hold * .4 : 0;
  }
  function begin(kind) {
    if (!stops.length) return;
    if (kind === "touch" && swipe?.kind === "touch") spill = scrollY - heading(swipe, spot());      // the next flick came before this one had run out: it still counts
    const v = spot(), near = route(v).near, a = stops[near - 1], b = stops[near + 1];
    swipe = { kind, from: v, lo: Math.min(v, a ? a.y + a.hold * .7 : 0), hi: Math.max(v, b ? b.y + b.hold * .3 : tail().y + tail().hold), peak: 0, low: 1e9, way: 0 };
  }
  function moved() {
    if (swipe) { const raw = scrollY - spill, v = clamp(raw, swipe.lo, swipe.hi); if (raw !== v) spill = scrollY - v; }
    clearTimeout(resting); resting = setTimeout(rest, 170); wake();
  }
  function rest() {
    if (touching) return; const done = swipe; before = swipe || before; swipe = null;
    let v = spot();
    /* A swipe that ends between two places goes on to the one it was heading for: the camera glides there by itself. */
    if (done) v = heading(done, v);
    if (Math.abs(v - scrollY) > .5) { spill = 0; scrollTo({ top: v, behavior: "instant" }); }
  }
  addEventListener("scroll", moved, { passive: true });
  addEventListener("wheel", (e) => {
    if (e.ctrlKey || dialog?.open) return;
    const now = e.timeStamp, way = Math.sign(e.deltaY); if (!way) return;
    /* How fast it pushes, over the last tenth of a second: browsers merge pushes, so a single one says little. */
    const push = Math.abs(e.deltaY) * (e.deltaMode ? 30 : 1);
    /* A swipe that stalls for a moment and goes on, weaker, is still the same swipe. */
    if (!swipe && before?.kind === "wheel" && before.way === way && now - before.at < 500 && push < before.last) { swipe = before; swipe.at = now; }
    before = null; pushes.push([now, push]); while (now - pushes[0][0] > 100) pushes.shift();
    const d = pushes.reduce((sum, q) => sum + q[1], 0);
    /* A second swipe often starts while the first one is still running out: it clearly speeds up again. */
    if (swipe && swipe.low < swipe.peak * .6 && d > swipe.low * 1.7 + 60) swipe.up = swipe.up || now; else if (swipe) swipe.up = 0;
    const again = swipe?.up && now - swipe.up > 50;
    if (!swipe || swipe.kind !== "wheel" || (now - swipe.at > 170 && push >= swipe.last) || (swipe.way && way !== swipe.way) || again) { begin("wheel"); pushes = pushes.slice(-1); }
    if (!swipe) return;
    if (d >= swipe.peak && !swipe.up) { swipe.peak = d; swipe.low = d; } else if (now - (swipe.since ??= now) > 100) swipe.low = Math.min(swipe.low, d);
    swipe.at = now; swipe.last = push; swipe.way = way; clearTimeout(resting); resting = setTimeout(rest, 170);
  }, { passive: true });
  addEventListener("touchstart", (e) => { if (e.touches.length === 1) { touching = true; begin("touch"); } }, { passive: true });
  for (const n of ["touchend", "touchcancel"]) addEventListener(n, (e) => { if (!e.touches.length) { touching = false; clearTimeout(resting); resting = setTimeout(rest, 170); } }, { passive: true });
  addEventListener("keydown", (e) => {
    if (dialog?.open || e.metaKey || e.ctrlKey || e.altKey) return;
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !e.repeat) begin("key");
    const step = e.key === "PageDown" || (e.key === " " && !e.shiftKey) ? 1 : e.key === "PageUp" || e.key === " " ? -1 : 0;
    if (step && !e.target.closest?.("button,a,input,[role=slider]")) { e.preventDefault(); if (!e.repeat) go((flight && !intro ? at : route(spot()).near) + step); }
  });

  function go(i, { instant = false } = {}) {
    spill = 0; swipe = null; i = clamp(i, 0, stops.length - 1); const s = stops[i]; intro = null;
    const from = { ...cam, r: 0 };
    scrollTo({ top: s.y + (i ? s.hold * .4 : 0), behavior: "instant" });
    if (!instant && !still.matches) { const path = fly(from, s.cam); flight = { path, t0: performance.now(), ms: clamp(path.length * 330, 500, 1900) }; }
    else { flight = null; p = target = spot(); }
    wake();
  }
  const goto = (id, o) => { const i = stops.findIndex((s) => s.id === id); if (i < 0) return false; go(i, o); return true; };
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return; const id = a.hash.slice(1);
    if (id === "places") { e.preventDefault(); return openPlaces(); }
    if (goto(id)) { e.preventDefault(); dialog?.close(); history.replaceState(null, "", "#" + id); const h = $("h1,h2", document.getElementById(id)); if (h) { h.tabIndex = -1; h.style.outline = "none"; h.focus({ preventScroll: true }); } }
  });
  const skipPlace = (d) => { let i = at; const pl = stops[at].place; if (short) i += d; else while (stops[i + d] && stops[i].place === pl) i += d; go(i); };
  $("#prev").onclick = () => skipPlace(-1); $("#next").onclick = () => skipPlace(1);
  addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || dialog?.open || e.target.closest?.('[role="slider"],input')) return;
    if (e.key === "ArrowRight") skipPlace(1); else if (e.key === "ArrowLeft") skipPlace(-1);
  });
  stage.addEventListener("focusin", (e) => {
    const pl = e.target.closest(".place,.end"); if (!pl || flight || !e.target.matches(":focus-visible")) return;
    const fr = e.target.closest(".frame"), i = stops.findIndex((s) => s.id === pl.id && (!s.frames || s.frames.includes(fr)));
    if (i >= 0 && stops[at].place.id !== pl.id || (short && i >= 0 && i !== at)) go(i);
  });
  const stopIntro = () => { if (intro) { intro = null; const path = fly({ ...cam, r: 0 }, stops[0].cam); flight = { path, t0: performance.now(), ms: 650 }; } };
  addEventListener("scroll", () => { if (scrollY > 2) stopIntro(); }, { passive: true });
  for (const n of ["wheel", "touchmove"]) addEventListener(n, () => { if (flight && !intro && performance.now() - flight.t0 > flight.ms * .8) { flight = null; p = spot(); } stopIntro(); }, { passive: true });

  let dialog = null;
  const nav = $("#places");
  {
    dialog = document.createElement("dialog"); dialog.setAttribute("aria-labelledby", "places-h");
    const close = document.createElement("button"); close.type = "button"; close.className = "plain close"; close.textContent = "Close"; close.onclick = () => dialog.close();
    dialog.append(close, nav); document.body.append(dialog);
    dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  }
  const openPlaces = () => {
    if (dialog.open) return; dialog.showModal(); dialog.scrollTop = 0;
    load("words").then((words) => $$("[data-word]", dialog).forEach((el, n) => scribble(el, words[el.dataset.word], 120 + n * 110)));
  };
  /* A word of hers written outside the big canvas. */
  function scribble(el, data, wait) {
    let c = $("canvas", el); if (!c) { c = document.createElement("canvas"); el.append(c); }
    const w = el.offsetWidth + 16, h = el.offsetHeight + 16, k = el.offsetWidth / data.w, i = new Ink(data), g = c.getContext("2d"), t0 = performance.now() + wait;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); i.x = i.y = 0;
    const step = (now) => {
      i.t = still.matches ? i.ms : clamp((now - t0) * i.ms / 800, 0, i.ms);
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.lineCap = g.lineJoin = "round"; g.setTransform(dpr * k, 0, 0, dpr * k, 8 * dpr, 8 * dpr);
      i.draw(g, k, INK); if (i.t < i.ms && dialog.open) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  $("#open-places").onclick = $("#where").onclick = openPlaces;

  /* Going through quickly: from the second place in a row, its one line stands still on the screen while the board moves. */
  const line = $("#skim"), hops = { last: 0, n: 0 };
  function hop(now) {
    hops.n = now - hops.last < 2600 ? hops.n + 1 : 0; hops.last = now;
    const say = stops[at].place.el.dataset.skim; if (hops.n < 1 || !say || stops[at].end) return line.classList.remove("on");
    line.firstElementChild.innerHTML = say; line.classList.add("on");
  }
  function skim() { if (line.classList.contains("on")) { clearTimeout(hops.off); hops.off = setTimeout(() => line.classList.remove("on"), 420); } }

  /* Arriving: ink that was waiting for you is written now. */
  const arrivals = {}, seen = new Set();
  function arrive(s) {
    setupPath.here?.(s.id === "practice");
    $("#where").textContent = s.place.name; $("#prev").disabled = at === 0;
    let n = 0;
    for (const i of inks) if (i.place === s.place && (!s.frames || s.frames.some((fr) => fr.contains(i.el))) && !i.goal && i.first > 0 && !intro) i.write(i.rowEnd(i.first - 1), 250 + 500 * n++);
    const key = s.id + (s.frames ? "/" + [...s.place.el.children].indexOf(s.frames[0]) : "");
    if (!seen.has(key)) { seen.add(key); arrivals[s.id]?.(s.frames); }
    for (const o of stops.slice(at, at + 3)) $$("img[loading=lazy]", o.place.el).forEach((i) => { i.loading = "eager"; });
  }

  /* ------------------------------------------------------------------ things to do on the board */
  const world = (e) => { const k = vw / cam.w; return [(e.clientX - vw / 2) / k + cam.x, (e.clientY - vh / 2) / k + cam.y]; };
  const say = (el, text) => { el.textContent = text; };

  const bulbs = {};
  const note = (el, ...lines) => { el.innerHTML = ""; for (const t of lines) { const q = document.createElement("p"); q.textContent = t; el.append(q); } return el; };
  const choices = (box, list, act) => { box.innerHTML = ""; for (const [i, text] of list.entries()) { const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.onclick = () => act(i, b); box.append(b); } };

  /* six kinds of help on one problem */
  function setupHelp() {
    const w = works.sym, out = $("#help-says"), kinds = $$("#kinds button"); let set, end;
    const sets = {
      symmetry: { quick: "π/4",
        hints: ["", "What happens to sin x and cos x if you put π/2 − x in place of x?", "You have I written two ways now. Try adding them.", "The left side is still 2I."],
        why: ["I is the area under this curve, from 0 to π/2.", "Put π/2 − x in place of x. Sine and cosine swap, and the area stays the same.", "Add the two versions of I. Top and bottom now match, so there is only 1 left to integrate.", "That was two lots of I, so halve it."],
        pick: [null, ["I = ∫ cos x / (cos x + sin x) dx", "I = ∫ cos x / (cos x − sin x) dx"], ["2I = ∫ 1 dx = 1", "2I = ∫ 1 dx = π/2"], ["I = π/4", "I = π"]], right: [0, 0, 1, 0],
        no: ["", "Check the sign. Sine and cosine only swap places.", "The integral of 1 from 0 to π/2 is the length of that stretch.", "You have 2I. Halve it."] },
      eigen: { quick: "λ = 1 and λ = 3",
        hints: ["", "Which λ makes the determinant of A − λI zero?", "Work out the determinant: ad − bc.", "Move the 1 across and take the square root. Mind both signs.", "Now there are two small equations."],
        why: ["An eigenvalue λ says how much the matrix stretches a direction it doesn’t turn.", "Such a direction v has (A − λI)v = 0. That needs a determinant of 0.", "ad − bc: the diagonal gives (2 − λ)², the other two give 1.", "A square is 1 when the number is 1 or −1.", "2 − 1 is 1, and 2 + 1 is 3."],
        pick: [null, ["det(A − λI) = 0", "det A = λ"], ["(2 − λ)² + 1 = 0", "(2 − λ)² − 1 = 0"], ["2 − λ = ±1", "2 − λ = 1"], ["λ = −1 or 1", "λ = 1 or 3"]], right: [0, 0, 1, 0, 1],
        no: ["", "Look for the λ that makes a determinant zero.", "It is ad − bc, with a minus.", "There are two square roots.", "Put both signs into 2 − λ = ±1."] } };
    /* The integral is tall. A tall screen gets a problem that is wide, so the ink can be large on it. */
    async function lay() { const name = narrow ? "eigen" : "symmetry"; if (set === sets[name]) return; const data = await load(name); set = sets[name]; w.set(data); end = data.rows.length - 1; if (lay.here) w.write(0, { wait: 200, ms: 1800 }); }
    setupHelp.fit = lay;
    const missing = () => w.rows.findIndex((_, r) => !w.has(r));
    const reset = () => { w.rub(1); };
    const doing = {
      hint(n) { note(out, n < 0 ? "Nothing left to hint at. It’s done." : set.hints[n]); },
      explain(n) { note(out, set.why[n < 0 ? end : Math.max(0, n - 1)]); },
      next(n) { w.write(n); note(out, n === end ? "That was the last line." : "One line, and the pen is down. The rest is still yours."); },
      with(n) {
        note(out, "Which line comes next? Klera checks what you pick."); const box = document.createElement("div"); box.className = "tools"; out.append(box);
        choices(box, set.pick[n], (i, b) => { if (i !== set.right[n]) { b.disabled = true; out.firstChild.textContent = set.no[n]; return; }
          w.write(n, { tint: "s" }); const m = missing(); if (m > 0) setTimeout(() => doing.with(m), 700); else note(out, "Right, and that was the last line."); });
      },
      solve(n) { let t = 0; for (let r = n; r <= end; r++) if (!w.has(r)) t = w.write(r, { wait: t, ms: 1300 }) + 160; note(out, "The full working, line by line. In the app Klera reads it aloud as she writes."); },
      quick() { if (!w.has(end)) w.write(end); note(out, set.quick + ". Just the result, for when you only want to check yours."); },
    };
    kinds.forEach((b) => { b.setAttribute("aria-pressed", "false"); b.onclick = () => {
      kinds.forEach((o) => o.setAttribute("aria-pressed", o === b)); const act = b.dataset.do;
      if (missing() < 0 && ["next", "with", "solve", "quick"].includes(act)) reset();
      doing[act](missing());
    }; });
    arrivals.help = () => { lay.here = true; if (set) w.write(0, { wait: 200, ms: 1800 }); }; return lay();
  }

  /* one line is wrong */
  function setupTrap() {
    const w = works.trap, out = $("#race-says"), clock = $("#clock").parentElement, again = $("#race-again"); let n = -1, timer = 0, over = true, here = false;
    const traps = [
      ["trap-parts", "The I on the right moves over, so there are two of them. The last line forgot to halve."],
      ["trap-area", "1/x² has no value at 0, and 0 lies between −1 and 1. You can’t step across it. The area is infinite."],
      ["trap-power", "ln y turns into y′ divided by y. The last line forgot to multiply by that y."],
    ];
    async function deal() {
      clearTimeout(timer); clock.classList.remove("run"); over = true; n = (n + 1) % traps.length; const mine = n, [file, why] = traps[n];
      const data = await load(file).catch(() => load("mistake").then((d) => ({ ...d, wrong: 1 }))); if (mine !== n) return;
      const lines = data.rows.map((r, i) => i).filter((i) => data.rows[i].who === "s"), fixed = data.rows.findIndex((r) => r.who === "k"), wrong = data.wrong;
      w.set(data); let t = 150; for (const r of lines) t = w.write(r, { wait: t, ms: 2700 / lines.length }) + 60;
      const finish = (you) => {
        over = true; clearTimeout(timer); clock.classList.remove("run"); const b = $(`button[data-row="${wrong}"]`, w.el); if (b) b.className = "wrong";
        note(out, you ? "You got there first." : "Klera found it.", why); bulbs["race-bulb"]?.play("hint"); if (fixed > 0) w.write(fixed, { wait: 500, ms: 1700 });
      };
      note(out, n ? "A new one. Which line slipped?" : "In the app, Check shows the line that slipped and tells you why.");
      w.tap((row, i) => (row.who === "s" ? `Line ${i + 1}` : ""), (i, b) => { if (over && b.className) return; if (over && !clock.classList.contains("run")) { /* still being written */ if (i !== wrong) return; } if (i === wrong) finish(true); else { b.className = "fine"; note(out, i === 0 ? "That is the problem itself. Look further down." : "That line is right. Keep looking."); } });
      bulbs["race-bulb"]?.play("think", "idle");
      timer = setTimeout(() => { over = false; clock.classList.add("run"); timer = setTimeout(() => finish(false), 4800); }, still.matches ? 0 : t);
    }
    again.onclick = deal; arrivals.check = () => { if (!here) { here = true; deal(); } };
    traps.forEach(([f]) => load(f).catch(() => {}));
  }

  /* The question of a wordy problem is set in type, so the maths can be large. */
  function without(d) {
    const by = d.rows[1].y, rows = d.rows.slice(1).map((r) => ({ ...r, y: r.y - by }));
    return { ...d, rows, h: d.h - by, w: Math.max(...rows.map((r) => r.w)) + 4, strokes: d.strokes.filter((s) => s[0]).map((s) => s.map((v, i) => (i === 0 ? v - 1 : i > 3 && i % 3 === 1 ? v - by * 10 : v))) };
  }

  /* you choose a line, she writes the next */
  function setupTurns() {
    const w = works.tog, [ask, box, out] = $("#turns").children, tabs = $("#tog-tabs"), problem = $("#problem"); let on = 0, run = 0;
    const sets = [
      { name: "Integral", file: "together", done: "Done. A whole integral, line by line.", turns: {
        2: { ask: "Your line. If u = x and dv = eˣ dx, what comes next?", a: ["du = dx, v = eˣ", "du = x dx, v = eˣ"], right: 0, no: "Differentiate u = x and look at what is left." },
        4: { ask: "Last line, and it’s yours. What does it come to?", a: ["eˣ(x + 1) + C", "eˣ(x − 1) + C"], right: 1, no: "Check the sign. You are taking eˣ away." } } },
      { name: "Ball", file: "together-ball", problem: "A ball goes straight up at 20 m/s. How high?", done: "Done. About as high as a six-storey house.", turns: {
        1: { ask: "Your line. At the top the ball stands still. Put the numbers in.", a: ["0 = 20² + 2 · 9.8 · h", "0 = 20² − 2 · 9.8 · h"], right: 1, no: "Gravity pulls down, against the way up. That needs a minus." },
        3: { ask: "Last line. How high is that?", a: ["h = 20.4 m", "h = 40.8 m"], right: 0, no: "Divide 400 by 19.6." } } },
      { name: "Complex", file: "together-complex", done: "Done. Both square roots of −8 + 6i.", turns: {
        2: { ask: "Your line. Square a + bi and compare it with −8 + 6i.", a: ["a² + b² = −8, 2ab = 6", "a² − b² = −8, 2ab = 6"], right: 1, no: "i² is −1, so b² comes with a minus." },
        4: { ask: "Your line. Put the two equations together.", a: ["a² = 1, b² = 9", "a² = 9, b² = 1"], right: 0, no: "a² − b² is −8, so b² is the bigger one." } } },
      { name: "Fractions", file: "together-fractions", done: "Done. One hard integral, two easy ones.", turns: {
        2: { ask: "Your line. What are A and B?", a: ["A = ½, B = −½", "A = ½, B = ½"], right: 0, no: "Try x = 1, then x = −1, in 1 = A(x + 1) + B(x − 1)." },
        4: { ask: "Last line. Integrate both parts.", a: ["½ ln |(x + 1)/(x − 1)| + C", "½ ln |(x − 1)/(x + 1)| + C"], right: 1, no: "x − 1 belongs to the part with the plus, so it goes on top." } } },
    ];
    const next = (r) => {
      const set = sets[on], t = set.turns[r], total = w.rows.length;
      if (r >= total || !t) { say(ask, set.done); note(out); choices(box, ["Another problem"], () => open((on + 1) % sets.length)); if (ink("didit")) ink("didit").write(undefined, 900); return; }
      say(ask, t.ask);
      choices(box, t.a, (i, b) => {
        if (i !== t.right) { b.disabled = true; return note(out, t.no); }
        const mine = run; note(out, "Right."); [...box.children].forEach((o) => { o.disabled = true; });
        let wait = w.write(r, { tint: "s", ms: 1400 }) + 200, q = r + 1;
        while (q < total && w.data.rows[q].who === "k") { wait = w.write(q, { wait, ms: 1500 }) + 200; q++; }
        setTimeout(() => { if (mine === run) next(q); }, still.matches ? 0 : wait);
      });
    };
    async function open(i) {
      on = i; const mine = ++run, data = await load(sets[i].file).catch(() => load("together")); if (mine !== run) return;
      [...tabs.children].forEach((b, n) => b.setAttribute("aria-pressed", n === i)); ink("didit")?.rub(); const [body, room] = sets[i].problem ? [without(data), 64] : [data, 0]; say(problem, sets[i].problem || ""); problem.hidden = !room; w.el.style.setProperty("--off", room); w.set(body); note(out, "");
      let wait = w.write(0, { wait: 150, ms: 1300 }) + 150, r = 1; while (r < body.rows.length && body.rows[r].who === "k") { wait = w.write(r, { wait, ms: 1500 }) + 150; r++; }
      next(r);
    }
    choices(tabs, sets.map((q) => q.name), (i) => open(i)); arrivals.together = () => { if (!run) open(0); }; setupTurns.open = open;
  }

  function setupAsk() {
    const it = ink("gauss"), el = it.el, out = $("#ask-says"), path = $("#lasso path"), k = () => el.offsetWidth / it.w;
    const talk = [
      ["Why can’t we just integrate it?", "No everyday function has e^(−x²) as its derivative. So Klera goes round: square it first."],
      ["Where did the second integral come from?", "I times I. Call the variable x in one and y in the other, and the two together cover the whole plane."],
      ["Where does the extra r come from?", "x² + y² is r², so polar coordinates fit. A small piece of the plane there has area r dr dθ. That is the r."],
      ["Why 2π times a half?", "The r part comes to ½. Going once round the circle gives 2π."],
      ["Why not minus √π?", "e^(−x²) is always above zero, so the area is positive."]];
    const answer = (r) => { out.innerHTML = ""; for (const [i, t] of talk[r].entries()) { const q = document.createElement("p"); q.append(i ? t : Object.assign(document.createElement("b"), { textContent: t })); out.append(q); } };
    const ring = (r) => { const w = it.data.rows[r], s = k(), x = -14, y = w.y * s - 10, W = w.w * s + 28, H = w.h * s + 20, q = 26; path.setAttribute("d", `M${x + q} ${y}H${x + W - q}Q${x + W} ${y} ${x + W} ${y + q}V${y + H - q}Q${x + W} ${y + H} ${x + W - q} ${y + H}H${x + q}Q${x} ${y + H} ${x} ${y + H - q}V${y + q}Q${x} ${y} ${x + q} ${y}Z`); };
    talk.forEach(([q], r) => { const w = it.data.rows[r], b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", `Ask about line ${r + 1}`); b.style.cssText = `position:absolute;left:-10px;right:-10px;top:calc(${w.y}px*var(--s));height:calc(${w.h}px*var(--s));pointer-events:none`; b.onclick = () => { ring(r); answer(r); }; el.append(b); });
    let pts = null; const local = (e) => { const [x, y] = world(e); return [x - it.x, y - it.y]; };
    el.addEventListener("pointerdown", (e) => { if (e.button) return; pts = [local(e)]; el.setPointerCapture(e.pointerId); });
    el.addEventListener("pointermove", (e) => { if (!pts) return; pts.push(local(e)); path.setAttribute("d", "M" + pts.map((q) => q.map((v) => v.toFixed(1)).join(" ")).join("L")); });
    el.addEventListener("pointercancel", () => { pts = null; path.setAttribute("d", ""); });
    el.addEventListener("pointerup", () => {
      if (!pts) return; const ys = pts.map((q) => q[1]), a = Math.min(...ys), b = Math.max(...ys), s = k(); let best = 0, most = -1e9;
      it.data.rows.forEach((w, r) => { const top = w.y * s, bot = (w.y + w.h) * s, over = Math.min(b, bot) - Math.max(a, top), score = over / Math.max(b - a, 8) * 2 + over / (bot - top); if (score > most) { most = score; best = r; } });
      if (Math.hypot(b - a, Math.max(...pts.map((q) => q[0])) - Math.min(...pts.map((q) => q[0]))) < 14) ring(best); else path.setAttribute("d", path.getAttribute("d") + "Z");
      answer(best); pts = null;
    });
  }

  /* the tangent */
  const knob = $("#point"), slopeEl = $("#slope"), deepEl = $("#deep-slope");
  const num = (v) => (Math.abs(v) < .005 ? 0 : v).toFixed(2).replace("-", "−").replace(/\.?0+$/, "");
  function movePoint(x = graph.x, told = false) {
    graph.x = clamp(x, -2.1, 2.1); if (told && Math.abs(Math.abs(graph.x) - 1) < .035) graph.x = Math.sign(graph.x);
    const g = graph, m = slopeAt(g.x);
    knob.style.left = g.w / 2 + g.x * g.ux + "px"; knob.style.top = g.oy - g.y0 - f(g.x) * g.uy + "px";
    knob.setAttribute("aria-valuenow", g.x.toFixed(2)); knob.setAttribute("aria-valuetext", `x = ${num(g.x)}, slope ${num(m)}`);
    say(slopeEl, `x = ${num(g.x)}, slope ${num(m)}`); say(deepEl, `At x = ${num(g.x)} it is ${num(m)}.`);
    const yes = ink("yes"); if (told && yes) { if (m === 0) yes.goal || yes.write(undefined, 180); else if (yes.goal) yes.rub(); }
    if (told) { const i = stops.findIndex((s) => s.id === "closer"); if (i > 0) { const s = stops[i]; placeDeep(s.place); s.box = deepBox(s.place); s.cam = lens(s); stops[i - 1].go = fly(stops[i - 1].cam, s.cam); s.go = fly(s.cam, stops[i + 1].cam); } }
    wake();
  }
  knob.addEventListener("pointerdown", (e) => { knob.setPointerCapture(e.pointerId); knob.drag = true; });
  knob.addEventListener("pointermove", (e) => { if (knob.drag) movePoint((world(e)[0] - graph.ox) / graph.ux, true); });
  for (const n of ["pointerup", "pointercancel"]) knob.addEventListener(n, () => { knob.drag = false; });
  const slide = (el, fn) => el.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (d) { e.preventDefault(); fn(d); } });
  slide(knob, (d) => movePoint(Math.round((graph.x + d * .05) * 20) / 20, true));

  /* the sheet over the proof */
  function setupCover() {
    const it = ink("proof"), sheet = $("#cover"), grip = $("button", sheet); let lines = 4, drag = null;
    const s = () => it.el.offsetWidth / it.w, edge = (n) => (it.data.rows[n].y + it.data.rows[n].h) * s() + 16;
    const put = (n, slow = true) => { lines = clamp(n, 0, 4); sheet.style.transition = slow && !still.matches ? "top .55s cubic-bezier(.3,.7,.2,1)" : "none"; sheet.style.top = edge(lines) + "px"; grip.setAttribute("aria-valuenow", lines); grip.setAttribute("aria-valuetext", `${lines} lines showing`); $("#cover-it").textContent = lines ? "Cover it" : "Show it all"; $("#peek").disabled = lines === 4; };
    sheet.style.bottom = -66 + "px"; put(4, false); setupCover.fit = () => put(lines, false);
    $("#cover-it").onclick = () => { it.write(); it.t = Math.max(it.t, it.ms * .999); put(lines ? 0 : 4); };
    $("#peek").onclick = () => put(lines + 1);
    grip.addEventListener("pointerdown", (e) => { grip.setPointerCapture(e.pointerId); drag = world(e)[1] - sheet.offsetTop; sheet.style.transition = "none"; });
    grip.addEventListener("pointermove", (e) => { if (drag !== null) sheet.style.top = clamp(world(e)[1] - drag, edge(0), edge(4)) + "px"; });
    for (const n of ["pointerup", "pointercancel"]) grip.addEventListener(n, () => { if (drag === null) return; drag = null; const y = sheet.offsetTop; let best = 0; for (let i = 1; i < 5; i++) if (Math.abs(edge(i) - y) < Math.abs(edge(best) - y)) best = i; put(best); });
    slide(grip, (d) => put(lines - d));
  }

  /* the path: five steps, then the pin */
  function setupPath() {
    const box = $("#trail"), svg = $("svg", box), [under, road, walked] = svg.children, stones = $(".stones", box), pin = $("#pin"), card = $("#step"), [q, tools, tell] = card.children;
    const steps = [
      ["½", "1, 1/2, 1/4, 1/8. What comes next?", ["1/10", "1/16", "0"], 1, "Each one is half of the one before."],
      ["∞", "As n grows, 1/n gets as close as you like to…", ["0", "1", "∞"], 0, "1/10, 1/100, 1/1000. Where is that heading?"],
      ["Σ", "1 + 1/2 + 1/4 + 1/8 + … What does it add up to?", ["3/2", "2", "∞"], 1, "Each new piece fills half of what is left before 2."],
      ["9̇", "0.999… with 9s that never stop. It is…", ["just under 1", "exactly 1"], 1, "Take a third, 0.333…, and multiply it by 3."],
      ["→", "As x gets close to 0, sin x / x gets close to…", ["0", "1", "no number"], 1, "Near 0, sin x is almost the same as x."]];
    const spots = { wide: [[.07, .6], [.23, .27], [.39, .66], [.55, .3], [.71, .64], [.895, .46]], phone: [[.11, .17], [.42, .13], [.75, .2], [.88, .57], [.61, .8], [.22, .7]], tall: [[.09, .14], [.4, .1], [.75, .17], [.89, .52], [.62, .77], [.22, .67]] };
    let step = 0, slips = 0, done = false, marks = [], total = 0, turning = null;
    const face = ["1/2", "1/n", "Σ", "0.9…", "lim"];
    steps.forEach((s, i) => { const b = document.createElement("button"); b.type = "button"; b.textContent = face[i]; b.setAttribute("aria-label", `Step ${i + 1}`); b.onclick = () => { if (i <= step && !done) show(i); }; stones.append(b); });
    const curve = (pts) => { let d = `M${pts[0]}`; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i - 1] || pts[i], b = pts[i], c = pts[i + 1], e = pts[i + 2] || c, k = 5.2; d += `C${b[0] + (c[0] - a[0]) / k} ${b[1] + (c[1] - a[1]) / k} ${c[0] - (e[0] - b[0]) / k} ${c[1] - (e[1] - b[1]) / k} ${c}`; } return d; };
    function place() {
      const w = box.offsetWidth, h = box.offsetHeight, at = spots[phone ? "phone" : narrow ? "tall" : "wide"].map(([x, y]) => [Math.round(x * w), Math.round(y * h)]);
      const pts = [[-w * (narrow ? .2 : .14), at[0][1] + (narrow ? 70 : 10)], ...at], d = curve(pts); for (const e of [under, road, walked]) e.setAttribute("d", d);
      total = road.getTotalLength(); marks = at.map((_, i) => { let lo = 0, best = 1e9; for (let k = 0; k <= 240; k++) { const q = road.getPointAtLength(total * k / 240), v = Math.hypot(q.x - at[i][0], q.y - at[i][1]); if (v < best) { best = v; lo = total * k / 240; } } return lo; });
      at.slice(0, 5).forEach(([x, y], i) => { stones.children[i].style.left = x + "px"; stones.children[i].style.top = y + "px"; }); pin.style.left = at[5][0] + "px"; pin.style.top = at[5][1] + "px";
      paint();
    }
    function paint() {
      const at = done ? total : marks[step]; walked.style.strokeDasharray = `${total} ${total + 100}`; walked.style.strokeDashoffset = total - at;
      [...stones.children].forEach((b, i) => { b.classList.toggle("done", i < step || done); b.classList.toggle("now", i === step && !done); });
    }
    /* As in the app: foil when every step was right first time, enamel otherwise. Changed at the first slip, while the pin is still grey. */
    const picture = $("img", pin), foil = [picture.getAttribute("src"), picture.alt], enamel = [picture.dataset.enamel, "The pin for this path: an infinity sign in cream and purple enamel"];
    function metal() { const [src, alt] = slips ? enamel : foil; if (picture.getAttribute("src") !== src) { picture.src = src; picture.alt = alt; } turning?.set(slips ? "infinity" : "infinity-foil"); }
    function show(i) {
      const [, ask, options, right, hint] = steps[i]; say(q, ask); say(tell, `Step ${i + 1} of 5`);
      choices(tools, options, (n, b) => {
        if (n !== right) { slips++; metal(); b.disabled = true; return say(tell, hint); }
        if (i < step) { show(step); return; }
        step++; if (step === 5) { step = 4; done = true; paint(); return won(); } paint(); show(step);
      });
    }
    function won() {
      setTimeout(() => { pin.classList.add("won"); }, 700);
      say(q, slips ? "You walked it. The pin is yours." : "Every step right first time. The pin is yours, in foil.");
      say(tell, slips ? "Get every question right without help and it comes in foil." : "Turn it. In the app each finished unit has its own pin.");
      choices(tools, ["Walk it again"], () => { step = 0; slips = 0; done = false; pin.classList.remove("won"); metal(); paint(); show(0); });
    }
    setupPath.fit = place; place(); show(0);
    arrivals.practice = () => { if (turning || !window.KleraPin) return; try { turning = window.KleraPin.mount($("#pin-canvas"), slips ? "infinity" : "infinity-foil", { spin: !still.matches, onready: () => pin.classList.add("live") }); } catch (e) { console.info("pin", e); } };
    setupPath.here = (yes) => { if (turning) yes ? turning.start() : turning.stop(); };
  }

  function setupMarks() {
    const it = ink("marked"); setupMarks.fit = () => $$("#margin li").forEach((li) => { const row = it.data.rows[li.dataset.row]; li.style.top = (row.y + row.h / 2) * it.el.offsetWidth / it.w + "px"; }); setupMarks.fit();
  }
  $("#mark-it").onclick = (e) => {
    const list = $$("#margin li"), on = list[0].classList.contains("on"); e.target.textContent = on ? "Mark this answer" : "Rub the marks out"; ink("marked").write(); if (!on) ink("marked").rate = 9;
    list.forEach((li, i) => setTimeout(() => li.classList.toggle("on", !on), on || still.matches ? 0 : 350 + i * 420));
    setTimeout(() => say($("#mark-says"), on ? "" : "5 out of 5. Every line earned its mark."), on ? 0 : 2100);
  };

  /* neat shapes */
  function setupPad() {
    const pad = $("#pad"), svg = $("svg", pad), note = $("p", pad); let raw = null, el = null, dash = "", armed = false;
    const fit = () => { note.textContent = narrow && !armed ? "Tap here, then draw a circle" : "Draw a circle here"; pad.style.touchAction = narrow && !armed ? "pan-y" : "none"; }; fit(); setupPad.fit = fit;
    const local = (e) => { const r = pad.getBoundingClientRect(), k = r.width / pad.offsetWidth; return [(e.clientX - r.left) / k - 2, (e.clientY - r.top) / k - 2]; };
    const d = (q, close) => "M" + q.map((v) => v.map((n) => n.toFixed(1)).join(" ")).join("L") + (close ? "Z" : "");
    const away = (q, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], L = x * x + y * y || 1, t = clamp(((q[0] - a[0]) * x + (q[1] - a[1]) * y) / L), px = a[0] + x * t, py = a[1] + y * t; return [Math.hypot(q[0] - px, q[1] - py), [px, py]]; };
    const thin = (q, eps) => { let far = 0, at = 0; for (let i = 1; i < q.length - 1; i++) { const [v] = away(q[i], q[0], q[q.length - 1]); if (v > far) { far = v; at = i; } } return far > eps ? [...thin(q.slice(0, at + 1), eps).slice(0, -1), ...thin(q.slice(at), eps)] : [q[0], q[q.length - 1]]; };
    function neat(q) {
      let len = 0; for (let i = 1; i < q.length; i++) len += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
      const gap = Math.hypot(q[0][0] - q[q.length - 1][0], q[0][1] - q[q.length - 1][1]); if (len < 40) return null;
      if (gap / len > .9) { let [a, b] = [q[0], q[q.length - 1]]; if (Math.abs(a[1] - b[1]) < gap * .08) b = [b[0], a[1]]; if (Math.abs(a[0] - b[0]) < gap * .08) b = [a[0], b[1]]; return { name: "A straight line.", poly: [a, b], open: true }; }
      if (gap / len > .22) return null;
      const xs = q.map((v) => v[0]), ys = q.map((v) => v[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      let far = 0, st = 0; q.forEach((v, i) => { const r = Math.hypot(v[0] - cx, v[1] - cy); if (r > far) { far = r; st = i; } });
      const loop = [...q.slice(st), ...q.slice(0, st), q[st]], c = thin(loop, Math.hypot(x1 - x0, y1 - y0) * .075).slice(0, -1);
      if (c.length === 3) return { name: "A triangle.", poly: c };
      if (c.length === 4) {
        const flat = c.every((v, i) => { const n = c[(i + 1) % 4], a = Math.abs(v[0] - n[0]), b = Math.abs(v[1] - n[1]); return Math.min(a, b) < Math.max(a, b) * .28; });
        return flat ? { name: "A rectangle.", poly: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] } : { name: "Four neat sides.", poly: c };
      }
      let rx = (x1 - x0) / 2, ry = (y1 - y0) / 2; const even = Math.min(rx, ry) / Math.max(rx, ry) > .8; if (even) rx = ry = (rx + ry) / 2;
      return { name: even ? "A circle." : "An ellipse.", oval: [cx, cy, rx, ry] };
    }
    const land = (q, n) => { if (n.oval) { const [cx, cy, rx, ry] = n.oval, a = Math.atan2((q[1] - cy) / ry, (q[0] - cx) / rx); return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; } let best = [1e9]; const m = n.poly.length; for (let i = 0; i < (n.open ? 1 : m); i++) { const v = away(q, n.poly[i], n.poly[(i + 1) % m]); if (v[0] < best[0]) best = v; } return best[1]; };
    pad.addEventListener("click", () => { if (narrow && !armed) { armed = true; fit(); } });
    pad.addEventListener("pointerdown", (e) => { if (e.button || (narrow && !armed)) return; pad.setPointerCapture(e.pointerId); raw = [local(e)]; el = document.createElementNS("http://www.w3.org/2000/svg", "path"); el.style.strokeDasharray = dash; if (dash[0] === "0") el.style.strokeWidth = 6; svg.append(el); });
    pad.addEventListener("pointermove", (e) => { if (!raw) return; raw.push(local(e)); el.setAttribute("d", d(raw)); });
    pad.addEventListener("pointercancel", () => { el?.remove(); raw = null; });
    pad.addEventListener("pointerup", () => {
      if (!raw) return; const q = raw, line = el, n = neat(q); raw = null;
      if (!n) { if (q.length < 3) line.remove(); else note.textContent = "Not a shape yet. Close the loop and try again."; return; }
      const to = q.map((v) => land(v, n)), t0 = performance.now(), end = () => { line.setAttribute("d", n.oval ? `M${n.oval[0] - n.oval[2]} ${n.oval[1]}a${n.oval[2]} ${n.oval[3]} 0 1 0 ${n.oval[2] * 2} 0a${n.oval[2]} ${n.oval[3]} 0 1 0 ${-n.oval[2] * 2} 0Z` : d(n.poly, !n.open)); };
      const go = (now) => { const t = inOut(clamp((now - t0) / 280)); if (t >= 1) return end(); line.setAttribute("d", d(q.map((v, i) => [mix(v[0], to[i][0], t), mix(v[1], to[i][1], t)]))); requestAnimationFrame(go); };
      still.matches ? end() : requestAnimationFrame(go);
      note.textContent = n.name + (n.oval ? " Now try a triangle." : "");
    });
    $("#pens").addEventListener("click", (e) => { const b = e.target.closest("[data-dash]"); if (!b) return; dash = b.dataset.dash; $$("[data-dash]", $("#pens")).forEach((o) => o.setAttribute("aria-pressed", o === b)); });
    $("#pad-clear").onclick = () => { svg.innerHTML = ""; fit(); };
  }

  /* ------------------------------------------------------------------ opening: beside the nib, then back */
  function opening() {
    if (still.matches || scrollY > 4 || back) return;
    const hero = inks.filter((i) => i.pick), all = Math.max(...hero.map((i) => i.ms)), rate = 2.7, t0 = performance.now() + 120; let px = null, py = null, prev = t0;
    hero.forEach((i) => { i.rate = rate; i.goal = i.ms; });
    intro = (now, home) => {
      const t = Math.max(0, now - t0) * rate, on = hero.filter((i) => i.strokes[0].t0 <= t).pop() || hero[0], [x, y] = on.pen(t), dt = Math.min(60, now - prev); prev = now;
      hero.forEach((i) => { i.t = Math.min(t, i.ms); });
      if (px === null) { px = x; py = y; } const g = 1 - Math.exp(-dt / 210); px += (x - px) * g; py += (y - py) * g;
      const e = inOut(clamp((t / all - .12) / .84)), w0 = home.w * (narrow ? .42 : .2);
      if (t >= all) { intro = null; arrive(stops[0]); return home; }
      return { x: mix(px, home.x, e), y: mix(py, home.y, e), w: w0 * (home.w / w0) ** e, r: -.03 * (1 - e) };
    };
  }

  /* ------------------------------------------------------------------ start */
  const endEl = $("#end"), threadOf = (el) => el.dataset.thread.split(",").map(Number);
  const endPlace = { el: endEl, id: "end", name: endEl.dataset.name, thread: threadOf(endEl), s: 1 };
  places = $$(".place").map((el) => ({ el, id: el.id, name: el.dataset.name, thread: threadOf(el), s: 1, x: 0, y: 0 }));
  /* A link to a place, or a page that is loaded again: straight there, before anything shows. */
  const kept = () => { try { const v = sessionStorage.getItem("klera-place"); return performance.getEntriesByType("navigation")[0]?.type === "navigate" ? "" : v; } catch { return ""; } };
  const back = location.hash.slice(1) || kept() || "";
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  addEventListener("pagehide", () => { try { sessionStorage.setItem("klera-place", at ? stops[at].id : ""); } catch {} });

  async function start() {
    const words = await load("first"); makeWord(words["why?"]);
    const from = async (el) => {
      const [file, key] = el.dataset.ink.split(":"), all = await load(file), data = key ? all[key] : all, place = places.find((q) => q.el === el.closest(".place"));
      const it = new Ink(data, { el, place, pick: el.dataset.pick?.split("-").map(Number) });
      it.first = +(el.dataset.rows ?? it.data.rows.length); if (!it.pick) fit(el, data); return it;
    };
    const els = $$(".ink[data-ink]"), hero = els.filter((e) => e.dataset.pick);
    inks = await Promise.all(hero.map(from));
    await Promise.race([Promise.all(["500 40px Fraunces", "400 18px Instrument"].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 1200))]);
    root.classList.add("js"); layout(); if (back) goto(back, { instant: true });
    p = target = scrollY; thread = mark(stops[route(p).i]); opening(); cancelAnimationFrame(frame); tick(performance.now()); root.classList.add("set");
    inks = inks.concat(await Promise.all(els.filter((e) => !e.dataset.pick).map(from)));
    for (const el of $$("[data-work]")) new Work(el);
    await setupHelp(); setupTrap(); setupTurns(); setupAsk(); setupPad(); setupPath(); setupMarks(); layout(); setupCover();
    const [formulas, ...solved] = await Promise.all(["wall", "eigen", "limit", "ode", "gauss", "proof"].map(load));
    const order = formulas.map((_, i) => i).sort((a, b) => (a * 7) % 34 - (b * 7) % 34);
    wall = [...solved.slice(0, 3).map((d) => new Ink(d)), ...order.map((i) => new Ink(formulas[i], { tint: i % 3 ? "s" : "k" }))];
    notes = order.map((_, n) => new Ink(formulas[order[(n * 5 + 11) % 34]], { tint: n % 2 ? "k" : "s" }));
    scatter(); tick.once = false; mini.stale = true;
    if (back && stops[at].id === back) goto(back, { instant: true });
    wake();
    if (window.KleraEngine) { const clips = await load("klera-clips"); for (const el of $$("[data-klera]")) { const c = new window.KleraEngine.Clip(el, clips); bulbs[el.id || "hero"] = c; c.play(el.dataset.klera, "idle"); } }
  }
  let sized = 0;
  addEventListener("resize", () => {
    clearTimeout(sized); sized = setTimeout(() => {
      if (stage.clientWidth === vw && narrow && Math.abs(innerHeight - vh) < 130) return;   // a phone's address bar coming and going
      const id = stops[at]?.id, was = narrow, rel = at; layout(); setupCover.fit?.(); setupPad.fit?.(); setupPath.fit?.(); setupHelp.fit?.(); setupMarks.fit?.();
      go(was === narrow ? rel : stops.findIndex((s) => s.id === id), { instant: true });
    }, 120);
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
  still.addEventListener("change", wake);
  start().catch((e) => { console.error(e); root.plain?.(); });
  window.board = { get stops() { return stops; }, go, goto, get inks() { return inks; }, get filler() { return filler; }, get cam() { return cam; } };
})();

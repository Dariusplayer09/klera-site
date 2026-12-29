/* Klera's handwriting, drawn from the strokes her own engine wrote (Handwriting5, exported by SiteInkExportTests in the
   app repo). Nothing here shapes a letter: it only draws the exported points, at the exported pace.

   File: {w, h, ms, rows:[{who:"s"|"k", text, y, w, h, from, to}], strokes:[[row, t0, dur, x,y,w, x,y,w, …]]}
   x, y, w are ×10; times in ms at the hand's own pace. who "k" = Klera, "s" = the student's line.

     const item = await KleraInk.load("kit/ink/gauss.json");
     const pen = new KleraInk.Player(canvas, item, { ink: {k:"#CC9400", s:"#171307"}, pad: 12 });
     pen.play({ rate: 2.2 });  pen.seek(ms);  pen.progress(0…1);  pen.finish();  pen.onpen = (x, y, down) => {};
     KleraInk.draw(ctx, item, { t, x, y, scale, ink, row });     // one frame anywhere, e.g. in a scene of your own  */
window.KleraInk = (() => {
  "use strict";
  const files = new Map();
  const load = (url) => {
    if (!files.has(url)) files.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.json(); }));
    return files.get(url);
  };
  const DEFAULT = { k: "#CC9400", s: "#171307" };
  const ease = (p) => (p <= 0 ? 0 : p >= 1 ? 1 : p * p * (3 - 2 * p));   // the pen starts and lands softly

  /* One stroke up to `part` (0…1) of its points. Returns the pen's place in item units. */
  function stroke(ctx, s, part) {
    const n = (s.length - 3) / 3, last = Math.max(1, Math.round((n - 1) * part));
    ctx.lineCap = ctx.lineJoin = "round";
    let x = s[3] / 10, y = s[4] / 10;
    if (n === 1) { ctx.beginPath(); ctx.arc(x, y, s[5] / 20, 0, 7); ctx.fill(); return [x, y]; }
    let i = 1;
    while (i <= last) {   // runs of nearly the same width in one path: fewer joins, faster
      const w = s[5 + i * 3];
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineWidth = w / 10;
      do { x = s[3 + i * 3] / 10; y = s[4 + i * 3] / 10; ctx.lineTo(x, y); i++; } while (i <= last && Math.abs(s[5 + i * 3] - w) < 2);
      ctx.stroke();
    }
    return [x, y];
  }

  function draw(ctx, item, { t = Infinity, x = 0, y = 0, scale = 1, ink = DEFAULT, row = null } = {}) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    let pen = null;
    for (const s of item.strokes) {
      if (row !== null && s[0] !== row) continue;
      const p = (t - s[1]) / s[2];
      if (p <= 0) continue;
      ctx.strokeStyle = ctx.fillStyle = ink[item.rows[s[0]].who] || DEFAULT.k;
      const at = stroke(ctx, s, ease(p));
      pen = { x: x + at[0] * scale, y: y + at[1] * scale, down: p < 1 };
    }
    ctx.restore();
    return pen;
  }

  const still = matchMedia("(prefers-reduced-motion: reduce)");

  /* A canvas that holds one item: fits its width, keeps finished strokes, and redraws only the one being written. */
  class Player {
    constructor(canvas, item, { ink = DEFAULT, pad = 8, maxScale = 3 } = {}) {
      Object.assign(this, { canvas, item, ink, pad, maxScale, t: 0, rate: 1, onpen: null, ondone: null });
      this.done = document.createElement("canvas");
      this.watch = new ResizeObserver(() => this.fit());
      this.watch.observe(canvas);
      this.fit();
    }
    fit() {
      const w = this.canvas.clientWidth, dpr = Math.min(devicePixelRatio || 1, 2);
      if (!w) return;
      this.scale = Math.min((w - this.pad * 2) / this.item.w, this.maxScale);
      const h = Math.ceil(this.item.h * this.scale + this.pad * 2);
      this.canvas.style.height = h + "px";
      for (const c of [this.canvas, this.done]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      this.dpr = dpr; this.baked = 0; this.paint();
    }
    ready(ctx) { ctx.setTransform(this.dpr * this.scale, 0, 0, this.dpr * this.scale, this.pad * this.dpr, this.pad * this.dpr); }
    paint() {
      const list = this.item.strokes, keep = this.done.getContext("2d"), ctx = this.canvas.getContext("2d");
      const over = (i) => list[i][1] + list[i][2] <= this.t;
      if (this.baked && !over(this.baked - 1)) this.baked = 0;                       // sought back
      if (!this.baked) { keep.setTransform(1, 0, 0, 1, 0, 0); keep.clearRect(0, 0, this.done.width, this.done.height); }
      this.ready(keep);
      const color = (i) => this.ink[this.item.rows[list[i][0]].who];
      while (this.baked < list.length && over(this.baked)) {
        keep.strokeStyle = keep.fillStyle = color(this.baked); stroke(keep, list[this.baked], 1); this.baked++;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, this.canvas.width, this.canvas.height); ctx.drawImage(this.done, 0, 0);
      const i = this.baked;
      if (i < list.length && this.t > list[i][1]) {
        this.ready(ctx); ctx.strokeStyle = ctx.fillStyle = color(i);
        const at = stroke(ctx, list[i], ease((this.t - list[i][1]) / list[i][2]));
        this.onpen?.(this.pad + at[0] * this.scale, this.pad + at[1] * this.scale, true);
      } else this.onpen?.(null, null, false);
    }
    seek(ms) { this.t = Math.max(0, Math.min(ms, this.item.ms)); this.paint(); }
    progress(p) { this.seek(p * this.item.ms); }
    finish() { this.pause(); this.seek(this.item.ms); this.ondone?.(); }
    pause() { cancelAnimationFrame(this.frame); this.frame = 0; }
    play({ rate = 1, from = null, to = this.item.ms } = {}) {
      this.pause();
      if (still.matches) return this.seek(to);
      if (from !== null) this.t = from;
      let before = performance.now();
      const step = (now) => {
        this.seek(Math.min(to, this.t + Math.min(now - before, 64) * rate)); before = now;
        if (this.t < to) this.frame = requestAnimationFrame(step); else { this.frame = 0; this.ondone?.(); }
      };
      this.frame = requestAnimationFrame(step);
    }
  }
  return { load, draw, Player, reduced: () => still.matches };
})();

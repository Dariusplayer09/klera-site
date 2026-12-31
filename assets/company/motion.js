/* One motor for everything that is drawn on this site (waves.js, stage.js, shapes.js, learner.js, home.js).
     KleraMotion.add(canvas, { size(w, h, dots), draw(now, dt), rest })
   Only what is on the screen is drawn, all of it in one go before each picture. If a device can't keep up, everything is
   drawn with fewer dots, and at last at half the speed: smooth matters more than sharp. With reduced motion each
   drawing is one still picture, drawn at the time `rest`. */
window.KleraMotion = (() => {
  "use strict";
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), items = [], DOTS = [1, .72, .5];
  let going = 0, before = 0, level = 0, count = 0, gap = 16, cost = 2, best = 34, odd = false;
  const dots = () => Math.max(1, Math.min(devicePixelRatio || 1, 2) * DOTS[level]);
  const fit = (it) => { const w = it.canvas.clientWidth, h = it.canvas.clientHeight; if (!w || !h) return; it.size(w, h, dots()); it.ready = true; calm.matches ? it.draw(it.rest, 9) : it.draw(it.now, 0); };
  function frame(ms) {
    const passed = ms - before, began = performance.now(); before = ms; odd = !odd; going = requestAnimationFrame(frame);
    for (const it of items) {
      if (!it.seen || !it.ready) continue;
      it.wait += passed;
      if (it.slow?.() && it.wait < 30 || level === 2 && odd) continue;
      const dt = Math.min(it.wait / 1000, .05); it.wait = 0; it.now += dt; it.draw(it.now, dt);
    }
    if (passed > 200) return;
    gap += (passed - gap) * .06; cost += (performance.now() - began - cost) * .06; count++;
    if (count > 40) best = Math.min(best, Math.max(gap, 8));
    if (count > 70 && level < 2 && (gap > best * 1.4 && gap > 19 || cost > 9)) { level++; count = 0; gap = best; cost = 2; items.forEach((it) => it.seen && fit(it)); }
  }
  function decide() {
    const go = !document.hidden && !calm.matches && items.some((it) => it.seen);
    if (go && !going) { before = performance.now(); going = requestAnimationFrame(frame); } else if (!go && going) { cancelAnimationFrame(going); going = 0; }
  }
  const eye = new IntersectionObserver((all) => { for (const e of all) { const it = items.find((i) => i.canvas === e.target); if (e.isIntersecting && !it.seen) { it.wait = 0; fit(it); } it.seen = e.isIntersecting; } decide(); }, { rootMargin: "60px" });
  document.addEventListener("visibilitychange", decide); calm.addEventListener("change", () => { items.forEach(fit); decide(); });
  return {
    calm,
    add(canvas, it) { Object.assign(it, { canvas, now: it.start || 0, rest: it.rest ?? 9, wait: 0 }); items.push(it); new ResizeObserver(() => fit(it)).observe(canvas); eye.observe(canvas); return { again: () => calm.matches && it.ready && it.draw(it.rest, 9) }; },
  };
})();

/* The three problems, on the dark part of the home page. Everything here answers the visitor: take the AI away, change the
   explanation, move the light. Each drawing rests while it is off the screen, and is one still picture with reduced motion. */
(() => {
  "use strict";
  const $ = (q) => document.querySelector(q), calm = matchMedia("(prefers-reduced-motion: reduce)");
  const mix = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
  const rnd = (n) => { const s = Math.sin(n * 127.1 + 31.7) * 43758.5453; return s - Math.floor(s); };

  /* A canvas as large as the page makes it, drawn while it can be seen. */
  function stage(canvas, paint) {
    const ctx = canvas.getContext("2d"); let w = 0, h = 0, going = 0, seen = false, before = 0, now = 0;
    const fit = () => {
      const k = Math.min(devicePixelRatio || 1, 2); w = canvas.clientWidth; h = canvas.clientHeight; if (!w) return;
      canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); ctx.setTransform(k, 0, 0, k, 0, 0); draw(0);
    };
    const draw = (dt) => { ctx.clearRect(0, 0, w, h); paint(ctx, w, h, now, dt); };
    const frame = (ms) => { const dt = Math.min((ms - before) / 1000, .05); before = ms; now += dt; draw(dt); going = requestAnimationFrame(frame); };
    const decide = () => {
      const go = seen && !document.hidden && !calm.matches;
      if (go && !going) { before = performance.now(); going = requestAnimationFrame(frame); } else if (!go && going) { cancelAnimationFrame(going); going = 0; }
      if (calm.matches && w) draw(9);
    };
    new ResizeObserver(fit).observe(canvas);
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; decide(); }).observe(canvas);
    document.addEventListener("visibilitychange", decide); calm.addEventListener("change", decide);
    return { again: () => calm.matches && draw(9) };
  }
  window.KleraStage = { stage, mix, cl, ease, rnd, calm };

  /* 1. With AI, practice went 48% better. Without it, the exam went 17% worse. Heights are to scale. */
  const fall = $("[data-fall]");
  if (fall) {
    const box = fall.closest(".fall"), button = box.querySelector("button"), N = 26;
    let up = 0, down = 0, gone = false, touched = false;
    const take = (yes) => { gone = yes; box.classList.toggle("gone", yes); button.textContent = yes ? "Give it back" : "Take the AI away"; art.again(); };
    const art = stage(fall, (ctx, w, h, t, dt) => {
      up = cl(up + dt / 1.5); down = cl(down + (gone ? dt / 1.1 : -dt / .7));
      const zero = h * .66, unit = h * .0098, rise = ease(up), drop = ease(down), from = w < 600 ? -.07 : .04;
      ctx.setLineDash([2, 8]); ctx.lineCap = "round"; ctx.lineWidth = 2; ctx.strokeStyle = "#FBF6E680"; ctx.beginPath(); ctx.moveTo(0, zero); ctx.lineTo(w, zero); ctx.stroke(); ctx.setLineDash([]);
      const color = ctx.createLinearGradient(0, 0, w, 0);
      color.addColorStop(0, "#7FA8F0"); color.addColorStop(.24, "#F2C23F"); color.addColorStop(.5, "#F2C23F");
      color.addColorStop(.66, drop > .02 ? "#F08A4B" : "#F2C23F"); color.addColorStop(1, drop > .02 ? "#E2622A" : "#F2C23F");
      for (let i = 0; i < N; i++) {
        const z = i / (N - 1) - .5, own = rnd(i) - .5;
        ctx.beginPath();
        for (let j = 0; j <= 120; j++) {
          const x = j / 120, climb = ease((x - from) / (from < 0 ? .2 : .24)) * rise * 48, plunge = ease((x - .5 - own * .05) / .15) * drop * 65;
          const y = zero - (climb - plunge) * unit + z * mix(8, h * .085, ease(x * 3)) + Math.sin(x * 9 + i * .5 + t * 1.1) * 13 * (.25 + Math.abs(z)) + Math.sin(x * 23 - t * 1.7 + i) * 1.6;
          j ? ctx.lineTo(x * w, y) : ctx.moveTo(x * w, y);
        }
        ctx.strokeStyle = color; ctx.globalAlpha = .1; ctx.lineWidth = 9; ctx.stroke();
        ctx.globalAlpha = .42 + .58 * rnd(i + 40); ctx.lineWidth = 1 + 1.7 * rnd(i + 9); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      if (up > .8) box.classList.add("risen");
    });
    button.addEventListener("click", () => { touched = true; take(!gone); });
    if (calm.matches) take(true);
    else new IntersectionObserver(([e], eye) => {
      if (!e.isIntersecting) return;
      eye.disconnect(); setTimeout(() => touched || take(true), 3600);
    }, { threshold: .6 }).observe(fall);
  }

  /* 2. A class of 28, each thinking in a rhythm of their own. The one explanation lights those it fits. */
  const room = $("[data-room]");
  if (room) {
    const slider = $("#explain"); let shown = Number(slider.value);
    const art = stage(room, (ctx, w, h, t, dt) => {
      shown = mix(shown, Number(slider.value), cl(dt * 6));
      const columns = w > 420 ? 7 : 5, rows = Math.floor(28 / columns), top = h * .27, gx = w / columns, gy = (h - top) / rows;
      const wave = (x, y, width, high, f, p, lw, c, a) => {
        const n = width > 200 ? 260 : 44; ctx.beginPath(); for (let j = 0; j <= n; j++) { const u = j / n; ctx.lineTo(x + u * width, y + Math.sin(u * Math.PI * 2 * f + p) * high * Math.sin(u * Math.PI)); }
        ctx.lineCap = ctx.lineJoin = "round"; ctx.strokeStyle = c; ctx.globalAlpha = a * .16; ctx.lineWidth = lw * 4; ctx.stroke(); ctx.globalAlpha = a; ctx.lineWidth = lw; ctx.stroke();
      };
      wave(0, h * .115, w, h * .08, mix(3, 13, shown), t * 1.6, 4, "#F2C23F", 1);
      for (let i = 0; i < columns * rows; i++) {
        const own = (i * .618034 + .13) % 1, fits = ease(1 - Math.abs(own - shown) / .13);
        wave((i % columns + .16) * gx, top + (Math.floor(i / columns) + .5) * gy, gx * .68, gy * .27, mix(.6, 3.4, own), t * (1.2 + fits) + i, 2.6, fits > .5 ? "#F2C23F" : "#7FA8F0", mix(.36, 1, fits));
      }
      ctx.globalAlpha = 1;
    });
    slider.addEventListener("input", art.again);
  }

  /* 3. All of it looks solid until the light falls on it. */
  const wall = $("[data-wall]");
  if (wall) {
    let at = [.3, .3], to = [.3, .3], mine = 0, seen = false, going = 0;
    const put = () => { wall.style.setProperty("--x", at[0] * 100 + "%"); wall.style.setProperty("--y", at[1] * 100 + "%"); };
    const move = (ms) => {
      if (ms > mine) to = [.5 + .38 * Math.sin(ms / 2100), .5 + .36 * Math.sin(ms / 1370 + 1)];
      at = at.map((v, i) => mix(v, to[i], ms > mine ? .06 : .3)); put(); going = seen && !document.hidden ? requestAnimationFrame(move) : 0;
    };
    const go = () => { if (!going && seen && !calm.matches) going = requestAnimationFrame(move); };
    wall.addEventListener("pointermove", (e) => {
      const r = wall.getBoundingClientRect(); to = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; mine = performance.now() + 2600;
      if (calm.matches) { at = to; put(); }
    });
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; go(); }).observe(wall);
    document.addEventListener("visibilitychange", go);
  }

  /* The tape of schools can be stopped. */
  const stop = $("[data-stop]");
  stop?.addEventListener("click", () => { const off = stop.closest(".tape").classList.toggle("stopped"); stop.textContent = off ? "Move the names" : "Stop the names"; });
})();

/* The two problems, on the dark part of the home page. Everything here answers the visitor: take the AI away, change how it
   is explained. The drawings rest while they are off the screen; with reduced motion nothing plays by itself. */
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

  /* 2. One explanation goes out to a whole class, and most of it never arrives. With Klera each gets one that fits. */
  const minds = $("[data-minds]");
  if (minds) {
    const fig = minds.querySelector("figure"), bulbs = [...fig.querySelectorAll(".class i")], buttons = minds.querySelectorAll("button"), LIT = [3, 9, 12, 16, 19], COLUMNS = 7;
    const GOLD = [242, 194, 63], GREY = [150, 160, 188], OWN = [[127, 168, 240], GOLD, [240, 138, 75]];
    let fixed = false, touched = false, f = 0, size = "", from = [], to = [], tall = false;
    const measure = () => {
      const o = fig.getBoundingClientRect(), at = (el) => { const r = el.getBoundingClientRect(); return { l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top, w: r.width, x: r.left - o.left + r.width / 2, y: r.top - o.top + r.height / 2 }; };
      const says = [...fig.querySelectorAll(".says p")].map(at); to = bulbs.map(at); tall = to[0].t > says[0].b - 4;
      from = says.map((q, i) => (tall ? [i ? [.2, .5, .8][i - 1] * o.width : o.width * .3, Math.max(...says.map((s) => s.b)) + 14] : [Math.max(...says.map((s) => s.r)) + 18, q.y + (i ? 8 : 6)]));
    };
    const art = stage(minds.querySelector("canvas"), (ctx, w, h, t, dt) => {
      ctx.save(); ctx.translate(20, 0);   // the canvas is 20 px wider on each side, so that no line is cut off
      if (size !== w + "x" + h) { size = w + "x" + h; measure(); }
      f = cl(f + (fixed ? dt / 1.6 : -dt / .8)); ctx.lineCap = "round";
      bulbs.forEach((bulb, i) => {
        const lit = LIT.includes(i), column = i % COLUMNS, kind = tall ? Math.floor(column / 2.34) : Math.floor(i / COLUMNS), k = ease(f * 1.7 - rnd(i + 3) * .7), a = from[0], b = from[kind + 1], end = to[i];
        /* Like a wire: along its own lane, beside the others, then up into the bulb. */
        const x0 = mix(a[0], b[0], k), y0 = mix(a[1], b[1], k), x1 = end.x - end.w * .03, y1 = end.b, lane = tall ? end.l - 4 : end.b + 20, reach = lit ? 1 : mix(.42 + .3 * rnd(i + 20), 1, k);
        const c = (lit ? GOLD : GREY).map((v, n) => Math.round(mix(v, OWN[kind][n], k))).join(), g = ctx.createLinearGradient(x0, y0, x1, y1), on = lit || k > .93;
        g.addColorStop(0, `rgba(${c},.95)`); g.addColorStop(reach * .5, `rgba(${c},.75)`); g.addColorStop(reach, `rgba(${c},${lit ? .95 : k * .95})`);
        for (let n = 0; n < 3; n++) {
          const beside = ((tall ? Math.floor(i / COLUMNS) * 2.4 : column) - 3 + (n - 1) * .8) * 1.5;
          ctx.beginPath();
          for (let j = 0; j <= 48; j++) {
            const u = j / 48, into = ease(u * 2.1), up = ease((u - (tall ? .84 : .9)) / (tall ? .16 : .1)), sway = Math.sin(u * 9 + t * 1.3 + i * 1.7 + n * 2.1) * 3.4 * Math.sin(u * Math.PI);
            const x = tall ? mix(mix(x0, lane + beside, into), x1, up) + sway : mix(x0, x1, u), y = tall ? mix(y0, y1 + 8, u) - up * 8 : mix(mix(y0, lane + beside, into), y1, up) + sway;
            j ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          }
          ctx.strokeStyle = g; ctx.lineWidth = n === 1 ? 2 : 1.1; ctx.stroke();
        }
        if (bulb.classList.contains("on") !== on) bulb.classList.toggle("on", on);
      });
      ctx.restore();
    });
    const turn = (yes) => { fixed = yes; minds.classList.toggle("fixed", yes); buttons.forEach((b, i) => b.setAttribute("aria-pressed", !!i === yes)); art.again(); };
    buttons.forEach((b, i) => b.addEventListener("click", () => { touched = true; turn(!!i); }));
    document.fonts?.ready.then(() => { size = ""; art.again(); });
    if (!calm.matches) new IntersectionObserver(([e], eye) => { if (e.isIntersecting) { eye.disconnect(); setTimeout(() => touched || turn(true), 4200); } }, { threshold: .7 }).observe(fig);
  }
})();

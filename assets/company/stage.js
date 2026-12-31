/* The two problems, on the dark part of the home page. Everything here answers the visitor: take the AI away, change how it
   is explained. The drawings rest while they are off the screen; with reduced motion nothing plays by itself. */
(() => {
  "use strict";
  const $ = (q) => document.querySelector(q), { calm } = KleraMotion;
  const mix = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
  const rnd = (n) => { const s = Math.sin(n * 127.1 + 31.7) * 43758.5453; return s - Math.floor(s); };

  /* A canvas as large as the page makes it, drawn while it can be seen (motion.js). */
  function stage(canvas, paint) {
    const ctx = canvas.getContext("2d"); let w, h, k;
    return KleraMotion.add(canvas, {
      size(cw, ch, dots) { w = cw; h = ch; k = dots; canvas.width = Math.round(w * k); canvas.height = Math.round(h * k); },
      draw(now, dt) { ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, w, h); paint(ctx, w, h, now, dt); },
    });
  }
  /* How far a drawing has been scrolled through the middle of the screen: 0 when all of it is in view, 1 a little further on. */
  const passed = (el) => { const b = el.getBoundingClientRect(); return cl((.68 - (b.top + b.height / 2) / innerHeight) / .2); };
  window.KleraStage = { stage, passed, mix, cl, ease, rnd, calm };

  /* 1. With AI, practice went 48% better. Without it, the exam went 17% worse. Heights are to scale. */
  const fall = $("[data-fall]");
  if (fall) {
    const box = fall.closest(".fall"), button = box.querySelector("button"), N = 26;
    let up = 0, down = 0, gone = false, touched = false;
    const take = (yes) => { gone = yes; box.classList.toggle("gone", yes); button.textContent = yes ? "Give it back" : "Take the AI away"; art.again(); };
    const art = stage(fall, (ctx, w, h, t, dt) => {
      up = cl(up + dt / 1.1);
      if (touched || calm.matches) down = cl(down + (gone ? dt / 1.1 : -dt / .7));
      else {   // scrolling starts the fall; once the 17% shows, the lines finish it, so they never rest across the words
        const to = passed(fall), now = to > (gone ? .35 : .48); if (now !== gone) take(now);
        down += ((gone ? 1 : to) - down) * Math.min(1, dt * 6);
      }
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
  }
})();

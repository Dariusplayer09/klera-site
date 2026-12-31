/* The dark part of the home page: what a chatbot does to an exam, and how Klera keeps a topic until exam day. Everything here
   answers the visitor: take the AI away, scroll on. The drawings rest while they are off the screen; with reduced motion nothing plays by itself. */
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

  /* 2. What you remember. One stream of light: studied once, it sinks and falls apart into dust. With Klera it is lifted back
     up each time it starts to slip, through a small globe, and is held for longer after each. The idea, not data. */
  const hold = $("[data-hold]");
  if (hold) {
    const box = hold.closest(".hold"), BACK = [0, .13, .28, .5, .76], LOW = [.5, .57, .64, .7, .86], EXAM = .925, RISE = .036, PI = Math.PI;
    let p = 0, last = 0; const hit = BACK.map(() => 9);
    /* How much is still there, from 1 to 0. */
    const kept = (x) => {
      let n = 0; while (n < 4 && x >= BACK[n + 1]) n++;
      const next = n < 4 ? BACK[n + 1] : 1.06, u = cl((x - BACK[n]) / (next - BACK[n])), level = 1 - (1 - LOW[n]) * (1 - Math.exp(-1.7 * u)) / (1 - Math.exp(-1.7));
      return n < 4 ? mix(level, 1, ease((x - next + RISE) / RISE)) : level;
    };
    const once = (x) => .02 + .98 * Math.exp(-3.5 * Math.max(0, x));
    /* A globe of the same lines, turning. */
    const globe = (ctx, x, y, r, t, hue, glow) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4); g.addColorStop(0, `rgba(${hue},${.34 + .4 * glow})`); g.addColorStop(1, `rgba(${hue},0)`);
      ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, 7); ctx.fill();
      ctx.fillStyle = "#1A1409"; ctx.globalAlpha = .82; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
      ctx.strokeStyle = `rgb(${hue})`; const many = r > 30 ? 9 : 5;
      for (let k = 0; k < many; k++) {
        const a = k / many * PI + t * .5, wide = Math.cos(a);
        ctx.globalAlpha = .4 + .6 * Math.abs(Math.sin(a)); ctx.lineWidth = r > 30 ? 1.5 : 1.2; ctx.beginPath(); ctx.ellipse(x, y, Math.abs(wide) * r, r, .38, 0, PI * 2); ctx.stroke();
      }
      for (const v of r > 30 ? [-.6, 0, .6] : [0]) { ctx.globalAlpha = .5; ctx.beginPath(); ctx.ellipse(x - v * r * .37, y + v * r * .93, r * Math.sqrt(1 - v * v), r * Math.sqrt(1 - v * v) * .24, .38, 0, PI * 2); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
    };
    stage(hold, (ctx, w, h, t, dt) => {
      const b = hold.getBoundingClientRect(), small = w < 700, to = calm.matches || dt > 1 ? 1 : cl((innerHeight * .86 - b.top - b.height * .2) / (innerHeight * .62));
      p = dt > 1 ? 1 : p + (Math.max(to, p > .97 ? 1 : 0) - p) * Math.min(1, dt * 3.2);
      box.classList.toggle("a", p > .26); box.classList.toggle("b", p > .34); box.classList.toggle("c", p > .9);
      const top = h * .24, deep = h * .62, X = (x) => (mix(small ? -.02 : -.008, 1, x)) * w, edge = p * 1.08, count = small ? 18 : 26, Y = (v) => top + (1 - v) * deep;
      ctx.lineCap = ctx.lineJoin = "round";

      /* exam day: a curtain of light */
      const day = X(EXAM), lit = ease((p - .8) / .16);
      for (let k = -7; k <= 7; k++) {
        const g = ctx.createLinearGradient(0, h * .1, 0, h); g.addColorStop(0, "#FBF6E600"); g.addColorStop(.22, k ? "#F2C23F" : "#FBF6E6"); g.addColorStop(1, "#F2C23F00");
        ctx.strokeStyle = g; ctx.globalAlpha = (k ? .34 * (1 - Math.abs(k) / 8) : .9) * mix(.18, 1, lit) * (.75 + .25 * Math.sin(t * 1.3 + k * 1.7)); ctx.lineWidth = k ? 1 : 2;
        ctx.beginPath(); ctx.moveTo(day + k * (small ? 3 : 6), h * .1); ctx.lineTo(day + k * (small ? 4 : 9), h); ctx.stroke();
      }

      /* studied once: it sinks, spreads and falls apart */
      const cold = ctx.createLinearGradient(0, 0, w, 0); cold.addColorStop(0, "#A9CBFF"); cold.addColorStop(.3, "#7FA8F0"); cold.addColorStop(.62, "#5E7DBA66"); cold.addColorStop(.9, "#5E7DBA00");
      const thin = small ? 9 : 14;
      for (let i = 0; i < thin; i++) {
        const z = i / (thin - 1) - .5, stop = Math.min(edge - .05 * rnd(i + 80), .42 + .5 * rnd(i + 70)); ctx.beginPath();
        for (let j = 0; j <= 90; j++) {
          const x = j / 90; if (x > stop) break;
          const y = Y(once(x)) + z * h * (.02 + .2 * ease(x * 1.5)) + Math.sin(x * 8 + i * .8 + t * .7) * h * .018 * x * 2 + Math.sin(x * 21 - t + i) * 1.5;
          j ? ctx.lineTo(X(x), y) : ctx.moveTo(X(x), y);
        }
        ctx.strokeStyle = cold; ctx.globalAlpha = .3 + .5 * rnd(i + 20); ctx.lineWidth = 1 + 1.1 * rnd(i + 5); ctx.stroke();
      }
      ctx.fillStyle = "#8FB0F0";
      for (let i = 0, all = small ? 60 : 130; i < all; i++) {
        const life = (rnd(i) + t * (.02 + .03 * rnd(i + 300))) % 1, x = .24 + .66 * rnd(i + 100) + life * .03; if (x > edge) continue;
        const y = Y(once(x)) + (rnd(i + 200) - .5) * h * .24 + life * h * .07;
        ctx.globalAlpha = Math.sin(life * PI) * (1 - ease((x - .3) / .62)) * .85; const s = .8 + 1.5 * rnd(i + 400); ctx.beginPath(); ctx.arc(X(x), y, s, 0, 7); ctx.fill();
      }

      /* with Klera: lifted back up every time */
      const warm = ctx.createLinearGradient(0, 0, w, 0); warm.addColorStop(0, "#A9CBFF"); warm.addColorStop(.1, "#F2C23F"); warm.addColorStop(.45, "#FFD65C"); warm.addColorStop(.72, "#F29A4B"); warm.addColorStop(EXAM, "#FFE28A"); warm.addColorStop(1, "#F2C23F");
      const steps = small ? 200 : 380;
      for (let i = 0; i < count; i++) {
        const z = i / (count - 1) - .5, own = (rnd(i) - .5) * .012, stop = edge - .05 * rnd(i + 60) * (p < .985 ? 1 : 0); ctx.beginPath();   // no two lines end at the same place while they grow
        for (let j = 0; j <= steps; j++) {
          const x = j / steps; if (x > stop) break;
          const v = kept(x + own), loose = 1 - v, y = Y(v) + z * h * (.022 + .34 * loose) + Math.sin(x * 11 + i * .55 + t * 1.1) * h * .05 * loose * (.3 + Math.abs(z)) + Math.sin(x * 26 - t * 1.8 + i) * 1.3;
          j ? ctx.lineTo(X(x), y) : ctx.moveTo(X(x), y);
        }
        ctx.strokeStyle = warm; ctx.globalAlpha = .1; ctx.lineWidth = 8; ctx.stroke();
        ctx.globalAlpha = .4 + .6 * rnd(i + 40); ctx.lineWidth = .9 + 1.5 * rnd(i + 9); ctx.stroke();
      }
      if (edge < 1) {   // the light at its tip
        const x = X(edge - .025), y = Y(kept(edge - .025)), g = ctx.createRadialGradient(x, y, 0, x, y, h * .13); g.addColorStop(0, "rgba(255,236,170,.75)"); g.addColorStop(.25, "rgba(242,194,63,.3)"); g.addColorStop(1, "rgba(242,194,63,0)");
        ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, h * .13, 0, 7); ctx.fill();
      }
      /* sparks that run along it */
      for (let i = 0; i < (small ? 5 : 9); i++) {
        const x = (rnd(i + 11) + t * (.045 + .03 * rnd(i + 31))) % 1; if (x > edge) continue;
        const v = kept(x), y = Y(v) + (rnd(i + 51) - .5) * h * (.022 + .3 * (1 - v));
        ctx.globalAlpha = .2; ctx.fillStyle = "#FFE28A"; ctx.beginPath(); ctx.arc(X(x), y, 7, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = "#FFF8E0"; ctx.beginPath(); ctx.arc(X(x), y, 2, 0, 7); ctx.fill();
      }

      /* where Klera brings it back */
      for (let n = 1; n < BACK.length; n++) {
        if (edge > BACK[n] && last <= BACK[n]) hit[n] = 0; else hit[n] += dt;
        const near = ease((edge - BACK[n] + .03) / .05); if (near <= 0) continue;
        const x = X(BACK[n]), y = Y(1), r = (small ? 9 : 15) * near, wave = cl(hit[n] / 1.2), idle = (t * .35 + n * .27) % 1;
        ctx.strokeStyle = "#F2C23F"; ctx.lineWidth = 1.5;
        if (wave < 1 && dt < 1) { ctx.globalAlpha = (1 - wave) * .9; ctx.beginPath(); ctx.arc(x, y, r + ease(wave) * h * .16, 0, 7); ctx.stroke(); }
        ctx.globalAlpha = (1 - idle) * .28 * near; ctx.beginPath(); ctx.arc(x, y, r * (1.2 + idle * 2.2), 0, 7); ctx.stroke();
        globe(ctx, x, y, r, t + n, "255,214,92", 1 - wave);
      }
      last = edge;
      if (lit > 0) globe(ctx, day, Y(kept(EXAM)), (small ? 24 : 44) * mix(.6, 1, lit) * (1 + .02 * Math.sin(t * 1.6)), t * .8, "255,226,138", lit * .6);
      ctx.globalAlpha = 1;
    });
  }
})();

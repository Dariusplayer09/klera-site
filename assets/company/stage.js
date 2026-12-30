/* The three problems, on the dark part of the home page. Everything here answers the visitor: take the AI away, change the
   explanation, start the exam. The drawing rests while it is off the screen; with reduced motion nothing plays by itself. */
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

  /* Plays by itself once somebody can see it, until they take over. */
  const show = (el, act) => calm.matches || new IntersectionObserver(([e], eye) => { if (e.isIntersecting) { eye.disconnect(); act(); } }, { threshold: .7 }).observe(el);

  /* 2. A class. Whichever way it is explained, it clicks for some of them. */
  const lesson = $("[data-class]");
  if (lesson) {
    const CLICKS = { words: [1, 6, 9], picture: [0, 3, 4, 8, 11], example: [2, 5, 6, 10] }, ways = Object.keys(CLICKS);
    const bulbs = lesson.querySelectorAll(".class i"), buttons = lesson.querySelectorAll("button"); let timer;
    const explain = (way) => {
      bulbs.forEach((b, i) => b.classList.toggle("on", CLICKS[way].includes(i)));
      buttons.forEach((b) => b.setAttribute("aria-pressed", b.value === way)); lesson.querySelectorAll("[data-way]").forEach((p) => (p.hidden = p.dataset.way !== way));
    };
    buttons.forEach((b) => b.addEventListener("click", () => { clearInterval(timer); explain(b.value); }));
    show(lesson, () => { let n = 0; timer = setInterval(() => { explain(ways[++n % 3]); if (n === 3) clearInterval(timer); }, 2800); });
  }

  /* 3. Everything you know, the night before. Then somebody asks. */
  const exam = $("[data-exam]");
  if (exam) {
    const button = exam.querySelector("button"), said = exam.querySelector(".said"); let touched = false;
    const ask = (yes) => {
      exam.classList.toggle("asked", yes); button.textContent = yes ? "Back to the night before" : "Start the exam";
      const p = document.createElement("p"); p.textContent = yes ? "“Wait. How did the chain rule go?”" : "“I know all of this.”"; said.replaceChildren(p);
    };
    button.addEventListener("click", () => { touched = true; ask(!exam.classList.contains("asked")); });
    show(exam, () => setTimeout(() => touched || ask(true), 3000));
  }
})();

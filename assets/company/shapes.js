/* One explanation for a whole class, or one for each of them. Every student is a shape of their own. In class the same square
   block is pushed into all four, turns, and does not fit. With Klera its lines let go and fill each shape exactly. */
(() => {
  "use strict";
  const box = document.querySelector("[data-shapes]"), K = window.KleraStage;
  if (!box || !K) return;
  const { stage, passed, mix, cl, ease, calm } = K, PI = Math.PI, STEPS = 120, LINES = 19;
  const list = box.querySelector(".shapes"), buttons = box.querySelectorAll("button");
  /* How far each shape reaches in every direction, 1 being the usual. */
  const FORM = {
    pictures: (a) => .84 * (1 + .2 * Math.cos(3 * a + PI / 2)),
    examples: (a) => .86 * (1 + .17 * Math.cos(5 * a + PI / 2)),
    steps: (a) => .87 * (1 + .065 * Math.cos(12 * a)),
    short: (a) => .56 / Math.pow(Math.pow(Math.abs(Math.cos(a)) * .56, 3) + Math.pow(Math.abs(Math.sin(a)), 3), 1 / 3),
  };
  const block = (a) => .69 / Math.pow(Math.pow(Math.abs(Math.cos(a)), 7) + Math.pow(Math.abs(Math.sin(a)), 7), 1 / 7);
  const HUES = { pictures: [[94, 146, 238], [169, 203, 255]], examples: [[233, 177, 30], [255, 226, 130]], steps: [[226, 112, 52], [255, 186, 140]], short: [[214, 204, 178], [255, 252, 240]] };
  const GREY = [[128, 134, 150], [186, 190, 200]];
  let fixed = false, touched = false;
  const arts = [...list.querySelectorAll("canvas")].map((canvas, n) => {
    const form = FORM[canvas.dataset.shape], hue = HUES[canvas.dataset.shape], push = new Float32Array(STEPS), R0 = new Float32Array(STEPS), R1 = new Float32Array(STEPS);
    let f = 0, v = 0, wait = 0, beat = 9, finger = null;
    const art = stage(canvas, (ctx, w, h, t, dt) => {
      if (n === 0 && !touched && !calm.matches) { const p = passed(list); if (p > (fixed ? .4 : .6) !== fixed) turn(!fixed); }
      /* a spring from the block to the shape: a little too far, and back */
      wait = fixed ? wait + dt : 0;
      const goal = fixed && (wait > n * .11 || dt > 1) ? 1 : 0; if (!goal || dt > 1) beat = goal ? 9 : -.22; else beat += dt;
      if (dt > 1) { f = goal; v = 0; } else for (let i = 0; i < 2; i++) { v += ((goal - f) * 70 - v * 11) * dt / 2; f += v * dt / 2; }
      const cx = w / 2, cy = h / 2, R = Math.min(w, h) * .43, near = cl(f), turnBy = (1 - near) * (.2 * Math.sin(t * .9) + .1 * Math.sin(t * 2.3)), nudge = 1 + (1 - near) * .025 * Math.sin(t * 1.8);
      for (let j = 0; j < STEPS; j++) {
        const a = j / STEPS * PI * 2; let want = 0;
        if (finger) { let d = Math.abs(a - finger.a); if (d > PI) d = PI * 2 - d; want = finger.pull * Math.exp(-d * d * 5); }
        push[j] += (want - push[j]) * Math.min(1, dt * 7);
        R0[j] = form(a) * (1 + .018 * Math.sin(3 * a + t * .8 + n) + .012 * Math.sin(2 * a - t * .6)) + push[j];
        R1[j] = mix(block(a - turnBy) * nudge, R0[j] - .035, f);
      }
      const path = (r, k, twist, wave) => { ctx.beginPath(); for (let j = 0; j <= STEPS; j++) { const i = j % STEPS, a = i / STEPS * PI * 2, q = R * r[i] * (k + wave * Math.sin(a * 6 + twist)), x = cx + q * Math.cos(a), y = cy + q * Math.sin(a); j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); };
      ctx.lineJoin = "round";
      /* the student */
      path(R0, 1, 0, 0); ctx.fillStyle = "#FBF6E60D"; ctx.fill();
      if (near > .02) {   // it glows from within
        const shine = near * (.2 + .3 * Math.exp(-Math.pow((beat - .55) * 3.2, 2))), g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.16), c = hue[0].join();
        g.addColorStop(0, `rgba(${c},${shine})`); g.addColorStop(.6, `rgba(${c},${shine * .55})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      }
      /* the explanation */
      const color = (m, u) => `rgb(${[0, 1, 2].map((c) => Math.round(mix(mix(GREY[0][c], GREY[1][c], u), mix(hue[0][c], hue[1][c], u), m))).join()})`;
      const draw = (tone) => { for (let s = 0; s < LINES; s++) { const u = (s + 1) / LINES; path(R1, u, t * .9 + s * .55, near * .016); const lit = tone ? 0 : Math.exp(-Math.pow((u - beat * 1.5) * 5, 2)) * near;   // a pulse of light on its way out, once it fits
        ctx.strokeStyle = tone || color(near, Math.max(.5 + .5 * Math.sin(s * .8 - t * 1.4 * near), lit)); ctx.lineWidth = (s === LINES - 1 ? 2.4 : 1.35) + lit * 2; ctx.globalAlpha = Math.max(mix(.4, 1, u), lit); ctx.stroke(); } };
      draw(); ctx.globalAlpha = 1;
      /* what sticks out of the shape, while it does not fit */
      if (near < .98) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); for (let j = STEPS; j >= 0; j--) { const i = j % STEPS, a = i / STEPS * PI * 2, x = cx + R * R0[i] * Math.cos(a), y = cy + R * R0[i] * Math.sin(a); j === STEPS ? ctx.moveTo(x, y) : ctx.lineTo(x, y); } ctx.closePath(); ctx.clip("evenodd"); ctx.globalAlpha = 1 - near; draw("#E8622E"); ctx.restore(); }
      path(R0, 1, 0, 0); ctx.globalAlpha = mix(.95, .7, near); ctx.strokeStyle = near > .5 ? color(near, .8) : "#FBF6E6"; ctx.lineWidth = 2.2; ctx.setLineDash(near > .9 ? [] : [1, 7]); ctx.lineCap = "round"; ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    });
    /* A student changes, and Klera keeps up: a finger or the pointer pulls at a shape. */
    const pull = (e) => { const b = canvas.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2, d = Math.hypot(x, y) / (b.width * .43), a = (Math.atan2(y, x) + PI * 2) % (PI * 2); finger = { a, pull: cl(d - form(a), -.3, .16) * ease(d * 2) }; };
    canvas.addEventListener("pointermove", pull); canvas.addEventListener("pointerdown", pull);
    for (const end of ["pointerleave", "pointercancel"]) canvas.addEventListener(end, () => { finger = null; });
    return art;
  });
  function turn(yes) { fixed = yes; box.classList.toggle("fixed", yes); buttons.forEach((b, i) => b.setAttribute("aria-pressed", !!i === yes)); arts.forEach((a) => a.again()); }
  if (calm.matches) turn(true);   // without motion nothing changes while scrolling, so what Klera does is there from the start
  buttons.forEach((b, i) => b.addEventListener("click", () => { touched = true; turn(!!i); }));
})();

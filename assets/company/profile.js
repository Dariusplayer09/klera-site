/* "Move the dials": a simplified picture of how Klera's teaching changes with the student. The words follow what the app
   does (NeuraBoard/Services/TeachingContext, Practice/Record, Cambridge/SurenessCheck), never how it works that out. */
(() => {
  "use strict";
  const lab = document.querySelector("[data-lab]"), K = window.KleraStage;
  if (!lab || !K) return;
  const { mix, cl, stage } = K, $$ = (q) => [...lab.querySelectorAll(q)];
  const dials = Object.fromEntries($$("input[type=range]").map((d) => [d.name, d])), rows = Object.fromEntries($$("[data-row]").map((r) => [r.dataset.row, r]));
  const v = (n) => Number(dials[n].value) / 100, pick = (x, ...words) => words[Math.min(words.length - 1, Math.floor(x * words.length))];
  /* On a phone the list is further down, so the caption says what the last move changed. */
  const caption = lab.querySelector("figcaption"), small = matchMedia("(max-width:760px)");
  const PEOPLE = {
    fast: { alone: 72, memory: 46, sure: 90, pace: 92, exam: 34, like: "example" },
    unsure: { alone: 24, memory: 74, sure: 10, pace: 14, exam: 48, like: "question" },
    late: { alone: 48, memory: 16, sure: 52, pace: 62, exam: 96, like: "picture" },
  };
  const LIKE = { example: "A worked example first", picture: "A picture you can move", question: "A question before any answer" };

  function say(first) {
    const like = lab.querySelector("[name=like]:checked").value, now = {
      move: pick(v("alone"), "Starts the step with you", "Gives you the idea, not the step", "Asks you a question back"),
      size: pick(v("alone"), "One line at a time", "One step at a time", "The whole method, once"),
      how: LIKE[like],
      next: v("pace") > .66 ? "One where rushing costs you" : v("alone") > .6 && v("memory") > .5 ? "One level harder" : v("alone") < .34 ? "The same idea, new numbers" : "Two topics mixed together",
      slip: v("pace") > .5 ? "Points out that it’s the same one as before" : "Lets it go once you’ve fixed it",
      sure: pick(v("sure"), "Asks how sure you are, then checks", "Asks how sure you are, then checks", "Shows you what you were sure of and got wrong"),
      back: pick(v("memory"), "Very soon, then a little later each time", "In a few days, then later", "Much later. You’ve got it"),
      plan: pick(v("exam"), "New topics, with a few old ones", "Old and new, half and half", "Weak spots first, against the clock"),
      quiet: pick(v("alone"), "Offers a hint when you keep rubbing out", "Waits, then offers once", "Stays out of your way"),
    };
    for (const [key, text] of Object.entries(now)) {
      const row = rows[key], value = row.querySelector("dd"); if (value.textContent === text) continue;
      value.textContent = text; if (first) continue;
      row.classList.remove("new"); void row.offsetWidth; row.classList.add("new");
      if (small.matches) caption.textContent = `${row.querySelector("dt").textContent}: ${text}`;
    }
  }

  /* The profile: one closed line drawn 54 times, each a little further on. The dials bend it. */
  const shape = { alone: .5, memory: .5, sure: .5, pace: .5, exam: .5 }, N = 54, STEPS = 150, HUES = [[43, 98, 188], [219, 114, 54], [226, 166, 16]];
  const hue = (u) => { u = (u % 1 + 1) % 1 * 3; const a = HUES[Math.floor(u)], b = HUES[(Math.floor(u) + 1) % 3], f = K.ease(u % 1); return `rgb(${a.map((c, i) => Math.round(mix(c, b[i], f))).join()})`; };
  const art = stage(lab.querySelector("canvas"), (ctx, w, h, t, dt) => {
    for (const n in shape) shape[n] = mix(shape[n], v(n), cl(dt * 4));
    const R = Math.min(w, h) * mix(.335, .27, shape.exam), turn = t * mix(.12, .4, shape.pace), tilt = .5 + .12 * Math.sin(t * .3), ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(turn), sr = Math.sin(turn);
    ctx.lineJoin = "round";
    for (let s = 0; s < N; s++) {
      const u = s / N, a = u * Math.PI * 2, front = [], q = [];
      for (let j = 0; j <= STEPS; j++) {
        const o = j / STEPS * Math.PI * 2;
        const r = R * (1 + mix(.05, .34, shape.sure) * Math.cos(2 * o + a + t * .3) + mix(.3, .04, shape.memory) * Math.cos(3 * o - a * 2 + t * .22) + mix(.02, .2, shape.alone) * Math.cos(5 * o + a) + mix(0, .1, shape.pace) * Math.sin(11 * o + a * 3 - t));
        const x = r * Math.cos(o + a * .12), y = r * Math.sin(o + a * .12), z = R * mix(.75, .28, shape.memory) * Math.sin(2 * o + a - t * .25);
        const x1 = x * cr + z * sr, z1 = z * cr - x * sr, y1 = y * ct - z1 * st, z2 = z1 * ct + y * st, far = 1 / (1 - z2 / (R * 5.5));
        q.push([w / 2 + x1 * far, h / 2 + y1 * far]); front.push(z2 > 0);
      }
      ctx.strokeStyle = hue(u + t * .015);
      for (const side of [false, true]) {
        ctx.globalAlpha = side ? .82 : .28; ctx.lineWidth = side ? 1.35 : .9; ctx.beginPath(); let pen = false;
        for (let j = 0; j <= STEPS; j++) { if (front[j] === side || (j && front[j - 1] === side)) { pen ? ctx.lineTo(...q[j]) : ctx.moveTo(...q[j]); pen = true; } else pen = false; }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  });

  const change = () => { say(); art.again(); };
  lab.addEventListener("input", (e) => { if (e.target.name !== "person") { const p = lab.querySelector("[name=person]:checked"); if (p) p.checked = false; } change(); });
  $$("[name=person]").forEach((p) => p.addEventListener("change", () => {
    const who = PEOPLE[p.value]; for (const n in dials) dials[n].value = who[n];
    lab.querySelector(`[name=like][value=${who.like}]`).checked = true; change();
  }));
  say(true);
})();

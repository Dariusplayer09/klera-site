/* Version C. Three things of its own: the picture of a learner profile taking shape, the marked answer (each mark lands
   as its line is finished), and a head start for the two pieces of ink, so that no card is a blank sheet. */
(() => {
  "use strict";
  const K = window.KleraStage;

  /* 1. What a student writes goes in, the profile takes shape, what Klera does comes out.
     The words follow what the app does, never how it works that out. The three students are made up. */
  const box = document.querySelector("[data-you]");
  if (box && K) {
    const { mix, cl, ease, calm } = K, $ = (q) => box.querySelector(q);
    const WHO = {
      sure: {
        shape: { two: .03, three: .03, five: .23, deep: .5, size: .98, twist: 1, lean: .34 },
        knows: ["Said “I’m sure”", "Has made this mistake before"],
        gets: { hint: "A question, not the answer", step: "Fewer, bigger steps", next: "One with the same trap", back: "In two days, to check" },
      },
      unsure: {
        shape: { two: .02, three: .2, five: .015, deep: .62, size: .98, twist: 0, lean: .5 },
        knows: ["Said “I’m not sure”", "Has made this mistake once"],
        gets: { hint: "The first step, done together", step: "One line at a time", next: "The same idea, new numbers", back: "Next week, then later" },
      },
      late: {
        shape: { two: .3, three: .02, five: .03, deep: .6, size: .86, twist: 1, lean: .42 },
        knows: ["Is new to this topic", "Has an exam in three weeks"],
        gets: { hint: "The idea behind it, first", step: "Small steps", next: "An easier one, same idea", back: "Tomorrow, and again soon" },
      },
    };
    const canvas = $("canvas"), wrote = $(".wrote"), core = $(".core"), gets = $(".gets"), knows = $("[data-knows]"), rows = [...box.querySelectorAll("[data-gets]")], picks = document.querySelectorAll("[name=who]");
    const TONES = [[43, 98, 188], [219, 114, 54], [226, 166, 16]], LOOK = [[-9, .3, .9], [-.35, .58, 1.1], [.35, .9, 1.4]];
    const tone = (u) => { u = (u % 1 + 1) % 1 * 3; const a = TONES[Math.floor(u)], b = TONES[(Math.floor(u) + 1) % 3], f = ease(u % 1); return `rgb(${a.map((c, i) => Math.round(mix(c, b[i], f))).join()})`; };
    const small = innerWidth < 761, N = small ? 30 : 46, STEPS = small ? 88 : 128, X = new Float32Array(STEPS + 1), Y = new Float32Array(STEPS + 1), Z = new Float32Array(STEPS + 1);
    const shape = { ...WHO.sure.shape };
    const ctx = canvas.getContext("2d"); let w, h, dense, who = "sure", wound = 0, beat = 9, size = "", at = null, timers = [];

    /* Where the words are, measured only when the page changes its size. */
    const measure = () => {
      const o = canvas.getBoundingClientRect(), of = (el) => { const r = el.getBoundingClientRect(); return { l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, b: r.bottom - o.top, w: r.width, h: r.height }; };
      const w = of(wrote), c = of(core), g = of(gets);
      at = { wrote: w, gets: g, x: (c.l + c.r) / 2, y: (c.t + c.b) / 2, R: Math.min(c.w, c.h) * .385, side: w.r < c.l + 4, below: g.t > c.b - 4, rows: rows.map((r) => { const q = of(r); return (q.t + q.b) / 2; }) };
    };
    const line = (ctx, p) => { ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 6) ctx.bezierCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5]); };
    const long = (p) => { let L = 0; for (let i = 2; i < p.length; i += 6) L += Math.hypot(p[i + 4] - p[i - 2], p[i + 5] - p[i - 1]) * 1.12; return L; };
    /* A bright piece that travels along a line, u from 0 to 1. */
    const spark = (ctx, p, u, color) => { if (u <= 0 || u >= 1) return; const L = long(p), d = Math.max(26, L * .2); line(ctx, p); ctx.setLineDash([d, L * 3]); ctx.lineDashOffset = d - u * (L + d); ctx.strokeStyle = color; ctx.lineWidth = 3.4; ctx.globalAlpha = Math.sin(u * Math.PI); ctx.stroke(); ctx.setLineDash([]); };

    const paint = (t, dt) => {
      if (size !== w + "x" + h) { size = w + "x" + h; measure(); }
      const b = canvas.getBoundingClientRect(), to = dt > 1 ? 1 : cl((innerHeight * 1.2 - b.top - at.y) / (innerHeight * .36));
      wound = dt > 1 ? 1 : wound + (to - wound) * Math.min(1, dt * 4); if (wound > .997) wound = 1;
      beat += dt;
      for (const n in shape) shape[n] = dt > 1 ? WHO[who].shape[n] : mix(shape[n], WHO[who].shape[n], cl(dt * 3.6));
      const { x: cx, y: cy, R, wrote: a, gets: g } = at, open = ease((wound - .74) / .26);
      ctx.lineCap = ctx.lineJoin = "round";

      if (open > 0) {
        /* what the student wrote, on its way in */
        for (let i = 0; i < 15; i++) {
          const s = i / 14, sway = Math.sin(t * .8 + i * 1.3) * 9; let p;
          if (at.side) { const x0 = a.r + 12, y0 = mix(a.t + 26, a.b - 12, s), x1 = cx - R * .72, y1 = cy + (s - .5) * R * 1.15, d = x1 - x0; p = [x0, y0, x0 + d * .45, y0 + sway, x1 - d * .4, y1 - sway, x1, y1]; }
          else { const x0 = mix(a.l + 12, a.r - 12, s), y0 = a.b + 6, x1 = cx + (s - .5) * R * 1.3, y1 = cy - R * .78, d = y1 - y0; p = [x0, y0, x0 + sway, y0 + d * .5, x1 - sway, y1 - d * .5, x1, y1]; }
          const fade = at.side ? ctx.createLinearGradient(p[0], 0, p[6], 0) : ctx.createLinearGradient(0, p[1], 0, p[7]), c = TONES[i % 3].join();
          fade.addColorStop(0, `rgba(${c},0)`); fade.addColorStop(.35, `rgba(${c},.8)`); fade.addColorStop(1, `rgba(${c},.25)`);
          line(ctx, p); ctx.globalAlpha = open; ctx.strokeStyle = fade; ctx.lineWidth = 1.2; ctx.stroke();
          if (i % 2 === 0) spark(ctx, p, (beat - s * .12) / .55, `rgb(${c})`);
        }
        /* and what comes out: one bundle for each thing Klera changes */
        rows.forEach((_, i) => {
          const y1 = at.rows[i], c = TONES[i % 3].join(), end = at.below ? g.l + 30 : g.l + 7; let p;
          for (let n = -1; n < 2; n++) {
            const sway = Math.sin(t * .9 + i * 1.7 + n * 2) * 6;
            if (at.below) { const lane = g.l + 2 + (rows.length - 1 - i) * 5 + n * 1.2, x0 = cx - R * .1 + (rows.length / 2 - i) * 13 + n * 3, y0 = cy + R * .74, turn = g.t + 4, d = turn - y0; p = [x0, y0, x0 + sway, y0 + d * .8, lane, turn - d * .28, lane, turn, lane, turn, lane, y1 - 16, lane, y1 - 14, lane, y1, lane + 6, y1, end, y1]; }
            else { const x0 = cx + R * .74, y0 = cy + (i - (rows.length - 1) / 2) * R * .28 + n * 4, d = end - x0; p = [x0, y0, x0 + d * .5, y0 + sway, end - d * .45, y1 + n * 5 + sway, end, y1]; }
            line(ctx, p); ctx.strokeStyle = `rgb(${c})`; ctx.globalAlpha = open * (n ? .45 : .9); ctx.lineWidth = n ? 1.1 : 1.9; ctx.stroke();
            if (!n) spark(ctx, p, (beat - .3 - i * .08) / .5, `rgb(${c})`);
          }
          ctx.globalAlpha = open; ctx.fillStyle = `rgb(${c})`; ctx.beginPath(); ctx.arc(end, y1, 5, 0, 7); ctx.fill();
        });
      }

      /* the profile: loose lines, as at the top of the page, that wind up into one shape */
      const r0 = R * shape.size, turn = .38 * Math.sin(t * .22), tilt = shape.lean + .1 * Math.sin(t * .31), ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(turn), sr = Math.sin(turn), spin = t * .05, clear = mix(.4, 1, ease(wound * 1.3));
      for (let s = 0; s < N; s++) {
        const u = s / N, k = u * Math.PI * 2;
        for (let j = 0; j <= STEPS; j++) {
          const v = j / STEPS, o = v * Math.PI * 2, e = wound === 1 ? 1 : ease(wound * 2.1 - u * .5 - v * .55);
          const r = r0 * (1 + shape.two * Math.cos(2 * o + k * shape.twist + t * .2) + shape.three * Math.cos(3 * o - k * 2 + t * .2) + shape.five * Math.cos(5 * o + k)), q = o + k * .12 + spin;
          const x = r * Math.cos(q), y = r * Math.sin(q), z = r0 * shape.deep * Math.sin(2 * o + k - t * .25), x1 = x * cr + z * sr, z1 = z * cr - x * sr, y1 = y * ct - z1 * st, z2 = z1 * ct + y * st, far = 1 / (1 - z2 / (r0 * 5.5));
          X[j] = cx + x1 * far; Y[j] = cy + y1 * far; Z[j] = z2 / r0;
          if (e < 1) { const wx = mix(-.04, 1.04, v) * w, wy = cy + (u - .5) * R * 2 + Math.sin(wx * .0052 + u * 7 + t * .5) * R * .3 + Math.sin(wx * .013 - t * .7 + u * 18) * 8; X[j] = mix(wx, X[j], e); Y[j] = mix(wy, Y[j], e); Z[j] *= e; }
        }
        ctx.strokeStyle = tone(u + t * .015);
        for (let n = 0; n < 3; n++) {
          const from = LOOK[n][0], till = n < 2 ? LOOK[n + 1][0] : 9; let pen = false, some = false; ctx.beginPath();
          for (let j = 0; j <= STEPS; j++) { const on = Z[j] >= from && Z[j] < till; if (on || j && Z[j - 1] >= from && Z[j - 1] < till) { pen ? ctx.lineTo(X[j], Y[j]) : ctx.moveTo(X[j], Y[j]); pen = some = true; } else pen = false; }
          if (some) { ctx.globalAlpha = LOOK[n][1] * clear; ctx.lineWidth = LOOK[n][2]; ctx.stroke(); }
        }
      }
      ctx.globalAlpha = 1; core.style.opacity = gets.style.opacity = Math.round(open * 20) / 20;
    };
    /* At rest it moves so slowly that half the pictures are enough. */
    const art = KleraMotion.add(canvas, {
      slow: () => wound === 1 && beat > 2.2,
      size(cw, ch, dots) { w = cw; h = ch; dense = dots; canvas.width = Math.round(w * dense); canvas.height = Math.round(h * dense); },
      draw(now, dt) { ctx.setTransform(dense, 0, 0, dense, 0, 0); ctx.clearRect(0, 0, w, h); paint(now, dt); },
    });

    const fresh = (el) => { el.classList.remove("new"); void el.offsetWidth; el.classList.add("new"); };
    const turnTo = (name) => {
      who = name; beat = 0; timers.forEach(clearTimeout); const quick = calm.matches, one = WHO[name];
      [...knows.children].forEach((li, i) => { li.textContent = one.knows[i]; }); if (!quick) fresh(knows);
      timers = rows.map((row, i) => setTimeout(() => { row.querySelector("dd").textContent = one.gets[row.dataset.gets]; size = ""; if (!quick) fresh(row); }, quick ? 0 : 620 + i * 80));
      art.again();
    };
    picks[0].checked = true;
    picks.forEach((p) => p.addEventListener("change", () => { gets.setAttribute("aria-live", "polite"); turnTo(p.value); }));
    document.fonts?.ready.then(() => { size = ""; art.again(); });
    /* One pulse through the lines when the picture is first seen. Only the visitor changes the student. */
    if (!calm.matches) new IntersectionObserver(([e], eye) => { if (e.isIntersecting) { eye.disconnect(); beat = -1; } }, { threshold: .5 }).observe(core);
  }

  /* 2. "Find the wrong line" begins with its first two lines there, and says that a line can be tapped. Everything else about it is in snips.js. */
  if (!window.KleraInk) return;
  const play = KleraInk.Player.prototype.play;
  KleraInk.Player.prototype.play = function (how = {}) {
    const card = how.from == null && this.canvas.closest("[data-trap]");
    if (card) { how = { ...how, from: this.item.rows[1].to, rate: 4.2 }; card.querySelector("[data-head]").textContent = "Klera found the wrong line. Can\u00a0you? Tap it."; }
    return play.call(this, how);
  };

  const trap = document.querySelector("[data-trap] .lines");
  if (trap) new IntersectionObserver(([e], eye) => {
    if (!e.isIntersecting) return;
    eye.disconnect(); KleraInk.load("/assets/kit/ink/trap-power.json").then((item) => {
      if (trap.firstChild) return;
      const canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true"); trap.append(canvas);
      new KleraInk.Player(canvas, item, { pad: 0, maxScale: 9 }).seek(item.rows[1].to);
    });
  }, { rootMargin: "500px" }).observe(trap);

  /* 3. The marked answer: question, marks and mistake are aa-1.13-3 in the app's practice for IB maths AA HL. */
  const marked = document.querySelector("[data-mark]");
  if (marked) {
    const page = marked.querySelector(".lines"), total = marked.querySelector("[data-total]"), note = marked.querySelector("[data-note]"), MARKS = [["M1", 0], ["M1", 1], ["A1", 2], ["M1", 3], ["A1", 4]];
    const ready = KleraInk.load("/assets/kit/ink/half-angle.json").then((item) => {
      const canvas = document.createElement("canvas"); canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", "Seven handwritten lines. The first five earn a mark each. The last says r = 2 cos(2π/3) = −1, and is marked wrong.");
      page.style.setProperty("--w", item.w); page.style.setProperty("--h", item.h); page.replaceChildren(canvas);
      const chips = MARKS.map(([text, row]) => { const c = document.createElement("span"), r = item.rows[row]; c.className = "chip"; c.textContent = text; c.style.left = `calc(${r.w / item.w * 100}% + var(--chip,14px))`; c.style.top = (r.y + r.h / 2) / item.h * 100 + "%"; page.append(c); return c; });
      const bad = document.createElement("span"), last = item.rows[6], pad = 9; bad.className = "bad"; page.append(bad);
      bad.style.cssText = `left:${-pad / item.w * 100}%;width:${(last.w + pad * 2) / item.w * 100}%;top:${(last.y - pad) / item.h * 100}%;height:${(last.h + pad * 2) / item.h * 100}%`;
      const player = new KleraInk.Player(canvas, item, { ink: { k: "#CC9400", s: "#171307" }, pad: 0, maxScale: 9 }), seek = player.seek.bind(player);
      total.textContent = 0; seek(item.rows[3].to);
      return () => {
        player.seek = (ms) => { seek(ms); chips.forEach((c, i) => c.classList.toggle("in", ms >= item.rows[MARKS[i][1]].to)); total.textContent = chips.filter((c) => c.classList.contains("in")).length; const over = ms >= last.to; bad.classList.toggle("in", over); note.classList.toggle("in", over); };
        player.play({ rate: 7, from: item.rows[3].to });
      };
    });
    new IntersectionObserver(([e], eye) => { if (e.isIntersecting) { eye.disconnect(); ready.then((go) => go()); } }, { threshold: .35 }).observe(marked);
  }
})();

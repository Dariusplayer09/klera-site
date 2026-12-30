/* Version B, "See it work first". Loaded after ink.js and before snips.js. The ink is the app's own (assets/kit/ink): this
   file only decides where a line stands and when it is written, and all of it runs on the one motor (motion.js). */
(() => {
  "use strict";
  const $ = (q) => document.querySelector(q), INK = { k: "#CC9400", s: "#171307" }, wide = matchMedia("(min-width:1001px)");
  const get = KleraInk.load, file = (name) => `/assets/kit/ink/${name}.json`;
  const near = (el, act, threshold = .3, rootMargin = "0px") => new IntersectionObserver(([e], eye) => { if (e.isIntersecting) { eye.disconnect(); act(); } }, { threshold, rootMargin }).observe(el);

  /* Put a row somewhere else on the sheet. */
  const move = (item, n, x, y) => {
    const r = item.rows[n], dx = (x - r.x) * 10, dy = (y - r.y) * 10; r.x = x; r.y = y;
    for (const s of item.strokes) if (s[0] === n) for (let i = 3; i < s.length; i += 3) { s[i] += dx; s[i + 1] += dy; }
  };
  /* Write a row at another time. */
  const at = (item, n, from) => { const r = item.rows[n], d = from - r.from; r.from += d; r.to += d; for (const s of item.strokes) if (s[0] === n) s[1] += d; };
  const there = (item, n) => { for (const s of item.strokes) if (s[0] === n) s[1] = s[2] = 0; };   // on the sheet from the start
  const fit = (item) => { item.w = Math.max(...item.rows.map((r) => r.x + r.w)); item.h = Math.max(...item.rows.map((r) => r.y + r.h)); item.ms = Math.max(...item.rows.map((r) => r.to)); return item; };

  /* Writes an item on a new canvas in `page` once go() is called, and tells of every row that is done. */
  function write(page, item, rate, done = () => {}) {
    const canvas = document.createElement("canvas"); canvas.setAttribute("aria-hidden", "true"); page.append(canvas);
    page.style.setProperty("--w", item.w); page.style.setProperty("--h", item.h);
    const pen = new KleraInk.Player(canvas, item, { ink: INK, pad: 0, maxScale: 9 }); let t = 0, row = 0, on = false;
    const motor = KleraMotion.add(canvas, { size() {}, draw(now, dt) {
      if (dt > 1) { on = true; t = pen.item.ms; }   // less motion: all of it at once
      if (!on || row === pen.item.rows.length) return;
      pen.seek(t = Math.min(pen.item.ms, t + dt * 1000 * rate));
      while (row < pen.item.rows.length && pen.item.rows[row].to <= t) done(row++);
    } });
    return {
      go() { on = true; }, again() { t = row = 0; pen.seek(0); motor.again(); },
      swap(other) { page.style.setProperty("--w", other.w); page.style.setProperty("--h", other.h); pen.item = other; pen.baked = 0; pen.fit(); },
    };
  }

  /* 1. The first screen: a problem worked out in turns, the student in black and Klera in gold. */
  const turns = $("[data-turns] .lines");
  if (turns) get(file("together-ball")).then((whole) => {
    const item = structuredClone(whole); item.rows.splice(0, 2); item.strokes = item.strokes.filter((s) => s[0] > 1); item.strokes.forEach((s) => { s[0] -= 2; });   // without the question and Klera's formula: the student begins
    item.rows.forEach((r, n) => { move(item, n, 0, r.y - 188); });
    there(item, 0); item.rows[0].from = item.rows[0].to = 0;   // the first thing that moves is Klera, answering
    for (let n = 1, t = 700; n < item.rows.length; n++) { const long = item.rows[n].to - item.rows[n].from; at(item, n, t); t += long + 1100; }
    const pen = write(turns, fit(item), 1.9); near(turns, () => setTimeout(pen.go, 500), .8);
  });

  /* 2. Find the wrong line (snips.js): the first two lines are there, and on a wide card Klera's line goes beside the wrong
     one, so that the card is as high as what is written on it. */
  KleraInk.load = (url) => get(url).then((item) => {
    if (!url.includes("/trap-")) return item;
    item = structuredClone(item); const last = item.rows.length - 1, bad = item.rows[item.wrong], mine = item.rows[last], x = bad.w + 64;
    if (wide.matches && x + mine.w < 800) move(item, last, x, Math.max(0, bad.y + (bad.h - mine.h) / 2));
    if (!wide.matches && item.w > 600) for (const [n, d] of [[3, 28], [4, 56]]) move(item, n, 0, item.rows[n].y + d);   // each line is a button: room for a thumb
    there(item, 0); there(item, 1); let t = 700; for (let n = 2; n <= last; n++) { const long = item.rows[n].to - item.rows[n].from; at(item, n, t); t += long + 450; }
    item.rows[0].from = item.rows[0].to = item.rows[1].from = item.rows[1].to = 0;
    return fit(item);
  });

  /* The same card, said more plainly: whose work it is, and that a line can be tapped (snips.js writes the older words). */
  const trap = $("[data-trap]");
  if (trap) {
    const head = trap.querySelector("[data-head]"), show = trap.querySelector("[data-show]");
    new MutationObserver(() => {
      if (head.textContent.startsWith("One of these")) head.textContent = "A hard one. One line of this student’s work is wrong. Tap it.";
      if (show.textContent === "Show me") show.textContent = "Let Klera find it";
    }).observe(trap, { childList: true, subtree: true });
  }

  /* 3. An answer being marked (aa-1.13-3 in the app): the whole answer is there, and the marks land one by one. */
  const sheet = $("[data-sheet]");
  if (sheet) near(sheet, async () => {
    const whole = await get(file("half-angle")), page = sheet.querySelector(".lines"), total = sheet.querySelector("[data-total]"), end = sheet.querySelectorAll("[data-note],[data-again]"), MARKS = ["M1", "M1", "A1", "M1", "A1"], RATE = 5;
    const lay = () => {
      const item = structuredClone(whole);
      if (wide.matches) for (let n = 3, y = 0; n < 7; n++) { move(item, n, 690, y); y += item.rows[n].h + 24; }
      for (let n = 0; n < 7; n++) { there(item, n); item.rows[n].from = 0; item.rows[n].to = (900 + n * 650) * RATE; }
      fit(item); if (!wide.matches) item.w = 684;   // room for the marks
      return item;
    };
    let item = lay();
    const pen = write(page, item, RATE, (n) => {
      if (n < 5) { chips[n].classList.add("in"); total.textContent = n + 1; total.classList.remove("pop"); void total.offsetWidth; total.classList.add("pop"); }
      if (n === 6) { bad.classList.add("in"); end.forEach((e) => e.classList.add("in")); }
    });
    page.setAttribute("role", "img"); page.setAttribute("aria-label", "Seven handwritten lines. The first five earn a mark each. The last says r = 2 cos(2π/3) = −1, and is marked wrong.");
    const chips = MARKS.map((text) => { const c = document.createElement("span"); c.className = "chip"; c.textContent = text; page.append(c); return c; }), bad = document.createElement("span"); bad.className = "bad"; page.append(bad);
    const place = () => {
      const X = (v) => v / item.w * 100 + "%", Y = (v) => v / item.h * 100 + "%", last = item.rows[6];
      chips.forEach((c, n) => { const r = item.rows[n]; c.style.left = `calc(${X(r.x + r.w)} + 12px)`; c.style.top = Y(r.y + r.h / 2); });
      Object.assign(bad.style, { left: X(last.x - 9), width: X(last.w + 18), top: Y(last.y - 9), height: Y(last.h + 18) });
    };
    place(); near(sheet, () => setTimeout(pen.go, 300), 0, "0px 0px -52% 0px");   // the marks wait until the card has half the screen, however high it is
    wide.addEventListener("change", () => { item = lay(); pen.swap(item); place(); });
    sheet.querySelector("[data-again]").addEventListener("click", () => { [...chips, bad, ...end].forEach((e) => e.classList.remove("in")); total.textContent = 0; pen.again(); });
  }, .2);

  /* 4. The learner profile: no dial for pace here, so the three students get a value that says nothing about it. */
  const lab = $("[data-lab]"), QUIET = { fast: { pace: 60, memory: 56 }, unsure: { pace: 20 }, late: { pace: 60 } };
  lab?.addEventListener("change", (e) => {
    if (e.target.name !== "person") return;
    for (const [n, v] of Object.entries(QUIET[e.target.value])) lab.querySelector(`[name=${n}]`).value = v;
    e.target.dispatchEvent(new Event("input", { bubbles: true }));
  });

  /* 5. The five questions (quiz.js): three texts said more plainly, and "How sure are you?" can be seen from the start. */
  const quiz = $("[data-quiz]"), PLAIN = [
    ["What fits underneath?", "What’s the biggest thing that fits underneath?"],
    ["Sure and wrong: that’s the gap you can’t see on your own. Klera is built to help you find it.", "Sure, and wrong. In Practice mode, Klera asks how sure you are, so you can spot this before the exam."],
    ["Being unsure when you’re right costs time in an exam. Klera helps you see what you already know.", "In Practice mode, Klera asks how sure you are, then shows you what you already know."],
  ];
  if (quiz) {
    const tidy = () => {
      quiz.querySelectorAll("h3,.why").forEach((el) => { for (const [old, plain] of PLAIN) if (el.textContent.includes(old)) el.textContent = el.textContent.replace(old, plain); });
      const sure = quiz.querySelector(".sure"); if (sure) sure.inert = !sure.classList.contains("open");
    };
    new MutationObserver(tidy).observe(quiz, { childList: true });
    quiz.addEventListener("click", (e) => { if (e.target.closest(".answers")) quiz.querySelector(".sure").inert = false; });
  }

  /* 6. One line in Klera's own hand, large. */
  const hand = $("[data-hand]");
  if (hand) near(hand, async () => write(hand, structuredClone((await get(file("wall")))[0]), 1.2).go(), .6);
})();

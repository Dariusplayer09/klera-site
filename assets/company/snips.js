/* Two pieces of work in the app's own ink (assets/kit/ink, exported from the app): one with a line to find, one being marked.
   The marks and the mistake in the second are the question's own (aa-1.13-3 in the app's practice for IB maths AA HL). */
(() => {
  "use strict";
  const $ = (q) => document.querySelector(q), INK = { k: "#CC9400", s: "#171307" };
  const load = (name) => KleraInk.load(`/assets/kit/ink/${name}.json`);
  const near = (el, act) => new IntersectionObserver(([e], eye) => { if (e.isIntersecting) { eye.disconnect(); act(); } }, { threshold: .35 }).observe(el);
  /* Where a row lies, as a share of the whole piece. */
  const place = (el, item, row, pad = 9) => {
    const r = item.rows[row]; el.style.left = -pad / item.w * 100 + "%"; el.style.width = (r.w + pad * 2) / item.w * 100 + "%";
    el.style.top = (r.y - pad) / item.h * 100 + "%"; el.style.height = (r.h + pad * 2) / item.h * 100 + "%";
  };

  const trap = $("[data-trap]");
  if (trap) {
    const SET = [
      { file: "trap-power", say: "You divided by y, so multiply it back. And y is xˣ.", alt: "y = x to the x. ln y = x ln x. 1 over y times dy by dx = ln x + 1. dy by dx = ln x + 1." },
      { file: "trap-area", say: "1/x² shoots up to infinity at 0. You can’t integrate straight across it.", alt: "The integral of 1 over x squared from −1 to 1. = minus 1 over x, from −1 to 1. = −1 − 1. = −2." },
      { file: "trap-parts", say: "There’s an I on both sides. Bring it over, then halve.", alt: "I = the integral of e to the x sin x. I = e to the x sin x minus the integral of e to the x cos x. I = e to the x sin x − e to the x cos x − I. I = e to the x times (sin x − cos x) + C." },
    ];
    const head = trap.querySelector("[data-head]"), note = trap.querySelector("[data-note]"), page = trap.querySelector(".lines"), show = trap.querySelector("[data-show]"); let n = 0, player;
    async function start() {
      const one = SET[n], item = await load(one.file), last = item.rows.length - 1, wrong = item.wrong;
      const canvas = document.createElement("canvas"); canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", one.alt);
      page.style.setProperty("--w", item.w); page.style.setProperty("--h", item.h); page.replaceChildren(canvas);
      head.textContent = "One of these lines is wrong. Find it before Klera does."; note.textContent = ""; trap.classList.remove("found"); show.textContent = "Show me"; let over = false;
      player = new KleraInk.Player(canvas, item, { ink: INK, pad: 0, maxScale: 9 }); player.play({ rate: 3.2, to: item.rows[last - 1].to });
      const reveal = (mine) => {
        if (over) return; over = true; trap.classList.add("found"); page.querySelectorAll("button").forEach((b, i) => { b.disabled = true; b.className = i === wrong ? "wrong" : ""; });
        head.textContent = mine ? "You found it." : "This line."; note.textContent = one.say; show.textContent = "Try another";
        player.play({ rate: 2.2, from: item.rows[last - 1].to });
      };
      for (let i = 0; i < last; i++) {
        const b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", `Line ${i + 1}`); place(b, item, i);
        b.addEventListener("click", () => { if (i === wrong) reveal(true); else if (!over) { b.classList.remove("fine"); void b.offsetWidth; b.classList.add("fine"); head.textContent = i ? "That line is fine. Look again." : "That’s the question. Look further down."; } });
        page.append(b);
      }
      show.onclick = () => { if (!over) return reveal(false); n = (n + 1) % SET.length; start(); };
    }
    near(trap, start);
  }

  const marked = $("[data-marked]");
  if (marked) near(marked, async () => {
    const item = await load("half-angle"), page = marked.querySelector(".lines"), total = marked.querySelector("[data-total]"), note = marked.querySelector("[data-note]");
    const MARKS = [["M1", 0], ["M1", 1], ["A1", 2], ["M1", 3], ["A1", 4]], canvas = document.createElement("canvas");
    canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "Seven handwritten lines. The first five earn a mark each. The last says r = 2 cos(2π/3) = −1, and is marked wrong.");
    page.style.setProperty("--w", item.w); page.style.setProperty("--h", item.h); page.replaceChildren(canvas);
    const chips = MARKS.map(([text, row]) => { const c = document.createElement("span"), r = item.rows[row]; c.className = "chip"; c.textContent = text; c.style.left = `calc(${r.w / item.w * 100}% + 14px)`; c.style.top = (r.y + r.h / 2) / item.h * 100 + "%"; page.append(c); return c; });
    const bad = document.createElement("span"); bad.className = "bad"; place(bad, item, 6); page.append(bad);
    const player = new KleraInk.Player(canvas, item, { ink: INK, pad: 0, maxScale: 9 });
    const mark = () => {
      const quick = KleraInk.reduced(), wait = (ms, act) => (quick ? act() : setTimeout(act, ms));
      chips.forEach((c, i) => wait(500 + i * 420, () => { c.classList.add("in"); total.textContent = i + 1; }));
      wait(500 + 5 * 420 + 300, () => { bad.classList.add("in"); note.classList.add("in"); });
    };
    player.ondone = mark; player.play({ rate: 6 }); if (KleraInk.reduced()) mark();
  });
})();

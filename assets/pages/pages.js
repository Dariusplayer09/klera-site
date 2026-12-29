/* What the four pages share: Klera's ink. Her strokes come from the kit and ink.js draws them; this file only says which
   strokes, how large and when.

     <span class="ink" data-ink="words:your turn" style="--w:292;--h:80;--s:2"></span>     written once it is on the screen
     <span class="sign" data-ink="words:why?" data-pick="3,4" data-dot="0"></span>         some strokes, very large and pale;
                                                                                           data-dot names the one in yellow
     <h2 data-written="two students|one board">                                            its words in ink, when the file has
                                                                                           them; until then the type stays  */
(() => {
  "use strict";
  const $$ = (q) => [...document.querySelectorAll(q)];
  const folder = "/assets/kit/ink/";
  const INK = { k: "#CC9400", s: "#171307" }, SIGN = { k: "#FCF1C9", s: "#F0C444" };

  const get = async (name) => {
    const [file, key] = name.split(":"), data = await KleraInk.load(folder + file + ".json");
    return key ? data[key] : data;
  };

  /* Seen this large, the short straight lines between the exported points would show: round them off. */
  const round = (s) => {
    for (let n = 0; n < 2 && s.length > 9; n++) {
      const out = s.slice(0, 6);
      for (let i = 3; i < s.length - 3; i += 3) for (const q of [.25, .75]) for (let j = 0; j < 3; j++) out.push(s[i + j] * (1 - q) + s[i + 3 + j] * q);
      s = [...out, ...s.slice(-3)];
    }
    return s;
  };
  /* A few strokes as a piece of their own, starting at 0,0. */
  const cut = (item, pick, dot) => {
    const some = pick.split(",").map((n) => item.strokes[n]), of = (j) => some.flatMap((s) => s.filter((_, i) => i > 2 && i % 3 === j)), pen = Math.max(...of(2)) / 2 + 2;
    const x = Math.min(...of(0)) - pen, y = Math.min(...of(1)) - pen, last = some[some.length - 1];
    return {
      w: (Math.max(...of(0)) + pen - x) / 10, h: (Math.max(...of(1)) + pen - y) / 10, ms: last[1] + last[2] - some[0][1],
      rows: [{ who: "k" }, { who: "s" }],
      strokes: some.map((s, n) => round(s.map((v, i) => (i === 0 ? +(n === dot) : i === 1 ? v - some[0][1] : i === 2 ? v : i % 3 === 0 ? v - x : i % 3 === 1 ? v - y : v)))),
    };
  };

  async function write(el) {
    const sign = el.classList.contains("sign");
    let item = await get(el.dataset.ink);
    if (!item) return;
    if (el.dataset.pick) item = cut(item, el.dataset.pick, Number(el.dataset.dot ?? -1));
    if (sign) { el.style.setProperty("--w", item.w); el.style.setProperty("--h", item.h); }
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    el.querySelector("canvas")?.remove();
    el.append(canvas);
    new KleraInk.Player(canvas, item, { ink: sign ? SIGN : INK, pad: 0, maxScale: 99 }).play({ rate: sign ? 1.5 : 2.4 });
  }
  const eyes = new IntersectionObserver((all) => all.forEach((e) => {
    if (!e.isIntersecting) return;
    eyes.unobserve(e.target); setTimeout(() => write(e.target), Number(e.target.dataset.after ?? 0));
  }), { threshold: .25 });
  $$("[data-ink]").forEach((el) => eyes.observe(el));

  $$("[data-written]").forEach(async (el) => {
    const words = await KleraInk.load(folder + "words.json"), keys = el.dataset.written.split("|");
    if (!keys.every((k) => words[k])) return;
    const type = document.createElement("span");
    type.className = "alt"; type.append(...el.childNodes); el.append(type); el.classList.add("is-ink");
    for (const [i, key] of keys.entries()) {
      const line = document.createElement("span");
      line.className = "ink"; line.dataset.ink = "words:" + key; line.dataset.after = Number(el.dataset.after ?? 0) + i * 900;
      line.style.cssText = `--w:${words[key].w};--h:${words[key].h}`;
      el.append(line); eyes.observe(line);
    }
  });

  window.KleraPages = { write };
})();

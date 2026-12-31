/* "How sure are you?": five questions people answer quickly. It keeps nothing and sends nothing. */
(() => {
  "use strict";
  const box = document.querySelector("[data-quiz]"); if (!box) return;
  const ASK = [
    { q: "You drive somewhere at 30 km/h and come back the same way at 60 km/h. What’s your average speed?", a: ["45 km/h", "40 km/h", "It depends how far"], right: 1, why: "You spend twice as long on the slow half, so it counts twice." },
    { q: "f ′(2) = 0. What does the graph have at x = 2?", a: ["A maximum or a minimum", "A maximum", "You can’t tell yet"], right: 2, why: "(x − 2)³ is flat there too, and just keeps climbing." },
    { q: "You throw a ball straight up. What’s its acceleration at the very top?", a: ["Zero", "The same as on the way up", "It’s changing direction"], right: 1, why: "Only the speed is zero up there. Gravity never lets go." },
    { q: "A test is right 99% of the time. One person in 10,000 has the disease. You test positive. How likely is it that you have it?", a: ["About 99%", "About 50%", "About 1%"], right: 2, why: "In 10,000 people, about 100 healthy ones test positive too. Only one is ill." },
    { q: "A rope fits tightly round the Earth. You add one metre and lift it evenly, all the way round. What’s the biggest thing that fits underneath?", a: ["A hair", "A coin", "A coffee cup"], right: 2, why: "The gap is 1 ÷ 2π metres, about 16 cm. For a football or a planet." },
  ];
  const SURE = ["Not sure", "Fairly", "Sure"], el = (tag, name, text) => { const e = document.createElement(tag); if (name) e.className = name; if (text) e.textContent = text; return e; };
  let n = 0, log = [];
  const steps = () => { const s = el("ol", "steps5"); s.setAttribute("aria-label", `Question ${Math.min(n + 1, 5)} of 5`); ASK.forEach((_, i) => { const d = el("li"); if (log[i]) d.className = log[i].ok ? "ok" : "no"; else if (i === n) d.className = "now"; s.append(d); }); return s; };
  const show = (first, ...parts) => { box.replaceChildren(...parts); if (!first) box.querySelector("[tabindex='-1']")?.focus({ preventScroll: true }); };
  const title = (text, big) => { const t = el("h3", big ? "say" : "", text); t.tabIndex = -1; return t; };

  function ask(first) {
    const item = ASK[n], list = el("div", "answers"), sure = el("div", "sure"); let mine = -1;
    item.a.forEach((text, i) => {
      const b = el("button", "", text); b.type = "button";
      b.addEventListener("click", () => { mine = i; [...list.children].forEach((c, k) => c.setAttribute("aria-pressed", k === i)); sure.classList.add("open"); sure.inert = false; });
      b.setAttribute("aria-pressed", "false"); list.append(b);
    });
    sure.inert = true; sure.append(el("p", "", "How sure are you?"));   // it can be seen from the start, and used after an answer
    SURE.forEach((text, i) => { const b = el("button", "pill", text); b.type = "button"; b.addEventListener("click", () => mine >= 0 && tell(mine, i)); sure.append(b); });
    show(first, steps(), title(item.q), list, sure);
  }
  function tell(mine, sure) {
    const item = ASK[n], ok = mine === item.right; log[n] = { ok, sure };
    const head = title(ok ? (sure === 0 ? "Right. You knew more than you thought." : "Right.") : (sure === 2 ? "Not this time. And you were sure." : "Not this time."), true);
    const next = el("button", "pill yellow", n < 4 ? "Next question" : "See how well you know yourself"); next.type = "button";
    const row = steps(); n++; next.addEventListener("click", () => (n < 5 ? ask() : end()));
    show(false, row, head, el("p", "answer", item.a[item.right]), el("p", "why", item.why), next);
  }
  function end() {
    const sure = log.filter((l) => l.sure === 2), hit = sure.filter((l) => l.ok).length, all = log.filter((l) => l.ok).length, blind = sure.length - hit;
    const times = (k) => (k === 1 ? "once" : k === 2 ? "twice" : k + " times");
    const head = title(!sure.length ? `You got ${all} of 5, and were never sure.` : blind ? `You were sure ${times(sure.length)}, and right ${hit ? times(hit) : "never"}.` : `You were sure ${times(sure.length)}, and right every time.`, true);
    const chart = el("div", "sureness"); chart.setAttribute("role", "img");
    chart.setAttribute("aria-label", log.map((l, i) => `Question ${i + 1}: ${SURE[l.sure].toLowerCase()}, ${l.ok ? "right" : "wrong"}`).join(". "));
    [2, 1, 0].forEach((level) => { chart.append(el("span", "level", SURE[level])); log.forEach((l) => chart.append(el("i", l.sure !== level ? "" : l.ok ? "ok" : level === 2 ? "no blind" : "no"))); });
    const text = blind ? "Sure, and wrong. In Practice mode, Klera asks how sure you are, so you can spot this before the exam." : !sure.length ? "In Practice mode, Klera asks how sure you are, then shows you what you already know." : "You know what you know. Klera’s job is to keep it that way when it gets harder.";
    const again = el("button", "pill", "Try again"); again.type = "button"; again.addEventListener("click", () => { n = 0; log = []; ask(); });
    show(false, head, chart, el("p", "why", text), again);
  }
  ask(true);
})();

/* Support: type a word or two and the answer is on the screen. The questions are plain <details> in the page; this file
   moves the ones that fit to the top, opens the best and marks the words you typed. Nothing typed leaves the page.
   klera.tech/support/#photo opens one answer. */
(() => {
  "use strict";
  const $ = (q) => document.querySelector(q);
  const box = $("#q"), clear = $(".find button"), found = $("#found"), list = $("#found .list"), all = $("#all"), none = $("#found .none"), here = $("#found .here");
  const plain = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "");
  const words = (s) => plain(s).match(/[\p{L}\p{N}]+/gu) ?? [];
  const SKIP = new Set("a an the i im ive my me you your it its is are was be been to of on in at for and or with do does did how what where why when can cant could would should will wont doesnt dont not no isnt klera app please help get have has this that there up from so just get getting".split(" "));
  const VAGUE = new Set("work works working broken problem problems issue issues trouble something anything nothing use using".split(" "));   // counted only when they are all there is

  const items = [...document.querySelectorAll("details")].map((el, n) => {
    const place = document.createComment(el.id);
    el.before(place);
    return { el, n, place, title: words(el.querySelector("summary").textContent), more: words(el.dataset.words), text: words(el.querySelector(".a").textContent) };
  });

  /* The same word, its beginning, its plural, or one slip of the finger. */
  const near = (a, b) => {
    if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (a[i] === b[i] && i < a.length) i++;
    const x = a.slice(i), y = b.slice(i);
    return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
  };
  const fits = (typed, word) => {
    if (typed === word) return 1;
    if (word.startsWith(typed)) return typed.length > 2 ? .9 : .4;
    if (typed.length > 4 && word.length > 3 && typed.startsWith(word.slice(0, Math.max(4, word.length - 1)))) return .8;
    return near(typed, word) ? .6 : 0;
  };
  const best = (typed, bag) => bag.reduce((m, w) => Math.max(m, fits(typed, w)), 0);

  function search(text) {
    const said = words(text).filter((w) => !SKIP.has(w)), clear = said.filter((w) => !VAGUE.has(w)), typed = clear.length ? clear : said;
    const scored = items.map((it) => ({ it, score: typed.reduce((sum, w) => sum + Math.max(best(w, it.title) * 5, best(w, it.more) * 4, best(w, it.text) * 1.5), 0) }));
    const top = Math.max(...scored.map((s) => s.score));
    return { typed, hits: top < 1 ? [] : scored.filter((s) => s.score >= top * .55).sort((a, b) => b.score - a.score || a.it.n - b.it.n).slice(0, 5).map((s) => s.it) };
  }

  const home = () => items.forEach((it) => { if (it.el.parentNode === list) { it.place.after(it.el); it.el.open = false; } });
  const write = (el) => { if (!el.dataset.ink) { el.dataset.ink = el.dataset.later; KleraPages.write(el); } };

  function mark(typed) {
    if (!window.Highlight || !CSS.highlights) return;
    const ranges = [];
    const walk = document.createTreeWalker(list, NodeFilter.SHOW_TEXT);
    for (let node; (node = walk.nextNode());) for (const m of node.data.matchAll(/[\p{L}\p{N}’']+/gu)) {
      const w = plain(m[0]);
      if (typed.some((t) => t.length > 2 && fits(t, w) >= .6)) { const r = new Range(); r.setStart(node, m.index); r.setEnd(node, m.index + m[0].length); ranges.push(r); }
    }
    CSS.highlights.set("typed", new Highlight(...ranges));
  }

  function show() {
    const text = box.value.trim(), { typed, hits } = search(text), on = typed.join("").length > 1;
    clear.hidden = !box.value;
    home();
    found.hidden = !on; all.hidden = on;
    if (!on) { CSS.highlights?.delete("typed"); return; }
    hits.forEach((it, i) => { list.append(it.el); it.el.open = i === 0; });
    here.hidden = !hits.length; none.hidden = !!hits.length;
    $("#count").hidden = !hits.length;
    $("#count").textContent = hits.length === 1 ? "One answer" : `${hits.length} answers, the closest first`;
    $("#ask-us").href = `mailto:filip@klera.tech?subject=${encodeURIComponent("Klera support: " + text.slice(0, 80))}&body=${encodeURIComponent("My iPad: \nWhat I was doing: \nWhat happened: \n")}`;
    write(hits.length ? here : none.querySelector(".ink"));
    mark(typed);
  }
  box.addEventListener("input", show);
  $(".find").addEventListener("submit", (e) => { e.preventDefault(); box.blur(); });      // the keyboard goes, the answer stays
  $(".find").addEventListener("reset", () => setTimeout(() => { show(); box.focus(); }));

  const open = () => {
    const el = document.getElementById(location.hash.slice(1));
    if (el?.matches("details")) { box.value = ""; show(); el.open = true; el.scrollIntoView({ block: "start" }); }
  };
  addEventListener("hashchange", open);
  if (box.value) show(); else open();
})();

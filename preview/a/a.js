/* Version A. Loaded after the shared scripts, which find their parts by themselves. */
(() => {
  "use strict";
  /* A page is never blank: when a piece of work comes into view, its first lines are there already and the pen goes on.
     The marked answer is there in full, because it is about the marks. */
  if (window.KleraInk) {
    const play = KleraInk.Player.prototype.play;
    KleraInk.Player.prototype.play = function (how = {}) {
      const last = this.canvas.closest("[data-marked]") ? 6 : this.canvas.closest("[data-trap]") ? 1 : -1;
      if (last >= 0 && !this.t && how.from == null) this.t = this.item.rows[last].to;
      return play.call(this, how);
    };
  }

  /* "Find it before Klera does": when nobody has touched the lines for a while, Klera answers by itself, in gold. */
  const trap = document.querySelector("[data-trap]"), show = trap?.querySelector("[data-show]");
  if (show && !matchMedia("(prefers-reduced-motion:reduce)").matches) {
    let timer;
    const eye = new IntersectionObserver(([e]) => { clearTimeout(timer); if (e.intersectionRatio >= .6) timer = setTimeout(() => show.onclick && show.click(), 9000); }, { threshold: .6 });
    trap.addEventListener("click", () => { clearTimeout(timer); eye.disconnect(); }, { once: true });
    eye.observe(trap);
  }

  /* On a phone profile.js writes the last change under the shape. Here the list stands right under the students, so the caption stays. */
  const lab = document.querySelector("[data-lab]"), caption = lab?.querySelector("figcaption"), words = caption?.textContent;
  for (const kind of ["input", "change"]) lab?.addEventListener(kind, () => { caption.textContent = words; });

  /* Scrolling takes the AI away, so whoever comes to the button has not pressed it yet: it says what it gives back. */
  const give = document.querySelector(".fall figure button");
  if (give) {
    const name = () => { if (give.textContent === "Give it back") give.textContent = "Give the AI back"; };
    new MutationObserver(name).observe(give, { childList: true }); name();
  }
})();

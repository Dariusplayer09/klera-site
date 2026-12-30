/* The pins on the denim: the page shows their pictures, and the real ones take over once they are drawn. */
(() => {
  "use strict";
  if (!window.KleraPin) return;
  const eye = new IntersectionObserver((all) => all.forEach((e) => {
    if (!e.isIntersecting) return;
    eye.unobserve(e.target); KleraPin.mount(e.target, e.target.dataset.pinName);
  }), { rootMargin: "400px" });
  document.querySelectorAll("[data-pin-name]").forEach((c) => eye.observe(c));
})();

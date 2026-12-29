/* Small page behaviours for the student site: nav shadow, feature tabs, screenshot gallery,
   scroll reveal. Everything works without it; JS only adds polish. */
(() => {
  "use strict";
  const doc = document;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* App Store links: a link without a country sends everyone to the US store, so each visitor gets the store of their
     browser's region if Klera is in it; everybody else keeps the built-in UK link. Checked against Apple's lookup
     (itunes.apple.com/lookup?id=6826322672&country=in) on 2026-12-29: not in India, Brazil, Mexico, the Emirates, South
     Africa or Israel, among others. */
  const STORES = ("al at au ba be bg bn by ca ch cn cy cz de dk ee es fi fr gb gr hk hr hu id ie is it jp kr kz lk lt lu lv " +
    "md me mk mt my nl no nz ph pk pl pt ro rs ru se sg si sk th tr tw ua us vn").split(" ");
  const region = (navigator.languages || [navigator.language || ""])
    .map((l) => (l.split("-").slice(1).pop() || "").toLowerCase()).find((r) => STORES.includes(r));
  if (region) {
    doc.querySelectorAll("[data-store]").forEach((a) => {
      a.href = a.href.replace(/apps\.apple\.com\/[a-z]{2}\//, `apps.apple.com/${region}/`);
    });
  }

  /* Nav gets a hairline once the page scrolls. */
  const nav = doc.querySelector("[data-nav]");
  if (nav) {
    const logo = doc.querySelector(".home .logo-live"), dark = doc.querySelector(".tutor");
    const onScroll = () => {
      nav.classList.toggle("is-scrolled", scrollY > 8);
      nav.classList.toggle("is-past", !logo || logo.getBoundingClientRect().bottom < 60);
      const d = dark && dark.getBoundingClientRect();
      nav.classList.toggle("on-dark", !!d && d.top < 36 && d.bottom > 36);
    };
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* Feature tour: ARIA tabs with arrow-key support. */
  doc.querySelectorAll("[data-tour]").forEach((tour) => {
    const tabs = [...tour.querySelectorAll('[role="tab"]')];
    const select = (tab, focus) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute("aria-selected", on);
        t.tabIndex = on ? 0 : -1;
        doc.getElementById(t.getAttribute("aria-controls")).hidden = !on;
      });
      if (focus) tab.focus();
      tab.scrollIntoView({ block: "nearest", inline: "center", behavior: reduce ? "auto" : "smooth" });
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener("click", () => select(tab));
      tab.addEventListener("keydown", (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (e.key === "Home") { e.preventDefault(); select(tabs[0], true); }
        else if (e.key === "End") { e.preventDefault(); select(tabs[tabs.length - 1], true); }
        else if (step) { e.preventDefault(); select(tabs[(i + step + tabs.length) % tabs.length], true); }
      });
    });
  });

  /* A label round the hero iPad opens its feature, then the link scrolls down to it. */
  doc.querySelectorAll("[data-open]").forEach((a) => a.addEventListener("click", () => doc.getElementById(a.dataset.open).click()));

  /* "How is it going?": the same question, answered for someone nearly there, stuck or lost. */
  const mood = doc.querySelector("[data-mood]");
  if (mood) {
    const show = (animate) => {
      const now = mood.querySelector("input:checked").value;
      doc.querySelectorAll("[data-reply]").forEach((r) => {
        r.hidden = r.dataset.reply !== now;
        r.classList.toggle("is-new", animate && !r.hidden);
      });
    };
    mood.addEventListener("change", () => show(true));
    show(false);   // a reload can restore another choice
  }

  /* Phones: the share sheet (AirDrop, Messages) gets the link to the iPad; without one, email. */
  doc.querySelectorAll("[data-send]").forEach((a) => a.addEventListener("click", (e) => {
    if (!navigator.share) return;
    e.preventDefault();
    navigator.share({ title: "Klera for iPad", url: "https://klera.tech/" }).catch(() => {});
  }));

  /* Practice: whichever step is at the middle of the screen decides what the pinned iPad shows. */
  const walk = doc.querySelector("[data-walk]");
  if (walk) {
    const work = walk.querySelector(".walk-work");
    const steps = [...walk.querySelectorAll("li[data-view]")];
    const go = (li) => {
      steps.forEach((s) => s.classList.toggle("is-now", s === li));
      walk.dataset.at = li.dataset.view;
      const [x, y, k] = (li.dataset.focus || "0 0 1").split(" ").map(Number);
      // Bring the point to the middle, never past the picture's own edge.
      const shift = (f) => Math.min(0, Math.max(1 - k, 0.5 - f * k)) * 100;
      work.style.transform = `translate(${shift(x)}%, ${shift(y)}%) scale(${k})`;
    };
    walk.classList.add("is-live");
    go(steps[0]);
    // The last step whose top has passed the line, so a fast scroll or a jump can't skip one.
    const narrow = matchMedia("(max-width: 900px) and (min-height: 501px)");   // same test as the stacked layout in site.css
    let shown = steps[0], queued = false;
    const pick = () => {
      queued = false;
      const line = innerHeight * (narrow.matches ? 0.7 : 0.5);
      const li = steps.filter((s) => s.getBoundingClientRect().top < line).pop() || steps[0];
      if (li !== shown) go((shown = li));
    };
    const ask = () => { if (!queued) { queued = true; requestAnimationFrame(pick); } };
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    pick();
  }

  /* Gallery arrows scroll one screenshot at a time. */
  const gallery = doc.querySelector("[data-gallery]");
  if (gallery) {
    const by = (dir) => {
      const img = gallery.querySelector("img");
      const w = img ? img.getBoundingClientRect().width + 16 : 300;
      gallery.scrollBy({ left: dir * w, behavior: reduce ? "auto" : "smooth" });
    };
    doc.querySelector("[data-gallery-prev]")?.addEventListener("click", () => by(-1));
    doc.querySelector("[data-gallery-next]")?.addEventListener("click", () => by(1));
  }

  /* Reveal on scroll. */
  const items = doc.querySelectorAll("[data-reveal]");
  if (!reduce && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach((el) => io.observe(el));
  } else {
    items.forEach((el) => el.classList.add("is-in"));
  }
})();

/* Visit counting: PostHog web analytics in the same EU project as the app. Cookieless mode:
   nothing is stored on the visitor's device (no cookies, no localStorage, no banner needed);
   PostHog's server counts unique visitors from a daily-rotating hash instead.
   Only on klera.tech: a preview on somebody's own machine is not a visit. */
!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="capture identify alias people.set people.set_once set_config register register_once unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset isFeatureEnabled onFeatureFlags getFeatureFlag getFeatureFlagPayload reloadFeatureFlags group updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures getActiveMatchingSurveys getSurveys onSessionId".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
if (location.hostname === "klera.tech") posthog.init("phc_uv8cdYKR6kgUdsfa6PLBaxXtF83TcA2MPgnYj8TSNaYY", {
  api_host: "https://eu.i.posthog.com",
  cookieless_mode: "always",
  person_profiles: "never",
  autocapture: false,
  disable_session_recording: true,
  capture_pageview: true,
  capture_pageleave: true,
  ip: false,
  property_denylist: ["$ip"],
  loaded: (ph) => ph.register({ source: "website" }),
});

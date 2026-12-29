/* Getting Klera onto an iPad, from any page. Load it in <head>, without defer, so the right words show at once:

     <script src="/assets/qr.js"></script>   (only for a page with data-get-qr)
     <script src="/assets/get.js"></script>
     <script src="/assets/site.js" defer></script>   (the visitor's App Store country, and PostHog)

   It puts data-device="phone | ipad | desktop" on <html>, plus data-share (a share sheet exists), data-apple (an
   iPhone or iPad) and data-inapp (inside TikTok, Instagram and the like), for the page's CSS. Then:

     <a data-store="hero" href="https://apps.apple.com/gb/app/id6826322672">   counted, with the link's name
     <button data-get-send>       opens the share sheet with the link
     <button data-get-copy>       copies the link; its text becomes data-done for a moment
     <button data-get-show="id">  shows and hides the element with that id (the code)
     <span data-get-qr></span>    a QR code of the link
     <span data-get-address>      the link as text, without https://
     <main data-get-page>         only on /go/: counts the visit and sends an iPad on to the App Store

   A link is klera.tech/go/<name>. The events are site_link_open, site_get_app and site_send_to_ipad: the link's
   name and the kind of device, nothing about the person. They are sent only from klera.tech. */
(() => {
  "use strict";
  /* The number after pt= in a campaign link made in App Store Connect (Analytics, Campaigns). Apple shows no
     campaigns without it. Empty: the link goes without. */
  const PROVIDER_TOKEN = "";

  const doc = document, root = doc.documentElement, ua = navigator.userAgent;

  /* Safari on iPad says it is a Mac, but no Mac has a touch screen. An iPhone asked for the desktop site says the
     same, so the screen's short side decides (the smallest iPad has 744 points). */
  const touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  const small = Math.min(screen.width, screen.height) < 700;
  const device = /iPad/.test(ua) || (touchMac && !small) ? "ipad" : /iPhone|iPod|Android/.test(ua) || touchMac ? "phone" : "desktop";
  root.dataset.device = device;
  if (device === "ipad" || touchMac || /iPhone|iPod/.test(ua)) root.dataset.apple = "";
  if (/Instagram|FBAN|FBAV|musical_ly|BytedanceWebview|TikTok|trill/i.test(ua)) root.dataset.inapp = "";
  if (navigator.share) root.dataset.share = "";

  const name = (location.pathname.match(/^\/go\/([a-z0-9-]{2,30})\/?$/i) || [])[1]?.toLowerCase() || null;
  const address = "https://klera.tech/go/" + (name || "");

  /* Sent at once, by beacon, because the next thing that happens is often leaving the page. */
  const count = (event, props) => {
    if (location.hostname !== "klera.tech" || typeof window.posthog?.capture !== "function") return;
    window.posthog.capture(event, props, { send_instantly: true, transport: "sendBeacon" });
  };
  const gotApp = (place) => count("site_get_app", { link: name, device, place });
  const sent = (how) => count("site_send_to_ipad", { link: name, how });

  /* PostHog's own script comes over the network. A blocker may stop it, so nobody waits long. */
  const counting = () => new Promise((done) => {
    const started = Date.now();
    (function look() {
      if (location.hostname !== "klera.tech" || window.posthog?.__loaded || Date.now() - started > 1500) done();
      else setTimeout(look, 40);
    })();
  });

  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch {}
    const box = doc.createElement("textarea");
    box.value = text; box.readOnly = true;
    box.style.cssText = "position:fixed;top:0;opacity:0;font-size:16px";
    doc.body.append(box); box.select(); box.setSelectionRange(0, text.length);
    let worked = false;
    try { worked = doc.execCommand("copy"); } catch {}
    box.remove();
    return worked;
  };

  function start() {
    const all = (what) => doc.querySelectorAll(what);

    all("[data-store]").forEach((a) => {
      if (name) {
        const url = new URL(a.href);
        if (PROVIDER_TOKEN) url.searchParams.set("pt", PROVIDER_TOKEN);
        url.searchParams.set("ct", name.slice(0, 30));   // Apple's limit for a campaign name
        a.href = url.href;
      }
      a.addEventListener("click", () => gotApp(a.dataset.store || "page"));
    });

    all("[data-get-address]").forEach((el) => { el.textContent = address.replace("https://", "").replace(/\/$/, ""); });

    all("[data-get-qr]").forEach((el) => {
      const svg = window.kleraQR?.(address);
      if (!svg) return;
      el.innerHTML = svg;
      el.setAttribute("role", "img");
      el.setAttribute("aria-label", "QR code for " + address.replace("https://", ""));
    });

    const show = (button, on) => {
      doc.getElementById(button.dataset.getShow).hidden = !on;
      button.setAttribute("aria-expanded", on);
    };
    all("[data-get-show]").forEach((button) => {
      show(button, !navigator.share || "inapp" in root.dataset);
      button.addEventListener("click", () => {
        const on = button.getAttribute("aria-expanded") !== "true";
        show(button, on);
        if (on) sent("qr");
      });
    });

    /* Only the address is shared: with a text beside it, some apps send the text and drop the link. */
    all("[data-get-send]").forEach((button) => button.addEventListener("click", async () => {
      try {
        await navigator.share({ url: address });
        sent("share");
      } catch (error) {
        if (error?.name === "AbortError") return;   // they closed the sheet
        delete root.dataset.share;                  // no sheet here after all: the code and the copy button stay
        all("[data-get-show]").forEach((b) => show(b, true));
      }
    }));

    all("[data-get-copy]").forEach((button) => {
      const words = button.textContent;
      button.addEventListener("click", async () => {
        const worked = await copyText(address);
        if (worked) sent("copy");
        button.textContent = worked ? button.dataset.done || "Copied" : address.replace("https://", "");
        if (worked) setTimeout(() => { button.textContent = words; }, 2500);
      });
    });

    if (doc.querySelector("[data-get-page]")) open();
  }

  /* The /go/ page. Coming back from the App Store is not a new visit and must not throw anyone out again. */
  async function open() {
    if (performance.getEntriesByType("navigation")[0]?.type === "back_forward") { root.dataset.back = ""; return; }
    addEventListener("pageshow", (e) => { if (e.persisted) root.dataset.back = ""; });
    await counting();
    if (name) count("site_link_open", { link: name, device });
    if (device !== "ipad") return;
    const store = doc.querySelector("[data-get-page] [data-store]");
    gotApp("auto");
    setTimeout(() => { root.dataset.back = ""; location.href = store.href; }, 120);
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start);   // after site.js, which sets the country
  else start();
})();

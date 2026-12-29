/* Checks a page: errors, requests, overflow, names, headings, targets, contrast, wording, the App Store link, weight, main thread,
   reduced motion and JavaScript off. Plain Node (22 or later), no packages, under a minute a page. It only opens the page.
   node check.mjs <url> [--shots <dir>]     (--shots keeps the pictures the contrast check looks at)
   It shares the two browser places of shoot.mjs and waits its turn. Names other than 127.0.0.1 don't resolve in this browser.
   Contrast is measured on the painted page: one picture with the text, one with the text made transparent. A text counts at its
   best moment if it is only ever faded, else at its worst moment while fully shown. */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const [url, ...rest] = process.argv.slice(2);
if (!/^http:\/\/127\.0\.0\.1[:/]/.test(url ?? "")) { console.error("node check.mjs http://127.0.0.1:… [--shots <dir>]"); process.exit(2); }
const shots = rest.includes("--shots") ? rest[rest.indexOf("--shots") + 1] : null;
const STORE = "id6826322672", sleep = (ms) => new Promise((r) => setTimeout(r, ms));
if (shots) fs.mkdirSync(shots, { recursive: true });

/* ---- runs inside the page ---- */
function inPage(STORE) {
  const CONTROLS = "a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=slider],[role=link],[role=tab],[tabindex]:not([tabindex='-1'])";
  const cv = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const colours = new Map();
  const rgba = (c) => { if (!colours.has(c)) { cv.clearRect(0, 0, 1, 1); cv.fillStyle = "#000"; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); colours.set(c, [...cv.getImageData(0, 0, 1, 1).data]); } return colours.get(c); };
  const squash = (s) => s.replace(/\s+/g, " ").trim();
  const name = (el) => {
    const one = (e) => e.tagName.toLowerCase() + (e.id ? "#" + e.id : [...e.classList].slice(0, 2).map((c) => "." + c).join(""));
    const up = el.id ? null : el.parentElement?.closest("[id]"), t = squash(el.textContent || el.getAttribute("aria-label") || "").slice(0, 44);
    return (up && up !== document.documentElement ? one(up) + " " : "") + one(el) + (t ? ` "${t}"` : "");
  };
  const cut = (a, b) => ({ l: Math.max(a.l, b.l), t: Math.max(a.t, b.t), r: Math.min(a.r, b.r), b: Math.min(a.b, b.b) });
  const box = (r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom });
  let memo = new Map();
  // what the ancestors leave of an element: opacity and the rectangle they clip it to
  const seen = (el, page) => {
    if (!el || el.nodeType !== 1) return { o: 1, clip: page ? { l: -1e6, t: -1e6, r: 1e6, b: 1e7 } : { l: 0, t: 0, r: innerWidth, b: innerHeight } };
    if (memo.has(el)) return memo.get(el);
    const s = getComputedStyle(el), up = seen(el.parentElement, page);
    let clip = up.clip, o = up.o * s.opacity;
    if (s.display === "none") o = 0;
    if (/inset\(50%|circle\(0/.test(s.clipPath)) o = 0;
    if (el !== document.body && el !== document.documentElement && s.display !== "contents" && s.display !== "inline" && !(el instanceof SVGElement)) {
      const r = box(el.getBoundingClientRect());
      if (s.overflowX !== "visible") clip = { ...clip, l: Math.max(clip.l, r.l), r: Math.min(clip.r, r.r) };
      if (s.overflowY !== "visible") clip = { ...clip, t: Math.max(clip.t, r.t), b: Math.min(clip.b, r.b) };
    }
    const v = { o, clip, s }; memo.set(el, v); return v;
  };
  const texts = () => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), out = []; for (let n; (n = w.nextNode());) if (n.data.trim() && !n.parentElement.closest("script,style,noscript,template")) out.push(n); return out; };
  // every text node with some visible pixels; page = true: anywhere on the page, not only on screen
  const visible = (page = false) => { memo = new Map(); const out = [], rg = document.createRange();
    for (const n of texts()) { const p = n.parentElement, v = seen(p, page); if (v.o < .06 || v.s.visibility !== "visible") continue;
      rg.selectNodeContents(n); const rects = [...rg.getClientRects()].map((r) => cut(box(r), v.clip)).filter((r) => r.r - r.l > 3 && r.b - r.t > 4);
      if (rects.length) out.push({ n, p, v, rects }); } return out; };
  const hit = (el, x, y) => { const h = document.elementFromPoint(x, y); return !!h && (el.contains(h) || (h.closest("label")?.control === el)); };
  const onScreen = (el) => { const v = seen(el), r = cut(box(el.getBoundingClientRect()), v.clip); return v.o > .3 && v.s?.visibility === "visible" && r.r - r.l > 8 && r.b - r.t > 8 && hit(el, (r.l + r.r) / 2, (r.t + r.b) / 2) ? r : null; };
  window.__check = {
    tall: () => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
    go: (y) => scrollTo({ top: y, left: 0, behavior: "instant" }),
    store: () => { memo = new Map(); return [...document.querySelectorAll(`a[href*="${STORE}"]`)].some(onScreen); },
    step() {   // the cheap look, at every small step
      const e = document.documentElement; let wide = Math.max(e.scrollWidth, e.clientWidth, innerWidth), by = "", moved = 0;
      const y = scrollY; scrollTo({ left: 200, top: y, behavior: "instant" }); moved = scrollX; scrollTo({ left: 0, top: y, behavior: "instant" });
      if (moved > 1 || wide > screen.width + 1) { let far = 0; for (const el of document.body.querySelectorAll("*")) { const r = el.getBoundingClientRect(); if (r.right > far && r.width) { far = r.right; by = name(el) + " ends at " + Math.round(r.right); } } }
      const vis = visible(); return { y: Math.round(y), wide, moved, by, store: this.store(), seen: vis.map((t) => squash(t.n.data)) };
    },
    allSeen: () => visible(true).map((t) => squash(t.n.data)),
    look(phone) {   // the full look, where the page has come to rest
      const vis = visible(), text = vis.filter((t) => !t.p.closest("select,option")).map(({ n, p, v, rects }) => {
        const s = v.s, svg = p instanceof SVGElement, scale = p.offsetWidth ? p.getBoundingClientRect().width / p.offsetWidth : 1, px = parseFloat(s.fontSize) * (scale || 1);
        const fillText = s.webkitTextFillColor, c = rgba(svg ? s.fill : fillText || s.color);
        return { who: name(p), text: squash(n.data).slice(0, 60), c, o: v.o, px: Math.round(px * 10) / 10, big: px >= 24 || (px >= 18.66 && +s.fontWeight >= 700), off: !!p.closest(":disabled,[aria-disabled=true]"), clipText: s.webkitBackgroundClip === "text" || c[3] < 10, rects: rects.slice(0, 6) };
      });
      const small = [];
      if (phone) for (const el of document.querySelectorAll(CONTROLS)) { const r = onScreen(el); if (!r || el.disabled) continue;
        const f = el.getBoundingClientRect(), x = (r.l + r.r) / 2, y = (r.t + r.b) / 2; if (f.left < 0 || f.right > innerWidth || f.top < 0 || f.bottom > innerHeight) continue;
        const reach = (dx, dy) => { let i = 0; while (i < 23 && hit(el, x + dx * (i + 1), y + dy * (i + 1))) i++; return i; };   // the area that answers, padding and ::before included
        const w = Math.max(f.width, reach(-1, 0) + reach(1, 0) + 1), h = Math.max(f.height, reach(0, -1) + reach(0, 1) + 1);
        small.push({ who: name(el), w: Math.round(w), h: Math.round(h), inline: el.tagName === "A" && getComputedStyle(el).display === "inline" && squash(el.parentElement.textContent).length > squash(el.textContent).length + 12 }); }
      return { y: Math.round(scrollY), wide: innerWidth, text, small };
    },
    hide(on) { document.getElementById("__hide")?.remove(); if (on) { const s = document.createElement("style"); s.id = "__hide"; s.textContent = "*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important;caret-color:transparent!important;transition:none!important}svg text,svg tspan{fill:transparent!important}"; document.head.append(s); } },
    still() {   // what doesn't depend on the scroll position
      const heads = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter((h) => !h.closest("dialog:not([open]),[hidden]")).map((h) => [+h.tagName[1], squash(h.textContent).slice(0, 60)]);
      const alt = [...document.querySelectorAll("img:not([alt]),[role=img]:not([aria-label]):not([aria-labelledby]):not([alt]),canvas:not([aria-hidden=true]):not([aria-label]):not([aria-labelledby]),video:not([aria-label]):not([aria-hidden=true])")]
        .filter((e) => !e.closest("[aria-hidden=true]") && !e.parentElement.closest("[role=img][aria-label],button,a[href]") && !(e.matches("svg") && e.querySelector("title"))).map((e) => name(e) + (e.src || e.currentSrc ? " " + (e.src || e.currentSrc).split("/").pop() : ""));
      return { heads, alt };
    },
    words: () => [...texts().map((n) => [squash(n.data), name(n.parentElement)]), ...[...document.querySelectorAll("[alt],[aria-label],[title],[aria-valuetext],[placeholder]")].flatMap((e) => ["alt", "aria-label", "title", "aria-valuetext", "placeholder"].filter((a) => e.getAttribute(a)).map((a) => [e.getAttribute(a), name(e) + " @" + a])), [document.title, "title"], [document.querySelector("meta[name=description]")?.content ?? "", "meta description"]],
    openers: () => { memo = new Map(); return [...document.querySelectorAll("button,a[href^='#'],[aria-haspopup]")].filter((e) => { for (let p = e; p; p = p.parentElement) if (/fixed|sticky/.test(getComputedStyle(p).position)) return onScreen(e); return e.hasAttribute("aria-haspopup") && onScreen(e); }).slice(0, 6).map((e) => { const r = onScreen(e); return { who: name(e), x: (r.l + r.r) / 2, y: (r.t + r.b) / 2 }; }); },
    name,
  };
}
/* ---- runs in an empty helper tab: compares the two pictures ---- */
async function judge(a, b, texts, W) {
  const load = async (d) => { const i = await createImageBitmap(await (await fetch("data:image/jpeg;base64," + d)).blob()), c = new OffscreenCanvas(i.width, i.height).getContext("2d", { willReadFrequently: true }); c.drawImage(i, 0, 0); return { k: i.width / W, w: i.width, h: i.height, d: c.getImageData(0, 0, i.width, i.height).data }; };
  const A = await load(a), B = await load(b), lin = (v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), lum = (r, g, b) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
  const ratio = (p, q) => (Math.max(p, q) + .05) / (Math.min(p, q) + .05), hex = (c) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  return texts.map((t) => {
    const back = []; let painted = 0;
    for (const r of t.rects) { const x0 = Math.max(0, Math.ceil(r.l * A.k)), x1 = Math.min(A.w, Math.floor(r.r * A.k)), y0 = Math.max(0, Math.ceil(r.t * A.k)), y1 = Math.min(A.h, Math.floor(r.b * A.k)), st = Math.max(1, Math.floor((x1 - x0) / 160));
      for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += st) { const i = (y * A.w + x) * 4; if (Math.abs(A.d[i] - B.d[i]) + Math.abs(A.d[i + 1] - B.d[i + 1]) + Math.abs(A.d[i + 2] - B.d[i + 2]) > 36) painted++; if (!(y % 3)) back.push([B.d[i], B.d[i + 1], B.d[i + 2]]); } }
    if (t.clipText) return { skip: "gradient" };
    if (!back.length || painted < 6) return { skip: "covered" };
    const al = (t.c[3] / 255) * t.o, all = back.map((q) => { const f = [0, 1, 2].map((i) => t.c[i] * al + q[i] * (1 - al)); return [ratio(lum(...f), lum(...q)), f, q]; }).sort((p, q) => p[0] - q[0]);
    const need = t.big ? 3 : 4.5, lo = all[Math.floor(all.length * .1)], mid = all[all.length >> 1], hi = all[Math.floor(all.length * .9)];
    if (lo[0] < need && hi[0] >= need) return { skip: "mixed" };   // ink, a picture or a gradient behind it: some of it passes, some does not
    return { ratio: mid[0], need, fg: hex(mid[1]), bg: hex(mid[2]) };
  });
}

/* ---- the browser ---- */
let lock, chrome, home;
const locks = ["klera-shoot.lock", "klera-shoot-2.lock"].map((n) => path.join(os.tmpdir(), n));
const done = () => { chrome?.kill("SIGKILL"); chrome = null; if (home) for (let i = 0; i < 5; i++) try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); break; } catch {} if (lock) fs.rmSync(lock, { recursive: true, force: true }); lock = home = null; };
process.on("exit", done); for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => process.exit(1));
for (let i = 0; !lock; i++) {   // two browsers at a time, no more: this Mac has 8 GB
  for (const place of locks) {
    if (Date.now() - fs.statSync(place, { throwIfNoEntry: false })?.mtimeMs > 180000) fs.rmSync(place, { recursive: true, force: true });
    try { fs.mkdirSync(place); lock = place; break; } catch {}
  }
  if (!lock) { if (i > 900) throw new Error("waited too long for the browser"); await sleep(400); }
}
setTimeout(() => { console.error("gave up after 150 seconds"); process.exit(1); }, 150000).unref();
const began = Date.now(), port = 9800 + Math.floor(Math.random() * 190);
home = fs.mkdtempSync(path.join(os.tmpdir(), "klera-check-"));
chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${home}`, "--hide-scrollbars", "--no-first-run", "--mute-audio",
  "--use-angle=metal", "--disable-background-networking", "--disable-component-update", "--disable-renderer-backgrounding", "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows",
  "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1", "about:blank"], { stdio: "ignore" });
let info; for (let i = 0; i < 80 && !info; i++) { await sleep(150); info = await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.json()).catch(() => null); }
const ws = new WebSocket(info.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const waiting = new Map(), ears = new Map();
ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { waiting.get(m.id)?.(m); waiting.delete(m.id); } else ears.get(m.sessionId)?.(m.method, m.params); };
const call = (sessionId, method, params = {}) => new Promise((r) => { waiting.set(++id, (m) => r(m.result ?? { error: m.error })); ws.send(JSON.stringify({ id, method, params, sessionId })); });

async function tab({ W, H, phone, reduced, noScript, blank }) {
  const { browserContextId } = await call(undefined, "Target.createBrowserContext"), { targetId } = await call(undefined, "Target.createTarget", { url: "about:blank", browserContextId, width: W ?? 800, height: H ?? 600 });
  const { sessionId } = await call(undefined, "Target.attachToTarget", { targetId, flatten: true }), send = (m, p) => call(sessionId, m, p);
  const t = { send, W, H, phone, errors: new Map(), failed: new Set(), outside: new Set(), bytes: new Map(), urls: new Map() };
  const err = (s) => t.errors.set(s.slice(0, 260), (t.errors.get(s.slice(0, 260)) ?? 0) + 1);
  ears.set(sessionId, (m, p) => {
    if (m === "Runtime.exceptionThrown") err(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text);
    if (m === "Runtime.consoleAPICalled" && p.type === "error") err(p.args.map((a) => a.value ?? a.description).join(" "));
    if (m === "Log.entryAdded" && p.entry.level === "error" && p.entry.source !== "network") err(p.entry.text);
    if (m === "Network.requestWillBeSent") { const u = p.request.url; t.urls.set(p.requestId, u); if (/^(https?|wss?):/.test(u) && new URL(u).hostname !== "127.0.0.1") t.outside.add(u); }
    if (m === "Network.responseReceived" && p.response.status >= 400) t.failed.add(`${p.response.status} ${p.response.url}`);
    if (m === "Network.loadingFailed" && !p.canceled && p.errorText !== "net::ERR_ABORTED") t.failed.add(`${p.errorText} ${t.urls.get(p.requestId)}`);
    if (m === "Network.dataReceived") { const b = t.bytes.get(p.requestId) ?? [0, 0]; b[0] += p.encodedDataLength; t.bytes.set(p.requestId, b); }
    if (m === "Network.loadingFinished") { const b = t.bytes.get(p.requestId) ?? [0, 0]; b[1] = p.encodedDataLength; t.bytes.set(p.requestId, b); }
  });
  t.js = async (code) => { const r = await send("Runtime.evaluate", { expression: code, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error("in the page: " + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)); return r.result?.value; };
  t.kb = () => { let n = 0; for (const b of t.bytes.values()) n += Math.max(...b); return Math.round(n / 1024); };
  if (blank) return t;
  await Promise.all(["Page.enable", "Runtime.enable", "Network.enable", "Log.enable", "Performance.enable", "DOM.enable"].map((m) => send(m)));
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: phone ? 2 : 1, mobile: !!phone });
  if (phone) await send("Emulation.setTouchEmulationEnabled", { enabled: true });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: reduced ? "reduce" : "no-preference" }] });
  if (noScript) await send("Emulation.setScriptExecutionDisabled", { value: true });
  await send("Page.navigate", { url }); await sleep(2200);
  await t.js(`(${inPage})(${JSON.stringify(STORE)})`); t.tall = await t.js("__check.tall()"); t.first = t.kb();
  return t;
}
const metrics = async (t) => Object.fromEntries((await t.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
const busy = (a, b) => { const s = b.Timestamp - a.Timestamp, pc = (k) => Math.round(((b[k] - a[k]) / s) * 100); return { all: pc("TaskDuration"), script: pc("ScriptDuration"), style: pc("RecalcStyleDuration") + pc("LayoutDuration") }; };

async function scrolling(t) {   // a finger or wheel moving at 1300 px a second, in five places down the page
  const out = []; await t.js("window.__long=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>__long.push(Math.round(e.duration)))).observe({type:'longtask'})");
  for (let i = 0; i < 5; i++) {
    const y = Math.round((t.tall - t.H) * [0, .22, .45, .68, .88][i]); await t.js(`__check.go(${y})`); await sleep(250); await t.js("__long.length=0");
    const a = await metrics(t); await t.send("Input.synthesizeScrollGesture", { x: t.W / 2, y: t.H / 2, yDistance: -1500, speed: 1300, gestureSourceType: t.phone ? "touch" : "mouse", preventFling: true });
    out.push({ y, moved: Math.round((await t.js("scrollY")) - y), ...busy(a, await metrics(t)), long: Math.max(0, ...(await t.js("__long"))) });
  } return out;
}
async function resting(t) { const out = []; for (const f of [0, .3, .62]) { const y = Math.round((t.tall - t.H) * f); await t.js(`__check.go(${y})`); await sleep(2300); const a = await metrics(t); await sleep(700); out.push({ y, ...busy(a, await metrics(t)) }); } return out; }
const picture = async (t) => (await t.send("Page.captureScreenshot", { format: "jpeg", quality: 92 })).data;

const ROLES = new Set(["button", "link", "slider", "textbox", "searchbox", "combobox", "checkbox", "radio", "switch", "tab", "menuitem", "spinbutton", "listbox"]);
async function walk(t, helper, full) {
  const r = { steps: [], text: new Map(), small: new Map(), nameless: new Set(), skipped: { gradient: new Set(), mixed: new Set(), covered: new Set() }, words: new Map() }, end = t.tall - t.H, n = Math.min(full ? 96 : 60, Math.max(4, Math.ceil(end / (t.H * .22)))), rest = Math.max(1, Math.ceil(n / 24));
  for (let i = 0; i <= n; i++) {
    await t.js(`__check.go(${Math.round((end * i) / n)})`); await sleep(full ? 45 : 60);
    if (full && i % rest === 0) {
      await sleep(380); const l = await t.js(`__check.look(${!!t.phone})`), a = await picture(t); await t.js("__check.hide(true)"); const b = await picture(t); await t.js("__check.hide(false)");
      if (shots) fs.writeFileSync(path.join(shots, `${t.W}-${String(l.y).padStart(6, "0")}.jpg`), Buffer.from(a, "base64"));
      const v = await helper.js(`(${judge})(${JSON.stringify(a)},${JSON.stringify(b)},${JSON.stringify(l.text)},${l.wide})`);
      l.text.forEach((x, k) => { const q = v[k], key = x.who + "|" + x.text; if (q.skip) { r.skipped[q.skip].add(key); return; } if (x.off) return;
        const old = r.text.get(key), now = { ...x, ...q, y: l.y, solid: x.o > .95 }; if (!old || (now.solid && !old.solid) || (now.solid === old.solid && (now.solid ? now.ratio < old.ratio : now.ratio > old.ratio))) r.text.set(key, now); });
      for (const s of l.small) { const o = r.small.get(s.who); if (!o || Math.min(s.w, s.h) > Math.min(o.w, o.h)) r.small.set(s.who, { ...s, y: l.y }); }
      for (const x of (await t.send("Accessibility.getFullAXTree")).nodes ?? []) if (!x.ignored && ROLES.has(x.role?.value) && !x.name?.value?.trim()) { const { object } = await t.send("DOM.resolveNode", { backendNodeId: x.backendDOMNodeId }); if (object) r.nameless.add(x.role.value + " " + (await t.send("Runtime.callFunctionOn", { objectId: object.objectId, functionDeclaration: "function(){return __check.name(this)}", returnByValue: true })).result?.value); }
      for (const [w, who] of await t.js("__check.words()")) if (!r.words.has(w)) r.words.set(w, who);
    }
    r.steps.push(await t.js("__check.step()"));
  }
  Object.assign(r, await t.js("__check.still()"));
  if (full) {   // no link on screen somewhere: does one tap on something fixed there bring it?
    r.without = r.steps.filter((s) => !s.store).map((s) => s.y); const tried = new Map(); r.far = [];
    for (const y of r.without.filter((_, i, a) => i % Math.ceil(a.length / 6) === 0)) {
      await t.js(`__check.go(${y})`); await sleep(300); let ok = "";
      for (const o of await t.js("__check.openers()")) { if (!tried.has(o.who)) { for (const type of ["mousePressed", "mouseReleased"]) await t.send("Input.dispatchMouseEvent", { type, x: o.x, y: o.y, button: "left", clickCount: 1 }); await sleep(900); tried.set(o.who, await t.js("__check.store()"));
          for (const type of ["keyDown", "keyUp"]) await t.send("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 }); await t.js(`__check.go(${y})`); await sleep(200); }
        if (tried.get(o.who)) { ok = o.who; break; } }
      if (ok) r.by = ok; else r.far.push(y);
    }
  }
  return r;
}

/* ---- the run ---- */
const helper = await tab({ blank: true }), sizes = [{ W: 1440, H: 900 }, { W: 390, H: 844, phone: true }], pages = [], load = os.loadavg()[0].toFixed(1);
for (const s of sizes) { const t = await tab(s); t.scroll = await scrolling(t); pages.push(t); }   // one at a time: this is a measurement
const rests = await Promise.all(pages.map(resting)); pages.forEach((t, i) => (t.rest = rests[i]));
const plain = [{ W: 1440, H: 900, reduced: true }, { W: 390, H: 844, phone: true, reduced: true }, { W: 1440, H: 900, noScript: true }, { W: 390, H: 844, phone: true, noScript: true }];
const [a, b, ...others] = await Promise.all([...pages.map((t) => walk(t, helper, true)), ...plain.map(async (o) => { const t = await tab(o); const r = o.noScript ? { steps: [{ seen: await t.js("__check.allSeen()"), wide: await t.js("document.documentElement.scrollWidth") }] } : await walk(t, helper, false); return { ...o, r, t }; })]);

/* ---- the report ---- */
const say = console.log, list = (title, items, max = 14) => { say(`  ${items.length ? "!!" : "ok"} ${title}${items.length ? `: ${items.length}` : ""}`); items.slice(0, max).forEach((x) => say(`       ${x}`)); if (items.length > max) say(`       … ${items.length - max} more`); };
const bare = (s) => s.replace(/\s+/g, "").toLowerCase(), RULES = [["en or em dash", /[–—]/], ["exclamation mark", /!/], ["banned word", /supercharg|unlock|seamless|elevat|AI[- ]powered/i], ["not allowed by the brief", /past papers?|\bfriends\b|learner profile|remembers|notices|openai|elevenlabs|trusted by/i], ["emoji", /(?![©®™↔-↪])\p{Extended_Pictographic}/u]];
say(`${url}   load average ${load}, ${Math.round((Date.now() - began) / 1000)} s`);
[a, b].forEach((r, i) => {
  const t = pages[i]; say(`\n== ${t.W}x${t.H}   ${t.tall} px tall, ${(t.tall / t.H).toFixed(1)} screens`);
  list("console errors", [...t.errors].map(([k, n]) => (n > 1 ? `${n}x ` : "") + k)); list("failed requests", [...t.failed]); list("requests that leave 127.0.0.1", [...t.outside]);
  const wide = r.steps.filter((s) => s.moved > 1 || s.wide > t.W + 1); list("sideways overflow", wide.map((s) => `at ${s.y}: page is ${s.wide} wide, moves ${s.moved} px. ${s.by}`), 5);
  list("pictures without a text", r.alt);
  const h = r.heads, ones = h.filter((x) => x[0] === 1), odd = [];
  if (ones.length !== 1) odd.push(`${ones.length} h1: ${ones.map((x) => `"${x[1]}"`).join(", ")}`); if (h[0]?.[0] !== 1) odd.push(`starts with h${h[0]?.[0]} "${h[0]?.[1]}"`);
  h.forEach((x, k) => k && x[0] > h[k - 1][0] + 1 && odd.push(`h${h[k - 1][0]} then h${x[0]} "${x[1]}"`)); list(`headings (${h.length})`, odd);
  list("controls without a name", [...r.nameless]);
  if (t.phone) { const s = [...r.small.values()].filter((x) => x.w < 43.5 || x.h < 43.5).sort((p, q) => Math.min(p.w, p.h) - Math.min(q.w, q.h)); list(`targets under 44x44 (of ${r.small.size} seen)`, s.map((x) => `${x.w}x${x.h} ${x.who}${x.inline ? " (link inside a sentence)" : ""}, at ${x.y}`), 24); }
  const low = [...r.text.values()].filter((x) => x.ratio < x.need - .005).sort((p, q) => p.ratio - q.ratio); list(`contrast (${r.text.size} texts judged)`, low.map((x) => `${x.ratio.toFixed(2)} (needs ${x.need}) ${x.fg} on ${x.bg}, ${x.px}px${x.solid ? "" : `, at ${Math.round(x.o * 100)}% opacity at its clearest`}: ${x.who} <${x.text}>, at ${x.y}`), 24);
  const left = (k) => [...r.skipped[k]].filter((x) => !r.text.has(x)); say(`     not judged: ${left("mixed").length} over ink, a picture or a gradient, ${left("gradient").length} filled with a gradient, ${left("covered").length} never found painted`); left("mixed").slice(0, 6).forEach((x) => say(`       mixed: ${x}`));
  list("wording", [...r.words].flatMap(([w, who]) => RULES.filter(([, re]) => re.test(w)).map(([n, re]) => { const at = w.search(re); return `${n}: "${w.slice(Math.max(0, at - 25), at + 30)}" in ${who.slice(0, 90)}`; })), 20);
  say(`  ${r.far.length ? "!!" : "ok"} App Store link: on screen at ${r.steps.length - r.without.length} of ${r.steps.length} positions${r.without.length ? `; missing at ${r.without.slice(0, 12).join(", ")}${r.without.length > 12 ? " …" : ""}` : ""}${r.by ? `; one tap away through ${r.by}` : ""}${r.far.length ? `; NOT one tap away at ${r.far.join(", ")}` : ""}`);
  const files = [...t.bytes].map(([k, v]) => [Math.round(Math.max(...v) / 1024), t.urls.get(k)?.split("/").slice(-2).join("/")]).sort((p, q) => q[0] - p[0]); say(`     transferred: ${t.first} KB to open, ${t.kb()} KB after the whole page (as this server sends it, not compressed). Biggest: ${files.slice(0, 5).map((f) => `${f[1]} ${f[0]}`).join(", ")}`);
  const mean = (l) => Math.round(l.reduce((s, x) => s + x.all, 0) / l.length); say(`     main thread, scrolling: ${mean(t.scroll)}% busy. ${t.scroll.map((s) => `at ${s.y} ${s.all}% (script ${s.script}, style+layout ${s.style}${s.long ? `, longest task ${s.long} ms` : ""}${s.moved < 200 ? `, moved only ${s.moved} px` : ""})`).join("; ")}`);
  say(`     main thread, 2.3 s after scrolling: ${mean(t.rest)}% busy. ${t.rest.map((s) => `at ${s.y} ${s.all}%`).join("; ")}`);
});
for (const o of others) {
  const base = o.phone ? b : a, all = new Set(o.r.steps.flatMap((s) => s.seen)), got = bare([...all].join("")), lost = [...new Set(base.steps.flatMap((s) => s.seen))].filter((s) => /\p{L}{3}/u.test(s) && !got.includes(bare(s)));
  say(`\n== ${o.W}x${o.H}, ${o.noScript ? "JavaScript off" : "reduced motion"}   ${all.size} texts seen, ${o.t.tall} px tall`); list("words seen normally but not here", lost.map((s) => `"${s.slice(0, 100)}"`), 40);
  if (o.r.steps.some((s) => s.wide > o.W + 1)) say(`  !! sideways overflow: ${Math.max(...o.r.steps.map((s) => s.wide))} px wide`); if (o.t.errors.size) list("console errors", [...o.t.errors.keys()]);
}
say(`\n${Math.round((Date.now() - began) / 1000)} s`); ws.close(); process.exit(0);

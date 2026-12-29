/* Pictures of a page in real time (animations run). Two at a time on this Mac: it waits its turn.
   node shoot.mjs <url> <outdir> [--size 1440x900] [--at 0,900,1800 | --every 900] [--wait 1500] [--js "code run before the first picture"] [--touch] [--iphone] [--reduced]
   Prints console errors, the page's height, and any sideways overflow. */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const [url, out, ...rest] = process.argv.slice(2);
const opt = (n, d) => { const i = rest.indexOf("--" + n); return i < 0 ? d : rest[i + 1]; };
const [W, H] = opt("size", "1440x900").split("x").map(Number), wait = Number(opt("wait", 1500));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lock;   // two browsers at a time, no more: this Mac has 8 GB
for (let i = 0; !lock; i++) {
  for (const n of ["klera-shoot.lock", "klera-shoot-2.lock"]) {
    const place = path.join(os.tmpdir(), n);
    if (Date.now() - fs.statSync(place, { throwIfNoEntry: false })?.mtimeMs > 180000) fs.rmSync(place, { recursive: true, force: true });
    try { fs.mkdirSync(place); lock = place; break; } catch {}
  }
  if (!lock) { if (i > 600) throw new Error("waited too long for the browser"); await sleep(400); }
}
const home = fs.mkdtempSync(path.join(os.tmpdir(), "klera-shoot-")), port = 9400 + Math.floor(Math.random() * 400);
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${home}`,
  "--hide-scrollbars", "--no-first-run", "--mute-audio", "--use-angle=metal", `--window-size=${W},${H}`, "about:blank"], { stdio: "ignore" });
try {
  let page;
  for (let i = 0; i < 60 && !page; i++) { await sleep(250); page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === "page")).catch(() => null); }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let id = 0; const waiting = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { waiting.get(m.id)?.(m.result ?? m.error); waiting.delete(m.id); }
    if (m.method === "Runtime.exceptionThrown") console.log("ERROR", m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
    if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(m.params.type)) console.log(m.params.type, m.params.args.map((a) => a.value ?? a.description).join(" "));
    if (m.method === "Network.responseReceived" && m.params.response.status >= 400) console.log("MISSING", m.params.response.status, m.params.response.url);
  };
  const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (code) => (await send("Runtime.evaluate", { expression: code, awaitPromise: true, returnByValue: true }))?.result?.value;
  await send("Page.enable"); await send("Runtime.enable"); await send("Network.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: rest.includes("--touch") });
  if (rest.includes("--touch")) await send("Emulation.setTouchEmulationEnabled", { enabled: true });
  if (rest.includes("--iphone")) await send("Emulation.setUserAgentOverride", { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1", platform: "iPhone" });
  if (rest.includes("--reduced")) await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await send("Page.navigate", { url }); await sleep(2500);
  if (opt("js")) await js(opt("js"));
  const tall = await js("document.documentElement.scrollHeight"), wide = await js("document.documentElement.scrollWidth");
  console.log(`height ${tall}${wide > W ? `, SIDEWAYS OVERFLOW ${wide} > ${W}` : ""}`);
  const every = Number(opt("every", 0));
  const spots = every ? Array.from({ length: Math.min(40, Math.ceil(tall / every)) }, (_, i) => i * every) : opt("at", "0").split(",").map(Number);
  fs.mkdirSync(out, { recursive: true });
  let y = 0;
  for (const spot of spots) {   // scrolled in steps, as a hand does: scroll scenes get every frame
    const n = Math.max(1, Math.ceil(Math.abs(spot - y) / 120));
    for (let i = 1; i <= n; i++) { await js(`window.scrollTo({top:${y + ((spot - y) * i) / n},behavior:"instant"})`); await sleep(16); }
    y = spot; await sleep(wait);
    const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 82 });
    const file = path.join(out, `${W}-${String(spot).padStart(6, "0")}.jpg`); fs.writeFileSync(file, Buffer.from(data, "base64")); console.log(file);
  }
  ws.close();
} finally { chrome.kill("SIGKILL"); await sleep(300); fs.rmSync(home, { recursive: true, force: true }); fs.rmSync(lock, { recursive: true, force: true }); }

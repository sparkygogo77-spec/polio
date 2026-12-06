// 🎬 MOBMOVE2: one headless sandbox run (mammoth vs croc): phases seen, the landing, frame times.
//   node --import ../shared/pw-args.mjs tests/mobmove2-live.mjs http://localhost:3437
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { readBoard, seedBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3354").replace(/\/$/, "");
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const SHOTS = process.env.SHOTS ?? "";
const { check, done } = checker();
const browser = await chromium.launch();
const watchdog = setTimeout(() => { console.log("watchdog"); void browser.close(); process.exit(1); }, 1_500_000);
const errors = [];
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
page.on("pageerror", (e) => errors.push(e.message));
await page.route("http://127.0.0.1:47821/**", async (route) => {
  try {
    const r = await fetch(route.request().url(), { headers: { Origin: "https://polio-two.vercel.app" } });
    await route.fulfill({ status: r.status, headers: { "content-type": r.headers.get("content-type") ?? "application/octet-stream", "access-control-allow-origin": "*" }, body: Buffer.from(await r.arrayBuffer()) });
  } catch { await route.abort(); }
});
await page.goto(`${BASE}/api/version`, { waitUntil: "load", timeout: 300_000 });
await seedBoard(page, readBoard("pst"));
await page.evaluate(() => { try { localStorage.removeItem("polio.sandbox.sizes.v1"); localStorage.removeItem("polio.sandbox.v1"); } catch { /* fresh */ } });
await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
await page.evaluate(() => window.__home?.leave?.());
await page.waitForFunction(() => !!window.__floatModels?.view, null, { timeout: 300_000 });
await page.waitForTimeout(1500);

const take = (name, path) => ({ name, url: H + encodeURIComponent(path), ext: "glb" });
const F = (fn, ...a) => page.evaluate(([f, a]) => window.__floatModels[f](...a), [fn, a]);
const id = await F("sandbox", [take("croc_r1_t1", "creatures/croc/croc_r1_t1.glb"), take("mammoth_r1_t1", "creatures/mammoth/mammoth_r1_t1.glb"), take("spiderlegs_orb_weaver", "creatures/spider/legs/spiderlegs_orb_weaver.glb")]);
const st = await page.waitForFunction((i) => { const s = window.__floatModels.sandboxState(i); return s && s.guests.length === 2 && s.mainAt ? s : null; }, id, { timeout: 300_000, polling: 1000 }).then((h) => h.jsonValue());
const [mam, prey] = st.guests.map((g) => g.id);
await F("matchup", id, [mam], [prey]);
console.log("start", JSON.stringify((await F("fightState", id)).fighters.map((f) => [f.id.slice(0, 10), f.r, f.at])));
await page.evaluate(() => { const g = (window.__ft = []); let last = performance.now(); const f = (n) => { g.push(n - last); last = n; requestAnimationFrame(f); }; requestAnimationFrame(f); });
const seen = new Set(), log = new Set(); let land = null;
for (let i = 0; i < 2000 && !land; i++) {
  const s = await F("fightState", id);
  for (const f of s.fighters) if (f.id !== "main") seen.add((f.id === mam ? "mammoth:" : "prey:") + f.phase);
  land = s.events.find((e) => e.kind === "land");
  for (const e of s.events) if (["hit","land","whiff","death"].includes(e.kind)) { const k = e.kind + " " + (e.from === mam ? "mammoth" : "prey") + " t" + e.t + (e.launch ? " launch " + JSON.stringify(e.launch) : ""); if (!log.has(k)) { log.add(k); console.log(k); } }
  await page.waitForTimeout(400);
}
const ft = (await page.evaluate(() => window.__ft)).sort((a, b) => a - b);
console.log("phases", [...seen].join(" "));
console.log("land", JSON.stringify(land));
console.log("frames", ft.length, "median ms", ft[ft.length >> 1]?.toFixed(0), "p95", ft[Math.floor(ft.length * 0.95)]?.toFixed(0));
console.log("page errors", errors.slice(0, 3).join(" | ") || "none");
clearTimeout(watchdog); await browser.close();

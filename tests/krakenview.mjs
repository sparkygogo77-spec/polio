#!/usr/bin/env node
/**
 * 🐙 KRAKENVIEW: THE KRAKEN SHOWS IN THE MODEL VIEW, NOT JUST SKY (J, 1 Dec 2026: "I can't see anything in the kraken one").
 *
 * Why it was empty: the kraken's lane never finished its .glb (Blender's NLA-track export ran over an hour), so the
 * model view only had the .blend, and the Helper's own Blender export of it gives up after 5 minutes: purple sky.
 *
 *   1. (no server) the Helper opens a .blend through the .glb its lane exported when a card beside it names both
 *      (projects.ts madeGlbOf): a temp folder with and without the card, and the real kraken folder when it is there;
 *   2. every kraken take (.glb under LanternLive creatures/kraken, read through the running Helper) opens in /models
 *      and fills the view: the model's pixels (off the sky's row colour) cover at least 8% of the canvas;
 *   3. no page errors.
 *
 * Red on base: madeGlbOf is missing, and there is no kraken .glb to open. Green once the kraken is exported.
 *
 *   npx next dev --webpack -p 3330
 *   node tests/krakenview.mjs http://localhost:3330
 *
 * Covers: helper/server/projects.ts, helper/server/server.ts, src/features/models/viewer.ts
 */
import { chromium } from "playwright-core";
import { mkdtempSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer, get as httpGet } from "node:http";

const URL_BASE = (process.argv[2] ?? "http://localhost:3330").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const ORIGIN = "https://polio-two.vercel.app";
const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok === true);
  console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`);
};

/* 1. The Helper's choice, with no server. */
const projects = await import(pathToFileURL(join(process.cwd(), "helper", "server", "projects.ts")).href).catch((e) => ({ err: e }));
const made = projects.madeGlbOf;
check("the Helper can find a .blend's exported .glb", typeof made === "function", typeof made === "function" ? "" : "madeGlbOf missing");
if (typeof made === "function") {
  const dir = mkdtempSync(join(tmpdir(), "krakenview-"));
  writeFileSync(join(dir, "1391_beast_t2_look.blend"), "BLENDER");
  check("no card: Blender exports it as before", made(join(dir, "1391_beast_t2_look.blend")) === null);
  writeFileSync(join(dir, "beast_t2.card.json"), JSON.stringify({ model: "beast_t2", glb: "beast_t2.glb", blend: "1391_beast_t2_look.blend" }));
  check("a card but its .glb not there yet: Blender exports it as before", made(join(dir, "1391_beast_t2_look.blend")) === null);
  writeFileSync(join(dir, "beast_t2.glb"), "glTF");
  check("a card and its .glb: the .blend opens that .glb", made(join(dir, "1391_beast_t2_look.blend")) === join(dir, "beast_t2.glb"));
  writeFileSync(join(dir, "other.blend"), "BLENDER");
  check("a .blend no card names is left alone", made(join(dir, "other.blend")) === null);
  rmSync(dir, { recursive: true, force: true });
  const real = join(homedir(), "Documents", "LanternLive", "creatures", "kraken", "1391_kraken_t2_lantern_abyss.blend");
  if (existsSync(real)) check("J's kraken .blend opens the kraken's exported .glb", /kraken_t2\.glb$/.test(made(real) ?? ""), made(real) ?? "none");
}

/* 2. Every kraken take in the model view. */
const list = await fetch(`${HELPER}/projects/models`, { headers: { origin: ORIGIN } }).then((r) => r.json()).catch(() => null);
const takes = [];
for (const p of list?.projects ?? []) for (const g of p.groups ?? []) for (const m of g.models ?? []) {
  const want = (process.env.KRAKENVIEW_PATHS ?? "").split(",").filter(Boolean);
  if (want.length ? want.includes(m.path) : /^creatures\/kraken\/[^/]+\.glb$/i.test(m.path) && !/^env_/i.test(m.name)) takes.push({ project: p.id, ...m });
}
check("the Helper lists kraken takes (.glb)", takes.length > 0, takes.map((t) => t.name).join(", ") || (list ? "none" : "Helper not running"));

const AT = process.env.PLAYWRIGHT_CHROMIUM;
/* The Helper answers only the live site's origin: a small relay here asks with that origin and streams the answer
   back (Playwright's route.fetch buffers the 84 MB kraken and crashes the page; route.continue cannot set Origin). */
const relay = createServer((req, res) => {
  const up = httpGet(`${HELPER}${req.url}`, { headers: { origin: ORIGIN } }, (r) => {
    res.writeHead(r.statusCode ?? 502, { ...r.headers, "access-control-allow-origin": "*" });
    r.pipe(res);
  });
  up.on("error", () => { res.writeHead(502); res.end(); });
});
await new Promise((ok) => relay.listen(0, "127.0.0.1", ok));
const RELAY = `http://127.0.0.1:${relay.address().port}`;
const browser = await chromium.launch({ args: ["--disable-gpu", "--use-angle=swiftshader", "--in-process-gpu"], ...(AT ? { executablePath: AT } : {}) });
const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e.message ?? e)));
const shots = process.env.KRAKENVIEW_SHOTS;
for (const t of takes) {
  const url = `${RELAY}/projects/model?project=${encodeURIComponent(t.project)}&path=${encodeURIComponent(t.path)}`;
  await page.goto(`${URL_BASE}/models?model=${encodeURIComponent(url)}&name=${encodeURIComponent(t.name)}`, { waitUntil: "domcontentloaded", timeout: 180_000 });
  const opened = await page.waitForFunction(() => (window.__polioModels?.model().meshes ?? 0) > 0, null, { timeout: 300_000 }).then(() => true, () => false);
  if (!opened) { check(`${t.name}: opens`, false, "no meshes after 5 min"); continue; }
  const clip = await page.evaluate(() => { const n = window.__polioModels.only?.() ?? null; window.__polioModels.hold(0); return n; });
  await page.waitForTimeout(1500);
  const fill = await page.evaluate(async () => {
    const src = window.__polioModels.still();
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement("canvas"); c.width = 320; c.height = Math.round(320 * img.height / img.width);
    const x = c.getContext("2d"); x.drawImage(img, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let hit = 0;
    for (let y = 0; y < c.height; y++) {
      /* The sky is the row's colour at both edges (a vertical gradient): the model is what differs from it. */
      const row = (i) => [d[(y * c.width + i) * 4], d[(y * c.width + i) * 4 + 1], d[(y * c.width + i) * 4 + 2]];
      const a = row(0), b = row(c.width - 1);
      for (let i = 0; i < c.width; i++) {
        const p = row(i);
        const off = Math.min(Math.abs(p[0] - a[0]) + Math.abs(p[1] - a[1]) + Math.abs(p[2] - a[2]), Math.abs(p[0] - b[0]) + Math.abs(p[1] - b[1]) + Math.abs(p[2] - b[2]));
        if (off > 24) hit++;
      }
    }
    return { fill: hit / (c.width * c.height), meshes: window.__polioModels.model().meshes, cam: window.__polioModels.camera() };
  });
  if (shots) await page.screenshot({ path: join(shots, `${t.name}.png`) }).catch((e) => console.log("shot", e.message));
  check(`${t.name}: the kraken fills the view`, fill.fill >= 0.08, `${clip ?? "no clip"}: ${(fill.fill * 100).toFixed(1)}% of the view, ${fill.meshes} meshes, ${Math.round(fill.cam.distance ?? 0)} away`);
}
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
relay.close();
const ok = results.every(Boolean);
console.log(`\n${results.filter(Boolean).length}/${results.length} ${ok ? "green" : "RED"}`);
process.exit(ok ? 0 : 1);

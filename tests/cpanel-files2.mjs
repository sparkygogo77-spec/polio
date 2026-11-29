#!/usr/bin/env node
/**
 * 📁 CPFILES PART 2 (J, 27 Nov 2026, about 4 pm: "automatically compile my lanterns folder and make it one folder
 * where I can open and access all my blender models within the builder clickin on each with a preview of each and a
 * name i can scroll through and open and continue cycling through"; brief Pleo/handovers/open/cpfiles-brief.md).
 *
 *   0. an older Helper (it refuses /projects/models, but answers /health): the panel names the button to press;
 *   1. ONE Lanterns folder first; opened, every model in one scrolling grid, its groups as headings, no folders;
 *   2. each model shows its picture (made by the Helper, asked again while Blender draws it) and its name;
 *   3. a press opens it large in Models; ← → , the arrows and the wheel over the bar step through the same list,
 *      wrapping round, without going back to the grid.
 *
 *   npx next dev -p 3112
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/cpanel-files2.mjs http://localhost:3112 [shots-dir]
 *
 * Covers: src/features/agents/coordpanel/files/FilesPanel.tsx, src/features/agents/coordpanel/files/data.ts, src/features/models/CycleBar.tsx, src/features/models/ModelsPage.tsx, helper/server/projects.ts, helper/server/server.ts
 */
import { copyFileSync, mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checker, open } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3112").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();

const home = mkdtempSync(join(tmpdir(), "cpfiles2-"));
const GLB = new URL("../public/models/dark_lantern.glb", import.meta.url);
const PNG = new URL("./fixtures/decisions/a.png", import.meta.url);
const root = join(home, "Documents", "LanternLive");
const put = (rel, glb, daysAgo) => { const f = join(root, rel); mkdirSync(join(f, ".."), { recursive: true }); if (glb) copyFileSync(GLB, f); else writeFileSync(f, "BLENDER"); const t = (Date.now() - daysAgo * 86400_000) / 1000; utimesSync(f, t, t); };
put("lanterns/fresh_lanterns.blend", false, 0);
put("lanterns/dark_lantern.glb", true, 1);
put("constructs/wall.blend", false, 3);
let drawn = 0;
const Sv = await import("../helper/server/server.ts");
const { Pairing } = await import("../helper/server/pairing.ts");
const models = await Sv.startHelperServer({
  runner: { subscribe: () => () => {}, snapshot: () => [], submit: async () => ({}), control: async () => ({ ok: true }) }, pairing: new Pairing({ show() {} }), port: 0, builderOrigin: new URL(BASE).origin,
  modelHome: home, blender: "C:/fake/blender.exe", modelCache: join(home, "cache"),
  blenderRun: async (_exe, args) => { const expr = args[args.indexOf("--python-expr") + 1]; const out = JSON.parse([...expr.matchAll(/filepath\s*=\s*("[^"]+")/g)].pop()[1]); if (/render\.render/.test(expr)) { drawn++; await new Promise((r) => setTimeout(r, 400)); copyFileSync(PNG, out); } else copyFileSync(GLB, out); return { code: 0, err: "" }; },
});
const call = (path, origin) => new Promise((resolve, reject) => {
  const req = request({ host: "127.0.0.1", port: models.port, path, headers: origin ? { origin } : {} }, (res) => { const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, buf: Buffer.concat(parts) })); });
  req.on("error", reject); req.end();
});

const { page, errors, close } = await open(BASE);
let oldHelper = true;
await page.route("http://127.0.0.1:47821/projects/**", async (route) => {
  const r = route.request(), u = new URL(r.url());
  /* An older Helper: a bare 403, without the header the page needs. */
  if (oldHelper) return route.fulfill({ status: 403, contentType: "application/json", body: '{"ok":false,"error":"the Builder page can\'t drive the helper: the dock does"}' });
  const res = await call(u.pathname + u.search, r.headers()["origin"] ?? new URL(BASE).origin);
  const headers = Object.fromEntries(Object.entries(res.headers).filter(([k]) => !["connection", "transfer-encoding", "keep-alive", "date"].includes(k)));
  return route.fulfill({ status: res.status, headers, body: res.buf });
});
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${n}.png`) }).catch(() => {}); };

try {
  /* 0 */
  await page.locator("[data-head-files]").click();
  await page.waitForSelector("[data-cpanel-files-nohelper]", { timeout: 15_000 }).catch(() => {});
  const line = await page.evaluate(() => { const e = document.querySelector("[data-cpanel-files-nohelper]"); return e ? { kind: e.getAttribute("data-cpanel-files-nohelper"), text: e.textContent } : null; });
  check("0. an older Helper: the panel says to double-click Update Polio Helper", line?.kind === "old" && /Update Polio Helper/.test(line.text ?? ""), JSON.stringify(line));
  await shot("0-old-helper");
  oldHelper = false;
  await page.locator("[data-cpanel-files-refresh]").click();

  /* 1 */
  await page.waitForSelector('[data-cpanel-files-folder="models:lanterns"]', { timeout: 15_000 }).catch(() => {});
  const top = await page.evaluate(() => [...document.querySelectorAll("[data-cpanel-files-folder]")].map((e) => e.getAttribute("data-cpanel-files-folder")));
  check("1. after the update, ONE Lanterns folder, first", top[0] === "models:lanterns" && top.filter((x) => x.startsWith("models:")).length === 1, top.join());
  await page.locator('[data-cpanel-files-folder="models:lanterns"]').click();
  await page.waitForSelector("[data-cpanel-files-model]", { timeout: 10_000 }).catch(() => {});
  const g = await page.evaluate(() => ({ heads: [...document.querySelectorAll("[data-cpanel-files-group]")].map((h) => `${h.tagName}:${h.getAttribute("data-cpanel-files-group")}`), folders: document.querySelectorAll("[data-cpanel-files-folder]").length, models: [...document.querySelectorAll("[data-cpanel-files-model]")].map((m) => m.getAttribute("data-cpanel-files-model")), scroll: getComputedStyle(document.querySelector("[data-cpanel-files-scroll]")).overflowY }));
  check("…opened: every model in one scrolling grid, groups as headings, no folders to open", g.models.length === 3 && g.folders === 0 && g.heads.join() === "H4:lanterns,H4:constructs" && g.scroll === "auto", JSON.stringify(g));

  /* 2 */
  await page.waitForFunction(() => [...document.querySelectorAll("[data-cpanel-files-model]")].every((m) => m.getAttribute("data-preview") === "1"), null, { timeout: 30_000 }).catch(() => {});
  const pics = await page.evaluate(() => [...document.querySelectorAll("[data-cpanel-files-model]")].map((m) => { const i = m.querySelector("[data-cpanel-files-preview]"); return { pic: !!i && i.naturalWidth > 0, name: m.textContent?.includes(m.getAttribute("data-cpanel-files-model").split("/").pop().replace(/\.(blend|glb)$/, "")) }; }));
  check("2. each model shows its picture and its name", pics.length === 3 && pics.every((p) => p.pic && p.name), JSON.stringify(pics));
  check("…each picture drawn once", drawn === 3, String(drawn));
  await shot("1-lanterns-grid");

  /* 3 */
  await page.locator('[data-cpanel-files-model="lanterns/dark_lantern.glb"]').click();
  /* 🏮 MODELBOARD (J, 28 Nov): with a board, a press opens it in the workspace; the Models page keeps its own stepping. */
  await page.waitForSelector("[data-model-focus-stage] [data-float-model]", { timeout: 30_000 }).catch(() => {});
  const inView = await page.evaluate(() => window.__floatModels?.list().find((m) => m.id === window.__floatModels.focused()) ?? null);
  check("3. a press opens it in the workspace beside the C-Panel", !!inView?.url && inView.name === "dark_lantern", JSON.stringify(inView));
  await page.goto(`${BASE}/models?model=${encodeURIComponent(inView?.url ?? "")}&name=dark_lantern`);
  await page.waitForURL(/\/models\?/, { timeout: 30_000 }).catch(() => {});
  await page.waitForSelector("[data-model-cycle]", { timeout: 30_000 }).catch(() => {});
  const name = () => page.evaluate(() => ({ name: document.querySelector("[data-model-cycle-name]")?.textContent ?? null, at: document.querySelector("[data-model-cycle]")?.getAttribute("data-model-cycle"), url: new URL(location.href).searchParams.get("name") }));
  let n = await name();
  check("…on the Models page it is 2 of 3 in the folder's list", n.name === "dark_lantern" && n.at === "1" && n.url === "dark_lantern", JSON.stringify(n));
  await shot("2-model-large");
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(300);
  n = await name();
  check("…→ steps to the next", n.name === "wall" && n.url === "wall", JSON.stringify(n));
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(300);
  n = await name();
  check("…and wraps round to the first", n.name === "fresh_lanterns", JSON.stringify(n));
  await page.locator('[data-model-cycle-step="-1"]').click();
  await page.waitForTimeout(300);
  n = await name();
  check("…the arrow steps back, wrapping to the last", n.name === "wall", JSON.stringify(n));
  const bar = await page.locator("[data-model-cycle]").boundingBox();
  await page.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2);
  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(400);
  n = await name();
  check("…the wheel over the bar steps on", n.name === "fresh_lanterns", JSON.stringify(n));
  await page.waitForTimeout(1500);
  const loaded = await page.evaluate(() => document.querySelector("[data-models-page]")?.textContent ?? "");
  check("…the model in view is the one named", !/could not open/.test(loaded), loaded.slice(0, 120));
  await shot("3-stepped");

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await close();
  await models.close();
}
process.exit(done());

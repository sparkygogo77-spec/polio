#!/usr/bin/env node
/**
 * 📁 CPFILES PART 3: THE LANTERNS GRID AS J SAW IT BROKEN (27 Nov, picture handovers/open/markup/2026-11-27/
 * c33-lanterns-grid-broken.webp: every tile squashed to one line, words over the next tile, no pictures, each model
 * twice). His Helper answered the folders but not the pictures. At the C-Panel's width (560 px), with 30 models:
 *
 *   1. every tile keeps its full size: a square picture box, the name under it, the file line under that, no tile
 *      over another, whether or not a picture comes;
 *   2. one tile per model: a .blend and a .glb of the same name are one tile that opens the .glb and saves the .blend;
 *   3. a Helper without pictures: one plain line, "Update Polio Helper for pictures", and the tiles stop asking;
 *   4. the order logic (node).
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/cpanel-files3.mjs http://localhost:3112 [shots-dir]
 *
 * Covers: src/features/agents/coordpanel/files/FilesPanel.tsx, src/features/agents/coordpanel/files/folders.ts, src/features/agents/coordpanel/files/data.ts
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

/* 4 */
{
  const F = await import("../src/features/agents/coordpanel/files/folders.ts");
  const one = F.onePerModel([
    { name: "titanic", path: "constructs/titanic.glb", ext: "glb", size: 1, at: 10 },
    { name: "titanic", path: "constructs/titanic.blend", ext: "blend", size: 1, at: 20 },
    { name: "titanic", path: "constructs/old/titanic.blend", ext: "blend", size: 1, at: 5 },
    { name: "wall", path: "constructs/wall.blend", ext: "blend", size: 1, at: 30 },
  ]);
  check("4. a .blend and a .glb of one name in one folder are one model; another folder's is its own", one.length === 3 && one[1].path === "constructs/titanic.glb" && one[1].blendPath === "constructs/titanic.blend" && one[1].both && one[1].at === 20 && one[0].name === "wall" && !one[0].both, JSON.stringify(one));
}

const home = mkdtempSync(join(tmpdir(), "cpfiles3-"));
const GLB = new URL("../public/models/dark_lantern.glb", import.meta.url);
const root = join(home, "Documents", "LanternLive");
const put = (rel, glb, daysAgo) => { const f = join(root, rel); mkdirSync(join(f, ".."), { recursive: true }); if (glb) copyFileSync(GLB, f); else writeFileSync(f, "BLENDER"); const t = (Date.now() - daysAgo * 86400_000) / 1000; utimesSync(f, t, t); };
put("constructs/952_titanic_detail.glb", true, 45);
put("constructs/952_titanic_detail.blend", false, 45);
for (let i = 0; i < 28; i++) put(`${i < 14 ? "constructs" : "trials"}/model_with_a_longish_name_${i}.blend`, false, 40 + i);
const Sv = await import("../helper/server/server.ts");
const { Pairing } = await import("../helper/server/pairing.ts");
const models = await Sv.startHelperServer({
  runner: { subscribe: () => () => {}, snapshot: () => [], submit: async () => ({}), control: async () => ({ ok: true }) }, pairing: new Pairing({ show() {} }), port: 0, builderOrigin: new URL(BASE).origin,
  modelHome: home, blender: "C:/fake/blender.exe", modelCache: join(home, "cache"), blenderRun: async () => ({ code: 1, err: "not here" }),
});
const call = (path, origin) => new Promise((resolve, reject) => {
  const req = request({ host: "127.0.0.1", port: models.port, path, headers: origin ? { origin } : {} }, (res) => { const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, buf: Buffer.concat(parts) })); });
  req.on("error", reject); req.end();
});

const { page, errors, close } = await open(BASE);
let previewAsks = 0;
await page.route("http://127.0.0.1:47821/projects/**", async (route) => {
  const r = route.request(), u = new URL(r.url());
  /* J's Helper (f3323f6): the folders yes, the pictures no (a bare 403 without the page's header). */
  if (u.pathname === "/projects/preview") { previewAsks++; return route.fulfill({ status: 403, contentType: "application/json", body: '{"ok":false}' }); }
  const res = await call(u.pathname + u.search, r.headers()["origin"] ?? new URL(BASE).origin);
  const headers = Object.fromEntries(Object.entries(res.headers).filter(([k]) => !["connection", "transfer-encoding", "keep-alive", "date"].includes(k)));
  return route.fulfill({ status: res.status, headers, body: res.buf });
});
/* The C-Panel at J's width. */
await page.evaluate(() => { localStorage.setItem("polio.agents.leftWidth.fit", "560"); });
await page.reload();
await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 }).catch(() => {});
await page.waitForTimeout(1200);
if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
await page.waitForSelector("[data-head-files]", { timeout: 60_000 }).catch(() => {});
await page.waitForTimeout(1500);

try {
  const w = await page.evaluate(() => Math.round(document.querySelector("[data-agents-left]")?.getBoundingClientRect().width ?? 0));
  check("the C-Panel is about 560 px wide", Math.abs(w - 560) < 12, String(w));
  await page.locator("[data-head-files]").click();
  await page.locator('[data-cpanel-files-folder="models:lanterns"]').click({ timeout: 15_000 });
  await page.waitForSelector("[data-cpanel-files-model]", { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(1500);

  /* 2 */
  const tiles = await page.evaluate(() => [...document.querySelectorAll("[data-cpanel-files-model]")].map((t) => ({ path: t.getAttribute("data-cpanel-files-model"), blend: t.querySelector("[data-cpanel-files-blend]")?.getAttribute("href") ?? "", text: t.textContent ?? "" })));
  const titanic = tiles.filter((t) => t.text.includes("952_titanic_detail"));
  check("2. one tile per model: 29 tiles for 30 files", tiles.length === 29, String(tiles.length));
  check("…the pair is one tile that opens the .glb and saves the .blend", titanic.length === 1 && titanic[0].path === "constructs/952_titanic_detail.glb" && decodeURIComponent(titanic[0].blend).includes("952_titanic_detail.blend") && /\.glb.*\+.*\.blend/.test(titanic[0].text), JSON.stringify(titanic));

  /* 1 */
  const geo = await page.evaluate(() => {
    const ts = [...document.querySelectorAll("[data-cpanel-files-model]")];
    const boxes = ts.map((t) => { const r = t.getBoundingClientRect(), p = t.querySelector("[data-cpanel-files-picbox]").getBoundingClientRect(), n = [...t.children].find((c) => c.tagName === "SPAN" && !c.hasAttribute("data-cpanel-files-picbox") && !c.className.includes("absolute")); const nr = n?.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, w: r.width, h: r.height, pw: p.width, ph: p.height, pbottom: p.bottom, ntop: nr?.top ?? 0 }; });
    let overlap = 0;
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlap++; }
    const s = document.querySelector("[data-cpanel-files-scroll]");
    return { overlap, square: boxes.every((b) => b.pw > 100 && Math.abs(b.pw - b.ph) < 2), tall: boxes.every((b) => b.h > b.pw + 25), nameUnder: boxes.every((b) => b.ntop >= b.pbottom - 1), scrolls: s.scrollHeight > s.clientHeight + 50, sample: boxes[0] };
  });
  check("1. no tile over another", geo.overlap === 0, String(geo.overlap));
  check("…each keeps a square picture box with its name under it, with no picture", geo.square && geo.tall && geo.nameUnder, JSON.stringify(geo.sample));
  check("…and the grid scrolls inside the panel", geo.scrolls);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "lanterns-560.png") }).catch(() => {});

  /* 3 */
  const line = await page.evaluate(() => document.querySelector("[data-cpanel-files-nopictures]")?.textContent ?? null);
  check("3. one plain line: Update Polio Helper for pictures", /^Update Polio Helper for pictures/.test(line ?? ""), String(line));
  const asked = previewAsks;
  await page.locator("[data-cpanel-files-scroll]").evaluate((e) => { e.scrollTop = e.scrollHeight; });
  await page.waitForTimeout(1500);
  check("…and the tiles stop asking for pictures", previewAsks === asked && asked <= 12, `${asked} then ${previewAsks}`);

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await close();
  await models.close();
}
process.exit(done());

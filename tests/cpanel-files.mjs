#!/usr/bin/env node
/**
 * 📁 CPFILES: YOUR PROJECT FOLDERS AND BLENDER MODELS INSIDE THE C-PANEL (J, 27 Nov 2026; brief
 * Pleo/handovers/open/cpfiles-brief.md).
 *
 *   1. the C-Panel's head has one blue Files folder; the old folders that listed a build's chats are gone (part 5);
 *   2. it opens in the C-Panel itself, in place of the chats: the board stays in view, nothing opens to its right;
 *   3. folders only at the top, model projects first (Lanterns); a press opens every model, groups as headings;
 *   4. a tile's float button puts a .blend beside the page from the Helper's .glb; a drag drops one where let go;
 *      each model has a way back to .blend;
 *   5. × brings the chats back;
 *   6. Focus's cycler is in the C-Panel, not the toolbar: in the colour of the piece's project, its middle opens
 *      every piece J has brought in, grouped by project, newest first; × closes one; the order logic (node);
 *   (part 5, the whole-screen manager: no press of J's opens it; agents/store.ts pressSidePanel, builds/dock/BuildsDock.tsx.)
 *
 *   npx next dev -p 3112
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/cpanel-files.mjs http://localhost:3112 [shots-dir]
 *
 * Covers: src/features/agents/coordpanel/files/FilesPanel.tsx, src/features/agents/coordpanel/files/data.ts, src/features/agents/coordpanel/files/store.ts, src/features/agents/coordpanel/cycler/Cycler.tsx, src/features/agents/coordpanel/cycler/opened.ts, src/features/agents/inbox/HeadButtons.tsx, src/features/agents/AgentsManager.tsx, src/features/agents/store.ts, src/features/models/float/FloatModels.tsx, src/features/studio/page/toolbar.tsx, helper/server/projects.ts
 */
import { copyFileSync, mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { boxOf, checker, open } from "./header-lib.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3112").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { check, done } = checker();

/* ---- 6b: the list's order, without a browser ---- */
{
  const O = await import("../src/features/agents/coordpanel/cycler/opened.ts");
  const g = O.grouped([{ build: "a", piece: "1", name: "A1", at: 10 }, { build: "b", piece: "2", name: "B2", at: 30 }, { build: "a", piece: "3", name: "A3", at: 20 }], (b) => (b === "a" ? "proj-a" : "proj-b"));
  check("6. the dropdown's order: the project with the newest piece first, newest first in each", g.map((x) => `${x.project}:${x.items.map((i) => i.name).join("+")}`).join(" ") === "proj-b:B2 proj-a:A3+A1", JSON.stringify(g));
  const D = await import("../src/features/agents/coordpanel/files/folders.ts");
  const f = D.projectFolders([{ id: "s1", name: "Sol", updatedAt: 1 }, { id: "i1", name: "Panel", updatedAt: 2, kind: "interface", group: "g1" }], [{ id: "g1", name: "Lantern UI", madeAt: 1 }], { ok: true, blender: true, projects: [{ id: "lanterns", name: "Lanterns", count: 3, groups: [] }] });
  check("3. the folders' order: model projects, then projects, then builds in none by kind", f.map((x) => `${x.name}:${x.count}`).join() === "Lanterns:3,Lantern UI:1,Sites:1", f.map((x) => x.name).join());
  check("…each project keeps one colour", D.colourOf("g1") === D.colourOf("g1") && /^#[0-9a-f]{6}$/.test(D.colourOf("g1")));
}

/* ---- the stand-in Helper's model folders: Lanterns with a .blend and a .glb (Blender stands in: it copies a real .glb) ---- */
const home = mkdtempSync(join(tmpdir(), "cpfiles-ui-"));
const GLB = new URL("../public/models/dark_lantern.glb", import.meta.url);
const PNG = new URL("./fixtures/decisions/a.png", import.meta.url);
const root = join(home, "Documents", "LanternLive");
mkdirSync(join(root, "lanterns"), { recursive: true }); mkdirSync(join(root, "constructs"), { recursive: true });
writeFileSync(join(root, "lanterns", "fresh_lanterns.blend"), "BLENDER");
copyFileSync(GLB, join(root, "lanterns", "dark_lantern.glb"));
writeFileSync(join(root, "constructs", "wall.blend"), "BLENDER");
{ const old = (Date.now() - 2 * 86400_000) / 1000; utimesSync(join(root, "constructs", "wall.blend"), old, old); }
const runs = [];
const Sv = await import("../helper/server/server.ts");
const { Pairing } = await import("../helper/server/pairing.ts");
const models = await Sv.startHelperServer({
  runner: { subscribe: () => () => {}, snapshot: () => [], submit: async () => ({}), control: async () => ({ ok: true }) }, pairing: new Pairing({ show() {} }), port: 0, builderOrigin: new URL(BASE).origin,
  modelHome: home, blender: "C:/fake/blender.exe", modelCache: join(home, "cache"),
  blenderRun: async (_exe, args) => { const expr = args[args.indexOf("--python-expr") + 1]; const out = JSON.parse([...expr.matchAll(/filepath\s*=\s*("[^"]+")/g)].pop()[1]); if (/render\.render/.test(expr)) { copyFileSync(PNG, out); return { code: 0, err: "" }; } runs.push(args); copyFileSync(GLB, out); return { code: 0, err: "" }; },
});
const call = (path, origin) => new Promise((resolve, reject) => {
  const req = request({ host: "127.0.0.1", port: models.port, path, headers: origin ? { origin } : {} }, (res) => { const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, buf: Buffer.concat(parts) })); });
  req.on("error", reject); req.end();
});

const { page, errors, close } = await open(BASE);
const asked = [];
await page.route("http://127.0.0.1:47821/projects/**", async (route) => {
  const r = route.request(), u = new URL(r.url());
  asked.push(u.pathname + u.search);
  const res = await call(u.pathname + u.search, r.headers()["origin"] ?? new URL(BASE).origin);
  const headers = Object.fromEntries(Object.entries(res.headers).filter(([k]) => !["connection", "transfer-encoding", "keep-alive", "date"].includes(k)));
  return route.fulfill({ status: res.status, headers, body: res.buf });
});
const shot = async (n) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${n}.png`) }).catch(() => {}); };

try {
  /* 1 */
  const head = await page.evaluate(() => ({ files: document.querySelectorAll("[data-head-files]").length, old: document.querySelectorAll("[data-head-folder]").length }));
  check("1. one Files folder in the C-Panel's head, no build folders", head.files === 1 && head.old === 0, JSON.stringify(head));

  /* 2 */
  await page.locator("[data-head-files]").click();
  await page.waitForSelector("[data-panel-slot=files] [data-cpanel-files]", { timeout: 15_000 }).catch(() => {});
  await page.waitForSelector("[data-cpanel-files-folder]", { timeout: 15_000 }).catch(() => {});
  const panel = await boxOf(page, "[data-agents-left]"), slot = await boxOf(page, "[data-panel-slot=files]");
  const v2 = await page.evaluate(() => ({ body: document.querySelector("[data-manager-column-body]")?.hidden, right: document.querySelectorAll("[data-right-space]").length, board: getComputedStyle(document.querySelector("[data-studio-scroll]")).visibility }));
  check("2. Files opens inside the C-Panel, in place of the chats", !!slot && !!panel && slot.x >= panel.x - 1 && slot.right <= panel.right + 1 && v2.body === true, JSON.stringify({ slot, panel, v2 }));
  check("…the board stays in view and nothing opens to its right", v2.right === 0 && v2.board === "visible", JSON.stringify(v2));
  await shot("1-top");

  /* 3 */
  const top = await page.evaluate(() => ({ folders: [...document.querySelectorAll("[data-cpanel-files-folder]")].map((e) => `${e.getAttribute("data-cpanel-files-folder")}|${e.getAttribute("data-kind")}`), models: document.querySelectorAll("[data-cpanel-files-model]").length, cols: getComputedStyle(document.querySelector("[data-cpanel-files-grid]")).gridTemplateColumns.split(" ").length }));
  check("3. folders only at the top, Lanterns first, two to a row", top.folders[0] === "models:lanterns|models" && top.folders.length >= 2 && top.models === 0 && top.cols === 2, JSON.stringify(top));
  await page.locator('[data-cpanel-files-folder="models:lanterns"]').click();
  await page.waitForSelector("[data-cpanel-files-group]", { timeout: 5000 }).catch(() => {});
  const groups = await page.evaluate(() => [...document.querySelectorAll("[data-cpanel-files-group]")].map((e) => e.getAttribute("data-cpanel-files-group")));
  check("…Lanterns opens onto every model, its groups as headings, newest first", groups.join() === "lanterns,constructs", groups.join());
  await page.waitForSelector("[data-cpanel-files-model]", { timeout: 5000 }).catch(() => {});
  const ms = await page.evaluate(() => [...document.querySelectorAll("[data-cpanel-files-model]")].map((e) => `${e.getAttribute("data-cpanel-files-model")}|${e.getAttribute("draggable")}|${e.querySelector("[data-cpanel-files-blend]")?.getAttribute("href")?.includes("/projects/blend?") ? "blend" : "-"}`));
  check("…every model in one grid, each draggable with a way back to .blend", ms.length === 3 && ms.every((m) => m.endsWith("|true|blend")), JSON.stringify(ms));
  await shot("2-models");

  /* 4 */
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 15_000 }).catch(() => {});
  const before = await page.evaluate(() => window.__floatModels?.list().length ?? -1);
  await page.locator('[data-cpanel-files-model="lanterns/fresh_lanterns.blend"] [data-cpanel-files-float]').click();
  await page.waitForFunction((n) => (window.__floatModels?.list().length ?? 0) > n, before, { timeout: 15_000 }).catch(() => {});
  const added = await page.evaluate(() => window.__floatModels.list().slice(-1)[0]);
  check("4. its float button puts the .blend beside the page", !!added && added.name === "fresh_lanterns", JSON.stringify(added));
  await page.waitForFunction(() => document.querySelectorAll("[data-float-model] canvas").length > 0, null, { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(1500);
  check("…from the .glb Blender made in the background", asked.some((a) => a.startsWith("/projects/model?project=lanterns&path=lanterns%2Ffresh_lanterns.blend")) && runs.length === 1 && runs[0][0] === "-b", JSON.stringify({ asked, runs: runs.length }));
  const board = await boxOf(page, "[data-studio-scroll]");
  const dropAt = { x: Math.round(board.x + board.w * 0.75), y: Math.round(board.y + board.h * 0.6) };
  const dropped = await page.evaluate(async ({ x, y }) => {
    const n = window.__floatModels.list().length;
    const src = document.querySelector('[data-cpanel-files-model="lanterns/dark_lantern.glb"]');
    const dt = new DataTransfer();
    src.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: dt }));
    const target = document.elementFromPoint(x, y);
    const over = new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt, clientX: x, clientY: y });
    target.dispatchEvent(over);
    target.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt, clientX: x, clientY: y }));
    await new Promise((r) => setTimeout(r, 400));
    const list = window.__floatModels.list();
    const m = list.slice(-1)[0];
    const anchor = document.querySelector("[data-float-anchor]").getBoundingClientRect();
    return { grew: list.length - n, accepted: over.defaultPrevented, name: m?.name, box: m ? { x: m.x, y: m.y, w: m.w, h: m.h } : null, anchor: { x: anchor.x, y: anchor.y } };
  }, dropAt);
  check("…a drag onto the board drops it there", dropped.grew === 1 && dropped.accepted && dropped.name === "dark_lantern", JSON.stringify(dropped));
  await page.waitForTimeout(1500);
  await shot("3-on-board");

  /* 5 */
  await page.locator("[data-cpanel-files-close]").click();
  await page.waitForTimeout(300);
  check("5. × brings the chats back", (await page.locator("[data-panel-slot=files]").count()) === 0 && (await page.evaluate(() => document.querySelector("[data-manager-column-body]")?.hidden)) === false);

  /* 6 */
  /* 🏠 HOMEHUB2 (J's drag mode, 10 Dec): the Focus row left the C-Panel; its keys stand in the top bar, after the build cycle. */
  check("6. no cycler before a piece is opened", (await page.locator("[data-focus-cycler]").count()) === 0);
  const ids = await page.evaluate(() => { try { return (JSON.parse(localStorage.getItem("builder.builds") ?? "{}").state?.projects ?? []).map((p) => p.id); } catch { return []; } });
  const b = ids[0];
  await page.evaluate((b) => window.__cpanelOpened.set([{ build: b, piece: "p-old", name: "Old dial", at: Date.now() - 60_000 }, { build: b, piece: "p-new", name: "Charge ring", at: Date.now() }]), b);
  await page.waitForSelector("[data-head-slot=after] [data-cpanel-cycler]", { timeout: 5000 }).catch(() => {});
  const cy = await page.evaluate(() => { const c = document.querySelector("[data-cpanel-cycler]"); const n = c?.querySelector("[data-cpanel-cycler-name]"); return c ? { name: n.textContent, bg: getComputedStyle(n).backgroundColor, tint: c.getAttribute("data-tint"), project: c.getAttribute("data-project") } : null; });
  const hex = (rgb) => "#" + (rgb.match(/\d+/g) ?? []).slice(0, 3).map((x) => Number(x).toString(16).padStart(2, "0")).join("");
  const D = await import("../src/features/agents/coordpanel/files/folders.ts");
  check("…it is in the top bar (not the C-Panel), on the newest piece, in its project's colour", (await page.locator("[data-agents-left] [data-cpanel-cycler]").count()) === 0 && !!cy && cy.name.startsWith("Charge ring") && hex(cy.bg) === cy.tint && cy.tint === D.colourOf(cy.project), JSON.stringify(cy));
  await page.locator("[data-cpanel-cycler-name]").click();
  await page.waitForSelector("[data-cpanel-cycler-list]", { timeout: 3000 }).catch(() => {});
  const items = await page.evaluate(() => [...document.querySelectorAll("[data-cpanel-cycler-group]:not([data-cpanel-cycler-group=models])")].map((g) => [...g.querySelectorAll("[data-cpanel-cycler-item]")].map((i) => i.textContent).join("+")));
  check("…its middle opens the pieces by project, newest first", items.length === 1 && /^Charge ring.*\+Old dial/.test(items[0]), JSON.stringify(items));
  await shot("4-cycler");
  await page.keyboard.press("Escape");
  await page.locator("[data-cpanel-cycler-close]").click();
  await page.waitForTimeout(200);
  const left = await page.evaluate(() => window.__cpanelOpened.list().map((o) => o.name));
  check("…× closes the one in view", left.join() === "Old dial", left.join());
  await page.evaluate(() => window.__cpanelOpened.set([]));

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await close();
  await models.close();
}
process.exit(done());

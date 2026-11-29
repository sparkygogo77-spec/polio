#!/usr/bin/env node
/**
 * 🌳 SKILLTREE: THE AGENTS' KITS AS A SKILL TREE, EACH CHAT WEARING ITS KIT'S ICON (J, 28 Nov 2026; brief
 * Pleo/handovers/open/skilltree-brief.md).
 *
 *   0. (node) a row's kit words → kit ids; the Helper's /lanes/kits reads the kits and each brief's add-ons;
 *   1. the C-Panel's head has one Kits entry; a press opens the tree on the right workspace, the board out of sight;
 *   2. every kit is a node with its icon and its cost in words; add-ons hang off the kits they extend;
 *   3. each node knows the chats on it now and before (the add-on from a brief's Kit line counts);
 *   4. a press opens a kit in place: what it carries, its cost, its chats;
 *   5. each chat's pane wears its kit's icon;
 *   6. Esc / X shuts the tree and the board is back.
 *
 *   npx next dev -p 3136
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/skilltree.mjs http://localhost:3136 [shots-dir] [--real <Pleo folder>]
 *   (--real: the stand-in Helper reads a copy of that folder's lanes.json and kits, for the design round's pictures.)
 *
 * Covers: src/features/agents/skilltree/kits.ts, src/features/agents/skilltree/KitIcon.tsx, src/features/agents/skilltree/SkillTree.tsx, src/features/agents/skilltree/SkillTreeButton.tsx, src/features/agents/skilltree/store.ts, src/features/agents/inbox/HeadButtons.tsx, src/features/agents/AgentsManager.tsx, src/features/agents/lanes.ts, helper/server/kits.ts, helper/server/server.ts
 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";
import { boxOf, checker } from "./header-lib.mjs";

const args = process.argv.slice(2);
const realAt = args.indexOf("--real");
const REAL = realAt >= 0 ? args.splice(realAt, 2)[1] : null;
const BASE = (args[0] ?? "http://localhost:3136").replace(/\/$/, "");
const SHOTS = args[1] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const HELPER = "http://127.0.0.1:47821";
const { check, done } = checker();

/* ---- 0: without a browser ---- */
const K = await import("../src/features/agents/skilltree/kits.ts");
check("0. a row's kit words read as kit ids, base kit first", JSON.stringify(K.kitsOf("drawing-loop + builder-lane")) === '["builder-lane","drawing-loop"]' && JSON.stringify(K.kitsOf("kit-research-lane")) === '["research-lane"]' && K.kitsOf("").length === 0, JSON.stringify(K.kitsOf("drawing-loop + builder-lane")));
check("…every add-on hangs off kits that exist", K.ADD_ONS.length === 2 && K.ADD_ONS.every((a) => a.extends.every((p) => K.BASE_KITS.some((b) => b.id === p))));

/* ---- the stand-in Pleo folder: lanes.json, kits, briefs ---- */
const root = mkdtempSync(join(tmpdir(), "skilltree-"));
const handovers = join(root, "handovers");
mkdirSync(join(handovers, "open"), { recursive: true });
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
if (REAL) {
  cpSync(join(REAL, "handovers", "lanes.json"), join(handovers, "lanes.json"));
  for (const d of readdirSync(join(REAL, ".claude", "skills")).filter((d) => d.startsWith("kit-"))) cpSync(join(REAL, ".claude", "skills", d), join(root, ".claude", "skills", d), { recursive: true });
  for (const f of readdirSync(join(REAL, "handovers", "open")).filter((f) => f.endsWith("-brief.md"))) cpSync(join(REAL, "handovers", "open", f), join(handovers, "open", f));
} else {
  const kit = (id, body, meta) => { mkdirSync(join(root, ".claude", "skills", `kit-${id}`), { recursive: true }); writeFileSync(join(root, ".claude", "skills", `kit-${id}`, "SKILL.md"), `---\nname: kit-${id}\ndescription: The ${id} card.\n---\n\n${body}\n`); writeFileSync(join(root, ".claude", "skills", `kit-${id}`, "kit.json"), JSON.stringify(meta)); };
  kit("builder-lane", "one two three four five", { kit: "builder-lane", budget: 120 });
  kit("drawing-loop", "loop words here", { kit: "drawing-loop", addOn: true });
  kit("research-lane", "read only", { kit: "research-lane", budget: 40 });
  writeFileSync(join(handovers, "open", "tree-brief.md"), "Kit: builder-lane + drawing-loop · Files: src/x\n\n# TREE\n");
  const C = { id: uid(25), name: "Coordinator 25", lane: "coordinator-25", code: "C25", emoji: "🧭", kind: "coordinator", state: "work", lastSeen: ago(1), turns: 1 };
  const TREE = { id: uid(41), name: "Tree", lane: "tree", code: "TREE", emoji: "🌳", kind: "lane", kit: "builder-lane", brief: "handovers/open/tree-brief.md", state: "work", runBy: C.id, lastSeen: ago(1), turns: 1 };
  const READ = { id: uid(42), name: "Read", lane: "read", code: "READ", emoji: "🔎", kind: "lane", kit: "research-lane", state: "work", runBy: C.id, lastSeen: ago(2), turns: 1 };
  const OLD = { id: uid(43), name: "Old", lane: "old", code: "OLD", emoji: "🧱", kind: "lane", kit: "builder-lane", state: "done", runBy: C.id, lastSeen: ago(900), turns: 5 };
  writeFileSync(join(handovers, "lanes.json"), JSON.stringify({ updated: ago(0), decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c25", name: "Coordinator 25", chats: [C, TREE, READ, OLD] }] }, null, 1));
}
const LANES = join(handovers, "lanes.json");

/* ---- 0b: the Helper's route, read straight ---- */
const H = await import("../helper/server/kits.ts");
if (!REAL) {
  const r = H.readKitsFor(LANES);
  check("0. /lanes/kits: each kit's words, add-on mark and budget", JSON.stringify(r.kits.map((k) => `${k.id}:${k.words}:${k.addOn}:${k.budget}`)) === '["builder-lane:5:false:120","drawing-loop:3:true:null","research-lane:2:false:40"]', JSON.stringify(r.kits));
  check("…and the add-ons a brief's Kit line names", JSON.stringify(r.addOns) === JSON.stringify({ [uid(41)]: ["drawing-loop"] }), JSON.stringify(r.addOns));
  check("…a Kit line read whole", JSON.stringify(H.kitLine("Kit: builder-lane + drawing-loop · Files: a")) === '["builder-lane","drawing-loop"]');
}

const Sv = await import("../helper/server/server.ts");
const { Pairing } = await import("../helper/server/pairing.ts");
const runner = { subscribe: () => () => {}, snapshot: () => [], submit: async () => ({}), control: async () => ({ ok: true }) };
const live = await Sv.startHelperServer({ runner, pairing: new Pairing({ show() {} }), port: 0, builderOrigin: new URL(BASE).origin, lanes: { file: LANES, beats: join(root, "beats") } });
const call = (path, origin) => new Promise((resolve, reject) => {
  const req = request({ host: "127.0.0.1", port: live.port, path, headers: origin ? { origin } : {} }, (res) => { const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, buf: Buffer.concat(parts) })); });
  req.on("error", reject); req.end();
});
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 950 }, reducedMotion: "reduce" });
await ctx.route(`${HELPER}/**`, async (route) => {
  const r = route.request(), u = new URL(r.url());
  if (!(u.pathname === "/health" || u.pathname.startsWith("/lanes")) || r.method() !== "GET") return route.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  const res = await call(u.pathname + u.search, r.headers()["origin"] ?? new URL(BASE).origin);
  const headers = Object.fromEntries(Object.entries(res.headers).filter(([k]) => !["connection", "transfer-encoding", "keep-alive", "date"].includes(k)));
  return route.fulfill({ status: res.status, headers, body: res.buf });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const shot = async (n, clip) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${n}.png`), ...(clip ? { clip } : {}) }).catch(() => {}); };

try {
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(1200);
  if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
  await page.waitForSelector("[data-manager-pane-head]", { timeout: 40_000 }).catch(() => {});

  /* 5 */
  const badges = await page.evaluate(() => [...document.querySelectorAll("[data-kit-badge]")].map((e) => e.getAttribute("data-kit-badge")));
  check("5. each chat's pane wears its kit's icon", REAL ? badges.length > 0 : badges.includes("builder-lane") && badges.includes("research-lane"), JSON.stringify(badges));

  /* 1 */
  const heads = await page.locator("[data-head-skilltree]").count();
  check("1. one Kits entry in the C-Panel's head", heads >= 1, String(heads));
  await page.locator("[data-head-skilltree]").first().click();
  await page.evaluate(() => window.__skillTree.look("tree")); /* 🧰 KITSPAGE: the Kits button opens the page look first */
  await page.waitForSelector("[data-skilltree-node]", { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(400);
  const board = await boxOf(page, "[data-studio-scroll]"), stage = await boxOf(page, "[data-skilltree-stage]"), panel = await boxOf(page, "[data-agents-left]");
  const vis = await page.evaluate(() => getComputedStyle(document.querySelector("[data-studio-scroll]")).visibility);
  check("…it opens on the right workspace, the board out of sight", !!stage && !!board && Math.abs(stage.x - board.x) < 2 && Math.abs(stage.w - board.w) < 2 && vis === "hidden" && (!panel || stage.x >= panel.right - 2), JSON.stringify({ stage, board, panel, vis }));

  /* 2 */
  const nodes = await page.evaluate(() => [...document.querySelectorAll("[data-skilltree-node]")].map((e) => ({ id: e.getAttribute("data-skilltree-node"), icon: !!e.querySelector("svg"), cost: e.querySelector("[data-skilltree-cost]")?.textContent ?? "", now: +e.getAttribute("data-skilltree-now"), before: +e.getAttribute("data-skilltree-before") })));
  const ids = nodes.map((n) => n.id);
  check("2. every kit is a node with its icon and cost", ["core", "coordinator", "builder-lane", "console-lane", "harness-lane", "modelling-lane", "research-lane", "drawing-loop", "merge-request"].every((i) => ids.includes(i)) && nodes.every((n) => n.icon && /words/.test(n.cost)), JSON.stringify(nodes.map((n) => `${n.id}:${n.cost}`)));
  const edges = await page.evaluate(() => [...document.querySelectorAll("[data-skilltree-edge]")].map((e) => e.getAttribute("data-skilltree-edge")));
  check("…add-ons hang off the kits they extend", edges.includes("builder-lane>drawing-loop") && edges.includes("builder-lane>merge-request") && edges.includes("core>builder-lane"), JSON.stringify(edges));
  if (!REAL) {
    const b = nodes.find((n) => n.id === "builder-lane"), d = nodes.find((n) => n.id === "drawing-loop"), c = nodes.find((n) => n.id === "coordinator");
    const cost = nodes.find((n) => n.id === "builder-lane").cost;
    check("…the cost is the Helper's live count", cost.startsWith("5 words"), cost);
    /* 3 */
    check("3. each node knows its chats now and before", b.now === 1 && b.before === 1 && c.now === 1, JSON.stringify({ b, c }));
    check("…the add-on a brief names counts", d.now === 1, JSON.stringify(d));
  }
  for (const look of ["tree", "grid", "orbit"]) {
    await page.evaluate((l) => window.__skillTree.look(l), look);
    await page.waitForTimeout(300);
    await shot(`look-${look}`, stage ? { x: stage.x, y: stage.y, width: stage.w, height: stage.h } : undefined);
  }
  await page.evaluate(() => window.__skillTree.look("tree"));

  /* 4 */
  await page.locator('[data-skilltree-press="builder-lane"]').click();
  await page.waitForSelector('[data-skilltree-detail="builder-lane"]', { timeout: 5000 }).catch(() => {});
  const det = await page.evaluate(() => { const e = document.querySelector('[data-skilltree-detail="builder-lane"]'); return e ? { text: e.textContent, chats: [...e.querySelectorAll("[data-skilltree-chat]")].length } : null; });
  check("4. a press opens a kit in place: what it carries, cost, chats", !!det && /NOW/.test(det.text) && /BEFORE/.test(det.text) && /words/.test(det.text) && det.chats >= (REAL ? 1 : 2), JSON.stringify(det));
  await shot("open-builder", stage ? { x: stage.x, y: stage.y, width: stage.w, height: stage.h } : undefined);

  /* 6 */
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => ({ stage: !!document.querySelector("[data-skilltree-stage]"), vis: getComputedStyle(document.querySelector("[data-studio-scroll]")).visibility }));
  check("6. Esc shuts the tree and the board is back", !after.stage && after.vis === "visible", JSON.stringify(after));
  /* the pane with its badge, for the round's crop */
  if (SHOTS) { const p = await boxOf(page, "[data-agents-left]"); if (p) await shot("panel", { x: p.x, y: p.y, width: p.w, height: Math.min(p.h, 700) }); }
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} finally {
  await browser.close();
  await live.close?.();
}
process.exit(done());

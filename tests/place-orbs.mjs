#!/usr/bin/env node
/**
 * 🔮 PLACE: FEATURES ASKED FOR WITH NO PLACE COME UP AS ORBS YOU DROP AND STRETCH (J, 18 Nov 2026; brief
 * Pleo/handovers/open/place-orbs-brief.md).
 *
 *   1. the Helper takes a Mark up edit of kind `place` (its feature's group and its box) and keeps both in the row;
 *      it refuses a place with no group;
 *   2. in the Builder, every group the coordinator marks `"placement": "none"` (and not live) is an orb at the edge,
 *      named on hover;
 *   3. an orb dragged onto the board becomes a square; its corner handle stretches it;
 *   4. Send posts one Mark up press (format 3) with one `place` edit: the group, "Put <title> here, <w>×<h>", the box,
 *      and the parts under it; the orb is gone and the square stays as a sent outline;
 *   5. once the coordinator gives the feature a place (no longer `none`), the outline goes.
 *
 * Every step in the Builder is a real press (drag, stretch, Send). Part 1 needs no server. The rest drives this branch:
 *   npx next dev --webpack -p 3157
 *   node tests/place-orbs.mjs http://localhost:3157
 *
 * Covers: helper/server/markup.ts, src/features/placeorbs/orbs.ts, src/features/placeorbs/PlaceOrbs.tsx
 */
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const tryImport = async (p) => { try { return await import(p); } catch (e) { check(`${p} loads`, false, String(e?.message ?? e).split("\n")[0].slice(0, 160)); return null; } };

/* ------------------------------------------------------------ 1. the Helper takes a place */
const HL = await tryImport("../helper/server/lanes.ts");
if (HL) {
  const dir = mkdtempSync(join(tmpdir(), "place-orbs-"));
  const file = join(dir, "console-presses.json");
  try {
    const box = { x: 600, y: 300, w: 280, h: 200 };
    const edit = { kind: "place", group: "g11", words: "Put What's new here, 280×200", box, pageBox: { x: 10, y: 20, w: 300, h: 210 }, targets: [{ how: "in-area", nodeId: "n1", name: "Hero", tag: "SECTION", box }], after: [] };
    const r = HL.pressLanes(file, { kind: "markup", format: 3, target: "coordinator", summary: edit.words, order: [1], edits: [edit], missing: [] });
    const row = r.ok ? JSON.parse(readFileSync(file, "utf8")).at(-1) : null;
    const e = row?.edits?.[0];
    check("1: a place edit is taken, with its group, words, box and the part under it", r.ok === true && e?.kind === "place" && e.group === "g11" && e.words === edit.words && e.box?.w === 280 && e.targets?.[0]?.nodeId === "n1", r.ok ? JSON.stringify(e).slice(0, 160) : r.error);
    const bad = HL.pressLanes(file, { kind: "markup", format: 3, target: "coordinator", edits: [{ ...edit, group: undefined }], missing: [] });
    check("1: a place with no group is refused", bad.ok === false, bad.ok ? "taken" : bad.error);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/* ------------------------------------------------------------ 2 to 5. in the Builder */
const GROUPS = [
  { id: "g1", title: "Coordinator panel on the nebula", state: "live", edits: [] },
  { id: "g11", title: "What's new press", state: "building", placement: "none", edits: [] },
  { id: "g12", title: "Merge button in the Builder", state: "not-started", placement: "none", edits: [] },
  { id: "g9", title: "Something already finished", state: "live", placement: "none", edits: [] },
];
let groups = GROUPS;
const posts = [];
const errors = [];
async function standIn(ctx, origin) {
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/marks") return json({ ok: true, updated: new Date().toISOString(), by: "coordinator 15", groups });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { const b = JSON.parse(r.request().postData() ?? "{}"); posts.push({ path: u.pathname, ...b }); return json({ ok: true, kind: b.kind, target: b.target, at: new Date().toISOString() }); }
    if (u.pathname === "/lanes") return json({ feed: { decisions: [], merges: [], checks: [], iterations: [], coordinators: [] }, beats: [], now: Date.now() });
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
}
const middle = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; }, sel);
const boxOf = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }, sel);
async function dragTo(page, from, to) {
  await page.mouse.move(from[0], from[1]); await page.mouse.down();
  await page.mouse.move(to[0], to[1], { steps: 14 }); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(200);
}

if (BASE) {
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
    await standIn(ctx, new URL(BASE).origin);
    await ctx.route("https://api.github.com/**", (r) => r.abort());
    const page = await ctx.newPage();
    page.setDefaultTimeout(120_000);
    page.on("pageerror", (e) => errors.push(e.message));
    await openBoard(page, BASE, "solface");
    await page.locator("[data-place-orb]").first().waitFor({ timeout: 20000 }).catch(() => {});

    /* 2. One orb per unplaced, unfinished feature, named. */
    const orbs = await page.$$eval("[data-place-orb]", (els) => els.map((e) => [e.getAttribute("data-place-orb"), e.getAttribute("aria-label")]));
    check("2: an orb for each feature with no place, none for a placed or finished one", orbs.map((o) => o[0]).join(",") === "g11,g12", JSON.stringify(orbs));
    check("2: each orb says its feature's name", orbs.every(([id, l]) => l?.startsWith(GROUPS.find((g) => g.id === id).title)));

    /* 3. Drag g11 onto the board: a square; stretch it by its corner. */
    const frame = await boxOf(page, "[data-frame]");
    const at = await middle(page, "[data-place-orb='g11']");
    const drop = frame ? [Math.round(frame.x + Math.min(frame.w, 900) / 2), Math.round(frame.y + 260)] : [700, 400];
    if (at) await dragTo(page, at, drop);
    const sq = await boxOf(page, "[data-place-square='g11']");
    check("3: the dropped orb is a square where it was let go", !!sq && sq.w === sq.h && Math.abs(sq.x + sq.w / 2 - drop[0]) <= 2 && Math.abs(sq.y + sq.h / 2 - drop[1]) <= 2, JSON.stringify(sq));
    check("3: its orb has left the edge", (await page.locator("[data-place-orb='g11']").count()) === 0);
    const se = await middle(page, "[data-place-square='g11'] [data-place-grip='se']");
    if (se) await dragTo(page, se, [se[0] + 120, se[1] + 40]);
    const big = await boxOf(page, "[data-place-square='g11']");
    check("3: its corner handle stretches it", !!sq && !!big && big.w === sq.w + 120 && big.h === sq.h + 40 && big.x === sq.x && big.y === sq.y, `${JSON.stringify(sq)} → ${JSON.stringify(big)}`);

    /* 4. Send: one Mark up press with one place edit. */
    posts.length = 0;
    await page.locator("[data-place-square='g11'] [data-place-send]").click();
    await page.locator("[data-place-square='g11'][data-place-sent]").waitFor({ timeout: 15000 }).catch(() => {});
    const press = posts.find((p) => p.path === "/lanes/press");
    const e = press?.edits?.[0];
    check("4: Send posts one Mark up press (format 3) with one place edit", press?.kind === "markup" && press.format === 3 && press.edits.length === 1 && e?.kind === "place", JSON.stringify(press ?? posts).slice(0, 200));
    check("4: the edit names the feature's group and says where and how big", e?.group === "g11" && e.words === `Put What's new press here, ${big?.w}×${big?.h}` && e.box?.w === big?.w && e.box?.h === big?.h, e?.words);
    check("4: it carries the parts under the square, and the box on the board's page", (e?.targets?.length ?? 0) > 0 && !e.targets.some((t) => /place/i.test(JSON.stringify(t))) && !!e.pageBox, `${e?.targets?.length} targets: ${(e?.targets ?? []).slice(0, 3).map((t) => t.name || t.tag).join(", ")}`);
    check("4: the square stays as a sent outline", (await page.locator("[data-place-square='g11'][data-place-sent]").count()) === 1);
    const g12 = await page.locator("[data-place-orb='g12']").count();
    check("4: the other feature is still an orb", g12 === 1);

    /* 5. The coordinator gives it a place: the outline goes; after a reload too. */
    groups = GROUPS.map((g) => (g.id === "g11" ? { ...g, placement: "given" } : g));
    await page.reload();
    await page.locator("[data-place-orb]").first().waitFor({ timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(800);
    check("5: once the feature has a place, its sent outline goes", (await page.locator("[data-place-square='g11']").count()) === 0 && (await page.locator("[data-place-orb='g11']").count()) === 0);
    check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } finally { await browser.close(); }
}

const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);

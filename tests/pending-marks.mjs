#!/usr/bin/env node
/**
 * 🌱 GROW: SENT MARK UP EDITS STAY ON THE BOARD UNTIL THEY ARE BUILT, GROUPED INTO CHANGES (J, 18 Nov 2026: "After I
 * queue changes I want to see them kind of begin to form on my screen if possible or atleast remain until changed";
 * "I need to see all my changes queued in progress after the coordinator sensibly groups them"; brief
 * handovers/open/pending-marks-brief.md).
 *
 *   0. pure: a press's edit finds its group in marks-status.json; the list's head says the count plainly; the Helper
 *      reads the file as it is (none is an empty list, a broken one says so);
 *   1. after Send, each edit stays on the board as a ghost with its state from its group (Merging, Not started), and
 *      a merging one forms (its opacity moves);
 *   2. the Queued changes list heads "6 changes: 2 live, 2 merging, 1 held, 1 not started", sits beside the
 *      coordinator panel and never over it, and pressing an edit in a group lights its ghost;
 *   3. the ghosts survive a reload; Hide hides them all, Show brings them back, × clears one;
 *   4. Mark up never registers a ghost or the list, and the board does not move.
 *
 *   npx next dev --webpack -p 3173     (this branch)
 *   node tests/pending-marks.mjs http://127.0.0.1:3173
 *
 * Covers: src/features/markup/pending.ts, src/features/markup/PendingMarks.tsx, src/features/markup/MarkupLayer.tsx, src/features/markup/register.ts, src/features/agents/panel/MessageVoid.tsx, helper/server/lanes.ts, helper/server/server.ts
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3173").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const SHOTS = process.env.GROW_SHOTS ?? "";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* The coordinator's file as coordinator 15 wrote it on 18 Nov (six changes from J's sends). */
const PRESS = "2026-11-18T02:17:02.906Z";
const STATUS = {
  updated: "2026-11-18T02:58:00.000Z", by: "coordinator 15",
  groups: [
    { id: "g1", title: "Coordinator panel on the nebula", state: "merging", merge: 105, chat: { code: "SKY", emoji: "🪐" }, edits: [{ press: PRESS, n: [1, 3, 4, 6, 13] }, { press: "2026-11-18T02:26:28.714Z", n: [1, 3] }] },
    { id: "g2", title: "Builder stops showing notes you didn't ask for", state: "merging", merge: 106, chat: { code: "QUIET", emoji: "🤫" }, edits: [{ press: PRESS, n: [7, 8] }] },
    { id: "g3", title: "Mark up works over the terminal", state: "held", merge: 107, why: "clashes with Merges 105 in one file", chat: { code: "WORDS", emoji: "✍️" }, edits: [{ press: PRESS, n: [5] }] },
    { id: "g4", title: "New chat sends your marks without typing", state: "live", merge: 104, chat: { code: "WORDS", emoji: "✍️" }, edits: [{ press: "2026-11-18T02:20:02.513Z", n: [] }] },
    { id: "g5", title: "Cycle between projects from the top bar", state: "live", chat: { code: "TOPBAR", emoji: "🔝" }, edits: [{ press: "2026-11-18T01:19:23.691Z", n: [1, 2, 3, 4] }] },
    { id: "g6", title: "Lines you drew with no words", state: "not-started", chat: null, edits: [{ press: PRESS, n: [2, 9, 10, 11, 12] }] },
  ],
};

/* ------------------------------------------------------------ 0. pure */
const P = await import("../src/features/markup/pending.ts").catch((e) => { check("pending.ts loads", false, String(e?.message ?? e).split("\n")[0]); return null; });
if (P) {
  check("0: a press's edit finds its group by the press and its number", P.groupOf(STATUS.groups, PRESS, 1)?.id === "g1" && P.groupOf(STATUS.groups, PRESS, 2)?.id === "g6" && P.groupOf(STATUS.groups, PRESS, 5)?.id === "g3" && P.groupOf(STATUS.groups, PRESS, 99) === null);
  check("0: a press named with no numbers takes the whole press", P.groupOf(STATUS.groups, "2026-11-18T02:20:02.513Z", 4)?.id === "g4");
  const head = P.headWords(STATUS.groups);
  check("0: the head says the count plainly", head === "6 changes: 2 live, 2 merging, 1 held, 1 not started", head);
  check("0: ungrouped sends are counted too", P.headWords(STATUS.groups.slice(0, 1), 2) === "1 change: 1 merging · 2 sent, not grouped yet");
  const stroke = { id: 1, note: "too big", after: [], kind: "stroke", shape: "circle", points: [[10, 10], [40, 10], [40, 40], [10, 10]], elements: [], near: [] };
  const rename = { id: 2, note: "", after: [], kind: "rename", target: { how: "renamed", tag: "h1", nodeId: "n1", box: { x: 0, y: 0, w: 1, h: 1 } }, from: "Old", to: "New", box: { x: 5, y: 6, w: 70, h: 20 } };
  const g = P.ghostsOf([stroke, rename], PRESS, true, (b) => ({ ...b, x: b.x - 5 }));
  check("0: each sent edit becomes a ghost with its number, words, and its place on the board's page", g.length === 2 && g[0].n === 1 && g[1].n === 2 && g[1].to === "New" && g[1].box.page?.x === 0 && g[0].pagePoints?.[0]?.[0] === 5 && g[0].shape === "circle", JSON.stringify(g.map((x) => [x.n, x.kind, x.box])));
  const timed = { ...g[0], press: "2026-11-18T02:17:30.000Z", exact: false };
  check("0: a send an older Helper gave no time for finds the nearest press", P.pressOf(timed, STATUS.groups) === PRESS && P.stateOf(timed, STATUS.groups).state === "merging");
}
const L = await import("../helper/server/lanes.ts").catch((e) => { check("helper lanes.ts loads", false, String(e?.message ?? e).split("\n")[0]); return null; });
if (L) {
  const dir = mkdtempSync(join(tmpdir(), "grow-"));
  try {
    const none = L.readMarks(dir);
    writeFileSync(join(dir, "marks-status.json"), JSON.stringify(STATUS));
    const some = L.readMarks(dir);
    writeFileSync(join(dir, "marks-status.json"), "{ not json");
    const broken = L.readMarks(dir);
    check("0: the Helper reads marks-status.json as it is: none is an empty list, a broken one says so and is left alone", none.status === 200 && none.body.groups.length === 0 && some.status === 200 && some.body.groups.length === 6 && broken.status === 409 && readFileSync(join(dir, "marks-status.json"), "utf8") === "{ not json");
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/* ------------------------------------------------------------ the Builder */
const errors = [];
const posts = [];
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C15 = { id: uid(15), name: "Coordinator 15", kind: "coordinator", state: "work", lane: "coordinator-15", code: "ALL", emoji: "🧭", lastSeen: new Date().toISOString(), turns: 1, messages: [{ at: new Date().toISOString(), text: "Ready for your edits." }] };
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C15] }] };
async function standIn(ctx, origin) {
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (u.pathname === "/lanes/marks") return json({ ok: true, ...STATUS });
    /* Every press is given the time of J's 6:17 pm send, so its edits fall in that send's groups. */
    if (method === "POST") { const b = JSON.parse(r.request().postData() ?? "{}"); posts.push({ path: u.pathname, ...b }); return json({ ok: true, kind: b.kind, target: b.target, at: PRESS }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
}
const boxes = (page) => page.evaluate(() => JSON.stringify([...document.querySelectorAll("[data-node-id]")].map((e) => { const r = e.getBoundingClientRect(); return [e.getAttribute("data-node-id"), Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; })));
async function dragTo(page, from, to) {
  await page.mouse.move(from[0], from[1]); await page.mouse.down();
  await page.mouse.move(to[0], to[1], { steps: 14 }); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(200);
}

let browser, lastPage;
try {
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
  await standIn(ctx, new URL(BASE).origin);
  await ctx.route("https://api.github.com/**", (r) => r.abort());
  const page = await ctx.newPage();
  lastPage = page;
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => errors.push(e.message));
  await openBoard(page, BASE, "solface");
  await page.waitForTimeout(2500);

  /* Mark up: a line and an area on the board, then Send. */
  await page.locator("[data-markup-button]").click();
  await page.locator("[data-markup-bar]").first().waitFor({ timeout: 90000 }).catch(async (e) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, "no-bar.png") }); throw e; });
  await page.waitForTimeout(800);
  const f = await page.evaluate(() => { const r = document.querySelector("[data-frame]").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const a = [f.x + f.w * 0.08, f.y + 400], b = [f.x + f.w * 0.4, f.y + 410];
  await dragTo(page, a, b);
  if (!(await page.locator("[data-markup-tool='area']").isVisible().catch(() => false))) await page.locator("[data-markup-more]").first().click().catch(() => {});
  await page.locator("[data-markup-tool='area']").click();
  await dragTo(page, [f.x + f.w * 0.1, f.y + 470], [f.x + f.w * 0.35, f.y + 560]);
  const before = await boxes(page);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "drawn.png") });
  const n = Number(await page.locator("[data-markup-send]").getAttribute("data-markup-send"));
  await page.locator("[data-markup-send]").click();
  await page.waitForFunction(() => (window.__markup?.edits?.() ?? [1]).length === 0, null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(600);
  const afterSend = await boxes(page);

  /* 1. Ghosts with their states. */
  const ghosts = () => page.evaluate(() => [...document.querySelectorAll("[data-ghost]")].map((e) => ({ key: e.getAttribute("data-ghost"), kind: e.getAttribute("data-ghost-kind"), state: e.getAttribute("data-ghost-state"), tag: document.querySelector(`[data-ghost-tag="${e.getAttribute("data-ghost")}"]`)?.textContent ?? "" })));
  const g1 = await ghosts();
  check("1: after Send, each edit stays on the board as a ghost", n === 2 && posts.filter((p) => p.kind === "markup").length === 1 && g1.length === 2 && g1[0].kind === "stroke" && g1[1].kind === "area", JSON.stringify({ n, g1 }));
  check("1: each ghost's tag says its group's state (edit 1 Merging with SKY, edit 2 Not started)", g1[0]?.state === "merging" && /^Merging/.test(g1[0]?.tag) && g1[1]?.state === "not-started" && /^Not started/.test(g1[1]?.tag), JSON.stringify(g1));
  const ops = [];
  for (let i = 0; i < 6; i++) { ops.push(await page.evaluate(() => Number(getComputedStyle(document.querySelector("[data-ghost-state=merging]")).opacity))); await page.waitForTimeout(450); }
  check("1: a merging ghost forms: its opacity moves, gently", Math.max(...ops) - Math.min(...ops) > 0.1 && Math.min(...ops) >= 0.25, ops.map((o) => o.toFixed(2)).join(" "));

  /* 2. The list. */
  const list = await page.evaluate(() => {
    const l = document.querySelector("[data-queued-changes]"), p = document.querySelector("[data-agents-docked],[data-agents-manager]");
    const r = (e) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, r: b.right, b: b.bottom }; };
    return l && { head: l.querySelector("[data-queued-head]")?.textContent ?? "", open: l.hasAttribute("data-queued-open"), rows: l.querySelectorAll("[data-queued-row]").length, box: r(l), panel: p && r(p) };
  });
  check("2: the Queued changes list heads the count plainly, open while marking, one row per change", !!list && /6 changes: 2 live, 2 merging, 1 held, 1 not started/.test(list.head) && list.open && list.rows === 6, JSON.stringify(list));
  check("2: it sits beside the coordinator panel, never over it", !!list?.panel && (list.box.r <= list.panel.x + 1 || list.box.x >= list.panel.r - 1), JSON.stringify(list && { list: list.box, panel: list.panel }));
  await page.locator("[data-queued-row='g1'] > button").click();
  const edit = page.locator(`[data-queued-edit="${PRESS}#1"]`);
  const shown = await edit.count();
  if (shown) await edit.click();
  const lit = await page.evaluate((k) => ({ on: document.querySelector(`[data-ghost="${k}"]`)?.getAttribute("data-ghost-state") === null, op: Number(getComputedStyle(document.querySelector(`[data-ghost="${k}"]`)).opacity) }), `${PRESS}#1`);
  check("2: opening a change lists its edits, and pressing one lights its ghost", shown === 1 && lit.on && lit.op === 1 && /Line|Arrow|Circle/.test((await edit.textContent()) ?? ""), JSON.stringify({ shown, lit }));
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "marking.png") });

  /* 4. Mark up never registers a ghost or the list; the board did not move. */
  await dragTo(page, [list.box.x + 20, list.box.y + 10], [list.box.x + 120, list.box.y + 12]);
  const reg = await page.evaluate(() => (window.__markup?.edits?.() ?? []).flatMap((e) => [...(e.elements ?? []), ...(e.near ?? [])]).some((x) => /Queued|change/.test(`${x.name ?? ""}${x.text ?? ""}${x.attr ?? ""}`)));
  check("4: Mark up never registers the ghosts or the list", !reg);
  await page.locator("[data-markup-close]").click();
  await page.waitForTimeout(800);
  check("4: Send and the ghosts it leaves do not move the board by a pixel", before === afterSend);

  /* 3. Reload; Hide, Show, clear one. */
  await page.reload();
  await page.locator("[data-ghost]").first().waitFor({ timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(1500);
  check("3: the ghosts survive a reload", (await page.locator("[data-ghost]").count()) === 2);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "after-reload.png") });
  await page.locator("[data-ghosts-toggle]").click();
  const hidden = await page.locator("[data-ghost]").count();
  await page.locator("[data-ghosts-toggle]").click();
  check("3: one toggle hides every ghost, and shows them again", hidden === 0 && (await page.locator("[data-ghost]").count()) === 2, String(hidden));
  await page.locator(`[data-ghost-clear="${PRESS}#2"]`).click();
  check("3: × clears one ghost by hand", (await page.locator("[data-ghost]").count()) === 1 && (await page.locator(`[data-ghost="${PRESS}#1"]`).count()) === 1);
  await ctx.close();
} catch (e) {
  check("ran to the end", false, String(e?.stack ?? e).split("\n").slice(0, 3).join(" "));
}
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser?.close().catch(() => {});
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);

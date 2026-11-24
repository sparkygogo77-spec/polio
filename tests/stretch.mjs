#!/usr/bin/env node
/**
 * 📐 STRETCH: DRAGGING A BOX'S EDGE STRETCHES WHAT IS INSIDE, LIKE THE REAL PROGRAM (J, 20 Nov 2026: "I want
 * border stretching to allow me to stretch the materials with it so the boxes I want to be able to resize like
 * it was an actual programmed feature"; his picture handovers/open/stretch/j-resize-20nov.png: a picked
 * "Manager pane head" pulled by its bottom handle grew an empty box).
 *
 *   1. a picked panel piece, widened by its right edge: its rows widen, its icons keep their size, the parts
 *      against its right edge stay against it, and the picture is laid out again (not a scaled picture);
 *   2. the same piece narrowed: its words wrap and it grows taller (where it is as tall as its contents);
 *   3. one part inside a pick pulled taller: the part's element grows and what is under it moves down;
 *   4. a site's section narrowed: what it holds follows by the page's layout rules (not left where it stood);
 *   5. a picture with no layout scales, and what is laid on it keeps its share; the board says so;
 *   6. one undo puts a whole stretch back;
 *   7. frame time while dragging a large part (printed; under 50 ms a frame).
 * Real drags only. Rules as pure functions first (no browser).
 *
 *   npx next dev --webpack -p 3127
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/stretch.mjs http://localhost:3127 [shots-dir]
 *
 * Covers: src/features/studio/board/stretch.ts, src/features/studio/board/stretchPlan.ts, src/features/studio/interface/pick/reflow.ts, src/features/studio/interface/pick/snapshot.ts
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3127").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* A made feed, so the coordinator's panel has panes to pick (as tests/pick-twin.mjs). */
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k % 50), turns: 1, ...extra });
const C15 = row(15, "Coordinator 15", "work", { kind: "coordinator", lane: "coordinator-15", code: "C15", emoji: "🧭" });
const QBAR = row(16, "Qbar", "work", { code: "QBAR", emoji: "📶", runBy: C15.id, area: "Builder", note: "Building the queue bar, a long note that wraps when the pane is narrow enough to need it.", steps: 50, budget: 120, contextPct: 15 });
const ORBS = row(17, "Orbs", "work", { code: "ORBS", emoji: "🟢", runBy: C15.id, area: "Builder", note: "Orbs for every chat.", steps: 40, budget: 120, contextPct: 15 });
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C15, QBAR, ORBS] }] };

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
const origin = new URL(BASE).origin;
await ctx.route(`${HELPER}/**`, (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
  if (method === "POST") return json({ ok: true });
  if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
  return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.text().includes("[stretch]")) console.log("   ", m.text()); });

const store = () => page.evaluate(() => window.__studioHistory?.doc?.() ?? null);
const nodes = async () => (await store())?.nodes ?? [];
const byId = async (id) => (await nodes()).find((n) => n.id === id);
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };

/** Pick mode, the pointer on `find()`'s part, ↑ until the outline is its box, then the click. Answers the pick's picture part. */
async function pick(find) {
  const before = new Set((await nodes()).map((n) => n.id));
  const target = await page.evaluateHandle(find);
  const rect = await target.evaluate((e) => { const r = e?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; });
  if (!rect) return null;
  await page.locator("[data-dissect-press]").click();
  await page.mouse.move(rect.x + Math.min(rect.w / 2, 24), rect.y + Math.min(rect.h / 2, 12), { steps: 4 });
  await page.waitForSelector("[data-dissect-outline]", { timeout: 8000 }).catch(() => {});
  for (let i = 0; i < 14; i++) {
    const same = await page.evaluate((r) => { const o = document.querySelector("[data-dissect-outline]")?.getBoundingClientRect(); return !!o && Math.abs(o.width - r.w) < 2 && Math.abs(o.height - r.h) < 2 && Math.abs(o.x - r.x) < 2; }, rect);
    if (same) break;
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(120);
  }
  await page.mouse.down(); await page.mouse.up();
  for (let i = 0; i < 60; i++) {
    const got = (await nodes()).find((n) => !before.has(n.id) && n.hooks?.["data-pick-key"]);
    if (got) return got;
    await page.waitForTimeout(250);
  }
  return null;
}

/** A real drag of the selected part's handle `h` by (dx, dy) screen px. `frames`: how long each move took to draw. */
async function drag(id, h, dx, dy, { steps = 8, keys = [], hold = false } = {}) {
  const at = await page.evaluate(([id, h]) => {
    const el = document.querySelector(`[data-node-id="${id}"] [data-resize="${h}"]`);
    const r = el?.getBoundingClientRect();
    return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
  }, [id, h]);
  if (!at) return null;
  for (const k of keys) await page.keyboard.down(k);
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  const frames = [];
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(at.x + (dx * i) / steps, at.y + (dy * i) / steps);
    frames.push(await page.evaluate(() => new Promise((done) => { const t = performance.now(); requestAnimationFrame(() => requestAnimationFrame(() => done(performance.now() - t))); })));
  }
  if (hold) return { frames, release: async () => { await page.mouse.up(); for (const k of keys) await page.keyboard.up(k); } };
  await page.mouse.up();
  for (const k of keys) await page.keyboard.up(k);
  await page.waitForTimeout(500);
  return { frames };
}

const picked = () => page.evaluate(() => [...document.querySelectorAll("[data-node-id][data-picked]")].map((e) => e.getAttribute("data-node-id")));
/** A real click on a part, at (fx, fy) of its box. */
async function clickPart(id, fx = 0.5, fy = 0.5) {
  const at = await page.evaluate(([id, fx, fy]) => {
    const el = document.querySelector(`[data-node-id="${id}"]`);
    el?.scrollIntoView({ block: "center" });
    const r = el?.getBoundingClientRect();
    return r ? { x: r.left + r.width * fx, y: r.top + r.height * fy } : null;
  }, [id, fx, fy]);
  if (!at) return false;
  await page.mouse.click(at.x, at.y);
  await page.waitForTimeout(300);
  return (await picked()).includes(id);
}
/** Select a part that holds others: a part in it, then step out (Escape) until it is the one picked. */
async function selectHolder(id, innerId) {
  await page.keyboard.press("Escape");
  await clickPart(innerId);
  for (let i = 0; i < 6; i++) {
    if ((await picked()).join() === id) return true;
    await page.keyboard.press("Escape");
    await page.waitForTimeout(250);
  }
  return false;
}
const inside = (o, i) => i.id !== o.id && i.x >= o.x - 1 && i.y >= o.y - 1 && i.x + i.w <= o.x + o.w + 1 && i.y + i.h <= o.y + o.h + 1 && i.w * i.h < o.w * o.h;
const zoomNow = () => page.evaluate(() => { const e = document.querySelector("[data-node-id]"); return e ? e.getBoundingClientRect().width / e.offsetWidth : 1; });

/* ---- 0. the rules, as pure functions ---- */
{
  const m = await import("../src/features/studio/board/stretch.ts");
  const held = { id: "h", x: 100, y: 100, w: 400, h: 200 };
  const all = [{ id: "title", x: 116, y: 116, w: 368, h: 24 }, { id: "icon", x: 452, y: 150, w: 32, h: 32 }, { id: "left", x: 116, y: 150, w: 32, h: 32 }, { id: "mid", x: 284, y: 150, w: 32, h: 32 }, { id: "foot", x: 116, y: 268, w: 100, h: 20 }];
  const to = Object.fromEntries(m.stretched(held, { x: 100, y: 100, w: 600, h: 300 }, all));
  check("0 rules: a row across its box widens with it", to.title.w === 568 && to.title.x === 116, JSON.stringify(to.title));
  check("0 rules: an icon keeps its size, and stays against the right edge", to.icon.w === 32 && to.icon.h === 32 && to.icon.x === 652, JSON.stringify(to.icon));
  check("0 rules: one at the left stays, one in the middle stays in the middle", to.left.x === 116 && to.mid.x === 384 && to.mid.w === 32, JSON.stringify([to.left, to.mid]));
  check("0 rules: one against the foot stays against the foot", to.foot.y === 368 && to.foot.h === 20, JSON.stringify(to.foot));
  const sh = m.pulled({ x: 0, y: 0, w: 100, h: 50 }, "se", 50, 0, { w: 10, h: 10 }, { shift: true }), al = m.pulled({ x: 0, y: 0, w: 100, h: 50 }, "e", 20, 0, { w: 10, h: 10 }, { alt: true });
  check("0 rules: Shift keeps the shape, Alt pulls both sides about the middle", sh.w === 150 && sh.h === 75 && al.x === -20 && al.w === 140, JSON.stringify([sh, al]));
}

await openBoard(page, BASE, "solface");
await page.locator("[data-agents-key]").first().waitFor({ timeout: 40_000 }).catch(() => {});
await page.waitForTimeout(1500);

/* ---- 4. a site's section, narrowed ---- */
{
  const all = (await nodes()).filter((n) => !n.state && !n.locked);
  const pageW = Math.max(...all.map((n) => n.x + n.w));
  /* A box that holds a few parts, one of them words, none the whole page. */
  const cands = all.filter((h) => h.w >= 260 && h.w < pageW * 0.8 && h.h >= 60).map((h) => ({ h, kids: all.filter((k) => k.pageId === h.pageId && inside(h, k)) }))
    .filter((c) => c.kids.length >= 3 && c.kids.length <= 40 && c.kids.some((k) => (k.content ?? "").length > 20)).sort((a, b) => a.kids.length - b.kids.length);
  const c = cands[0];
  if (!c) check("4 a site section to narrow", false, "none on the solface board");
  else {
    const inner = c.kids.slice().sort((a, b) => a.w * a.h - b.w * b.h)[0];
    const ok = await selectHolder(c.h.id, inner.id);
    const z = await zoomNow();
    const by = -Math.round(c.h.w * 0.55);
    await drag(c.h.id, "e", by * z, 0);
    await page.waitForTimeout(1200);
    const now = await nodes();
    const h1 = now.find((n) => n.id === c.h.id);
    const moved = c.kids.map((k) => ({ was: k, is: now.find((n) => n.id === k.id) })).filter((x) => x.is);
    const followed = moved.filter((x) => x.is.x !== x.was.x || x.is.w !== x.was.w);
    const out = moved.filter((x) => x.is.x + x.is.w > h1.x + h1.w + 2);
    const taller = moved.filter((x) => x.is.h > x.was.h + 2);
    console.log(`   section "${c.h.label}" ${c.h.w}x${c.h.h} -> ${h1.w}x${h1.h}; ${c.kids.length} inside, ${followed.length} followed, ${out.length} left outside, ${taller.length} taller`);
    check("4 a site section selected by stepping out, and narrowed by its right edge", ok && h1.w < c.h.w - 20, `${c.h.w} -> ${h1.w}`);
    check("4 what it holds follows it (nothing is left hanging outside)", followed.length > 0 && out.length === 0, out.slice(0, 3).map((x) => `${x.is.label} ${x.is.x}+${x.is.w}`).join("; "));
    const wordy = moved.filter((x) => (x.was.content ?? "").length > 20 && x.is.w < x.was.w - 20);
    console.log("   words:", wordy.slice(0, 4).map((x) => `"${x.was.content.slice(0, 24)}" ${x.was.w}x${x.was.h} -> ${x.is.w}x${x.is.h}`).join(" | "));
    check("4 its words wrap in the narrower box and their box grows taller", wordy.length > 0 && wordy.some((x) => x.is.h > x.was.h + 4), wordy.slice(0, 3).map((x) => `${x.was.w}x${x.was.h} -> ${x.is.w}x${x.is.h}`).join("; "));
    await shot("4-section-narrowed");
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(600);
    const back = await nodes();
    check("6 one undo puts the section and everything in it back", [c.h, ...c.kids].every((k) => { const n = back.find((m) => m.id === k.id); return n && n.x === k.x && n.y === k.y && n.w === k.w && n.h === k.h; }));
  }
  await page.keyboard.press("Escape");
}

/* ---- the picks ---- */
/* A first small pick, so a later one is not the only thing on the page (the board treats a part that holds everything as the page's own wrapper). */
await pick(() => document.querySelector("[data-agents-key]"));
await page.mouse.move(1200, 700);
await page.keyboard.press("Escape");
for (let i = 0; i < 3 && !(await page.locator("[data-manager-pane]").count()); i++) {
  await page.locator("[data-agents-key]").first().click().catch(() => {});
  await page.waitForSelector("[data-manager-pane]", { timeout: 8_000 }).catch(() => {});
}
await page.waitForTimeout(1200);
const tallPane = () => [...document.querySelectorAll("[data-manager-pane]")].find((e) => e.getBoundingClientRect().height > 60);
const pane = await pick(tallPane);
await page.mouse.move(1200, 700);
/* The whole coordinator column: the large part for the frame time. */
const panel = await pick(() => { let e = document.querySelector("[data-manager-pane]"); while (e?.parentElement && e.getBoundingClientRect().height < 400) e = e.parentElement; return e; });
await page.mouse.move(1200, 700);
/* And one taken as a browser with no way to read layout takes it: a picture only. */
await page.evaluate(() => { window.__cm = Element.prototype.computedStyleMap; delete Element.prototype.computedStyleMap; });
const flat = await pick(tallPane);
await page.evaluate(() => { Element.prototype.computedStyleMap = window.__cm; });
await page.mouse.move(1200, 700);
await page.locator("[data-focus-press='board']").click({ timeout: 4000 }).catch(() => {});
await page.waitForTimeout(1200);
const secsOf0 = async (p) => (await nodes()).filter((n) => n.hooks?.["data-in"] === p.hooks["data-pick-key"]);

/* ---- 1b. as it lands a pick is in hand whole (its picture and every part on it, one frame): that frame's handles stretch it the same way ---- */
if (panel?.flow) {
  const before = await secsOf0(panel);
  /* In hand whole: a marquee drawn round it from the bare ground. */
  await page.keyboard.press("Escape");
  const pr = await page.evaluate((id) => { const e = document.querySelector(`[data-node-id="${id}"]`); e?.scrollIntoView({ block: "center" }); const b = e?.getBoundingClientRect(); return b ? { x: b.x, y: b.y, r: b.right, b: b.bottom } : null; }, panel.id);
  await page.mouse.move(pr.r + 30, pr.y - 8);
  await page.mouse.down();
  await page.mouse.move(pr.r - 40, pr.y + 40, { steps: 3 });
  await page.mouse.move(pr.x - 14, pr.b + 8, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const h = page.locator('[data-group-resize="e"][data-group-id="__selection"]');
  const r = await h.boundingBox().catch(() => null);
  if (!r) check("1b the landed pick's one frame has handles", false, `${(await picked()).length} picked`);
  else {
    const z = await page.evaluate(() => { const e = document.querySelector("[data-node-id]"); return e ? e.getBoundingClientRect().width / e.offsetWidth : 1; });
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await page.mouse.down();
    for (let i = 1; i <= 6; i++) { await page.mouse.move(r.x + r.width / 2 + 20 * z * i, r.y + r.height / 2); await page.waitForTimeout(40); }
    await page.mouse.up();
    await page.waitForTimeout(1000);
    const now = (await nodes()).find((n) => n.id === panel.id), after = await secsOf0(panel);
    const grew = now.w - panel.w;
    const small = before.filter((s) => s.w <= 32 && s.h <= 24);
    const same = small.filter((s) => { const n = after.find((x) => x.id === s.id); return Math.abs(n.w - s.w) <= 1 && Math.abs(n.h - s.h) <= 1; });
    check("1b the frame round a whole landed pick stretches it by its layout (icons keep their size, not scaled with it)", grew > 80 && small.length > 5 && same.length === small.length && now.picture?.id === now.flow?.id, `${panel.w} -> ${now.w}; ${same.length} of ${small.length} small parts kept their size`);
    await page.keyboard.press("Control+z");
    await page.waitForTimeout(700);
    const back = (await nodes()).find((n) => n.id === panel.id);
    check("6 one undo puts it back", back.w === panel.w && back.h === panel.h && back.picture?.id === panel.picture?.id, `${back.w}x${back.h}`);
  }
}
await page.keyboard.press("Escape");

const secsOf = async (p) => (await nodes()).filter((n) => n.hooks?.["data-in"] === p.hooks["data-pick-key"]);
const named = (l, name) => l.find((s) => s.hooks?.["data-name"] === name || s.label === name);
const at = (l, s) => l.find((x) => x.id === s.id);
const clip = async (name, id, pad = 30) => {
  if (!SHOTS) return;
  const r = await page.evaluate((id) => { const b = document.querySelector(`[data-node-id="${id}"]`)?.getBoundingClientRect(); return b ? { x: b.x, y: b.y, width: b.width, height: b.height } : null; }, id);
  if (r) await page.screenshot({ path: `${SHOTS}/${name}.png`, clip: { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: Math.min(1400, r.width + 2 * pad), height: Math.min(800, r.height + 2 * pad) } }).catch(() => {});
};

if (!pane?.flow) check("1 a picked pane keeps a copy of its layout", false, pane ? "the pick came as a picture only" : "no pick landed");
else {
  check("1 a picked pane keeps a copy of its layout (every part of the copy stands where it stands live)", true);
  const before = await secsOf(pane);
  const line = named(before, "Manager line"), bar = named(before, "Manager bar");
  const icons = before.filter((s) => s.w <= 32 && s.h <= 24);
  const rightOnes = icons.filter((s) => s.x - pane.x > pane.w * 0.7);
  const z = await zoomNow();
  await clip("1-pane-before", pane.id);

  /* 1. widened */
  check("1 the pane's own frame is selected by stepping out", await selectHolder(pane.id, line.id));
  const d = await drag(pane.id, "e", 150 * z, 0, { hold: true });
  const live = await page.evaluate((id) => { const h = document.querySelector(`[data-node-id="${id}"] [data-flow-host]`); return h ? { w: h.offsetWidth, vis: getComputedStyle(h).visibility } : null; }, pane.id);
  await clip("1-pane-dragging", pane.id);
  await d.release();
  await page.waitForTimeout(1200);
  const wide = await byId(pane.id), after = await secsOf(pane);
  const grew = wide.w - pane.w;
  check("1 widened by its right edge", grew > 100, `${pane.w} -> ${wide.w}`);
  check("1 while the hand drags, the part itself is laid out live over the picture", !!live && live.vis === "visible" && Math.abs(live.w - wide.w) <= 2, JSON.stringify(live));
  check("1 its rows widen with it", [line, bar].every((s) => s && Math.abs(at(after, s).w - s.w - grew) <= 2), [line, bar].map((s) => s && `${s.label} ${s.w} -> ${at(after, s).w}`).join("; "));
  check("1 its icons and buttons keep their size", icons.length >= 6 && icons.every((s) => Math.abs(at(after, s).w - s.w) <= 1 && Math.abs(at(after, s).h - s.h) <= 1), `${icons.length} small parts; ${icons.filter((s) => Math.abs(at(after, s).w - s.w) > 1).map((s) => `${s.label.slice(0, 20)} ${s.w} -> ${at(after, s).w}`).join("; ")}`);
  check("1 what stood against the right edge stays against it", rightOnes.length >= 2 && rightOnes.every((s) => Math.abs(at(after, s).x - s.x - grew) <= 2), rightOnes.map((s) => `${s.label.slice(0, 16)} ${s.x - pane.x} -> ${at(after, s).x - wide.x}`).join("; "));
  check("1 the picture is the part laid out again at the new size, not the old picture scaled", wide.picture?.id !== pane.picture?.id && wide.picture?.id === wide.flow?.id && wide.picture?.w === wide.w, JSON.stringify({ was: pane.picture?.id, is: wide.picture?.id, w: wide.picture?.w }));
  const drawn = await page.evaluate((id) => { const i = document.querySelector(`[data-node-id="${id}"] img`); const h = document.querySelector(`[data-node-id="${id}"] [data-flow-host]`); return { img: !!i && i.complete && i.naturalWidth > 0, host: !!h }; }, pane.id);
  check("1 after the release the live copy is put away and the new picture is drawn", drawn.img && !drawn.host, JSON.stringify(drawn));
  await clip("1-pane-widened", pane.id);

  /* 6. one undo */
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(700);
  const undone = await byId(pane.id), undoneSecs = await secsOf(pane);
  check("6 one undo puts the pane, its picture and every part in it back", undone.w === pane.w && undone.h === pane.h && undone.picture?.id === pane.picture?.id && before.every((s) => { const n = at(undoneSecs, s); return n.x === s.x && n.y === s.y && n.w === s.w && n.h === s.h; }), `${undone.w}x${undone.h}`);

  /* 2. narrowed: words wrap, it grows */
  await selectHolder(pane.id, line.id);
  await drag(pane.id, "e", -130 * z, 0);
  await page.waitForTimeout(1200);
  const narrow = await byId(pane.id), nsecs = await secsOf(pane);
  console.log(`   narrowed ${pane.w}x${pane.h} -> ${narrow.w}x${narrow.h}; line ${line.w}x${line.h} -> ${at(nsecs, line).w}x${at(nsecs, line).h}`);
  check("2 narrowed, its words wrap onto more lines and the row is taller", narrow.w < pane.w - 80 && at(nsecs, line).h > line.h + 4, `line ${line.h} -> ${at(nsecs, line).h}`);
  check("2 and the pane grows taller to hold them, what is under the words moving down", narrow.h > pane.h + 4 && at(nsecs, bar).y - narrow.y > bar.y - pane.y + 4, `pane ${pane.h} -> ${narrow.h}; bar ${bar.y - pane.y} -> ${at(nsecs, bar).y - narrow.y}`);
  check("2 nothing in it is left outside it", nsecs.every((s) => s.x + s.w <= narrow.x + narrow.w + 2 && s.y + s.h <= narrow.y + narrow.h + 2), nsecs.filter((s) => s.x + s.w > narrow.x + narrow.w + 2 || s.y + s.h > narrow.y + narrow.h + 2).map((s) => s.label.slice(0, 18)).join("; "));
  await clip("2-pane-narrowed", pane.id);
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(700);

  /* 3. J's own case: a part inside, pulled taller by its bottom handle */
  const head = named(before, "Manager pane head");
  await page.keyboard.press("Escape");
  await clickPart(head.id, 0.6, 0.5);
  const which = (await picked())[0];
  const inner = before.find((s) => s.id === which) ?? head;
  const under = before.filter((s) => s.y >= inner.y + inner.h - 1);
  await drag(inner.id, "s", 0, 40 * z);
  await page.waitForTimeout(1200);
  const tall = await byId(pane.id), tsecs = await secsOf(pane);
  const innerNow = at(tsecs, inner);
  console.log(`   inner "${inner.label}" ${inner.w}x${inner.h} -> ${innerNow.w}x${innerNow.h}; pane ${pane.h} -> ${tall.h}; ${under.length} under it`);
  check("3 a part inside the pick, pulled by its bottom handle, grows", !!which && innerNow.h > inner.h + 20, `${inner.h} -> ${innerNow.h}`);
  /* By as much as its row grew: a pill 18 tall in a 21 px row, pulled to 54, makes the row 54 and everything under it 33 lower, as in the real panel. */
  const push = tall.h - pane.h;
  check("3 and everything under it moves down together (not an empty box growing over them)", under.length >= 2 && push > 10 && under.every((s) => Math.abs((at(tsecs, s).y - s.y) - push) <= 2), under.slice(0, 4).map((s) => `${s.label.slice(0, 14)} +${at(tsecs, s).y - s.y}`).join("; "));
  check("3 and the pick grows by as much to hold it", push > 10 && tsecs.every((s) => s.y + s.h <= tall.y + tall.h + 2), `${pane.h} -> ${tall.h}`);
  await clip("3-inner-taller", pane.id);
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(700);
  const again = await byId(pane.id), againSecs = await secsOf(pane);
  check("6 one undo puts that back too", again.h === pane.h && before.every((s) => { const n = at(againSecs, s); return n.y === s.y && n.h === s.h; }));
}

/* ---- 5. a picture only: scales, and says so ---- */
if (!flat) check("5 a pick taken as a picture only", false, "no pick landed");
else {
  const before = await secsOf(flat);
  const line = named(before, "Manager line");
  const z = await zoomNow();
  await selectHolder(flat.id, line.id);
  const d = await drag(flat.id, "e", 120 * z, 0, { hold: true });
  const note = await page.locator("[data-stretch-note='picture']").innerText().catch(() => "");
  await clip("5-picture-dragging", flat.id, 40);
  await d.release();
  await page.waitForTimeout(800);
  const now = await byId(flat.id), after = await secsOf(flat);
  const k = now.w / flat.w;
  check("5 a pick with no layout copy is a picture: it has none", !flat.flow);
  check("5 pulled by an edge the board says \"picture: scales\"", /picture: scales/.test(note), note);
  check("5 and what is laid on it keeps its share of it", now.w > flat.w + 80 && before.every((s) => { const n = at(after, s); return Math.abs((n.x - now.x) - (s.x - flat.x) * k) <= 1.5 && Math.abs(n.w - s.w * k) <= 1.5; }), `x${k.toFixed(2)}`);
  check("5 its picture is the same picture", now.picture?.id === flat.picture?.id);
  await page.keyboard.press("Control+z");
  await page.waitForTimeout(500);
}

/* ---- 7. frame time, a large part ---- */
if (panel?.flow) {
  const secs = await secsOf(panel);
  const z = await zoomNow();
  await selectHolder(panel.id, secs.slice().sort((a, b) => a.w * a.h - b.w * b.h)[0].id);
  const d = await drag(panel.id, "e", 160 * z, 0, { steps: 24 });
  const f = d?.frames ?? [];
  const mean = f.reduce((a, b) => a + b, 0) / Math.max(1, f.length), worst = Math.max(0, ...f);
  console.log(`   frame time dragging "${panel.label}" (${panel.w}x${panel.h}, ${secs.length} named parts): mean ${mean.toFixed(1)} ms, worst ${worst.toFixed(1)} ms over ${f.length} moves (two animation frames each)`);
  check("7 dragging a large picked part stays live (under 50 ms a move on average)", f.length > 0 && mean < 50, `mean ${mean.toFixed(1)} ms, worst ${worst.toFixed(1)} ms`);
  await clip("7-panel-widened", panel.id);
} else console.log(`   (7: the whole panel ${panel ? "came as a picture only" : "was not picked"}; no frame time)`);

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad} of ${results.length} ok`);
process.exit(bad ? 1 : 0);

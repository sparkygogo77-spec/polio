#!/usr/bin/env node
/**
 * 🔍 FOCUS: ONE INTERFACE PIECE ON ITS OWN, ZOOMED TO FIT; A WHEEL TO SWAP BETWEEN TWO (J, 20 Nov 2026: "if there was a
 * singular thing being worked on I would like the background to not be there and allow the single item selected to be the
 * primary focus ... a cycle type of wheel that maybe slides the two pieces into frame properly and is zoomed in to fit";
 * brief handovers/open/focus-brief.md, his picture handovers/open/focus/j-board-20nov.webp).
 *
 *   1. a picked piece opens in Focus: alone (nothing else drawn), no page frame behind it, zoomed so it fills most of the view;
 *   2. a second pick joins the wheel and slides into frame, alone and zoomed to fit; the wheel's arrow slides the first back;
 *   3. a part moved in Focus is moved on the board; On the board shows both pieces at their document positions, frame back;
 *   4. on the board, a picked part offers Focus and Back to Focus.
 *   5. 🪟 BEZEL item 15 (J, 23 Nov): the wheel is one title card in the toolbar, after "Hide the phone preview", an arrow
 *      each side; the box over the board keeps its other controls (item 12, delete it, is on hold).
 * Real presses only (the crosshair, the bar's buttons, a mouse drag); the document is read with `__studioHistory.doc()`.
 *
 *   npx next dev --webpack -p 3122
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/focus.mjs http://localhost:3122 [shots-dir]
 *
 * Covers: src/features/studio/interface/focus/focus.ts, src/features/studio/interface/focus/FocusBar.tsx, src/features/studio/board/DesktopCanvas.tsx, src/features/studio/page/toolbar.tsx
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3122").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* A made feed: C15 with 36 questions and 46 finished chats (J's key), and one working chat for a pane. */
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k % 50), turns: 1, ...extra });
const C15 = row(15, "Coordinator 15", "work", { kind: "coordinator", lane: "coordinator-15", code: "C15", emoji: "🧭" });
const QBAR = row(16, "Qbar", "work", { code: "QBAR", emoji: "📶", runBy: C15.id, area: "Builder", note: "Building the queue bar.", steps: 50, budget: 120, contextPct: 15 });
const done = Array.from({ length: 46 }, (_, i) => row(100 + i, `Done ${i}`, "done", { code: `D${i}`, runBy: C15.id, report: "You get: a thing." }));
const FEED = {
  decisions: Array.from({ length: 36 }, (_, i) => ({ id: `q${i}`, order: i, about: "qbar", question: `Question ${i}?`, options: [{ key: "a", label: "A" }], answer: "", answeredAt: "", asked: ago(5), by: C15.id, chat: C15.id })),
  merges: [], checks: [], iterations: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C15, QBAR, ...done] }],
};

const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1, reducedMotion: "no-preference" });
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
page.on("pageerror", (e) => errors.push(e.message + (process.env.FOCUS_STACK ? " @ " + (e.stack || "").split("\n").slice(1, 4).join(" | ") : "")));


await openBoard(page, BASE, "solface");
await page.locator("[data-agents-key]").first().waitFor({ timeout: 40_000 }).catch(() => {});
await page.waitForTimeout(1500);
const store = () => page.evaluate(() => window.__studioHistory?.doc?.() ?? null);
const picks = async () => ((await store())?.nodes ?? []).filter((n) => n.hooks?.["data-iface-pick"]);
const shoot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }); };

/** Pick mode, the pointer on `find()`'s part, ↑ until the outline is its box, then the click. Answers the new pick's outer part. */
async function pick(find, label) {
  const target = await page.evaluateHandle(find);
  const rect = await target.evaluate((e) => { const r = e?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; });
  if (!rect) { check(`${label}: the part to pick is on screen`, false); return null; }
  await page.locator("[data-dissect-press]").click();
  const at = [rect.x + Math.min(rect.w / 2, 24), rect.y + Math.min(rect.h / 2, 12)];
  await page.mouse.move(at[0], at[1], { steps: 4 });
  await page.waitForSelector("[data-dissect-outline]", { timeout: 8000 }).catch(() => {});
  for (let i = 0; i < 14; i++) {
    const same = await page.evaluate((r) => { const o = document.querySelector("[data-dissect-outline]")?.getBoundingClientRect(); return !!o && Math.abs(o.width - r.w) < 2 && Math.abs(o.height - r.h) < 2 && Math.abs(o.x - r.x) < 2; }, rect);
    if (same) break;
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(120);
  }
  const before = (await picks()).length;
  await page.mouse.click(at[0], at[1]);
  await page.waitForFunction((n) => (window.__studioHistory?.doc?.()?.nodes ?? []).filter((x) => x.hooks?.["data-iface-pick"]).length > n, before, { timeout: 25_000 }).catch(() => {});
  await page.mouse.move(700, 500);
  await page.waitForTimeout(2500);
  const all = await picks();
  return all.length > before ? all[all.length - 1] : null;
}

/** What the board draws now: Focus's piece, the frame, each drawn part's box, the pane. */
const seen = () => page.evaluate(() => {
  const board = document.querySelector("[data-board-tool]");
  const pane = document.querySelector("[data-studio-pane]")?.getBoundingClientRect();
  const frame = document.querySelector("[data-frame]");
  const label = document.querySelector("[data-page-label]");
  const box = (e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
  return {
    focus: board?.getAttribute("data-board-focus") ?? null,
    frame: frame ? getComputedStyle(frame).visibility : "none",
    label: label ? getComputedStyle(label).visibility : "none",
    pane: pane ? { x: pane.x, y: pane.y, w: pane.width, h: pane.height } : null,
    drawn: Object.fromEntries([...document.querySelectorAll("[data-board-zoom] [data-node-id]")].map((e) => [e.getAttribute("data-node-id"), box(e)])),
    bar: (document.querySelector("[data-focus-cycler]") ?? document.querySelector("[data-focus-bar]"))?.getAttribute("data-on") ?? null, /* the wheel card (coordinator panel since MODELFOCUS), else the box */
    wheel: document.querySelector("[data-focus-turn]") ? document.querySelector("[data-focus-cycler]")?.getAttribute("data-count") ?? null : null,
    name: document.querySelector("[data-focus-name]")?.textContent ?? null,
  };
});
const pieceOf = (doc, root) => new Set([root.id, ...doc.nodes.filter((n) => n.hooks?.["data-in"] === root.hooks?.["data-pick-key"]).map((n) => n.id)]);

/** Focus shows `root` alone, no frame, zoomed to fit. */
async function alone(n, root, others) {
  const doc = await store(), s = await seen();
  const mine = pieceOf(doc, root);
  const drawn = Object.keys(s.drawn);
  check(`${n}: Focus is on that piece`, s.focus === root.id && s.bar === "1", `focus ${s.focus}, bar ${s.bar}`);
  check(`${n}: it is alone (every drawn part is its own, none of another piece)`, drawn.length > 0 && drawn.every((id) => mine.has(id)) && others.every((o) => !s.drawn[o.id]), `${drawn.length} drawn, ${mine.size} in the piece`);
  check(`${n}: no board behind it (the page frame and its name are not drawn)`, s.frame === "hidden" && s.label === "hidden", `frame ${s.frame}, label ${s.label}`);
  const b = s.drawn[root.id], p = s.pane;
  const fill = b && p ? Math.max(b.w / p.w, b.h / p.h) : 0;
  const inside = !!b && !!p && b.x >= p.x - 1 && b.y >= p.y - 1 && b.x + b.w <= p.x + p.w + 1 && b.y + b.h <= p.y + p.h + 1;
  const mid = b && p ? [Math.abs(b.x + b.w / 2 - (p.x + p.w / 2)), Math.abs(b.y + b.h / 2 - (p.y + p.h / 2))] : [999, 999];
  check(`${n}: zoomed to fit (it fills most of the view, whole, in the middle)`, fill >= 0.7 && inside && mid[0] < 30 && mid[1] < 60, `fills ${(fill * 100).toFixed(0)}% of the pane, ${b ? `${Math.round(b.w)}×${Math.round(b.h)}` : "not drawn"} in ${p ? `${Math.round(p.w)}×${Math.round(p.h)}` : "?"}, off middle ${mid.map(Math.round)}, drawn ${b ? (b.w / root.w).toFixed(2) : "?"}× its size`);
  return s;
}

/* The slides, as the board says them. */
await page.evaluate(() => {
  window.__slides = [];
  new MutationObserver(() => { const v = document.querySelector("[data-focus-slide]")?.getAttribute("data-focus-slide"); if (v && window.__slides[window.__slides.length - 1] !== v) window.__slides.push(v); })
    .observe(document.body, { subtree: true, attributes: true, attributeFilter: ["data-focus-slide"] });
});

/* 1. One pick: Focus. */
const A = await pick(() => [...document.querySelectorAll("[data-side-panel], [data-control-console], [data-keys-panel]")].find((e) => e.getBoundingClientRect().width > 40), "side panel");
check("1: a picked piece landed", !!A, A ? `${A.label} ${A.w}×${A.h} at ${A.x},${A.y}` : "none");
if (A) { await alone("1", A, []); await shoot("1-focus-one"); }

/* 2. A second pick, made while the first is in Focus. */
for (let i = 0; i < 3 && !(await page.locator("[data-manager-pane]").count()); i++) {
  await page.locator("[data-agents-key]").first().click().catch(() => {});
  await page.waitForSelector("[data-manager-pane]", { timeout: 8_000 }).catch(() => {});
}
await page.waitForTimeout(1200);
const B = await pick(() => [...document.querySelectorAll("[data-manager-pane]")].find((e) => e.getBoundingClientRect().height > 30), "chat pane");
check("2: a second piece landed", !!B, B ? `${B.label} ${B.w}×${B.h} at ${B.x},${B.y}` : "none");
if (A && B) {
  const s2 = await alone("2 (second pick)", B, [A]);
  check("2: the wheel is there with both pieces, the new one in frame", s2.wheel === "2" && s2.name === B.label, `wheel ${s2.wheel}, in frame "${s2.name}"`);
  check("2: the card offers On the board", (await page.locator("[data-focus-press='board']").count()) === 1);
  const up = await page.evaluate(() => {
    const c = document.querySelector("[data-focus-cycler]"), hide = document.querySelector("[data-companion-toggle]");
    const cr = c?.getBoundingClientRect(), hr = hide?.getBoundingClientRect(), pane = document.querySelector("[data-studio-pane]")?.getBoundingClientRect();
    return { floating: document.querySelectorAll("[data-focus-bar] [data-focus-name], [data-focus-bar] [data-focus-turn], [data-focus-side], [data-focus-wheel]").length, box: document.querySelectorAll("[data-focus-bar] [data-focus-own]").length, after: !!cr && !!hr && cr.left >= hr.right - 1 && Math.abs((cr.top + cr.height / 2) - (hr.top + hr.height / 2)) < 12, abovePane: !!cr && !!pane && cr.bottom <= pane.top + 1, names: document.querySelectorAll("[data-focus-name]").length };
  });
  check("5: the box over the board stays (item 12 on hold) but has no wheel or name in it", up.floating === 0 && up.box === 1, JSON.stringify(up));
  check("5: only the piece in frame is named", up.names === 1, JSON.stringify(up));
  await shoot("2-focus-second");
  await page.evaluate(() => { window.__slides.length = 0; });
  await page.locator('[data-focus-turn="1"]').click();
  await page.waitForTimeout(900);
  const s3 = await alone("2 (wheel turned)", A, [B]);
  const slides = await page.evaluate(() => window.__slides);
  check("2: the wheel slid one out and the next in", slides.includes("out-next") && slides.includes("in-next"), slides.join(", ") || "no slide seen");
  check("2: the wheel names the piece now in frame", s3.name === A.label, `"${s3.name}"`);
  await shoot("2-focus-turned");
  const zA = s3.drawn[A.id] ? s3.drawn[A.id].w / A.w : 0, zB = s2.drawn[B.id] ? s2.drawn[B.id].w / B.w : 0;
  check("2: each piece has its own fit", zA > 0 && zB > 0 && Math.abs(zA - zB) > 0.02, `first ${zA.toFixed(2)}×, second ${zB.toFixed(2)}×`);

  /* 3. An edit in Focus is on the board. */
  const doc0 = await store();
  const inner = doc0.nodes.filter((n) => n.hooks?.["data-in"] === A.hooks["data-pick-key"] && s3.drawn[n.id]).sort((a, b) => a.w * a.h - b.w * b.h)[0];
  const ib = inner ? s3.drawn[inner.id] : null;
  if (ib) {
    await page.mouse.move(ib.x + ib.w / 2, ib.y + ib.h / 2);
    await page.mouse.down();
    await page.mouse.move(ib.x + ib.w / 2 + 30, ib.y + ib.h / 2 + 24, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(700);
  }
  const doc1 = await store();
  const moved = doc1.nodes.filter((n) => { const was = doc0.nodes.find((o) => o.id === n.id); return was && (was.x !== n.x || was.y !== n.y); });
  check("3: a part dragged in Focus moves in the document", moved.length > 0 && moved.every((m) => pieceOf(doc1, A).has(m.id)), moved.map((m) => `${m.label} to ${m.x},${m.y}`).join("; ") || "nothing moved");
  await page.keyboard.press("Escape");
  await page.locator("[data-focus-press='board']").click();
  await page.waitForTimeout(1200);
  const s4 = await seen(), doc2 = await store();
  const a4 = s4.drawn[A.id], b4 = s4.drawn[B.id];
  const rA = doc2.nodes.find((n) => n.id === A.id), rB = doc2.nodes.find((n) => n.id === B.id);
  check("3: On the board leaves Focus and draws the page frame again", s4.focus === null && s4.frame === "visible", `focus ${s4.focus}, frame ${s4.frame}`);
  const z = a4 ? a4.w / rA.w : 0;
  const apart = a4 && b4 ? [Math.abs((b4.x - a4.x) / z - (rB.x - rA.x)), Math.abs((b4.y - a4.y) / z - (rB.y - rA.y))] : [999, 999];
  check("3: both pieces are drawn, at their document positions", !!a4 && !!b4 && apart[0] < 2 && apart[1] < 2, `${z.toFixed(2)}×, off by ${apart.map((v) => v.toFixed(1))}`);
  const m = moved[0];
  const m4 = m ? s4.drawn[m.id] : null;
  check("3: the part moved in Focus is where it was put, on the board", !!m && !!m4 && !!a4 && Math.abs((m4.x - a4.x) / z - (m.x - rA.x)) < 2 && Math.abs((m4.y - a4.y) / z - (m.y - rA.y)) < 2 && doc2.nodes.find((n) => n.id === m.id).x === m.x, m ? `${m.label} at ${m.x},${m.y}` : "none");
  await shoot("3-on-the-board");

  /* 4. From the board back into Focus; a piece that is not part of a site. */
  check("4: the board offers Back to Focus", (await page.locator("[data-focus-back]").count()) === 1);
  if (b4) await page.mouse.click(b4.x + Math.min(b4.w / 2, 20), b4.y + Math.min(b4.h / 2, 20));
  await page.waitForTimeout(500);
  const offers = (await page.locator("[data-focus-press='focus']").count()) === 1;
  check("4: a picked part offers Focus", offers);
  if (offers) {
    await page.locator("[data-focus-press='focus']").click();
    await page.waitForTimeout(900);
    const s5 = await alone("4 (Focus from the board)", B, [A]);
    check("4: the picked piece is the one in frame", s5.name === B.label, `"${s5.name}"`);
    await page.locator("[data-focus-own]").click();
    await page.waitForTimeout(400);
    const own = (await store()).nodes.find((n) => n.id === B.id)?.hooks?.["data-own-size"];
    check("4: On its own marks the piece as not part of a site", own === "1" && (await page.locator('[data-focus-own="1"]').count()) === 1, `data-own-size ${own}`);
    await shoot("4-focus-from-board");
  }
}

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);

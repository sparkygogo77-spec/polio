#!/usr/bin/env node
/**
 * 🧲 DRAGIMG: DRAGGING A PART OF AN IMPORTED INTERFACE MOVES ITS PICTURE WITH IT (J, Mark up 28 Nov 2026: "currently
 * cant drag the assets on a imported interface and keep the image it gives me a new box and everything doesnt move its
 * a still picture"; brief Pleo/handovers/open/dragimg-brief.md).
 *
 * Two pieces of the Builder are picked onto an Interface board, as J did: the C-Panel's send screen (the docked
 * panel's message box and the keys around it) and a question card. On each, one small part is dragged; then, read
 * off the screen:
 *   1. the part's pixels are at the new place (they look as the part did before the drag);
 *   2. they are gone from the old place (it no longer looks as the part did);
 *   3. no page errors.
 * Real presses only.
 *
 *   npx next dev --webpack -p 3129
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/dragimg.mjs http://localhost:3129 [shots-dir]
 *
 * Covers: src/features/studio/interface/pick/dissect.ts, src/features/studio/interface/pick/snapshot.ts, src/features/studio/interface/toBoard.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3129").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k % 50), turns: 1, ...extra });
const C35 = row(35, "Coordinator 35", "work", { kind: "coordinator", lane: "coordinator-35", code: "C35", emoji: "🧭" });
const ASK = row(31, "ASK", "work", { code: "ASK", emoji: "🎯", runBy: C35.id, area: "Builder", note: "Asking.", steps: 20, budget: 120, contextPct: 10 });
const FEED = {
  decisions: [{
    id: "q-drag", order: 0, about: "ask", question: "Move the send key under the box?",
    what: "The send key sits under the message box.", why: "It is easier to reach.", how: "One lane after your pick.",
    options: [{ key: "under", label: "Under the box", desc: "Nothing else moves.", pick: true }, { key: "right", label: "Keep it right", desc: "As today." }],
    answer: "", answeredAt: "", asked: ago(5), by: ASK.id, askedBy: ASK.id, chat: ASK.id,
  }],
  merges: [], checks: [], iterations: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C35, ASK] }],
};

const browser = await chromium.launch({ args: ["--no-sandbox"] });
let failed = "";
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url());
    const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(b) });
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (r.request().method() === "POST") return json({ ok: true });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (/\[stretch\]|\[dragimg\]/.test(m.text())) console.log(`   (page) ${m.text().slice(0, 240)}`); });
  const shoot = async (name) => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` }).catch(() => {}); };
  const doc = () => page.evaluate(() => window.__studioHistory?.doc?.() ?? null);

  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);
  if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
  await page.waitForSelector("[data-terminal-line]", { timeout: 30_000 });
  await page.waitForTimeout(800);

  /** Pick the element `find` names (run in the page, answering its box) with the pick key, as J does. */
  const pick = async (find, label) => {
    const before = ((await doc())?.nodes ?? []).filter((n) => n.hooks?.["data-pick-key"]).map((n) => n.id);
    const rect = await page.evaluate(find);
    if (!rect) return null;
    await page.locator("[data-dissect-press]").click();
    const at = [rect.x + 4, rect.y + 4];
    await page.mouse.move(at[0], at[1], { steps: 4 });
    await page.waitForSelector("[data-dissect-outline]", { timeout: 8000 }).catch(() => {});
    for (let i = 0; i < 16; i++) {
      const same = await page.evaluate((r) => { const o = document.querySelector("[data-dissect-outline]")?.getBoundingClientRect(); return !!o && Math.abs(o.width - r.w) < 2 && Math.abs(o.height - r.h) < 2; }, rect);
      if (same) break;
      await page.keyboard.press("ArrowUp");
      await page.waitForTimeout(120);
    }
    await page.mouse.click(at[0], at[1]);
    await page.waitForFunction((had) => (window.__studioHistory?.doc?.()?.nodes ?? []).some((x) => x.hooks?.["data-pick-key"] && !had.includes(x.id)), before, { timeout: 60_000 }).catch(() => {});
    await page.waitForTimeout(2500);
    if (await page.locator("[data-dissect-press][data-on='1']").count()) await page.keyboard.press("Escape");
    const shot = ((await doc())?.nodes ?? []).find((n) => n.hooks?.["data-pick-key"] && !before.includes(n.id));
    console.log(`   ${label}: ${shot ? `picked "${shot.label}" ${shot.w}×${shot.h}, flow copy: ${shot.flow ? "yes" : "no"}` : "no pick landed"}`);
    return shot ?? null;
  };

  /** A picture of the screen's box `r`, as rows of RGB, read in the page. */
  const pixels = async (r) => {
    /* Inside the part's rounded corners: there the ground behind it shows, which differs on purpose. */
    const i = Math.min(4, Math.floor(Math.min(r.w, r.h) / 5));
    const png = await page.screenshot({ clip: { x: Math.round(r.x) + i, y: Math.round(r.y) + i, width: Math.round(r.w) - 2 * i, height: Math.round(r.h) - 2 * i } });
    return png.toString("base64");
  };
  /** How unlike two same-sized screen pictures are: the mean difference per channel, 0 to 255. */
  const unlike = (a, b) => page.evaluate(async ([a, b]) => {
    const read = async (s) => { const bm = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob()); const c = new OffscreenCanvas(bm.width, bm.height); const x = c.getContext("2d"); x.drawImage(bm, 0, 0); return x.getImageData(0, 0, bm.width, bm.height); };
    const [p, q] = await Promise.all([read(a), read(b)]);
    if (p.width !== q.width || p.height !== q.height) return 255;
    let sum = 0;
    for (let i = 0; i < p.data.length; i += 4) sum += Math.abs(p.data[i] - q.data[i]) + Math.abs(p.data[i + 1] - q.data[i + 1]) + Math.abs(p.data[i + 2] - q.data[i + 2]);
    return sum / (p.data.length / 4) / 3;
  }, [a, b]);
  /** How much is drawn in a screen picture: the spread of its pixels (a flat box answers about 0). */
  const busy = (a) => page.evaluate(async (s) => {
    const bm = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob()); const c = new OffscreenCanvas(bm.width, bm.height); const x = c.getContext("2d"); x.drawImage(bm, 0, 0);
    const d = x.getImageData(0, 0, bm.width, bm.height).data; let m = 0; const n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) m += d[i] + d[i + 1] + d[i + 2];
    m /= n * 3; let v = 0;
    for (let i = 0; i < d.length; i += 4) v += Math.abs((d[i] + d[i + 1] + d[i + 2]) / 3 - m);
    return v / n;
  }, a);

  /** Parts of `shot` a press reaches on screen, small enough to drag into open board beside the piece. */
  const reach = (key) => page.evaluate((key) => {
    const out = [];
    const nodes = window.__studioHistory?.doc?.()?.nodes ?? [];
    for (const el of document.querySelectorAll("[data-node-id]")) {
      const id = el.getAttribute("data-node-id");
      const n = nodes.find((x) => x.id === id);
      if (n?.hooks?.["data-in"] !== key) continue;
      const r = el.getBoundingClientRect();
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      if (r.width < 16 || r.height < 14 || r.width > 260 || r.height > 120 || x > innerWidth - 40 || y > innerHeight - 40 || x < 40 || y < 60) continue;
      if (document.elementFromPoint(x, y)?.closest("[data-node-id]") !== el) continue;
      /* Nothing of the piece's own laid over it but itself: a leaf. */
      const inner = nodes.filter((m) => m.id !== id && m.hooks?.["data-in"] === key && m.x >= n.x - 1 && m.y >= n.y - 1 && m.x + m.w <= n.x + n.w + 1 && m.y + m.h <= n.y + n.h + 1).length;
      out.push({ id, name: n.label, x: r.x, y: r.y, w: r.width, h: r.height, inner });
    }
    return out;
  }, key);

  const fit = async () => { await page.keyboard.press("Escape"); await page.mouse.move(5, 500); await page.waitForTimeout(500); };

  /** Drag one part of the piece to open board on its left and read the screen where it was and where it went. */
  const dragOne = async (shot, label) => {
    await fit();
    /* The whole piece in view, zoomed as it lands (FOCUS): its parts are on screen. */
    const parts = (await reach(shot.hooks["data-pick-key"])).filter((p) => p.inner === 0);
    const busyOf = [];
    for (const p of parts) busyOf.push({ p, b: await busy(await pixels(p)) });
    busyOf.sort((a, b) => b.b - a.b);
    const one = busyOf[0]?.p;
    check(`${label}: a part with something drawn on it can be reached`, !!one && busyOf[0].b > 6, one ? `"${one.name}" ${Math.round(one.w)}×${Math.round(one.h)}, drawn ${busyOf[0].b.toFixed(1)}` : `${parts.length} parts`);
    if (!one) return;
    const was = await pixels(one);
    /* Left of the piece, into empty board: the new place shows only what the part carries. */
    const pieceBox = await page.evaluate((id) => { const r = document.querySelector(`[data-node-id="${id}"]`)?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; }, shot.id);
    /* Open board on the page (a piece is laid at the page's left edge, and what is off the page is cut): right of the piece when the screen has room, else above it. */
    const right0 = pieceBox.x + pieceBox.w + 60, above0 = pieceBox.y - 40 - one.h;
    const [dx, dy] = right0 + one.w < 1180 ? [Math.round(right0 - one.x), 0] : [0, Math.round(above0 - one.y)];
    const from = { x: one.x + one.w / 2, y: one.y + one.h / 2 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 4, from.y + 6, { steps: 3 });
    await page.mouse.move(from.x + dx, from.y + dy, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(400);
    await fit();
    await page.waitForTimeout(2500);
    const moved = await page.evaluate((id) => { const r = document.querySelector(`[data-node-id="${id}"]`)?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; }, one.id);
    check(`${label}: the part moved clear of where it was`, !!moved && (Math.abs(moved.x - one.x) > one.w + 10 || Math.abs(moved.y - one.y) > one.h + 10), moved ? `by ${Math.round(moved.x - one.x)}, ${Math.round(moved.y - one.y)} (asked ${dx}, ${dy})` : "gone");
    if (!moved) return;
    await shoot(`${label}-after`);
    const thereP = await pixels({ ...moved, w: one.w, h: one.h }), leftP = await pixels(one);
    if (SHOTS) for (const [k, v] of [["was", was], ["there", thereP], ["left", leftP]]) writeFileSync(`${SHOTS}/${label}-${k}.png`, Buffer.from(v, "base64"));
    const there = await unlike(was, thereP);
    const left = await unlike(was, leftP);
    check(`${label}: its picture is at the new place`, there < 35, `unlike ${there.toFixed(1)} of 255`);
    check(`${label}: its picture is gone from the old place`, left > 35, `unlike ${left.toFixed(1)} of 255`);
  };

  /* 1. The C-Panel's send screen: the message box and the keys round it, as J picked it. */
  const send = await pick(() => {
    let e = document.querySelector("[data-terminal-line]");
    while (e && e.parentElement) { const r = e.getBoundingClientRect(); if (r.width >= 300 && r.height >= 220) break; e = e.parentElement; }
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  }, "send screen");
  check("the send screen is on the board", !!send);
  await shoot("1-send-picked");
  if (send) await dragOne(send, "send");

  /* 2. Another: a question card. */
  await page.locator('[data-head-open="questions"]').first().click();
  await page.locator('[data-inbox-tab="questions"]').first().click().catch(() => {});
  await page.waitForSelector('[data-inbox-card="question"]', { timeout: 15_000 });
  await page.waitForTimeout(600);
  const card = await pick(() => { const r = document.querySelector('[data-inbox-card="question"]').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, "question card");
  await page.locator('[data-head-open="questions"]').first().click().catch(() => {});
  await page.waitForTimeout(1200);
  check("the question card is on the board", !!card);
  if (card) await dragOne(card, "card");

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  failed = e?.stack ?? String(e);
} finally {
  await browser.close();
}
if (failed) { console.log(` FAIL threw — ${failed}`); results.push(false); }
const ok = results.filter(Boolean).length;
console.log(`\n${ok}/${results.length} passed`);
process.exit(ok === results.length ? 0 : 1);

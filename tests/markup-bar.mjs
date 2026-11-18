#!/usr/bin/env node
/**
 * 🧰 MBAR: THE WHOLE MARK UP TOOLBAR SITS ABOVE THE COORDINATOR'S MESSAGE BOX (J, 2026-11-17: "markups should have
 * its entire toolbar put above the textbox of the coordinator terminal response box. Move should be in there instead
 * of a tool bar on the bottom of the screen with those pink colors im not a fan of that"; brief
 * handovers/open/markup-bar-brief.md).
 *
 *   1. pressing Mark up with the Agents panel closed opens the panel, and the tool row (Draw, Arrow, Area, Move,
 *      Rename, Focus, Undo, Send with its count, Snapshot, Done) is one row directly above the message box;
 *   2. there is no bar at the bottom of the screen, and no pink in the row or round the screen;
 *   3. each tool still makes its mark (a stroke, an area, a move, a rename, Focus), and the edit list is above the row;
 *   4. the message box takes typing while J marks up: its words are the note the row's one Send carries;
 *   5. the edits are kept through a close; Done gives the site panel back and the board is where it was, to the pixel.
 *
 *   npx next start -p 3147          (a build of this branch)
 *   node tests/markup-bar.mjs http://127.0.0.1:3147 [fixtures folder with sites/<name>/site/document.json]
 *
 * Covers: src/features/markup/MarkupLayer.tsx, src/features/markup/store.ts, src/features/markup/register.ts, src/features/agents/panel/MessageVoid.tsx, src/features/agents/AgentsManager.tsx
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3147").replace(/\/$/, "");
const SINK = process.argv[3] ?? process.env.SINK ?? "";
const HELPER = "http://127.0.0.1:47821";
const SHOTS = process.env.MARKUP_SHOTS ?? "";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const posts = [];
const errors = [];
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C14 = { id: uid(14), name: "Coordinator 14", kind: "coordinator", state: "work", lane: "coordinator-14", code: "TOOLS", emoji: "🧰", lastSeen: new Date().toISOString(), turns: 1, messages: [{ at: new Date().toISOString(), text: "Ready for your edits." }] };
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C14] }] };
async function standIn(ctx, origin) {
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { const b = JSON.parse(r.request().postData() ?? "{}"); posts.push({ path: u.pathname, ...b }); return json({ ok: true, kind: b.kind, target: b.target, at: new Date().toISOString() }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
}
const settled = (page) => page.evaluate(() => JSON.stringify({
  boxes: [...document.querySelectorAll("[data-node-id]")].map((e) => { const r = e.getBoundingClientRect(); return [e.getAttribute("data-node-id"), Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; }),
  doc: (() => { const d = window.__studioHistory?.doc?.(); return d ? { nodes: d.nodes, frameWidth: d.frameWidth, zoom: d.zoom } : null; })(),
}));
function diffOf(a, b) {
  if (a === b) return "";
  const A = JSON.parse(a), B = JSON.parse(b);
  const i = A.boxes.findIndex((x, j) => JSON.stringify(x) !== JSON.stringify(B.boxes[j]));
  if (i >= 0) return `box ${JSON.stringify(A.boxes[i])} → ${JSON.stringify(B.boxes[i])} (${A.boxes.length} → ${B.boxes.length})`;
  return `the document, or its frame or zoom ${A.doc?.frameWidth}/${A.doc?.zoom} → ${B.doc?.frameWidth}/${B.doc?.zoom}`;
}
async function dragTo(page, from, to, steps = 12) {
  await page.mouse.move(from[0], from[1]); await page.mouse.down();
  await page.mouse.move(from[0] + (to[0] - from[0]) / 3, from[1] + (to[1] - from[1]) / 3, { steps: 4 });
  await page.mouse.move(to[0], to[1], { steps }); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(150);
}
/**
 * The same board, give or take the fit: opening the Agents panel makes the board fit the room beside it, and giving
 * the site panel back fits it again, so a box may land half a pixel off (as it does when J opens and closes the panel
 * himself). Every part is still there, in the same order, within a pixel.
 */
function near(a, b) {
  const A = JSON.parse(a), B = JSON.parse(b);
  return A.boxes.length === B.boxes.length && A.boxes.every((x, i) => x[0] === B.boxes[i][0] && [1, 2, 3, 4].every((k) => Math.abs(x[k] - B.boxes[i][k]) <= 1))
    && JSON.stringify(A.doc?.nodes) === JSON.stringify(B.doc?.nodes) && A.doc?.frameWidth === B.doc?.frameWidth && Math.abs((A.doc?.zoom ?? 0) - (B.doc?.zoom ?? 1)) < 0.002;
}
const settle = async (page) => { let s = await settled(page); for (let i = 0, same = 0; i < 20 && same < 3; i++) { await page.waitForTimeout(1000); const b = await settled(page); same = b === s ? same + 1 : 0; s = b; } return s; };
const edits = (page) => page.evaluate(() => window.__markup?.edits?.() ?? null);
const kinds = async (page) => ((await edits(page)) ?? []).map((e) => e.kind);

/** Named parts on the board, visible, the top thing at their middle, clear of the screen's edges. */
const boardParts = (page) => page.evaluate(() => {
  const frame = document.querySelector("[data-frame]")?.getBoundingClientRect();
  const all = [...document.querySelectorAll("[data-node-id]")].map((e) => {
    const r = e.getBoundingClientRect(), id = e.getAttribute("data-node-id");
    const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
    const top = document.elementsFromPoint(cx, cy).find((x) => !x.closest("[data-markup-layer]"))?.closest("[data-node-id]")?.getAttribute("data-node-id");
    return { id, x: r.x, y: r.y, w: r.width, h: r.height, cx, cy, top: top === id };
  }).filter((p) => p.top && p.w >= 30 && p.h >= 16 && frame && p.x > frame.x && p.y > 90 && p.y + p.h < innerHeight - 40 && p.x + p.w < innerWidth - 20);
  all.sort((a, b) => a.w * a.h - b.w * b.h);
  const a = all[0], b = all.find((p) => p !== a && Math.hypot(p.cx - a.cx, p.cy - a.cy) > 80);
  return a && b ? [a, b] : null;
});
/** Words on the board to rename: the page's own words inside a part's drawing, where the pointer reaches them. */
const someWords = (page) => page.evaluate(() => {
  for (const e of document.querySelectorAll("[data-node-id] [data-part-drawn], [data-node-id] [data-part-drawn] *")) {
    if (![...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim().length >= 3) || /^This picture is not/.test(e.innerText)) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 20 || r.height < 8 || r.y < 90 || r.bottom > innerHeight - 40 || r.x < 0 || r.right > innerWidth) continue;
    const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
    const top = document.elementsFromPoint(cx, cy).find((x) => !x.closest("[data-markup-layer]"));
    if (top && (top === e || e.contains(top) || top.contains(e) || top.closest("[data-node-id]") === e.closest("[data-node-id]"))) return { x: cx, y: cy, text: e.innerText.trim() };
  }
  return null;
});

/** Where the row is, what is in it, and every colour it and the layer's frame are drawn in. */
const rowOf = (page) => page.evaluate(() => {
  const bar = document.querySelector("[data-markup-bar]"), box = document.querySelector("[data-void-text-input]");
  if (!bar) return null;
  const r = (e) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height, r: b.right, b: b.bottom }; };
  const form = bar.closest("[data-void-input]");
  /* Pink: a strong red-violet (hue 300 to 350), as the old bar's #ff3b6b, #ffb0c4 and #ffe1ea were. */
  const pink = (c) => {
    const m = /rgba?\(([^)]+)\)/.exec(c);
    if (!m) return false;
    const [R, G, B, A = 1] = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
    if (A < 0.15) return false;
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B), d = mx - mn;
    if (d < 20) return false;
    const h = (mx === R ? ((G - B) / d + 6) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4) * 60;
    return h >= 300 && h <= 350;
  };
  const found = [];
  const ui = bar.closest("[data-markup-ui]") ?? bar;
  for (const e of [ui, ...ui.querySelectorAll("*"), document.querySelector("[data-markup-ink]")].filter(Boolean)) {
    if (e.closest("[data-markup-stroke]")) continue;
    const st = getComputedStyle(e);
    for (const k of ["color", "backgroundColor", "borderTopColor", "borderLeftColor", "outlineColor"]) {
      if ((k.startsWith("border") && parseFloat(st.borderTopWidth) === 0) || (k === "outlineColor" && st.outlineStyle === "none")) continue;
      if (pink(st[k])) found.push(`${e.tagName.toLowerCase()}${[...e.attributes].filter((a) => a.name.startsWith("data-markup")).map((a) => `[${a.name}]`).join("")} ${k} ${st[k]}`);
    }
  }
  const low = document.elementsFromPoint(innerWidth / 2, innerHeight - 30).concat(document.elementsFromPoint(innerWidth * 0.7, innerHeight - 30));
  return {
    where: bar.getAttribute("data-markup-bar"), bar: r(bar), box: box ? r(box) : null, form: form ? r(form) : null,
    inForm: !!form && !!box && form.contains(box), inLayer: !!bar.closest("[data-markup-layer]"),
    before: !!box && !!(bar.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING),
    tools: [...bar.querySelectorAll("[data-markup-tool]")].map((b) => b.getAttribute("data-markup-tool")),
    tops: [...bar.querySelectorAll("button")].map((b) => Math.round(b.getBoundingClientRect().top)),
    has: Object.fromEntries(["undo", "send", "snapshot", "close", "note"].map((k) => [k, !!bar.querySelector(`[data-markup-${k}]`)])),
    lowUi: low.some((e) => e.closest("[data-markup-bar], [data-markup-list], [data-markup-ui]")),
    list: (() => { const l = document.querySelector("[data-markup-list]"); return l ? { ...r(l), inForm: !!form && form.contains(l) } : null; })(),
    pink: found,
  };
});

async function onBoard(browser, label, open) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
  await standIn(ctx, new URL(BASE).origin);
  await ctx.route("https://api.github.com/**", (r) => r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => errors.push(`${label}: ${e.message}`));
  await open(page);
  let before = await settled(page);
  for (let i = 0, same = 0; i < 20 && same < 3; i++) { await page.waitForTimeout(1000); const b = await settled(page); same = b === before ? same + 1 : 0; before = b; }

  /* 1. Mark up, with the Agents panel closed. */
  const panelWas = await page.locator("[data-agents-docked]").count();
  await page.locator("[data-markup-button]").click();
  const layer = await page.locator("[data-markup-layer]").waitFor({ timeout: 10000 }).then(() => true).catch(() => false);
  await page.locator("[data-void-input] [data-markup-bar]").waitFor({ timeout: 15000 }).catch(() => {});
  let row = await rowOf(page);
  check(`${label} 1: Mark up opens the Agents panel when it is closed, on the coordinator's messages`, layer && panelWas === 0 && (await page.locator("[data-agents-docked] [data-message-void]").count()) === 1);
  check(`${label} 1: the tool row is in the message box's own form, directly above the box`, !!row && row.where === "panel" && row.inForm && !row.inLayer && row.before && !!row.box && row.bar.b <= row.box.y + 1 && row.box.y - row.bar.b < 14 && row.bar.x >= row.form.x && row.bar.r <= row.form.r + 1, JSON.stringify(row && { where: row.where, bar: row.bar, box: row.box }));
  if (!row || row.where !== "panel") { if (SHOTS && label === "solface") await page.screenshot({ path: join(SHOTS, "base.png") }); await ctx.close(); return; }
  check(`${label} 1: Draw, Arrow, Area, Move, Rename and Focus are all in it, with Undo, Send, Snapshot and Done; the box below is its note`, ["auto", "arrow", "area", "move", "rename", "focus"].every((t) => row.tools.includes(t)) && row.has.undo && row.has.send && row.has.snapshot && row.has.close && !row.has.note, JSON.stringify({ tools: row.tools, has: row.has }));
  check(`${label} 1: it is one row`, new Set(row.tops).size === 1 && row.bar.h <= 30, JSON.stringify({ tops: [...new Set(row.tops)], h: row.bar.h }));
  check(`${label} 2: no bar at the bottom of the screen`, !row.lowUi && (await page.locator("[data-markup-layer] [data-markup-bar]").count()) === 0);
  check(`${label} 2: no pink in the row or round the screen`, row.pink.length === 0, row.pink.slice(0, 4).join(" | "));
  const hit = await page.evaluate(() => {
    const at = (sel) => { const e = document.querySelector(sel); if (!e) return false; const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!top && (top === e || e.contains(top)); };
    return { tool: at("[data-markup-tool='move']"), box: at("[data-void-text-input]"), board: !!document.elementFromPoint(innerWidth * 0.7, innerHeight / 2)?.closest("[data-markup-layer]") };
  });
  check(`${label} 2: the row and the message box take presses; everywhere else the layer still does`, hit.tool && hit.box && hit.board, JSON.stringify(hit));

  /* 3. Each tool makes its mark. */
  const two = await boardParts(page);
  let n = 0;
  if (two) {
    const [a, b] = two;
    await dragTo(page, [b.x + 3, b.cy], [b.x + b.w - 3, b.cy + 1]);
    check(`${label} 3: Draw makes a stroke that names what it crossed`, (await kinds(page))[n++] === "stroke" && !!(await edits(page))?.[0]?.elements?.some((e) => e.nodeId === b.id));
    await page.locator("[data-markup-tool='area']").click();
    await dragTo(page, [Math.max(a.x - 6, 2), Math.max(a.y - 6, 62)], [a.x + a.w + 6, a.y + a.h + 6]);
    check(`${label} 3: Area boxes part of the screen`, (await kinds(page))[n++] === "area" && (await page.locator("[data-markup-area]").count()) === 1, (await kinds(page)).join());
    await page.locator("[data-markup-tool='move']").click();
    check(`${label} 3: Move is a tool in the row like the others, and lights in the panel's colour`, await page.evaluate(() => { const b = document.querySelector("[data-markup-tool='move']"), o = document.querySelector("[data-markup-tool='area']"); return b.getAttribute("aria-pressed") === "true" && !!b.closest("[data-void-input]") && getComputedStyle(b).backgroundColor !== getComputedStyle(o).backgroundColor; }));
    await dragTo(page, [a.cx, a.cy], [b.cx, b.cy]);
    const k = (await kinds(page))[n];
    check(`${label} 3: Move picks a part up and drops it (a move or a swap)`, k === "move" || k === "swap", String(k));
    if (k === "move" || k === "swap") n++;
  } else console.log(`  --   ${label}: no two named parts in view to mark`);
  const w = await someWords(page);
  if (w) {
    await page.locator("[data-markup-tool='rename']").click();
    await page.mouse.click(w.x, w.y);
    const input = await page.locator("[data-markup-rename-input]").waitFor({ timeout: 5000 }).then(() => true).catch(() => false);
    if (input) { await page.keyboard.type("New words here"); await page.keyboard.press("Enter"); await page.waitForTimeout(150); }
    const k = (await kinds(page))[n];
    check(`${label} 3: Rename types new words over a part's words`, input && k === "rename", String(k));
    if (k === "rename") n++;
  } else console.log(`  --   ${label}: no words in view to rename`);
  await page.locator("[data-markup-tool='focus']").click();
  await dragTo(page, [700, 300], [1100, 600]);
  check(`${label} 3: Focus darkens all but a box, and its Zoom and × join the row`, (await page.locator("[data-markup-focus]").count()) === 1 && (await page.locator("[data-void-input] [data-markup-zoom]").count()) === 1 && (await page.locator("[data-void-input] [data-markup-focus-clear]").count()) === 1);
  await page.locator("[data-markup-focus-clear]").click();
  await page.locator("[data-markup-tool='auto']").click();
  row = await rowOf(page);
  const count = await page.locator("[data-markup-send]").getAttribute("data-markup-send");
  check(`${label} 3: the edit list is above the row, in the same form, and Send carries the count`, n > 0 && !!row.list && row.list.inForm && row.list.b <= row.bar.y + 1 && Number(count) === n && new RegExp(`· ${n}$`).test((await page.locator("[data-markup-send]").textContent()) ?? ""), JSON.stringify({ n, count, list: row.list, bar: row.bar }));
  check(`${label} 2: still no pink with the list open, and nothing at the bottom of the screen`, row.pink.length === 0 && !row.lowUi, row.pink.slice(0, 4).join(" | "));
  if (SHOTS && label === "solface") await page.screenshot({ path: join(SHOTS, "row.png") });
  if (!n) { check(`${label}: an edit to send`, false); await ctx.close(); return; }

  /* 5. Kept through a close: Done, then Mark up again. */
  await page.locator("[data-markup-close]").click();
  await page.waitForTimeout(300);
  const closed = { layer: await page.locator("[data-markup-layer]").count(), panel: await page.locator("[data-agents-docked]").count(), row: await page.locator("[data-markup-bar]").count() };
  const mid = await settled(page);
  check(`${label} 5: Done leaves and gives the site panel back; every part is where it was (the board fits the room again: within a pixel)`, closed.layer === 0 && closed.panel === 0 && closed.row === 0 && near(before, mid) && before.length > 50, `${JSON.stringify(closed)} ${diffOf(before, mid)}`);
  await page.locator("[data-markup-button]").click();
  await page.locator("[data-void-input] [data-markup-bar]").waitFor({ timeout: 15000 }).catch(() => {});
  check(`${label} 5: the edits are kept through a close, as chips in the message box and rows in the list`, ((await edits(page)) ?? []).length === n && (await page.locator("[data-void-chips] [data-box-chip]").count()) === n && (await page.locator("[data-markup-row]").count()) === n);

  /* 4. The message box takes typing while marking; its words go with the row's one Send. */
  posts.length = 0;
  await page.locator("[data-void-text-input]").click();
  await page.keyboard.type("Move the logo up");
  check(`${label} 4: the message box takes typing while J marks up`, (await page.locator("[data-void-text-input]").inputValue()) === "Move the logo up" && (await page.locator("[data-markup-layer]").count()) === 1);
  await page.locator("[data-markup-send]").click();
  await page.waitForFunction(() => /Sent|Not saved/.test(document.querySelector("[data-markup-said]")?.textContent ?? ""), null, { timeout: 60000 }).catch(() => {});
  const sent = posts.filter((x) => x.path === "/lanes/press" && x.kind === "markup");
  check(`${label} 4: one Send from the row: every edit, with the box's words as the note`, sent.length === 1 && sent[0].edits?.length === n && sent[0].note === "Move the logo up" && !!sent[0].picture?.data, JSON.stringify(sent.map((s) => ({ n: s.edits?.length, note: s.note }))));
  check(`${label} 4: after Send the edits, the chips and the box's words are cleared`, ((await edits(page)) ?? [1]).length === 0 && (await page.locator("[data-box-chip]").count()) === 0 && (await page.locator("[data-void-text-input]").inputValue()) === "");

  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  const after = await settled(page);
  check(`${label} 5: Esc leaves too; nothing on the board changed`, (await page.locator("[data-markup-layer]").count()) === 0 && near(before, after), diffOf(before, after));

  /* A panel J had open already stays open after Mark up, on the view it was. */
  await page.locator("[data-agents-button]").click();
  await page.locator("[data-agents-docked]").waitFor({ timeout: 15000 }).catch(() => {});
  const open0 = await settle(page);
  const form0 = await page.evaluate(() => Math.round(document.querySelector("[data-void-input]")?.getBoundingClientRect().height ?? 0));
  await page.locator("[data-manager-markup]").click();
  await page.locator("[data-void-input] [data-markup-bar]").waitFor({ timeout: 15000 }).catch(() => {});
  const there = await page.locator("[data-void-input] [data-markup-bar]").count();
  const two2 = await boardParts(page);
  if (two2) await dragTo(page, [two2[1].x + 3, two2[1].cy], [two2[1].x + two2[1].w - 3, two2[1].cy + 1]);
  await page.locator("[data-markup-undo]").click().catch(() => {});
  await page.locator("[data-markup-close]").click().catch(() => {});
  await page.waitForTimeout(300);
  const open1 = await settled(page);
  const form1 = await page.evaluate(() => Math.round(document.querySelector("[data-void-input]")?.getBoundingClientRect().height ?? 0));
  check(`${label} 1: from a panel J had open, the row is there too, and Done leaves the panel open with its box as it was`, there === 1 && (await page.locator("[data-agents-docked]").count()) === 1 && (await page.locator("[data-markup-slot]").count()) === 0 && form0 > 0 && form0 === form1, `${form0} → ${form1}`);
  check(`${label} 5: with the panel open already, marking up moves nothing on the board, to the pixel`, open0 === open1 && open0.length > 50, diffOf(open0, open1));
  await ctx.close();
}

/** With no message box on screen (the whole-screen manager), the row floats under the top bar: still not at the bottom, still no pink. */
async function inManager(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
  await standIn(ctx, new URL(BASE).origin);
  const page = await ctx.newPage();
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => errors.push(`manager: ${e.message}`));
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-button]").click();
  await page.locator("[data-agents-manager-open]").waitFor({ timeout: 15000 }).catch(() => {});
  await page.locator("[data-agents-manager-open]").click().catch(() => {});
  await page.locator("[data-agents-manager]").waitFor({ timeout: 15000 }).catch(() => {});
  await page.locator("[data-agents-manager] [data-manager-markup]").click().catch(() => {});
  await page.locator("[data-markup-bar]").waitFor({ timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(400);
  const row = await rowOf(page);
  check("manager: with no message box on screen the row floats in the top half, with its own note box, and no pink", !!row && row.where === "floating" && row.bar.b < 475 && row.has.note && row.tools.includes("move") && row.pink.length === 0 && !row.lowUi, JSON.stringify(row && { where: row.where, bar: row.bar, pink: row.pink.slice(0, 3) }));
  if (SHOTS) await page.screenshot({ path: join(SHOTS, "manager.png") });
  await ctx.close();
}

let browser;
try {
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
  if (!process.env.ONLY_SITE) {
    await onBoard(browser, "solface", (page) => openBoard(page, BASE, "solface"));
    await inManager(browser);
  }
  if (SINK) {
    for (const site of ["share-xyz", "trumpmorty-fun", "gotchi-gg", "stonkfun-xyz", "parasiteonsol-fun", "trendtrader-pro"]) {
      if (process.env.ONLY_SITE && process.env.ONLY_SITE !== site) continue;
      const file = join(SINK, "sites", site, "site", "document.json");
      if (!existsSync(file)) { check(`${site}: its capture is here`, false, file); continue; }
      const doc = JSON.parse(readFileSync(file, "utf8"));
      try { await onBoard(browser, site, async (page) => { await openBoard(page, BASE, "solface"); await page.evaluate((d) => window.__studioLoadDoc(d), { ...doc, activePageId: doc.pages[0].id }); }); }
      catch (e) { check(`${site}: ran to the end`, false, String(e?.message ?? e).split("\n")[0]); }
    }
  } else console.log("  --   the fixtures skipped: no fixtures folder given (argv 3 or SINK)");
} catch (e) {
  check("ran to the end", false, String(e?.stack ?? e).split("\n").slice(0, 3).join(" "));
}
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser?.close().catch(() => {});
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);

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
 * And the three faults in J's real send of 17 Nov, 5:19 pm (handovers/console-presses.json, 2026-11-18T01:19:23.691Z):
 *   6. a drop inside a part that holds parts says where among them it fell (three drops at the far left of the top
 *      bar had all read "at its end");
 *   7. a circle with nothing inside it names what it was drawn on, and what is beside it there;
 *   8. a picture off the board shows the Builder's own parts as named outlines, not an empty strip.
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

/* ------------------------------------------------------------ 0. pure: the words */
const E = await import("../src/features/markup/edits.ts").catch((e) => { check("src/features/markup/edits.ts loads", false, String(e?.message ?? e).split("\n")[0]); return null; });
if (E) {
  const part = (name, how = "moved") => ({ how, name, tag: "button", box: { x: 0, y: 0, w: 60, h: 24 } });
  check("6: a drop inside a part reads where it fell: before the first part held (at its start), after the last (at its end), or between",
    E.landingWords("inside", "Top bar", { relation: "before", of: "a", ofName: "Builds", edge: "start" }) === 'inside "Top bar", before "Builds" (at its start)'
    && E.landingWords("inside", "Top bar", { relation: "after", of: "b", ofName: "Publish", edge: "end" }) === 'inside "Top bar", after "Publish" (at its end)'
    && E.landingWords("inside", "Top bar", { relation: "after", of: "c", ofName: "Refresh" }) === 'inside "Top bar", after "Refresh"'
    && E.landingWords("inside", "Empty box") === 'inside "Empty box" (at its end)' && E.landingWords("before", "Footer") === 'before "Footer"');
  const circle = { id: 1, note: "a switch here", after: [], kind: "stroke", shape: "circle", points: [[0, 0], [10, 0], [10, 10], [0, 0]], elements: [part("Top bar", "under")], near: [part("Builds", "near"), part("Home", "near")] };
  const row = E.pressEdits([circle])[0];
  check("7: a circle with nothing inside it reads as on what it was drawn on, near what is beside it, and carries both", E.editWords(circle, () => 1) === 'Circle on "Top bar", near "Builds", "Home": "a switch here"' && E.rowWords(circle) === 'Circle on "Top bar", near "Builds" +1' && row.targets.length === 3 && row.targets[0].how === "under", `${E.editWords(circle, () => 1)} | ${E.rowWords(circle)}`);
  check("7: a circle round things still reads as before", E.editWords({ ...circle, note: "", elements: [part("Price", "circled")], near: [] }, () => 1) === 'Circle round "Price"');
}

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
/** ✍️ WORDS: the folded Add bar's "⋯" (every tool and the list) on or off. */
const more = async (page, on) => { const lit = (await page.locator("[data-markup-more][aria-pressed='true']").count()) > 0; if (lit !== on) await page.locator("[data-markup-more]").click(); };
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
    inForm: !!form && !!box && form.contains(box), inLayer: !!bar.closest("[data-markup-layer]"), inDrawer: !!bar.closest("[data-drawer]"), folded: bar.hasAttribute("data-markup-folded"), inBox: !!bar.closest("[data-void-input]"),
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
  await page.locator("[data-markup-dock] [data-markup-bar]").waitFor({ timeout: 15000 }).catch(() => {});
  let row = await rowOf(page);
  check(`${label} 1: Mark up opens the Agents panel when it is closed, on the coordinator's messages`, layer && panelWas === 0 && (await page.locator("[data-agents-docked] [data-message-void]").count()) === 1);
  /* ✍️ WORDS (J, 18 Nov 2026, 7:47 pm): the tools sit at the foot of the board's Add bar; the message box keeps the note. */
  check(`${label} 1: the tool row is in the Add bar at the foot of the board, folded there with the bar`, !!row && row.where === "dock" && row.inDrawer && row.folded && !row.inLayer && !row.inBox && row.bar.b > 950 * 0.8, JSON.stringify(row && { where: row.where, bar: row.bar, drawer: row.inDrawer, folded: row.folded }));
  if (!row || row.where !== "dock") { if (SHOTS && label === "solface") await page.screenshot({ path: join(SHOTS, "base.png") }); await ctx.close(); return; }
  check(`${label} 1: folded, it shows the tools used last (Draw, Area, Move, Arrow at first) with Undo, Send and Done, and no note box of its own`, ["auto", "arrow", "area", "move"].every((t) => row.tools.includes(t)) && !row.tools.includes("rename") && row.has.undo && row.has.send && row.has.close && !row.has.note, JSON.stringify({ tools: row.tools, has: row.has }));
  await page.locator("[data-markup-more]").click();
  const all = await rowOf(page);
  check(`${label} 1: "⋯" shows every tool and Snapshot without opening the shelf`, ["auto", "arrow", "area", "move", "rename", "focus"].every((t) => all.tools.includes(t)) && all.has.snapshot, JSON.stringify(all.tools));
  await page.locator("[data-markup-more]").click();
  check(`${label} 1: the message box keeps its typing box, with no tool row in it`, (await page.locator("[data-void-input] [data-markup-bar]").count()) === 0 && (await page.locator("[data-void-text-input]").count()) === 1);
  check(`${label} 1: it is one row`, new Set(row.tops).size === 1 && row.bar.h <= 30, JSON.stringify({ tops: [...new Set(row.tops)], h: row.bar.h }));
  check(`${label} 2: the row is not drawn in the layer`, (await page.locator("[data-markup-layer] [data-markup-bar]").count()) === 0);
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
    const after = await page.evaluate(() => ["area", "move"].map((t) => { const e = document.querySelector(`[data-markup-tool='${t}']`); if (!e) return false; const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!top && (top === e || e.contains(top)); }));
    check(`${label} 3: after a stroke, Area and Move are still there and take presses`, after.every(Boolean), JSON.stringify(after));
    check(`${label} 3: Draw makes a stroke that names what it crossed`, (await kinds(page))[n++] === "stroke" && !!(await edits(page))?.[0]?.elements?.some((e) => e.nodeId === b.id));
    await page.locator("[data-markup-tool='area']").click();
    await dragTo(page, [Math.max(a.x - 6, 2), Math.max(a.y - 6, 62)], [a.x + a.w + 6, a.y + a.h + 6]);
    check(`${label} 3: Area boxes part of the screen`, (await kinds(page))[n++] === "area" && (await page.locator("[data-markup-area]").count()) === 1, (await kinds(page)).join());
    await page.locator("[data-markup-tool='move']").click();
    check(`${label} 3: Move is a tool in the row like the others, and lights in the panel's colour`, await page.evaluate(() => { const b = document.querySelector("[data-markup-tool='move']"), o = document.querySelector("[data-markup-tool='area']"); return b.getAttribute("aria-pressed") === "true" && !!b.closest("[data-markup-dock]") && getComputedStyle(b).backgroundColor !== getComputedStyle(o).backgroundColor; }));
    await dragTo(page, [a.cx, a.cy], [b.cx, b.cy]);
    const k = (await kinds(page))[n];
    check(`${label} 3: Move picks a part up and drops it (a move or a swap)`, k === "move" || k === "swap", String(k));
    if (k === "move" || k === "swap") n++;
  } else console.log(`  --   ${label}: no two named parts in view to mark`);
  const w = await someWords(page);
  if (w) {
    await more(page, true);
    await page.locator("[data-markup-tool='rename']").click();
    await more(page, false);
    await page.mouse.click(w.x, w.y);
    const input = await page.locator("[data-markup-rename-input]").waitFor({ timeout: 5000 }).then(() => true).catch(() => false);
    if (input) { await page.keyboard.type("New words here"); await page.keyboard.press("Enter"); await page.waitForTimeout(150); }
    const k = (await kinds(page))[n];
    check(`${label} 3: Rename types new words over a part's words`, input && k === "rename", `${k} input=${input} at ${Math.round(w.x)},${Math.round(w.y)} more=${await page.locator("[data-markup-more][aria-pressed='true']").count()} top=${await page.evaluate(({ x, y }) => { const t = document.elementFromPoint(x, y); return t?.tagName + "[" + (t?.getAttributeNames().filter((n) => n.startsWith("data-")).slice(0, 2).join(",") ?? "") + "]"; }, w)}`);
    if (k === "rename") n++;
  } else console.log(`  --   ${label}: no words in view to rename`);
  await more(page, true);
  await page.locator("[data-markup-tool='focus']").click();
  await dragTo(page, [700, 300], [1100, 600]);
  check(`${label} 3: Focus darkens all but a box, and its Zoom and × join the row`, (await page.locator("[data-markup-focus]").count()) === 1 && (await page.locator("[data-markup-dock] [data-markup-zoom]").count()) === 1 && (await page.locator("[data-markup-dock] [data-markup-focus-clear]").count()) === 1);
  await page.locator("[data-markup-focus-clear]").click();
  await page.locator("[data-markup-tool='auto']").click();
  row = await rowOf(page);
  const count = await page.locator("[data-markup-send]").getAttribute("data-markup-send");
  check(`${label} 3: with "⋯" the edit list pops up above the row, and Send carries the count`, n > 0 && !!row.list && row.list.b <= row.bar.y + 1 && Number(count) === n && new RegExp(`· ${n}$`).test((await page.locator("[data-markup-send]").textContent()) ?? ""), JSON.stringify({ n, count, list: row.list, bar: row.bar }));
  check(`${label} 2: still no pink with the list open`, row.pink.length === 0, row.pink.slice(0, 4).join(" | "));
  await more(page, false);
  if (SHOTS && label === "solface") await page.screenshot({ path: join(SHOTS, "row.png") });
  if (!n) { check(`${label}: an edit to send`, false); await ctx.close(); return; }

  /* 5. Kept through a close: Done, then Mark up again. */
  await page.locator("[data-markup-close]").click();
  await page.waitForTimeout(300);
  const closed = { layer: await page.locator("[data-markup-layer]").count(), panel: await page.locator("[data-agents-docked]").count(), row: await page.locator("[data-markup-bar]").count() };
  const mid = await settled(page);
  check(`${label} 5: Done leaves and gives the site panel back; every part is where it was (the board fits the room again: within a pixel)`, closed.layer === 0 && closed.panel === 0 && closed.row === 0 && near(before, mid) && before.length > 50, `${JSON.stringify(closed)} ${diffOf(before, mid)}`);
  await page.locator("[data-markup-button]").click();
  await page.locator("[data-markup-dock] [data-markup-bar]").waitFor({ timeout: 15000 }).catch(() => {});
  check(`${label} 5: the edits are kept through a close, as chips in the message box`, ((await edits(page)) ?? []).length === n && Number(await page.locator("[data-void-chips]").getAttribute("data-void-chips")) === n);
  check(`${label} 5: folded, the tools used last are kept through a close (Focus and Rename were picked)`, (await page.locator("[data-markup-dock] [data-markup-tool='focus']").count()) === 1 && (await page.locator("[data-markup-dock] [data-markup-tool='rename']").count()) === 1 && (await page.locator("[data-markup-more][aria-pressed='true']").count()) === 0);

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
  /* ✍️ WORDS (J, 18 Nov 2026): Mark up no longer opens a terminal J had shut, so J opens it, as he would to type. */
  if (!(await page.locator("[data-void-input]").count())) { await page.locator("[data-terminal-line]").first().click().catch(() => {}); await page.locator("[data-void-input]").waitFor({ timeout: 15000 }).catch(() => {}); }
  const open0 = await settle(page);
  const form0 = await page.evaluate(() => Math.round(document.querySelector("[data-void-input]")?.getBoundingClientRect().height ?? 0));
  await page.locator("[data-manager-markup]").click();
  await page.locator("[data-markup-dock] [data-markup-bar]").waitFor({ timeout: 15000 }).catch(() => {});
  const there = await page.locator("[data-markup-dock] [data-markup-bar]").count();
  const two2 = await boardParts(page);
  if (two2) await dragTo(page, [two2[1].x + 3, two2[1].cy], [two2[1].x + two2[1].w - 3, two2[1].cy + 1]);
  await page.locator("[data-markup-undo]").click().catch(() => {});
  await page.locator("[data-markup-close]").click().catch(() => {});
  await page.waitForTimeout(300);
  const open1 = await settled(page);
  const form1 = await page.evaluate(() => Math.round(document.querySelector("[data-void-input]")?.getBoundingClientRect().height ?? 0));
  check(`${label} 1: from a panel J had open, the row is there too, and Done leaves the panel open with its box as it was`, there === 1 && (await page.locator("[data-agents-docked]").count()) === 1 && (await page.locator("[data-markup-dock]").count()) === 0 && form0 > 0 && form0 === form1, `${form0} → ${form1}`);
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

/**
 * J's send of 17 Nov, 5:19 pm, again: parts of the Builder's own top bar dropped at its far left, a circle on an
 * empty stretch of it, and the picture Send makes of them.
 */
async function onAppParts(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
  await standIn(ctx, new URL(BASE).origin);
  const page = await ctx.newPage();
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => errors.push(`app parts: ${e.message}`));
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-button]").click();
  await page.locator("[data-agents-docked]").waitFor({ timeout: 15000 }).catch(() => {});
  await page.locator("[data-markup-button]").click();
  await page.locator("[data-markup-dock] [data-markup-bar]").waitFor({ timeout: 15000 }).catch(() => {});
  /* An empty stretch of a bar of the Builder's own: points whose topmost thing (the layer aside) is a holder of at least three named things, with the nearest of them to its right. */
  const spot = await page.evaluate(() => {
    const under = (x, y) => document.elementsFromPoint(x, y).find((e) => !e.closest("[data-markup-layer]"));
    for (const bar of document.querySelectorAll("[data-app-topbar], header, [role='toolbar']")) {
      if (bar.closest("[data-markup-slot], [data-markup-dock], [data-drawer], [data-agents-docked], [data-node-id]")) continue;
      const r = bar.getBoundingClientRect();
      if (r.width < 400 || r.height < 20 || r.top > 200) continue;
      for (let x = r.left + 8; x < r.right - 40; x += 6) {
        const y = r.top + r.height / 2;
        const ok = [0, 12, 24, 36].every((d) => under(x + d, y) === bar);
        if (!ok) continue;
        const kids = [...bar.querySelectorAll("button, a")].filter((b) => { const q = b.getBoundingClientRect(); return q.width > 0 && q.height > 0; });
        const right = kids.filter((b) => b.getBoundingClientRect().left > x + 36), left = kids.filter((b) => b.getBoundingClientRect().right < x);
        if (kids.length < 3 || !right.length) continue;
        const pick = right[right.length - 1].getBoundingClientRect();
        return { x: x + 8, y, bar: [...bar.attributes].find((a) => a.name.startsWith("data-"))?.name ?? bar.tagName, leftCount: left.length, from: [pick.left + pick.width / 2, pick.top + pick.height / 2] };
      }
    }
    return null;
  });
  if (!spot) { console.log("  --   app parts: no empty stretch of a bar of the Builder's own in view"); await ctx.close(); return; }
  await page.locator("[data-markup-tool='move']").click();
  await dragTo(page, spot.from, [spot.x + 10, spot.y]);
  const mv = ((await edits(page)) ?? []).at(-1);
  check("6: a part of a bar dropped on an empty stretch of it lands inside the bar, beside the part nearest the drop, in words too", mv?.kind === "move" && mv.landing.relation === "inside" && !!mv.landing.beside && new RegExp(`^inside ".+", ${mv.landing.beside.relation} ".+"`).test(mv.landing.words) && !/^inside "[^"]+" \(at its end\)$/.test(mv.landing.words), JSON.stringify(mv?.landing ?? mv?.kind ?? null).slice(0, 300));
  if (spot.leftCount === 0) check("6: at the bar's far left, that is before its first part (at its start), not at its end", mv?.landing?.beside?.relation === "before" && mv.landing.beside.edge === "start" && / \(at its start\)$/.test(mv.landing.words), mv?.landing?.words);
  await page.locator("[data-markup-tool='auto']").click();
  const ring = Array.from({ length: 33 }, (_, i) => [spot.x + 12 + 14 * Math.cos((i / 32) * 2 * Math.PI), spot.y + 7 * Math.sin((i / 32) * 2 * Math.PI)]);
  await page.mouse.move(ring[0][0], ring[0][1]); await page.mouse.down();
  for (const p of ring.slice(1)) await page.mouse.move(p[0], p[1], { steps: 2 });
  await page.mouse.up(); await page.waitForTimeout(200);
  const st = ((await edits(page)) ?? []).at(-1);
  check("7: a circle on an empty stretch of a bar names the bar under it and what is beside it", st?.kind === "stroke" && st.shape === "circle" && st.elements.length === 1 && st.elements[0].how === "under" && st.near.length >= 1 && st.near.every((e) => e.how === "near"), JSON.stringify(st && { els: st.elements.map((e) => [e.how, e.attr ?? e.name ?? e.tag]), near: st.near.map((e) => e.text ?? e.name ?? e.attr) }).slice(0, 300));
  posts.length = 0;
  await page.locator("[data-markup-send]").click();
  await page.waitForFunction(() => /Sent|Not saved/.test(document.querySelector("[data-markup-said]")?.textContent ?? ""), null, { timeout: 60000 }).catch(() => {});
  const sent = posts.find((x) => x.path === "/lanes/press" && x.kind === "markup");
  const pic = sent?.picture && await page.evaluate(async (p) => {
    const i = new Image(); i.src = `data:${p.mime};base64,${p.data}`; await i.decode();
    const c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight;
    const g = c.getContext("2d"); g.drawImage(i, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let dark = 0, lines = 0, clear = 0;
    for (let k = 0; k < d.length; k += 4) { if (d[k + 3] < 200) clear++; else if (d[k] < 40 && d[k + 1] < 40 && d[k + 2] < 60) dark++; else if (d[k + 2] > 150 && d[k + 1] > 120 && d[k] < 215 && d[k] < d[k + 2]) lines++; }
    return { w: c.width, h: c.height, dark: dark / (d.length / 4), lines, clear: clear / (d.length / 4) };
  }, sent.picture);
  if (SHOTS && sent?.picture) { const { writeFileSync } = await import("node:fs"); writeFileSync(join(SHOTS, "sent-app-parts.webp"), Buffer.from(sent.picture.data, "base64")); sent.edits.forEach((e, i) => e.picture && writeFileSync(join(SHOTS, `sent-app-parts-e${i + 1}.webp`), Buffer.from(e.picture.data, "base64"))); await page.screenshot({ path: join(SHOTS, "app-parts.png") }); }
  check("8: the picture of edits off the board is the Builder's own parts as named outlines on the dark, with nothing left blank, and says so", !!pic && pic.clear < 0.02 && pic.dark > 0.3 && pic.lines > 150 && (sent.missing ?? []).some((m) => /named outlines/.test(m)), JSON.stringify({ pic, missing: sent?.missing }));
  check("6/7: the press reads the same: the move's words say where, the circle's what it is on", !!sent && /, (before|after) "/.test(sent.edits[0]?.words ?? "") && /^Circle on "/.test(sent.edits[1]?.words ?? "") && sent.edits[1].targets.length >= 2, JSON.stringify(sent?.edits?.map((e) => e.words)).slice(0, 400));
  await ctx.close();
}

let browser;
try {
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
  if (!process.env.ONLY_SITE) {
    await onBoard(browser, "solface", (page) => openBoard(page, BASE, "solface"));
    await inManager(browser);
    await onAppParts(browser);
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

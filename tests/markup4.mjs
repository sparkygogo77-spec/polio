#!/usr/bin/env node
/**
 * 🖍️ MARKUP4: COPY A LOOK, REMOVE OR RESHAPE A PART, AND A CLOSE-UP OF EVERY EDGE (J, 17 Nov 2026: "I should have a
 * selector that selects either elements on the page to copy thematically or move as such"; "I also want to get close
 * to the edges to see all of the lines or rims or barriers placed onto it"; brief handovers/open/markup4-brief.md),
 * and Part 0 (J's answers in the Builder, 24 Nov 2026): white ink with a dark edge, one Send (the message box's), and
 * the tools above the message box in the whole-screen manager.
 *
 *   0. the ink is white over a dark edge; with the message box's Send on screen the tool row has none, and that Send
 *      carries the marks; in the whole-screen manager the tool row sits in a slot right above its message box;
 *   1. ⧉ Copy look: part A dropped on part B is "Make B look like A", with A's colours, border, corners, shadow, font
 *      and spacing as the page computes them;
 *   2. ✕ Remove and Reshape on a part's tag reach the press ("Remove 'X' (row 2 of 5 in 'Y')", "as a table");
 *   3. 🔍 Edges names each kind of line on a test page made for it, and the left panel's and the manager's rims;
 *      pointing lights a line, a click on it is an edit;
 *   4. the Helper takes the new kinds and still takes an old press; an older Helper is sent them as areas;
 *   6. Part 1: Mark up no longer opens the coordinator panel; the Builder's side panel can be marked;
 *   5. nothing on the board moved: every part's box and the document are the same after, to the pixel.
 *
 *   npx next dev --webpack -p 3112   (this branch)
 *   node tests/markup4.mjs http://localhost:3112
 *
 * Covers: src/features/markup/*, src/features/agents/AgentsManager.tsx (Terminal), helper/server/markup.ts
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3112").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const tryImport = async (p) => { try { return await import(p); } catch (e) { check(`${p} loads`, false, String(e?.message ?? e).split("\n")[0].slice(0, 140)); return null; } };

/* ------------------------------------------------------------ pure: a look, the lines on an edge, the words */
const L = await tryImport("../src/features/markup/looks.ts");
const E = await tryImport("../src/features/markup/edits.ts");
const K = await tryImport("../src/features/markup/kept.ts").catch(() => null);
const HL = await tryImport("../helper/server/lanes.ts");
const R = { x: 100, y: 100, w: 200, h: 80 };
const kinds = (lines) => (lines ?? []).map((l) => l.kind);
if (L) {
  const look = L.lookOf(L.getOf({ color: "rgb(255, 255, 255)", "background-color": "rgb(20, 30, 40)", "background-image": "none", "border-top-width": "1px", "border-top-style": "solid", "border-top-color": "rgb(1, 2, 3)", "border-right-width": "1px", "border-right-style": "solid", "border-right-color": "rgb(1, 2, 3)", "border-bottom-width": "1px", "border-bottom-style": "solid", "border-bottom-color": "rgb(1, 2, 3)", "border-left-width": "1px", "border-left-style": "solid", "border-left-color": "rgb(1, 2, 3)", "border-radius": "12px", "box-shadow": "rgba(0, 0, 0, 0.5) 0px 2px 8px 0px", "font-weight": "700", "font-size": "15px", "line-height": "20px", "font-family": "\"Inter\", sans-serif", "letter-spacing": "normal", padding: "8px 14px", gap: "6px" }));
  check("1: a look lists colours, border, corner radius, shadow, font and spacing as computed",
    look.colours === "rgb(255, 255, 255) on rgb(20, 30, 40)" && look.border === "1px solid rgb(1, 2, 3)" && look.corners === "12px" && look.shadow === "rgba(0, 0, 0, 0.5) 0px 2px 8px 0px" && look.font === "700 15px/20px Inter" && look.spacing === "padding 8px 14px, gap 6px", JSON.stringify(look));
  const plain = L.lookOf(L.getOf({ color: "rgb(0, 0, 0)", "background-color": "rgba(0, 0, 0, 0)", "box-shadow": "none", "border-radius": "0px" }));
  check("1: a part with none of a style says so", plain.border === "none" && plain.shadow === "none" && plain.corners === "square" && plain.colours.endsWith("no fill"), JSON.stringify(plain));
  const sides = (s) => Object.fromEntries(["top", "right", "bottom", "left"].flatMap((d) => [[`border-${d}-width`, s[d] ?? "0px"], [`border-${d}-style`, s[d] ? "solid" : "none"], [`border-${d}-color`, s.c ?? "rgb(200, 200, 200)"]]));
  check("3: a border on every side is a border", kinds(L.linesOf(L.getOf(sides({ top: "2px", right: "2px", bottom: "2px", left: "2px" })), R, "top")).join() === "border");
  check("3: a border on one side alone is a divider", kinds(L.linesOf(L.getOf(sides({ bottom: "1px" })), R, "bottom")).join() === "divider" && L.linesOf(L.getOf(sides({ bottom: "1px" })), R, "top").length === 0);
  check("3: an outline is all round", (() => { const l = L.linesOf(L.getOf({ "outline-width": "2px", "outline-style": "solid", "outline-color": "rgb(255, 0, 0)" }), R, "left"); return l.length === 1 && l[0].kind === "outline" && l[0].side === "all"; })());
  check("3: a light inset shadow is an inner highlight, a dark one an inner shadow, a drop shadow a shadow",
    kinds(L.linesOf(L.getOf({ "box-shadow": "rgba(255, 255, 255, 0.4) 0px 1px 0px 0px inset, rgba(0, 0, 0, 0.6) 0px -3px 0px 0px inset, rgba(0, 0, 0, 0.5) 0px 4px 12px 0px" }), R, "top")).join() === "inner highlight,shadow"
    && kinds(L.linesOf(L.getOf({ "box-shadow": "rgba(0, 0, 0, 0.6) 0px -3px 0px 0px inset" }), R, "bottom")).join() === "inner shadow",
    kinds(L.linesOf(L.getOf({ "box-shadow": "rgba(255, 255, 255, 0.4) 0px 1px 0px 0px inset, rgba(0, 0, 0, 0.6) 0px -3px 0px 0px inset, rgba(0, 0, 0, 0.5) 0px 4px 12px 0px" }), R, "top")).join());
  check("3: a gradient under a 1 px padding, or seen through a clear border, is a gradient rim",
    kinds(L.linesOf(L.getOf({ "background-image": "linear-gradient(rgb(255, 0, 0), rgb(0, 0, 255))", "padding-top": "1px" }), R, "top")).join() === "gradient rim"
    && kinds(L.linesOf(L.getOf({ ...sides({ top: "2px", right: "2px", bottom: "2px", left: "2px", c: "rgba(0, 0, 0, 0)" }), "background-image": "linear-gradient(red, blue)" }), R, "top")).join() === "gradient rim");
  check("3: a picture drawn as the border is a picture rim", kinds(L.linesOf(L.getOf({ ...sides({ top: "9px", right: "9px", bottom: "9px", left: "9px", c: "rgba(0, 0, 0, 0)" }), "border-image-source": "url(\"/construct/rim-green.png\")" }), R, "left")).join() === "picture rim");
  check("3: the words name the line plainly", E.lineWords({ kind: "inner highlight", side: "top" }) === "inner highlight, top" && E.lineWords({ kind: "thin part", side: "all" }) === "separate thin part, all round");
}
const part = (id, name, place) => ({ how: "moved", nodeId: id, name, tag: "div", box: { x: 0, y: 0, w: 100, h: 40 }, ...(place ? { place } : {}) });
const B = { x: 10, y: 10, w: 100, h: 40 };
const NEW_EDITS = [
  { id: 1, kind: "look", note: "", after: [], target: part("b", "Buy button", "row 2 of 3 in \"Hero\""), source: part("a", "Sign up"), from: B, box: B, look: { colours: "rgb(255, 255, 255) on rgb(20, 30, 40)", border: "none", corners: "12px", shadow: "none", font: "700 15px Inter", spacing: "padding 8px 14px" } },
  { id: 2, kind: "remove", note: "", after: [], target: part("p", "Price", "row 2 of 5 in \"Plans\""), box: B },
  { id: 3, kind: "reshape", note: "", after: [1], target: part("q", "Plans"), box: B, shape: "table" },
  { id: 4, kind: "edge", note: "too bright", after: [], target: part("l", "Panel"), box: B, line: { kind: "inner highlight", side: "top", css: "box-shadow: rgba(255, 255, 255, 0.4) 0px 1px 0px 0px inset", box: B }, action: "remove" },
];
if (E) {
  /* 🧮 EDITBATCH: an edit that waits for another is written under it (3 under 1), each line indented by how deep it sits. */
  const all = E.summaryOf(NEW_EDITS).split("\n"), sum = [1, 2, 3, 4].map((n) => all.find((x) => x.trim().startsWith(`${n}. `))?.trim() ?? "");
  check("an edit that waits for another sits right under it", all.findIndex((x) => x.startsWith("   3. ")) === all.findIndex((x) => x.startsWith("1. ")) + 1, all.join(" | "));
  check("1: a copied look reads \"Make B look like A\" with A's look", sum[0].startsWith("1. Make \"Buy button\" (row 2 of 3 in \"Hero\") look like \"Sign up\": colours rgb(255, 255, 255) on rgb(20, 30, 40); border none; corner radius 12px"), sum[0]);
  check("2: a remove reads \"Remove 'X' (row 2 of 5 in 'Y')\"", sum[1] === "2. Remove \"Price\" (row 2 of 5 in \"Plans\")", sum[1]);
  check("2: a reshape reads its pick, and keeps its after mark", sum[2] === "3. Reshape \"Plans\" as a table — after #1", sum[2]);
  check("3: an edge edit says what to do to which line, with its CSS and the note", sum[3] === "4. Remove the inner highlight (top edge) on \"Panel\" (box-shadow: rgba(255, 255, 255, 0.4) 0px 1px 0px 0px inset): \"too bright\"", sum[3]);
  const rows = E.pressEdits(NEW_EDITS);
  check("the press carries each new kind's own fields", rows[0].look?.corners === "12px" && rows[0].targets.length === 2 && rows[2].shape === "table" && rows[2].after.join() === "1" && rows[3].line?.kind === "inner highlight" && rows[3].action === "remove");
  check("2: reshape picks are list, table, cards, one row, smaller, bigger and a note", E.RESHAPES.join() === "list,table,cards,one row,smaller,bigger,note" && E.reshapeWords("one row") === "as one row" && E.reshapeWords("smaller") === "smaller");
}

/* ------------------------------------------------------------ 4. the Helper: the new kinds, an old press, an older Helper */
const tmp = mkdtempSync(join(tmpdir(), "markup4-"));
if (HL?.pressLanes && E) {
  const at = new Date("2026-11-24T18:00:00.000Z");
  const file = join(tmp, "console-presses.json");
  const ok = HL.pressLanes(file, { kind: "markup", target: "coordinator", format: 3, summary: E.summaryOf(NEW_EDITS), order: [1, 2, 3, 4], edits: E.pressEdits(NEW_EDITS) }, at);
  const r = existsSync(file) ? JSON.parse(readFileSync(file, "utf8"))[0] ?? {} : {};
  check("4: the Helper takes a look, a remove, a reshape and an edge line, their fields kept", ok.ok && r.edits?.length === 4 && r.edits[0].look?.font === "700 15px Inter" && r.edits[2].shape === "table" && r.edits[3].line?.kind === "inner highlight" && r.edits[3].action === "remove" && r.edits[3].line.side === "top", JSON.stringify(ok).slice(0, 160));
  const old = HL.pressLanes(file, { kind: "markup", target: "coordinator", format: 3, edits: [{ n: 1, kind: "area", targets: [], box: { x: 0, y: 0, w: 9, h: 9 }, after: [] }] }, at);
  check("4: …and still takes an old press", old.ok === true);
  const bad = [
    { kind: "reshape", targets: [part("x", "X")], shape: "spiral" },
    { kind: "look", targets: [part("x", "X")], look: { colours: "red" } },
    { kind: "edge", targets: [part("x", "X")], line: { kind: "border", side: "middle" }, action: "remove" },
    { kind: "remove", targets: [] },
  ].map((e) => HL.pressLanes(file, { kind: "markup", target: "coordinator", edits: [e] }, at));
  check("4: a reshape to no pick, a look of one part, an edge on no side, a remove of nothing: refused", bad.every((x) => !x.ok && x.status === 400), bad.map((x) => x.error ?? x.status).join(" | ").slice(0, 200));
}
if (K && E) {
  const press = { edits: E.pressEdits(NEW_EDITS) };
  const sent = K.withoutRenames(press);
  check("4: an older Helper is sent the new kinds as areas over their part, their words whole", sent.edits.every((r) => r.kind === "area" && r.words && r.targets.length) && sent.edits[1].words === "Remove \"Price\" (row 2 of 5 in \"Plans\")");
  check("4: an older Helper's refusal is told from this one's", K.refusedRename("Not saved: edit 1 is a move, swap, stroke, area, rename or place.") && K.refusedRename("edit 1 is a move, swap, stroke or area") && !K.refusedRename("edit 1 is a move, swap, stroke, area, rename, place, look, remove, reshape or edge"));
}

/* ------------------------------------------------------------ the Builder */
const posts = [];
const errors = [];
async function standIn(ctx, origin) {
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { const b = JSON.parse(r.request().postData() ?? "{}"); posts.push({ path: u.pathname, ...b }); return json({ ok: true, kind: b.kind, target: b.target, at: new Date().toISOString() }); }
    if (u.pathname === "/lanes") return json({ feed: { decisions: [], coordinators: [{ id: "c", name: "Coordinator 13", chats: [{ id: "local_00000013-0000-4000-8000-000000000000", name: "Coordinator 13", kind: "coordinator", state: "work", lane: "coordinator", code: "C13", lastSeen: new Date().toISOString() }] }] }, beats: [], now: Date.now() });
    return r.fulfill({ status: 404, headers: cors, body: "" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 404, body: "" }));
}
const settled = (page) => page.evaluate(() => JSON.stringify({
  /* The parts on screen (whole, inside the view). Parts far below the view settle by a pixel on their own, Mark up or
     not (measured on the live Builder without this branch, 24 Nov: n_box_42 at y 2108 grows 100→101 px); the
     document below covers them all. */
  boxes: [...document.querySelectorAll("[data-node-id]")].map((e) => { const r = e.getBoundingClientRect(); return [e.getAttribute("data-node-id"), Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; }).filter((b) => b[2] >= 0 && b[2] + b[4] <= window.innerHeight),
  doc: (() => { const d = window.__studioHistory?.doc?.(); return d ? { nodes: d.nodes, frameWidth: d.frameWidth, zoom: d.zoom } : null; })(),
}));
async function dragTo(page, from, to, steps = 12) {
  await page.mouse.move(from[0], from[1]);
  await page.mouse.down();
  await page.mouse.move(from[0] + (to[0] - from[0]) / 3, from[1] + (to[1] - from[1]) / 3, { steps: 4 });
  await page.mouse.move(to[0], to[1], { steps });
  await page.waitForTimeout(80);
  await page.mouse.up();
  await page.waitForTimeout(200);
}
const lastEdit = (page) => page.evaluate(() => window.__markup?.edits?.().at(-1) ?? null);
const pressNow = (page) => page.evaluate(() => window.__markup?.press?.() ?? null);
/** Board parts on screen with a point in their middle that names the part itself, clear of the panels and the fixture. */
const parts = (page) => page.evaluate(() => {
  const frame = document.querySelector("[data-frame]")?.getBoundingClientRect();
  const under = (x, y) => document.elementsFromPoint(x, y).find((e) => !e.closest("[data-markup-layer]"))?.closest("[data-node-id]");
  return [...document.querySelectorAll("[data-node-id]")].map((e) => {
    const r = e.getBoundingClientRect(), id = e.getAttribute("data-node-id");
    for (const fy of [0.5, 0.35, 0.65]) for (const fx of [0.5, 0.3, 0.7]) { const x = r.x + r.width * fx, y = r.y + r.height * fy; if (under(x, y) === e) return { id, x: r.x, y: r.y, w: r.width, h: r.height, mid: [x, y] }; }
    return null;
  }).filter((p) => p && frame && p.w >= 40 && p.h >= 20 && p.w < 700 && p.x >= frame.x + 4 && p.y > 120 && p.y + p.h < 640 && p.x + p.w < 1130);
});
/** The test page for 🔍 Edges: one box for each kind of line, at the right of the view (over nothing the checks use). */
const FIXTURE = `
  <div data-m4-fixture style="position:fixed;left:1180px;top:130px;width:300px;z-index:60;display:flex;flex-direction:column;gap:22px;font:12px sans-serif;color:#fff">
    <div id="m4-border" style="height:34px;border:2px solid rgb(200,200,200)">border</div>
    <div id="m4-outline" style="height:34px;outline:2px solid rgb(255,80,80);outline-offset:2px">outline</div>
    <div id="m4-shadow" style="height:34px;background:#222;box-shadow:0 6px 14px rgba(0,0,0,.7)">shadow</div>
    <div id="m4-inner" style="height:34px;background:#123;box-shadow:inset 0 1px 0 rgba(255,255,255,.45)">inner highlight</div>
    <div id="m4-rim" style="height:34px;padding:1px;background:linear-gradient(90deg,#f0f,#0ff)"><div style="height:100%;background:#111">gradient rim</div></div>
    <div id="m4-divider" style="height:34px;border-bottom:1px solid rgb(120,120,120)">divider</div>
    <div id="m4-thin" style="position:relative;height:34px;background:#1a1a22"><i style="position:absolute;left:0;right:0;top:0;height:1px;background:rgb(0,255,160)"></i>thin part</div>
  </div>`;
const EXPECT = [["#m4-border", "top", "border"], ["#m4-outline", "left", "outline"], ["#m4-shadow", "bottom", "shadow"], ["#m4-inner", "top", "inner highlight"], ["#m4-rim", "top", "gradient rim"], ["#m4-divider", "bottom", "divider"], ["#m4-thin", "top", "thin part"]];

async function newPage(browser, label) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
  await standIn(ctx, new URL(BASE).origin);
  await ctx.route("https://api.github.com/**", (r) => r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => errors.push(`${label}: ${e.message}`));
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => document.querySelectorAll("[data-node-id]").length > 5, null, { timeout: 180_000 }).catch(() => {});
  return { ctx, page };
}
const shown = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].some((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }), sel);

async function onBoard(browser) {
  const { ctx, page } = await newPage(browser, "board");
  /* The coordinator panel open first, as J opens it (Mark up no longer opens it: Part 1). */
  await page.waitForFunction(() => typeof window.__agents?.openDock === "function", null, { timeout: 60_000 }).catch(() => {});
  await page.evaluate(() => window.__agents?.openDock?.());
  await page.locator("[data-agents-docked]").waitFor({ timeout: 30_000 }).catch(() => {});
  /* The send screen open, so the message box's Send is on screen. */
  if (!(await shown(page, "[data-void-send='say']"))) await page.locator("[data-terminal-plus]").first().click().catch(() => {});
  let before = await settled(page);
  for (let i = 0, same = 0; i < 20 && same < 3; i++) { await page.waitForTimeout(1000); const b = await settled(page); same = b === before ? same + 1 : 0; before = b; }
  await page.locator("[data-markup-button]").click();
  if (!(await page.locator("[data-markup-layer]").waitFor({ timeout: 30_000 }).then(() => true).catch(() => false))) { check("the layer opens", false); await ctx.close(); return; }
  await page.waitForTimeout(600);
  /* M4_BARE=1: open and shut Mark up only (to tell a moved part from a page still settling). */
  if (process.env.M4_BARE) { await page.waitForTimeout(4000); await page.keyboard.press("Escape"); await page.waitForTimeout(600); const s2 = await settled(page); check("bare: open and shut moves nothing", s2 === before, JSON.stringify(JSON.parse(before).boxes.filter((x, i) => JSON.stringify(x) !== JSON.stringify(JSON.parse(s2).boxes[i])).slice(0, 2))); await ctx.close(); return; }
  const P = await parts(page);
  const [A, Bp, C, D] = [P[0], P.find((p, i) => i > 0 && p.id !== P[0]?.id && Math.hypot(p.mid[0] - P[0].mid[0], p.mid[1] - P[0].mid[1]) > 60), P[Math.floor(P.length / 2)], P[P.length - 1]];

  /* ---- 0. ink and one Send */
  check("0: with the message box's Send on screen, the tool row has no Send of its own", (await page.locator("[data-markup-send]").count()) === 0 && (await shown(page, "[data-void-send='say']")));
  await page.locator("[data-markup-tool='auto']").click();
  await dragTo(page, [A.mid[0] - 30, A.mid[1] + 6], [A.mid[0] + 40, A.mid[1] + 10]);
  const ink = await page.evaluate(() => { const l = document.querySelector("[data-markup-ink-line]"), e = document.querySelector("[data-markup-ink-edge]"); return l && e ? [l.getAttribute("stroke"), e.getAttribute("stroke"), +l.getAttribute("stroke-width") < +e.getAttribute("stroke-width")] : null; });
  check("0: a stroke is white over a wider dark edge", !!ink && ink[0] === "#ffffff" && /^rgba\(4,6,12/.test(ink[1]) && ink[2], JSON.stringify(ink));
  check("0: the box's Send counts the marks", /· 1\b/.test(await page.locator("[data-void-send='say']").innerText().catch(() => "")));

  /* ---- 1. Copy look */
  if (A && Bp) {
    await page.locator("[data-markup-tool='move']").click();
    await page.locator("[data-markup-move-mode='look']").click();
    await dragTo(page, A.mid, Bp.mid);
    const e = await lastEdit(page);
    const want = await page.evaluate((id) => window.__markup.lookOf(`[data-node-id="${id}"]`), A.id);
    check("1: Copy look: A dropped on B is a look edit, B to look like A", e?.kind === "look" && e.source.nodeId === A.id && e.target.nodeId === Bp.id, `${e?.kind} ${e?.source?.nodeId}→${e?.target?.nodeId} want ${A.id}→${Bp.id}`);
    check("1: …with A's colours, border, corners, shadow, font and spacing read from the page", !!want && JSON.stringify(e?.look) === JSON.stringify(want) && Object.keys(e.look).length === 6, JSON.stringify(e?.look).slice(0, 160));
    await page.locator("[data-markup-move-mode='move']").click();
  } else check("1: two board parts to copy a look between", false);

  /* ---- 2. Remove and Reshape on a part's tag */
  for (const [p, what] of [[C, "remove"], [D, "reshape"]]) {
    if (!p) { check(`2: a part to ${what}`, false); continue; }
    await page.mouse.move(p.mid[0] - 3, p.mid[1], { steps: 3 });
    await page.mouse.move(p.mid[0], p.mid[1], { steps: 3 });
    const tag = await page.locator("[data-markup-part-tag]").waitFor({ timeout: 5000 }).then(() => true).catch(() => false);
    if (!tag) { check(`2: pointing at a part shows its tag (${what})`, false); continue; }
    if (what === "remove") await page.locator("[data-markup-remove]").click();
    else { await page.locator("[data-markup-reshape]").click(); await page.locator("[data-markup-shape-pick='table']").click(); }
    const e = await lastEdit(page);
    const row = (await pressNow(page))?.edits.at(-1);
    if (what === "remove") check("2: Remove reaches the press, \"Remove 'X' (where it sits)\", and the part is greyed and crossed out", e?.kind === "remove" && e.target.nodeId === p.id && /^Remove "/.test(row?.words ?? "") && (!e.target.place || row.words.endsWith(` (${e.target.place})`)) && (await page.locator("[data-markup-removed]").count()) === 1, row?.words);
    else check("2: Reshape reaches the press with its pick", e?.kind === "reshape" && e.shape === "table" && e.target.nodeId === p.id && / as a table$/.test(row?.words ?? ""), row?.words);
  }

  /* ---- 3. Edges: the test page */
  await page.evaluate((html) => document.body.insertAdjacentHTML("beforeend", html), FIXTURE);
  await page.waitForTimeout(200);
  for (const [sel, side, kind] of EXPECT) {
    const got = kinds(await page.evaluate(([s, d]) => window.__markup.edgesOf(s, d), [sel, side]));
    check(`3: the ${kind} on ${sel}'s ${side} edge is found and named`, got.includes(kind), got.join());
  }
  /* The pointer: 🔍, near the inner highlight's top edge; the lens and the list; pointing lights it; a click is an edit. */
  if (!(await shown(page, "[data-markup-tool='edges']"))) await page.locator("[data-markup-more]").click().catch(() => {});
  await page.locator("[data-markup-tool='edges']").click();
  const inner = await page.locator("#m4-inner").boundingBox();
  await page.mouse.move(inner.x + 80, inner.y + 12, { steps: 3 });
  await page.mouse.move(inner.x + 80, inner.y + 2, { steps: 3 });
  await page.waitForTimeout(150);
  await page.mouse.click(inner.x + 80, inner.y + 2);
  const lens = await page.locator("[data-markup-lens]").waitFor({ timeout: 4000 }).then(() => true).catch(() => false);
  const rows = await page.locator("[data-markup-edge-line]").evaluateAll((els) => els.map((e) => e.getAttribute("data-markup-edge-line")));
  check("3: 🔍 near an edge: a lens, and a list of its lines", lens && rows.includes("inner highlight"), rows.join());
  const at = rows.indexOf("inner highlight");
  if (at >= 0) {
    await page.locator("[data-markup-edge-line]").nth(at).hover();
    check("3: pointing at a line lights it on the page and in the lens", (await page.locator("[data-markup-edge-lit='inner highlight']").count()) === 1 && (await page.locator("[data-markup-lens-lit]").count()) === 1);
    await page.locator(`[data-markup-edge-remove='${at}']`).click();
    const e = await lastEdit(page);
    check("3: clicking a line makes an edit: \"Remove the inner highlight on …\"", e?.kind === "edge" && e.action === "remove" && e.line.kind === "inner highlight" && /^Remove the inner highlight/.test((await pressNow(page))?.edits.at(-1)?.words ?? ""), (await pressNow(page))?.edits.at(-1)?.words);
  }
  /* The Builder's own panel: the left panel's rim. */
  const rim = await page.evaluate(() => {
    const host = document.querySelector("[data-coord-rim]")?.parentElement;
    if (!host) return null;
    host.setAttribute("data-m4-rimhost", "");
    const r = host.getBoundingClientRect();
    const at = window.__markup.edgesAt(r.left + 3, r.top + r.height / 2);
    host.removeAttribute("data-m4-rimhost");
    return { at: at ? at.lines.map((l) => l.kind) : null };
  });
  check("3: the left panel's rim, pointed at: its picture rim and its light (a gradient rim) are named", !!rim?.at && rim.at.includes("picture rim") && rim.at.includes("gradient rim"), JSON.stringify(rim));
  await page.evaluate(() => document.querySelector("[data-m4-fixture]")?.remove());

  /* ---- 0. the box's Send carries the marks */
  const n = (await page.evaluate(() => window.__markup.edits().length));
  posts.length = 0;
  await page.locator("[data-void-send='say']").click();
  await page.waitForTimeout(1500);
  const sent = posts.find((p) => p.kind === "markup");
  check("0: the message box's Send carries every mark, the new kinds among them", sent?.edits?.length === n && ["look", "remove", "reshape", "edge"].every((k) => sent.edits.some((e) => e.kind === k)), `${sent?.edits?.length} of ${n}`);

  /* ---- 5. the board did not move */
  await page.keyboard.press("Escape");
  await page.waitForTimeout(600);
  const after = await settled(page);
  const diff = (() => { const a = JSON.parse(before), b = JSON.parse(after); const moved = a.boxes.filter((x, i) => JSON.stringify(x) !== JSON.stringify(b.boxes[i])).slice(0, 3); return `${a.boxes.length}→${b.boxes.length} boxes, moved ${JSON.stringify(moved)} vs ${JSON.stringify(moved.map((m) => b.boxes.find((y) => y[0] === m[0])))}, doc same ${JSON.stringify(a.doc) === JSON.stringify(b.doc)}`; })();
  check("5: every part's box and the document are as they were, to the pixel", after === before, after === before ? "" : diff);
  await ctx.close();
}

async function inManager(browser) {
  const { ctx, page } = await newPage(browser, "manager");
  await page.waitForFunction(() => typeof window.__agents?.openManager === "function", null, { timeout: 60_000 }).catch(() => {});
  await page.evaluate(() => window.__agents?.openManager?.());
  if (!(await page.locator("[data-agents-manager]").waitFor({ timeout: 20_000 }).then(() => true).catch(() => false))) { check("the whole-screen manager opens", false); await ctx.close(); return; }
  await page.locator("[data-manager-markup]").first().click();
  await page.locator("[data-markup-layer]").waitFor({ timeout: 20_000 }).catch(() => {});
  await page.waitForTimeout(800);
  const where = await page.evaluate(() => {
    const bar = document.querySelector("[data-markup-bar]"), form = document.querySelector("[data-manager-term-form]");
    const b = bar?.getBoundingClientRect(), t = form?.querySelector("[data-manager-term-input]")?.getBoundingClientRect();
    return { bar: bar?.getAttribute("data-markup-bar"), inForm: !!form && !!bar && form.contains(bar), above: !!b && !!t && b.bottom <= t.top + 1 };
  });
  check("0: in the whole-screen manager the tools sit right above the message box, not floating", where.bar === "dock" && where.inForm && where.above, JSON.stringify(where));
  check("0: …and the box's Send is the only Send", (await page.locator("[data-markup-send]").count()) === 0 && (await shown(page, "[data-manager-term-send='say']")));
  /* The manager's blocks: their edges are named too. */
  const blocks = await page.evaluate(() => {
    const el = document.querySelector("[data-manager-foot]") ?? document.querySelector("[data-manager-terminal]");
    if (!el) return null;
    el.setAttribute("data-m4-block", "");
    const out = ["top", "left"].map((s) => window.__markup.edgesOf("[data-m4-block]", s).map((l) => l.kind)).flat();
    el.removeAttribute("data-m4-block");
    return out;
  });
  check("3: the manager's blocks: the lines on their edges are named", !!blocks && blocks.length > 0, JSON.stringify(blocks));
  /* A mark, then the box's Send. */
  const t = await page.locator("[data-manager-term-lines]").boundingBox();
  await page.locator("[data-markup-tool='auto']").click().catch(() => {});
  if (t) await dragTo(page, [t.x + 40, t.y + 30], [t.x + 160, t.y + 40]);
  posts.length = 0;
  await page.locator("[data-manager-term-send='say']").click().catch(() => {});
  await page.waitForTimeout(1200);
  check("0: the manager's Send carries the marks", posts.some((p) => p.kind === "markup" && p.edits?.length === 1));
  await ctx.close();
}

/* ---- Part 1 (J, 24 Nov: "markup also shouldnt force the coordinator page open i cant mark the side panel") */
async function sidePanel(browser) {
  const { ctx, page } = await newPage(browser, "side panel");
  await page.waitForFunction(() => typeof window.__agents?.closeDock === "function", null, { timeout: 60_000 }).catch(() => {});
  await page.evaluate(() => window.__agents?.closeDock?.());
  await page.waitForFunction(() => !document.querySelector("[data-agents-docked]"), null, { timeout: 15_000 }).catch(() => {});
  const side = () => page.evaluate(() => { const a = [...document.querySelectorAll("aside")].find((e) => !e.closest("[data-agents-left]") && e.getBoundingClientRect().left < 10 && e.getBoundingClientRect().width > 150); if (!a) return null; const r = a.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, words: (a.innerText || "").slice(0, 40) }; });
  const before = await side();
  await page.locator("[data-markup-button]").click();
  await page.locator("[data-markup-layer]").waitFor({ timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const after = await side();
  check("1: Mark up leaves the coordinator panel shut and the Builder's side panel where it is", !!before && !(await page.locator("[data-agents-docked]").count()) && JSON.stringify(after) === JSON.stringify(before), `${JSON.stringify(before)} → ${JSON.stringify(after)}`);
  if (after) {
    await page.locator("[data-markup-tool='auto']").click().catch(() => {});
    await dragTo(page, [after.x + 30, after.y + 160], [after.x + after.w - 30, after.y + 175]);
    const e = await lastEdit(page);
    check("1: a stroke over the side panel names the side panel's own parts", e?.kind === "stroke" && e.elements.length > 0 && e.elements.every((x) => x.box.x < after.x + after.w), JSON.stringify(e?.elements?.map((x) => x.name ?? x.text ?? x.tag).slice(0, 3)));
    check("1: …and with no message box on screen the tool row keeps its own Send", (await page.locator("[data-markup-send]").count()) === 1);
  }
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);
  check("1: leaving Mark up leaves the coordinator panel shut", !(await page.locator("[data-agents-docked]").count()));
  await ctx.close();
}

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
  await onBoard(browser);
  await inManager(browser);
  await sidePanel(browser);
} catch (e) {
  check("ran to the end", false, String(e?.stack ?? e).split("\n").slice(0, 3).join(" "));
}
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser?.close().catch(() => {});
rmSync(tmp, { recursive: true, force: true });
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);

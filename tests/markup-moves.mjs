#!/usr/bin/env node
/**
 * 🧲 SHIFT: MARK UP THAT MOVES THINGS, PICKS A SMALL AREA, AND SENDS MANY EDITS AT ONCE (J, 2026-11-16: "the more I
 * can actively swap around the more changes i can make at once so being able to drag and drop all the things im
 * drawing over is important"; "select and reduce to a small area"; brief handovers/open/markup3-brief.md, the
 * send format handovers/open/markup3-format.md).
 *
 *   1. ▭ Area: a box J drags, moves and resizes; it lists only what is inside it, a stroke inside it lists only
 *      what is inside the area, and Send's picture is the area only;
 *   2. ✥ Move: a part dragged to the first quarter of another lands "before" it, the last quarter "after" it, the
 *      middle of a part beside it is a swap, the middle of a part holding parts (not beside it) is "inside"; a
 *      Builder panel part (the Agents manager's bar) moves the same way; dragging a copy again changes the move;
 *      × takes it back;
 *   3. the edit list: drag a row to change the order; "after #n" reaches the press; Send says how many edits;
 *   4. the Helper takes the new press (edits, after, landing, areas, summary) and still takes an old one;
 *   5. nothing on the board moved: every part's box and the document are the same after, to the pixel.
 *
 *   npx next start -p 3112          (a build of this branch)
 *   node tests/markup-moves.mjs http://127.0.0.1:3112 [fixtures folder with sites/<name>/site/document.json]
 *
 * Covers: src/features/markup/*, helper/server/markup.ts, helper/server/lanes.ts
 */
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3112").replace(/\/$/, "");
const SINK = process.argv[3] ?? process.env.SINK ?? "";
const HELPER = "http://127.0.0.1:47821";
const SHOTS = process.env.MARKUP_SHOTS ?? "";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const tryImport = async (p) => { try { return await import(p); } catch (e) { check(`${p} loads`, false, String(e?.message ?? e).split("\n")[0].slice(0, 140)); return null; } };

/* ------------------------------------------------------------ 1. pure: where a drop lands, the list, the words */
const E = await tryImport("../src/features/markup/edits.ts");
const HL = await tryImport("../helper/server/lanes.ts");
const { MAX_EDITS } = await tryImport("../helper/server/markup.ts");
const part = (id, name, place) => ({ how: "moved", nodeId: id, name, tag: "div", box: { x: 0, y: 0, w: 100, h: 40 }, ...(place ? { place } : {}) });
const mv = (id, t, rel, of, ofName, after = []) => ({ id, kind: "move", note: "", after, target: t, from: { x: 0, y: 0, w: 100, h: 40 }, drop: { x: 10, y: 300, w: 100, h: 40 }, landing: { relation: rel, of, ofName, words: E ? E.landingWords(rel, ofName) : "" } });
if (E) {
  check("2: the first quarter of a part is before it, the last quarter after it", E.landingOf(0.1, { sameParent: false, holdsParts: true }) === "before" && E.landingOf(0.9, { sameParent: true, holdsParts: false }) === "after");
  check("2: the middle of a part holding parts is inside it, even beside it; two holders side by side swap; any other part, a swap", E.landingOf(0.5, { sameParent: true, holdsParts: true }) === "inside" && E.landingOf(0.5, { sameParent: false, holdsParts: true, movingHolds: true }) === "inside" && E.landingOf(0.5, { sameParent: true, holdsParts: true, movingHolds: true }) === "swap" && E.landingOf(0.5, { sameParent: true, holdsParts: false }) === "swap");
  check("3: a row taken out and put back elsewhere", JSON.stringify(E.reorder([1, 2, 3, 4], 3, 0)) === "[4,1,2,3]" && JSON.stringify(E.reorder([1, 2, 3, 4], 0, 2)) === "[2,3,1,4]");
  const chain = [mv(1, part("a", "Footer links", "row 1 of 2 in \"Footer\""), "inside", "h", "Header"), mv(2, part("b", "Logo", "row 1 of 3 in \"Header\""), "after", "a", "Footer links", [1]), mv(3, part("c", "Hero", "row 2 of 6 in \"Page\""), "before", "h", "Header", [2])];
  check("3: an after mark that would make a loop is refused", E.toggleAfter(chain, 1, 3)[0].after.length === 0 && E.toggleAfter(chain, 3, 1)[2].after.join() === "2,1");
  const swapped = E.reorder(chain, 2, 0);
  check("3: the order to do them in puts each edit past what it waits for", E.doOrder(chain).join() === "0,1,2" && E.doOrder(swapped).map((i) => swapped[i].id).join() === "1,2,3");
  const sum = E.summaryOf(chain);
  check("the summary reads as the format says: one line per edit, after marks, then the order", sum.split("\n")[2] === "   2. Move \"Logo\" (row 1 of 3 in \"Header\") to after \"Footer links\" — after #1" && sum.split("\n")[1].includes("to inside \"Header\" (at its end)") && sum.split("\n")[3].startsWith("      3. "), sum);
  check("the summary of a list reordered past its marks gives the order to do them in", E.summaryOf(swapped).split("\n").slice(1).map((x) => x.trim()[0]).join() === "2,3,1", E.summaryOf(swapped));
  const area = { id: 9, kind: "area", note: "too cramped", after: [], box: { x: 0, y: 0, w: 520, h: 310 }, elements: [part("p", "Plans"), part("q", "Price")] };
  const stroke = { id: 10, kind: "stroke", note: "bigger", after: [], shape: "circle", points: [[10, 10], [60, 10], [60, 50], [10, 50], [10, 12]], elements: [part("q", "Price")], near: [] };
  const rows = E.pressEdits([area, stroke, ...chain]);
  check("a stroke inside an area says so; numbers, not ids, in after", rows[1].in === 1 && rows[1].words === "Circle round \"Price\" in area #1: \"bigger\"" && rows[3].after.join() === "3" && rows[0].targets.length === 2, JSON.stringify(rows[1]).slice(0, 200));
  const swap = { id: 11, kind: "swap", note: "", after: [], target: part("x", "Pricing card", "row 2 of 3 in \"Plans\""), other: part("y", "Team card", "row 3 of 3 in \"Plans\""), from: { x: 0, y: 0, w: 1, h: 1 }, drop: { x: 5, y: 5, w: 1, h: 1 } };
  check("a swap names both parts and where each sits", E.summaryOf([swap]).startsWith("1. Swap \"Pricing card\" (row 2 of 3 in \"Plans\") with \"Team card\" (row 3 of 3 in \"Plans\")"));
}

/* ------------------------------------------------------------ 4. the Helper: the new press, and an old one */
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const tmp = mkdtempSync(join(tmpdir(), "markup-moves-"));
if (HL?.pressLanes) {
  const at = new Date("2026-11-16T10:20:30.456Z");
  const file = join(tmp, "console-presses.json");
  const press = {
    kind: "markup", target: "coordinator", format: 3, note: "Rearrange the plans", summary: "1. Area …\n2. Move …\nOrder: as listed.", order: [1, 2, 3], secret: "sk-should-not-pass",
    edits: [
      { n: 1, kind: "area", words: "Area over \"Plans\"", targets: [{ how: "in-area", nodeId: "p", name: "Plans", tag: "div", box: { x: 0, y: 0, w: 9, h: 9 }, token: "x" }], box: { x: 1.234, y: 2, w: 300, h: 200 }, after: [], picture: { mime: "image/png", data: PNG } },
      { n: 2, kind: "move", words: "Move \"Logo\" to before \"Hero\"", targets: [{ how: "moved", nodeId: "l", name: "Logo", tag: "div", place: "row 1 of 3 in \"Header\"", box: { x: 0, y: 0, w: 9, h: 9 } }], box: { x: 0, y: 0, w: 9, h: 9 }, drop: { x: 4, y: 5, w: 9, h: 9 }, landing: { relation: "before", of: "h", ofName: "Hero", words: "before \"Hero\"", extra: 1 }, after: [1, 2, 99, "x"], note: "first" },
      { n: 3, kind: "swap", targets: [{ how: "moved", nodeId: "a", tag: "div", box: { x: 0, y: 0, w: 1, h: 1 } }, { how: "dropped-on", nodeId: "b", tag: "div", box: { x: 0, y: 0, w: 1, h: 1 } }], after: [2] },
      { n: 4, kind: "stroke", shape: "line", points: [[0, 0], [5, 5]], in: 1, targets: [], after: [] },
    ],
    picture: { mime: "image/png", data: PNG }, view: { w: 1500, h: 950, page: "/builder" },
  };
  const ok = HL.pressLanes(file, press, at);
  const r = existsSync(file) ? JSON.parse(readFileSync(file, "utf8"))[0] ?? {} : {};
  check("4: the Helper takes a press of edits: kinds, landing, after (only other edits' numbers), area, summary, order", ok.ok && r.format === 3 && r.edits?.length === 4 && r.edits[1].landing?.relation === "before" && r.edits[1].landing.of === "h" && !("extra" in r.edits[1].landing) && r.edits[1].after.join() === "1" && r.edits[2].after.join() === "2" && r.edits[3].in === 1 && r.summary?.startsWith("1. Area") && r.order?.join() === "1,2,3,4" && r.edits[0].box.x === 1.2, JSON.stringify(ok).slice(0, 160) + " " + JSON.stringify(r.edits?.[1] ?? null).slice(0, 200));
  check("4: unknown fields are dropped; a part's place is kept", !("secret" in r) && !("token" in (r.edits?.[0]?.targets?.[0] ?? {})) && r.edits?.[1]?.targets?.[0]?.place === "row 1 of 3 in \"Header\"");
  const dir = join(tmp, "open", "markup", "2026-11-16");
  check("4: each edit's picture is written beside the row", existsSync(join(dir, "102030456-e1.png")) && r.edits?.[0]?.picture === "open/markup/2026-11-16/102030456-e1.png" && !r.edits?.[1]?.picture, existsSync(dir) ? readdirSync(dir).join() : "no folder");
  const old = HL.pressLanes(file, { kind: "markup", target: "coordinator", strokes: [{ shape: "line", points: [[0, 0], [9, 9]], elements: [] }] }, at);
  const o = JSON.parse(readFileSync(file, "utf8"))[1] ?? {};
  check("4: an old press of strokes is still taken as it was", old.ok && o.strokes?.length === 1 && !o.edits, JSON.stringify(old).slice(0, 120));
  const bad = [
    { edits: [] },
    { edits: [{ kind: "teleport" }] },
    { edits: [{ kind: "move", targets: [], landing: { relation: "beside", of: "x" } }] },
    { edits: [{ kind: "swap", targets: [{ how: "moved", tag: "div", box: { x: 0, y: 0, w: 1, h: 1 } }] }] },
    { edits: [{ kind: "stroke", shape: "line", points: [[0, 0]] }] },
    { edits: Array.from({ length: MAX_EDITS + 1 }, () => ({ kind: "area", targets: [] })) },
  ].map((b) => HL.pressLanes(file, { kind: "markup", target: "coordinator", ...b }, at));
  check("4: no edits, an odd kind, a landing that isn't one, a swap of one part, a one-point stroke, one edit past the limit: refused", bad.every((x) => !x.ok && x.status === 400) && JSON.parse(readFileSync(file, "utf8")).length === 2, bad.map((x) => x.status).join());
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
  boxes: [...document.querySelectorAll("[data-node-id]")].map((e) => { const r = e.getBoundingClientRect(); return [e.getAttribute("data-node-id"), Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; }),
  doc: (() => { const d = window.__studioHistory?.doc?.(); return d ? { nodes: d.nodes, frameWidth: d.frameWidth, zoom: d.zoom } : null; })(),
}));

/** A drag with the real mouse, in small steps. */
async function dragTo(page, from, to, steps = 12) {
  await page.mouse.move(from[0], from[1]);
  await page.mouse.down();
  await page.mouse.move(from[0] + (to[0] - from[0]) / 3, from[1] + (to[1] - from[1]) / 3, { steps: 4 });
  await page.mouse.move(to[0], to[1], { steps });
  await page.waitForTimeout(60);
  await page.mouse.up();
  await page.waitForTimeout(150);
}
const edits = (page) => page.evaluate(() => window.__markup?.edits?.() ?? null);
const pressNow = (page) => page.evaluate(() => window.__markup?.press?.() ?? null);
const picSize = (page, pic) => page.evaluate(async (p) => { const i = new Image(); i.src = `data:${p.mime};base64,${p.data}`; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, pic);

/**
 * The board's layout as Move reads it: for each named part on screen, the part it sits in, the parts beside it,
 * and whether it holds parts; plus a point in it that names it (not one of its own parts).
 */
const layout = (page) => page.evaluate(() => {
  const nodes = window.__studioHistory?.doc?.()?.nodes ?? [];
  /* The board is drawn flat: which part holds which comes from the store, as Move reads it. */
  const parents = window.__markup?.parents?.() ?? {};
  const kids = new Set(Object.values(parents).filter(Boolean));
  const frame = document.querySelector("[data-frame]")?.getBoundingClientRect();
  const under = (x, y) => document.elementsFromPoint(x, y).find((e) => !e.closest("[data-markup-layer]"))?.closest("[data-node-id]");
  return [...document.querySelectorAll("[data-node-id]")].map((e) => {
    const r = e.getBoundingClientRect(), id = e.getAttribute("data-node-id"), n = nodes.find((x) => x.id === id);
    const holder = parents[id] ?? null;
    const at = (fx, fy) => { const x = r.x + r.width * fx, y = r.y + r.height * fy; return under(x, y) === e ? [x, y] : null; };
    /* A point in the middle band that names this part itself. */
    /* A holder's middle is mostly its own parts: look over the whole middle band for an open spot. */
    const holds = kids.has(id);
    const band = holds ? Array.from({ length: 13 }, (_, i) => 0.5 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.04) : [0.5, 0.42, 0.58, 0.34, 0.66];
    let mid = null;
    for (const fy of band) { for (const fx of band) { mid = at(fx, fy); if (mid) break; } if (mid) break; }
    /* The first and last quarter whichever way its neighbours run: near a corner. */
    return { id, label: n?.label ?? "", x: r.x, y: r.y, w: r.width, h: r.height, holder, holds, mid, top: at(0.08, 0.08) ?? at(0.15, 0.15), bottom: at(0.92, 0.92) ?? at(0.85, 0.85), centre: at(0.5, 0.5) };
  }).filter((p) => p.label && p.w >= 40 && p.h >= 24 && frame && p.x >= frame.x && p.y > 70 && p.y + p.h < window.innerHeight - 260 && p.x + p.w < window.innerWidth - 20);
});

async function onBoard(browser, label, open) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
  await standIn(ctx, new URL(BASE).origin);
  await ctx.route("https://api.github.com/**", (r) => r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(120_000);
  page.on("pageerror", (e) => errors.push(`${label}: ${e.message}`));
  await open(page);
  /* 🧰 MBAR: Mark up's tool row lives above the coordinator's message box, and Mark up opens the Agents panel when it
     is closed (the board then fits the room beside it). Here the panel is open first, so "to the pixel" below is
     about Mark up alone; tests/markup-bar.mjs covers the panel opening and closing. */
  await page.locator("[data-agents-button]").click().catch(() => {});
  await page.locator("[data-agents-docked]").waitFor({ timeout: 15000 }).catch(() => {});
  let before = await settled(page);
  for (let i = 0, same = 0; i < 20 && same < 3; i++) { await page.waitForTimeout(1000); const b = await settled(page); same = b === before ? same + 1 : 0; before = b; }
  await page.locator("[data-markup-button]").click().catch(() => {});
  if (!(await page.locator("[data-markup-layer]").waitFor({ timeout: 10000 }).then(() => true).catch(() => false))) { check(`${label}: the layer opens`, false); await ctx.close(); return; }
  const L = await layout(page);
  const id = (x) => x?.id;

  /* ---- 1. Area */
  const A = L.filter((p) => !p.holds && p.w <= 600 && p.h <= 300).sort((a, b) => b.w * b.h - a.w * a.h)[0];
  let areaBox = null;
  if (A) {
    await page.locator("[data-markup-tool='area']").click();
    await dragTo(page, [A.x - 12, A.y - 12], [A.x + A.w + 12, A.y + A.h + 12]);
    let e = (await edits(page))?.[0];
    check(`${label} 1: ▭ Area boxes part of the screen and lists what is inside it`, e?.kind === "area" && e.elements.some((x) => x.nodeId === A.id) && e.elements.every((x) => { const cx = x.box.x + x.box.w / 2, cy = x.box.y + x.box.h / 2; return cx >= e.box.x && cx <= e.box.x + e.box.w && cy >= e.box.y && cy <= e.box.y + e.box.h; }), JSON.stringify(e?.box) + " " + e?.elements?.length);
    /* Resize from a corner, then slide it by its middle. */
    const se = await page.locator("[data-markup-corner='se']").boundingBox();
    if (se) await dragTo(page, [se.x + se.width / 2, se.y + se.height / 2], [se.x + 40, se.y + 30]);
    const e2 = (await edits(page))?.[0];
    check(`${label} 1: an area resizes from its corners`, !!e2 && Math.abs(e2.box.w - (e.box.w + 35)) <= 6 && Math.abs(e2.box.h - (e.box.h + 25)) <= 6, `${JSON.stringify(e.box)} → ${JSON.stringify(e2?.box)}`);
    await dragTo(page, [e2.box.x + e2.box.w / 2, e2.box.y + e2.box.h / 2], [e2.box.x + e2.box.w / 2 - 6, e2.box.y + e2.box.h / 2 - 6]);
    e = (await edits(page))?.[0];
    check(`${label} 1: an area slides by its middle, keeping its size`, e.box.w === e2.box.w && e.box.h === e2.box.h && Math.abs(e.box.x - (e2.box.x - 6)) <= 2, `${JSON.stringify(e2.box)} → ${JSON.stringify(e.box)}`);
    areaBox = e.box;
    /* A line across the area and past it: in the press it lists only what is inside the area. */
    await page.locator("[data-markup-tool='auto']").click();
    await dragTo(page, [A.x + 4, A.y + A.h / 2], [A.x + A.w - 4, A.y + A.h / 2 + 1], 20);
  } else check(`${label}: a part to box`, false);

  /* ---- 2. Move: before, after, swap, inside */
  await page.locator("[data-markup-tool='move']").click();
  const sibs = L.filter((p) => p.mid && !p.holds);
  const pair = (() => { for (const a of sibs) for (const b of sibs) if (a !== b && a.holder === b.holder && b.top && b.bottom) return [a, b]; return null; })();
  let moves = 0;
  if (pair) {
    const [M, B] = pair;
    await dragTo(page, M.mid, B.top);
    let all = await edits(page), e = all.at(-1);
    moves++;
    check(`${label} 2: dropped on a part's first quarter, a move lands before it`, e?.kind === "move" && e.target.nodeId === M.id && e.landing.relation === "before" && e.landing.of === B.id && e.landing.words.startsWith("before"), JSON.stringify(e?.landing ?? e?.kind ?? null));
    const copy = page.locator("[data-markup-copy]").last();
    check(`${label} 2: the moved copy stays where it was dropped, a faint outline where it came from`, (await copy.count()) === 1 && (await page.locator("[data-markup-from]").count()) === 1);
    /* Change your mind: drag the copy again, to the last quarter. */
    const cb = await copy.boundingBox();
    if (cb) await dragTo(page, [cb.x + cb.width / 2, cb.y + Math.min(cb.height / 2, 10)], B.bottom);
    all = await edits(page); const e2 = all.at(-1);
    check(`${label} 2: dragging a moved copy again changes that move, not a new one`, all.length === (areaBox ? 3 : 1) && e2?.id === e.id && e2.landing?.relation === "after" && e2.landing?.of === B.id && e2.target.nodeId === M.id, JSON.stringify(e2?.landing ?? null));
    /* Right on a part beside it: a swap. Pick B up where no moved copy lies over it. */
    const free = await page.evaluate((B) => {
      for (let fy = 0.1; fy < 0.95; fy += 0.08) for (let fx = 0.1; fx < 0.95; fx += 0.08) {
        const x = B.x + B.w * fx, y = B.y + B.h * fy;
        if (document.elementFromPoint(x, y)?.closest("[data-markup-copy]")) continue;
        if (document.elementsFromPoint(x, y).find((e) => !e.closest("[data-markup-layer]"))?.closest("[data-node-id]")?.getAttribute("data-node-id") === B.id) return [x, y];
      }
      return B.mid;
    }, B);
    await dragTo(page, free, M.centre ?? M.mid);
    e = (await edits(page))?.at(-1);
    check(`${label} 2: dropped right on a part beside it, it is a swap of the two`, e?.kind === "swap" && e.target.nodeId === B.id && e.other.nodeId === M.id && (await page.locator("[data-markup-copy-other]").count()) === 1, JSON.stringify(e ? { kind: e.kind, t: e.target?.nodeId, o: e.other?.nodeId } : null));
    moves++;
    /* × on its tag takes the move back. */
    const n = (await edits(page)).length;
    /* 💭 BUBBLE: the tag is a 28 px chip now; its × is on its row in the list. */
    await page.locator(`[data-markup-row-remove='${n}']`).click();
    check(`${label} 2: × on a move's tag takes it back`, (await edits(page)).length === n - 1 && (await page.locator("[data-markup-copy-other]").count()) === 0);
    moves--;
  } else console.log(`  --   ${label}: no two parts side by side to move`);
  const C = L.find((p) => p.holds && p.mid && p.w * p.h <= 900 * 600);
  const into = C && sibs.find((p) => p.holder !== C.id && p.id !== C.id && p.mid);
  if (C && into) {
    await dragTo(page, into.mid, C.mid);
    const e = (await edits(page))?.at(-1);
    check(`${label} 2: dropped in the open middle of a part holding parts, it goes inside`, e?.kind === "move" && e.landing.relation === "inside" && e.landing.of === C.id, JSON.stringify(e?.landing ?? e?.kind ?? null));
    moves++;
  } else console.log(`  --   ${label}: no holder with room to drop inside`);

  /* ---- 3. The list: order and after #n */
  let all = await edits(page);
  if (all.length >= 3) {
    const ids = all.map((x) => x.id);
    const g3 = await page.locator("[data-markup-grip='3']").boundingBox(), r1 = await page.locator("[data-markup-row='1']").boundingBox();
    await dragTo(page, [g3.x + g3.width / 2, g3.y + g3.height / 2], [g3.x + g3.width / 2, r1.y + 2], 8);
    all = await edits(page);
    check(`${label} 3: dragging a row in the list changes the order`, all.map((x) => x.id).join() === [ids[2], ids[0], ids[1], ...ids.slice(3)].join(), `${ids} → ${all.map((x) => x.id)}`);
    await page.locator("[data-markup-row='3']").hover(); /* 🧮 EDITBATCH: the "after" keys show on the row pointed at */
    await page.locator("[data-markup-after='3:2']").click();
    const p = await pressNow(page);
    check(`${label} 3: "after #n" is one click on a chip, and reaches the press`, p?.edits?.[2]?.after?.join() === "2" && /^ +3\. .*— after #2/m.test(p.summary), p?.summary);
  } else check(`${label} 3: three edits to order`, false, String(all?.length));
  check(`${label} 3: no note box opened by itself`, (await page.locator("[data-markup-edit-note]").count()) === 0);
  await page.locator("[data-markup-row-note='1']").click();
  await page.keyboard.type("look here");
  await page.keyboard.press("Enter");
  check(`${label} 3: a row's "+ note" is one click away`, (await edits(page))?.[0]?.note === "look here");

  /* ---- Send */
  if (SHOTS && label === "solface") await page.screenshot({ path: join(SHOTS, "layer.png") });
  posts.length = 0;
  const count = (await edits(page)).length;
  await page.locator("[data-markup-send]").click();
  await page.waitForFunction(() => /Sent|Not saved/.test(document.querySelector("[data-markup-said]")?.textContent ?? ""), null, { timeout: 90000 }).catch(() => {});
  const sent = posts.find((x) => x.kind === "markup");
  const said = await page.locator("[data-markup-said]").textContent().catch(() => "");
  check(`${label} 4: Send sends every edit as one press and says how many`, !!sent && sent.format === 3 && sent.edits.length === count && sent.order.length === count && sent.summary.split("\n").filter((x) => /^\s*\d+\. /.test(x)).length === count && new RegExp(`^Sent ${count} edits? to the coordinator`).test(said), said);
  if (sent && areaBox) {
    const ai = sent.edits.findIndex((x) => x.kind === "area"), si = sent.edits.findIndex((x) => x.kind === "stroke");
    const inArea = (x) => { const cx = x.box.x + x.box.w / 2, cy = x.box.y + x.box.h / 2; return cx >= areaBox.x && cx <= areaBox.x + areaBox.w && cy >= areaBox.y && cy <= areaBox.y + areaBox.h; };
    check(`${label} 1: a stroke inside the area lists only what is inside it, and has no picture of its own`, si >= 0 && sent.edits[si].in === ai + 1 && sent.edits[si].targets.every(inArea) && !sent.edits[si].picture && !!sent.edits[ai].picture, JSON.stringify(sent.edits[si]?.targets?.map((t) => t.name)).slice(0, 160));
    const [w, h] = await picSize(page, sent.picture), [aw, ah] = await picSize(page, sent.edits[ai].picture);
    const k = areaBox.w / areaBox.h;
    check(`${label} 1: while an area is set, Send's picture is that box only`, Math.abs(w / h - k) / k < 0.08 && Math.abs(aw / ah - k) / k < 0.08, `area ${areaBox.w}×${areaBox.h}, picture ${w}×${h}, area's ${aw}×${ah}`);
  }
  if (sent && HL?.pressLanes) {
    const file = join(tmp, `${label.replace(/\W+/g, "-")}-presses.json`);
    const saved = HL.pressLanes(file, sent);
    const row = saved.ok ? JSON.parse(readFileSync(file, "utf8"))[0] : null;
    check(`${label} 4: the Helper takes the Builder's press whole, under its body limit`, saved.ok && row.edits.length === count && row.edits.some((x) => x.landing) === (moves > 0) && JSON.stringify(sent).length < 12 << 20, `${JSON.stringify(saved).slice(0, 120)} ${Math.round(JSON.stringify(sent ?? {}).length / 1024)} kB`);
  }
  if (sent && SHOTS && label === "solface") {
    writeFileSync(join(SHOTS, "sent-all.webp"), Buffer.from(sent.picture.data, "base64"));
    sent.edits.forEach((e) => e.picture && writeFileSync(join(SHOTS, `sent-e${e.n}-${e.kind}.webp`), Buffer.from(e.picture.data, "base64")));
    writeFileSync(join(SHOTS, "sent.json"), JSON.stringify({ ...sent, picture: "…", edits: sent.edits.map((e) => ({ ...e, picture: e.picture ? "…" : undefined })) }, null, 1));
  }

  await page.locator("[data-markup-close]").click();
  await page.waitForTimeout(300);
  const after = await settled(page);
  check(`${label} 5: nothing on the board moved: every part and the document are as they were, to the pixel`, after === before && (await page.locator("[data-markup-layer]").count()) === 0);
  await ctx.close();
}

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
  await page.locator("[data-manager-markup]").first().click().catch(() => {});
  const layer = await page.locator("[data-markup-layer]").waitFor({ timeout: 10000 }).then(() => true).catch(() => false);
  const a = await page.locator("[data-manager-markup]").first().boundingBox(), b = await page.locator("[data-manager-private]").first().boundingBox();
  if (layer && a && b) {
    await page.locator("[data-markup-tool='move']").click();
    await dragTo(page, [a.x + a.width / 2, a.y + a.height / 2], [b.x + b.width - 3, b.y + b.height / 2]);
    const e = (await edits(page))?.at(-1);
    check("2: a Builder panel part (the Agents manager's bar) moves too: after the part it is dropped past", e?.kind === "move" && e.target.attr?.startsWith("data-manager-markup") && e.landing.relation === "after" && e.landing.of.startsWith("data-manager-private"), JSON.stringify(e ? { t: e.target?.attr, l: e.landing } : null));
    /* The first move's copy now covers the right half of Private: pick Private up by its left edge. */
    await dragTo(page, [b.x + 4, b.y + b.height / 2], [a.x + 2, a.y + a.height / 2]);
    const e2 = (await edits(page))?.at(-1);
    check("2: …and before the part it is dropped on the near edge of", e2?.kind === "move" && e2.target.attr?.startsWith("data-manager-private") && e2.landing.relation === "before" && e2.landing.of.startsWith("data-manager-markup"), JSON.stringify(e2 ? { t: e2.target?.attr, l: e2.landing } : null));
  } else check("the manager's Mark up opens the layer over it", false);
  await ctx.close();
}

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
  await onBoard(browser, "solface", (page) => openBoard(page, BASE, "solface"));
  await inManager(browser);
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
rmSync(tmp, { recursive: true, force: true });
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);

#!/usr/bin/env node
/**
 * 💭 BUBBLE: MARK UP'S EDITS AS SMALL CHIPS THAT GO INTO THE COORDINATOR'S MESSAGE BOX, KEPT THROUGH A CLOSE, WITH
 * FOCUS AND RENAME (J, 2026-11-17; brief handovers/open/markup-clip-brief.md).
 *
 *   1. a move makes one chip no bigger than 28 px on the board (blue, ✥), and one chip in the message box with the
 *      part's picture, its ring and ✥;
 *   2. typing beside the chips and pressing the box's Send carries the words and the edits in one press;
 *   3. closing and reopening the page brings the edits back, and a refused send keeps them ("Send again");
 *   4. Focus darkens outside its box, zooms when switched on, and the pictures are of the box only;
 *   5. Rename makes "Change 'X' to 'Y'" and leaves `__studioHistory.doc()` (and every part's box) unchanged;
 *   6. the old Send in the Mark up bar still works; the Helper takes a rename, and an older Helper's refusal is met
 *      by sending renames as areas.
 * On sol face, in the Agents manager, and on the six repo fixtures (argv 3 or SINK).
 *
 *   npx next start -p 3112          (a build of this branch)
 *   node tests/markup-clip.mjs http://127.0.0.1:3112 [fixtures folder with sites/<name>/site/document.json]
 *
 * Covers: src/features/markup/kept.ts, src/features/markup/Chip.tsx, src/features/markup/MarkupLayer.tsx,
 * src/features/markup/edits.ts, src/features/agents/panel/MessageVoid.tsx, helper/server/markup.ts
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3112").replace(/\/$/, "");
const SINK = process.argv[3] ?? process.env.SINK ?? "";
const HELPER = "http://127.0.0.1:47821";
const SHOTS = process.env.MARKUP_SHOTS ?? "";
const KEY = "polio.markup.kept.v1";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const tryImport = async (p) => { try { return await import(p); } catch (e) { check(`${p} loads`, false, String(e?.message ?? e).split("\n")[0].slice(0, 140)); return null; } };
const tmp = mkdtempSync(join(tmpdir(), "markup-clip-"));

/* ------------------------------------------------------------ 0. pure: the press, the chip colours, the Helper */
const K = await tryImport("../src/features/markup/kept.ts");
const E = await tryImport("../src/features/markup/edits.ts");
const HL = await tryImport("../helper/server/lanes.ts");
const part = (id, name) => ({ how: "moved", nodeId: id, name, tag: "div", box: { x: 0, y: 0, w: 100, h: 40 } });
const MOVE = { id: 4, note: "", after: [], kind: "move", target: part("n1", "Logo"), from: { x: 10, y: 10, w: 40, h: 40 }, drop: { x: 200, y: 10, w: 40, h: 40 }, landing: { relation: "before", of: "n2", ofName: "Title", words: 'before "Title"' } };
const REN = { id: 7, note: "", after: [], kind: "rename", target: { ...part("n2", "Title"), how: "renamed" }, from: "THE SOL FACE", to: "SOL FACE", box: { x: 60, y: 10, w: 120, h: 30 } };
const PIC = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
if (K && E) {
  const press = K.pressOf([MOVE, REN], { 4: { sig: "", picture: { mime: "image/png", data: PIC }, chip: "data:image/png;base64,x", missing: [] } }, "  put the logo left  ", "local_c13");
  check("0: the message box's press is one mark-up: J's words as its note, every kept edit in order, each with its picture", press.kind === "markup" && press.format === 3 && press.target === "local_c13" && press.note === "put the logo left" && press.edits.length === 2 && press.edits[0].kind === "move" && press.edits[0].picture?.data === PIC && press.edits[1].kind === "rename" && /^1\. Move "Logo"/.test(press.summary), JSON.stringify(press).slice(0, 300));
  check("0: a rename reads Change 'X' to 'Y', and carries both", E.rowWords(REN) === "Change 'THE SOL FACE' to 'SOL FACE'" && press.edits[1].from === "THE SOL FACE" && press.edits[1].to === "SOL FACE" && /Change 'THE SOL FACE' to 'SOL FACE' in "Title"/.test(press.edits[1].words), press.edits[1].words);
  const older = K.withoutRenames(press);
  check("0: for an older Helper the same press goes with renames as areas, words kept", older.edits[1].kind === "area" && older.edits[1].words === press.edits[1].words && older.edits[0].kind === "move" && K.refusedRename("Not sent: edit 2 is a move, swap, stroke or area.") && !K.refusedRename("Not sent: the helper answered 500."));
  check("0: Focus keeps the part of a box inside it", JSON.stringify(K.overlapOf({ x: 0, y: 0, w: 100, h: 100 }, { x: 50, y: 60, w: 100, h: 100 })) === JSON.stringify({ x: 50, y: 60, w: 50, h: 40 }) && K.overlapOf({ x: 0, y: 0, w: 10, h: 10 }, { x: 50, y: 50, w: 5, h: 5 }) === null);
  if (HL?.pressLanes) {
    const file = join(tmp, "console-presses.json");
    const ok = HL.pressLanes(file, press, new Date("2026-11-17T10:20:30.456Z"));
    const row = existsSync(file) ? JSON.parse(readFileSync(file, "utf8"))[0] : null;
    const r2 = row?.edits?.[1];
    check("0: the Helper takes a rename and keeps both words", ok.ok && row?.note === "put the logo left" && r2?.kind === "rename" && r2.from === "THE SOL FACE" && r2.to === "SOL FACE" && row.edits[0].picture?.startsWith("open/markup/"), JSON.stringify(ok).slice(0, 200));
    const bad = HL.pressLanes(file, { ...press, edits: [{ ...press.edits[1], to: "" }] }, new Date());
    check("0: a rename with no new words is refused", !bad.ok && bad.status === 400 && /rename/.test(bad.error ?? ""), JSON.stringify(bad));
  }
}

/* ------------------------------------------------------------ the Builder */
const posts = [];
const errors = [];
let refuse = false;
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C13 = { id: uid(13), name: "Coordinator 13", kind: "coordinator", state: "work", lane: "coordinator-13", code: "INPUTS", emoji: "🎛️", lastSeen: new Date().toISOString(), turns: 1, messages: [{ at: new Date().toISOString(), text: "Ready for your edits." }] };
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C13] }] };
async function standIn(ctx, origin) {
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") {
      const b = JSON.parse(r.request().postData() ?? "{}");
      if (refuse && b.kind === "markup") return json({ ok: false, error: "the disk is full" }, 500);
      posts.push({ path: u.pathname, ...b });
      return json({ ok: true, kind: b.kind, target: b.target, at: new Date().toISOString() });
    }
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
  const n = (A.doc?.nodes ?? []).findIndex((x, j) => JSON.stringify(x) !== JSON.stringify(B.doc?.nodes?.[j]));
  if (n >= 0) { const x = A.doc.nodes[n], y = B.doc.nodes[n]; return `node ${x.id}: ${Object.keys({ ...x, ...y }).filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y?.[k])).join(", ")}`; }
  return `frame or zoom ${A.doc?.frameWidth}/${A.doc?.zoom} → ${B.doc?.frameWidth}/${B.doc?.zoom}`;
}
async function dragTo(page, from, to, steps = 12) {
  await page.mouse.move(from[0], from[1]); await page.mouse.down();
  await page.mouse.move(from[0] + (to[0] - from[0]) / 3, from[1] + (to[1] - from[1]) / 3, { steps: 4 });
  await page.mouse.move(to[0], to[1], { steps }); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(150);
}
const edits = (page) => page.evaluate(() => window.__markup?.edits?.() ?? null);
const kept = (page) => page.evaluate((k) => { try { return JSON.parse(localStorage.getItem(k) ?? "null"); } catch { return null; } }, KEY);
const picSize = (page, pic) => page.evaluate(async (p) => { const i = new Image(); i.src = `data:${p.mime};base64,${p.data}`; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, pic);
const box = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, sel);
/** Every pictured edit has its pictures (the chip's and the chat's) in this browser. */
const picsReady = (page, n) => page.waitForFunction(({ k, n }) => { try { const j = JSON.parse(localStorage.getItem(k) ?? "null"); return j && j.edits.length === n && j.edits.every((e) => j.pics[e.id]); } catch { return false; } }, { k: KEY, n }, { timeout: 30_000 }).then(() => true).catch(() => false);

/** Two named parts on the board to move one onto: visible, in the frame, the top thing at their middle. */
const twoParts = (page) => page.evaluate(() => {
  const frame = document.querySelector("[data-frame]")?.getBoundingClientRect();
  const all = [...document.querySelectorAll("[data-node-id]")].map((e) => {
    const r = e.getBoundingClientRect(), id = e.getAttribute("data-node-id");
    const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
    const top = document.elementsFromPoint(cx, cy).find((x) => !x.closest("[data-markup-layer]"))?.closest("[data-node-id]")?.getAttribute("data-node-id");
    return { id, x: r.x, y: r.y, w: r.width, h: r.height, cx, cy, top: top === id };
  }).filter((p) => p.top && p.w >= 30 && p.h >= 16 && frame && p.x > frame.x && p.y > 90 && p.y + p.h < innerHeight - 160 && p.x + p.w < innerWidth - 20);
  all.sort((a, b) => a.w * a.h - b.w * b.h);
  const a = all[0], b = all.find((p) => p !== a && Math.hypot(p.cx - a.cx, p.cy - a.cy) > 80);
  return a && b ? [a, b] : null;
});
/** Words on the board to rename: the smallest element in a part that draws words of its own, on screen. */
const someWords = (page) => page.evaluate(() => {
  /* The page's own words (inside a part's drawing), not the Builder's name label on a part; one the pointer reaches. */
  for (const e of document.querySelectorAll("[data-node-id] [data-part-drawn], [data-node-id] [data-part-drawn] *")) {
    if (![...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim().length >= 3) || /^This picture is not/.test(e.innerText)) continue;
    const r = e.getBoundingClientRect();
    if (r.width < 20 || r.height < 8 || r.y < 90 || r.bottom > innerHeight - 160 || r.x < 0 || r.right > innerWidth) continue;
    const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
    const top = document.elementsFromPoint(cx, cy).find((x) => !x.closest("[data-markup-layer]"));
    if (top && (top === e || e.contains(top) || top.contains(e) || top.closest("[data-node-id]") === e.closest("[data-node-id]"))) return { x: cx, y: cy, text: e.innerText.trim() };
  }
  return null;
});

async function onBoard(browser, label, open, full) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
  await standIn(ctx, new URL(BASE).origin);
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
  await ctx.route("https://api.github.com/**", (r) => r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(90_000);
  page.on("pageerror", (e) => errors.push(`${label}: ${e.message}`));
  await open(page);
  /* 🧰 MBAR: Mark up's tool row lives above the coordinator's message box, and Mark up opens the Agents panel when it
     is closed (the board then fits the room beside it). Here the panel is open first, so "to the pixel" below is
     about Mark up alone; tests/markup-bar.mjs covers the panel opening and closing. */
  await page.locator("[data-agents-button]").click().catch(() => {});
  await page.locator("[data-agents-docked]").waitFor({ timeout: 15000 }).catch(() => {});
  let before = await settled(page);
  for (let i = 0, same = 0; i < 20 && same < 3; i++) { await page.waitForTimeout(1000); const b = await settled(page); same = b === before ? same + 1 : 0; before = b; }
  await page.locator("[data-markup-button]").click();
  await page.locator("[data-markup-layer]").waitFor({ timeout: 10_000 });

  /* ---- 1. a move: one small blue chip on the board */
  const pair = await twoParts(page);
  if (!pair) { check(`${label}: two parts to move one onto`, false); await ctx.close(); return; }
  await page.locator("[data-markup-tool='move']").click();
  const [A, B] = pair;
  await dragTo(page, [A.cx, A.cy], [B.cx, B.y + B.h * 0.9]);
  const e1 = (await edits(page))?.[0];
  const chip = await box(page, "[data-markup-tag='1']");
  const chipKind = await page.getAttribute("[data-markup-tag='1']", "data-chip-kind").catch(() => null);
  const bigTags = await page.evaluate(() => [...document.querySelectorAll("[data-markup-tag]")].filter((t) => { const r = t.getBoundingClientRect(); return r.width > 28 || r.height > 28; }).length);
  check(`${label} 1: a move makes one chip on the board, no bigger than 28 px, blue with ✥`, (e1?.kind === "move" || e1?.kind === "swap") && !!chip && chip.w <= 28 && chip.h <= 28 && chipKind === "move" && bigTags === 0 && (await page.locator("[data-markup-tag='1'] [data-chip-mark]").count()) === 1, `${e1?.kind} ${JSON.stringify(chip)} ${chipKind}`);
  const hidden = !(await page.locator("[data-markup-tag='1'] [data-markup-card]").isVisible());
  await page.locator("[data-markup-row='1']").hover();
  check(`${label} 1: the chip takes no presses, and says what it is only while its row in the list is pointed at`, hidden && (await page.locator("[data-markup-tag='1'] [data-markup-words]").isVisible()) && (await page.evaluate(() => getComputedStyle(document.querySelector("[data-markup-tag='1']")).pointerEvents)) === "none");
  await page.mouse.move(5, 500);

  /* ---- 5. rename: Change 'X' to 'Y', the page unchanged */
  const w = await someWords(page);
  let renamed = false;
  if (w) {
    await page.locator("[data-markup-tool='rename']").click();
    await page.mouse.click(w.x, w.y);
    const input = page.locator("[data-markup-rename-input]");
    if (await input.waitFor({ timeout: 5000 }).then(() => true).catch(() => false)) {
      await page.keyboard.press("Control+A");
      await page.keyboard.type("Brand new words");
      await page.keyboard.press("Enter");
      const e2 = (await edits(page))?.[1];
      renamed = e2?.kind === "rename";
      check(`${label} 5: Rename types over the words and makes the edit Change 'X' to 'Y'`, renamed && e2.from === w.text && e2.to === "Brand new words" && (await page.getAttribute("[data-markup-tag='2']", "data-chip-kind")) === "change", JSON.stringify(e2 ? { kind: e2.kind, from: e2.from, to: e2.to } : null));
    } else check(`${label} 5: Rename opens a box over the words`, false, w.text);
  } else console.log(`  --   ${label}: no words on screen to rename`);
  const n = renamed ? 2 : 1;
  check(`${label} 3: each edit's pictures are made and kept in this browser as it is drawn`, await picsReady(page, n));
  const k1 = await kept(page);
  check(`${label} 1: the move's chip picture is the part itself, off the board's own drawing`, !!k1?.pics?.[e1.id]?.chip?.startsWith("data:image/") && !!k1.pics[e1.id].picture?.data);

  /* ---- 3. closed and opened again: the edits are back */
  await page.locator("[data-markup-close]").click();
  check(`${label} 5: Mark up left the board and the document as they were, to the pixel`, (await settled(page)) === before);
  if (!full) { await ctx.close(); return; }
  await page.reload({ waitUntil: "load" });
  await page.locator("[data-markup-button]").waitFor({ timeout: 60_000 });
  await page.locator("[data-markup-button]").click();
  await page.locator("[data-markup-layer]").waitFor({ timeout: 10_000 });
  const back = await edits(page);
  check(`${label} 3: after the page is closed and opened again, Mark up has every edit back`, back?.length === n && back[0].id === e1.id && (await page.locator("[data-markup-tag]").count()) === n, `${back?.length}`);
  await page.locator("[data-markup-close]").click();

  /* ---- 1/2. the coordinator's message box: the chips, then words and edits in one Send */
  await page.locator("[data-agents-key]").click();
  const mbox = page.locator("[data-agents-left] [data-message-void]");
  await mbox.waitFor({ timeout: 20_000 }).catch(() => {});
  await page.waitForSelector("[data-void-chips]", { timeout: 10_000 }).catch(() => {});
  const c1 = page.locator("[data-void-chips] [data-box-chip='1']");
  const face = await c1.locator("[data-chip-face]").getAttribute("data-chip-face").catch(() => null);
  check(`${label} 1: the message box shows one chip per edit; the move's has the part's picture in its ring and ✥ under it`, (await page.locator("[data-void-chips] [data-box-chip]").count()) === n && (await c1.getAttribute("data-chip-kind").catch(() => null)) === "move" && face === "picture" && (await c1.locator("[data-chip-mark='move'],[data-chip-mark='swap']").count()) === 1, `face ${face}`);
  /* J's picks (17 Nov): a move has no number and says where it lands as a side bubble; a rename shows old words struck through → new. */
  const side = await c1.locator("[data-chip-side]").textContent().catch(() => "");
  const want = e1.kind === "move" ? e1.landing.words : "swap with";
  check(`${label} 1: the move's chip has no number and says where it lands as a side bubble beside it`, !!side && side.includes(want) && (await c1.locator("[data-chip-number]").count()) === 0, side);
  if (n === 2) {
    const c2 = page.locator("[data-void-chips] [data-box-chip='2']");
    check(`${label} 5: the rename's chip shows the old words struck through, an arrow, and the new words under its green ring`, (await c2.getAttribute("data-chip-kind")) === "change" && (await c2.locator("[data-chip-swap] s").count()) === 1 && /→\s*Brand new words/.test((await c2.locator("[data-chip-swap]").textContent()) ?? ""));
  }
  if (SHOTS && label === "solface") await page.screenshot({ path: join(SHOTS, "message-box.png"), clip: (await mbox.boundingBox()) ?? undefined });
  const input = page.locator("[data-void-text-input]");
  await input.fill("so this logo should sit left of the title");
  refuse = true; posts.length = 0;
  await page.locator("[data-void-send='say']").click();
  await page.waitForFunction(() => /kept/.test(document.querySelector("[data-void-says]")?.textContent ?? ""), null, { timeout: 30_000 }).catch(() => {});
  const k2 = await kept(page);
  check(`${label} 3: a refused send keeps the edits and the words, and offers Send again`, k2?.edits?.length === n && !!k2.failed && (await page.locator("[data-void-chips] [data-box-chip]").count()) === n && (await input.inputValue()) === "so this logo should sit left of the title" && /Send again/.test(await page.locator("[data-void-send='say']").textContent()), await page.locator("[data-void-says]").textContent());
  refuse = false;
  await page.locator("[data-void-send='say']").click();
  await page.waitForFunction(() => !document.querySelector("[data-void-chips]"), null, { timeout: 30_000 }).catch(() => {});
  const sent = posts.filter((p) => p.path === "/lanes/press");
  const m = sent[0];
  check(`${label} 2: one press of the box's Send carries the words and every edit, each with its picture`, sent.length === 1 && m.kind === "markup" && m.target === C13.id && m.note === "so this logo should sit left of the title" && m.edits?.length === n && m.edits.every((e) => e.picture?.data) && (n < 2 || m.edits[1].kind === "rename"), JSON.stringify(sent.map((p) => ({ kind: p.kind, n: p.edits?.length, note: p.note }))));
  check(`${label} 2: once sent, the chips and the kept edits are gone and the words are in the void`, (await kept(page))?.edits?.length === 0 && (await input.inputValue()) === "" && (await page.locator("[data-void-line='you']").last().textContent())?.includes("so this logo"));
  await page.locator("[data-agents-key]").click().catch(() => {});
  /* The board as it is now (a reload and the panel let it settle by a pixel): Focus and Zoom must leave it so. */
  let before4b = await settled(page);
  for (let i = 0, same = 0; i < 20 && same < 3; i++) { await page.waitForTimeout(1000); const b = await settled(page); same = b === before4b ? same + 1 : 0; before4b = b; }

  /* ---- 4. Focus: dark outside, zoom, pictures of the box only; 6. the old Send */
  await page.locator("[data-markup-button]").click();
  await page.locator("[data-markup-layer]").waitFor({ timeout: 10_000 });
  await page.locator("[data-markup-tool='focus']").click();
  const fb = { x: 300, y: 150, w: 520, h: 300 };
  await dragTo(page, [fb.x, fb.y], [fb.x + fb.w, fb.y + fb.h]);
  const fd = await box(page, "[data-markup-focus]");
  const shade = await page.evaluate(() => getComputedStyle(document.querySelector("[data-markup-focus]")).boxShadow);
  const dark = await page.evaluate(() => { const hit = document.elementFromPoint(40, 900); return !!hit?.closest("[data-markup-layer]"); });
  check(`${label} 4: Focus boxes part of the screen and darkens the rest`, !!fd && Math.abs(fd.w - fb.w) <= 3 && Math.abs(fd.h - fb.h) <= 3 && /rgba\(0, 0, 0, 0\.6/.test(shade) && dark, `${JSON.stringify(fd)} ${shade}`);
  const before4 = await box(page, "[data-frame]");
  await page.locator("[data-markup-zoom]").click();
  await page.waitForTimeout(200);
  const zoomed = Number(await page.getAttribute("[data-markup-focus]", "data-markup-zoomed"));
  const after4 = await box(page, "[data-frame]");
  check(`${label} 4: Zoom makes the focus box fill the view, the page scaled under it`, zoomed > 1.5 && !!after4 && Math.abs(after4.w / before4.w - zoomed) < 0.05, `k ${zoomed} frame ${before4?.w} → ${after4?.w}`);
  await page.locator("[data-markup-zoom]").click();
  await page.waitForTimeout(200);
  check(`${label} 4: Zoom off puts the page back`, JSON.stringify(await box(page, "[data-frame]")) === JSON.stringify(before4));
  await page.locator("[data-markup-tool='auto']").click();
  await dragTo(page, [fb.x + 40, fb.y + 60], [fb.x + fb.w + 300, fb.y + 80], 16);
  posts.length = 0;
  await page.locator("[data-markup-send]").click();
  await page.waitForFunction(() => /Sent|Not saved/.test(document.querySelector("[data-markup-said]")?.textContent ?? ""), null, { timeout: 60_000 }).catch(() => {});
  const fs = posts.find((p) => p.kind === "markup");
  const [pw, ph] = fs?.picture ? await picSize(page, fs.picture) : [0, 0];
  const [ew, eh] = fs?.edits?.[0]?.picture ? await picSize(page, fs.edits[0].picture) : [0, 0];
  /* The edit's own picture: its padded box (28 px round, at least 220 × 140), cut to the focus box. */
  const pts = fs?.edits?.[0]?.points ?? [[0, 0]], xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const lw = Math.max(...xs) - Math.min(...xs), lh = Math.max(...ys) - Math.min(...ys), PW = Math.max(lw + 56, 220), PH = Math.max(lh + 56, 140);
  const px0 = Math.min(...xs) + lw / 2 - PW / 2, py0 = Math.min(...ys) + lh / 2 - PH / 2;
  const cw = Math.min(px0 + PW, fb.x + fb.w) - Math.max(px0, fb.x), chh = Math.min(py0 + PH, fb.y + fb.h) - Math.max(py0, fb.y);
  check(`${label} 4: inside Focus, Send's pictures are of the focus box only (the whole one is the box, an edit's is cut to it)`, !!fs && pw > 0 && Math.abs(pw / ph - fb.w / fb.h) < 0.06 && ew > 0 && Math.abs(ew / eh - cw / chh) < 0.12, `whole ${pw}×${ph} edit ${ew}×${eh}, want ${Math.round(cw)}×${Math.round(chh)}`);
  check(`${label} 6: the old Send in the Mark up bar still works: one press to the coordinator, the edits cleared`, !!fs && fs.target === "coordinator" && /Sent 1 edit/.test(await page.locator("[data-markup-said]").textContent()) && (await kept(page))?.edits?.length === 0);
  if (SHOTS && label === "solface") await page.screenshot({ path: join(SHOTS, "focus.png") });
  await page.locator("[data-markup-focus-clear]").click();
  await page.locator("[data-markup-close]").click();
  const end = await settled(page);
  check(`${label} 4/5: Focus, Zoom and Send moved nothing on the board`, end === before4b, diffOf(before4b, end));
  await ctx.close();
}

async function inManager(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
  await standIn(ctx, new URL(BASE).origin);
  const page = await ctx.newPage();
  page.setDefaultTimeout(90_000);
  page.on("pageerror", (e) => errors.push(`manager: ${e.message}`));
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-button]").click();
  await page.locator("[data-agents-manager-open]").waitFor({ timeout: 15000 }).catch(() => {});
  await page.locator("[data-agents-manager-open]").click().catch(() => {});
  await page.locator("[data-agents-manager]").waitFor({ timeout: 15000 }).catch(() => {});
  await page.locator("[data-manager-markup]").click().catch(() => {});
  const up = await page.locator("[data-markup-layer]").waitFor({ timeout: 10000 }).then(() => true).catch(() => false);
  const b = await box(page, "[data-manager-private]"), t = await box(page, "[data-manager-markup]");
  if (up && b && t) {
    await page.locator("[data-markup-tool='move']").click();
    await dragTo(page, [b.x + b.w / 2, b.y + b.h / 2], [t.x + t.w * 0.9, t.y + t.h / 2]);
    const e = (await edits(page))?.[0];
    const c = await box(page, "[data-markup-tag='1']");
    check("manager 1: a move of the manager's own control makes one chip no bigger than 28 px", !!e && !!c && c.w <= 28 && c.h <= 28, `${e?.kind} ${JSON.stringify(c)}`);
    await picsReady(page, 1);
    check("manager 1: off the board, its chip shows the part's letter, not a picture of the Builder inside itself", (await kept(page))?.pics?.[e?.id]?.chip === null);
  } else check("manager: Mark up opens over the Agents manager", false);
  await ctx.close();
}

let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined, args: (process.env.CHROMIUM_ARGS ?? "").split(" ").filter(Boolean) });
  if (!process.env.ONLY_SITE) {
    await onBoard(browser, "solface", (page) => openBoard(page, BASE, "solface"), true);
    await inManager(browser);
  }
  if (SINK) {
    for (const site of ["share-xyz", "trumpmorty-fun", "gotchi-gg", "stonkfun-xyz", "parasiteonsol-fun", "trendtrader-pro"]) {
      if (process.env.ONLY_SITE && process.env.ONLY_SITE !== site) continue;
      const file = join(SINK, "sites", site, "site", "document.json");
      if (!existsSync(file)) { check(`${site}: its capture is here`, false, file); continue; }
      const doc = JSON.parse(readFileSync(file, "utf8"));
      try { await onBoard(browser, site, async (page) => { await openBoard(page, BASE, "solface"); await page.evaluate((d) => window.__studioLoadDoc(d), { ...doc, activePageId: doc.pages[0].id }); }, false); }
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

#!/usr/bin/env node
/**
 * 🎯 CROSSCHIP (J, 11 Dec 2026, his Builder sends 19:15-23:28): crosshair picks in the prompt as real pictures.
 *
 * node --experimental-strip-types tests/crosschip.mjs http://localhost:3742 [shots]
 *   A  (no browser) the moves in words; the parts after a move; only the newest chips are kept
 *   1  Shift+click puts a part in the line with its own sharp picture and picking goes on; a plain click puts the last one in
 *   2  the right press's list while picking: Remove it
 *   3  hover: the picture over the chip, the part lit up where it stands; the size is kept
 *   4  left click: the picture opens over the workspace; a part in it is dragged; Done keeps it in the chip, the move in words
 *   5  Send carries each chip's picture and its words
 *   6  right click takes a chip out
 *   7  Ctrl+V with the caret in the line, and in another box, opens the editor; Done gives the picture back
 *   8  Mark up leaves the key grid alone; an area's parts open to be moved
 *   9  a dropped document: hover shows it whole, a press keeps it open to edit
 *
 * Covers: src/features/studio/interface/pick/*, src/features/studio/pastepic/*, src/features/pasteup/PasteLayer.tsx,
 * src/features/markup/LineMark.tsx, src/features/markup/MarkupLayer.tsx, src/features/agents/coordpanel/files/DocOver.tsx
 */
import { registerHooks } from "node:module";
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const { check, done } = checker();

/* ---- A */
registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { if (spec.startsWith(".") && !/\.[a-z]+$/i.test(spec)) return next(spec + ".ts", ctx); throw e; } } });
const { moveWords, partsAfter, partsUnder, worthKeeping } = await import("../src/features/drawpad/sketch.ts");
const mv = (from, to, name = "Send", where = "a.tsx:3") => ({ kind: "move", from, to, name, where });
const A0 = { x: 0, y: 0, w: 40, h: 20 };
check("A. a move is said in screen pixels", moveWords([mv(A0, { x: 20, y: -10, w: 40, h: 20 })], 2) === `J's changes on its picture: move "Send" (a.tsx:3) 10 px right and 5 px up`, moveWords([mv(A0, { x: 20, y: -10, w: 40, h: 20 })], 2));
check("A. a part taken out and one resized", moveWords([mv(A0, null), mv(A0, { x: 0, y: 0, w: 80, h: 20 }, "Bar", "")]) === `J's changes on its picture: remove "Send" (a.tsx:3); resize "Bar" from 40×20 to 80×20`);
const parts = [{ name: "row", where: "", x: 0, y: 0, w: 40, h: 20 }, { name: "icon", where: "", x: 4, y: 4, w: 10, h: 10 }, { name: "far", where: "", x: 90, y: 0, w: 10, h: 10 }];
const after = partsAfter(parts, [mv(A0, { x: 100, y: 50, w: 80, h: 40 })]);
check("A. what is inside a moved part goes with it, at its new size", JSON.stringify(after[1]) === JSON.stringify({ ...parts[1], x: 108, y: 58, w: 20, h: 20 }) && after[2].x === 90, JSON.stringify(after));
check("A. the smallest part under a point comes first", partsUnder(parts, [6, 6]).map((p) => p.name).join() === "icon,row");
check("A. a press that moved nothing is no mark", !worthKeeping(mv(A0, A0)) && worthKeeping(mv(A0, null)));

const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) { console.log("  --  no address given: the browser part is left out"); done(); }

const { browser, page, errors, shoot, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
if (process.env.SAY) page.on("console", (m) => { if (m.type() === "error") console.log("  console:", m.text().slice(0, 400)); });
const LINE = "[data-agents-left] textarea[data-terminal-line]";
const line = () => page.locator(LINE).inputValue();
const boxOf = (sel) => page.evaluate((sel) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return r && r.width > 0 ? { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 } : null; }, sel);
const wait = (f, arg, timeout = 15_000) => page.waitForFunction(f, arg, { timeout }).then(() => true, () => false);
const tokens = async () => (await line()).match(/\[ui\s[^\]]+\]/g) ?? [];
const thumbs = () => page.evaluate(() => [...document.querySelectorAll("[data-agents-left] [data-void-inline='ui']")].map((e) => { const i = e.querySelector("[data-uichip-thumb]"); return { raw: e.firstChild.textContent, w: i?.naturalWidth ?? 0, shown: i ? Math.round(i.getBoundingClientRect().width) : 0 }; }));
const chipBox = (raw) => page.evaluate((raw) => { const e = [...document.querySelectorAll("[data-agents-left] [data-void-inline]")].find((x) => x.firstChild.textContent === raw); const r = e?.getClientRects()[0]; return r ? { cx: r.x + r.width / 2, cy: r.y + r.height / 2 } : null; }, raw);
const crosshair = () => page.locator("[data-line-crosshair]").first().click();
const pasteInto = (sel) => page.evaluate(async (sel) => {
  const c = document.createElement("canvas"); c.width = 300; c.height = 200; const g = c.getContext("2d"); g.fillStyle = "#2a6a3a"; g.fillRect(0, 0, 300, 200);
  const b = await new Promise((ok) => c.toBlob(ok, "image/png"));
  const dt = new DataTransfer(); dt.items.add(new File([b], "snip.png", { type: "image/png" }));
  const el = document.querySelector(sel); el.focus();
  el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
}, sel);

try {
  /* ---- 1 */
  await crosshair();
  const A = await boxOf("[data-agents-key]"), B = await boxOf("[data-line-markup]"), C = await boxOf("[data-agents-left] [data-manager-column]");
  await page.mouse.move(A.cx, A.cy);
  await wait(() => !!document.querySelector("[data-dissect-outline]"), null, 30_000);
  await page.keyboard.down("Shift");
  await page.mouse.click(A.cx, A.cy);
  await page.keyboard.up("Shift");
  await wait((s) => /\[ui\s\d+/.test(document.querySelector(s).value), LINE);
  check("1. Shift+click puts the part in the line, and picking goes on", (await tokens()).length === 1 && await page.locator("[data-dissect-outline]").count() === 1, await line());
  await page.mouse.move(B.cx, B.cy);
  await page.waitForTimeout(150);
  await page.mouse.click(B.cx, B.cy);
  await wait((s) => (document.querySelector(s).value.match(/\[ui\s/g) ?? []).length === 2, LINE);
  check("1. then a plain click puts the last one in, and picking stops", (await tokens()).length === 2 && await page.locator("[data-dissect-outline]").count() === 0 && await page.locator("[data-markup-layer]").count() === 0, await line());
  await wait(() => document.querySelectorAll("[data-agents-left] [data-uichip-thumb]").length === 2, null, 30_000);
  const t1 = await thumbs();
  check("1. each chip shows its own picture, kept at twice the part's size", t1.length === 2 && Math.abs(t1[0].w - Math.round(A.w) * 2) <= 4 && Math.abs(t1[1].w - Math.round(B.w) * 2) <= 4 && t1.every((x) => x.shown > 4), JSON.stringify({ t1, a: A.w, b: B.w }));
  await shoot?.("crosschip-1-line");

  /* ---- 2 */
  await crosshair();
  await page.mouse.move(A.cx, A.cy);
  await wait(() => !!document.querySelector("[data-dissect-outline]"));
  await page.mouse.click(A.cx, A.cy, { button: "right" });
  const acts = await page.locator("[data-part-act]").evaluateAll((l) => l.map((e) => e.dataset.partAct));
  await page.locator("[data-part-act='remove']").click();
  await wait((s) => /remove this/.test(document.querySelector(s).value), LINE);
  check("2. a right press while picking lists what to do; Remove it goes in the prompt", acts.join() === "note,remove,edit,chip,bigger,board,other,stop" && /\[ui\s\d+[^\]]*\] remove this/.test(await line()), `${acts} ${await line()}`);
  await page.keyboard.press("Escape");
  await wait(() => !document.querySelector("[data-dissect-outline]"));

  /* ---- 3, on the first chip */
  await page.locator(LINE).fill((await tokens())[0] + " ");
  const one = (await tokens())[0];
  let at = await chipBox(one);
  await page.mouse.move(at.cx, at.cy);
  await wait(() => !!document.querySelector("[data-uichip-card] [data-uichip-picture]"));
  const card = await boxOf("[data-uichip-card]"), there = await boxOf("[data-uichip-there]");
  check("3. hover shows the picture over the chip", !!card && card.y + card.h <= at.cy, JSON.stringify({ card, at }));
  check("3. and lights up the part where it stands", !!there && Math.abs(there.cx - A.cx) < 3 && Math.abs(there.cy - A.cy) < 3, JSON.stringify({ there, A }));
  await shoot?.("crosschip-3-hover");
  await page.mouse.move(900, 500);
  await wait(() => !document.querySelector("[data-uichip-card]"));
  check("3. both go when the pointer leaves", await page.locator("[data-uichip-card], [data-uichip-there]").count() === 0);

  /* ---- 4, on a bigger part with parts inside it */
  await page.locator(LINE).fill("");
  await crosshair();
  await page.mouse.move(C.cx, C.y + 30);
  await wait(() => !!document.querySelector("[data-dissect-outline]"));
  for (let i = 0; i < 8 && (await boxOf("[data-dissect-outline]")).h < 80; i++) { await page.keyboard.press("ArrowUp"); await page.waitForTimeout(60); }
  const big = await boxOf("[data-dissect-outline]");
  await page.keyboard.press("Shift+Enter");
  await wait((s) => /\[ui\s/.test(document.querySelector(s).value), LINE);
  await page.keyboard.press("Escape");
  await wait(() => !!document.querySelector("[data-agents-left] [data-uichip-thumb]"), null, 30_000);
  const two = (await tokens())[0];
  at = await chipBox(two);
  await page.mouse.click(at.cx, at.cy);
  await page.locator("[data-pastepic]").waitFor({ timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(500);
  const ed = await page.evaluate(() => { const e = document.querySelector("[data-pastepic]"); return e ? { chip: e.dataset.pastepicChip, tool: document.querySelector("[data-pastepic-tool][aria-pressed='true']")?.dataset.pastepicTool } : null; });
  check("4. left click opens the part's picture over the workspace, Move in hand", ed?.chip === two && ed.tool === "move", JSON.stringify({ ed, two, big }));
  const before = await page.evaluate((t) => JSON.parse(localStorage.getItem("polio.uichip.v1"))[t], two);
  const p = before.parts.filter((x) => x.w < before.w * 0.6 && x.h < before.h * 0.8 && x.w > 14 && x.h > 14).sort((a, b) => a.w * a.h - b.w * b.h)[0];
  const pic = await boxOf("[data-pastepic-picture]");
  const s = pic.w / before.w;
  const from = [pic.x + (p.x + p.w / 2) * s, pic.y + (p.y + p.h / 2) * s];
  await page.mouse.move(from[0], from[1]); await page.mouse.down(); await page.mouse.move(from[0] + 60 * s, from[1] + 2, { steps: 8 }); await page.mouse.up();
  await wait(() => document.querySelector("[data-pastepic]")?.dataset.pastepicMarks === "1");
  const picked = await page.evaluate(() => document.querySelector("[data-pastepic-part][data-on='1']")?.dataset.pastepicPart);
  await shoot?.("crosschip-4-moved");
  const was = await page.evaluate(() => document.querySelector("[data-agents-left] [data-uichip-thumb]").src);
  await page.locator("[data-pastepic-done]").click();
  await wait(() => !document.querySelector("[data-pastepic]"));
  const now = await page.evaluate((t) => JSON.parse(localStorage.getItem("polio.uichip.v1"))[t], two);
  const px = Number(/ (\d+) px right/.exec(now.moved)?.[1]);
  check("4. a part in it is dragged, and the move is kept in words", !!picked && now.moved.includes(`move "${picked}"`) && Math.abs(px - 60) <= 2, JSON.stringify({ picked, moved: now.moved }));
  check("4. Done keeps it in the chip: same chip, new picture", (await line()).includes(two) && await page.evaluate(() => document.querySelector("[data-agents-left] [data-uichip-thumb]").src) !== was);

  /* ---- 5 */
  await page.locator(LINE).press("End");
  await page.keyboard.type(" like this");
  await page.waitForTimeout(400);
  const n0 = posts.length;
  await page.keyboard.press("Enter");
  for (let i = 0; i < 40 && posts.length === n0; i++) await page.waitForTimeout(200);
  const sent = posts.slice(n0).find((x) => x.path === "/lanes/press");
  const shot = sent?.edits?.find((e) => e.picture?.data);
  check("5. Send carries the chip's picture and its words, the move too", !!shot && shot.picture.data.length > 500 && /the Builder's part/.test(sent.note ?? "") && /J's changes on its picture: move/.test(sent.note ?? "") && /like this/.test(sent.note ?? ""), JSON.stringify({ note: sent?.note, kind: sent?.kind, pics: sent?.edits?.length }));

  /* ---- 6 */
  await page.waitForTimeout(500);
  await page.locator(LINE).fill(`look ${one} here`);
  await page.waitForTimeout(300);
  at = await chipBox(one);
  await page.mouse.click(at.cx, at.cy, { button: "right" });
  await wait((s) => !/\[ui\s/.test(document.querySelector(s).value), LINE);
  check("6. right click takes the chip out, the words stay, no menu", (await line()) === "look here" && await page.locator("[data-rightmenu]").count() === 0, await line());

  /* ---- 7 */
  await page.locator(LINE).fill("");
  await pasteInto(LINE);
  await page.locator("[data-pastepic]").waitFor({ timeout: 8000 }).catch(() => {});
  check("7. Ctrl+V with the caret in the line opens the editor", await page.locator("[data-pastepic]").count() === 1 && !/\[pic/.test(await line()));
  await page.locator("[data-pastepic-done]").click();
  await wait((s) => /\[pic \d+\]/.test(document.querySelector(s).value), LINE);
  check("7. Done puts the picture in the line at the caret", /^\[pic \d+\]$/.test((await line()).trim()) && await page.locator("[data-pastepic]").count() === 0, await line());
  await page.keyboard.type(" and on");
  check("7. and typing goes on in the line after it", /^\[pic \d+\] and on$/.test((await line()).trim()), await line());
  at = await chipBox(/\[pic \d+\]/.exec(await line())[0]);
  await page.mouse.click(at.cx, at.cy);
  await page.locator("[data-pastepic]").waitFor({ timeout: 8000 }).catch(() => {});
  check("7. left click on that picture opens it again", await page.locator("[data-pastepic]").count() === 1 && !/\[pic/.test(await line()), await line());
  await page.locator("[data-pastepic-remove]").click();
  await page.evaluate(() => { const t = document.createElement("textarea"); t.id = "other-box"; t.style.cssText = "position:fixed;right:10px;bottom:10px;z-index:10"; t.addEventListener("paste", (e) => { if (e.clipboardData.files.length) { e.preventDefault(); t.value = `got ${e.clipboardData.files[0].name}`; } }); document.body.append(t); });
  await pasteInto("#other-box");
  await page.locator("[data-pastepic]").waitFor({ timeout: 8000 }).catch(() => {});
  const early = await page.locator("#other-box").inputValue();
  await page.locator("[data-pastepic-done]").click();
  await wait(() => document.querySelector("#other-box").value !== "");
  check("7. pasted in another box: the editor first, then Done gives it to that box", early === "" && await page.locator("#other-box").inputValue() === "got pasted-picture.png" && !/\[pic/.test(await line()));
  await page.evaluate(() => document.querySelector("#other-box").remove());

  /* ---- 8 */
  const keys = () => page.evaluate(() => [...document.querySelectorAll("[data-agents-left] [data-void-type] button")].filter((b) => b.getBoundingClientRect().width > 0).map((b) => { const r = b.getBoundingClientRect(); return `${b.getAttribute("aria-label")?.replace(/^(Leave Mark up|Mark up the Builder)$/, "Mark up")}@${Math.round(r.x)},${Math.round(r.y)}`; }).join("|"));
  const k0 = await keys();
  await page.locator("[data-line-markup]").first().click();
  await page.locator("[data-markup-layer]").waitFor();
  await page.waitForTimeout(700);
  const k1 = await keys();
  check("8. Mark up leaves the key grid as it is", k0.split("|").length >= 6 && k0 === k1, `${k0}\n      ${k1}`);
  check("8. its tools are on screen all the same", await page.locator("[data-markup-bar] [data-markup-tool='area']").count() + await page.locator("[data-markup-more]").count() > 0);
  await shoot?.("crosschip-8-markup");
  /* ---- 10: the three J asked for again */
  const marks = () => page.evaluate(() => window.__markup.edits().map((e) => ({ kind: e.kind, shape: e.shape, note: e.note, name: e.target?.name || e.target?.text || "", box: e.box })));
  const prompt = page.locator("[data-markup-prompt]");
  check("10. marking with the C-Panel open, there is a box to type in", await prompt.isVisible() && (await boxOf("[data-markup-prompt]")).w >= 120, JSON.stringify(await boxOf("[data-markup-prompt]")));
  await page.mouse.move(700, 560); await page.mouse.down(); await page.mouse.move(900, 600, { steps: 10 }); await page.mouse.up();
  await page.waitForTimeout(300);
  await page.keyboard.type("make this blue");
  let m = await marks();
  check("10. draw, then type: the words are that mark's", m.length === 1 && m[0].kind === "stroke" && m[0].note === "make this blue" && await prompt.inputValue() === "make this blue", JSON.stringify(m));
  await page.keyboard.press("Enter");
  await shoot?.("crosschip-10-box");
  const M = await boxOf("[data-line-crosshair]");
  const right = async (x, y) => { await page.mouse.move(x, y); await page.mouse.click(x, y, { button: "right" }); await page.locator("[data-part-menu]").waitFor({ timeout: 4000 }).catch(() => {}); };
  await right(M.cx, M.cy);
  const same = (await page.locator("[data-part-act]").evaluateAll((l) => l.map((e) => e.dataset.partAct))).join();
  check("10. a right press in Mark up opens the crosshair's own list, on the C-Panel's keys too", same === acts.join() && await page.locator("[data-part-menu='markup']").count() === 1, same);
  await page.locator("[data-part-act='remove']").click();
  m = await marks();
  check("10. Remove it marks that part, with the pen still in hand", m.length === 2 && m[1].kind === "remove" && Math.abs(m[1].box.x - M.x) <= 1 && Math.abs(m[1].box.y - M.y) <= 1, JSON.stringify(m[1]));
  await right(700, 620);
  const n1 = await page.locator("[data-part-menu]").getAttribute("data-part-menu-name");
  await page.locator("[data-part-act='bigger']").click();
  const n2 = await page.locator("[data-part-menu]").getAttribute("data-part-menu-name");
  await page.locator("[data-part-act='note']").click();
  await page.waitForTimeout(200);
  await page.keyboard.type("smaller please");
  m = await marks();
  check("10. the part around it, then say what to change there", n1 !== n2 && m.length === 3 && m[2].shape === "note" && m[2].note === "smaller please" && m[0].note === "make this blue", JSON.stringify({ n1, n2, m: m.map((x) => [x.kind, x.note]) }));
  await page.keyboard.press("Enter");
  /* The tag: every visible chat and head part, pressed, then the pointer taken across other parts to ✕ Remove. */
  if (!(await page.locator("[data-markup-tool='move']").count())) await page.locator("[data-markup-more]").click();
  await page.locator("[data-markup-tool='move']").first().click();
  const spots = [[200, 320], [200, 420], [480, 168], [600, 230], [700, 560], [960, 640], [80, 206], [42, 115]];
  const missed = [];
  for (const [x, y] of spots) {
    const before = (await marks()).length;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.up();
    await page.waitForTimeout(900);
    const name = await page.locator("[data-markup-part-tag]").getAttribute("data-markup-part-tag", { timeout: 2000 }).catch(() => null);
    const btn = await boxOf("[data-markup-remove]"), held = await boxOf("[data-markup-hover]");
    if (!btn) { missed.push([x, y, "no tag"]); continue; }
    await page.mouse.move(btn.cx, btn.cy, { steps: 25 });
    await page.waitForTimeout(80);
    const still = await page.locator("[data-markup-part-tag]").getAttribute("data-markup-part-tag", { timeout: 1000 }).catch(() => null);
    await page.mouse.down(); await page.mouse.up();
    const now = await marks(), got = now.at(-1);
    if (now.length !== before + 1 || got.kind !== "remove" || still !== name || Math.abs(got.box.x - held.x) > 1 || Math.abs(got.box.y - held.y) > 1) missed.push([x, y, name, still, now.length - before, got.kind, got.box, held]);
  }
  check(`10. Remove takes out the very part pressed, ${spots.length} of ${spots.length} times`, missed.length === 0, JSON.stringify(missed));
  let c0 = (await marks()).length;
  await page.mouse.move(850, 320); await page.waitForTimeout(150); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(100);
  await page.keyboard.press("Delete");
  check("10. so does the Delete key", (await marks()).length === c0 + 1 && (await marks()).at(-1).kind === "remove");
  for (let i = 0; i < 20 && (await marks()).length; i++) await page.locator("[data-markup-undo]").click();

  if (!(await page.locator("[data-markup-tool='area']").count())) await page.locator("[data-markup-more]").click();
  await page.locator("[data-markup-tool='area']").first().click();
  const bar = await boxOf("[data-app-topbar]");
  await page.mouse.move(600, bar.y + bar.h + 60); await page.mouse.down(); await page.mouse.move(1000, bar.y + bar.h + 260, { steps: 8 }); await page.mouse.up();
  await page.locator("[data-markup-rearrange]").click();
  await page.locator("[data-pastepic]").waitFor({ timeout: 30_000 }).catch(() => {});
  const area = await page.evaluate(() => { const e = document.querySelector("[data-pastepic]"); const i = document.querySelector("[data-pastepic-img]"); return { chip: e?.dataset.pastepicChip, w: i?.naturalWidth, h: i?.naturalHeight, mark: !!document.querySelector("[data-markup-layer]"), colours: (() => { const c = document.createElement("canvas"); c.width = 200; c.height = 100; const g = c.getContext("2d"); g.drawImage(i, 0, 0, 200, 100); const d = g.getImageData(0, 0, 200, 100).data, n = new Set(); for (let k = 0; k < d.length; k += 4) n.add((d[k] >> 4) * 256 + (d[k + 1] >> 4) * 16 + (d[k + 2] >> 4)); return n.size; })(), parts: JSON.parse(localStorage.getItem("polio.uichip.v1"))[e?.dataset.pastepicChip]?.parts.map((p) => p.name).slice(0, 6) }; });
  check("8. the area's picture shows what is in it, its parts there to pick up", area.colours > 20 && area.parts?.length > 0, JSON.stringify({ colours: area.colours, parts: area.parts }));
  check("8. an area opens in the editor, only that area, and is a chip in the prompt", /\[ui\s\d+\sArea\sof/.test(area.chip ?? "") && Math.abs(area.w - 800) <= 4 && Math.abs(area.h - 400) <= 4 && !area.mark && (await line()).includes(area.chip), JSON.stringify(area));
  const ap = await boxOf("[data-pastepic-picture]");
  await page.keyboard.down("Shift");
  await page.mouse.move(ap.x + 20, ap.y + 20); await page.mouse.down(); await page.mouse.move(ap.x + 120, ap.y + 80, { steps: 6 }); await page.mouse.up();
  await page.keyboard.up("Shift");
  await page.mouse.move(ap.x + 60, ap.y + 50); await page.mouse.down(); await page.mouse.move(ap.x + 160, ap.y + 90, { steps: 6 }); await page.mouse.up();
  await wait(() => document.querySelector("[data-pastepic]")?.dataset.pastepicMarks === "1");
  check("8. any boxed piece of it drags too", await page.evaluate(() => document.querySelector("[data-pastepic]")?.dataset.pastepicMarks) === "1");
  await shoot?.("crosschip-8-area");
  await page.locator("[data-pastepic-remove]").click();
  await page.waitForTimeout(300);
  check("8. Remove takes it out of the prompt too", !/\[ui/.test(await line()), await line());

  /* ---- 9 */
  await page.evaluate((s) => {
    const dt = new DataTransfer(); dt.items.add(new File(["first line\nsecond line"], "plan.md", { type: "text/markdown" }));
    document.querySelector(s).dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, LINE);
  await wait((s) => /\[files \d+\]/.test(document.querySelector(s).value), LINE);
  const file = /\[files \d+\]/.exec(await line())[0];
  at = await chipBox(file);
  await page.mouse.move(at.cx, at.cy);
  await page.locator("[data-doc-over]").waitFor({ timeout: 5000 }).catch(() => {});
  check("9. hover shows the whole document over the workspace", /second line/.test(await page.locator("[data-doc-text]").inputValue().catch(() => "")) && await page.locator("[data-doc-over]").getAttribute("data-doc-pinned") === "0");
  await page.mouse.click(at.cx, at.cy);
  await page.mouse.move(900, 500);
  await page.waitForTimeout(400);
  await page.locator("[data-doc-text]").press("Control+End");
  await page.keyboard.type("\nmy own line");
  await shoot?.("crosschip-9-doc");
  await page.locator("[data-doc-done]").click();
  check("9. a press keeps it open to edit, and Send carries what was typed", await page.evaluate((t) => /second line\nmy own line$/.test(JSON.parse(localStorage.getItem("polio.noteat.refs"))[t]), file) && await page.locator("[data-doc-over]").count() === 0);

  check("no errors on the page", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("ran to the end", false, e.message.split("\n").slice(0, 4).join(" "));
  await shoot?.("crosschip-stopped");
} finally { await browser.close(); }
done();

/**
 * 📄 DOCOPEN (J, 12 Dec 2026): a chat's document previews high, wide and whole; pressed, it opens in the document editor with
 * the chat pane still open; its font and colours are his; Documents and Picture editor are on Home; the prompt box undoes.
 *
 *   node --experimental-strip-types tests/docopen.mjs                          part A, no browser
 *   node --experimental-strip-types tests/docopen.mjs http://localhost:3776 [shots folder]
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { docFileRead } from "../helper/server/docFile.ts";
import { cardSpot, cardTop, keptDocs, READ_KEPT } from "../src/features/docs/rules.ts";
import { caretAfter, LineHistory } from "../src/features/agents/panel/lineUndo.ts";
import { BEATING, FEED, checker, openPanel } from "./lib/bezel-panel.mjs";

const { check, done } = checker();
{
  const dir = mkdtempSync(join(tmpdir(), "docopen-")), lanes = join(dir, "handovers", "lanes.json");
  for (const d of ["handovers/open", "handovers/.git", "work-x/docs", "work-x/node_modules/a", "private"]) mkdirSync(join(dir, d), { recursive: true });
  const put = (f, t) => writeFileSync(join(dir, f), t);
  put("handovers/open/a.md", `# A\n${"line\n".repeat(400)}ghp_${"a".repeat(30)} end`); put("work-x/docs/b.txt", "bee"); put("work-x/.env.txt", "no"); put("work-x/node_modules/a/r.md", "no"); put("private/c.md", "no"); put("handovers/d.json", "{}"); put("handovers/.git/e.md", "no"); put("f.md", "no");
  const a = docFileRead(lanes, "", "handovers/open/a.md");
  check("A1. a handover is read whole, keys blanked", a.ok && a.text.length > 2000 && a.text.endsWith("••• end"), JSON.stringify(a).slice(-60));
  check("A1. a lane's own document too", docFileRead(lanes, "work-x", "docs/b.txt").text === "bee");
  const no = [["", "private/c.md"], ["", "f.md"], ["", "handovers/../private/c.md"], ["", "handovers/d.json"], ["", "handovers/.git/e.md"], ["work-x", ".env.txt"], ["work-x", "node_modules/a/r.md"], ["work-x", "../private/c.md"], ["private", "c.md"], ["..", "c.md"], ["", "C:/x.md"], ["", "handovers\\open\\a.md"]];
  check("A1. nothing else", no.every(([d, f]) => !docFileRead(lanes, d, f).ok), no.filter(([d, f]) => docFileRead(lanes, d, f).ok).join(" "));
}
{
  const room = { left: 400, top: 50, width: 1100, height: 900 };
  const s = cardSpot({ left: 300, right: 340, bottom: 800 }, room);
  check("A2. wide, from the panel's edge; a long one starts at the top, a short one ends by its key", s.left === 410 && s.width === 920 && cardTop(s, 882, 950) === 60 && cardTop(s, 200, 950) === 640, JSON.stringify(s));
  const r = cardSpot({ left: 1200, right: 1240, bottom: 800 }, { left: 0, top: 50, width: 1100, height: 900 });
  check("A2. with the panel at the right it stays in the workspace", r.left >= 10 && r.left + r.width <= 1100, JSON.stringify(r));
  const docs = Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`k${i}`, { file: "a", folder: "", text: "", edited: i < 5, at: i }]));
  const kept = keptDocs(docs);
  check("A3. every document he changed is kept, and the newest he read", Object.keys(kept).length === READ_KEPT + 5 && kept.k0 && kept.k49 && !kept.k10);
}
{
  const h = new LineHistory({ text: "", pics: [] });
  for (const x of ["h", "hi", "hi!"]) h.saw({ text: x, pics: [] });
  h.saw({ text: "hi![pic 1]", pics: [{ tag: 1 }] });
  h.saw({ text: "", pics: [] });
  const back = [h.undo(), h.undo(), h.undo(), h.undo()];
  check("A4. a send, a picture, then a run of typing come back one by one", back.map((b) => b?.text).join("|") === "hi![pic 1]|hi!||" && back[0].pics.length === 1 && back[3] === null, JSON.stringify(back));
  check("A4. and forward again; a new word ends that", h.redo().text === "hi!" && (h.saw({ text: "hi!?", pics: [] }), h.redo() === null) && h.undo().text === "hi!");
  const w = new LineHistory({ text: "", pics: [] }), all = "one two three";
  for (let i = 1; i <= all.length; i++) w.saw({ text: all.slice(0, i), pics: [] });
  for (const x of ["one two thre", "one two thr"]) w.saw({ text: x, pics: [] });
  check("A4. typing comes back a word at a time, however slowly it was typed; letters deleted together", [w.undo(), w.undo(), w.undo(), w.undo(), w.undo()].map((b) => b?.text ?? "-").join("|") === "one two three|one two |one ||-");
  check("A4. the caret lands where the change was", caretAfter("a [x] b", "a  b") === 2 && caretAfter("ab", "abcd") === 4);
}

const BASE = process.argv[2]?.replace(/\/$/, "");
if (!BASE) done();

const now = Date.now(), iso = (ms) => new Date(ms).toISOString(), editAt = iso(now - 20_000);
const works = FEED.coordinators[0].chats.find((c) => c.code === "POLISH2"), FILE = "handovers/open/wheel-pr-body.md";
BEATING.push(works);
works.log = [{ at: editAt, text: "Wrote wheel-pr-body.md", kind: "edit" }];
const WHOLE = Array.from({ length: 120 }, (_, i) => `whole line ${i}`).join("\n");
const answers = {
  "/lanes/tokens": { ok: true, now, notes: [], chats: [] },
  "/lanes/live": { ok: true, now, asks: [], events: [{ at: editAt, chat: works.id, kind: "write", file: FILE, folder: "", add: "whole line 0\nwhole line 1", lines: 120, gone: 0 }] },
  "/lanes/doc": { ok: true, text: WHOLE },
};
const { browser, page, errors, shoot, rectOf } = await openPanel(BASE, process.argv[3] ?? null, { kept: false, answers });
const pane = page.locator(`[data-manager-pane="${works.id}"]`).first(), key = pane.locator(`[data-step-change="${FILE}"]`).first(), card = page.locator("[data-step-card]");
const words = page.locator("[data-doc-text]"), look = () => words.evaluate((e) => { const c = getComputedStyle(e); return [c.backgroundColor, c.color, c.fontFamily, c.fontSize].join("|"); });
try {
  await key.waitFor();
  const before = await pane.getAttribute("data-open");
  await key.hover();
  await page.waitForFunction(() => /whole line 119/.test(document.querySelector("[data-step-card]")?.textContent ?? ""));
  const c = await rectOf("[data-step-card]"), p = await rectOf("[data-agents-left]"), k = await key.boundingBox();
  check("B1. the preview is whole, high and wide, off the panel", c.y < 90 && c.b > 900 && c.w > 750 && c.x >= p.r && !/more lines/.test(await card.innerText()), JSON.stringify({ c, p, k }));
  await shoot("1-preview");
  await page.mouse.move(c.x + 200, k.y); await page.waitForTimeout(900);
  check("B1. the pointer can go into it", await card.count() === 1);
  await card.click({ position: { x: 300, y: 300 } });
  await words.waitFor();
  const o = await rectOf("[data-doc-over]");
  check("B2. a press opens it in the editor, the chat pane as it was", await card.count() === 0 && await pane.isVisible() && await pane.getAttribute("data-open") === before && o.x >= p.r - 1 && (await words.inputValue()) === WHOLE, JSON.stringify(o));
  await words.focus(); await page.keyboard.press("Control+End"); await page.keyboard.type(" mine");
  await page.locator("[data-doc-preset=dark]").click();
  await page.locator("[data-doc-size]").selectOption("18");
  await page.locator("[data-doc-font]").selectOption({ label: "Lora" });
  const dark = await look();
  check("B3. typed in, white on black, his font and size", (await words.inputValue()).endsWith("119 mine") && /^rgb\(0, 0, 0\)\|rgb\(255, 255, 255\)\|"?Lora.*\|18px$/.test(dark), dark);
  await page.locator("[data-doc-paper]").fill("#123456"); await page.locator("[data-doc-ink]").fill("#ffcc00");
  check("B3. any background and word colour", /^rgb\(18, 52, 86\)\|rgb\(255, 204, 0\)/.test(await look()), await look());
  await shoot("2-editor");
  await page.locator("[data-doc-done]").click();
  await key.click(); await words.waitFor();
  check("B4. the key opens it too, with what he typed, the pane as it was", (await words.inputValue()).endsWith(" mine") && await pane.getAttribute("data-open") === before);
  await page.locator("[data-doc-back]").click();
  check("B4. Back to the file takes his changes off", (await words.inputValue()) === WHOLE);
  await words.focus(); await page.keyboard.press("Control+End"); await page.keyboard.type(" kept");
  await page.keyboard.press("Escape");
  check("B4. Escape shuts it", await words.count() === 0 && await pane.isVisible());

  const line = page.locator("[data-agents-left] [data-terminal-line]");
  await line.click(); await page.keyboard.type("one two three");
  await page.evaluate(() => { const el = document.querySelector("[data-agents-left] [data-terminal-line]"), dt = new DataTransfer(); dt.items.add(new File(["x words"], "n.txt", { type: "text/plain" })); el.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true })); });
  await page.waitForFunction(() => /\[files/.test(document.querySelector("[data-agents-left] [data-terminal-line]").value));
  const seen = [];
  await line.focus();
  for (const press of ["Control+z", "Control+z", "Control+z", "Control+Shift+z", "Control+y"]) { await page.keyboard.press(press); await page.waitForTimeout(80); seen.push(await line.inputValue()); }
  check("B5. the prompt box undoes a chip and typing, and redoes", seen.join("|") === "one two three|one two |one |one two |one two three", seen.join("|"));

  await page.waitForTimeout(500);
  await page.goto(`${BASE}/home`);
  const mine = page.locator("[data-hub-project='ui:docs']").first();
  await mine.waitFor({ timeout: 60_000 });
  check("B6. Documents and Picture editor stand under My projects", await page.locator("[data-hub-project='ui:draw']").count() > 0);
  await mine.click();
  await page.locator("[data-docs-open]").first().click(); await words.waitFor();
  check("B6. Documents opens the same editor, his words and colours kept after a reload", (await words.inputValue()).endsWith(" kept") && /^rgb\(18, 52, 86\)/.test(await look()), await look());
  await shoot("3-home-docs");
  await page.locator("[data-doc-done]").click();
  await page.locator("[data-hub-interface-back]").click();
  await page.locator("[data-hub-project='ui:draw']").first().click();
  check("B6. Picture editor opens on blank paper", await page.waitForFunction(() => !!document.querySelector("[data-pastepic], [data-pastepic-stage], [data-paste-pic]"), null, { timeout: 15_000 }).then(() => true, () => false));
  /* A dev server on a busy PC can take over webpack's two minutes to hand over a file: the PC's doing, not the page's. */
  const real = errors.filter((e) => !/^Loading chunk \S+ failed\.\s*\(timeout:/.test(e));
  check("B7. no page errors", real.length === 0, real.join(" / "));
} catch (e) { check("the browser part ran to its end", false, String(e).slice(0, 600)); await shoot("fail"); }
await browser.close();
done();

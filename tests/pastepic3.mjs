#!/usr/bin/env node
/**
 * 🖼 PASTEPIC3 (J, 11 Dec 2026: "this subinterface should be a one that opens over whatever is under it not its own page
 * … i plan to draw, copy the image into the prompt and close it usually" · "as a pasted picture the drawing settings
 * should already be up, theothers are useless just sstraight into it … i only want the paste one and to fix it up").
 *
 *   1. a paste opens the one picture editor over the page with the drawing tools up at once (pen on, colours, sizes);
 *      Crop, Place on screen and a Draw switch are gone; its parts, the C-Panel and the top bar each have their own pixels;
 *   2. a drag draws straight away; the tool letters pick tools (R a box, T text) and stop there; Undo takes a mark back;
 *   3. ✓ Done puts the picture, marks drawn in, in the message box at the caret and closes the editor;
 *   4. the top bar's Draw opens the same editor on blank paper over the page (no Draw page, the address unchanged); a paste
 *      while it is open is its next step, still one editor; Remove closes it;
 *   5. the old /draw tab opens the editor and closes itself.
 *
 *   npx next dev --webpack -p 3320
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/pastepic3.mjs http://localhost:3320 [shots-dir]
 *
 * Covers: src/features/studio/pastepic/*, src/features/drawpad/*, panel/MessageVoid.tsx (Done → the prompt)
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";
import { overlaps, describe } from "./lib/no-overlap.mjs";

const { check, done } = checker();
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) { console.log("pastepic3: give the Builder's address"); done(); }
const { browser, page, errors, shoot } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const L = "[data-agents-left] ";
const P = "[data-pastepic]";

const paste = (w, h, colour) => page.evaluate(async ({ w, h, colour }) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d");
  g.fillStyle = colour; g.fillRect(0, 0, w, h);
  const b = await new Promise((ok) => c.toBlob(ok, "image/png"));
  const dt = new DataTransfer(); dt.items.add(new File([b], "snip.png", { type: "image/png" }));
  document.body.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
}, { w, h, colour });
const state = () => page.evaluate(() => {
  const el = document.querySelector("[data-pastepic]");
  if (!el) return null;
  const on = (sel) => { const e = document.querySelector(sel); const r = e?.getBoundingClientRect(); return !!r && r.width > 0 && r.height > 0; };
  return {
    n: document.querySelectorAll("[data-pastepic]").length, steps: Number(el.getAttribute("data-pastepic-steps")), marks: Number(el.getAttribute("data-pastepic-marks")), paper: el.getAttribute("data-pastepic-paper"),
    tool: document.querySelector("[data-pastepic-tool][aria-pressed='true']")?.getAttribute("data-pastepic-tool") ?? null,
    inks: document.querySelectorAll("[data-pastepic-ink]").length, sizes: document.querySelectorAll("[data-pastepic-size]").length, toolsUp: on("[data-pastepic-tools]"),
    old: ["[data-pastepic-tool='crop']", "[data-pastepic-tool='draw']", "[data-pastepic-place]", "[data-drawpad]", "[data-drawpad-tools]"].filter((s) => document.querySelector(s)),
    inPrompt: document.querySelector("[data-pastepic-in-prompt]")?.getAttribute("data-pastepic-in-prompt"),
  };
});
const boxOf = (sel) => page.evaluate((sel) => { const r = document.querySelector(sel)?.getBoundingClientRect(); return r && r.width > 0 ? { x: r.x, y: r.y, w: r.width, h: r.height } : null; }, sel);
const drag = async (a, b) => { await page.mouse.move(a[0], a[1]); await page.mouse.down(); await page.mouse.move(b[0], b[1], { steps: 6 }); await page.mouse.up(); };
const marks = (n) => page.waitForFunction((n) => document.querySelector("[data-pastepic]")?.getAttribute("data-pastepic-marks") === String(n), n, { timeout: 8000 }).catch(() => {});
const openBox = async () => {
  await page.locator(`[data-agents-key], ${L}[data-terminal-line]`).first().waitFor({ timeout: 90_000 });
  if (!(await page.locator(`${L}[data-terminal-line]`).isVisible().catch(() => false))) await page.locator("[data-agents-key]").first().click();
  await page.locator(`${L}[data-terminal-line]`).waitFor({ timeout: 60_000 });
  if (!(await page.locator(`${L}[data-void-lines]`).isVisible().catch(() => false))) await page.locator(`${L}[data-terminal-toggle]`).click();
  await page.waitForTimeout(1200);
};
const pressDraw = async () => {
  if (!(await page.locator("[data-drawpad-button]").first().isVisible().catch(() => false))) await page.locator("[data-topbar-more-toggle]").first().click();
  await page.locator("[data-drawpad-button]").first().click();
};

try {
  await openBox();
  const url0 = page.url();

  /* ---- 1 */
  await page.mouse.move(900, 500);
  await paste(800, 400, "#2a3a6a");
  await page.locator(P).waitFor({ timeout: 8000 }).catch(() => {});
  let s = await state();
  check("1. a paste opens the editor over the page, on the same page", !!s && s.n === 1 && page.url() === url0, JSON.stringify(s));
  check("1. the drawing tools are up at once: pen on, colours and sizes showing", s?.tool === "pen" && s.toolsUp && s.inks >= 8 && s.sizes === 4, JSON.stringify(s));
  check("1. Crop, Place on screen, the Draw switch and the Draw page are gone", s?.old.length === 0, JSON.stringify(s?.old));
  const parts = [];
  for (const [name, sel] of [["tools", "[data-pastepic-head]"], ["picture", "[data-pastepic-picture]"], ["Gemini line", "[data-pastepic-gemini]"], ["C-Panel", "[data-agents-left]"], ["top bar", "[data-app-topbar]"]]) { const b = await boxOf(sel); if (b) parts.push({ name, ...b }); }
  const bad = overlaps(parts);
  check("1. tools, picture, Gemini line, C-Panel and top bar each have their own pixels", parts.length === 5 && bad.length === 0, describe(bad));
  await shoot?.("pastepic3-1-open");

  /* ---- 2 */
  let pic = await boxOf("[data-pastepic-picture]");
  await drag([pic.x + 40, pic.y + 40], [pic.x + 260, pic.y + 160]);
  await marks(1);
  s = await state();
  check("2. a drag draws straight away (no button first)", s?.marks === 1 && s.steps === 1, JSON.stringify(s));
  await page.keyboard.press("r");
  await page.waitForTimeout(150);
  await drag([pic.x + 300, pic.y + 60], [pic.x + 420, pic.y + 160]);
  await marks(2);
  s = await state();
  check("2. R picks the box and draws one", s?.tool === "rect" && s.marks === 2, JSON.stringify(s));
  await page.keyboard.press("t");
  await page.mouse.click(pic.x + 60, pic.y + 220);
  await page.locator("[data-pastepic-text]").waitFor({ timeout: 4000 }).catch(() => {});
  await page.keyboard.type("hi J");
  await page.keyboard.press("Enter");
  await marks(3);
  s = await state();
  check("2. T places typed words", s?.tool === "text" && s.marks === 3, JSON.stringify(s));
  await page.locator("[data-pastepic-undo]").click();
  await marks(2);
  check("2. Undo takes the last mark back", (await state())?.marks === 2);
  await page.waitForFunction(() => document.querySelector("[data-pastepic-in-prompt]")?.getAttribute("data-pastepic-in-prompt") === "1", null, { timeout: 8000 }).catch(() => {});
  await shoot?.("pastepic3-2-drawn");

  /* ---- 3 */
  await page.locator("[data-pastepic-done]").click();
  await page.waitForFunction(() => !document.querySelector("[data-pastepic]"), null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(800);
  const words = await page.locator(`${L}[data-void-text-input]`).inputValue().catch(() => "");
  /* A picture put at the caret is drawn in the words as `[pic N]` with the picture behind it. */
  const inline = await page.evaluate((L) => [...document.querySelectorAll(`${L}[data-void-inline="pic"]`)].map((e) => getComputedStyle(e.lastElementChild).backgroundImage).filter((b) => b.includes("url(")).length, L);
  check("3. Done closes the editor", (await page.locator(P).count()) === 0);
  check("3. Done puts the picture in the message box at the caret", /\[pic \d+\]/.test(words) && inline >= 1, JSON.stringify({ words, inline }));
  await shoot?.("pastepic3-3-done");

  /* ---- 4 */
  const url1 = page.url();
  await pressDraw();
  await page.locator(P).waitFor({ timeout: 8000 }).catch(() => {});
  s = await state();
  check("4. Draw opens the same editor on blank paper over the page", s?.paper === "1" && s.n === 1 && s.tool === "pen" && page.url() === url1, JSON.stringify({ s, url: page.url() }));
  check("4. no Draw page, no tab", (await page.locator("[data-drawpad]").count()) === 0 && !(await page.evaluate(() => (localStorage.getItem("polio.workspace.pages") ?? "").includes("/draw"))));
  pic = await boxOf("[data-pastepic-picture]");
  await drag([pic.x + 30, pic.y + 30], [pic.x + 200, pic.y + 90]);
  await marks(1);
  check("4. a drag draws on the paper at once", (await state())?.marks === 1);
  await shoot?.("pastepic3-4-paper");
  await page.mouse.move(900, 500);
  await paste(300, 200, "#e0204a");
  await page.waitForFunction(() => document.querySelector("[data-pastepic]")?.getAttribute("data-pastepic-steps") === "2", null, { timeout: 8000 }).catch(() => {});
  s = await state();
  check("4. a paste over the drawing is its next step, still one editor", s?.n === 1 && s.steps === 2 && s.old.length === 0, JSON.stringify(s));
  await page.locator("[data-pastepic-remove]").click();
  await page.waitForTimeout(500);
  check("4. Remove closes it", (await page.locator(P).count()) === 0);

  /* ---- 5: an old Draw tab (kept from before) opens the editor and closes itself */
  await page.evaluate(() => { const k = "polio.workspace.pages"; let v = {}; try { v = JSON.parse(localStorage.getItem(k) ?? "{}") ?? {}; } catch {} localStorage.setItem(k, JSON.stringify({ ...v, tabs: [...(v.tabs ?? []), { path: "/draw", title: "Draw" }], active: "/draw", shown: true })); });
  await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 120_000 });
  await page.locator(P).waitFor({ timeout: 60_000 }).catch(() => {});
  s = await state();
  const tabs = await page.evaluate(() => localStorage.getItem("polio.workspace.pages") ?? "");
  check("5. the old /draw tab opens the editor on paper and closes", s?.paper === "1" && s.steps === 1 && !tabs.includes("/draw"), JSON.stringify({ s, tabs: tabs.slice(0, 160) }));
  await page.locator("[data-pastepic-remove]").click().catch(() => {});

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("the test ran to its end", false, String(e?.message ?? e).split("\n")[0]);
  await shoot?.("pastepic3-fail").catch(() => {});
} finally {
  await browser.close();
}
done();

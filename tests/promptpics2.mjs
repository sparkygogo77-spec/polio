#!/usr/bin/env node
/**
 * 🖼 PROMPTPICS2 (J, 7 Dec: "images that i paste into the note lines … look like the little expandable on hover preview
 * … instead of whatever this floating send this look one is"; "prompts shouldnt delete on reload!").
 *   1. a picture pasted in a note line while marking is a small thumbnail on that line, big on hover, no floating layer;
 *   2. the send carries it;
 *   3. words and a picture typed in the terminal line are still there after a reload.
 *   npx next dev --webpack -p 3634 ; node --import ../shared/pw-args.mjs tests/promptpics2.mjs http://localhost:3634
 */
import { checker, draw, openPanel } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3634").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, posts } = await openPanel(BASE, null, { kept: false });
const mark = async () => {
  await page.evaluate(() => { const b = document.querySelector("[data-markup-button]"); if (b.getAttribute("aria-pressed") !== "true") b.click(); });
  await page.locator("[data-markup-layer]").waitFor({ timeout: 60_000 });
  await page.waitForTimeout(500);
  await draw(page, [700, 300], [900, 380]);
};
const P = "[data-agents-left] ";
const paste = (sel) => page.evaluate((s) => {
  const c = document.createElement("canvas"); c.width = c.height = 40; c.getContext("2d").fillRect(5, 5, 20, 20);
  return new Promise((ok) => c.toBlob((b) => {
    const dt = new DataTransfer(); dt.items.add(new File([b], "a.png", { type: "image/png" }));
    const el = document.querySelector(s); el.focus();
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true })); ok(true);
  }, "image/png"));
}, sel);
try {
  await mark();
  const note = "[data-note-input='1']";
  if (!(await page.locator(note).count())) await page.locator(P + "[data-line-edits]").click();
  await page.locator(note).first().waitFor();
  await paste(note);
  await page.waitForTimeout(1200);
  const thumbs = page.locator("[data-note-line='1'] [data-void-picture]");
  check("1. the note line holds a small thumbnail", (await thumbs.count()) === 1);
  check("1. no floating pasted layer or 'Send this look' box", (await page.locator("[data-pasteup-layer], [data-pasteup-send]").count()) === 0);
  if (await thumbs.count()) {
    await page.mouse.move(5, 5);
    await thumbs.first().hover();
    await page.waitForTimeout(600);
    const big = await page.locator("[data-void-picture-big]").count();
    check("1. hover shows it big", big >= 1);
  }

  const line = P + "[data-terminal-line]";
  await page.locator(line).fill("keep me");
  await paste(line);
  await page.waitForTimeout(1200);
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(3000);
  if (!(await page.locator(line).count())) await page.locator("[data-agents-key]").first().click();
  await page.locator(line).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1500);
  const words = await page.locator(line).inputValue();
  check("3. the words are still in the line after a reload", /keep me/.test(words), words);
  check("3. and so is the picture", /\[pic \d+\]/.test(words) && (await page.locator(P + "[data-void-inline='pic']").count()) >= 1);

  /* 2. The init script empties the marks on reload: draw again, paste on its note, then send. */
  await mark();
  if (!(await page.locator(note).count())) await page.locator(P + "[data-line-edits]").click();
  await paste(note);
  await page.waitForTimeout(1200);
  posts.length = 0;
  await page.locator(line).press("Enter");
  await page.waitForTimeout(2500);
  const sent = posts.find((p) => p.path === "/lanes/press");
  check("2. the send carries the note line's picture", !!sent?.edits?.some((e) => /note on mark/.test(e.words ?? "") && e.picture?.data), JSON.stringify(sent)?.slice(0, 200));
  check("2. sent, the line is empty", (await page.locator(line).inputValue()) === "");
} catch (e) {
  check("ran through", false, String(e.message).slice(0, 1500));
}
await browser.close();
done();

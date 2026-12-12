/**
 * 📋 PASTECHIP (J, 12 Dec 2026: "i want it to only do that i when i paste in the workspace and when i paste in the prompt
 * line i want it to be inserted as a chip, ill copy the drawn pasted picture myself"). Real Ctrl+V and Ctrl+C throughout.
 *
 *   node --import ../shared/pw-args.mjs tests/pastechip.mjs <builder address> [shots folder]
 * Covers: src/features/pasteup/PasteLayer.tsx, src/features/studio/pastepic/store.ts, src/features/studio/pastepic/PastePic.tsx
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const { check, done } = checker();
const BASE = (process.argv[2] ?? "http://localhost:3765").replace(/\/$/, "");
const { browser, page, errors, shoot } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const LINE = "[data-agents-left] textarea[data-terminal-line]", ED = "[data-pastepic]";
const line = () => page.locator(LINE).inputValue();
const editors = () => page.locator(ED).count();
const wait = (f, arg, timeout = 20_000) => page.waitForFunction(f, arg, { timeout }).then(() => true, () => false);
const clip = (w, h, colour) => page.evaluate(async ({ w, h, colour }) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = colour; g.fillRect(0, 0, w, h);
  await navigator.clipboard.write([new ClipboardItem({ "image/png": await new Promise((ok) => c.toBlob(ok, "image/png")) })]);
}, { w, h, colour });
/** The clipboard's picture: its size, and how many of its pixels are not the plain ground. */
const held = () => page.evaluate(async () => {
  const it = (await navigator.clipboard.read())[0], b = await createImageBitmap(await it.getType("image/png"));
  const c = document.createElement("canvas"); c.width = b.width; c.height = b.height; const g = c.getContext("2d"); g.drawImage(b, 0, 0);
  const d = g.getImageData(0, 0, b.width, b.height).data; let drawn = 0;
  for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 60) drawn++;
  return { w: b.width, h: b.height, drawn };
});
const inWorkspace = async () => { await page.evaluate(() => document.activeElement?.blur()); };

try {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: new URL(BASE).origin });
  await page.bringToFront();

  /* 1. In the line: a chip at the caret, nothing opens. */
  await page.locator(LINE).fill("look at this ");
  await page.locator(LINE).press("End");
  await clip(320, 200, "#2a6a3a");
  await page.keyboard.press("Control+V");
  await wait((s) => /\[pic \d+\]/.test(document.querySelector(s).value), LINE);
  await page.waitForTimeout(600);
  check("1. Ctrl+V in the prompt line puts one chip at the caret", /^look at this \[pic \d+\]\s*$/.test((await line()).replace(/\u00a0/g, " ")), await line());
  check("1. and opens nothing", (await editors()) === 0);
  await page.keyboard.type("then go");
  check("1. typing goes on in the line", /then go$/.test(await line()), await line());
  await shoot?.("line");

  /* 2. In the workspace: the editor. */
  await inWorkspace();
  await page.keyboard.press("Control+V");
  await wait((s) => !!document.querySelector(s), ED);
  check("2. Ctrl+V in the workspace opens the editor on it, the line unchanged", (await editors()) === 1 && (await line()).match(/\[pic/g).length === 1, await line());

  /* 3. Draw, Ctrl+C: the drawn picture is on the clipboard, and stops going along by itself. */
  await wait(() => document.querySelector("[data-pastepic-in-prompt]")?.dataset.pastepicInPrompt === "1");
  const r = await page.locator("[data-pastepic-picture]").boundingBox();
  await page.mouse.move(r.x + r.width * 0.2, r.y + r.height * 0.5);
  await page.mouse.down(); await page.mouse.move(r.x + r.width * 0.8, r.y + r.height * 0.5, { steps: 8 }); await page.mouse.up();
  await wait(() => document.querySelector("[data-pastepic]")?.dataset.pastepicMarks === "1");
  await page.keyboard.press("Control+C");
  await wait(() => document.querySelector("[data-pastepic-in-prompt]")?.textContent === "copied");
  let h = await held();
  check("3. Ctrl+C copies the picture with its drawing, full size", h.w === 320 && h.h === 200 && h.drawn > 100, JSON.stringify(h));
  await page.waitForTimeout(600);
  check("3. once copied it no longer goes along with the prompt by itself", (await page.locator("[data-pastepic-in-prompt]").getAttribute("data-pastepic-in-prompt")) === "0");
  await shoot?.("copied");

  /* 4. He pastes it himself: a second chip, the editor stays as it was. */
  await page.locator(LINE).focus();
  await page.locator(LINE).press("End");
  await page.keyboard.press("Control+V");
  await wait((s) => (document.querySelector(s).value.match(/\[pic/g) ?? []).length === 2, LINE);
  check("4. pasted in the line it is a chip of its own", ((await line()).match(/\[pic/g) ?? []).length === 2 && (await page.locator("[data-pastepic-step]").count()) === 0, await line());
  await page.evaluate(() => navigator.clipboard.writeText("nothing"));
  await page.locator("[data-pastepic-copy]").click();
  await page.waitForTimeout(500);
  h = await held().catch(() => ({ w: 0 }));
  check("4. the Copy button does the same", h.w === 320 && h.drawn > 100, JSON.stringify(h));
  await page.locator("[data-pastepic-remove]").click();
  check("4. Remove closes it and leaves both chips", (await editors()) === 0 && (await line()).match(/\[pic/g).length === 2);

  /* 5. A press in the workspace that does not take the caret out of the line still means the workspace. */
  await page.evaluate(() => { const d = document.createElement("div"); d.id = "held-press"; d.style.cssText = "position:fixed;right:40px;top:200px;width:200px;height:120px;z-index:9999;background:#123"; d.addEventListener("mousedown", (e) => e.preventDefault()); document.body.append(d); });
  await page.locator(LINE).focus();
  await page.locator("#held-press").click();
  const still = await page.evaluate((s) => document.activeElement === document.querySelector(s), LINE);
  await page.keyboard.press("Control+V");
  await wait((s) => !!document.querySelector(s), ED);
  check("5. after a press on a model view, Ctrl+V opens the editor though the line kept the caret", still && (await editors()) === 1 && (await line()).match(/\[pic/g).length === 2, JSON.stringify({ still }));
  await page.evaluate(() => document.querySelector("#held-press").remove());
  await page.locator("[data-pastepic-remove]").click();
  await page.locator(LINE).focus();
  await page.keyboard.type("x");
  await page.keyboard.press("Control+V");
  await wait((s) => (document.querySelector(s).value.match(/\[pic/g) ?? []).length === 3, LINE);
  check("5. typing in the line again makes it the line's", (await editors()) === 0 && (await line()).match(/\[pic/g).length === 3, await line());
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) { check("ran to the end", false, e.message.slice(0, 400)); }
await browser.close();
done();

#!/usr/bin/env node
/**
 * ✏ MARKPROMPT fix (J, 29 Nov 2026, 19:44: "dont think my image sent with the prompt", his marks round ENGINE's "Say
 * something to ENGINE"): a picture pasted in a chat pane's line goes to that chat with the words.
 *   1. Pasted in the pane's line, the picture goes in at the caret as [pic N] and shows beside the line.
 *   2. Send: one press to that chat carries the picture, and the words name it where it sits ([picture N]).
 *   3. A line with no picture still goes as plain words.
 *   4. No page errors.
 *
 * Red on the base (the paste does nothing; Send posts the words alone, kind "say"). Green with
 * agents/panel/panePictures.tsx and agents/AgentsManager.tsx.
 *
 *   npx next dev --webpack -p 3278
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/panepic.mjs http://localhost:3278
 *
 * Covers: src/features/agents/panel/panePictures.tsx, src/features/agents/AgentsManager.tsx
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3278").replace(/\/$/, "");
const { check, done } = checker();
const { browser, page, errors, posts, shoot } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
try {
  const pane = page.locator("[data-manager-pane]").filter({ has: page.locator("[data-manager-say]") }).first();
  const chatId = await pane.getAttribute("data-manager-pane");
  const line = pane.locator("[data-manager-say]");
  await line.click();
  await page.keyboard.type("frames drop here  when I turn");
  await line.evaluate((el) => el.setSelectionRange(17, 17));
  await line.evaluate(async (el) => {
    const c = document.createElement("canvas"); c.width = 50; c.height = 30; const g = c.getContext("2d"); g.fillStyle = "#39f"; g.fillRect(0, 0, 50, 30);
    const blob = await new Promise((ok) => c.toBlob(ok, "image/png"));
    const dt = new DataTransfer(); dt.items.add(new File([blob], "shot.png", { type: "image/png" }));
    el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(700);
  const v = await line.inputValue();
  check("1. the picture goes in at the caret", /^frames drop here \[pic 1\] when I turn$/.test(v.replace(/ {2,}/g, " ")), JSON.stringify(v));
  check("1. it shows beside the line", (await pane.locator("[data-manager-say-pic]").count()) === 1);
  await shoot("panepic-1");

  const n0 = posts.length;
  await line.press("Enter");
  await page.waitForTimeout(1500);
  const sent = posts.slice(n0).filter((p) => p.path === "/lanes/press");
  const p = sent.at(-1) ?? {};
  const pic = (p.edits ?? []).find((e) => e.picture?.data);
  check("2. one press to that chat", sent.length === 1 && p.target === chatId, `${sent.length} press(es) to ${p.target} (pane ${chatId})`);
  check("2. it carries the picture", !!pic, `kind ${p.kind}, ${(p.edits ?? []).length} row(s)`);
  check("2. the words name it where it sits", /frames drop here \[picture 1\] when I turn/.test(String(p.note ?? "")), JSON.stringify(String(p.note ?? "").slice(0, 80)));
  check("2. the line is empty after", (await line.inputValue()) === "" && (await pane.locator("[data-manager-say-pic]").count()) === 0);

  const n1 = posts.length;
  await line.fill("just words");
  await line.press("Enter");
  await page.waitForTimeout(1200);
  const plain = posts.slice(n1).filter((x) => x.path === "/lanes/press").at(-1) ?? {};
  check("3. a line with no picture still goes as words", plain.kind === "say" && plain.text === "just words" && plain.target === chatId, JSON.stringify({ kind: plain.kind, text: plain.text }));

  check("4. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
done();

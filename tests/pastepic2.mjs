#!/usr/bin/env node
/**
 * 🖼 PASTEPIC2 (J, 11 Dec 2026: "whats new needs to actually take me to every example its not for most").
 *
 * A What's new line about a thing that only exists while a chat is doing it (a question waiting, a note, a chat at
 * work, a creature in the sandbox) used to end at a dashed "nearest place" when none was on this PC. Now:
 *   1. each such line has a kind (pure: `sampleKind`), and lines about none of them have none;
 *   2. pressed with none of its real part on screen, it shows a made-up feed: labelled Demo, outlined solid (not the
 *      dashed nearest place), its own kind first and lit with the line's words under it;
 *   3. clearing the card takes the made-up feed away.
 *
 *   npx next dev --webpack -p 3312
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/pastepic2.mjs http://localhost:3312
 *
 * Covers: src/features/whatsnew/sampleKind.ts, demos.tsx (Sample), MergeNews.tsx
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";
import { sampleKind } from "../src/features/whatsnew/sampleKind.ts";

const { check, done } = checker();

/* ---- 1 (no page) */
const kinds = [
  [{ words: "Old takes go away by themselves", in: "C-Panel → a chat pane's questions", where: "[data-pane-asks-under]" }, "question"],
  [{ words: "A box for notes", in: "C-Panel → the notes box, top right", where: "[data-note-box-open]" }, "note"],
  [{ words: "Each chat's tokens", in: "C-Panel → a chat pane's info line", where: "[data-info=\"tokens\"]" }, "running"],
  [{ words: "A hunter sees farther", in: "Sandbox → any creature that hunts", where: "[data-world-size]" }, "creature"],
  [{ words: "The site's name in the top bar", in: "Builder → top bar", where: "[data-site-head]" }, null],
];
const bad = kinds.filter(([it, k]) => sampleKind(it) !== k).map(([it, k]) => `${it.in}: ${sampleKind(it)} not ${k}`);
check("1. a question, a note, a chat at work and a creature each have their kind; a top-bar line has none", bad.length === 0, bad.join("; "));

/* ---- 2, 3 (the Builder): a made-up merge whose lines name parts no PC has, pressed on the card. */
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) { console.log("pastepic2: give the Builder's address"); done(); }
const { browser, page, errors } = await openPanel(BASE, null, { kept: false });
page.setDefaultTimeout(30_000);
const LINES = [
  { words: "A made-up question line", in: "C-Panel → a question box", where: "[data-pastepic2-none-q]", kind: "question" },
  { words: "A made-up note line", in: "C-Panel → above the terminal line", where: "[data-pastepic2-none-note]", kind: "note" },
  { words: "A made-up running line", in: "C-Panel → a chat pane's info line", where: "[data-pastepic2-none-run]", kind: "running" },
  { words: "A made-up creature line", in: "Sandbox → any mob", where: "[data-pastepic2-none-mob]", kind: "creature" },
];
try {
  const got = [];
  for (const [i, l] of LINES.entries()) {
    /* The card's own replay event, with one made-up merge (the card shows whatever list it is given). */
    await page.evaluate(({ l, i }) => window.dispatchEvent(new CustomEvent("studio:whats-new", { detail: { list: [{ merge: 9000 + i, commit: "test", title: "test", at: new Date().toISOString(), added: [{ words: l.words, in: l.in, where: l.where }], removed: [] }] } })), { l, i });
    const line = page.locator(`[data-merge-news-item="${9000 + i}+0"]`);
    const shown = await line.waitFor({ timeout: 20_000 }).then(() => true, () => false);
    if (!shown) { got.push({ kind: l.kind, err: "no line on the card" }); continue; }
    await line.click();
    await page.waitForFunction((k) => !!document.querySelector(`[data-merge-news-spot="${k}"]`) || !!document.querySelector(`[data-merge-news-near="${k}"]`), `${9000 + i}+0`, { timeout: 25_000 }).catch(() => {});
    got.push(await page.evaluate((k) => ({
      solid: !!document.querySelector(`[data-merge-news-spot="${k}"]`),
      dashed: !!document.querySelector(`[data-merge-news-near="${k}"]`),
      label: document.querySelector("[data-merge-news-demo]")?.textContent ?? "",
      first: document.querySelector("[data-merge-news-sample] [data-merge-news-sample-row]")?.getAttribute("data-merge-news-sample-row") ?? "",
      lit: document.querySelector("[data-merge-news-sample-row][data-lit='1']")?.textContent ?? "",
    }), `${9000 + i}+0`));
    got.at(-1).kind = l.kind; got.at(-1).words = l.words;
    await page.locator("[data-merge-news-got]").click().catch(() => {});
    await page.waitForSelector("[data-merge-news]", { state: "detached", timeout: 5000 }).catch(() => null);
    got.at(-1).gone = (await page.locator("[data-merge-news-sample]").count()) === 0;
  }
  console.log(JSON.stringify(got, null, 1).slice(0, 1500));
  const okOne = (g) => g.solid && !g.dashed && /^Demo/.test(g.label) && g.first === g.kind && g.lit.includes(g.words);
  check("2. each press shows the made-up feed, labelled Demo, outlined solid, its own kind first and lit with its words", got.length === LINES.length && got.every(okOne), JSON.stringify(got.filter((g) => !okOne(g))).slice(0, 400));
  check("3. clearing the card takes the made-up feed away", got.every((g) => g.gone));
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("the test ran to its end", false, String(e?.message ?? e).split("\n")[0]);
} finally {
  await browser.close();
}
done();

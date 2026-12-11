#!/usr/bin/env node
/**
 * 🖼 PASTEPIC, part 2 (J, 11 Dec 2026: "whats new needs to actually take me to every example its not for most").
 *
 * Every line of the last N entries of What's new is pressed on the card, in a Builder with a stand-in Helper (one
 * coordinator, a few chats, a picture round: a PC with chats on it). Each press must end somewhere:
 *   real     its own part outlined on screen;
 *   demo     a made-up example, labelled "Demo";
 *   near     the nearest place it lives, outlined dashed and said plainly ("Nearest place on this PC");
 *   opened   a line with no single part: its place opened, and the line says so;
 *   gone     a removed thing with nothing left: said plainly.
 * `nothing` is the failure: a press that leaves J where he was with no outline.
 *   1. no line ends in nothing;
 *   2. a line about Home ends with Home up (or on a page Home opened that lives outside it); a line about the board
 *      ends with Home put away;
 *   3. most lines end at their own part (printed; the count is in the handover).
 *
 *   npx next dev --webpack -p 3312
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/pastepic-news.mjs http://localhost:3312 [entries=25]
 *   (ONLY=<regex of line keys> presses just those.)
 *
 * Covers: src/features/whatsnew/open.ts, MergeNews.tsx, demos.tsx
 */
import { checker, openPanel } from "./lib/bezel-panel.mjs";
import { loadMerges } from "./lib/whats-new.mjs";

const { check, done } = checker();
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) { console.log("pastepic-news: give the Builder's address"); done(); }
const N = Number(process.argv[3] ?? 25);
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
const merges = [...loadMerges()].sort((a, b) => a.merge - b.merge).slice(-N);
const lines = merges.flatMap((m) => [
  ...m.added.map((a, i) => ({ key: `${m.merge}+${i}`, kind: "added", merge: m.merge, ...a })),
  ...m.removed.map((r, i) => ({ key: `${m.merge}-${i}`, kind: "removed", merge: m.merge, ...r })),
]).filter((l) => !ONLY || ONLY.test(l.key));

const { browser, page, errors } = await openPanel(BASE, null, { kept: false });
page.setDefaultTimeout(20_000);

const read = (key, where) => page.evaluate(({ k, where }) => {
  const inWin = (el) => { const s = el?.getBoundingClientRect(); return !!s && s.width > 12 && s.height > 12 && s.bottom > 0 && s.top < innerHeight && s.right > 0 && s.left < innerWidth; };
  const line = document.querySelector(`[data-merge-news-where="${k}"]`);
  return {
    spot: inWin(document.querySelector(`[data-merge-news-spot="${k}"]`)),
    near: inWin(document.querySelector(`[data-merge-news-near="${k}"]`)) && !!document.querySelector("[data-merge-news-near-words]"),
    demo: document.querySelector("[data-merge-news-demo]")?.textContent ?? "",
    opened: line?.getAttribute("data-merge-news-opened") === "1",
    says: line?.textContent ?? "",
    home: !!document.querySelector("[data-home-veil]"),
    /* Whether the line's own part sits in what Home veils (the board, a model view). */
    veiled: (() => { try { return !!(where && document.querySelector(where)?.closest("[data-studio-pane],[data-model-focus-stage],[data-model-stage],[data-float-model]")); } catch { return false; } })(),
  };
}, { k: key, where });

async function press(l) {
  await page.evaluate((merge) => window.dispatchEvent(new CustomEvent("studio:whats-new", { detail: { merge } })), l.merge);
  const line = page.locator(`[data-merge-news-item="${l.key}"]`);
  await line.waitFor({ timeout: 20_000 });
  await line.click();
  const end = Date.now() + 22_000;
  let r, settled = 0;
  do {
    await page.waitForTimeout(300);
    r = await read(l.key, l.where ?? "");
    const going = /^Going there/.test(r.says);
    /* A miss is final once the line stops saying "Going there…" (twice in a row, so a late outline is not cut off). */
    settled = !going && !r.spot && !r.near ? settled + 1 : 0;
  } while (!r.spot && !r.near && !r.opened && !/^Gone now/.test(r.says) && settled < 4 && Date.now() < end);
  const how = r.spot ? (r.demo ? "demo" : "real") : r.near ? "near" : r.opened ? "opened" : /^Gone now/.test(r.says) ? "gone" : "nothing";
  await page.locator("[data-merge-news-got]").click().catch(() => {});
  await page.waitForSelector("[data-merge-news]", { state: "detached", timeout: 4000 }).catch(() => null);
  return { how, ...r };
}

const tally = { real: 0, demo: 0, near: 0, opened: 0, gone: 0, nothing: 0 };
const nothing = [], homeBad = [];
try {
  for (const l of lines) {
    const r = await press(l).catch((e) => ({ how: "nothing", says: `no line: ${String(e.message).split("\n")[0].slice(0, 80)}`, home: false }));
    tally[r.how]++;
    console.log(`  ${r.how.padEnd(7)} ${l.key} ${l.words.slice(0, 60)}${r.how === "nothing" || r.how === "near" ? ` — ${l.in ?? "(no place named)"}` : ""}`);
    if (r.how === "nothing") nothing.push(`${l.key} (${r.says.slice(0, 60)})`);
    const homeLine = /^\s*home\b/i.test(l.in ?? "") || (l.open ?? []).includes("home");
    /* 🖼 PASTEPIC2: a page Home lists may live outside it (Home → a mod → Models opens the sandbox's model floor): Home put
       away is right then, as long as the press ended on something in view. */
    if (l.kind === "added" && l.where && r.how !== "nothing" && homeLine && !r.home && !r.spot && !r.near) homeBad.push(`${l.key}: Home not up`);
    if (l.kind === "added" && r.how === "real" && !homeLine && r.home && r.veiled) homeBad.push(`${l.key}: Home still up over its part`);
  }
  const total = lines.length;
  console.log(`\n${total} lines: ${Object.entries(tally).map(([k, v]) => `${v} ${k}`).join(", ")}`);
  check(`1. no press ends nowhere (${total} lines of the last ${N} entries)`, nothing.length === 0, nothing.slice(0, 8).join("; "));
  check("2. Home is up for a line about Home, and put away for a line about the board", homeBad.length === 0, homeBad.slice(0, 6).join("; "));
  const own = tally.real + tally.demo + tally.opened + tally.gone;
  check(`3. most lines end at their own part or a labelled demo (${own} of ${total})`, own * 2 > total, JSON.stringify(tally));
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("the test ran to its end", false, String(e?.message ?? e).split("\n")[0]);
} finally {
  await browser.close();
}
done();

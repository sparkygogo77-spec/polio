/**
 * 📝 NOTES2 (J, 10 Dec 2026): a sent note stays a note. Every line sent from the C-Panel's line stays in the stack above
 * it (kept in the browser, stacking, never reset on a send), types itself in over 1 s pushing the stack up a line at a
 * time; a press on the line types every note in without any of them moving; a click off the line hides them; the line's
 * keys keep one size whatever the words do.
 *
 * Part A, no browser: the sent-note store's pure parts and the key size. Part B, the Builder with a stand-in Helper
 * (tests/lib/bezel-panel.mjs).
 *
 *   node --experimental-strip-types tests/notes2.mjs
 *   node --experimental-strip-types --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/notes2.mjs http://localhost:3290 [shots]
 *
 * Covers: src/features/agents/coordpanel/{sentNotes.ts,NoteStack.tsx}, src/features/agents/panel/{MessageVoid.tsx,LineGrid.tsx,cpanelBits.ts}.
 */
import { notesOf, typedCount, startTimes, withNotes, TYPE_MS, SENT_MAX } from "../src/features/agents/coordpanel/sentNotes.ts";
import { fillSize, KEY_SIZE } from "../src/features/agents/panel/cpanelBits.ts";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const done = () => { const bad = results.filter((x) => !x).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0); };

/* ------------------------------------------------------------------ part A */
check("A1. each line with words is one note", JSON.stringify(notesOf("one\n\n  \ntwo  \n")) === JSON.stringify(["one", "two"]));
check("A2. a note types in over 1 s", TYPE_MS === 1000 && typedCount(40, 0) === 0 && typedCount(40, 500) === 20 && typedCount(40, 1000) === 40 && typedCount(40, 5000) === 40);
check("A3. notes sent together type one after another, after any still typing", JSON.stringify(startTimes(3, 100, 0)) === "[100,1100,2100]" && startTimes(1, 100, 900)[0] === 900);
const many = withNotes(Array.from({ length: SENT_MAX }, (_, k) => ({ id: `o${k}`, at: "", text: `old ${k}` })), ["new"], "now", () => "n");
check("A4. sent notes stack; the oldest go past the cap", many.length === SENT_MAX && many.at(-1).text === "new" && many[0].id === "o1");
/* 📝 NOTES3 (J, 11 Dec: "like stage 2 and no further"): stage 2 is 22 px. */
check("A5. the keys keep one size: stage 2, no bigger", KEY_SIZE === 22 && fillSize(32, 0) === KEY_SIZE && fillSize(32, 48) === KEY_SIZE && fillSize(32, 200) === KEY_SIZE);

/* ------------------------------------------------------------------ part B */
const BASE = process.argv[2];
if (!BASE) done();
const { openPanel } = await import("./lib/bezel-panel.mjs");
const { browser, page, errors, shoot, posts } = await openPanel(BASE, process.argv[3] ?? null, { kept: false });
const P = "[data-agents-left] ";
const line = page.locator(P + "[data-terminal-line]");
const sentNotes = () => page.evaluate(() => [...document.querySelectorAll("[data-note-stack] [data-stack-kind='sent']")].map((e) => ({ l: e.getAttribute("data-stack-note"), t: (e.querySelector("[data-stack-typing],[data-stack-sent-words]")?.textContent ?? "").trim(), top: Math.round(e.getBoundingClientRect().top), growing: e.hasAttribute("data-stack-growing") })));
const gridSize = () => page.evaluate((p) => Number(document.querySelector(p + "[data-line-grid]")?.getAttribute("data-line-grid-size")) || 0, P);
const LONG = "make the wasp's wings thinner and see-through, with dark veins, and let them buzz a little faster when it turns toward the camera so it feels angry";
try {
  check("B1. the keys are their one size at rest", (await gridSize()) === KEY_SIZE, String(await gridSize()));
  await line.click();
  await page.keyboard.type("first note", { delay: 30 });
  /* Watched in the page on every change (a busy PC makes samples from here too slow). */
  await page.evaluate(() => { const seen = []; window.__grow = seen; new MutationObserver(() => { const e = document.querySelector("[data-stack-growing] [data-stack-typing]"); if (e) seen.push(e.textContent); }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true }); });
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector("[data-stack-kind='sent']") && !document.querySelector("[data-stack-growing]"), null, { timeout: 15000 }).catch(() => {});
  const grew = await page.evaluate(() => [...new Set(window.__grow)]);
  check("B2. a sent note stays: it types itself in above the line, a letter at a time", grew.length >= 1 && grew.every((t) => t.length > 0 && t.length < "first note".length && "first note".startsWith(t)), JSON.stringify(grew));
  check("B2. the line is empty and the send went", (await line.inputValue()) === "" && posts.some((x) => x.text && /first note/.test(x.text)));
  const whole = await sentNotes();
  check("B2. after 1 s it is whole", whole.length === 1 && whole[0].t === "first note" && !whole[0].growing, JSON.stringify(whole));
  /* A long note: the first one climbs a line at a time while it types. */
  await line.click();
  await page.keyboard.type(LONG);
  /* Sampled in the page every frame (a busy PC makes samples from here too slow to see the climb). */
  await page.evaluate(() => { const t = []; window.__tops = t; const end = performance.now() + 6000; const f = () => { const e = document.querySelector("[data-note-stack] [data-stack-kind='sent']"); if (e) t.push(Math.round(e.getBoundingClientRect().top)); if (performance.now() < end && !(t.length > 5 && !document.querySelector("[data-stack-growing]") && document.querySelectorAll("[data-stack-kind='sent']").length > 1)) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelectorAll("[data-stack-kind='sent']").length > 1 && !document.querySelector("[data-stack-growing]"), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(200);
  const tops = await page.evaluate(() => window.__tops);
  const two = await sentNotes();
  /* From the moment the line has shrunk back after the send (the lowest place), the first note only climbs. */
  const from = tops.indexOf(Math.max(...tops));
  const climb = tops.slice(from);
  const steps = [...new Set(climb)];
  check("B3. notes stack, not reset on a send", two.length === 2 && two[0].t === "first note" && two[1].t === LONG, JSON.stringify(two.map((n) => n.t)));
  check("B3. the stack above climbs as the new note wraps, a line at a time", steps.length >= 3 && climb.every((t, i) => i === 0 || t <= climb[i - 1]) && steps.slice(1).every((t, i) => { const d = (steps[i] - t) / 16.9; return d > 0.7 && Math.abs(d - Math.round(d)) < 0.25; }), JSON.stringify(tops));
  await shoot("1-sent-stack");
  /* Ctrl+Enter (a note) stays too. */
  await line.click();
  await page.keyboard.type("third, as a note", { delay: 20 });
  await page.keyboard.press("Control+Enter");
  await page.waitForFunction(() => document.querySelectorAll("[data-stack-kind='sent']").length > 2 && !document.querySelector("[data-stack-growing]"), null, { timeout: 15000 }).catch(() => {});
  const three = await sentNotes();
  check("B4. a note sent with Ctrl+Enter stays too", three.length === 3 && three[2].t === "third, as a note", JSON.stringify(three.map((n) => n.t)));
  /* The keys stay one size with many lines typed. */
  await line.click();
  for (const w of ["one", "two", "three"]) { await page.keyboard.type(w); await page.keyboard.press("Shift+Enter"); }
  await page.keyboard.type(LONG);
  await page.waitForTimeout(300);
  check("B5. the keys do not grow with the words", (await gridSize()) === KEY_SIZE, String(await gridSize()));
  /* Click off: the notes go. Back on the line: they type in where they will stand. */
  await page.mouse.click(1300, 300);
  await page.waitForTimeout(300);
  check("B6. a click off the line hides the notes", (await page.locator("[data-note-stack]").count()) === 0);
  /* Every frame of the typing-in, recorded in the page. */
  await page.evaluate(() => { const fr = []; window.__reveal = fr; const end = performance.now() + 8000; const f = () => { if (document.querySelector("[data-note-stack-reveal]")) fr.push([...document.querySelectorAll("[data-note-stack] [data-stack-note]")].map((e) => Math.round(e.getBoundingClientRect().top))); if (performance.now() < end) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await line.click();
  await page.waitForFunction(() => window.__reveal.length > 0 && !document.querySelector("[data-note-stack-reveal]"), null, { timeout: 15000 }).catch(() => {});
  const frames = await page.evaluate(() => window.__reveal);
  const after = await page.evaluate(() => [...document.querySelectorAll("[data-note-stack] [data-stack-note]")].map((e) => Math.round(e.getBoundingClientRect().top)));
  check("B7. back on the line the notes type in, none of them moving", frames.length > 0 && frames.every((tops) => tops.length === after.length && tops.every((t, i) => Math.abs(t - after[i]) <= 1)), JSON.stringify({ frames: frames.length, first: frames[0], after }));
  await shoot("2-typed-in");
  /* Kept: a reload brings the sent notes and the draft back. */
  const draft = await line.inputValue();
  const { openBoard } = await import("./lib/board.mjs");
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1500);
  if (!(await line.isVisible().catch(() => false))) await page.locator("[data-agents-key]").first().click();
  await line.waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);
  await line.click();
  await page.waitForTimeout(1000);
  const kept = await sentNotes();
  check("B8. after a reload the sent notes and the draft are still there", kept.length === 3 && (await line.inputValue()) === draft, `${kept.length} notes`);
  /* × drops one. */
  await page.locator("[data-stack-kind='sent'] [data-stack-remove]").first().click();
  await page.waitForTimeout(200);
  const left = await sentNotes();
  check("B9. × drops a sent note", left.length === 2 && left[0].t === LONG, JSON.stringify(left.map((n) => n.t)));
  /* The stand-in Helper answers routes it does not know (/lanes/live, /lanes/watch, /bench) with a page, not JSON: not ours. */
  const ours = errors.filter((e) => !/Unexpected token '<', "<!doctype/.test(e));
  check("B10. no page errors", ours.length === 0, ours.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
done();

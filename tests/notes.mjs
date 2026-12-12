/**
 * 📝 NOTES (J, 10 Dec 2026): his notes as coloured A-Z prompts above the C-Panel's terminal line; `@` offers the A-Z
 * notes and the open questions; a model chip per prompt; Nano Banana for the iterations; folders dropped in; the open
 * question's chat as a chip; "Pictures" and the seat switch gone from the head.
 *
 * Part A, no browser: the letters and their colours, the `@` list, the chips and what a send spells out, a dropped
 * folder's words, and the source for the head and the Notes list. Part B, the Builder with a stand-in Helper
 * (tests/lib/bezel-panel.mjs): the stack above the line, one prompt in the line, the typing-in, `@`, the model key.
 *
 *   node --experimental-strip-types tests/notes.mjs
 *   node --experimental-strip-types --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/notes.mjs http://localhost:3285
 *
 * Covers: src/features/markup/{noteLetters.ts,noteInks.ts,model/session.ts,model/Mark3dPanel.tsx},
 * src/features/agents/coordpanel/{NoteStack.tsx,ModelKey.tsx,NanoBox.tsx,dropText.ts,dropFiles.ts},
 * src/features/agents/panel/{inlineTokens.ts,MessageVoid.tsx,LineGrid.tsx,mention/options.ts,mention/MentionMenu.tsx},
 * src/features/agents/inbox/HeadButtons.tsx, src/features/agents/AgentsManager.tsx.
 */
import { readFileSync } from "node:fs";
import { letterOf, inkAt, DEFAULT_INKS, placeOfLetter } from "../src/features/markup/noteLetters.ts";
import { noteMenu } from "../src/features/agents/panel/mention/options.ts";
import { tokensIn, setLineModel, setOneToken, expandRefs, NANO_TOKEN, filesToken, letterFor } from "../src/features/agents/panel/inlineTokens.ts";
import { joinDropped, textFileOf, isTextName } from "../src/features/agents/coordpanel/dropText.ts";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const done = () => { const bad = results.filter((x) => !x).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0); };
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

/* ------------------------------------------------------------------ part A */
/* 📝 NOTES4 (J, 11 Dec): notes are N1, N2, N3 now. */
check("A1. notes are named N1, N2 … N27", letterOf(0) === "N1" && letterOf(2) === "N3" && letterOf(26) === "N27" && letterFor(3) === "N3");
check("A1. 26 colours, all different, A is not red", DEFAULT_INKS.length === 26 && new Set(DEFAULT_INKS).size === 26 && !/^#ff[0-3]/i.test(DEFAULT_INKS[0]));
check("A1. J's own colour for a letter wins, the same every time", inkAt(2, { 2: "#123456" }) === "#123456" && inkAt(28, { 2: "#123456" }) === "#123456" && inkAt(3) === DEFAULT_INKS[3]);
check("A1. a note's name after @ finds its place", placeOfLetter("n3") === 2 && placeOfLetter("N27") === 26 && placeOfLetter("c") === -1 && placeOfLetter("1") === -1);

const stack = [{ i: 0, words: "the shark bigger" }, { i: 1, words: "teeth sharper" }, { i: 2, words: "a calmer sky" }];
const qs = [
  { id: "q-old", question: "Which wasp?", askedAt: "2026-12-09T10:00:00Z", answer: "" },
  { id: "q-new", question: "Which sky?", askedAt: "2026-12-10T07:00:00Z", answer: "" },
  { id: "q-done", question: "Done one", askedAt: "2026-12-10T08:00:00Z", answer: "A" },
];
const all = noteMenu(stack, qs, "");
check("A2. @ alone: the notes first, then the open questions newest as 1", all.map((o) => o.label).join(" ") === "N1 N2 N3 1 2" && all[3].words === "Which sky?" && all[0].token === "[note 1]", all.map((o) => `${o.label}:${o.words}`).join(" | "));
check("A2. @n3 is note N3 only (no chats, no 60 old lines)", noteMenu(stack, qs, "n3").map((o) => o.label).join() === "N3");
check("A2. @2 is the second newest question", noteMenu(stack, qs, "2").map((o) => o.words).join() === "Which wasp?");
check("A2. words search notes and questions", noteMenu(stack, qs, "sky").map((o) => o.label).join(" ") === "N3 1");

const m1 = setLineModel("one\ntwo", 6, { model: "Fable", effort: "high" });
check("A3. the model chip goes on the caret's line", m1.text === "one\n[model Fable high] two", JSON.stringify(m1));
const m2 = setLineModel(m1.text, m1.text.length, { model: "Haiku", effort: "low" });
check("A3. a second pick changes it in place; one chip a line", m2.text === "one\n[model Haiku low] two" && tokensIn(m2.text).filter((t) => t.kind === "model").length === 1);
check("A3. Default takes it out", setLineModel(m2.text, m2.text.length, null).text === "one\ntwo");
check("A3. the send spells out the model", expandRefs("[model Opus max] go", {}) === "[run this prompt on Opus · max] go");
const n1 = setOneToken("make 9 wasps [iterations 9]", 5, NANO_TOKEN, true);
check("A4. Nano Banana chip on, spelled out on send, off again", /\[nano banana\]/.test(n1.text) && /Nano Banana/.test(expandRefs(n1.text, {})) && !setOneToken(n1.text, 0, NANO_TOKEN, false).text.includes(NANO_TOKEN));
check("A4. a note picked with @ is named by its letter on send", expandRefs("see [note 3]", { "[note 3]": "a calmer sky" }) === 'see [note N3: "a calmer sky"]');
check("A4. a dropped folder's words go with the send", /J dropped this in: mod/.test(expandRefs(`look ${filesToken(7)}`, { [filesToken(7)]: "mod (2 files)" })));

const f1 = await textFileOf("mod/a.json", { name: "a.json", type: "application/json", size: 9, text: async () => '{"a": 1}' });
const f2 = await textFileOf("mod/b.png", { name: "b.png", type: "image/png", size: 99, text: async () => "" });
const f3 = await textFileOf("mod/c.bin", { name: "c.bin", type: "application/octet-stream", size: 5, text: async () => "\u0000\u0001" });
const joined = joinDropped("mod", [f1, f3]);
check("A5. text files are read, pictures and binaries are not", f1.text === '{"a": 1}' && f2.image === true && f3.text === null && isTextName("README") && !isTextName("x.exe"));
check("A5. a folder's words: its name, each file under its path, the rest named", /^mod \(2 files\)/.test(joined) && /--- mod\/a\.json ---\n\{"a": 1\}/.test(joined) && /Also in it: mod\/c\.bin/.test(joined), JSON.stringify(joined));

const mv = src("src/features/agents/panel/MessageVoid.tsx");
check("A6. the Notes list with costs is gone; its square holds the model key", !/data-void-notes-head|data-void-note-cost|data-line-notes/.test(mv) && /notes: <ModelKey /.test(mv));
check("A6. notes are not drawn among the coordinator's messages", /said\.filter\(\(x\) => x && x\.kind !== "note"\)/.test(mv));
check("A6. the open question's chip wears the chat's emoji", /data-void-attached-chat=/.test(mv) && /chat\.emoji \|\| "💬"/.test(mv));
const head = src("src/features/agents/inbox/HeadButtons.tsx"), am = src("src/features/agents/AgentsManager.tsx");
check("A7. no Pictures key in the head", !/data-head-open="pictures"/.test(head));
check("A7. no seat switch (\"Showing the … coordinator\") in the head", !/<SeatSwitch /.test(am));
const sess = src("src/features/markup/model/session.ts"), panel = src("src/features/markup/model/Mark3dPanel.tsx");
check("A8. model notes wear their letter's colour, not a red 1", /inkOf\(n: number\) \{\s*return noteInk\(useNoteBase\.getState\(\)\.marks \+ n - 1\)/.test(sess) && !/INKS\[\(c\.n - 1\)/.test(panel));
check("A8. the model bar's spectrum sets the note's colour", /setNoteInk\(base \+ n - 1, e\.target\.value\)/.test(panel));

/* ------------------------------------------------------------------ part B */
const BASE = process.argv[2];
if (!BASE) done();
const { openPanel } = await import("./lib/bezel-panel.mjs");
const { browser, page, errors, shoot } = await openPanel(BASE, process.argv[3] ?? null, { kept: true });
const P = "[data-agents-left] ";
const line = page.locator(P + "[data-terminal-line]");
try {
  await page.waitForTimeout(1200);
  /* 📝 NOTES2: the stack shows while the line has the focus. */
  await line.click();
  await page.waitForTimeout(1000);
  const marks = await page.evaluate(() => [...document.querySelectorAll("[data-note-stack] [data-stack-note]")].map((e) => [e.getAttribute("data-stack-note"), e.getAttribute("data-stack-kind")]));
  check("B1. the two marks stand above the line as A and B", JSON.stringify(marks) === JSON.stringify([["N1", "mark"], ["N2", "mark"]]), JSON.stringify(marks));
  check("B1. no +N key on the line", (await page.locator(P + "[data-line-edits]").count()) === 0);
  await page.keyboard.type("make the shark bigger");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("teeth sharper");
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("a calmer sky");
  await page.waitForTimeout(400);
  const st = await page.evaluate((p) => {
    const ta = document.querySelector(p + "[data-terminal-line]");
    const notes = [...document.querySelectorAll("[data-note-stack] [data-stack-note]")].map((e) => ({ l: e.getAttribute("data-stack-note"), k: e.getAttribute("data-stack-kind"), ink: e.getAttribute("data-stack-ink"), t: e.textContent.replace(/×$/, "").trim() }));
    const stack = document.querySelector("[data-note-stack]")?.getBoundingClientRect();
    const r = ta.getBoundingClientRect();
    const letter = document.querySelector(p + "[data-void-letter]")?.getAttribute("data-void-letter");
    return { notes, h: Math.round(r.height), top: Math.round(r.top), stackBottom: stack ? Math.round(stack.bottom) : null, letter, value: ta.value };
  }, P);
  const lines = st.notes.filter((n) => n.k === "line");
  check("B2. the lines not being typed stand above as C and D, whole", lines.map((n) => n.l).join() === "N3,N4" && /make the shark bigger/.test(lines[0]?.t ?? "") && /teeth sharper/.test(lines[1]?.t ?? ""), JSON.stringify(st.notes));
  check("B2. the line holds one prompt (one line tall) and is note N5", st.h <= 34 && st.letter === "N5" && st.value.split("\n").length === 3, `${st.h}px ${st.letter}`);
  check("B2. the stack sits above the line", st.stackBottom !== null && st.stackBottom <= st.top + 2, `${st.stackBottom} vs ${st.top}`);
  check("B2. every note its own colour", new Set(st.notes.map((n) => n.ink)).size === st.notes.length);
  await shoot("1-stack");
  /* 📝 NOTELINE (J, 11 Dec: "i should be able to edit the notes inthe place they are"): a press on a line edits it there. */
  await page.locator("[data-stack-line='0']").click();
  await page.waitForTimeout(250);
  const back = await page.evaluate((p) => ({ letter: document.querySelector(p + "[data-void-letter]")?.getAttribute("data-void-letter"), inNote: !!document.activeElement?.matches("[data-stack-line='0']") }), P);
  check("B3. a press on N3 puts the caret in it where it stands; the line keeps N5", back.inNote && back.letter === "N5", JSON.stringify(back));
  /* Typing in: blur, then a press on the line; mid-way the notes are typing, by 0.8 s all whole. */
  await page.locator("body").click({ position: { x: 1200, y: 400 } });
  await page.waitForTimeout(200);
  /* Every frame is kept, so a busy PC does not miss it. */
  await page.evaluate(() => { window.__mid = { on: false, typing: 0 }; const end = performance.now() + 8000; const f = () => { if (document.querySelector("[data-note-stack-reveal]")) window.__mid = { on: true, typing: Math.max(window.__mid.typing, document.querySelectorAll("[data-stack-typing]").length) }; if (performance.now() < end) requestAnimationFrame(f); }; f(); });
  await line.click();
  await page.waitForTimeout(1300);
  const mid = await page.evaluate(() => window.__mid);
  const end = await page.evaluate(() => ({ on: !!document.querySelector("[data-note-stack-reveal]"), typing: document.querySelectorAll("[data-stack-typing]").length }));
  check("B4. a press on the line types the notes in, all done by 0.8 s", mid.on && mid.typing > 0 && !end.on && end.typing === 0, JSON.stringify({ mid, end }));
  /* @ lists the A-Z notes. */
  await page.keyboard.press("End");
  await page.keyboard.type(" @");
  await page.waitForTimeout(300);
  const menu = await page.evaluate(() => [...document.querySelectorAll("[data-noteat-option]")].map((e) => e.getAttribute("data-noteat-option")));
  check("B5. @ offers the A-Z notes (no chats)", menu.slice(0, 4).join() === "[note 1],[note 2],[note 3],[note 4]" && !menu.some((t) => t.startsWith("[line")), JSON.stringify(menu));
  await page.keyboard.type("n4");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(200);
  check("B5. @n4 puts N4 in the words", /\[note 4\]/.test(await line.inputValue()));
  /* The model key puts a chip on the line. */
  await page.locator(P + "[data-line-model]").click();
  await page.locator("[data-model-key-pick='Fable high']").click();
  await page.waitForTimeout(200);
  const v = await line.inputValue();
  check("B6. the model key puts the model chip on the line being typed", /\n\[model Fable high\] a calmer sky/.test(v), JSON.stringify(v));
  check("B7. no Pictures key, no seat switch in the head", (await page.locator(P + "[data-head-open='pictures']").count()) === 0 && (await page.locator(P + "[data-seat-switch]").count()) === 0);
  check("B8. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}
done();

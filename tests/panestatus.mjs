/**
 * 🪧 PANESTATUS (J, 7 Dec 2026): chat panes read like Claude desktop's rows.
 *   1. one status sentence on the pane's head, right of the name; the old rotating line and the sentence at the
 *      bottom are gone;
 *   2. the stop sign and the MB count sit on the head (open or shut); MB is read every 10 s;
 *   3. the turn clock shows only while a turn runs;
 *   4. a chat with an open question reads red ("need"), so the red filter has chats to act on again.
 * No server: node runs the pure files straight; the pane's wiring is read from its source.
 *   node tests/panestatus.mjs
 */
import { readFileSync } from "node:fs";

let bad = 0;
const check = (name, ok, more = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : more ? `  (${more})` : ""}`); if (!ok) bad++; };
const src = (p) => readFileSync(new URL(`../src/features/agents/${p}`, import.meta.url), "utf8");

/* 4. the cause of "only green or blue" */
const L = await import("../src/features/agents/lanes.ts");
const feed = (state, answer = "", extra = {}) => L.readFeed({
  coordinators: [{ id: "c", chats: [{ id: "local_aaaa1111", name: "Pane status", lane: "panestatus", state, ...extra }, { id: "local_bbbb2222", name: "Other", lane: "other", state: "work" }] }],
  decisions: [{ id: "q1", about: "panestatus", question: "Which look?", options: [{ key: "a" }], answer }],
});
const st = (f, i = 0) => f.coordinators[0].chats[i].state;
check("4: a working chat with an open question reads red (need)", typeof L.raiseAsked === "function" && st(feed("work")) === "need", st(feed("work")));
check("4: …and a chat with no question about it keeps its blue", st(feed("work"), 1) === "work");
check("4: …once answered it is no longer red", st(feed("work", "a")) === "work");
check("4: …a finished chat keeps its green", st(feed("done")) === "done");
check("4: …the red filter now hides it", (() => { const R = { only: null, colours: { work: true, need: false, done: true } }; const x = feed("work").coordinators[0].chats[0]; return !(x.state === "need" ? R.colours.need : true); })());

/* 1. the sentence */
const T = await import("../src/features/agents/panel/ticker.ts");
const ss = T.statusSentence;
check("1: statusSentence exists", typeof ss === "function");
if (ss) {
  check("1: a question comes first, in red", (() => { const s = ss({ state: "need" }, { question: "Which look for the pane?" }, []); return s.kind === "ask" && s.words.includes("Which look for the pane?"); })());
  check("1: else its newest real step", ss({ state: "work" }, {}, [{ at: 1, text: "Read the brief" }, { at: 2, text: "Wrote the stop sign" }]).words === "Wrote the stop sign");
  check("1: housekeeping is never the sentence", ss({ state: "work", note: "Builds the pane head" }, {}, [{ at: 2, text: "Pushed the branch" }], { quiet: (t) => /push/i.test(t) }).words === "Builds the pane head");
  check("1: a chat with nothing written says its state", ss({ state: "rest" }, {}, []).words.startsWith("Idle"));
}
const am = src("AgentsManager.tsx");
const head = am.slice(am.indexOf("data-manager-pane-head"), am.indexOf("📡 FEEDLINE (J, 26 Nov"));
/* 📝 NOTEANSWER (J, 12 Dec): the sentence is the pane's bottom line, shut and open, no longer on the head. */
check("1: the sentence is at the bottom, not on the head", !/<StatusSentence/.test(head) && /data-chat-box="shut"[^\n]*<StatusSentence item=\{status\} \/>/.test(am) && /<ThinkingLine item=\{status\}/.test(am));
check("1: the old rotating line is gone (no FeedLine fallback)", !/<FeedLine chat=\{chat\}/.test(am));
check("1: the sentence at the bottom is gone", !/data-manager-line="1"/.test(am) && !/data-manager-line="2"/.test(am));

/* 2. stop sign and MB on the head */
/* 🧩 CPANELQ (J, 9 Dec): the stop square sits after the newest-message time, only while the chat runs; the MB is on its hover. */
check("2: the stop square ends the pane's info line, only while the chat works", /const stopSign = stopsNow \? \(/.test(am) && /const stopsNow = isWorkingChat\(chat\)/.test(am) && /<InfoLine [^\n]*end=\{stopSign\}/.test(am) && !/\{stopSign\}/.test(head));
check("2: its hover says the MB", /<StopSign [^]{0,160}?parts=\{runParts\}/.test(am) && /data-pane-stop-total=""/.test(src("panel/TickerBits.tsx")));
check("2: the open-only row has no End and no second Stop", !/data-manager-end=/.test(am) && /<PaneQueue chat=\{chat\} noStop \/>/.test(am));
const tb = src("panel/TickerBits.tsx");
check("2: the stop sign is a red square, brighter on hover and press", /data-pane-stop=""[^]{0,900}?width: 12, height: 12, borderRadius: 2, background: "var\(--stop-fill, #e0202f\)"/.test(tb) && /:hover[^}]*--stop-fill:#ff2a4a/.test(tb) && /:active\{--stop-fill:#ff4d66;transform:scale/.test(tb));
check("2: MB is read every 10 s", /EVERY_MS = 10_000/.test(src("running/useRunMb.ts")));

/* 3. the turn clock */
check("3: the turn clock only while a turn runs", /const clockWords = working && start/.test(src("panel/FeedBox.tsx")));

console.log(bad ? `\n${bad} failed` : "\nall passed");
process.exit(bad ? 1 : 0);

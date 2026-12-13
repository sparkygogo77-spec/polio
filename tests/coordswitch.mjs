#!/usr/bin/env node
/**
 * 🎚 COORDSWITCH (J, 7 Dec 2026; brief Pleo/handovers/open/coordswitch-brief.md): how full a chat may get, and one
 * switch between J's two coordinators.
 *
 *   1. shown seat "blue": C27 (blue) is current; a question about no chat stands under it; a chat with no runBy
 *      still stands under C26 (green): switching never moves a chat;
 *   2. shown seat "green" or none: C26 is current, as before;
 *   3. a seat nobody holds falls back to green; the switch's words say the other is not running;
 *   4. sizes: the warning stays at least 10k under the hand-over, both ways; a lane stops at 380k;
 *   5. the cost line: 360k against a 75k fresh chat is 4.8×;
 *   6. the Helper's answer is read for the four sizes only;
 *   7. the C-Panel head draws the switch and the size key, and the columns take the seat.
 *
 *   node tests/coordswitch.mjs        (no server)
 *
 * Covers: src/features/agents/manager.ts, src/features/agents/limits/seats.ts, src/features/agents/limits/size.ts,
 *         src/features/agents/AgentsManager.tsx, src/features/agents/AgentsLeft.tsx
 */
import { readFileSync } from "node:fs";
import { columnsOf, currentOf } from "../src/features/agents/manager.ts";
import { seatColumns, seatWords, shownSeat } from "../src/features/agents/limits/seats.ts";
import { callCost, readSizes, setSize, SIZE_DEFAULTS } from "../src/features/agents/limits/size.ts";

let bad = 0;
const check = (name, ok, more = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !more ? "" : `  (${more})`}`); if (!ok) bad++; };
const chat = (id, name, extra = {}) => ({ id, name, lane: "", state: "work", sentAt: null, lastSeen: "", history: [], helper: false, ...extra });
const feedOf = (blue = true) => ({
  decisions: 0,
  questions: [{ id: "q-own", title: "A question about nothing on screen", about: "nobody", answer: "", options: [] }],
  coordinators: [{ id: "c", name: "Coordinator", chats: [
    chat("c26", "Coordinator 26", { kind: "coordinator", seat: "green" }),
    ...(blue ? [chat("c27", "Coordinator 27", { kind: "coordinator", seat: "blue" })] : []),
    chat("free", "A lane", { kind: "lane" }),
  ] }],
});
const under = (cols, id) => cols.find((c) => c.panes.some((p) => p.id === id) || c.foot.some((p) => p.id === id))?.label;
const qUnder = (cols, id) => cols.find((c) => c.questions.some((d) => d.id === id))?.label;

const blue = columnsOf(feedOf(), {}, "blue");
check("1. shown blue: C27 is current", currentOf(blue)?.label === "C27", currentOf(blue)?.label);
check("1. shown blue: a question about no chat stands under C27", qUnder(blue, "q-own") === "C27", qUnder(blue, "q-own"));
check("1. shown blue: a chat with no runBy stays under C26", under(blue, "free") === "C26", under(blue, "free"));
const green = columnsOf(feedOf(), {}, "green");
check("2. shown green: C26 is current", currentOf(green)?.label === "C26", currentOf(green)?.label);
check("2. no seat given: C26 is current", currentOf(columnsOf(feedOf()))?.label === "C26");
const lone = columnsOf(feedOf(false), {}, "blue");
check("3. blue held by nobody: green (C26) is current", currentOf(lone)?.label === "C26", currentOf(lone)?.label);
const held = seatColumns(lone);
check("3. shown seat falls back to green", shownSeat("blue", held) === "green");
check("3. the words say the thinking one is not running", /is running yet/.test(seatWords("green", held)), seatWords("green", held));
check("3. both held: the words offer the switch", /Press to show the thinking one/.test(seatWords("green", seatColumns(blue))));

let s = setSize(SIZE_DEFAULTS, "lane", "handover", 300_000);
check("4. hand-over under the warning pulls the warning down", s.handoverTokens === 300_000 && s.warnTokens === 290_000, JSON.stringify(s));
s = setSize(SIZE_DEFAULTS, "lane", "warn", 375_000);
check("4. a warning past the hand-over pushes it up, to 380k at most", s.warnTokens === 370_000 && s.handoverTokens === 380_000, JSON.stringify(s));
s = setSize(SIZE_DEFAULTS, "coordinator", "handover", 900_000);
check("4. a coordinator goes past a lane's top; the lane is untouched", s.coordinatorHandoverTokens === 900_000 && s.handoverTokens === 360_000, JSON.stringify(s));
check("5. the cost line", callCost(360_000, 75_000) === "a call here reads 360k: 4.8× a fresh chat's", callCost(360_000, 75_000));
const r = readSizes({ ok: true, warnTokens: 300000, handoverTokens: 340000, singleCallTokens: 30000 });
check("6. the Helper's answer is read", r?.handoverTokens === 340_000 && r?.coordinatorHandoverTokens === 500_000 && !("singleCallTokens" in r), JSON.stringify(r));
check("6. an answer with no sizes is none", readSizes({ ok: true, chatSlots: 5 }) === null);

const mgr = readFileSync(new URL("../src/features/agents/AgentsManager.tsx", import.meta.url), "utf8");
const left = readFileSync(new URL("../src/features/agents/AgentsLeft.tsx", import.meta.url), "utf8");
/* 📝 NOTES (J, 10 Dec, drag mode 13: Remove "Showing the day to day coordinator"): the switch left the head. 💬 COORDCHAT (11 Dec): the size key sits with the controls. */
check("7. the head draws the size key and no seat switch; the seat kept is still the one shown", !/<SeatSwitch /.test(mgr) && /data-head-icons=""[^]{0,700}?<ChatSize tone=\{cc\.outer\} \/>/.test(mgr) && /const seat = useSeatPick\(\)/.test(mgr));
check("7. the panel's columns take the seat", /columnsOf\(feed, gone, seat\)/.test(mgr) && /columnsOf\([^;]*, \{\}, seat\)/.test(left));
console.log(bad ? `\n${bad} failed` : "\nall passed");
process.exit(bad ? 1 : 0);

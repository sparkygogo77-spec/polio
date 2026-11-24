#!/usr/bin/env node
/**
 * 🪟 BEZEL part 4, item 16: THE CURRENT COORDINATOR IS THE GREEN SEAT, NOT THE HIGHEST NUMBER (J, 23 Nov 2026; brief
 * Pleo/handovers/open/bezel-brief.md). When a one-job coordinator (C27, blue) started next to C26 (green), every chat
 * with no `runBy` and the terminal's default moved under C27.
 *
 *   1. C26 green and C27 blue, both live: C26 is current, and a chat with no runBy stands under it;
 *   2. a chat run by C27 stays under C27;
 *   3. no seat on any row: the highest number is current, as before;
 *   4. the feed reader keeps a row's `seat`.
 *
 *   node tests/bezel-green-seat.mjs        (no server)
 *
 * Covers: src/features/agents/manager.ts, src/features/agents/lanes.ts
 */
import { columnsOf, currentOf } from "../src/features/agents/manager.ts";
import { readFeed } from "../src/features/agents/lanes.ts";

let bad = 0;
const check = (name, ok, more = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !more ? "" : `  (${more})`}`); if (!ok) bad++; };
const chat = (id, name, extra = {}) => ({ id, name, lane: "", state: "work", sentAt: null, lastSeen: "", history: [], helper: false, ...extra });
const feedOf = (seats) => ({
  decisions: 0, questions: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [
    chat("c26", "Coordinator 26", { kind: "coordinator", ...(seats ? { seat: "green" } : {}) }),
    chat("c27", "Coordinator 27", { kind: "coordinator", ...(seats ? { seat: "blue" } : {}) }),
    chat("free", "A lane", { kind: "lane" }),
    chat("audit", "Audit lane", { kind: "lane", runBy: "C27" }),
  ] }],
});
const under = (cols, id) => cols.find((c) => c.panes.some((p) => p.id === id) || c.foot.some((p) => p.id === id))?.label;

const seated = columnsOf(feedOf(true));
check("1. C26 (green seat) is current, not C27", currentOf(seated)?.label === "C26", currentOf(seated)?.label);
check("1. a chat with no runBy stands under C26", under(seated, "free") === "C26", under(seated, "free"));
check("2. a chat run by C27 stays under C27", under(seated, "audit") === "C27", under(seated, "audit"));
const plain = columnsOf(feedOf(false));
check("3. no seat known: the highest number is current", currentOf(plain)?.label === "C27", currentOf(plain)?.label);
if (typeof readFeed === "function") {
  const read = readFeed({ coordinators: [{ id: "c", name: "C", chats: [{ id: "c26", name: "Coordinator 26", state: "working", kind: "coordinator", seat: "green" }] }] });
  check("4. the feed reader keeps seat", read?.coordinators[0]?.chats[0]?.seat === "green", JSON.stringify(read?.coordinators[0]?.chats[0] ?? null).slice(0, 200));
} else check("4. the feed reader keeps seat", false, "no readFeed export");
console.log(bad ? `\n${bad} failed` : "\nall passed");
process.exit(bad ? 1 : 0);

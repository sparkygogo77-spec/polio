/**
 * 🧺 SWEEPUP: the Helper's lanes reader (helper/server/lanes.ts).
 *  1. lanes.json and console-presses.json are parsed once while their time and size stay the same, and read again
 *     after any write; the kept feed is never changed by a read (the tries and answers are laid over a copy).
 *  2. A chat's steps and context come from the hooks' session file (agents/hooks/sessions, by hostId) before its row.
 *  3. usage.ts takes the live context from the session file too.
 * Scratch folders only.
 *
 *   node tests/sweepup-lanes.mjs
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { forgetKept, liveNumbersOf, readKept, readLanes } from "../helper/server/lanes.ts";
import { readUsage } from "../helper/server/usage.ts";

const root = mkdtempSync(join(tmpdir(), "sweepup-lanes-"));
try {
  const handovers = join(root, "handovers"), beats = join(root, "agents", "lanes"), sessions = join(root, "agents", "hooks", "sessions");
  for (const d of [handovers, beats, sessions, join(handovers, "open")]) mkdirSync(d, { recursive: true });
  const file = join(handovers, "lanes.json");
  const row = { id: "local_aaa", code: "TEST", state: "work", kind: "lane", steps: 3, contextTokens: 1000, contextPct: 1 };
  writeFileSync(file, JSON.stringify({ updated: "x", decisions: [], checks: [], iterations: [], coordinators: [{ id: "local_c", chats: [row] }] }));
  writeFileSync(join(handovers, "console-presses.json"), "[]");
  writeFileSync(join(handovers, "open", "test-try.json"), JSON.stringify([{ try: "press it", expect: "it moves" }]));

  // 1. parsed once per file state
  forgetKept();
  let parses = 0;
  const make = (t) => { parses++; return JSON.parse(t); };
  readKept(file, make); readKept(file, make);
  assert.equal(parses, 1, "a quiet file is parsed once");
  const t = new Date(Date.now() + 5000);
  writeFileSync(file, JSON.stringify({ updated: "y", decisions: [], checks: [], iterations: [], coordinators: [{ id: "local_c", chats: [row] }] }));
  utimesSync(file, t, t);
  assert.equal(readKept(file, make).updated, "y", "a written file is read again");
  assert.equal(parses, 2);
  forgetKept();
  const a = readLanes({ file, beats }), b = readLanes({ file, beats });
  assert.equal(a.feed.checks.length, 1, "the try line joins the checks");
  assert.equal(b.feed.checks.length, 1, "a second read does not add the tries twice (the kept feed is not changed)");
  console.log("ok  lanes.json kept by time and size, never changed by a read");

  // 2. live numbers from the session file
  writeFileSync(join(sessions, "s1.json"), JSON.stringify({ hostId: "local_aaa", steps: 40, contextTokens: 222000, contextPct: 55.5 }));
  const live = liveNumbersOf(sessions);
  assert.deepEqual({ ...live.get("local_aaa"), at: 0 }, { steps: 40, contextTokens: 222000, contextPct: 55.5, at: 0 });
  const c = readLanes({ file, beats });
  const chat = c.feed.coordinators[0].chats[0];
  assert.equal(chat.contextTokens, 222000, "the session file's context wins over the row's");
  assert.equal(chat.steps, 40);
  console.log("ok  live steps and context from hooks/sessions first");

  // 3. usage.ts too
  writeFileSync(join(handovers, "usage.json"), JSON.stringify({ updated: "z", chats: {} }));
  const u = readUsage(handovers);
  assert.equal(u.ok, true);
  assert.equal(u.chats.find((x) => x.id === "local_aaa")?.contextEnd, 222000, "usage reads the live context from the session file");
  console.log("ok  usage.ts takes the live context from hooks/sessions");
} finally {
  rmSync(root, { recursive: true, force: true });
}
console.log("sweepup-lanes: green");

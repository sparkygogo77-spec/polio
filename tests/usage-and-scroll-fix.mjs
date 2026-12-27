// Covers: src/features/agents/cpages/UsagePage.tsx, src/features/agents/cpages/Conversation.tsx, src/features/agents/coordpanel/CoordGroupChat.tsx
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { aggregateUsage, classifyModel, models, usageIndex } from "../src/features/agents/cpages/modelUsage.ts";
import { displayChatTitle, isRawChatId } from "../src/features/agents/desktopTitle.ts";
import { cardFacts } from "../src/features/usage/cardFacts.ts";

const read = file => readFileSync(new URL("../src/features/agents/" + file + ".tsx", import.meta.url), "utf8");
const page = read("cpages/UsagePage");
// Run the page helper with its real imports without loading the React tree.
const source = page.match(/export (function mergeUsageChats[^]*?\n\})/)[1];
const merge = Function("models", "classifyModel", "cardFacts", "displayChatTitle", "isRawChatId", stripTypeScriptTypes(source) + "\nreturn mergeUsageChats;")(models, classifyModel, cardFacts, displayChatTitle, isRawChatId);
const neon = { id: "antigravity-neon-1", label: "My Neon", emoji: "N", colour: "green" };
const raw = {
  chats: [{ id: neon.id, tokens: 100 },
    { id: "helium-a", sessionName: "First run", tokens: 200, turns: 2, out: 40 },
    { id: "helium-b", effort: "high", tokens: 300, turns: 3, out: 60 }],
  codex: { sessions: [{ id: "astra-a", tokens: 400, turns: 4, out: 80 },
    { id: "astra-b", tokens: 0, turns: 5, out: 100 }] },
  astraLog: { runs: [{ id: "astra-b", effort: "high", tokens: 500, contextPct: 67 }] },
  providers: [{ id: "codex", weeklyPct: 32 }],
};
const now = Date.now();
const all = merge([neon], usageIndex(raw), {}, now);
assert.equal(all.length, 5);
assert.deepEqual(all[0].c, neon);
assert.equal(all[1].c.label, "First run");
assert.equal(all[2].c.label, "helium-b");
const data = aggregateUsage(all.map(r => r.session), now, raw.providers);
assert.equal(data.total, 1500);
for (const [key, turns] of [["heliumMed", 2], ["heliumHigh", 3], ["medium", 4], ["high", 5]]) {
  const row = data.rows.find(r => r.key === key);
  assert.deepEqual([row.total, row.turns, row.outputShare, row.share], [100 * turns, turns, 20, 10000 * turns / 1500]);
  if (key === "high") assert.deepEqual([row.average, row.weekly], [67, 32]);
}
assert.match(page, /const all = mergeUsageChats\(chats, index, byId, now\)/);
assert.match(page, /aggregateUsage\(all\.map\(r => r\.session\)/);

const notes = read("cpages/Conversation");
const group = read("coordpanel/CoordGroupChat");
for (const [view, marker] of [[notes, "data-notes-conversation"], [group, "data-coord-groupchat"]]) {
  const section = view.split("\n").find(line => line.includes("<section ") && line.includes(marker));
  const feed = view.split("\n").find(line => line.includes('overflowY: "auto"') && line.includes("overscrollBehavior") && line.includes('aria-label="Messages'));
  for (const line of [section, feed]) assert.match(line, /onWheel=\{\(e\) => e\.stopPropagation\(\)\}/);
  assert.ok(feed.includes('overscrollBehavior: "contain"') && feed.includes('touchAction: "pan-y"'));
  if (view === notes) {
    /* Since the compact mode (C120) both views fill the panel they stand in: the section never outgrows it, the feed inside scrolls. */
    assert.ok(section.includes('flex: "1 1 auto", minHeight: 0, height: "100%", maxHeight: "100%", overflow:"hidden"'));
    assert.ok(feed.includes("ref={pane}") && feed.includes('flex: "1 1 0%", minHeight: 0'));
  } else assert.ok(feed.includes('maxHeight: "min(56dvh, 460px)"') && feed.includes('flex: "1 1 0%", minHeight: 0'));
}
assert.match(notes, /const newestId=shown\.at\(-1\)\?\.rows\.at\(-1\)\?\.id/);
assert.match(notes, /if\(el&&stick\.current\)el\.scrollTop=el\.scrollHeight;\s*\},\[newestId\]\)/);
console.log("PASS indexed usage, wheel containment and sticky scrolling only on newest message changes");

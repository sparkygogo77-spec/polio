// Covers: src/features/agents/graph/tokenLay.ts, src/features/agents/graph/useTokens.ts, src/features/agents/cpages/modelUsage.ts, src/features/agents/cpages/UsagePage.tsx, src/features/agents/cpages/AllInOneCoordPanel.tsx, src/features/agents/coordpanel/UsageStrip.tsx
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cleanChat, lay } from "../src/features/agents/graph/tokenLay.ts";
import { clockOf, linesOf } from "../src/features/usage/live/liveMath.ts";
import { aggregateUsage, isRunning, recentUsage } from "../src/features/agents/cpages/modelUsage.ts";
import { compactModels } from "../src/features/agents/coordpanel/usageTop.ts";

const step = (at, tokens) => ({ at, tokens, turn: 1, kind: "tool", what: "read", out: 0 });
const neon = { id: "neon", label: "Neon", turns: [], total: NaN, steps: [
  step(300, 8), step(100, 4), step(100, 4), step(100, 3), step(150, -4),
  step(180, Infinity), step(200, NaN), step(NaN, 9), step(Infinity, 2),
] };
const clean = cleanChat(neon);
assert.equal(clean.total, 15);
assert.deepEqual(clean, cleanChat({ ...neon, steps: neon.steps.toReversed() }));
for (const steps of [neon.steps, [step(300, 1), step(300, 1)], [step(0, NaN)], []]) {
  const chat = { ...neon, steps };
  const graph = lay([chat], 320, 100, steps.length ? 300 : NaN);
  assert.ok(graph.t1 > graph.t0);
  const points = graph.lines[0].pts;
  assert.equal(points.length, cleanChat(chat).steps.length);
  for (const [i, p] of points.entries()) {
    assert.ok(p.x >= 0 && p.x <= 320 && p.y >= 0 && p.y <= 100 && Number.isFinite(p.cum));
    if (i) assert.ok(p.x >= points[i - 1].x && p.y <= points[i - 1].y);
  }
  if (!points.length) continue;
  const chats = [cleanChat(chat)];
  const clock = clockOf(chats, 300);
  assert.ok(clock.end > 0);
  const line = linesOf(chats, clock, 300)[0];
  assert.equal(line.total, graph.total);
  assert.ok(line.pts.every(p => Number.isFinite(p.u) && Number.isFinite(p.cum)));
}

const families = ["Neon", "Helium Med", "Helium High", "Astra Med", "Astra High", "Opus", "Fable"];
const lanes = Array.from({ length: 119 }, (_, i) => ({
  id: "lane-" + i, model: families[i % 7], tokens: i + 1, state: i % 2 ? "working" : "busy",
}));
const seen = new Map();
const initial = recentUsage({}, { chats: lanes }, seen, 0);
const partial = recentUsage(initial, { chats: { "lane-0": { tokens: 9 } } }, seen, 4000);
assert.equal(partial.chats.length, lanes.length);
assert.ok(partial.chats.every(c => isRunning(c)));
const rows = compactModels(aggregateUsage(partial.chats, 4000).rows);
assert.deepEqual(rows.map(r => r.key), ["neon", "heliumMed", "heliumHigh", "medium", "high", "opus", "fable"]);
assert.ok(rows.every(r => r.active === 17));
assert.equal(recentUsage(partial, { chats: [] }, seen, 16000).chats.length, 1);

const source = file => readFileSync(new URL("../src/features/agents/" + file, import.meta.url), "utf8");
const panel = source("cpages/AllInOneCoordPanel.tsx");
assert.doesNotMatch(panel, /\.slice\(0,\s*(12|14)\)/);
for (const list of ["activeNow", "filteredChats"]) assert.ok(panel.includes("items={" + list + "}"));
assert.match(source("cpages/UsagePage.tsx"), /VirtualList .*items=\{rows\}/);
/* The opened strip wraps its rows, so it has a height limit and scrolls down only. */
assert.match(source("coordpanel/UsageStrip.tsx"), /className="[^"]*max-h-\[[^"]*flex-wrap[^"]*overflow-y-auto[^"]*\[overflow-wrap:anywhere\]/);
assert.match(source("graph/useTokens.ts"), /\.map\(cleanChat\)/);
console.log("PASS finite Neon graph, stable partial refresh, all seven families and 119 lanes");

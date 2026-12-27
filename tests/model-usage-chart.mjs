// Covers: src/features/agents/cpages/modelUsage.ts, src/features/agents/coordpanel/usageTop.ts
// node --import ./tests/lib/ts-resolve.mjs tests/model-usage-chart.mjs
import assert from "node:assert/strict";
import { aggregateUsage, classifyModel, matchesFilter, usageIndex } from "../src/features/agents/cpages/modelUsage.ts";
import { compactModels, usageTop } from "../src/features/agents/coordpanel/usageTop.ts";

for (const [chat, expected] of [
  [{ id: "antigravity-neon-1" }, "neon"], [{ id: "neon:alpha" }, "neon"],
  [{ model: "Gemini Neon" }, "neon"], [{ model: "GPT-6.3 Astra", effort: "medium" }, "medium"],
  [{ model: "gpt-6.3", effort: "HIGH" }, "high"], [{ model: "Codex Astra High" }, "high"],
  [{ model: "Claude Opus 5.5" }, "opus"], [{ model: "Claude Fable" }, "fable"],
  [{ model: "claude-sonnet-4" }, "fable"], [{ id: "codex:x" }, "medium"],
  [null, "other"], [undefined, "other"], [{ model: 12, id: {}, effort: [] }, "other"],
]) assert.equal(classifyModel(chat), expected);

const now = 2_000_000;
const index = usageIndex({
  chats: [{ id: "a", effort: "high", tokens: 20 }, { id: null }],
  codex: { sessions: [{ id: "a", model: "GPT-6.3", tokens: 200, contextPct: 50 }] },
});
assert.equal(index.size, 1);
assert.equal(classifyModel(index.get("a")), "high");
const { total, rows } = aggregateUsage([
  ...index.values(),
  { id: "neon:a", input: 200, cached: 100, out: 100, turns: 3, state: "work", contextPct: 20 },
  { id: "neon:b", total: 100, out: 25, turns: [{}], state: "done", contextPct: 60 },
  { id: "neon:c", state: "rest" },
  { model: "Codex", tokens: 100, live: true },
  { model: "Opus", steps: [{ at: now - 600000, tokens: 40, out: 10 }, { at: now, tokens: 60, out: 5 }] },
  { model: "Sonnet", total: 100, contextEnd: 40, contextWindow: 200, contextPeak: 180 },
  null, undefined, { model: null, total: NaN },
], now, [null, { id: "codex", weeklyPct: 42 }, { id: "opus", weeklyPct: 0 }]);
const get = key => rows.find(r => r.key === key);
assert.equal(total, 1000);
assert.equal(rows.reduce((sum, r) => sum + r.share, 0), 100);
const n = get("neon");
assert.deepEqual([n.total, n.input, n.out, n.outputShare, n.share], [500, 375, 125, 25, 50]);
assert.deepEqual([n.active, n.idle, n.returned, n.perTurn, n.perActive], [1, 1, 1, 125, 500]);
assert.deepEqual([n.average, n.peak, n.weekly], [40, 60, null]);
assert.deepEqual([get("fable").average, get("fable").peak], [20, 90]);
assert.deepEqual([get("opus").recent, get("opus").out, get("opus").weekly], [60, 15, 0]);
assert.deepEqual([get("medium").weekly, get("high").weekly, get("high").outputShare], [42, 42, null]);
const keys = filter => rows.filter(r => matchesFilter(r.key, filter)).map(r => r.key);
assert.deepEqual(keys("Astra"), ["medium", "high"]);
assert.deepEqual(keys("Fable"), ["fable"]);
/* Helium has three rows of its own (Low, Med, High) since it joined; empty here, so they count nothing twice. */
assert.deepEqual(keys("All"), ["neon", "heliumLow", "heliumMed", "heliumHigh", "medium", "high", "opus", "fable", "other"]);
assert.deepEqual(keys("Helium").map(k => [get(k).total, get(k).active + get(k).idle + get(k).returned]), [[0, 0], [0, 0], [0, 0]]);
assert.equal(rows.reduce((sum, r) => sum + r.active + r.idle + r.returned, 0), 8, "each of the eight chats is in one row");
assert.equal(compactModels(aggregateUsage([], now).rows).length, 0);
assert.equal(usageTop({ windows: [null, { label: {}, pct: 23 }] }, null, now), null);
console.log("PASS model families, totals, shares, rates, status, context, quotas and filters");

// Covers: src/features/agents/cpages/modelUsage.ts
import assert from "node:assert/strict";
import { aggregateUsage, classifyModel, filters, matchesFilter } from "../src/features/agents/cpages/modelUsage.ts";

for (const [session, expected] of [
  [{ model: "Gemini Helium (High)" }, "heliumHigh"],
  [{ model: "gemini-helium-high" }, "heliumHigh"],
  [{ id: "helium-cruise", model: "Gemini Helium", effort: "medium" }, "heliumMed"],
  [{ model: "Gemini Helium (High)", effort: "medium" }, "heliumMed"],
  [{ id: "helium-cruise", model: "Gemini" }, "heliumMed"],
  [{ id: "helium_1", effort: "xhigh" }, "heliumHigh"],
  [{ id: "helium:2", effort: "high" }, "heliumHigh"],
  [{ id: "antigravity-neon-1" }, "neon"],
  [{ model: "Gemini 4 Neon" }, "neon"],
  [{ model: "Gemini" }, "neon"],
  [{ model: "Astra (Med)" }, "medium"],
  [{ model: "Astra (High)" }, "high"],
  [{ model: "Opus" }, "opus"],
  [{ model: "Fable" }, "fable"],
  [null, "other"],
]) {
  assert.equal(classifyModel(session), expected, JSON.stringify(session));
}

assert.deepEqual(filters, ["All", "Neon", "Helium", "Astra", "Opus", "Fable"]);
for (const family of ["heliumMed", "heliumHigh"]) {
  assert.deepEqual(filters.filter(filter => matchesFilter(family, filter)), ["All", "Helium"]);
}

const { total, rows } = aggregateUsage([
  { model: "Gemini Helium", tokens: 100, out: 12, turns: 3, state: "active", contextPct: 40 },
  { id: "helium-2", tokens: 50, out: 8, turns: 2, state: "returned", contextPct: 60 },
  { model: "Gemini Helium (High)", tokens: 200, out: 33, turns: 4, state: "active", contextPct: 70 },
  { id: "helium-4", effort: "high", tokens: 80, out: 7, turns: 3, state: "returned", contextPct: 20 },
  { model: "Gemini 4 Neon", tokens: 300, out: 55 },
  { model: "Astra (Med)", tokens: 400, out: 66 },
  { model: "Astra (High)", tokens: 500, out: 77 },
], 1_800_000_000_000);

assert.equal(total, 1630);
const byKey = Object.fromEntries(rows.map(row => [row.key, row]));
for (const [key, expected] of Object.entries({
  heliumMed: { total: 150, out: 20, turns: 5, active: 1, returned: 1, average: 50, peak: 60 },
  heliumHigh: { total: 280, out: 40, turns: 7, active: 1, returned: 1, average: 45, peak: 70 },
  neon: { total: 300, out: 55 },
  medium: { total: 400, out: 66 },
  high: { total: 500, out: 77 },
})) {
  for (const [field, value] of Object.entries(expected)) {
    assert.equal(byKey[key][field], value, `${key}.${field}`);
  }
}
console.log("ok  Helium usage classification, filters and totals");

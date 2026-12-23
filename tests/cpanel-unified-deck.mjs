// Covers: tokenCostModel.ts, swarmStackModel.ts, modelUsage.ts (C123 Unified Stacked Group Chat + Token & Relative Cost)
import assert from "node:assert/strict";
import "./lib/ts-resolve.mjs";

const cost = await import("../src/features/agents/coordpanel/tokenCostModel.ts");
const stack = await import("../src/features/agents/coordpanel/swarmStackModel.ts");
const usage = await import("../src/features/agents/cpages/modelUsage.ts");

let passed = 0;
const ok = (name, fn) => { fn(); passed++; console.log("  ✓ " + name); };
const at = (min) => new Date(Date.UTC(2026, 11, 23, 19, min)).toISOString();

console.log("C123 Unified Stacked Group Chat & Token Cost Engine");

ok("relativeCostWeight scales by both model tier and effort (Neon High = ~1.0x)", () => {
  const neonHigh = cost.relativeCostWeight("neon", "high");
  const heliumLow = cost.relativeCostWeight("helium", "low");
  const heliumMed = cost.relativeCostWeight("helium", "med");
  const heliumHigh = cost.relativeCostWeight("helium", "high");
  const opusLow = cost.relativeCostWeight("opus", "low");
  const opusHigh = cost.relativeCostWeight("opus", "high");
  const astraMed = cost.relativeCostWeight("astra", "med");
  assert.ok(Math.abs(neonHigh - 1.0) <= 0.02, `expected Neon High ≈ 1.0, got ${neonHigh}`);
  assert.ok(heliumLow < heliumMed && heliumMed < heliumHigh);
  assert.ok(heliumLow < neonHigh && neonHigh < opusLow && opusLow < opusHigh);
  assert.ok(astraMed > heliumHigh && astraMed < opusLow);
});

ok("estimateTokenCost handles measured Claude cost AND token-only Helium/Neon/Astra runs", () => {
  const measured = cost.estimateTokenCost({
    id: "local_1",
    model: "claude-opus-5-6",
    effort: "low",
    tokens: { total: 1_000_000, input: 1000, cacheRead: 900_000, cacheWrite: 80_000, output: 19_000 },
    cost: { total: 1.42 },
  });
  assert.equal(measured.measured, true);
  assert.equal(measured.usd, 1.42);
  assert.equal(measured.modelKey, "opus");
  assert.equal(measured.effort, "low");

  const heliumLow = cost.estimateTokenCost({
    id: "helium-swarm-1",
    model: "Gemini Helium (Low)",
    effort: "low",
    tokens: { total: 150_000, input: 20_000, cacheRead: 125_000, output: 5_000 },
  });
  assert.equal(heliumLow.measured, false);
  assert.equal(heliumLow.modelKey, "helium");
  assert.equal(heliumLow.effort, "low");
  assert.ok(heliumLow.usd > 0 && heliumLow.usd < 0.05);

  const astra = cost.estimateTokenCost({
    id: "astra-run-1",
    model: "Astra",
    effort: "medium",
    tokens: 500_000,
  });
  assert.equal(astra.modelKey, "astra");
  assert.equal(astra.effort, "med");
  assert.ok(astra.usd > 0);

  const fable = cost.estimateTokenCost({
    id: "local_f1",
    model: "claude-fable-5-2",
    effort: "medium",
    tokens: 1_000_000,
  });
  assert.equal(fable.modelKey, "fable", "claude-fable-5-2 must classify as fable, not opus");
});

ok("summarizeTokenCosts separates model × effort buckets and computes spend shares", () => {
  const ledger = cost.summarizeTokenCosts([
    { id: "h1", model: "Gemini Helium", effort: "low", tokens: 100_000, state: "running" },
    { id: "h2", model: "Gemini Helium", effort: "low", tokens: 120_000, state: "running" },
    { id: "h3", model: "Gemini Helium", effort: "high", tokens: 300_000, state: "done" },
    { id: "n1", model: "Gemini 4 Neon", effort: "high", tokens: 2_000_000, state: "running" },
    { id: "o1", model: "Opus 5.6", effort: "low", tokens: 400_000, cost: 0.9, state: "done" },
    { id: "a1", model: "Astra", effort: "medium", tokens: 250_000, state: "done" },
  ]);
  assert.equal(ledger.totalRuns, 6);
  assert.equal(ledger.activeRuns, 3);
  assert.equal(ledger.totalTokens, 3_170_000);
  const keys = ledger.buckets.map((b) => b.key);
  assert.ok(keys.includes("helium:low"));
  assert.ok(keys.includes("helium:high"));
  assert.ok(keys.includes("neon:high"));
  assert.ok(keys.includes("opus:low"));
  assert.ok(keys.includes("astra:med"));
  assert.ok(ledger.heliumVsOpusHighRatio > 15, "Helium Low should be >15x cheaper than Opus High");
});

ok("cleanStatusText preserves coordinator numbers (C120-C123), ordinals (3rd), and Half 1", () => {
  const cleaned = stack.cleanStatusText("⚡ Neon Lynx (C122, Coord C · High) online as 3rd coordinator, acknowledging C120 Neon Jet (Half 1 + C-Panel Compact)");
  assert.ok(cleaned.includes("C122"), cleaned);
  assert.ok(cleaned.includes("3rd"), cleaned);
  assert.ok(cleaned.includes("C120"), cleaned);
  assert.ok(cleaned.includes("Half 1"), cleaned);
});

ok("buildUnifiedStacks stacks swarms, waves, turns, and rolls up status/tokens/costs/diffs/docs", () => {
  const messages = [
    {
      id: "m1",
      at: at(1),
      fromId: "neon",
      text: "C120_CPANEL Wave 1 started for compact shell",
      effort: "high",
      tokens: 80_000,
      refs: [{ kind: "doc", id: "handovers/open/brief-c120.md", label: "Brief C120" }],
    },
    {
      id: "m2",
      at: at(3),
      fromId: "opus",
      model: "Opus 5.6",
      effort: "low",
      text: "Done: C120_CPANEL shell compact mode shipped in src/features/agents/AgentsLeft.tsx",
      tokens: 140_000,
      stats: { status: "live", added: 180, removed: 24, files: 3 },
    },
    {
      id: "m3",
      at: at(4),
      fromId: "neon",
      text: "C123 Mist acknowledging C120 Jet, C121 Kite, and C122 Lynx",
      tokens: 50_000,
    },
    {
      id: "m4",
      at: at(5),
      fromId: "neon",
      text: "C123 Mist verified Tailscale 47822 HTTP 200",
      tokens: 40_000,
    },
  ];
  const panes = [
    {
      id: "sw1",
      code: "SWARM_SHELL",
      name: "Builder Shell Auditor",
      coordinator: "C123 Mist",
      model: "Gemini Helium (Low)",
      effort: "low",
      state: "work",
      tokens: 45_000,
      tasks: [{ title: "Inspect top bar", done: true }, { title: "Check narrow viewport", done: false }],
    },
    {
      id: "sw2",
      code: "SWARM_SANDBOX",
      name: "3D Sandbox Auditor",
      coordinator: "C123 Mist",
      model: "Gemini Helium (Low)",
      effort: "low",
      state: "done",
      tokens: 55_000,
      tasks: [{ title: "Verify WebGL", done: true }],
    },
  ];
  const stacks = stack.buildUnifiedStacks(messages, panes);
  const swarmStack = stacks.find((s) => s.kind === "swarm");
  const waveStack = stacks.find((s) => s.kind === "wave");
  const turnStack = stacks.find((s) => s.kind === "turn");

  assert.ok(swarmStack, "expected swarm stack");
  assert.equal(swarmStack.counts.total, 2);
  assert.equal(swarmStack.counts.running, 1);
  assert.equal(swarmStack.counts.live, 1);
  assert.equal(swarmStack.tokens, 100_000);
  assert.equal(swarmStack.tasksDone, 2);
  assert.equal(swarmStack.tasksTotal, 3);
  assert.equal(swarmStack.modelPills[0].modelKey, "helium");
  assert.equal(swarmStack.modelPills[0].effort, "low");

  assert.ok(waveStack, "expected C120 wave stack");
  assert.equal(waveStack.counts.total, 2);
  assert.equal(waveStack.added, 180);
  assert.equal(waveStack.removed, 24);
  assert.equal(waveStack.docsCount, 1);

  assert.ok(turnStack, "expected C123 turn stack");
  assert.equal(turnStack.counts.total, 2);
  assert.equal(turnStack.tokens, 90_000);
});

ok("modelUsage classifies Helium Low AND short Opus/Fable codes (O5.6M, F5.2) out of Other", () => {
  assert.equal(usage.classifyModel({ model: "Gemini Helium (Low)" }), "heliumLow");
  assert.equal(usage.classifyModel({ id: "helium-swarm-1", effort: "low" }), "heliumLow");
  assert.equal(usage.classifyModel({ model: "O5.6M" }), "opus");
  assert.equal(usage.classifyModel({ model: "O5.5H" }), "opus");
  assert.equal(usage.classifyModel({ model: "F5.2" }), "fable");
  assert.equal(usage.classifyModel({ model: "S5.6M" }), "fable");
  assert.ok(usage.matchesFilter("heliumLow", "Helium"));
});

console.log(`ALL ${passed} C123 unified group chat & token cost tests passed!`);

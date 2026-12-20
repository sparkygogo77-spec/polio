// node --import ./tests/lib/ts-resolve.mjs tests/tokens-neon.mjs
// Covers: helper/feeds/tokens.ts (Neon transcript + update_steps dotted tasklist + Astra liveFeed telemetry)
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { foldNeonTranscript, readTokens } from "../helper/feeds/tokens.ts";

const dir = mkdtempSync(join(tmpdir(), "tokens-neon-"));
try {
  // 1. Antigravity Neon transcript with real token counts + update_steps dotted tasklist
  const brain = join(dir, "brain", "conv-1", ".system_generated", "logs");
  mkdirSync(brain, { recursive: true });
  const tFile = join(brain, "transcript.jsonl");
  const nowIso = new Date().toISOString();
  writeFileSync(tFile, [
    JSON.stringify({ type: "USER_INPUT", created_at: nowIso, content: "<USER_REQUEST>Adopt Claude widgets</USER_REQUEST>" }),
    JSON.stringify({
      type: "PLANNER_RESPONSE", created_at: nowIso, input_tokens: 4200, cache_read_tokens: 18000, output_tokens: 650,
      thinking: "Wiring live usage and dotted tasklists",
      tool_calls: [{ name: "update_steps", arguments: JSON.stringify({ steps: [{ title: "Clear low models", status: "done" }, { title: "Launch 4 Astra lanes", status: "in_progress" }, { title: "Push live", status: "pending" }] }) }],
    }),
  ].join("\n"), "utf8");

  const folded = foldNeonTranscript(tFile, "antigravity-neon-1");
  assert.ok(folded, "foldNeonTranscript returns TokenChat");
  assert.equal(folded.total, 4200 + 18000 + 650);
  assert.equal(folded.out, 650);
  assert.equal(folded.plan?.items.length, 3);
  assert.equal(folded.plan?.items[0]?.status, "completed");
  assert.equal(folded.plan?.items[1]?.status, "in_progress");
  assert.equal(folded.plan?.done, false);

  // 2. Astra lane liveFeed session in agents/hooks/sessions/neon-TREERIP.json
  const pleo = join(dir, "pleo");
  const sessions = join(pleo, "agents", "hooks", "sessions");
  mkdirSync(sessions, { recursive: true });
  const now = Date.now();
  writeFileSync(join(sessions, "neon-TREERIP.json"), JSON.stringify({
    hostId: "neon:TREERIP",
    session_id: "neon-TREERIP",
    lastSeen: new Date(now).toISOString(),
    steps: 4,
    contextTokens: 28000,
    contextPct: 11,
    liveFeed: {
      id: "neon:TREERIP",
      at: now,
      total: 28000,
      out: 1400,
      turns: [{ n: 1, at: now - 5000, by: "J", tokens: 28000, steps: 2 }],
      steps: [{ at: now - 5000, tokens: 12000, out: 400, kind: "think", what: "Reading brief", turn: 1 }, { at: now, tokens: 16000, out: 1000, kind: "tool", what: "Writing treePhysics.ts", turn: 1 }],
      plan: { at: now, done: false, items: [{ content: "Read brief", status: "completed" }, { content: "Implement code", status: "in_progress" }] },
      live: { said: "Writing treePhysics.ts", saidAt: now, doing: "Writing treePhysics.ts", doingAt: now, turnAt: now - 5000, busy: true },
    },
  }), "utf8");

  process.env.NEON_BRAIN_DIR = join(dir, "brain");
  const feed = readTokens({ pleo, projects: join(dir, "projects") }, now);
  assert.equal(feed.ok, true);
  if (feed.ok) {
    const ids = feed.chats.map(c => c.id);
    assert.ok(ids.includes("antigravity-neon-1"), "readTokens surfaces antigravity-neon-1");
    assert.ok(ids.includes("neon:TREERIP"), "readTokens surfaces neon:TREERIP Astra lane");
    const astra = feed.chats.find(c => c.id === "neon:TREERIP");
    assert.equal(astra?.plan?.items.length, 2);
  }
  console.log("ok  Neon transcripts (tokens + update_steps tasklist dots) and Astra liveFeed surface in readTokens()");
} finally {
  delete process.env.NEON_BRAIN_DIR;
  rmSync(dir, { recursive: true, force: true });
}

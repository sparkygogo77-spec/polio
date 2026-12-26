/**
 * C-Panel Desktop App Chat Titles Sync — Comprehensive Headless Test Suite
 * J verbatim: "I need my chats in the cpanel to match the names of the ones in the desktop apps amongst all 3 models"
 *
 * Run: node tests/cpanel-desktop-titles.mjs
 * Covers:
 *   - src/features/agents/desktopTitle.ts
 *   - helper/server/desktopTitles.ts
 *   - helper/server/codexUsage.ts
 *   - helper/server/agentChats.ts
 *   - helper/server/usage.ts
 *   - helper/server/lanes.ts
 *   - helper/server/groupchat.ts
 *   - src/features/agents/lanes.ts, manager.ts, cpages/modelUsage.ts, graphs/model.ts
 *   - src/features/agents/coordpanel/senderName.ts, groupChatModel.ts, swarmStackModel.ts, allChats.ts
 *   - src/features/agents/cpages/agentchats/rules.ts
 *   - UI truncation & tooltip wiring across C-Panel views
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import "./lib/ts-resolve.mjs";

const dt = await import("../src/features/agents/desktopTitle.ts");
const srvTitles = await import("../helper/server/desktopTitles.ts");
const codexUsage = await import("../helper/server/codexUsage.ts");
const agentChats = await import("../helper/server/agentChats.ts");
const usageMod = await import("../helper/server/usage.ts");
const lanesSrv = await import("../helper/server/lanes.ts");
const gcSrv = await import("../helper/server/groupchat.ts");
const lanesUi = await import("../src/features/agents/lanes.ts");
const manager = await import("../src/features/agents/manager.ts");
const modelUsage = await import("../src/features/agents/cpages/modelUsage.ts");
const graphsModel = await import("../src/features/agents/graphs/model.ts");
const senderMod = await import("../src/features/agents/coordpanel/senderName.ts");
const gcModel = await import("../src/features/agents/coordpanel/groupChatModel.ts");
const stackMod = await import("../src/features/agents/coordpanel/swarmStackModel.ts");
const allChatsMod = await import("../src/features/agents/coordpanel/allChats.ts");
const rulesMod = await import("../src/features/agents/cpages/agentchats/rules.ts");

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`  ok  ${name}`);
}

const tmpRoot = mkdtempSync(join(tmpdir(), "cpanel-desktop-titles-"));

function createSqliteDb(file, statements) {
  const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
  const db = new DatabaseSync(file);
  try {
    for (const sql of statements) db.exec(sql);
  } finally {
    db.close();
  }
}

try {
  /* ========================================================================
   * 1. Pure display-title rules, synthetic detection, Unicode/emoji safety
   * ======================================================================== */
  await test("synthetic & raw id detection rejects placeholders while accepting exact desktop titles", () => {
    for (const bad of [
      "",
      "   ",
      "New Chat",
      "new conversation",
      "Untitled chat",
      "A chat with no name",
      "Astra Worker · 1a2b3c",
      "Codex · deadbeef",
      "🎈 Helium (high) · 22565f27",
      "⚡ Neon (medium) · 32635bae",
      "Opus",
      "Claude",
      "Astra",
      "Codex",
      "Neon",
      "Helium",
      "local_b0a24dfe-d173-46cd-b4cc-e0e6eb3c5dce",
      "89d30697-6e00-4aae-8803-e3faa1263436",
      "antigravity:89d30697-6e00-4aae-8803-e3faa1263436",
      "cli_11111111-2222-4333-8444-555555555555",
      "helium-22565f27",
      "neon-worker-32635bae",
    ]) {
      assert.equal(dt.isRealDesktopTitle(bad), false, `expected synthetic/raw rejected: ${bad}`);
    }
    for (const good of [
      "⚡ Neon Bolt (C190) — Relay: ads_guns_perf",
      "8 🚪 C129DOOR: Lets the panel read every chat",
      "⚔️ Fix Bow Physics & Recoil 🎯",
      "🚀✨ 日本語 & Café — Gunplay 🔥",
      "Coordinator prompt setup",
      "Opus 5.6 Low Mod Hub Review",
    ]) {
      assert.equal(dt.isRealDesktopTitle(good), true, `expected real desktop title accepted: ${good}`);
    }
  });

  await test("displayChatTitle precedence: manual namedAt > desktopTitle > real name/title > code > synthetic > id", () => {
    assert.equal(
      dt.displayChatTitle({
        id: "local_1",
        code: "C129DOOR",
        name: "Opus",
        title: "Old title",
        desktopTitle: "8 🚪 C129DOOR: Lets the panel read every chat",
      }),
      "8 🚪 C129DOOR: Lets the panel read every chat",
    );
    assert.equal(
      dt.displayChatTitle({
        id: "local_1",
        code: "MY_RENAME",
        name: "MY_RENAME",
        desktopTitle: "8 🚪 C129DOOR: Lets the panel read every chat",
        namedAt: "2026-12-25T10:00:00Z",
      }),
      "MY_RENAME",
      "manual rename by J (namedAt) wins over desktop title",
    );
    assert.equal(
      dt.displayChatTitle({
        id: "codex:019a",
        code: "ASTRA_FIX",
        name: "Astra Worker · 1a2b3c",
        desktopTitle: "",
      }),
      "ASTRA_FIX",
      "code beats synthetic fallback when no desktop title exists",
    );
    assert.equal(
      dt.displayChatTitle({
        id: "codex:019a",
        code: "",
        name: "Astra Worker · 1a2b3c",
      }),
      "Astra Worker · 1a2b3c",
      "synthetic fallback only used when truly no desktop title or code exists",
    );
  });

  await test("withSingleEmoji & secondaryCodeBadge preserve UTF-8/emoji cleanly without double icons", () => {
    assert.equal(dt.withSingleEmoji("⚡", "⚡ Neon Bolt (C190)"), "⚡ Neon Bolt (C190)");
    assert.equal(dt.withSingleEmoji("⚡", "🔥 Custom Fire Title"), "🔥 Custom Fire Title");
    assert.equal(dt.withSingleEmoji("🧭", "Relay: biomes_moon_ui"), "🧭 Relay: biomes_moon_ui");
    assert.equal(dt.withSingleEmoji("", "🚀 Launch Check"), "🚀 Launch Check");
    assert.equal(dt.secondaryCodeBadge("⚡ Neon Bolt (C190) — Relay", "C190"), "");
    assert.equal(dt.secondaryCodeBadge("Relay: ads_guns_perf", "C190"), "C190");
    assert.equal(dt.secondaryCodeBadge("C190", "C190"), "");
  });

  /* ========================================================================
   * 2. Protobuf .pbtxt unescaping, Unicode surrogate-pair safety, key masking
   * ======================================================================== */
  await test("parsePbtxtTitle & unescapePbtxtString decode raw UTF-8, octal bytes, hex, quotes & ignore side questions", () => {
    const pbRaw = [
      'side_question_titles:"Should not match"',
      'title:"⚡ Neon Bolt (C190) — \\"ADS\\" & 日本語 🚀"',
      "last_user_view_time:{seconds:1798255121 nanos:123}",
    ].join("\n");
    assert.equal(srvTitles.parsePbtxtTitle(pbRaw), '⚡ Neon Bolt (C190) — "ADS" & 日本語 🚀');
    assert.equal(srvTitles.parsePbtxtViewTimeMs(pbRaw), 1798255121000);

    // Octal UTF-8 for ⚡ (\342\232\241) and 🚀 (\360\237\232\200)
    const pbOctal = 'title:"\\342\\232\\241 Octal Emoji \\360\\237\\232\\200 Café"';
    assert.equal(srvTitles.parsePbtxtTitle(pbOctal), "⚡ Octal Emoji 🚀 Café");

    // Hex UTF-8 for ⚡ (\xE2\x9A\xA1)
    const pbHex = 'title:"\\xE2\\x9A\\xA1 Hex Emoji"';
    assert.equal(srvTitles.parsePbtxtTitle(pbHex), "⚡ Hex Emoji");

    // Secret masking preserves surrounding UTF-8 title
    assert.equal(
      srvTitles.safeDesktopTitle("🔑 Fix key sk-supersecret1234567890 in auth"),
      "🔑 Fix key ••• in auth",
    );

    // Surrogate-pair-safe clipping never emits unpaired UTF-16 surrogates
    const longEmoji = "🚀🔥⚡".repeat(120);
    const clipped = srvTitles.clipCodePoints(longEmoji, 50);
    assert.equal(Array.from(clipped).length, 50);
    assert.ok(clipped.endsWith("…"));
    let hasBrokenSurrogate = false;
    for (let i = 0; i < clipped.length; i++) {
      const code = clipped.charCodeAt(i);
      if (code >= 0xd800 && code <= 0xdbff) {
        const next = clipped.charCodeAt(i + 1);
        if (!(next >= 0xdc00 && next <= 0xdfff)) hasBrokenSurrogate = true;
        i++;
      } else if (code >= 0xdc00 && code <= 0xdfff) {
        hasBrokenSurrogate = true;
      }
    }
    assert.equal(hasBrokenSurrogate, false, "clipCodePoints must never split surrogate pairs");
  });

  /* ========================================================================
   * 3. Build isolated 3-model Desktop App fixture on disk (Antigravity + Claude + Codex)
   * ======================================================================== */
  const now = Date.now();
  const nowSec = Math.floor(now / 1000);
  const nowIso = new Date(now - 30_000).toISOString();

  const agyAnnDir = join(tmpRoot, "agy", "annotations");
  const agyDbFile = join(tmpRoot, "agy", "conversation_summaries.db");
  const claudeDeskA = join(tmpRoot, "claude-roaming", "org1", "proj1");
  const claudeDeskB = join(tmpRoot, "claude-msix", "org1", "proj1");
  const claudeProjDir = join(tmpRoot, "claude-projects", "workspace");
  const codexHome = join(tmpRoot, "codex");
  const codexSessionsDir = join(codexHome, "sessions", "2026", "12", "25");
  const codexIndexFile = join(codexHome, "session_index.jsonl");
  const codexDbFile = join(codexHome, "state_5.sqlite");
  const handoversDir = join(tmpRoot, "handovers");
  const beatsDir = join(tmpRoot, "agents", "lanes");

  for (const d of [agyAnnDir, claudeDeskA, claudeDeskB, claudeProjDir, codexSessionsDir, handoversDir, beatsDir]) {
    mkdirSync(d, { recursive: true });
  }

  // UUID fixtures
  const AGY_SEAT1 = "89d30697-6e00-4aae-8803-e3faa1263436";
  const AGY_DBONLY = "11223344-5566-4777-8888-99990000aaaa";
  const AGY_HELIUM = "6e22f763-24e9-468c-9b5c-bac3f64adc20";
  const AGY_COLLIDE_A = "deadbeef-1111-4111-8111-111111111111";
  const AGY_COLLIDE_B = "deadbeef-2222-4222-8222-222222222222";
  const CLAUDE_CLI1 = "aaaaaaaa-1111-4111-8111-111111111111";
  const CLAUDE_LOCAL1 = "local_b0a24dfe-d173-46cd-b4cc-e0e6eb3c5dce";
  const CLAUDE_CLI2 = "bbbbbbbb-2222-4222-8222-222222222222";
  const CLAUDE_CLI3 = "cccccccc-3333-4333-8333-333333333333";
  const CODEX_1 = "019d9444-1111-7111-8111-111111111111";
  const CODEX_2 = "019d9444-2222-7222-8222-222222222222";
  const CODEX_GUARDIAN = "019d9444-3333-7333-8333-333333333333";

  // Antigravity .pbtxt files
  writeFileSync(
    join(agyAnnDir, `${AGY_SEAT1}.pbtxt`),
    `title:"⚡ Neon Bolt (C190) — Relay: ads_guns_perf"\nlast_user_view_time:{seconds:${nowSec - 10}}\n`,
    "utf8",
  );
  writeFileSync(
    join(agyAnnDir, `${AGY_HELIUM}.pbtxt`),
    `title:"⚡ Neon C106 — DSR-50 5-Way Benchmark 🎯"\nlast_user_view_time:{seconds:${nowSec - 20}}\n`,
    "utf8",
  );
  writeFileSync(
    join(agyAnnDir, `${AGY_COLLIDE_A}.pbtxt`),
    `title:"Collision Chat Alpha"\nlast_user_view_time:{seconds:${nowSec - 30}}\n`,
    "utf8",
  );
  writeFileSync(
    join(agyAnnDir, `${AGY_COLLIDE_B}.pbtxt`),
    `title:"Collision Chat Beta"\nlast_user_view_time:{seconds:${nowSec - 25}}\n`,
    "utf8",
  );

  // Antigravity conversation_summaries.db (stale title for SEAT1, real fallback title for DBONLY)
  createSqliteDb(agyDbFile, [
    `CREATE TABLE conversation_summaries (
      conversation_id TEXT PRIMARY KEY,
      title TEXT,
      preview TEXT,
      last_modified_time TEXT,
      workspace_uris TEXT,
      status TEXT,
      not_fully_idle INTEGER,
      killed INTEGER,
      nesting_depth INTEGER DEFAULT 0,
      parent_conversation_id TEXT DEFAULT ''
    );`,
    `INSERT INTO conversation_summaries VALUES ('${AGY_SEAT1}', 'Stale DB Title Should Lose', '', '${nowIso}', '[]', 'IDLE', 0, 0, 0, '');`,
    `INSERT INTO conversation_summaries VALUES ('${AGY_DBONLY}', '🌌 Antigravity DB Fallback Title', '', '${nowIso}', '[]', 'RUNNING', 1, 0, 0, '');`,
  ]);

  // Claude Desktop sessions (Roaming + MSIX newer override)
  writeFileSync(
    join(claudeDeskA, `${CLAUDE_LOCAL1}.json`),
    JSON.stringify({
      sessionId: CLAUDE_LOCAL1,
      cliSessionId: CLAUDE_CLI1,
      title: "Older Roaming Claude Title",
      lastActivityAt: now - 120_000,
    }),
    "utf8",
  );
  writeFileSync(
    join(claudeDeskB, `${CLAUDE_LOCAL1}.json`),
    JSON.stringify({
      sessionId: CLAUDE_LOCAL1,
      cliSessionId: CLAUDE_CLI1,
      title: "8 🚪 C129DOOR: Lets the panel read every chat",
      lastActivityAt: now - 10_000,
    }),
    "utf8",
  );

  // Claude transcripts for agentChats.ts (desktop > custom-title > summary)
  writeFileSync(
    join(claudeProjDir, `${CLAUDE_CLI1}.jsonl`),
    [
      JSON.stringify({ type: "user", timestamp: nowIso, message: { content: "Initial prompt text" }, cwd: "C:\\work" }),
      JSON.stringify({ type: "custom-title", customTitle: "Transcript Custom Should Lose To Desktop" }),
      JSON.stringify({ type: "assistant", timestamp: nowIso, message: { model: "claude-opus-5-6", content: [{ type: "text", text: "Done." }] } }),
    ].join("\n") + "\n",
    "utf8",
  );
  writeFileSync(
    join(claudeProjDir, `${CLAUDE_CLI2}.jsonl`),
    [
      JSON.stringify({ type: "user", timestamp: nowIso, message: { content: "Second prompt" }, cwd: "C:\\work" }),
      JSON.stringify({ type: "summary", summary: "Summary Should Lose To Custom" }),
      JSON.stringify({ type: "custom-title", customTitle: "🧠 Custom CLI Title — 日本語" }),
      JSON.stringify({ type: "assistant", timestamp: nowIso, message: { model: "claude-opus-5-6", content: [{ type: "text", text: "Ok." }] } }),
    ].join("\n") + "\n",
    "utf8",
  );
  writeFileSync(
    join(claudeProjDir, `${CLAUDE_CLI3}.jsonl`),
    [
      JSON.stringify({ type: "user", timestamp: nowIso, message: { content: "Third prompt" }, cwd: "C:\\work" }),
      JSON.stringify({ type: "summary", summary: "📜 Claude Summary Fallback Title" }),
      JSON.stringify({ type: "assistant", timestamp: nowIso, message: { model: "claude-opus-5-6", content: [{ type: "text", text: "Ready." }] } }),
    ].join("\n") + "\n",
    "utf8",
  );

  // Codex session_index.jsonl (including rename history & generic "Guardian review")
  writeFileSync(
    codexIndexFile,
    [
      JSON.stringify({ id: CODEX_1, thread_name: "Initial Old Codex Name", updated_at: new Date(now - 90_000).toISOString() }),
      JSON.stringify({ id: CODEX_1, thread_name: "⚔️ Codex — Fix Bow Physics & Recoil 🎯", updated_at: new Date(now - 15_000).toISOString() }),
      JSON.stringify({ id: CODEX_GUARDIAN, thread_name: "Guardian review", updated_at: new Date(now - 5_000).toISOString() }),
    ].join("\n") + "\n",
    "utf8",
  );

  // Codex rollout files for codexUsage.ts & agentChats.ts
  const codexRollout1 = join(codexSessionsDir, `rollout-2026-12-25T10-00-00-${CODEX_1}.jsonl`);
  writeFileSync(
    codexRollout1,
    [
      JSON.stringify({ type: "session_meta", payload: { id: CODEX_1, cwd: "C:\\work\\work-codex", model: "gpt-6.3-astra" } }),
      JSON.stringify({ type: "event_msg", timestamp: nowIso, payload: { type: "token_count", info: { total_token_usage: { total_tokens: 42000, input_tokens: 30000, output_tokens: 12000 }, last_token_usage: { total_tokens: 12000 } } } }),
      JSON.stringify({ type: "event_msg", timestamp: nowIso, payload: { type: "task_complete" } }),
    ].join("\n") + "\n",
    "utf8",
  );
  const codexRollout2 = join(codexSessionsDir, `rollout-2026-12-25T10-05-00-${CODEX_2}.jsonl`);
  writeFileSync(
    codexRollout2,
    [
      JSON.stringify({ type: "session_meta", payload: { id: CODEX_2, cwd: "C:\\work\\work-codex-db", model: "gpt-6.3-astra" } }),
      JSON.stringify({ type: "event_msg", timestamp: nowIso, payload: { type: "token_count", info: { total_token_usage: { total_tokens: 15000, input_tokens: 10000, output_tokens: 5000 } } } }),
    ].join("\n") + "\n",
    "utf8",
  );
  const codexRolloutGuardian = join(codexSessionsDir, `rollout-2026-12-25T10-06-00-${CODEX_GUARDIAN}.jsonl`);
  writeFileSync(
    codexRolloutGuardian,
    [
      JSON.stringify({ type: "session_meta", payload: { id: CODEX_GUARDIAN, cwd: "C:\\work\\work-guardian", model: "gpt-6.3-astra" } }),
      JSON.stringify({ type: "event_msg", timestamp: nowIso, payload: { type: "token_count", info: { total_token_usage: { total_tokens: 5000, input_tokens: 4000, output_tokens: 1000 } } } }),
    ].join("\n") + "\n",
    "utf8",
  );

  // Codex state_5.sqlite (fallback title for CODEX_2, ignored subagent row)
  createSqliteDb(codexDbFile, [
    `CREATE TABLE threads (
      id TEXT PRIMARY KEY,
      rollout_path TEXT,
      created_at INTEGER,
      updated_at INTEGER,
      source TEXT,
      cwd TEXT,
      title TEXT,
      first_user_message TEXT,
      name TEXT,
      model TEXT,
      reasoning_effort TEXT,
      thread_source TEXT
    );`,
    `INSERT INTO threads VALUES ('${CODEX_1}', '${codexRollout1.replace(/'/g, "''")}', ${nowSec - 600}, ${nowSec - 60}, 'app', 'C:\\work', 'Long prompt copy', 'Long prompt copy', 'Stale SQLite Codex Name', 'gpt-6.3-astra', 'medium', 'user');`,
    `INSERT INTO threads VALUES ('${CODEX_2}', '${codexRollout2.replace(/'/g, "''")}', ${nowSec - 500}, ${nowSec - 20}, 'app', 'C:\\work', 'Prompt two', 'Prompt two', '🛡️ Codex SQLite Fallback Thread', 'gpt-6.3-astra', 'high', 'user');`,
    `INSERT INTO threads VALUES ('${CODEX_GUARDIAN}', '${codexRolloutGuardian.replace(/'/g, "''")}', ${nowSec - 400}, ${nowSec - 10}, 'app', 'C:\\work', 'Subagent', 'Subagent', 'Ignored Subagent Title', 'gpt-6.3-astra', 'low', 'subagent');`,
  ]);

  // handovers/seats.json
  writeFileSync(
    join(handoversDir, "seats.json"),
    JSON.stringify({
      seats: [
        { id: "antigravity-neon-1", conversationId: AGY_SEAT1, status: "active", name: "Neon Bolt" },
        { id: "C96", conversationId: CODEX_1, status: "active", name: "Astra C96" },
      ],
    }),
    "utf8",
  );

  const desktopDirs = {
    antigravityAnnotations: agyAnnDir,
    antigravityDb: agyDbFile,
    claudeDesktop: [join(tmpRoot, "claude-roaming"), join(tmpRoot, "claude-msix")],
    codexIndex: codexIndexFile,
    codexDb: codexDbFile,
  };

  /* ========================================================================
   * 4. Unified Desktop Title Resolver tests across all 3 apps
   * ======================================================================== */
  await test("readAllDesktopTitles resolves Antigravity (.pbtxt > DB, seats, 8-hex prefixes, no collisions), Claude, and Codex", () => {
    srvTitles.forgetDesktopTitleCaches();
    const map = srvTitles.readAllDesktopTitles(handoversDir, desktopDirs);

    // Antigravity: .pbtxt beats DB, DB fallback works, seat alias works
    assert.equal(map.resolve(AGY_SEAT1), "⚡ Neon Bolt (C190) — Relay: ads_guns_perf");
    assert.equal(map.resolve(`antigravity:${AGY_SEAT1}`), "⚡ Neon Bolt (C190) — Relay: ads_guns_perf");
    assert.equal(map.resolve("antigravity-neon-1"), "⚡ Neon Bolt (C190) — Relay: ads_guns_perf");
    assert.equal(map.resolve(AGY_DBONLY), "🌌 Antigravity DB Fallback Title");

    // Unambiguous 8-hex prefix matches helium-* and neon-worker-*; colliding 8-hex prefix does NOT
    assert.equal(map.resolve("helium-6e22f763"), "⚡ Neon C106 — DSR-50 5-Way Benchmark 🎯");
    assert.equal(map.resolve("neon-worker-6E22F763"), "⚡ Neon C106 — DSR-50 5-Way Benchmark 🎯");
    assert.equal(map.resolve("helium-deadbeef"), "", "colliding 8-hex prefixes must stay unresolved");
    assert.equal(map.resolve(AGY_COLLIDE_A), "Collision Chat Alpha");
    assert.equal(map.resolve(AGY_COLLIDE_B), "Collision Chat Beta");

    // Claude Desktop: newer MSIX title beats older Roaming title; matches local_*, cli_*, claude:*, and bare UUID
    assert.equal(map.resolve(CLAUDE_LOCAL1), "8 🚪 C129DOOR: Lets the panel read every chat");
    assert.equal(map.resolve(CLAUDE_CLI1), "8 🚪 C129DOOR: Lets the panel read every chat");
    assert.equal(map.resolve(`claude:${CLAUDE_CLI1}`), "8 🚪 C129DOOR: Lets the panel read every chat");
    assert.equal(map.resolve(`cli_${CLAUDE_CLI1}`), "8 🚪 C129DOOR: Lets the panel read every chat");

    // Codex: fresher session_index.jsonl beats stale SQLite; SQLite fallback works; Guardian review suppressed by default
    assert.equal(map.resolve(CODEX_1), "⚔️ Codex — Fix Bow Physics & Recoil 🎯");
    assert.equal(map.resolve(`codex:${CODEX_1}`), "⚔️ Codex — Fix Bow Physics & Recoil 🎯");
    assert.equal(map.resolve("C96"), "⚔️ Codex — Fix Bow Physics & Recoil 🎯");
    assert.equal(map.resolve(CODEX_2), "🛡️ Codex SQLite Fallback Thread");
    assert.equal(map.resolve(CODEX_GUARDIAN), "", "generic 'Guardian review' does not overwrite labels by default");
    assert.equal(map.resolve(CODEX_GUARDIAN, { allowGeneric: true }), "Guardian review");
  });

  /* ========================================================================
   * 5. Helper Codex telemetry & Agent Chats door tests
   * ======================================================================== */
  await test("codexUsage.readCodexTelemetry & labelCodexSession use exact Codex desktop titles without synthetic overwrite", () => {
    const t = codexUsage.readCodexTelemetry(handoversDir, now, { codexHome, codexIndex: codexIndexFile, codexDb: codexDbFile });
    const s1 = t.sessions.find((s) => s.id === CODEX_1);
    const s2 = t.sessions.find((s) => s.id === CODEX_2);
    const sG = t.sessions.find((s) => s.id === CODEX_GUARDIAN);
    assert.ok(s1 && s2 && sG, "all three Codex rollout sessions discovered");
    assert.equal(s1.desktopTitle, "⚔️ Codex — Fix Bow Physics & Recoil 🎯");
    assert.equal(s1.name, "⚔️ Codex — Fix Bow Physics & Recoil 🎯");
    assert.equal(s1.code, "C96", "seated Codex coordinator keeps seat code C96 alongside desktop title");
    assert.equal(s2.desktopTitle, "🛡️ Codex SQLite Fallback Thread");
    assert.equal(s2.name, "🛡️ Codex SQLite Fallback Thread");
    // Unmatched CDX-* guardian thread gracefully keeps its real Codex title rather than synthetic "Codex · hex",
    // while matched lane/seat labels are never clobbered by generic "Guardian review".
    assert.equal(sG.name, "Guardian review");

    // Direct 6-arg vs legacy 5-arg labelCodexSession behavior
    const withTitle = codexUsage.labelCodexSession(CODEX_1, "", "exec", "", false, "⚔️ Exact Thread Title");
    assert.equal(withTitle.name, "⚔️ Exact Thread Title");
    assert.equal(withTitle.desktopTitle, "⚔️ Exact Thread Title");
    const legacy = codexUsage.labelCodexSession("abcdef12-0000-4000-8000-00000000abcde0", "", "exec", "", false);
    assert.equal(legacy.name, "Astra Worker · abcde0");
    const legacySeat = codexUsage.labelCodexSession(CODEX_1, "", "interactive", "", true);
    assert.equal(legacySeat.name, "Astra C96");
  });

  await test("agentChats.readAgentChats syncs exact desktop titles across all 3 apps with proper fallback precedence", () => {
    const dirs = {
      projects: join(tmpRoot, "claude-projects"),
      desktop: [join(tmpRoot, "claude-roaming"), join(tmpRoot, "claude-msix")],
      neonLog: join(handoversDir, "neon-runs.json"),
      codexHome,
      codexIndex: codexIndexFile,
      codexDb: codexDbFile,
      antigravityAnnotations: agyAnnDir,
      antigravityDb: agyDbFile,
    };
    const res = agentChats.readAgentChats(dirs, 24, now);
    const byId = new Map(res.chats.map((c) => [c.id, c]));

    // Antigravity: .pbtxt beats DB, DB fallback included, .pbtxt-only conversation included
    assert.equal(byId.get(`antigravity:${AGY_SEAT1}`)?.title, "⚡ Neon Bolt (C190) — Relay: ads_guns_perf");
    assert.equal(byId.get(`antigravity:${AGY_SEAT1}`)?.titleFrom, "app");
    assert.equal(byId.get(`antigravity:${AGY_DBONLY}`)?.title, "🌌 Antigravity DB Fallback Title");
    assert.equal(byId.get(`antigravity:${AGY_HELIUM}`)?.title, "⚡ Neon C106 — DSR-50 5-Way Benchmark 🎯");

    // Claude: desktop local_*.json > transcript custom-title > transcript summary
    assert.equal(byId.get(`claude:${CLAUDE_CLI1}`)?.title, "8 🚪 C129DOOR: Lets the panel read every chat");
    assert.equal(byId.get(`claude:${CLAUDE_CLI1}`)?.titleFrom, "app");
    assert.equal(byId.get(`claude:${CLAUDE_CLI2}`)?.title, "🧠 Custom CLI Title — 日本語");
    assert.equal(byId.get(`claude:${CLAUDE_CLI2}`)?.titleFrom, "app");
    assert.equal(byId.get(`claude:${CLAUDE_CLI3}`)?.title, "📜 Claude Summary Fallback Title");
    assert.equal(byId.get(`claude:${CLAUDE_CLI3}`)?.titleFrom, "app");

    // Codex: session_index.jsonl beats stale SQLite; SQLite fallback works; subagent ignored
    assert.equal(byId.get(`codex:${CODEX_1}`)?.title, "⚔️ Codex — Fix Bow Physics & Recoil 🎯");
    assert.equal(byId.get(`codex:${CODEX_1}`)?.titleFrom, "app");
    assert.equal(byId.get(`codex:${CODEX_2}`)?.title, "🛡️ Codex SQLite Fallback Thread");
    assert.equal(byId.get(`codex:${CODEX_2}`)?.titleFrom, "app");
    assert.equal(byId.get(`codex:${CODEX_GUARDIAN}`), undefined, "non-user Codex subagent excluded");
  });

  /* ========================================================================
   * 6. Helper Lanes, Usage & GroupChat enrichment end-to-end
   * ======================================================================== */
  writeFileSync(
    join(handoversDir, "lanes.json"),
    JSON.stringify({
      coordinators: [
        {
          id: "antigravity-neon-1",
          code: "C190",
          name: "Neon",
          emoji: "⚡",
          chats: [
            { id: CLAUDE_LOCAL1, code: "C129DOOR", name: "Opus", state: "done", lastSeen: nowIso },
            { id: "local_manual", code: "J_CUSTOM", name: "J_CUSTOM", namedAt: nowIso, state: "work", lastSeen: nowIso },
            { id: `codex:${CODEX_1}`, code: "CDX_BOW", name: "Astra Worker · 019d9444", state: "work", lastSeen: nowIso },
          ],
        },
      ],
      checks: [],
      iterations: [],
      questions: [],
      decisions: [],
      merges: [],
    }),
    "utf8",
  );

  writeFileSync(
    join(handoversDir, "usage.json"),
    JSON.stringify({
      updated: nowIso,
      chats: {
        "antigravity-neon-1": { id: "antigravity-neon-1", kind: "coordinator", code: "C190", name: "Neon", emoji: "⚡", model: "Gemini Neon", tokens: { total: 100000 } },
        "helium-89d30697": { id: "helium-89d30697", kind: "lane", code: "HELIUM_89D306", name: "🎈 Helium (high) · 89d30697", model: "Gemini Helium (High)", tokens: { total: 5000 } },
        "helium-6e22f763": { id: "helium-6e22f763", kind: "lane", code: "HELIUM_6E22F7", name: "🎈 Helium (xhigh) · 6e22f763", model: "Gemini Helium (XHigh)", tokens: { total: 90000 } },
        [CLAUDE_LOCAL1]: { id: CLAUDE_LOCAL1, kind: "lane", code: "C129DOOR", name: "Opus", model: "claude-opus-5-6", tokens: { total: 50000 } },
        [`cli_${CLAUDE_CLI1}`]: { id: `cli_${CLAUDE_CLI1}`, kind: "lane", code: "CLI1", name: "Claude", model: "claude-opus-5-6", tokens: { total: 20000 } },
        "opus:CUSTOM_WAVE": { id: "opus:CUSTOM_WAVE", kind: "lane", code: "CUSTOM_WAVE", name: "Opus Wave Real Title", model: "claude-opus-5-6", tokens: { total: 15000 } },
      },
    }),
    "utf8",
  );

  const gcFile = join(handoversDir, "coord-groupchat.json");
  writeFileSync(
    gcFile,
    JSON.stringify({
      version: 2,
      coordinators: [
        { id: "antigravity-neon-1", code: "C190", name: "Neon", emoji: "⚡", model: "Gemini Neon", colour: "#38bdf8", state: "work", statusLine: "", questions: 0 },
        { id: CLAUDE_LOCAL1, code: "C129DOOR", name: "Opus", emoji: "👑", model: "Opus 5.6", colour: "#a855f7", state: "work", statusLine: "", questions: 0 },
        { id: "C96", code: "C96", name: "Astra", emoji: "⚔️", model: "Codex", colour: "#34e3a2", state: "work", statusLine: "", questions: 0 },
      ],
      messages: [
        { id: "m1", at: nowIso, fromId: "antigravity-neon-1", text: "Syncing titles across all 3 models." },
      ],
    }),
    "utf8",
  );

  await test("lanesSrv.readLanes enriches coordinator & chat desktop titles and respects manual namedAt", () => {
    lanesSrv.forgetKept();
    const res = lanesSrv.readLanes({ file: join(handoversDir, "lanes.json"), beats: beatsDir }, now, { desktopDirs });
    const feed = lanesUi.readFeed(res.feed);
    assert.ok(feed, "readFeed parses enriched Helper response");
    const coord = feed.coordinators[0];
    assert.equal(coord.desktopTitle, "⚡ Neon Bolt (C190) — Relay: ads_guns_perf");
    const cClaude = coord.chats.find((c) => c.id === CLAUDE_LOCAL1);
    const cManual = coord.chats.find((c) => c.id === "local_manual");
    const cCodex = coord.chats.find((c) => c.id === `codex:${CODEX_1}`);
    assert.equal(cClaude?.desktopTitle, "8 🚪 C129DOOR: Lets the panel read every chat");
    assert.equal(cManual?.desktopTitle, undefined, "manual namedAt row not overwritten");
    assert.equal(cCodex?.desktopTitle, "⚔️ Codex — Fix Bow Physics & Recoil 🎯");

    // Private mode strips desktop titles cleanly (and leaves them intact when off)
    const unVeiled = lanesUi.veilFeed(feed, false, (x) => x.code || "chat");
    assert.equal(unVeiled.coordinators[0].desktopTitle, "⚡ Neon Bolt (C190) — Relay: ads_guns_perf");
    const veiled = lanesUi.veilFeed(feed, true, (x) => x.code || "chat");
    assert.equal(veiled.coordinators[0].desktopTitle, undefined);
    assert.equal(veiled.coordinators[0].chats.every((c) => !c.desktopTitle && !c.appTitle), true);
  });

  await test("usageMod.readUsage widens allowlist, deduplicates seated helium-* rows, and applies all 3 apps' desktop titles", () => {
    const u = usageMod.readUsage(handoversDir, { desktopDirs, codexHome });
    assert.equal(u.ok, true);
    const byId = new Map(u.chats.map((c) => [c.id, c]));

    // Seated coordinator gets exact .pbtxt title; duplicate fake helium-89d30697 is deduplicated
    assert.equal(byId.get("antigravity-neon-1")?.desktopTitle, "⚡ Neon Bolt (C190) — Relay: ads_guns_perf");
    assert.equal(byId.get("antigravity-neon-1")?.name, "⚡ Neon Bolt (C190) — Relay: ads_guns_perf");
    assert.equal(byId.has("helium-89d30697"), false, "duplicate helium-<8hex> for seated coordinator removed");

    // Non-seated helium-6e22f763 stays (widened allowlist) AND resolves to exact Antigravity .pbtxt title!
    assert.equal(byId.get("helium-6e22f763")?.desktopTitle, "⚡ Neon C106 — DSR-50 5-Way Benchmark 🎯");
    assert.equal(byId.get("helium-6e22f763")?.name, "⚡ Neon C106 — DSR-50 5-Way Benchmark 🎯");

    // Claude Desktop & cli_* rows preserved and resolved
    assert.equal(byId.get(CLAUDE_LOCAL1)?.desktopTitle, "8 🚪 C129DOOR: Lets the panel read every chat");
    assert.equal(byId.get(`cli_${CLAUDE_CLI1}`)?.desktopTitle, "8 🚪 C129DOOR: Lets the panel read every chat");
    assert.equal(byId.get("opus:CUSTOM_WAVE")?.name, "Opus Wave Real Title");

    // Codex sessions merged with exact desktop titles (not "Astra Worker · ...")
    assert.equal(byId.get(CODEX_1)?.desktopTitle, "⚔️ Codex — Fix Bow Physics & Recoil 🎯");
    assert.equal(byId.get(CODEX_1)?.name, "⚔️ Codex — Fix Bow Physics & Recoil 🎯");
    assert.equal(byId.get(CODEX_2)?.desktopTitle, "🛡️ Codex SQLite Fallback Thread");
  });

  await test("groupchat.ts enriches coordinators with live desktop titles and invalidates cache on live rename", () => {
    const json1 = JSON.parse(gcSrv.groupChatText(gcFile, desktopDirs));
    const pMap1 = new Map(json1.coordinators.map((p) => [p.id, p]));
    assert.equal(pMap1.get("antigravity-neon-1")?.desktopTitle, "⚡ Neon Bolt (C190) — Relay: ads_guns_perf");
    assert.equal(pMap1.get("antigravity-neon-1")?.name, "⚡ Neon Bolt (C190) — Relay: ads_guns_perf");
    assert.equal(pMap1.get(CLAUDE_LOCAL1)?.desktopTitle, "8 🚪 C129DOOR: Lets the panel read every chat");
    assert.equal(pMap1.get("C96")?.desktopTitle, "⚔️ Codex — Fix Bow Physics & Recoil 🎯");

    // Simulate live rename in Antigravity .pbtxt -> cache invalidates immediately
    writeFileSync(
      join(agyAnnDir, `${AGY_SEAT1}.pbtxt`),
      `title:"⚡ Neon Bolt (C190) — Renamed Live ✨"\nlast_user_view_time:{seconds:${nowSec + 60}}\n`,
      "utf8",
    );
    const json2 = JSON.parse(gcSrv.groupChatText(gcFile, desktopDirs));
    const pMap2 = new Map(json2.coordinators.map((p) => [p.id, p]));
    assert.equal(pMap2.get("antigravity-neon-1")?.desktopTitle, "⚡ Neon Bolt (C190) — Renamed Live ✨");
    assert.equal(pMap2.get("antigravity-neon-1")?.name, "⚡ Neon Bolt (C190) — Renamed Live ✨");
  });

  /* ========================================================================
   * 7. C-Panel Models: manager, modelUsage, graphs, senderName, stacked deck, ToWhom, rules
   * ======================================================================== */
  await test("manager.ts, graphs/model.ts, modelUsage.ts, and allChats.ts preserve exact desktop titles consistently", () => {
    // manager.ts
    const coord = {
      id: "antigravity-neon-1",
      code: "C190",
      name: "Neon",
      desktopTitle: "⚡ Neon Bolt (C190) — Relay: ads_guns_perf",
      chats: [
        {
          id: CLAUDE_LOCAL1,
          code: "C129DOOR",
          name: "Opus",
          desktopTitle: "8 🚪 C129DOOR: Lets the panel read every chat",
          lane: "c129door",
          emoji: "🚪",
          state: "done",
          lastSeen: nowIso,
          turns: 3,
          kind: "lane",
        },
        {
          id: "local_manual",
          code: "J_CUSTOM",
          name: "J_CUSTOM",
          desktopTitle: "Should Not Override Manual",
          namedAt: nowIso,
          lane: "j-custom",
          emoji: "⭐",
          state: "work",
          lastSeen: nowIso,
          turns: 1,
          kind: "lane",
        },
      ],
    };
    const col = {
      label: "C190",
      name: coord.name,
      coord: { id: coord.id, code: coord.code, emoji: "⚡", desktopTitle: coord.desktopTitle },
    };
    assert.equal(manager.coordName(col), "⚡ Neon Bolt (C190) — Relay: ads_guns_perf");
    assert.equal(manager.coordLabel(col), "⚡ Neon Bolt (C190) — Relay: ads_guns_perf");
    assert.equal(manager.labelOf(coord.chats[0]), "8 🚪 C129DOOR: Lets the panel read every chat");
    assert.equal(manager.labelOf(coord.chats[1]), "J_CUSTOM");
    const colManual = {
      label: "C190",
      name: "Manual",
      coord: { id: coord.id, code: "J_SEAT", emoji: "⚡", desktopTitle: coord.desktopTitle, namedAt: nowIso },
    };
    assert.equal(manager.coordName(colManual), "J_SEAT", "namedAt overrides desktopTitle on coordinator column");

    // graphs/model.ts
    const gCoord = {
      id: "antigravity-neon-1",
      kind: "coordinator",
      n: 190,
      code: "C190",
      name: "Neon",
      desktopTitle: "⚡ Neon Bolt (C190) — Relay: ads_guns_perf",
      emoji: "⚡",
      colour: "#38bdf8",
      runBy: null,
      from: nowIso,
      to: nowIso,
      contextEnd: 1000,
      contextPeak: 1000,
      compactions: 0,
      tokens: 10000,
      live: true,
    };
    const gCoordUnnamed = { ...gCoord, id: "c3", n: 3, code: "THREE", name: "", desktopTitle: "" };
    const gLane = { ...gCoord, id: CODEX_1, kind: "lane", n: null, code: "CDX_1", name: "Astra Worker · 019d", desktopTitle: "⚔️ Codex — Fix Bow Physics & Recoil 🎯" };
    assert.equal(graphsModel.coordLabel(gCoord), "⚡ Neon Bolt (C190) — Relay: ads_guns_perf");
    assert.equal(graphsModel.coordLabel(gCoordUnnamed), "C3", "unnamed numeric coordinator keeps C<n> fallback");
    assert.equal(graphsModel.chatLabel(gLane), "⚔️ Codex — Fix Bow Physics & Recoil 🎯");

    // modelUsage.ts
    const idx = modelUsage.usageIndex({
      ok: true,
      chats: [
        { id: "antigravity-neon-1", kind: "coordinator", code: "C190", name: "Neon", desktopTitle: "⚡ Neon Bolt (C190) — Relay: ads_guns_perf", model: "Gemini Neon", tokens: 50000, live: true },
        { id: CODEX_1, kind: "lane", code: "CDX_1", name: "Astra Worker · 019d", desktopTitle: "⚔️ Codex — Fix Bow Physics & Recoil 🎯", model: "gpt-6.3-astra", tokens: 20000, live: true },
      ],
      astraLog: {
        runs: [{ id: "astra_run_1", code: "ASTRA_UI", title: "Astra UI Polish Run", tokens: 12000, completedAt: nowIso }],
      },
    });
    assert.equal(idx.get("antigravity-neon-1")?.desktopTitle, "⚡ Neon Bolt (C190) — Relay: ads_guns_perf");
    assert.equal(idx.get(CODEX_1)?.desktopTitle, "⚔️ Codex — Fix Bow Physics & Recoil 🎯");
    assert.equal(idx.get("astra_run_1")?.title, "Astra UI Polish Run");

    // allChats.ts (ToWhom recipients)
    const feedObj = { coordinators: [coord], checks: [], iterations: [], questions: [], decisions: [], merges: [] };
    const recipients = allChatsMod.chatsToWrite(feedObj);
    const claudeRecip = recipients.find((r) => r.id === CLAUDE_LOCAL1);
    assert.equal(claudeRecip?.code, "C129DOOR");
    assert.equal(claudeRecip?.desktopTitle, "8 🚪 C129DOOR: Lets the panel read every chat");
  });

  await test("senderName.ts, groupChatModel.ts & swarmStackModel.ts preserve exact desktop titles in group chat & stacked headers", () => {
    const profiles = gcModel.normalizeProfiles([
      { id: "antigravity-neon-1", code: "C190", name: "Neon", desktopTitle: "⚡ Neon Bolt (C190) — Relay: ads_guns_perf", model: "Gemini Neon" },
      { id: CLAUDE_LOCAL1, code: "C129DOOR", name: "Opus", desktopTitle: "8 🚪 C129DOOR: Lets the panel read every chat", model: "Opus 5.6" },
      { id: "C96", code: "C96", name: "Astra", desktopTitle: "⚔️ Codex — Fix Bow Physics & Recoil 🎯", model: "Codex" },
    ]);

    const byId = new Map(profiles.map((p) => [p.id, p]));
    const pd = gcModel.promptDetail({ id: "p1", at: nowIso, fromId: "antigravity-neon-1", to: "C96", text: "Check bow recoil" }, byId);
    assert.equal(pd.fromLabel, "⚡ Neon Bolt (C190) — Relay: ads_guns_perf");
    assert.equal(pd.toLabel, "⚔️ Codex — Fix Bow Physics & Recoil 🎯");
    const pdClaude = gcModel.promptDetail({ id: "p2", at: nowIso, fromId: CLAUDE_LOCAL1, to: "antigravity-neon-1", text: "Door ready" }, byId);
    assert.equal(pdClaude.fromLabel, "8 🚪 C129DOOR: Lets the panel read every chat");

    const sNeon = senderMod.senderName({ fromId: "antigravity-neon-1", profile: profiles[0], model: "Gemini Neon" });
    const sClaude = senderMod.senderName({ fromId: CLAUDE_LOCAL1, profile: profiles[1], model: "Opus 5.6" });
    const sCodex = senderMod.senderName({ fromId: "C96", profile: profiles[2], model: "Codex" });
    assert.equal(sNeon.name, "⚡ Neon Bolt (C190) — Relay: ads_guns_perf");
    assert.equal(sClaude.name, "8 🚪 C129DOOR: Lets the panel read every chat");
    assert.equal(sCodex.name, "⚔️ Codex — Fix Bow Physics & Recoil 🎯");
    assert.equal(sNeon.icon, "", "senderName suppresses duplicate icon when desktop title leads with emoji");
    assert.equal(senderMod.labelWithIcon("antigravity-neon-1", sNeon.name, "Gemini Neon"), "⚡ Neon Bolt (C190) — Relay: ads_guns_perf", "no doubled leading icon");
    assert.equal(senderMod.labelWithIcon("C96", sCodex.name, "Codex"), "⚔️ Codex — Fix Bow Physics & Recoil 🎯", "custom leading emoji preserved");

    // Stacked group-chat headers
    const msgs = [
      { id: "m1", at: nowIso, fromId: "antigravity-neon-1", text: "Wave 1 ADS sights check running." },
      { id: "m2", at: nowIso, fromId: "C96", text: "Bow physics unit tests passed." },
    ];
    const panes = [
      {
        id: CLAUDE_LOCAL1,
        code: "C129DOOR",
        name: "Opus",
        desktopTitle: "8 🚪 C129DOOR: Lets the panel read every chat",
        model: "Opus 5.6",
        state: "work",
        lastSeen: nowIso,
        coordId: "antigravity-neon-1",
      },
    ];
    const stacks = stackMod.buildUnifiedStacks(msgs, panes, profiles);
    const groups = stackMod.groupStacksByCoordinator(stacks, profiles);
    const neonGroup = groups.find((g) => g.key === "C190" || g.label.includes("Neon Bolt"));
    assert.ok(neonGroup, "Neon coordinator stack group created");
    assert.equal(neonGroup.label, "⚡ Neon Bolt (C190) — Relay: ads_guns_perf");
    const codexGroup = groups.find((g) => g.key === "C96" || g.label.includes("Fix Bow Physics"));
    assert.ok(codexGroup, "Codex coordinator stack group created");
    assert.equal(codexGroup.label, "⚔️ Codex — Fix Bow Physics & Recoil 🎯");
    const allItems = stacks.flatMap((s) => s.items);
    assert.ok(allItems.some((it) => it.speaker === "8 🚪 C129DOOR: Lets the panel read every chat"), "pane item speaker carries exact Claude desktop title");
  });

  await test("agentchats/rules.ts deskTitles & deskTitleFor map all 3 models' ids + cli_ + unambiguous helium-* prefixes", () => {
    const parsed = rulesMod.readChats([
      { id: `antigravity:${AGY_HELIUM}`, app: "antigravity", title: "⚡ Neon C106 — DSR-50 5-Way Benchmark 🎯", titleFrom: "app", desktopId: AGY_HELIUM, sessionId: AGY_HELIUM, at: now },
      { id: `claude:${CLAUDE_CLI1}`, app: "claude", title: "8 🚪 C129DOOR: Lets the panel read every chat", titleFrom: "app", desktopId: CLAUDE_LOCAL1, sessionId: CLAUDE_CLI1, at: now - 1000 },
      { id: `codex:${CODEX_1}`, app: "codex", title: "⚔️ Codex — Fix Bow Physics & Recoil 🎯", titleFrom: "app", desktopId: null, sessionId: CODEX_1, at: now - 2000 },
      { id: `antigravity:${AGY_COLLIDE_A}`, app: "antigravity", title: "Collision A", titleFrom: "app", desktopId: AGY_COLLIDE_A, sessionId: AGY_COLLIDE_A, at: now - 3000 },
      { id: `antigravity:${AGY_COLLIDE_B}`, app: "antigravity", title: "Collision B", titleFrom: "app", desktopId: AGY_COLLIDE_B, sessionId: AGY_COLLIDE_B, at: now - 4000 },
    ]);
    const map = rulesMod.deskTitles(parsed);
    assert.equal(rulesMod.deskTitleFor({ id: CLAUDE_LOCAL1 }, map), "8 🚪 C129DOOR: Lets the panel read every chat");
    assert.equal(rulesMod.deskTitleFor({ id: `cli_${CLAUDE_CLI1}` }, map), "8 🚪 C129DOOR: Lets the panel read every chat");
    assert.equal(rulesMod.deskTitleFor({ id: CODEX_1 }, map), "⚔️ Codex — Fix Bow Physics & Recoil 🎯");
    assert.equal(rulesMod.deskTitleFor({ id: "helium-6e22f763" }, map), "⚡ Neon C106 — DSR-50 5-Way Benchmark 🎯");
    assert.equal(rulesMod.deskTitleFor({ id: "neon-worker-6E22F763" }, map), "⚡ Neon C106 — DSR-50 5-Way Benchmark 🎯");
    assert.equal(rulesMod.deskTitleFor({ id: "helium-deadbeef" }, map), null, "colliding 8-hex prefix not mapped");
    const partial = rulesMod.deskTitles(parsed.map(c => c.sessionId === AGY_COLLIDE_B ? {...c, titleFrom:"prompt"} : c));
    assert.equal(partial["helium-deadbeef"], undefined);
    assert.equal(partial[AGY_COLLIDE_A], "Collision A");
    assert.equal(rulesMod.deskTitles([...parsed, ...parsed])["helium-6e22f763"], map["helium-6e22f763"]);
    assert.equal(rulesMod.deskTitleFor({ id: CLAUDE_LOCAL1, namedAt: nowIso }, map), null, "namedAt wins");
  });

  await test("C-Panel UI components wire CSS truncation and full desktop-title tooltips consistently", () => {
    const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

    const allInOne = read("src/features/agents/cpages/AllInOneCoordPanel.tsx");
    assert.match(allInOne, /displayChatTitle\(/);
    assert.match(allInOne, /title=\{/);
    assert.match(allInOne, /truncate/);

    const groupChat = read("src/features/agents/coordpanel/CoordGroupChat.tsx");
    assert.match(groupChat, /desktopTitle/);
    assert.match(groupChat, /groupStacksByCoordinator\(stacks,\s*profiles\)|profiles=\{profiles\}/);
    assert.match(groupChat, /truncate/);

    const deck = read("src/features/agents/coordpanel/UnifiedGroupDeck.tsx");
    assert.match(deck, /groupStacksByCoordinator\(stacks,\s*profiles\)/);
    assert.match(deck, /title=\{group\.label\}/);
    assert.match(deck, /title=\{item\.speaker\}/);

    const toWhom = read("src/features/agents/coordpanel/ToWhom.tsx");
    assert.match(toWhom, /c\.desktopTitle/);
    assert.match(toWhom, /truncate/);
    assert.match(toWhom, /title=/);

    const usageStrip = read("src/features/usage/UsageStrip.tsx");
    assert.match(usageStrip, /displayChatTitle\(/);
    assert.match(usageStrip, /withSingleEmoji\(/);

    const agentsMgr = read("src/features/agents/AgentsManager.tsx");
    assert.match(agentsMgr, /deskTitleOf\(/);

    const graphsPage = read("src/features/agents/graphs/GraphsPage.tsx");
    assert.match(graphsPage, /displayChatTitle\(/);
    assert.match(graphsPage, /withSingleEmoji\(/);

    const nowGraph = read("src/features/agents/graphs/NowGraph.tsx");
    assert.match(nowGraph, /withSingleEmoji\(/);
    assert.match(nowGraph, /title=\{b\.label\}/);
    assert.match(nowGraph, /textOverflow:\s*"ellipsis"/);
  });

  /* ========================================================================
   * 8. Review regressions (Carbon High): live renames, locked files, J's own names, Private mode, icons
   * ======================================================================== */
  await test("a rename that moves no newest time still changes the stamp and the group chat's answer", () => {
    srvTitles.forgetDesktopTitleCaches();
    const file = join(claudeDeskB, `${CLAUDE_LOCAL1}.json`), row = JSON.parse(readFileSync(file, "utf8"));
    /* A newer idle chat holds the highest time, so neither the count nor the newest time can give the rename away. */
    const other = join(claudeDeskB, "local_newest0-0000-4000-8000-000000000000.json");
    writeFileSync(other, JSON.stringify({ sessionId: "local_newest0-0000-4000-8000-000000000000", title: "Newest idle chat", lastActivityAt: now + 9_000_000 }));
    const before = srvTitles.readAllDesktopTitles(handoversDir, desktopDirs);
    const text1 = gcSrv.groupChatText(gcFile, desktopDirs);
    writeFileSync(file, JSON.stringify({ ...row, title: "🗝️ Renamed while idle" }));
    const after = srvTitles.readAllDesktopTitles(handoversDir, desktopDirs);
    assert.equal(after.resolve(CLAUDE_LOCAL1), "🗝️ Renamed while idle");
    assert.notEqual(after.stamp, before.stamp);
    const text2 = gcSrv.groupChatText(gcFile, desktopDirs);
    assert.notEqual(text2, text1);
    assert.match(text2, /Renamed while idle/);
    /* Its own time follows the file, not only lastActivityAt. */
    assert.ok(after.claude.get(CLAUDE_LOCAL1).at >= Math.round(statSync(file).mtimeMs));
    writeFileSync(file, JSON.stringify(row));
    rmSync(other);
  });

  await test("a locked or half-written source keeps its last titles and is read again once free", () => {
    srvTitles.forgetDesktopTitleCaches();
    const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
    const dbFile = join(tmpRoot, "lock.sqlite"), id = CODEX_2;
    createSqliteDb(dbFile, [
      "CREATE TABLE threads (id TEXT, name TEXT, updated_at INTEGER, thread_source TEXT);",
      `INSERT INTO threads VALUES ('${id}', 'First name', 1, 'user');`,
    ]);
    const touch = (f, s) => utimesSync(f, new Date(now + s * 1000), new Date(now + s * 1000));
    const holder = new DatabaseSync(dbFile);
    try {
      /* Locked before it was ever read: nothing, and that nothing is not kept. */
      holder.exec("BEGIN EXCLUSIVE");
      assert.equal(srvTitles.readCodexDbTitles(dbFile).size, 0);
      holder.exec("COMMIT");
      assert.equal(srvTitles.readCodexDbTitles(dbFile).get(id)?.title, "First name", "same stamp, lock gone: read again");
      /* Locked with a new stamp: the last titles stand. */
      holder.exec("BEGIN EXCLUSIVE");
      touch(dbFile, 60);
      assert.equal(srvTitles.readCodexDbTitles(dbFile).get(id)?.title, "First name");
      holder.exec("COMMIT");
    } finally { holder.close(); }

    const dir = join(tmpRoot, "half", "org", "proj"), file = join(dir, "local_half0000.json");
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, JSON.stringify({ sessionId: "local_half0000", title: "Whole title", lastActivityAt: now }));
    assert.equal(srvTitles.readClaudeDesktopTitles([join(tmpRoot, "half")]).get("local_half0000")?.title, "Whole title");
    writeFileSync(file, '{"sessionId":"local_half0000","ti');
    assert.equal(srvTitles.readClaudeDesktopTitles([join(tmpRoot, "half")]).get("local_half0000")?.title, "Whole title");
  });

  await test("Codex: a later message in state_5.sqlite never brings an old name back over session_index.jsonl", () => {
    srvTitles.forgetDesktopTitleCaches();
    const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
    const db = new DatabaseSync(codexDbFile);
    db.exec(`UPDATE threads SET updated_at = ${nowSec + 500} WHERE id = '${CODEX_1}'`);
    db.close();
    assert.equal(srvTitles.readCodexDesktopTitles({ codexIndex: codexIndexFile, codexDb: codexDbFile }).get(CODEX_1)?.title, "⚔️ Codex — Fix Bow Physics & Recoil 🎯");
    const res = agentChats.readAgentChats({
      projects: join(tmpRoot, "none"), desktop: [], neonLog: join(handoversDir, "neon-runs.json"), codexHome,
      codexIndex: codexIndexFile, codexDb: codexDbFile, antigravityAnnotations: agyAnnDir, antigravityDb: agyDbFile,
    }, 24, now);
    assert.equal(res.chats.find((c) => c.id === `codex:${CODEX_1}`)?.title, "⚔️ Codex — Fix Bow Physics & Recoil 🎯");
  });

  await test("a name J typed (namedAt) stands from lanes.json through the usage answer to every label", () => {
    srvTitles.forgetDesktopTitleCaches();
    const lanesFile = join(handoversDir, "lanes.json"), was = readFileSync(lanesFile, "utf8");
    const lanes = JSON.parse(was), chats = lanes.coordinators[0].chats;
    Object.assign(chats.find((c) => c.id === CLAUDE_LOCAL1), { code: "MYDOOR", emoji: "🎯", namedAt: nowIso });
    Object.assign(chats.find((c) => c.id === `codex:${CODEX_1}`), { code: "MYBOW", emoji: "🏹", namedAt: nowIso });
    chats.push({ id: "antigravity-neon-1", kind: "coordinator", code: "MYLEAD", emoji: "🧭", name: "Neon", namedAt: nowIso, lastSeen: nowIso });
    writeFileSync(lanesFile, JSON.stringify(lanes));
    const u = usageMod.readUsage(handoversDir, { desktopDirs, codexHome });
    const feed = modelUsage.usageFeedOf(JSON.parse(JSON.stringify(u)));
    /* What the browser held from before the rename, with the desktop titles in it. */
    const old = { chats: [{ id: CLAUDE_LOCAL1, name: "Old desktop title", desktopTitle: "Old desktop title" }, { id: CODEX_1, name: "Old bow", desktopTitle: "Old bow" }] };
    const merged = new Map(modelUsage.recentUsage(old, feed, new Map(), now).chats.map((c) => [c.id, c]));
    /* usage.json still says C129DOOR and C190: the row J renamed is the newer word. */
    for (const [id, name] of [[CLAUDE_LOCAL1, "MYDOOR"], [CODEX_1, "MYBOW"], ["antigravity-neon-1", "MYLEAD"]]) {
      const c = u.chats.find((x) => x.id === id);
      assert.equal(c.namedAt, nowIso, id);
      assert.equal(c.desktopTitle, undefined, id);
      assert.equal(c.name, name);
      for (const x of [c, modelUsage.usageIndex(feed).get(id), merged.get(id)]) {
        assert.equal(dt.displayChatTitle(x), name);
        assert.equal(x.desktopTitle, undefined);
      }
    }
    assert.equal(u.chats.filter((c) => c.id === CODEX_1).length, 1);
    /* The group chat's profiles: the Helper wrote the desktop title over the name; J's name comes back. */
    const profiles = [{ id: "antigravity-neon-1", code: "C190", name: "⚡ Desktop", desktopTitle: "⚡ Desktop" }, { id: "other", name: "🌙 Other", desktopTitle: "🌙 Other" }];
    const find = senderMod.chatFinder(chats);
    const shown = senderMod.shownProfiles(profiles, find);
    assert.equal(shown[0].name, "MYLEAD");
    assert.equal(shown[0].desktopTitle, undefined);
    assert.equal(shown[1], profiles[1]);
    assert.equal(senderMod.shownProfiles([profiles[1]], find)[0].desktopTitle, "🌙 Other");
    writeFileSync(lanesFile, was);
  });

  await test("Private mode: no desktop, app or row title comes through a veiled feed or profile", () => {
    const secret = "Secret Project";
    const row = { id: "local_s", code: "NEON", emoji: "⚡", name: secret, title: secret, desktopTitle: secret, deskTitle: secret, appTitle: secret, chats: [] };
    const veiled = lanesUi.veilFeed({ coordinators: [{ ...row, name: "Lead", chats: [row, { ...row, id: "local_t", code: "", emoji: "" }] }] }, true, (x) => `${x.emoji} ${x.code}`.trim());
    const [lead] = veiled.coordinators;
    for (const x of [lead, ...lead.chats]) {
      assert.doesNotMatch(dt.displayChatTitle(x), /Secret/);
      assert.doesNotMatch(senderMod.chatName(x), /Secret/);
      assert.equal(dt.exactDesktopTitle(x), "");
    }
    const profiles = [{ id: "antigravity-neon-1", code: "C190", name: secret, desktopTitle: secret }, { id: "C96", name: secret, desktopTitle: secret, model: "Codex" }];
    for (const p of senderMod.shownProfiles(profiles, () => undefined, true)) assert.doesNotMatch(JSON.stringify(p), /Secret/);
    for (const f of ["cpages/Conversation.tsx", "taskline/GroupChat.tsx"]) {
      assert.match(readFileSync(new URL(`../src/features/agents/${f}`, import.meta.url), "utf8"), /veilFeed\(read, ?priv, ?badgeOf\)/, f);
    }
  });

  await test("icons: one in front, and every later emoji keeps its own colour mark", () => {
    const title = "⚡ Neon: ⚔️ swords & 🛡️ shields";
    assert.equal(rulesMod.withoutEmoji(title, "⚡️"), "Neon: ⚔️ swords & 🛡️ shields");
    assert.deepEqual(manager.labelParts({ name: "x", emoji: "⚡", desktopTitle: title }), { emoji: "⚡", words: "Neon: ⚔️ swords & 🛡️ shields" });
    assert.equal(dt.withoutLeadingEmoji("⚔️ Codex 🛡️", "⚔"), "Codex 🛡️");
    assert.equal(dt.withoutLeadingEmoji("👩‍💻 Desk", "👩"), null, "part of a joined emoji is not its front");
    assert.equal(dt.withoutLeadingEmoji("⚡", "⚡"), null);
    assert.equal(dt.leadingIcon("⚔️ Codex"), "⚔️");
    assert.equal(dt.leadingIcon("Codex ⚔️"), "");
    const deck = readFileSync(new URL("../src/features/agents/coordpanel/UnifiedGroupDeck.tsx", import.meta.url), "utf8");
    assert.match(deck, /withSingleEmoji\(MODEL_INFO\[item\.modelKey\]\.icon, item\.speaker\)/);
  });

  await test("fresh lane names beat the slower All Chats snapshot", () => {
    const stale = { [CLAUDE_LOCAL1]: "Yesterday" };
    assert.equal(rulesMod.deskTitleFor({ id: CLAUDE_LOCAL1, desktopTitle: "Today" }, stale), "Today");
    assert.equal(rulesMod.deskTitleFor({ id: CLAUDE_LOCAL1, desktopTitle: "Today", namedAt: nowIso }, stale), null);
  });

  await test("mentioning another coordinator does not claim their group", () => {
    const profiles = [
      { id: "C91", code: "C91", desktopTitle: "Review C96 work" },
      { id: "C96", code: "C96", desktopTitle: "Bow team" },
    ];
    const stacks = stackMod.buildUnifiedStacks([{ id: "m", fromId: "C96", text: "Ready", at: nowIso }], [], profiles);
    assert.equal(stackMod.groupStacksByCoordinator(stacks, profiles).find(g => g.key === "C96")?.label, "Bow team");
  });

  await test("invalid profiles cannot break the group and desktop names mask credentials", () => {
    const file = join(handoversDir, "bad-group.json");
    const secret = "sampleCredential123";
    writeFileSync(file, JSON.stringify({ coordinators: [null, {}, { id: 7 }, { id: "C96" },
      { id: "other", desktopTitle: "Test password=" + secret }] }));
    const group = JSON.parse(gcSrv.groupChatText(file, desktopDirs));
    assert.deepEqual(group.coordinators.map(c => c.id), ["C96", "other"]);
    assert.ok(group.coordinators[0].desktopTitle);
    assert.ok(!JSON.stringify(group).includes(secret));
    assert.equal(srvTitles.safeDesktopTitle("Test password=" + secret), "Test password=•••");
    assert.equal(srvTitles.readAllDesktopTitles(handoversDir, desktopDirs).resolve(null), "");
  });

  await test("a seat handoff or prompt rename updates an unchanged rollout without mutating previous reads", () => {
    const read = (ids, time = now) => codexUsage.readCodexTelemetry(handoversDir, time, { codexHome, seatIds: new Set(ids) })
      .sessions.find(s => s.id === CODEX_1);
    const seated = read([CODEX_1]);
    assert.equal(seated.code, "C96");
    assert.equal(read([CODEX_1], now + 600000).live, false);
    assert.equal(seated.live, true);
    assert.notEqual(read([]).roleNote, "Seated Coordinator");
    writeFileSync(join(handoversDir, "neon-prompts.json"), JSON.stringify({ items: [{ sessionId: CODEX_1, code: "NEW_LANE" }] }));
    assert.equal(read([]).code, "NEW_LANE");
  });

  await test("invalid Codex counters and dates do not poison totals", () => {
    const id = "abcddcba-1111-4111-8111-111111111111";
    writeFileSync(join(codexSessionsDir, id + ".jsonl"), JSON.stringify({ type: "session_meta", payload: { id } }) +
      '\n{"timestamp":"2099-01-01","payload":{"type":"token_count","info":{"total_token_usage":{"total_tokens":1e999},"last_token_usage":{"total_tokens":-1},"model_context_window":1e999},"rate_limits":{"primary":{"used_percent":20,"window_minutes":-5,"resets_at":1e999}}}}');
    const result = codexUsage.readCodexTelemetry(handoversDir, now, { codexHome });
    assert.ok(Number.isFinite(result.totalTokensRecent));
    assert.equal(result.sessions.find(s => s.id === id).contextPct, null);
    assert.equal(result.plan.usedPercent, 20);
    assert.equal(result.plan.resetsAt, null);
    assert.equal(result.plan.windowMinutes, null);
  });

  await test("usage keeps colliding workers, skips broken rows and folds Codex aliases once", () => {
    const dir = join(tmpRoot, "mixed");
    mkdirSync(dir);
    const save = (name, value) => writeFileSync(join(dir, name + ".json"), JSON.stringify(value));
    const seat = "antigravity-neon-2", worker = "helium-deadbeef";
    save("seats", { seats: [{ id: seat, conversationId: AGY_COLLIDE_A }] });
    save("lanes", { coordinators: [null, { id: seat, chats: [null,
      { id: "codex:" + CODEX_1, code: "BOW", namedAt: nowIso, kit: "archery", lastSeen: nowIso }] }] });
    const read = () => usageMod.readUsage(dir, { desktopDirs, codexHome }).chats;
    save("usage", null);
    assert.equal(read().find(c => c.id === CODEX_1).name, "BOW");
    save("usage", { chats: [{ id: seat }, { id: worker }, { id: "codex:" + CODEX_1 }, { id: CODEX_1 },
      { id: "opus:sk-" + "a".repeat(25) }, { id: "opus:test", title: "Test password=sampleCredential123" }] });
    const rows = read();
    assert.ok(rows.some(c => c.id === worker));
    assert.doesNotMatch(JSON.stringify(rows), /sampleCredential123|sk-aaaa/);
    const bow = rows.filter(c => c.id.endsWith(CODEX_1));
    assert.equal(bow.length, 1);
    assert.equal(bow[0].name, "BOW");
    assert.equal(bow[0].kit, "archery");
  });

  await test("two seats sharing a worker prefix stay ambiguous even while titles are missing", () => {
    const dir = join(tmpRoot, "seat-collision");
    mkdirSync(dir);
    const seats = [AGY_COLLIDE_B, AGY_COLLIDE_A].map((conversationId, i) => ({ id: "seat-" + i, conversationId }));
    writeFileSync(join(dir, "seats.json"), JSON.stringify({ seats }));
    const dirs = { ...desktopDirs, antigravityAnnotations: dir, antigravityDb: join(dir, "missing.db") };
    assert.equal(srvTitles.readAllDesktopTitles(dir, dirs).seatedConvPrefixes.has("deadbeef"), false);
    writeFileSync(join(dir, AGY_COLLIDE_A + ".pbtxt"), 'title:"First arrival"');
    const map = srvTitles.readAllDesktopTitles(dir, dirs);
    assert.equal(map.resolve("seat-1"), "First arrival");
    assert.equal(map.resolve("helium-deadbeef"), "");
    assert.equal(map.seatedConvPrefixes.has("deadbeef"), false);
  });

  console.log(`\ncpanel-desktop-titles: ${passed} passed`);
} finally {
  srvTitles.forgetDesktopTitleCaches();
  lanesSrv.forgetKept();
  rmSync(tmpRoot, { recursive: true, force: true });
}

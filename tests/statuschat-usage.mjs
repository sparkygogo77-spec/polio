// Covers: src/features/agents/cpages/modelUsage.ts, src/features/agents/coordpanel/CoordGroupChat.tsx, src/features/agents/cpages/Conversation.tsx, src/features/agents/coordpanel/UsageStrip.tsx, helper/server/usage.ts, src/features/whatsnew/WhatsNew.tsx
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { stripTypeScriptTypes } from "node:module";
import { aggregateUsage, classifyModel, usageIndex } from "../src/features/agents/cpages/modelUsage.ts";
import { readUsage } from "../helper/server/usage.ts";

const lane = { id: "neon:STATUSCHAT", model: "Codex · GPT-6.3 Astra (Medium)" };
for (const effort of ["medium", "high"]) assert.equal(classifyModel({ ...lane, effort }), effort);
assert.equal(classifyModel({ id: "antigravity-neon-1", model: "Gemini Neon" }), "neon");
const run = { id: lane.id, effort: "high", tokens: 1234, contextPct: 63, completedAt: "2026-12-18T00:00:00Z" };
const astraLog = { runs: [run] };
for (const source of [{}, { chats: [lane], codex: { sessions: [{ ...lane, tokens: 0 }] } }]) {
  const index = usageIndex({ ...source, astraLog });
  assert.equal(index.size, 1);
  const data = aggregateUsage([...index.values()], Date.now(), [{ id: "codex", weeklyPct: 35 }]);
  const high = data.rows.find(r => r.key === "high");
  assert.deepEqual([data.total, high.returned, high.average, high.weekly], [1234, 1, 63, 35]);
}

const dir = mkdtempSync(join(tmpdir(), "statuschat-"));
try {
  const path = join(dir, "astra-usage-log.json");
  writeFileSync(path, JSON.stringify(astraLog));
  const feed = readUsage(dir);
  assert.equal(feed.ok, true);
  assert.equal(feed.codex.sessions.filter(c => c.id === run.id).length, 1);
  assert.equal(usageIndex(feed).get(run.id).total, 1234);
  writeFileSync(join(dir, "usage.json"), "{}");
  rmSync(path);
  assert.equal(readUsage(dir).astraLog, null);
} finally { rmSync(dir, { recursive: true, force: true }); }

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const chat = read("src/features/agents/coordpanel/CoordGroupChat.tsx");
const notes = read("src/features/agents/cpages/Conversation.tsx");
// Load the pure helper without mounting either React view.
const source = chat.match(/export function formatStatusLine[^]*?\n\}/)[0];
const { formatStatusLine } = await import("data:text/javascript," + encodeURIComponent(stripTypeScriptTypes(source)));
assert.equal(formatStatusLine("STATUSCHAT: Fixed chat in src/ui.tsx\ncommit abcd1234"), "Fixed chat");
assert.equal(formatStatusLine("CPANELCLEAN · C:\\repo\\panel.tsx Updated the UI. More details."), "Updated the UI.");
// 26 Dec 2026: C128/C130 swapped the views' formatStatusLine call for plain-English cards, and C120 Wave 1 bounded the chat by its parent, not 100dvh.
for (const view of [chat, notes]) assert.match(view, /<StatusLineBadges stats=/);
assert.match(notes, /data-notes-conversation.*flex: "1 1 auto", minHeight: 0, height: "100%", maxHeight: "100%", overflow:"hidden"/);
assert.match(read("src/features/whatsnew/WhatsNew.tsx"), /<header[^]*?What&apos;s New[^]*?Latest Builder updates/);
assert.match(read("helper/server/usage.ts"), /astra-usage-log\.json/);
console.log("PASS status lines, chat layout, updates header and archived Astra usage");

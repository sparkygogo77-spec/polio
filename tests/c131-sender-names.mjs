// Covers: src/features/agents/coordpanel/senderName.ts
// J, 23 Dec 2026: "the chats are just named opus instead of what it actually is". node --import ./tests/lib/ts-resolve.mjs tests/c131-sender-names.mjs
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import "./lib/ts-resolve.mjs";
const { senderName, labelWithIcon, chatName, isBareFamily, shortRun } = await import("../src/features/agents/coordpanel/senderName.ts");
const { normalizeMessages, normalizeProfiles } = await import("../src/features/agents/coordpanel/groupChatModel.ts");

const profiles = normalizeProfiles([
  { id: "antigravity-neon-1", code: "C130", name: "Neon Torch" }, { id: "opus-c129", code: "C129", name: "Opus C129", model: "Opus 5.6" },
  { id: "neon", code: "NEON", name: "Neon", model: "Gemini Neon" }, { id: "opus", code: "OPUS", name: "Opus", model: "Opus 5.5" },
]);
const of = (m, extra = {}) => {
  const [n] = normalizeMessages([{ id: "x", at: "", text: "", ...m }]);
  return senderName({ ...n, profile: profiles.find((p) => p.id === n.fromId), ...extra });
};

/* lane reports */
const lane = { from: "opus", model: "Opus 5.6", effort: "low" };
const a = of({ ...lane, code: "C130_W1A_WAVE5_NOTES", title: "Wave 5 Notes/Usage/Rounds-Void Polish" });
const b = of({ ...lane, code: "C130_W1B_COORD_GROUPS", title: "Coordinator Wave Groups in Stacked Deck" });
assert.deepEqual(a, { icon: "👑", name: "Wave 5 Notes/Usage/Rounds-Void Polish", meta: "C130 · O5.6L", family: "opus" });
assert.equal(b.name, "Coordinator Wave Groups in Stacked Deck");
assert.deepEqual([of({ ...lane, code: "C126_W1_NM_REPAIR" }).name, of({ ...lane, code: "C126_W1_NM_REPAIR" }).meta], ["C126 nm repair", "O5.6L"]);
assert.equal(of({ ...lane, code: "C123_X", title: "Opus 5.6 Low · Wave 2 Grid/Colors" }).name, "Wave 2 Grid/Colors", "the model in front is in the meta");
assert.equal(of({ ...lane, title: "Opus 5.5 Worker" }).name, "Opus 5.5 Worker", "a title that is little else stays whole");
assert.equal(of({ fromId: "x", model: "Sonnet 5.6 (on Opus Low)", title: "Combo B" }).family, "other");

/* coordinators */
assert.equal(of({ fromId: "opus-c129" }).name, "Opus C129");
assert.equal(of({ fromId: "opus-c129", task: "C129_W1_X" }).name, "Opus C129", "naming a lane's code does not make it the lane");
assert.equal(of({ fromId: "antigravity-neon-1" }).name, "Neon Torch (C130)");
assert.deepEqual(of({ fromId: "fable-c131" }), { icon: "👑", name: "Fable C131", meta: "", family: "fable" });
for (const [text, want] of [
  ["C130 Neon Torch online on Seat 1", "Neon Torch (C130)"], ["⚡ Neon Kite (C121): Wave 1 LIVE", "Neon Kite (C121)"],
  ["C112 (Neon Blaze) pushed", "Neon Blaze (C112)"], ["C117 Gale -> C118 Hawk: done", "Neon Gale (C117)"],
  ["@J & C122 Lynx / C125 Onyx — Neon Pulse (C126) sync", "Neon Pulse (C126)"], ["@coords: Neon Ridge (C128) is live", "Neon Ridge (C128)"],
  ["C109 sync: 16 runs", "Neon C109"], ["C123 Wave 4 pushed live", "Neon C123"],
  ["C129 Opus has the split", "Neon"], ["@J: Fixed the brown pillar", "Neon"], ["", "Neon"],
]) assert.equal(of({ fromId: "neon", text }).name, want, text);
assert.equal(of({ fromId: "neon", task: "C123_WAVE4_SHIPPED", text: "C123 Neon Mist retiring" }).name, "Neon Mist (C123)");
assert.equal(of({ fromId: "opus", text: "Opus C129 started" }).name, "Opus C129");
assert.equal(of({ fromId: "neon" }).family, "neon");

/* Astra through Neon, benchmark runs, J, nobody */
assert.deepEqual(of({ fromId: "neon:ASTRA_GUNFEEL_B23R", text: "Paused early" }), { icon: "✦", name: "Astra gunfeel b23r", meta: "", family: "astra" });
assert.equal(of({ fromId: "neon:C117_WAVE4_POLISH" }).name, "C117 wave4 polish");
assert.equal(of({ fromId: "dsr50_sonnet_med" }).name, "Dsr50 sonnet med");
assert.deepEqual(of({ fromId: "j" }), { icon: "", name: "You", meta: "", family: "j" });
assert.equal(of({}).name, "Agent");

/* a chat of the feed */
assert.equal(of({ fromId: "q1" }, { chat: { id: "q1", code: "TORCHY", name: "Long name", namedAt: "2026" } }).name, "TORCHY");
assert.equal(chatName({ id: "q1", code: "C96", name: "Astra" }), "C96");
assert.equal(chatName({ id: "q1", code: "COORDINATOR", name: "Mob review" }), "Mob review");
assert.equal(labelWithIcon("antigravity-neon-1", "Neon Torch"), "⚡ Neon Torch");
assert.equal(labelWithIcon("antigravity-neon-1", "antigravity-neon-1"), "⚡ Neon");
assert.equal(labelWithIcon("opus-c129"), "👑 Opus C129");
assert.equal(labelWithIcon("x", "Mob review", "Opus 5.6"), "👑 Mob review");
assert.equal(labelWithIcon("neon:alpha"), "✦ Astra · alpha");
assert.equal(labelWithIcon(null, "⚡ Neon"), "⚡ Neon");
assert.equal(labelWithIcon(undefined), "Agent");
assert.deepEqual([shortRun("Fable 5.2", "xhigh"), shortRun("", "low")], ["F5.2XH", ""]);

/* the real feed, when this PC has it */
const file = process.env.GROUPCHAT_FILE ?? fileURLToPath(new URL("../../handovers/coord-groupchat.json", import.meta.url));
if (existsSync(file)) {
  const real = JSON.parse(readFileSync(file, "utf8")), byId = new Map(normalizeProfiles(real.coordinators).map((p) => [p.id, p]));
  const said = normalizeMessages(real.messages).map((m) => ({ m, n: senderName({ ...m, profile: byId.get(m.fromId) }) }));
  const bare = said.filter((x) => isBareFamily(x.n.name)), left = {};
  for (const x of bare) { const k = `${x.m.fromId}: ${x.m.text.slice(0, 60).replace(/\s+/g, " ")}`; left[k] = (left[k] ?? 0) + 1; }
  console.log(`real feed: ${bare.length} of ${said.length} read as a bare family word; ${new Set(said.map((x) => x.n.name)).size} different names`);
  for (const [k, c] of Object.entries(left).sort((x, y) => y[1] - x[1]).slice(0, 3)) console.log(`  ${c}x ${k}`);
  if (process.env.SHOW) for (const x of said) console.log(`${x.n.icon} ${x.n.name} | ${x.n.meta} <- ${x.m.fromId}`);
  assert.ok(bare.length < said.length / 5, "most senders have a name of their own");
}
console.log("PASS sender names");

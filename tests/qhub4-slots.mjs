// 💬 QHUB4 Part 4 item 2 (J, 29 Nov: "since 5 is the max make that the max allowed on the slide bar"): the chat slider
// goes 1 to 5, and a value saved above 5 (Helper's limits.json or this browser) reads as 5. No server.
// Run: node tests/qhub4-slots.mjs
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const room = await import("../src/features/agents/limits/room.ts");
assert.equal(room.SLOTS_MAX, 5, "the slider's top is 5");
assert.equal(room.clampSlots(9), 5, "a saved 9 shows as 5");
const lim = await import("../helper/server/limits.ts");
assert.equal(lim.CHAT_SLOTS_MAX, 5, "the Helper takes at most 5");
const file = join(mkdtempSync(join(tmpdir(), "qhub4-slots-")), "limits.json");
writeFileSync(file, JSON.stringify({ chatSlots: 9 }));
const r = lim.readLimits(file);
assert.equal(r.ok && r.chatSlots, 5, "limits.json saying 9 reads as 5");
assert.equal(lim.setChatSlots(file, { chatSlots: 6 }).ok, false, "6 is refused");
const ui = readFileSync(new URL("../src/features/agents/limits/ChatRoom.tsx", import.meta.url), "utf8");
assert.match(ui, /clampSlots\(r\.chatSlots\)/, "the slider clamps what the Helper says");
console.log("qhub4-slots: all checks passed");

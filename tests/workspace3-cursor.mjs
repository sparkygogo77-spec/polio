#!/usr/bin/env node
/**
 * 🧭 WORKSPACE3 (J, 29 Nov ~22:00: "the workspace cursor is also messing with my thing i think its in the wrong
 * place?"): a chat's 👾 LIVEWORK cursor stood over his C-Panel because the chat wrote a TEST that names a part's data
 * attribute. A chat counts as working on a part J marked only when it changes the part's own file, or the Builder's
 * source that names it; a test, note, script or PR body naming it draws nothing.
 *
 *   node tests/workspace3-cursor.mjs
 *
 * Red on base (the test file and the note count), green on the branch. No server. Covers:
 * src/features/agents/livework/live.ts (touches, workingOf).
 */
import assert from "node:assert/strict";

const L = await import("../src/features/agents/livework/live.ts");
const now = Date.now(), at = new Date(now - 5_000).toISOString();
const part = { at: new Date(now - 60_000).toISOString(), n: 1, nodeId: "", attr: "data-manager-column-body", owner: "", name: "", file: "" };
const ev = (file, add) => ({ at, chat: "local_ws3", kind: "edit", file, folder: "work-modlib", add, lines: 1, gone: 0 });
const chats = new Map([["local_ws3", { id: "local_ws3", name: "WORKSPACE3", code: "WORKSPACE3", emoji: "🧭", lane: "workspace3", state: "work", sentAt: null, lastSeen: "", history: [], helper: false, kind: "lane" }]]);
const shows = (e) => L.workingOf([e], [part], chats, now).length > 0;

assert.equal(shows(ev("tests/workspace3.mjs", 'await page.waitForSelector("[data-manager-column-body]")')), false, "a test naming the part draws no cursor");
assert.equal(shows(ev("handovers/open/workspace3.md", "the [data-manager-column-body] hides")), false, "a note naming it draws none");
assert.equal(shows(ev("C:/Users/Josh/Downloads/Pleo/agents/kits/tools/x.mjs", "data-manager-column-body")), false, "a script naming it draws none");
assert.equal(shows(ev("src/features/agents/AgentsManager.tsx", '<div data-manager-column-body="" hidden>')), true, "the Builder's source naming it still draws it");
assert.equal(shows(ev("C:\\Users\\Josh\\Downloads\\Pleo\\work-modlib\\src\\core\\ui\\molten.css", "[data-manager-column-body] { }")), true, "…by a Windows path too");
assert.equal(L.workingOf([ev("tests/any.mjs", "x")], [{ ...part, file: "tests/any.mjs" }], chats, now).length, 1, "a part whose own file is changed still draws it");
console.log("workspace3-cursor: all checks passed");

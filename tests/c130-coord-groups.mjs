// Covers: src/features/agents/coordpanel/swarmStackModel.ts, src/features/agents/coordpanel/UnifiedGroupDeck.tsx
// node --import ./tests/lib/ts-resolve.mjs tests/c130-coord-groups.mjs   (no browser)
// J, 23 Dec 2026: "just have the coordinators as the groups and each has their waves that are active and completed collapsed one".
import * as termsPlain from "./lib/terms-plain.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import "./lib/ts-resolve.mjs";
import * as React from "react";
import * as jsx from "react/jsx-runtime";
import { JSDOM } from "jsdom";

const stack = await import("../src/features/agents/coordpanel/swarmStackModel.ts");
const model = await import("../src/features/agents/coordpanel/groupChatModel.ts");
const titlesOf = await import("../src/features/agents/desktopTitle.ts");
const cost = await import("../src/features/agents/coordpanel/tokenCostModel.ts");
let passed = 0;
const ok = async (name, fn) => { await fn(); passed++; console.log("  ✓ " + name); };
const at = (min) => new Date(Date.UTC(2026, 11, 23, 16, min)).toISOString();
const msg = (id, min, text, more = {}) => ({ id, at: at(min), fromId: "neon", text, ...more });
const group = (messages, panes = [], profiles = []) => stack.groupStacksByCoordinator(stack.buildUnifiedStacks(messages, panes, profiles));
const find = (groups, key) => groups.find((g) => g.key === key);
const titles = (l) => l.map((s) => s.title);

const feed = [
  msg("a", 1, "⚡ Neon Torch (C130): Wave 1 SHIPPED live", { tokens: 1000 }),
  msg("b", 2, "C130_W1 checked", { tokens: 500 }),
  msg("c", 3, "⚡ Neon Torch (C130): Wave 2 shipped", { tokens: 2000 }),
  msg("d", 4, "C130_W3 running now", { task: "C130_W3" }),
  msg("e", 5, "⚡ Neon Ridge (C128): Wave 1 is waiting for review"),
  msg("f", 6, "Opus C129 here. All set.", { fromId: "opus-c129" }),
  msg("g", 7, "@coords: Neon Quake (C127) is taking Seat 2."),
  msg("h", 8, "@J which one? A or B", { fromId: "astra" }),
];

await ok("the groups are the coordinators, by name, the newest last", () => {
  const g = group(feed);
  assert.deepEqual(g.map((x) => `${x.icon} ${x.label}`), ["⚡ Neon Torch (C130)", "⚡ Neon Ridge (C128)", "🟡 Opus C129", "⚡ Neon Quake (C127)", "💬 Everyone else"]);
  assert.ok(!g.some((x) => /wave/i.test(x.label)));
});
await ok("each holds its active waves and one completed roll-up; C130_W1 and \"Wave 1\" are one wave", () => {
  const t = find(group(feed), "C130");
  assert.deepEqual(titles(t.active), ["Wave 3"]);
  assert.deepEqual(titles(t.completed), ["Wave 1", "Wave 2"]);
  assert.equal(t.completed[0].counts.total, 2);
  assert.equal(t.completedRollup.title, "Completed (2)");
  assert.equal(t.completedRollup.tokens, 3500);
  assert.ok(t.completedRollup.costUsd > 0);
  assert.deepEqual(titles(find(group(feed), "C128").active), ["Wave 1"], "a review needs somebody");
});
await ok("nothing is lost or doubled, and the old stacks stay as they were", () => {
  const before = stack.buildUnifiedStacks(feed, []), copy = JSON.stringify(before);
  const ids = stack.groupStacksByCoordinator(before).flatMap((g) => [...g.active, ...g.completed, ...g.loose].flatMap((s) => s.items.map((i) => i.id)));
  assert.deepEqual(ids.sort(), feed.map((m) => "msg:" + m.id).sort());
  assert.equal(JSON.stringify(before), copy);
  assert.deepEqual(stack.groupStacksByCoordinator([]), []);
});
await ok("wave titles lose the coordinator's name", () => {
  for (const [from, to] of [["C124 W3 Wave", "Wave 3"], ["C124 Nova · Wave 3", "Wave 3"], ["C123 Wave · Wave 4", "Wave 4"], ["C129 · Wave 5", "Wave 5"], ["Group · Wave 2", "Wave 2"], ["Neon Torch (C130) · Wave 3", "Wave 3"], ["C120 CPANEL Wave", "C-Panel wave"], ["Helium Low Builder Swarm", "Helium Low Builder Swarm"], ["Wave 7", "Wave 7"]]) assert.equal(stack.waveTitleInGroup(from), to);
});
await ok("a mixed turn is split, and a lane's id beats a coordinator it only mentions", () => {
  const g = group([
    msg("claude-c126_w2b_fix-1", 1, "Opus low: compared with C124", { fromId: "opus" }),
    msg("claude-c125_w4_x-2", 2, "Opus low: Exit null", { fromId: "opus" }),
  ]);
  assert.deepEqual(g.map((x) => [x.key, [...x.active, ...x.completed].map((s) => s.title)]), [["C126", ["Wave 2"]], ["C125", ["Wave 4"]]]);
});
await ok("a wave is finished on its lanes' last word; a chat still working keeps it active", () => {
  const lane = [msg("1", 1, "started", { task: "C130_W1" }), msg("2", 2, "C130_W1 DONE, was running", { task: "C130_W1" })];
  assert.equal(find(group(lane), "C130").active.length, 0);
  assert.equal(find(group([lane[0]]), "C130").active.length, 1);
  assert.equal(find(group([msg("1", 1, "C130_W1 fixed the blocked page", { stats: { status: "live" } })]), "C130").active.length, 0, "the state sent with it beats a word in it");
  assert.equal(find(group([msg("1", 1, "C130_W1 failed, not done")]), "C130").active.length, 1);
  assert.equal(find(group(lane, [{ id: "p", code: "C130_W1", coordinator: "Neon Torch", live: true, lastSeen: at(1) }]), "C130").active.length, 1);
});
await ok("a message from hours ago keeps no wave active; a live chat does", () => {
  const old = msg("1", 0, "C117_W6 running"), now = msg("2", 200, "Neon Torch (C130) online");
  assert.equal(find(group([old, now]), "C117").active.length, 0);
  assert.equal(find(group([old, now], [{ id: "p", code: "C117_W6", live: true, lastSeen: at(0) }]), "C117").active.length, 1);
});
await ok("a chat goes to the coordinator that runs it, not the seat's former holder", () => {
  const g = group([], [{ id: "x", name: "Fix HUD", coordinator: "Neon Ridge", runBy: "antigravity-neon-4", state: "working", lastSeen: at(1) }]);
  assert.deepEqual(g.map((x) => x.label), ["Neon Ridge (C128)"]);
});
await ok("a coordinator nobody listed is named from its own words", () => {
  assert.equal(group([msg("1", 1, "⚡ Neon Umbra (C131) is live")])[0].label, "Neon Umbra (C131)");
  assert.equal(group([msg("1", 1, "C140_W1 begun")])[0].label, "C140");
});

/* The deck, drawn and pressed. */
const ts = createRequire(import.meta.url)("typescript");
const dom = new JSDOM("<main></main>", { url: "http://localhost/" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
const { createRoot } = await import("react-dom/client");
const { outputText } = ts.transpileModule(readFileSync(new URL("../src/features/agents/coordpanel/UnifiedGroupDeck.tsx", import.meta.url), "utf8"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } });
const deck = {}, mods = { react: React, "react/jsx-runtime": jsx, "@/features/terms/TermText": termsPlain, "./groupChatModel": model, "./tokenCostModel": cost, "./swarmStackModel": stack, "../desktopTitle": titlesOf, "./files/DocOver": { openDoc() {} }, "./FullReportDrawer": { FullReportDrawer: () => null } };
new Function("exports", "require", outputText)(deck, (k) => mods[k]);
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const act = (fn) => React.act(async () => fn());
const click = (s) => act(() => { assert.ok($(s), "nothing at " + s); $(s).click(); });
const type = (v) => act(() => { const i = $("input[type=search]"); Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(i, v); i.dispatchEvent(new window.Event("input", { bubbles: true })); });
const keys = () => $$("[data-coord-group]").map((e) => e.dataset.coordGroup);
const has = (id) => !!$(`[data-unified-item='msg:${id}']`);
async function draw(fn) {
  const root = createRoot($("main"));
  await act(() => root.render(React.createElement(deck.UnifiedGroupDeck, { messages: feed, panes: [], profiles: [], colors: {}, usageSessions: [] })));
  try { await fn(); } finally { await act(() => root.unmount()); }
}
await ok("deck: active waves stand open, completed ones wait in one folded row", () => draw(async () => {
  assert.deepEqual(keys(), ["C130", "C128", "C129", "C127", "group"]);
  assert.ok(has("d") && !has("a") && !has("c"));
  assert.match($("[data-completed-waves='C130']").textContent, /Completed \(2\).*4k tok.*\$/i);
  assert.equal($$("[data-completed-waves]").length, 1);
  await click("[data-completed-toggle]");
  assert.deepEqual($$("[data-completed-waves='C130'] [data-unified-stack]").map((e) => e.dataset.stackOpen), ["0", "0"]);
  await click("[data-completed-toggle]");
  assert.equal($("[data-completed-waves='C130'] [data-unified-stack]"), null);
}));
await ok("deck: a coordinator folds, and Expand all / Collapse all reach every level", () => draw(async () => {
  await click("[data-coord-group='C130'] [data-coord-head]");
  assert.ok(!has("d") && $("[data-coord-group='C130'] [data-coord-headline]"));
  await click("[data-expand-all-stacks]");
  for (const m of feed) assert.ok(has(m.id), m.id);
  await click("[data-expand-all-stacks]");
  assert.equal($$("[data-unified-item]").length, 0);
  assert.equal(keys().length, 5);
}));
await ok("deck: search opens a completed wave it finds; the pills and @J narrow the groups", () => draw(async () => {
  await type("C130_W1");
  assert.ok(has("b") && !has("d"));
  assert.deepEqual(keys(), ["C130"]);
  await type("");
  assert.ok(!has("b") && has("d"), "and folds again after");
  await click("[data-coord-pill='C128']");
  assert.deepEqual(keys(), ["C128"]);
  await click("[data-coord-pill='C128']");
  await click("[data-at-j-filter]");
  assert.deepEqual($$("[data-unified-item]").map((e) => e.dataset.unifiedItem), ["msg:h"]);
}));
dom.window.close();
console.log(`c130-coord-groups: ${passed} passed`);

// Covers: src/features/agents/cpages/Conversation.tsx, src/features/agents/cpages/AllInOneCoordPanel.tsx, src/features/agents/coordpanel/CoordGroupChat.tsx, src/features/agents/taskline/TaskLine.tsx
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import * as rules from "../src/features/agents/taskline/lineRules.ts";
import * as live from "../src/features/agents/replies/coordLive.ts";

const require = createRequire(import.meta.url);
const source = path => readFileSync(new URL("../src/features/agents/" + path + ".tsx", import.meta.url), "utf8");
function compile(code, imports) {
  const { outputText } = ts.transpileModule(code, { compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
  } });
  const exports = {};
  new Function("exports", "require", outputText)(exports, name => imports[name] ?? require(name));
  return exports;
}

const chat = source("coordpanel/CoordGroupChat");
const conversation = source("cpages/Conversation");
const panel = source("cpages/AllInOneCoordPanel");
assert.doesNotMatch(panel, /data-allinone-box=\{id\} draggable/);
assert.match(panel, /<span aria-hidden draggable/);
for (const component of [chat, conversation]) {
  assert.equal(component.match(/=\s*usePollRows</g)?.length, 2);
  assert.match(component, /overscrollBehavior: "contain"/);
}
assert.doesNotMatch(conversation, /el\.querySelectorAll\("\[data-cascade\]/);
const calls = [];
const { usePollRows } = compile('import * as React from "react";\n' +
  chat.slice(chat.indexOf("export function usePollRows"), chat.indexOf("export type CoordProfile")), {
  react: { useState: () => [[], rows => calls.push(rows)], useRef: current => ({ current }), useCallback: fn => fn },
});
const [, accept] = usePollRows();
const batch = [{ id: "a", text: "Hello" }, { id: "b", text: "Last" }];
accept([]);
accept(batch);
accept(structuredClone(batch));
assert.equal(calls.length, 1);
assert.equal(calls[0], batch);
accept([{ ...batch[0], text: "Edited" }, batch[1]]);
accept([...batch, { id: "c" }]);
assert.equal(calls.length, 3);

const now = Date.now();
const phase = "Planning next action", tool = "Preparing tool calls (1)";
const session = { id: "neon", steps: [], live: { busy: true, doing: phase, doingAt: now, turnAt: now } };
const { TaskLine, Whole, Expanded, normalizeTasks } = compile(source("taskline/TaskLine") +
  "\nexport { Whole, Expanded, normalizeTasks };", {
  "./lineRules": rules, "../replies/coordLive": live, "../lanes": {}, "../manager": {}, "@/features/usage/UsageStrip": {},
  "../coordpanel/peek/store": { loadOpen() {}, usePeekOpen: select => select({ work: {} }) },
  "../feed": { useLive: select => select({ lanes: {} }) },
  "../graph/useTokens": { useTokensLive() {}, useTokenStore: select => select({ byId: { neon: session } }) },
});
const tasks = [{ title: " Verify seat ", done: true }, { title: "Launch lanes", done: false }, null, { title: " " }];
const normalized = normalizeTasks(tasks);
assert.deepEqual(normalized, [{ title: "Verify seat", done: true }, tasks[1]]);
assert.deepEqual(normalizeTasks([{ content: "Verify seat", status: "completed" }]), normalized.slice(0, 1));
const coord = { id: "neon", name: "Neon", code: "C99", history: [], tasks, status: tool };
const scrub = text => text;
const render = (component, props) => renderToStaticMarkup(React.createElement(component, { now, scrub, ...props }));
const compact = status => render(TaskLine, { coord: { ...coord, status }, chats: [], tones: new Map(), coordTone: "blue" });
const [a] = rules.lineAgents([{ ...coord, tasks: normalized, toolStatus: tool, busy: true, doing: phase }], [], [], now);
const summary = compact(tool);
const expanded = render(Expanded, { agents: [a] });
/* C117: the rolling line is one line, so its task list shows in the opened row (Whole) and the line says how many are done. */
assert.doesNotMatch(summary, /<ul/);
assert.match(summary, /data-task-line-done=""[^>]*>✓ 1\/2</);
for (const html of [expanded, render(Whole, { a })]) {
  assert.match(html, /aria-label="Done".*Verify seat.*aria-label="Pending".*Launch lanes/s);
}
for (const html of [summary, expanded]) {
  assert.ok(html.includes(">" + tool + "<"));
  assert.ok(html.includes(">" + phase + "<"));
}
assert.equal(compact(" " + phase + " ").split(">" + phase + "<").length, 2);
console.log("PASS stable chat polls, handle-only dragging, distinct statuses and Work checklists");

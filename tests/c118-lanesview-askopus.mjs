// Covers: helper/claude/local.ts, helper/claude/opus.ts, helper/server/lanes.ts, src/features/agents/taskline/TaskLine.tsx
import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { forBuilder } from "../helper/server/lanes.ts";
import { opusServer } from "../helper/claude/local.ts";
import { streamOpus, opusArgs } from "../helper/claude/opus.ts";
import { ASK_OPUS_ON, keepAgent, nextLane, paneKey, lineAgents, lineWords, parseWork, phaseOf } from "../src/features/agents/taskline/lineRules.ts";
import { readReply } from "../src/features/agents/taskline/pane.ts";

const now = Date.now();
const raw = { id: "moon", code: "C112_MOON", state: "need", last: "Exit null", commit: "abcdef1", tasks: [{ content: "Build", status: "completed", pid: 1 }], status: "Tests passed", toolStatus: "Exit null" };
const [worker] = forBuilder({ coordinators: [{ chats: [raw] }] }).coordinators[0].chats;
assert.deepEqual(worker.tasks, [{ title: "Build", done: true }]);
assert.equal(worker.status, "Tests passed");
assert.equal(worker.last, "Exit null", "sent as written, so the Builder can tell a dead run");
assert.doesNotMatch(JSON.stringify({ ...worker, last: "" }), /Exit null|pid/i);
/* A dead run goes through the Helper's feed and still leaves the view. */
for (const state of ["need", "work", "done"]) {
  const [dead] = forBuilder({ coordinators: [{ chats: [{ id: "dead", name: "dead", state, last: "Exit null", lastSeen: new Date(now - 3 * 3600_000).toISOString() }] }] }).coordinators[0].chats;
  assert.equal(keepAgent(dead, new Set(), "C1", now), false, state);
}
const events = parseWork([{ text: "[Work] 🌙 C112_MOON | Working | Exit null", at: new Date(now - 500).toISOString() }]);
const rows = lineAgents([{ ...worker, last: "Committed", kind: "lane", tokens: 42, seen: now },
  { id: "green", kind: "lane", code: "C112_GREEN", state: "work", last: "Exit null" },
  { id: "audit", kind: "lane", code: "C113_UI_AUDIT", state: "need", last: "Which?" }], events, [], now);
assert.equal(rows.length, 3);
const moon = rows.find(a => a.id === "moon");
assert.equal(moon.phase, "returned");
assert.equal(moon.tokens, 42);
assert.equal(lineWords(moon).words, "Committed");
assert.equal(phaseOf({ last: "Committed abcdef1" }, null, now), "returned");
assert.equal(phaseOf({ last: "Running via Antigravity Neon", lastAt: now }, null, now), "active");
assert.equal(phaseOf({ state: "need", busy: true }, { status: "Open" }, now), "active");
assert.equal(nextLane(rows, "moon", "active").id, "green");
assert.equal(nextLane(rows, "green", "needs").id, "audit");
assert.equal(nextLane(rows, rows.at(-1).id, "next"), rows[0]);
assert.equal(nextLane(rows, rows[0].id, "previous"), rows.at(-1));
const key = { altKey: true, code: "KeyI" };
assert.equal(paneKey(key, { closest: () => null }), "input");
for (const selector of ["input", "textarea", "select", "[contenteditable]", "[data-play-controls]", "canvas"]) {
  assert.equal(paneKey(key, { closest: s => s.split(",").includes(selector) }), undefined);
}
assert.equal(paneKey({ ...key, ctrlKey: true }, { closest: () => null }), undefined);

let paired = false, child, exited, starts = 0;
const fake = String.raw`
let p = "";
process.stdin.setEncoding("utf8").on("data", s => p += s).on("end", () => {
  const line = x => console.log(JSON.stringify(x));
  const delta = text => line({ type:"stream_event", event:{ type:"content_block_delta", delta:{ type:"text_delta", text } } });
  if (p === "fail") return line({ type:"result", is_error:true, result:"secret" });
  if (p === "broken") return console.log("{");
  if (p === "stop") { delta("started"); setInterval(() => {}, 1000); return; }
  if (p !== "fallback") {
    delta(p);
    delta("🍀");
    line({ type:"assistant", message:{content:[{type:"text",text:p}]} });
  }
  line({ type:"result", subtype:"success", result:p });
});
`;
const server = opusServer(async () => paired, (body, res) => streamOpus(body, res, () => {
  starts++;
  child = spawn(process.execPath, ["-e", fake, "--", ...opusArgs], { shell: false, windowsHide: true });
  exited = once(child, "close");
  return child;
}), true);
server.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port + "/ask-opus";
const post = (prompt, origin = "https://polio-two.vercel.app", signal) => fetch(url, {
  method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ prompt }), signal,
});
/* Held back: with the switch as shipped the door refuses even the paired Builder, and starts nothing. */
assert.equal(ASK_OPUS_ON, false);
const shut = opusServer(async () => true, () => assert.fail("a held-back door started a run"));
shut.listen(0, "127.0.0.1");
await once(shut, "listening");
for (const method of ["POST", "OPTIONS"]) {
  const r = await fetch("http://127.0.0.1:" + shut.address().port + "/ask-opus", { method, headers: { origin: "https://polio-two.vercel.app", "content-type": "application/json" }, body: method === "POST" ? '{"prompt":"hi"}' : undefined });
  assert.equal(r.status, 403);
}
shut.closeAllConnections();
shut.close();
const tools = readFileSync(new URL("../src/features/agents/taskline/AskOpus.tsx", import.meta.url), "utf8");
assert.match(tools, /ASK_OPUS_ON \? <Button[^\n]*Ask Opus<\/Button> : null/);
assert.match(tools, /ASK_OPUS_ON \? <div[^\n]*<AskOpus /);
try {
  assert.equal((await post("hi")).status, 403);
  paired = true;
  assert.equal((await post("hi", "http://localhost:3000")).status, 403);
  assert.equal((await post(" ")).status, 400);
  assert.equal((await post("a".repeat(8001))).status, 400);
  assert.equal(starts, 0);
  const prompt = "--help && echo $HOME | %PATH%\n\"quoted\"";
  const parts = [];
  await readReply(await post(prompt), s => parts.push(s));
  assert.deepEqual(parts, [prompt, "🍀"]);
  assert.ok(!child.spawnargs.includes(prompt));
  assert.ok(child.spawnargs.includes("stream-json") && child.spawnargs.includes("--include-partial-messages"));
  await readReply(await post("fallback"), s => assert.equal(s, "fallback"));
  await assert.rejects(readReply(await post("fail"), assert.fail), /Opus failed/);
  await exited;
  await assert.rejects(readReply(await post("broken"), assert.fail), /Invalid Claude/);
  await exited;
  const controller = new AbortController();
  const reply = await post("stop", undefined, controller.signal);
  const closed = once(child, "close", { signal: AbortSignal.timeout(5000) });
  assert.equal((await post("busy")).status, 409);
  await assert.rejects(readReply(reply, () => controller.abort()), { name: "AbortError" });
  await closed;
  assert.ok(child.killed);
  console.log("ok worker state, pane keys, local gate, stdin, streaming, fallback, errors and stop");
} finally {
  child?.kill();
  server.closeAllConnections();
  server.close();
}

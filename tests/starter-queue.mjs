// 🚀 STARTER: the C-Panel queue (src/features/agents/queue/queue.ts) and the lane scripts agents/queue/successor.mjs and
// last.mjs, with no server. Run: node tests/starter-queue.mjs   (Node 24 runs the import-free .ts directly)
// The scripts live in Pleo (the folder above work-*); each run uses copies in a temp folder (LANES_FILE), never J's files.
import assert from "node:assert/strict";
import { ALL_CHATS, doorOf, phoneWords } from "../src/features/agents/queue/start/phone.ts";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { preparedOf, workingOf, followOns, queueWords, startPrompt, startLink, startPress, stopPress, newCoordinatorPrompt, PLEO_FOLDER } from "../src/features/agents/queue/queue.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PLEO = process.env.POLIO_TURBO_ROOT || path.resolve(HERE, "..", "..");
let n = 0; const ok = (name, fn) => { fn(); n++; console.log(`ok ${n} ${name}`); };

// A sample lanes.json: one coordinator, two working, one finished with a follow-on, two prepared (one twice), one archived.
const C = "local_coord";
const sample = () => ({ coordinators: [{ id: C, name: "Coordinator 9", chats: [
  { id: C, kind: "coordinator", state: "work", code: "C9" },
  { id: "local_a", code: "WEB3", emoji: "🕸", kind: "lane", state: "done", runBy: C, area: "Mod" },
  { id: "local_b", code: "CPANEL7", emoji: "🖥", kind: "lane", state: "work", runBy: C, area: "Builder" },
  { id: "local_c", code: "TREX", emoji: "🦖", kind: "lane", state: "need", runBy: C, area: "Mod" },
  { id: "pending:WEB4", code: "WEB4", emoji: "🕸", title: "Real rope", kind: "lane", state: "work", runBy: C, model: "Opus 5.5", effort: "medium", kit: "builder-lane", lane: "web4", after: "WEB3", area: "Mod" },
  { id: "pending:DRAWBOX", code: "DRAWBOX", emoji: "🔲", title: "Draw a box", kind: "lane", state: "work", runBy: C, lane: "drawbox", area: "Builder" },
  { id: "pending:DRAWBOX", code: "DRAWBOX", kind: "lane", state: "work", runBy: C },
  { id: "pending:OLD", code: "OLD", kind: "lane", state: "work", archived: true, runBy: C },
] }] });

// Line 2: the queue reads a sample lanes.json.
ok("prepared: pending rows not finished, once each", () => assert.deepEqual(preparedOf(sample()).map((x) => x.code), ["WEB4", "DRAWBOX"]));
ok("working: real lane chats only (pending rows say work too)", () => assert.equal(workingOf(sample()), 2));
ok("no feed: working is unknown, not 0", () => assert.equal(workingOf(null), null));
ok("the status line words", () => { assert.equal(queueWords(2, 2, 5), "2 prepared · 2 working of 5"); assert.equal(queueWords(0, null, 5), "0 prepared · up to 5 at once"); });
ok("a finished pane's next", () => { const f = sample(); assert.deepEqual(followOns(f, f.coordinators[0].chats[1]).map((x) => x.code), ["WEB4"]); assert.deepEqual(followOns(f, f.coordinators[0].chats[2]), []); });

// Line 2c: Start writes the right thing.
ok("the id goes on the row before any work, and a refusal stops the chat", () => {
  const p = startPrompt(sample().coordinators[0].chats[4]);
  assert.ok(p.indexOf("start-lane.mjs --started WEB4") < p.indexOf("node agents/start.mjs WEB4")); assert.match(p, /if it refuses, another chat already has this job/);
});
ok("a phone's message: the words J would write, then how it is done", () => {
  assert.equal(phoneWords(["WEB4"]).split("\n")[0], "start WEB4");
  assert.equal(phoneWords(["3", "7"], "make it red").split("\n").slice(0, 2).join("|"), "start 3 7|make it red");
});
ok("a phone is only ever sent to a chat on claude.ai", () => {
  assert.equal(doorOf({ url: "https://claude.ai/code/session_01FvkYfABCD" }), "https://claude.ai/code/session_01FvkYfABCD");
  for (const bad of [null, {}, { url: null }, { url: "https://evil.example/session_01FvkYfABCD" }, { url: "javascript:alert(1)" }]) assert.equal(doorOf(bad), ALL_CHATS);
});
ok("start line: kit, start.mjs, --started, brief", () => {
  const p = startPrompt(sample().coordinators[0].chats[4]);
  for (const w of ["kit-builder-lane", "node agents/start.mjs WEB4", "start-lane.mjs --started WEB4", "handovers/open/web4-brief.md", "finish.mjs WEB4", "Opus 5.5 medium"]) assert.ok(p.includes(w), w);
});
ok("start link: the app's new-chat link, folder Pleo", () => {
  const u = new URL(startLink(sample().coordinators[0].chats[5]));
  assert.equal(u.protocol, "claude:"); assert.equal(u.host + u.pathname, "code/new");
  assert.equal(u.searchParams.get("folder"), PLEO_FOLDER); assert.match(u.searchParams.get("q"), /lane DRAWBOX/);
});
ok("start press (phone): a continue press the Helper knows", () => { const p = startPress(sample().coordinators[0].chats[5]); assert.equal(p.kind, "continue"); assert.equal(p.target, "pending:DRAWBOX"); assert.match(p.text, /drawbox-brief\.md/); });
ok("stop press: words to the chat", () => { const p = stopPress({ id: "local_b" }); assert.equal(p.kind, "say"); assert.equal(p.target, "local_b"); assert.match(p.text, /Stop/); });
ok("new coordinator line: handover.mjs with the old id and number, the model, J's words", () => {
  const p = newCoordinatorPrompt({ oldId: C, oldN: 9, model: "Opus 5.5", effort: "medium", words: "carry on", mode: "carry" });
  for (const w of ["kit-coordinator", `handover.mjs ${C} 9`, "NEW-COORDINATOR-SEQUENCE.md", "Opus 5.5 medium", "carry on"]) assert.ok(p.includes(w), w);
});

// Line 3 and 4: the scripts, on copies.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "starter-"));
fs.mkdirSync(path.join(tmp, "open"));
const lanes = path.join(tmp, "lanes.json");
const run = (script, args, lanesJson) => { if (lanesJson) fs.writeFileSync(lanes, JSON.stringify(lanesJson)); return spawnSync(process.execPath, [path.join(PLEO, "agents", "queue", script), ...args], { env: { ...process.env, LANES_FILE: lanes, SPENT_TEST: JSON.stringify({ context: 600_000, tokens: 12_000_000 }) }, encoding: "utf8", input: "" }); };
try {
  ok("successor.mjs on a copy of web3.md makes a WEB4 brief and row", () => {
    fs.copyFileSync(path.join(PLEO, "handovers", "open", "web3.md"), path.join(tmp, "open", "web3.md"));
    fs.copyFileSync(path.join(PLEO, "handovers", "open", "web3-brief.md"), path.join(tmp, "open", "web3-brief.md"));
    const j = sample(); j.coordinators[0].chats = j.coordinators[0].chats.filter((x) => x.code !== "WEB4");
    const r = run("successor.mjs", ["WEB3", "WEB4"], j);
    assert.equal(r.status, 0, r.stderr);
    const brief = fs.readFileSync(path.join(tmp, "open", "web4-brief.md"), "utf8");
    assert.match(brief, /^Kit: builder-lane/); assert.match(brief, /# 🕸 WEB4: WEB3's jobs left: Item model everywhere/);
    assert.match(brief, /\n1\. \*\*7 Item model everywhere\*\*/); assert.match(brief, /mc-web4/); assert.match(brief, /Read first, whole: `handovers\/open\/web3\.md`/);
    const row = JSON.parse(fs.readFileSync(lanes, "utf8")).coordinators[0].chats.find((x) => x.id === "pending:WEB4");
    assert.equal(row.after, "WEB3"); assert.equal(row.runBy, C); assert.equal(row.brief, "handovers/open/web4-brief.md");
    assert.deepEqual(followOns(JSON.parse(fs.readFileSync(lanes, "utf8")), { id: "local_a", code: "WEB3" }).map((x) => x.code), ["WEB4"]);
  });
  ok("successor.mjs never overwrites", () => { const r = run("successor.mjs", ["WEB3", "WEB4"]); assert.notEqual(r.status, 0); });
  ok("last.mjs: others working → not the last", () => { const r = run("last.mjs", ["CPANEL7", "--dry-run"], sample()); assert.equal(r.status, 0); assert.match(r.stdout, /Not the last: 1 working \(🦖 TREX\), 2 prepared/); });
  ok("last.mjs: only prepared left → still not the last", () => {
    const j = sample(); for (const x of j.coordinators[0].chats) if (x.id === "local_c") x.state = "done";
    const r = run("last.mjs", ["CPANEL7", "--dry-run"], j); assert.match(r.stdout, /Not the last: 0 working \(none\), 2 prepared/);
  });
  ok("last.mjs: none left → the close (jar swap, merges live)", () => {
    const j = sample(); j.coordinators[0].chats = j.coordinators[0].chats.filter((x) => !x.id.startsWith("pending:") || x.archived); for (const x of j.coordinators[0].chats) if (x.id === "local_c") x.state = "done";
    const r = run("last.mjs", ["CPANEL7", "--dry-run"], j);
    assert.match(r.stdout, /is the last of its batch/); assert.match(r.stdout, /jar\/swap\.mjs/); assert.match(r.stdout, /stuck-merges\.mjs --min 0/);
  });
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
console.log(`\n${n} passed`);

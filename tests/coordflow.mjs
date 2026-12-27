/**
 * 🧭 COORDFLOW (J, 8 Dec 2026): the coordinator's task list as dots over its bar with the merge as the last dot, model
 * chips that queue briefs two to a chat, and the token feed's empty answer on the live site. No server.
 *
 *   node tests/coordflow.mjs
 * Covers: helper/feeds/tokens.ts (foldPlan), src/features/agents/coordpanel/taskDots.ts,
 *   src/features/agents/queue/chips.ts, ModelChips.tsx, src/features/agents/graphs/ColumnGraph.tsx,
 *   src/app/api/lanes/tokens/route.ts, src/features/agents/AgentsManager.tsx
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log(`ok ${n} ${name}`); };
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

const feed = await import("../helper/feeds/tokens.ts");
const D = await import("../src/features/agents/coordpanel/taskDots.ts");
const C = await import("../src/features/agents/queue/chips.ts");

const T = (m) => new Date(Date.UTC(2026, 11, 11, 16, m)).toISOString();
const u = { input_tokens: 2, cache_creation_input_tokens: 10, cache_read_input_tokens: 100, output_tokens: 5 };
const step = (id, m, name, input) => ({ type: "assistant", timestamp: T(m), message: { id, usage: u, content: [{ type: "tool_use", name, input }] } });

ok("the feed rebuilds a chat's task list from its update_plan calls", () => {
  const f = feed.newFold();
  const lines = [
    { type: "user", timestamp: T(0), message: { content: "Start" } },
    step("a", 1, "mcp__ccd_turn__update_plan", { items: [{ content: "Read the brief", status: "in_progress" }, { content: "Build it C:\\Users\\J\\x.ts", status: "pending" }, { content: "Test", status: "pending" }], scope: "first_task" }),
    step("b", 2, "mcp__ccd_turn__update_plan", { advance: true }),
  ];
  for (const l of lines) feed.foldLine(f, JSON.stringify(l));
  assert.deepEqual(f.plan.items.map((x) => x.status), ["completed", "in_progress", "pending"]);
  assert.ok(!f.plan.items[1].content.includes("Users"), "a path never leaves the PC");
  feed.foldLine(f, JSON.stringify(step("c", 3, "mcp__ccd_turn__update_plan", { done: [2], start: 3 })));
  assert.deepEqual(f.plan.items.map((x) => x.status), ["completed", "completed", "in_progress"]);
  feed.foldLine(f, JSON.stringify(step("d", 4, "mcp__ccd_turn__wrap_up", { recap: "x" })));
  assert.equal(f.plan.done, true);
  assert.ok(f.plan.items.every((x) => x.status === "completed"));
});

ok("readTokens carries the plan to the Builder", () => {
  const root = mkdtempSync(join(tmpdir(), "coordflow-"));
  const pleo = join(root, "pleo"), projects = join(root, "projects");
  mkdirSync(join(pleo, "agents", "hooks", "sessions"), { recursive: true });
  mkdirSync(join(projects, "p"), { recursive: true });
  writeFileSync(join(pleo, "agents", "hooks", "sessions", "s1.json"), JSON.stringify({ hostId: "local_c", session_id: "s1", lastSeen: new Date().toISOString() }));
  writeFileSync(join(projects, "p", "s1.jsonl"), [
    { type: "user", timestamp: new Date().toISOString(), message: { content: "go" } },
    { ...step("a", 1, "mcp__ccd_turn__update_plan", { items: [{ content: "Merge the lanes", status: "in_progress" }] }), timestamp: new Date().toISOString() },
  ].map((x) => JSON.stringify(x)).join("\n") + "\n");
  /* Not this PC's own Antigravity chats, which readTokens lists too. */
  const was = process.env.NEON_BRAIN_DIR;
  process.env.NEON_BRAIN_DIR = join(root, "brain");
  let r;
  try { r = feed.readTokens({ pleo, projects }); }
  finally { if (was === undefined) delete process.env.NEON_BRAIN_DIR; else process.env.NEON_BRAIN_DIR = was; }
  assert.equal(r.ok, true);
  assert.equal(r.chats[0].plan.items[0].content, "Merge the lanes");
});

ok("the dots: the coordinator's tasks, then the merge always last", () => {
  const now = Date.now();
  const chat = { id: "c", at: now, steps: [{ at: now - 1000, what: "Bash: Run the tests", kind: "tool" }], plan: { at: now, done: false, items: [{ content: "A", status: "completed" }, { content: "B", status: "in_progress" }] } };
  const merges = [{ n: 951, title: "NOTES4", state: "ready" }, { n: 950, title: "X", state: "live" }];
  const dots = D.dotsOf(chat, merges, now);
  assert.equal(dots.length, 3);
  assert.equal(dots.at(-1).merge, true);
  assert.equal(dots.at(-1).words, "Merge everything · 1 ready");
  assert.equal(D.doneWords(dots), "1 of 2 done");
  assert.equal(D.nowWords(chat, now), "Bash: Run the tests");
  /* a list finished long ago leaves only the merge dot */
  assert.equal(D.dotsOf({ ...chat, plan: { ...chat.plan, done: true, at: now - D.DONE_KEEP_MS - 1 } }, merges, now).length, 1);
  assert.equal(D.dotsOf(null, [], now)[0].words, "Merge everything · none ready yet");
  const p = D.mergePress("local_c", merges);
  assert.equal(p.kind, "continue");
  assert.equal(p.target, "local_c");
  assert.match(p.text, /951 NOTES4/);
  assert.ok(!p.text.includes("950"), "only ready merges are named");
});

ok("model chips: briefs packed two to a chat, follow-ons ride along, dealt to the chip of their model", () => {
  const prep = [
    { id: "pending:A", code: "A", kit: "builder-lane" },
    { id: "pending:B", code: "B", kit: "builder-lane" },
    { id: "pending:C", code: "C", kit: "builder-lane" },
    { id: "pending:R", code: "R", kit: "research-lane", model: "Sonnet 5.5" },
    { id: "pending:D", code: "D", kit: "console-lane", after: "C" },
  ];
  const runs = C.packRuns(prep);
  assert.deepEqual(runs.map((r) => r.map((x) => x.code).join("+")), ["A+B", "C+D", "R"]);
  assert.ok(runs.every((r) => r.length <= C.PER_CHAT), "never more than two briefs in one chat");
  const dealt = C.dealRuns(runs, ["Opus 5.5", "Sonnet 5.5"]);
  assert.deepEqual(dealt.get("Sonnet 5.5").map((r) => r[0].code), ["C", "R"]);
  assert.deepEqual(dealt.get("Opus 5.5").map((r) => r[0].code), ["A"]);
  const words = C.runPrompt(runs[0], "Opus 5.5");
  assert.match(words, /one chat for 2 lanes/);
  /* 🚀 STARTPAGE (11 Dec): the model is the prompt's first line, in brackets, with what to press. */
  assert.match(words, /\[Opus 5\.5[^\]\n]*: pick it in the model menu, then Send\]/);
  assert.match(C.runLink(runs[2], "Sonnet 5.5"), /^claude:\/\/code\/new\?q=/);
  assert.deepEqual(C.readChips('["Opus 5.5","Nope","Opus 5.5"]'), ["Opus 5.5"]);
  assert.equal(C.chipWords("Haiku 5.5", []), "Haiku 5.5: nothing queued here yet");
});

ok("the Builder draws them: no tasks box, chips on the queue line, the graph in the column", () => {
  const m = src("src/features/agents/AgentsManager.tsx");
  assert.doesNotMatch(m, /CoordTasks/); /* 📝 NOTELINE (J, 11 Dec: "delete this box") */
  assert.match(m, /<ColumnGraph tone=/);
  assert.match(src("src/features/agents/queue/QueueLine.tsx"), /<ModelChips prepared=\{prepared\} \/>/);
});

ok("the live site's token route answers empty, never 404", () => {
  const r = src("src/app/api/lanes/tokens/route.ts");
  assert.ok(!/status: 404/.test(r));
  assert.match(r, /chats: \[\], here: false/);
});

console.log(`\n${n} passed`);

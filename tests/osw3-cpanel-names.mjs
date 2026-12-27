// Covers: src/features/agents/cpages/UsagePage.tsx, src/features/agents/cpages/modelUsage.ts, src/features/agents/running/running.ts, src/features/agents/manager.ts, src/features/agents/askRow.ts, src/features/agents/coordpanel/swarmStackModel.ts, src/features/agents/coordpanel/usageTop.ts, src/features/agents/coordpanel/UnifiedGroupDeck.tsx, src/features/agents/graphs/CostGraph.tsx, src/features/agents/graphs/cost.ts, src/features/agents/graphs/ChatTree.tsx, src/features/agents/graphs/treeShape.ts, helper/server/pcLanes.ts, helper/server/workingChats.ts, helper/feeds/tokens.ts
// node --import ./tests/lib/ts-resolve.mjs tests/osw3-cpanel-names.mjs
// The control panel says each chat's own name, answers land in J's line, totals fold away, every working chat is listed, and
// graph names show on hover. Functions are called and pictures drawn; no server, no browser, nothing of J's is read.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import "./lib/ts-resolve.mjs";
const SITE = new URL("../site.config.ts", import.meta.url).href;
registerHooks({ resolve: (spec, ctx, next) => next(spec === "@site" ? SITE : /^next\/[\w-]+$/.test(spec) ? spec + ".js" : spec, ctx),
  load: (url, ctx, next) => (/\.css$|\/version\/updates\.ts$/.test(url) ? { format: "module", source: "export default {}; export const UPDATES = 0;", shortCircuit: true } : next(url, ctx)) });

const src = "../src/features/agents/";
const React = (await import("react")).default;
const { renderToStaticMarkup } = await import("react-dom/server");
const draw = (C, props) => renderToStaticMarkup(React.createElement(C, props));
const { mergeUsageChats } = await import(src + "cpages/UsagePage.tsx");
const { comparison, usageIndex, aggregateUsage } = await import(src + "cpages/modelUsage.ts");
const running = await import(src + "running/running.ts");
const { askerName, askerWords } = await import(src + "manager.ts");
const ask = await import(src + "askRow.ts");
const stack = await import(src + "coordpanel/swarmStackModel.ts");
const { hourWords } = await import(src + "coordpanel/usageTop.ts");
const { NO_NAME } = await import(src + "cpages/agentchats/rules.ts");
let passed = 0;
const ok = async (name, f) => { try { await f(); passed++; console.log("  ok  " + name); } catch (e) { console.log(" FAIL " + name); throw e; } };

const RAW = "local_3145e5c5-7976-4ad6-a7b1-8f40161efc38", TITLE = "Fix the panel names", now = Date.now();
/* The five names a chat can come with. */
const cases = {
  title: { id: RAW, code: "CPN3", name: "CPN3", desktopTitle: TITLE },
  code: { id: "neon:CPN3", code: "CPN3", name: "CPN3" },
  raw: { id: RAW, code: "", name: RAW },
  bare: { id: "neon:PANEL", code: "PANEL", name: "Opus" },
  typed: { id: RAW, code: "My own name", name: "Opus", desktopTitle: TITLE, namedAt: "2026-12-26T00:00:00Z" },
};

await ok("1a. Usage: each row's name", () => {
  const label = (x) => { const s = { tokens: 5, ...x }; return mergeUsageChats([], new Map([[s.id, s]]), {}, now)[0].c.label; };
  assert.equal(label(cases.title), TITLE);
  assert.match(label(cases.code), /CPN3/);
  assert.equal(label(cases.raw), NO_NAME);
  assert.notEqual(label(cases.bare), "Opus");
  assert.match(label(cases.typed), /My own name/);
});
await ok("1b. Running on this PC: typed name, then the desktop title, then the badge, then the program's own name", () => {
  const who = (x) => ({ emoji: "🏷", colour: "#fff", ...x }), c = { name: "Opus" };
  assert.equal(running.nameWords(c, who(cases.title), false), TITLE);
  assert.equal(running.badgeWords(TITLE, who(cases.title), false), "CPN3");
  assert.equal(running.nameWords(c, who(cases.code), false), "🏷 CPN3");
  assert.equal(running.badgeWords("🏷 CPN3", who(cases.code), false), "", "never the code twice");
  assert.equal(running.nameWords(c, who({ ...cases.bare, desktopTitle: "Opus" }), false), "🏷 PANEL");
  assert.equal(running.nameWords(c, who(cases.typed), false), "🏷 My own name");
  assert.equal(running.nameWords({ name: "Codex / Astra" }, null, false), "Codex / Astra", "an unknown program keeps its name");
  assert.equal(running.nameWords(c, who(cases.title), true), "🏷 CPN3");
  assert.equal(running.nameWords(c, null, true), "a chat");
  assert.equal(running.badgeWords(TITLE, who(cases.title), true), "");
});
await ok("1c. who asks, on questions, rounds and the inbox", () => {
  assert.match(askerName(cases.title), new RegExp(TITLE));
  assert.match(askerName(cases.code), /CPN3/);
  assert.equal(askerName(cases.raw), NO_NAME);
  assert.match(askerName(cases.bare), /PANEL/);
  assert.match(askerName(cases.typed), /My own name/);
  assert.doesNotMatch(askerName(cases.title, true), new RegExp(TITLE), "a private screen keeps the title in");
  assert.equal(askerWords({ ...cases.code, emoji: "🏷" }).startsWith("🏷"), false, "the row draws the icon itself");
});
await ok("1d. a seat is named by who sits in it now, and its messages are one group", () => {
  assert.equal(stack.seatHolder("antigravity-neon-2", TITLE), TITLE);
  for (const none of [undefined, "", "antigravity-neon-2", "Opus"]) assert.equal(stack.seatHolder("antigravity-neon-2", none), "Neon seat 2");
  assert.equal(stack.seatHolder("local_x", TITLE), "");
  const say = (id, text, min) => ({ id, fromId: "antigravity-neon-2", text, at: new Date(now + min * 60_000).toISOString() });
  const messages = [say("a", "Panel names are done", 0), say("b", "Waiting on C120 Jet for the merge", 9)];
  const groups = (profiles) => stack.groupStacksByCoordinator(stack.buildUnifiedStacks(messages, [], profiles), profiles);
  for (const profiles of [[{ id: "antigravity-neon-2", name: "Neon", desktopTitle: TITLE }], []]) {
    const g = groups(profiles);
    assert.equal(g.length, 1, JSON.stringify(g.map((x) => x.title ?? x.name ?? x.key)));
    assert.match(JSON.stringify(g[0]), new RegExp(profiles.length ? TITLE : "Neon seat 2"));
  }
});

const root = mkdtempSync(join(fileURLToPath(new URL(".", import.meta.url)), ".osw3-names-"));
try {
  mkdirSync(join(root, "handovers"));
  const seatsFile = join(root, "handovers", "seats.json");
  writeFileSync(seatsFile, JSON.stringify({ seats: [] }));
  await ok("1e. the Helper's PC lanes say the title; what may be stopped is unchanged", async () => {
    const { pcLaneControl } = await import("../helper/server/pcLanes.ts");
    const proc = (pid) => ({ pid, ppid: 1, name: "claude.exe", path: null, cmd: "claude", mb: 100, cpuMs: 0, startMs: now - 3_600_000 + pid });
    const sess = (pid, x) => ({ pid, sessionId: "s" + pid, chat: "local_" + pid, status: "idle", since: now - 600_000, ...x });
    const titles = { local_101: TITLE, local_104: "" }, stopped = [];
    const scan = { procs: [101, 102, 103, 104].map(proc), socks: [], now, labels: [],
      sessions: [sess(101, { name: "Opus" }), sess(102, { name: "CPN3" }), sess(103, { name: "🧭 Main" }), sess(104, { name: "Typed" })] };
    const make = (t) => pcLaneControl(join(root, "handovers", "lanes.json"), { scanLanes: async () => scan, forget() {} }, async (_op, t2) => { stopped.push(t2.map((x) => x.pid)); return true; }, t);
    const named = make(() => (chat) => titles[chat] ?? ""), plain = make();
    const a = await named({ action: "list" }), b = await plain({ action: "list" });
    assert.deepEqual(a.lanes.map((l) => l.name), [TITLE, "CPN3", "🧭 Main", "Typed"]);
    assert.deepEqual(a.lanes.map(({ name: _n, ...l }) => l), b.lanes.map(({ name: _n, ...l }) => l));
    await named({ action: "stop-idle" }); await plain({ action: "stop-idle" });
    assert.deepEqual(stopped[0], stopped[1]);
    assert.equal(stopped[0].includes(103), false, "a coordinator is kept");
  });

  await ok("2. token totals: folded, by the hour, all-time behind Costs", async () => {
    assert.equal(comparison.open, false);
    const tok = (n) => n + "k";
    assert.equal(hourWords([{ name: "Opus", total: 2 }, { name: "Neon", total: 9 }, { name: "Astra", total: 0 }], tok), "Past hour: Neon 9k · Opus 2k");
    assert.equal(hourWords([{ name: "Opus", total: 0 }], tok), "Nothing used in the past hour");
    const old = { id: "x", model: "claude-opus-5-6", tokens: 1000, steps: [{ at: now - 7_200_000, tokens: 900 }, { at: now - 60_000, tokens: 100 }] };
    const sessions = [...usageIndex({ chats: [old] }).values()];
    assert.equal(aggregateUsage(sessions, now, undefined, "1h").total, 100, "the hour leaves out what is older");
    const { TokenCostStrip } = await import(src + "coordpanel/UnifiedGroupDeck.tsx");
    const html = draw(TokenCostStrip, { sessions: [{ id: "o", model: "Opus 5.6", effort: "low", tokens: 3_170_000, state: "done" }], colors: {}, selectedModel: "all", onSelectModel() {} });
    assert.match(html, /Costs/);
    assert.doesNotMatch(html, /data-cost-total|live \/|All runs/, "no grand total until Costs is opened");
  });

  await ok("3. an answer in J's own line", () => {
    const a = ask.suggestAnswer("q1", "a", "Matte  black"), b = ask.suggestAnswer("q1", "B", "Gloss");
    assert.equal(a.text, "A: Matte black");
    assert.equal(ask.suggestAnswer("q1", "C", "").text, "C");
    assert.equal(ask.fillAnswer("", null, a), a.text);
    assert.equal(ask.fillAnswer(a.text, a, b), b.text, "an untouched suggestion is swapped");
    assert.equal(ask.fillAnswer("hello", null, a), "hello\n" + a.text, "J's words stay");
    assert.equal(ask.fillAnswer("hello\n" + a.text, a, b), "hello\n" + b.text);
    assert.equal(ask.fillAnswer(a.text + " but darker", a, b), a.text + " but darker\n" + b.text, "an edited one is J's");
    assert.deepEqual(ask.answerIn(a.text, a), { key: a.key });
    assert.deepEqual(ask.answerIn(a.text + " but darker", a), { words: a.text + " but darker" });
    assert.equal(ask.answerIn("  ", a), null);
  });

  const { workingApps, WorkingReads, WORKING_EVERY_MS, WORKING_KEEP_MS } = await import("../helper/server/workingChats.ts");
  const chat = (app, session, x = {}) => ({ id: `${app}:${session}`, app, title: `${app} ${session}`, desktopId: null, startedBy: "app", code: null, state: "working", at: now, sessionId: session, ...x });
  await ok("4a. working Codex and Antigravity chats are listed once, by title and app, with nothing to stop", () => {
    const chats = [chat("codex", "one"), chat("antigravity", "two"), chat("antigravity", "idle", { state: "done" }), chat("claude", "three"),
      chat("codex", "four"), chat("codex", "five", { code: "LANE" }), chat("codex", "six", { title: "Same title" })];
    const rows = [{ name: "Same title", chat: null }, { name: "Lane", chat: "neon:LANE" }];
    const got = workingApps(chats, rows, [{ chat: null, sessionId: "four", kind: "codex" }]);
    assert.deepEqual(got.map((x) => x.id), ["codex:one", "antigravity:two"]);
    assert.deepEqual(Object.keys(got[0]).sort(), ["app", "at", "id", "title"]);
    const unnamed = [{ chat: null, sessionId: null, kind: "codex" }];
    assert.deepEqual(workingApps([chat("codex", "cli", { startedBy: "terminal" }), chat("codex", "desk")], [{ name: "Codex / Astra", chat: null }], unnamed).map((x) => x.id), ["codex:desk"]);
  });
  await ok("4b. the panel reads them apart from the programs: no pid, no memory, no Stop", () => {
    const r = running.readRunning({ now, chats: [], servers: [], apps: [{ id: "codex:one", app: "codex", title: TITLE }, { id: "codex:one", app: "codex", title: TITLE }, { id: "x", app: "other" }, null] });
    assert.deepEqual(r.apps, [{ id: "codex:one", app: "codex", title: TITLE }]);
    assert.equal(r.chats.length, 0);
    assert.deepEqual(running.idleToStop(running.groupRunning(r).chats, () => null).pids, []);
    assert.deepEqual(running.appWords(r.apps[0], false), { name: TITLE, app: "Codex", state: "working now" });
    assert.equal(running.appWords(r.apps[0], true).name, "a chat");
    assert.deepEqual(running.readRunning({ chats: [], servers: [] }).apps, [], "an older Helper");
  });
  await ok("4c. the list never waits for the chats, and reads them at most every 15 s", async () => {
    let t = 0, reads = 0, bad = false;
    const w = new WorkingReads(async () => { reads++; return { text: JSON.stringify({ chats: [chat("codex", "one")] }), bad }; }, () => t);
    const settle = () => new Promise((r) => setImmediate(r));
    assert.deepEqual(w.now(), []);
    await settle();
    assert.equal(w.now().length, 1);
    assert.equal(reads, 1);
    bad = true; t = WORKING_EVERY_MS;
    w.now(); await settle();
    assert.equal(reads, 2);
    assert.equal(w.now().length, 1, "a failed read keeps the last ones");
    t = WORKING_KEEP_MS + 1;
    assert.deepEqual(w.now(), [], "until they are too old");
  });
  await ok("4d. each Antigravity transcript goes to its own seat; one with no seat keeps its own id", async () => {
    const { readTokens } = await import("../helper/feeds/tokens.ts");
    const brain = join(root, "brain");
    for (const [i, id] of ["conv-a", "conv-b", "conv-c"].entries()) {
      const dir = join(brain, id, ".system_generated", "logs");
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "transcript.jsonl"), JSON.stringify({ type: "PLANNER_RESPONSE", created_at: new Date(now).toISOString(), input_tokens: 10 * (i + 1), output_tokens: 1, content: "Done" }));
    }
    writeFileSync(seatsFile, JSON.stringify({ seats: [{ id: "antigravity-neon-1", conversationId: "conv-b" }, { id: "antigravity-neon-2", conversationId: "CONV-A" }, { id: "local_x" }] }));
    const was = process.env.NEON_BRAIN_DIR;
    process.env.NEON_BRAIN_DIR = brain;
    try {
      const read = (only) => Object.fromEntries(readTokens({ pleo: root, projects: join(root, "projects") }, Date.now(), only).chats.map((c) => [c.id, c.total]));
      assert.deepEqual(read(), { "antigravity-neon-1": 21, "antigravity-neon-2": 11, "conv-c": 31 });
      assert.deepEqual(read(["antigravity-neon-2"]), { "antigravity-neon-2": 11 });
    } finally { if (was === undefined) delete process.env.NEON_BRAIN_DIR; else process.env.NEON_BRAIN_DIR = was; }
  });
} finally { rmSync(root, { recursive: true, force: true }); }

await ok("5a. the cost graph: names and values only for the one looked at; every line alike until then", async () => {
  const { COST_LINES, costLook } = await import(src + "graphs/cost.ts");
  const dots = [{ id: "a" }, { id: "b" }], ids = ["a", "b", ...Object.values(COST_LINES)];
  for (const id of ids) assert.deepEqual(costLook(dots, id, {}), { showName: false, opacity: 1 });
  for (const on of [{ hover: "a", pin: "b" }, { focus: "a", pin: "b" }, { pin: "a" }]) {
    assert.deepEqual(costLook(dots, "a", on), { showName: true, opacity: 1 });
    for (const id of ids.slice(1)) { const l = costLook(dots, id, on); assert.ok(!l.showName && l.opacity < 1, id); }
  }
  assert.equal(costLook(dots, "a", { pin: "gone" }).opacity, 1, "a pinned dot that left dims nothing");
  const { CostGraph } = await import(src + "graphs/CostGraph.tsx");
  const stacks = ["Kite", "Lynx", "Mist"].map((label, i) => ({ id: label, label, emoji: "🪁", colour: "#0ff", live: false, tokens: 1000 * (i + 1), bars: [{ measured: true }] }));
  const texts = [...draw(CostGraph, { stacks }).matchAll(/<text[^>]*>([^]*?)<\/text>/g)].map((m) => m[1]);
  assert.equal(texts.length, 5, "only the axis numbers: " + texts.join(" | "));
});
await ok("5b. the skill tree: icons only, names on hover, lines at one strength", async () => {
  const { chatTree, treeLook } = await import(src + "graphs/treeShape.ts");
  const nodes = chatTree(["x", "y"], () => undefined);
  for (const n of nodes) assert.deepEqual(treeLook(nodes, n.id), { showName: false, opacity: 1 });
  assert.deepEqual(treeLook(nodes, "x", "x"), { showName: true, opacity: 1 });
  assert.ok(treeLook(nodes, "y", "x").opacity < 1);
  assert.deepEqual(treeLook(nodes, "y", undefined, "y"), { showName: true, opacity: 1 });
  assert.deepEqual(treeLook(nodes, "y", "chat"), { showName: false, opacity: 1 }, "the chat has no line of its own");
  assert.equal(treeLook(nodes, "y", "gone").opacity, 1);
  const { ChatTree } = await import(src + "graphs/ChatTree.tsx");
  const html = draw(ChatTree, { bar: { label: "Kite", emoji: "🪁", colour: "#0ff", kits: [], tokens: 5, measured: true, uptime: null }, coord: "C1", pinned: false, onUnpin() {} });
  assert.match(html, /data-tree-node="core"/);
  assert.doesNotMatch(html, /data-tree-name/);
});
console.log(`PASS ${passed} checks: names, answers, totals, working chats and graph names`);
process.exit(0);

/**
 * 📖 C129PAGE: the All chats page of the C-Panel: its rules, and with an address the page itself against a stand-in Helper.
 *   node tests/agent-chats-page.mjs                                          the rules alone, no server
 *   PW_DEV=3932 node --import <shared>/pw-args.mjs tests/agent-chats-page.mjs http://localhost:3932 [shots folder]
 * Covers: src/features/agents/cpages/agentchats/rules.ts, src/features/agents/cpages/agentchats/AgentChatsPage.tsx,
 *   src/features/agents/cpages/agentchats/ChatReader.tsx, src/features/agents/cpages/pages.ts, helper/server/lanes.ts
 */
import assert from "node:assert/strict";
import { PAGE, PAGE_IDS, readState } from "../src/features/agents/cpages/pages.ts";
import * as R from "../src/features/agents/cpages/agentchats/rules.ts";
import { postBody, postParts, placePosts, postAddress, postState, postsFor, takesPosts } from "../src/features/agents/cpages/agentchats/posts.ts";
import { hideDarkCoordinators } from "../helper/server/lanes.ts";

/* ---- the page and J's kept choices */
assert.ok(PAGE_IDS.includes("agents") && PAGE.agents.name === "All chats");
assert.equal(new Set(PAGE_IDS.map((p) => PAGE[p].colour)).size, PAGE_IDS.length, "every page its own colour");
const before = readState('{"open":"notes","hidden":["usage","start"],"look":"side","picked":true}');
assert.deepEqual([before.open, before.hidden, before.look], ["notes", ["start", "usage"], "side"], "choices from before the page still load");

/* ---- the list */
const now = 1.8e12, S = "aaaaaaaa-0000-4000-8000-00000000000";
const raw = (n, x = {}) => ({ id: `claude:${S}${n}`, app: "claude", title: `Chat ${n}`, titleFrom: "words", desktopId: null, startedBy: "app", code: null, role: null, model: "claude-opus-5-6", effort: "low", state: "done", startedAt: now - 9e6, at: now - n * 60_000, folder: "New folder", readable: true, sessionId: `${S}${n}`, ...x });
const RAW = [
  raw(3, { startedBy: "neon", code: "WAVE5", state: "working", title: "Notes tab and usage" }),
  raw(1, { titleFrom: "app", desktopId: "local_one", title: "🧭 Coordinator C129" }),
  raw(2, { startedBy: "terminal" }),
  { ...raw(4, { app: "codex", id: "codex:x4", sessionId: "x4", model: "gpt-6.3-astra", state: "failed" }) },
  { ...raw(5, { app: "antigravity", id: "antigravity:x5", sessionId: "x5", state: "working" }) },
];
const chats = R.readChats([...RAW, null, {}, RAW[0]]);
assert.deepEqual(chats.map((c) => c.at), [1, 2, 3, 4, 5].map((n) => now - n * 60_000), "newest first, broken rows and repeats dropped");
assert.deepEqual(R.readChats("no"), []);
const only = (f) => chats.filter((c) => R.passes(c, f)).map((c) => c.sessionId.at(-1)).join("");
assert.deepEqual(R.FILTERS.map(only), ["12345", "3", "1", "4", "5"]);
const by = (id) => chats.find((c) => c.sessionId.endsWith(id));
assert.ok(R.finds(by("3"), "usage wave5") && !R.finds(by("3"), "usage codex") && R.finds(by("3"), ""));
assert.ok(R.finds(by("3"), "neon working"));
assert.equal(R.modelWords("claude-opus-5-6", "low"), "Opus 5.6 low");
assert.equal(R.modelWords("claude-haiku-4-5-20251001", null), "Haiku 4.5");
assert.equal(R.modelWords("gpt-6.3-astra", null), "gpt-6.3-astra");
assert.deepEqual(["1", "2", "3", "4"].map((n) => R.starterWords(by(n))), ["Claude app", "A terminal", "Neon", "Codex app"]);

/* ---- one row per chat */
{
  const neon = (n, code, state) => raw(n, { startedBy: "neon", code, state });
  const rows = (...list) => R.onePerChat(R.readChats(list)).map((r) => [r.chat, ...r.earlier].map((c) => c.sessionId.at(-1)).join("<"));
  assert.deepEqual(rows(neon(1, "JOB", "done"), neon(2, "JOB", "failed"), neon(3, "OTHER", "done"), neon(4, "job", "done")), ["1<2<4", "3"], "tries of one job share a row, the newest first");
  assert.deepEqual(rows(neon(1, "JOB", "failed"), neon(2, "JOB", "working")), ["2<1"], "a working try is never folded behind a finished one");
  assert.deepEqual(rows(neon(1, "JOB", "working"), neon(2, "JOB", "working")), ["1", "2"], "two at work are both shown");
  assert.deepEqual(rows(raw(1, { code: "JOB" }), raw(2, { code: "JOB" }), raw(3)), ["1", "2", "3"], "chats Neon did not start are never joined by code");
  const twice = { ...raw(2), id: "claude:second", sessionId: raw(1).sessionId };
  assert.equal(R.onePerChat(R.readChats([raw(1), twice])).length, 1, "one session is one row");
  assert.deepEqual(R.onePerChat(chats).map((r) => r.chat), chats, "nothing to join, nothing moves");
}

/* ---- messages left for a chat */
{
  const c = by("x5"), to = postAddress(c), at = (n) => new Date(now + n * 1000).toISOString(), people = [{ id: "antigravity-neon-1", name: "Neon Ember", desktopTitle: c.title }, { id: "claude", name: "Claude" }];
  assert.deepEqual(chats.filter(takesPosts).map((x) => x.sessionId), ["x5"], "only Antigravity's own chats look for messages");
  assert.equal(to, "antigravity:x5");
  const posts = postsFor(c, [
    { id: "b", at: at(20), fromId: "claude", to: "antigravity-neon-1", text: "from a chat", reactions: [{ by: "antigravity-neon-1", emoji: "👀" }] },
    { id: "a", at: at(10), fromId: "j", to, text: "hello" }, { id: "r", at: at(30), fromId: "antigravity-neon-1", to: "j", replyTo: "a", text: "hi" },
    { id: "z", at: at(5), fromId: "j", to: "all", text: "everyone" }, { id: "y", at: at(5), fromId: "j", to: "antigravity:other", text: "not here" },
    { id: "w", at: new Date(c.startedAt - 1000).toISOString(), fromId: "j", to: "antigravity-neon-1", text: "to the seat, before this chat" },
  ], people);
  assert.deepEqual(posts.map((p) => [p.id, p.from, postState(p).split(":")[0]]), [["a", "You", "Waiting"], ["b", "Claude", "Seen"], ["r", "Neon Ember", "Answer"]]);
  const put = placePosts(posts, [now, now + 15_000, now + 25_000], false);
  assert.deepEqual([put.before.map((l) => l.map((p) => p.id).join("")), put.after.map((p) => p.id)], [["", "a", "b"], ["r"]]);
  assert.deepEqual(placePosts(posts, [now + 15_000], true).after.map((p) => p.id), ["b", "r"], "one older than the words loaded waits for Older");
}

{
  const pic = (d) => ({ mime: "image/png", data: d });
  assert.deepEqual(postBody({ kind: "say", text: "[run this prompt on Opus · low] go" }), { text: "[run this prompt on Opus · low] go", pictures: [] });
  const b = postBody({ kind: "markup", note: "look [picture 3] and [picture 4]", edits: [{ n: 1, words: "Move the key left" }, { n: 2, words: "Make this pink", note: "hot pink", picture: pic("m") }, { n: 3, words: "Picture J added to his words, set in", picture: pic("a") }, { n: 4, words: "Picture J added to his words, set in", picture: pic("b") }] });
  assert.deepEqual(b.pictures.map((p) => p.data), ["m", "a", "b"]);
  assert.equal(b.text, "look [picture 2] and [picture 3]\nMark 1: Move the key left\nMark 2: Make this pink Note: hot pink [picture 1]", "each number is its picture's place");
  assert.equal(postBody({ kind: "markup", edits: [{ n: 1, words: "Picture J added to his words", picture: pic("a") }] }).text, "[picture 1]", "a picture alone still has words, which the Helper asks for");
  const long = postBody({ kind: "say", text: "x".repeat(3000) }); assert.ok(long.text.length <= 1600 && long.fullReport.length === 3000);
  assert.deepEqual(postParts("a [picture 1] [nano] [picture 9]", 1).map((p) => p.kind), ["words", "pic", "words", "chip", "words", "chip"]);
}

{
  const { shownLine, keptLine, noteAt } = await import("../src/features/agents/panel/inlineTokens.ts");
  const kept = "fix [pic 12] on [model Opus low] [ui\u00a03] [not a chip]", shown = shownLine(kept);
  assert.ok(!/\[pic 12\]|\[model Opus/.test(shown) && shown.includes("[not a chip]") && shown.length === kept.length, "chips never break, letter for letter");
  assert.equal(keptLine(shown), kept);
  assert.deepEqual([noteAt("one\ntwo\nthree", 5), noteAt("one\ntwo", 0), noteAt("one\ntwo", 7), noteAt("a\n\nb", 2)], [[4, 7], [0, 3], [4, 7], [2, 2]]);
  assert.deepEqual([999, 153_400, 1_240_000].map(R.tokenWords), ["999", "153k", "1.2M"]);
}

/* ---- the live status line */
{
  const [a, b, c, d] = R.readChats([raw(1, { state: "working", statusLine: " Checking  the build ", elapsedSec: 249 }), raw(2, { statusLine: "Read: panel.ts", elapsedSec: 9 }), raw(3, { statusLine: 7, elapsedSec: "x" }), raw(4, { state: "working", elapsedSec: 3900 })]);
  assert.deepEqual(R.statusOf(a), { words: "Checking the build", time: "4m 09s" });
  assert.deepEqual(R.statusOf(b), { words: "Read: panel.ts", time: "" }, "no timer on a chat that is not working");
  assert.ok(R.statusOf(c) === null && !("statusLine" in c) && !("elapsedSec" in c), "an odd field is dropped, the row stays");
  assert.deepEqual(R.statusOf(d), { words: "", time: "1h 05m" });
}

/* ---- coordinators that went dark leave the feed */
{
  const ago = (h) => new Date(now - h * 3_600_000).toISOString(), hide = (coordinators, ...more) => hideDarkCoordinators({ decisions: 2, coordinators }, now, ...more).coordinators;
  const ids = (list) => list.map((x) => x.id), co = (id, x = {}) => ({ id, name: id, chats: [], ...x });
  assert.deepEqual(ids(hide([
    co("fresh", { lastSeen: ago(1) }), co("almost", { lastSeen: ago(23.9) }), co("dark", { lastSeen: ago(24.1) }),
    co("says-work", { state: "work", lastSeen: ago(96) }), co("its-chat-works", { lastSeen: ago(50), chats: [{ id: "w", state: "work", lastSeen: ago(0.1) }] }),
    co("no-time"), co("retired-no-time", { retired: true }),
  ])), ["fresh", "almost", "its-chat-works", "no-time"], "a stale word \"work\" is no proof of work");
  const [old] = hide([co("c", { chats: [{ id: "c1", kind: "coordinator", state: "done", lastSeen: ago(48) }, { id: "c2", kind: "coordinator", state: "work", lastSeen: ago(2) }, { id: "job", kind: "lane", state: "done", lastSeen: ago(48) }] })]);
  assert.deepEqual(ids(old.chats), ["c2", "job"], "coordinators kept as rows go too, the chats they ran stay");
  assert.deepEqual(ids(hide([co("x", { lastSeen: ago(3) })], 3_600_000)), []);
  assert.equal(hideDarkCoordinators(null, now), null);
  const given = { coordinators: [co("dark", { lastSeen: ago(30) })] }; hideDarkCoordinators(given, now); assert.equal(given.coordinators.length, 1, "the kept feed is not touched");
}

/* ---- names: the apps' own titles, and J's above them */
const titles = R.deskTitles(chats);
assert.equal(R.deskTitleFor({ id: "local_one" }, titles), "🧭 Coordinator C129");
assert.equal(R.deskTitleFor({ id: "local_one", namedAt: "2026-12-01" }, titles), null, "a name J typed wins");
assert.equal(R.deskTitleFor({ id: by("3").id }, titles), null, "Neon's words are not a desktop title");
assert.equal(R.nameOf(by("1"), [{ id: "local_one", name: "⭐ MINE" }]), "⭐ MINE");
assert.equal(R.nameOf(by("3"), [{ id: "neon:WAVE5", code: "WAVE5", name: "W5" }]), "W5");
assert.equal(R.nameOf(by("1"), [{ id: "neon:X", code: undefined, name: "no" }]), "🧭 Coordinator C129");
assert.equal(R.withoutEmoji("🧭 Coordinator C129", "🧭"), "Coordinator C129");
assert.equal(R.withoutEmoji("Plain", "🧭"), "Plain");

const bare = (x) => R.readChats([raw(7, { titleFrom: "app", desktopId: "local_z", ...x })])[0];
assert.equal(bare({ title: "local_1b2c3d4e-0000-4000-8000-000000000000", code: "WAVE7" }).title, "WAVE7", "a raw id is never a name");
assert.equal(bare({ title: `${S}7` }).title, R.NO_NAME);
assert.deepEqual(R.deskTitles([bare({ title: "local_abc" })]), {});
assert.equal(R.nameOf(by("1"), [{ id: "local_one", name: "local_one" }]), "🧭 Coordinator C129");
assert.ok(!R.isRawId("local maps fix") && !R.isRawId("Bow draw"));

/* ---- Neon's own */
assert.equal(R.neonWords(by("3")), "Neon ran this in the background, so the Claude app doesn't list it");
assert.equal(R.resumeWords(by("3")), `claude --resume ${S}3`);
assert.equal(R.resumeWords(by("1")), null);
assert.equal(R.resumeWords({ app: "claude", startedBy: "neon", sessionId: "abcdefgh; rm x" }), null, "only a plain id is ever copied");

/* ---- what the Helper said */
const has = (b) => Array.isArray(b.chats);
assert.equal(R.troubleOf(200, { ok: true, chats: [] }, true, has), null);
assert.equal(R.troubleOf(0, null, false, has).k, "off");
assert.equal(R.troubleOf(0, null, true, has).k, "old");
assert.equal(R.troubleOf(404, { ok: false, error: "no such door" }, true, has).k, "old");
assert.equal(R.troubleOf(200, { ok: false }, true, has).k, "old");
assert.equal(R.troubleOf(-1, null, true, has).k, "says");
/* What a Helper from before this page really says: a refusal meant for others. Only its own list of doors tells its age. */
for (const error of ["local preview origins may only read or save Builder ratings/notes", "the Builder page can't drive the helper: the dock does", "Open Builder for this action."]) assert.equal(R.troubleOf(403, { ok: false, error }, true, has, false).k, "old");
assert.match(R.troubleOf(403, { ok: false, error: "Open Builder for this action." }, true, has, true).words, /Close it and open it again/);
for (const door of [true, false]) assert.match(R.troubleOf(403, { ok: false, error: "not from the phone" }, true, has, door).words, /at your PC/);
assert.equal(R.troubleOf(0, null, true, has, true).k, "says");
assert.ok(R.finds({ ...by("3"), model: "claude-opus-5-6", effort: "low" }, "opus 5.6 low"), "found by the model as the row shows it");
assert.match(R.troubleWords({ k: "old" }), /double-click Update Polio Helper/);
assert.deepEqual(R.readTrouble(404, { ok: false, error: "That chat is gone." }, true), { k: "says", words: "That chat is gone." });
assert.equal(R.readTrouble(404, { ok: false, error: "no such door" }, true).k, "old");
assert.match(R.emptyWords(5, "neon", false, "zebra"), /Nothing found for "zebra" from Neon/);

/* ---- the reader's pages */
const it = (n, text = `m${n}`) => ({ key: `k${n}`, at: n, who: "agent", text, tool: null, failed: false });
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => it(a + i)), keys = (p) => p.items.map((i) => i.key.slice(1)).join();
const held = { items: span(1, 6), older: "c0" };
let j = R.joinNewest(held, { items: [it(5), it(6, "grown"), it(7)], older: "c5" });
assert.equal(keys(j.page), "1,2,3,4,5,6,7"); assert.equal(j.page.older, "c0"); assert.equal(j.page.items[5].text, "grown"); assert.equal(j.gap, false);
assert.equal(R.joinNewest(held, { items: span(20, 22), older: "c20" }).gap, true, "words skipped between two reads are noticed");
assert.equal(keys(R.joinNewest(held, { items: [], older: null }).page), "1,2,3,4,5,6");
assert.equal(keys(R.joinOlder({ items: span(4, 6), older: "c4" }, { items: span(2, 4), older: null })), "2,3,4,5,6");
assert.ok(R.samePage(held, { items: span(1, 6), older: "c0" }) && !R.samePage(null, held));
assert.ok(R.atBottom(560, 400, 1000) && !R.atBottom(300, 400, 1000));
assert.equal(R.keepPlace({ top: 10, whole: 1000 }, 1800), 810);

/* ---- collapsed Antigravity-style tool pills & nested looping child agents */
{
  const agyLead = R.readChats([raw(1, { app: "antigravity", id: "antigravity:lead", sessionId: "lead", state: "working", statusLine: "Running 5 parallel Opus lanes", elapsedSec: 406 })])[0];
  const workerA = R.readChats([raw(2, { startedBy: "neon", code: "OPUS_A", state: "working", statusLine: "Editing AnatomyPage.tsx", elapsedSec: 92 })])[0];
  const workerAOld = R.readChats([raw(9, { startedBy: "neon", code: "OPUS_A", state: "failed", at: now - 30 * 60_000 })])[0];
  const workerB = R.readChats([raw(3, { startedBy: "neon", code: "OPUS_B", state: "done", statusLine: "All 24 tests passed" })])[0];
  const workerLive = R.readChats([raw(4, { startedBy: "neon", code: "OPUS_LIVE", state: "working", statusLine: "Running gradle test", elapsedSec: 44 })])[0];
  const runItems = R.readItems([
    { key: "p1", at: now - 400_000, who: "prompt", text: "Do unfinished stuff", tool: null, failed: false },
    { key: "t1", at: now - 390_000, who: "tool", text: "brief-a.md (2 lines)", tool: "write_file", failed: false, focus: "Dispatching 2 Opus lanes" },
    { key: "t2", at: now - 380_000, who: "tool", text: "Launch A\nnode dispatch-opus.mjs --code OPUS_A", tool: "run_command", failed: false },
    { key: "t3", at: now - 370_000, who: "tool", text: "Launch B\nnode dispatch-opus.mjs --code OPUS_B", tool: "run_command", failed: true },
  ]);
  const grouped = R.groupReaderItems(runItems, agyLead, [agyLead, workerA, workerAOld, workerB, workerLive]);
  assert.equal(grouped.blocks.length, 2, "3 consecutive tools collapse into 1 status pill");
  assert.equal(grouped.blocks[1].kind, "tools");
  assert.equal(grouped.blocks[1].label, "Dispatching 2 Opus lanes");
  assert.equal(grouped.blocks[1].items.length, 3);
  assert.equal(grouped.blocks[1].failed, 1);
  assert.equal(grouped.blocks[1].time, "6m 46s");
  assert.equal(grouped.blocks[1].active, true);
  assert.deepEqual(grouped.blocks[1].agents.map((a) => a.code), ["OPUS_A", "OPUS_LIVE", "OPUS_B"], "dedupes retried code and nests live workers under the active pill");
  assert.deepEqual(grouped.trailingAgents, []);

  const plainTools = R.groupReaderItems(R.readItems([
    { key: "a1", at: now - 20_000, who: "tool", text: "a.ts", tool: "write_file", failed: false },
    { key: "a2", at: now - 10_000, who: "tool", text: "b.ts", tool: "write_file", failed: false },
    { key: "a3", at: now - 5_000, who: "tool", text: "npm test", tool: "run_command", failed: false },
    { key: "m1", at: now, who: "agent", text: "Done", tool: null, failed: false },
  ]));
  assert.equal(plainTools.blocks[0].kind, "tools");
  assert.equal(plainTools.blocks[0].label, "2 writes · 1 command");
  assert.equal(plainTools.blocks[0].time, "15s");
  assert.equal(plainTools.blocks[0].active, false);
  assert.equal(R.childAgentLabel(R.readChats([raw(8, { startedBy: "neon", code: "OPUS_X", role: "Opus 5.6 Low Anatomy Research Tabs" })])[0], []), "Anatomy Research Tabs");
  assert.equal(R.childAgentLabel(workerA, [{ id: "neon:OPUS_A", code: "OPUS_A", name: "My Custom" }]), "My Custom");

  // Stable key when Older prepends earlier steps into an existing tool run
  const stable = new Map();
  const initial = R.groupReaderItems(R.readItems([{ key: "t2", at: now - 10_000, who: "tool", text: "npm test", tool: "run_command", failed: false }]), undefined, [], stable);
  const withOlder = R.groupReaderItems(R.readItems([
    { key: "t1", at: now - 20_000, who: "tool", text: "a.ts", tool: "read_file", failed: false },
    { key: "t2", at: now - 10_000, who: "tool", text: "npm test", tool: "run_command", failed: false },
  ]), undefined, [], stable);
  assert.equal(withOlder.blocks[0].key, initial.blocks[0].key, "Older prepending into a tool run preserves its React key");

  // Reading dispatch-opus does not falsely attach Neon workers; two working coordinators label unmatched workers plainly
  const agyLead2 = R.readChats([raw(6, { app: "antigravity", id: "antigravity:lead2", sessionId: "lead2", state: "working" })])[0];
  const readOnlyRun = R.groupReaderItems(R.readItems([
    { key: "r1", at: now - 5000, who: "tool", text: "dispatch-opus.mjs --code OPUS_A", tool: "read_file", failed: false },
  ]), agyLead, [agyLead, agyLead2, workerA]);
  assert.deepEqual(readOnlyRun.blocks[0].agents, [], "non-command tools never claim spawned agents");
  assert.equal(readOnlyRun.trailingHeading, "Neon agents working now");
  assert.deepEqual(readOnlyRun.trailingAgents.map((a) => a.code), ["OPUS_A"]);
}
console.log("rules ok");

/* ================================================================ the page itself */
const BASE = process.argv[2]?.replace(/\/$/, "");
if (BASE) {
  const { mkdirSync } = await import("node:fs"), { chromium } = await import("playwright-core"), { openBoard } = await import("./lib/board.mjs"), { CPAGE_PANELS, overlaps, panelBoxes } = await import("./lib/no-overlap.mjs");
  const SHOTS = process.argv[3]; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const t0 = Date.now(), iso = (m) => new Date(t0 - m * 60_000).toISOString();
  const row = (id, code, x = {}) => ({ id, name: code, code, lane: code.toLowerCase(), state: "work", kind: "lane", lastSeen: iso(2), turns: 1, ...x });
  const C = row("local_c", "C129", { kind: "coordinator", emoji: "🧭", name: "Coordinator 129", lane: "coordinator-129" });
  const FEED = { checks: [], iterations: [], questions: [], decisions: [], merges: [], coordinators: [{ id: C.id, name: C.name, chats: [C, row("local_one", "DOOR", { emoji: "🚪", runBy: C.id }), row("local_three", "", { name: "local_three", runBy: C.id }), row("local_two", "MYNAME", { emoji: "⭐", runBy: C.id, namedAt: iso(9) })] }] };
  const WORDS = "## What I fixed\n\nThe notes tab now keeps its place. It was **drawn twice**, so the second copy pushed the first one down.\n\n- The list scrolls by itself\n- A long name wraps, `never` cut\n\n### Checked\n\n| Page | Before | After |\n|---|---|---|\n| Notes | jumped | still |\n| Usage | empty | full |\n\n```ts\nconst place = keepPlace(was, box.scrollHeight);\n```\n\n1. Open the panel\n2. Press Notes";
  const LIST = [
    raw(1, { title: "Door for every chat on this PC", titleFrom: "app", desktopId: "local_one", contextTokens: 153_400, state: "working", statusLine: "Running the panel tests and then a rather long tail of words that has to be cut to one line in the row", elapsedSec: 249 }), raw(2, { title: "The app's title", titleFrom: "app", desktopId: "local_two" }),
    raw(3, { title: "C123 wave 5: the notes tab, the usage page and a very long name that has to wrap over two lines", startedBy: "neon", code: "WAVE5", state: "working" }),
    raw(4, { app: "codex", id: "codex:x4", sessionId: "x4", title: "Bow draw animation", model: "gpt-6.3-astra", effort: "high", state: "failed" }), raw(5, { app: "antigravity", id: "antigravity:x5", sessionId: "x5", title: "Shield render check", model: "Gemini 3.5 Pro", readable: false }),
    raw(6, { app: "antigravity", id: "antigravity:x6", sessionId: "x6", title: "Coordinator chat", titleFrom: "app", model: "Gemini 4 Neon", startedAt: t0 - 9e6 }),
    ...Array.from({ length: 70 }, (_, i) => raw(9, { id: `claude:more-${i}`, sessionId: `more-session-${i}`, title: `Earlier job ${i}`, startedBy: "terminal" })),
  ].map((c, i) => ({ ...c, at: t0 - i * 7 * 60_000 }));
  let talk = Array.from({ length: 95 }, (_, i) => ({ key: `k${i}`, at: t0 - (95 - i) * 60_000, who: i % 8 === 0 ? "prompt" : i % 3 ? "tool" : "agent", text: i % 8 === 0 ? `Fix the notes tab, part ${i}.` : i % 3 ? `src/features/notes-${i}.tsx\nline two` : `Step ${i}\n\n${WORDS}`, tool: i % 8 && i % 3 ? "Read" : null, failed: i === 91 }));
  let mode = "on", reads = 0, refuse = false; const posted = [], sentPics = [];
  const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1880, height: 1000 } }), origin = new URL(BASE).origin;
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  await ctx.route("http://127.0.0.1:47821/**", (r) => {
    const u = new URL(r.request().url()), cors = { "access-control-allow-origin": origin }, json = (b, status = 200) => r.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
    if (mode === "off") return r.abort("connectionrefused");
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" } });
    if (u.pathname === "/health") return json({ helper: true, paired: true, commit: "x", doors: mode === "old" ? [] : ["lanes/agent-chats"] });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    if (u.pathname.startsWith("/lanes/file/open/groupchat/refs/")) { const p = sentPics.find((l) => l.id === /(p\d+)-/.exec(u.pathname)[1])[Number(/-(\d+)\./.exec(u.pathname)[1]) - 1]; return r.fulfill({ status: 200, contentType: p.mime, headers: cors, body: Buffer.from(p.data, "base64") }); }
    if (u.pathname === "/lanes/groupchat") {
      const people = [{ id: "antigravity-neon-1", name: "Neon Ember", desktopTitle: "Coordinator chat" }, { id: "claude", name: "Claude" }];
      if (r.request().method() === "POST") {
        if (refuse) return json({ ok: false, error: "the group chat is busy: try again" }, 503);
        const { pictures = [], ...b } = JSON.parse(r.request().postData()), id = `p${posted.length}`; sentPics.push(Object.assign(pictures, { id }));
        posted.push({ id, at: new Date().toISOString(), reactions: [], replyTo: null, ...b, text: b.text + pictures.map((_, i) => `\nPicture ${i + 1} — handovers/open/groupchat/refs/${id}-${i + 1}.png`).join(""), refs: pictures.map((_, i) => ({ kind: "picture", id: `handovers/open/groupchat/refs/${id}-${i + 1}.png`, label: `Picture ${i + 1}` })) });
        return json({ ok: true, message: posted.at(-1), state: { coordinators: people, messages: posted } });
      }
      return json({ ok: true, coordinators: people, messages: posted, state: { coordinators: people, messages: posted } });
    }
    if (u.pathname.startsWith("/lanes/agent-chats")) {
      reads++;
      if (mode === "old") return json({ ok: false, error: "local preview origins may only read or save Builder ratings/notes" }, 403);
      if (u.pathname === "/lanes/agent-chats") return json({ ok: true, now: Date.now(), chats: LIST });
      const end = u.searchParams.has("before") ? Number(u.searchParams.get("before")) : talk.length, from = Math.max(0, end - 40);
      return json({ ok: true, id: u.searchParams.get("id"), title: "", at: t0, items: talk.slice(from, end), older: from ? String(from) : null });
    }
    return json({ ok: false });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, body: "{}" }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); if (!localStorage.getItem("polio.agents.leftWidth.fit")) localStorage.setItem("polio.agents.leftWidth.fit", "1100"); } catch {} });
  const page = await ctx.newPage(), errors = []; page.setDefaultTimeout(120_000); page.on("pageerror", (e) => errors.push(e.message));
  /* React's own complaints (a repeated key, a wrong nesting) from this page's parts count as faults too. */
  const grumbles = []; page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) grumbles.push(m.text().slice(0, 700)); });
  let bad = 0; const check = (name, ok, d = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${d === "" ? "" : ` — ${d}`}`); };
  const P = "[data-agents-left] ", at = (s) => page.locator(P + s), shot = async (n) => { if (SHOTS) await at("").first().screenshot({ path: `${SHOTS}/${n}.png` }).catch(() => page.screenshot({ path: `${SHOTS}/${n}.png` })); };
  const scroll = () => page.evaluate(() => { const e = document.querySelector("[data-agents-left] [data-ac-scroll]"); return { top: e.scrollTop, left: e.scrollHeight - e.scrollTop - e.clientHeight }; });
  const apart = async (w) => {
    const hits = overlaps(await panelBoxes(page, CPAGE_PANELS));
    const mine = await page.evaluate(() => { const root = document.querySelector("[data-agents-left] [data-ac-root]"), r = root.getBoundingClientRect(), out = [];
      for (const e of root.querySelectorAll("button,input,h3,p,[data-ac-facts],[data-ac-scroll]")) { if (e.closest("[data-ac-rows],[data-ac-inner]")) continue; const b = e.getBoundingClientRect(); if (b.width && (b.left < r.left - 1 || b.right > r.right + 1)) out.push(e.outerHTML.slice(0, 80)); }
      const parts = [...root.querySelectorAll("[data-ac-list]>*,[data-ac-reader]>*,[data-ac-head]>*")].map((e) => [e, e.getBoundingClientRect()]).filter(([, b]) => b.width && b.height);
      for (const [a, x] of parts) for (const [b, y] of parts) if (a !== b && !a.contains(b) && !b.contains(a) && Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) out.push(`${a.outerHTML.slice(0, 50)} / ${b.outerHTML.slice(0, 50)}`);
      return out; });
    check(`${w}: nothing overlaps or sticks out`, !hits.length && !mine.length, JSON.stringify([hits, mine]).slice(0, 400));
  };
  try {
    await openBoard(page, BASE, "solface");
    await page.locator("[data-agents-key]").first().click();
    await at('[data-cpage-key="agents"]').waitFor();
    await page.waitForFunction(() => /Door for every chat/.test(document.querySelector('[data-agents-left] [data-manager-pane="local_one"]')?.textContent ?? ""), null, { timeout: 30_000 }).catch(() => {});
    const pane = (id) => at(`[data-manager-pane="${id}"] [data-manager-name-words]`).first().innerText();
    check("the Chats page wears the desktop title", (await pane("local_one")) === "Door for every chat on this PC", await pane("local_one"));
    check("a name J typed wins", /MYNAME/.test(await pane("local_two")), await pane("local_two"));
    check("a row with no name never shows its id", !/local_/.test(await pane("local_three")), await pane("local_three"));
    await shot("chats-1100"); const was = reads; await page.waitForTimeout(7000);
    check("nothing is read again while the page is shut", reads === was, `${was} → ${reads}`);

    await at('[data-cpage-key="agents"]').click(); await at("[data-ac-row]").first().waitFor();
    check("sixty rows, then a key for more", (await at("[data-ac-row]").count()) === 60 && (await at("[data-ac-more]").count()) === 1);
    check("J's own name wins here too", /MYNAME/.test(await at("[data-ac-title]").nth(1).innerText()));
    const live = at("[data-ac-row]").first().locator("[data-ac-status]");
    check("a working chat shows its live line and time", /▸ Running the panel tests[^]*4m 09s/.test(await live.innerText()) && (await live.boundingBox()).height < 20 && (await at("[data-ac-status]").count()) === 1, await live.innerText()); await shot("status-1100");
    await at('[data-ac-filter="neon"]').click(); check("Neon alone", (await at("[data-ac-row]").count()) === 1);
    await at("[data-ac-search]").fill("zebra"); check("nothing found, said plainly", /Nothing found for "zebra" from Neon/.test(await at("[data-ac-empty]").innerText()));
    await at("[data-ac-search]").fill(""); await at('[data-ac-filter="all"]').click(); await at("[data-ac-working]").click(); check("Working now", (await at("[data-ac-row]").count()) === 2); await at("[data-ac-working]").click();
    await at(`[data-ac-row="claude:${S}3"]`).click(); await at("[data-cp-item]").first().waitFor(); await page.waitForTimeout(400);
    check("side by side when wide", (await at("[data-ac-list]").isVisible()) && (await at("[data-ac-reader]").isVisible()) && !(await at("[data-ac-back]").isVisible()));
    check("opens at the newest words", (await scroll()).left < 3, JSON.stringify(await scroll()));
    const small = await page.evaluate(() => [...document.querySelectorAll("[data-agents-left] [data-ac-words] *, [data-agents-left] [data-cp-item=tool] summary")].filter((e) => parseFloat(getComputedStyle(e).fontSize) < 14).length);
    check("every word 14 px or bigger", small === 0, small);
    check("headings, lists, tables and code are drawn", await page.evaluate(() => ["[role=heading]", "ul", "table", "pre", "strong"].every((s) => document.querySelector(`[data-agents-left] [data-ac-words] ${s}`))));
    await at("[data-ac-resume]").click(); await page.waitForTimeout(200);
    check("copies the resume words", (await page.evaluate(() => navigator.clipboard.readText())) === `claude --resume ${S}3`);
    const tiny = await page.evaluate(() => [...document.querySelectorAll("[data-agents-left] [data-ac-root], [data-agents-left] [data-ac-root] *")].filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && e.tagName !== "STYLE" && parseFloat(getComputedStyle(e).fontSize) < 11).length);
    check("no text under 11 px on the page", tiny === 0, tiny);
    await apart(1100); await shot("reader-1100");

    talk = [...talk, { key: "new1", at: Date.now(), who: "agent", text: `Newest one\n\n${WORDS}`, tool: null, failed: false }];
    await at("[data-cp-item]", ).filter({ hasText: "Newest one" }).waitFor({ timeout: 15_000 }); await page.waitForTimeout(200);
    check("at the bottom it follows", (await scroll()).left < 3, JSON.stringify(await scroll()));
    await page.evaluate(() => { document.querySelector("[data-agents-left] [data-ac-scroll]").scrollTop = 0; }); await page.waitForTimeout(200);
    const mark = () => page.evaluate(() => { const b = document.querySelector("[data-agents-left] [data-ac-scroll]").getBoundingClientRect(); const e = window.__m ??= document.querySelector("[data-agents-left] [data-cp-item]"); return Math.round(e.getBoundingClientRect().top - b.top); });
    const y = await mark(), n0 = await at("[data-cp-item]").count(); await at("[data-ac-older]").click();
    await page.waitForFunction((n) => document.querySelectorAll("[data-agents-left] [data-cp-item]").length > n, n0); await page.waitForTimeout(200);
    /* The Older key itself stands above the first words, so they may move by no more than its own row. */
    check("Older adds words above without a jump", Math.abs((await mark()) - y) <= 1, `${y} → ${await mark()}, ${n0} → ${await at("[data-cp-item]").count()}`);
    const top = (await scroll()).top; talk = [...talk, { key: "new2", at: Date.now(), who: "agent", text: "Later still", tool: null, failed: false }];
    await at("[data-ac-new]").waitFor({ timeout: 15_000 });
    check("away from the bottom it stays put", Math.abs((await scroll()).top - top) < 2); await at("[data-ac-new]").click(); check("New words goes to the end", (await scroll()).left < 3);

    await page.evaluate(() => localStorage.setItem("polio.agents.leftWidth.fit", "420"));
    await page.reload(); await page.locator("[data-agents-key]").first().waitFor(); if (!(await at("[data-cpage-key]").count())) await page.locator("[data-agents-key]").first().click();
    await at("[data-ac-row]").first().waitFor(); check("the page is kept over a reload", true);
    check("narrow: the list alone", (await at("[data-ac-list]").isVisible()) && !(await at("[data-ac-pick]").isVisible())); await apart(420); await shot("list-420");
    await at(`[data-ac-row="claude:${S}3"]`).click(); await at("[data-cp-item]").first().waitFor(); await page.waitForTimeout(400);
    check("narrow: the chat alone, with Back", !(await at("[data-ac-list]").isVisible()) && (await at("[data-ac-back]").isVisible())); await apart("420 reader"); await shot("reader-420");
    await at("[data-ac-back]").click(); check("Back to the list", await at("[data-ac-list]").isVisible());
    await at('[data-ac-row="antigravity:x5"]').click(); check("a chat that can't be read says so", /can't be read/.test(await at("[data-ac-none]").innerText())); await at("[data-ac-back]").click();
    /* ✉️ CHATPOST: the message box, in a narrow panel like J's */
    const line = at("[data-terminal-line]"), to = () => line.getAttribute("data-void-to");
    const usual = await to(); await at('[data-ac-row="antigravity:x6"]').click(); await at("[data-cp-item]").first().waitFor(); await page.waitForTimeout(300);
    check("one place to type: J's own terminal line, now on this chat", (await at("[data-ac-reader] textarea").count()) === 0 && (await to()) === "antigravity:x6" && usual !== "antigravity:x6", `${usual} → ${await to()}`);
    check("the line says who it goes to", (await line.getAttribute("placeholder")) === "Message Coordinator chat", await line.getAttribute("placeholder"));
    check("and shows it while empty", (await at("[data-void-agent-hint]").innerText()) === "Message Coordinator chat" && (await at("[data-void-agent-hint]").boundingBox()).width > 80);
    await shot("post-empty-420"); await line.click(); await line.pressSequentially("Check the slide in the game first."); refuse = true; await line.press("Enter"); await page.waitForTimeout(600);
    check("a refused message says so and keeps the words", /Not sent/.test(await at("[data-message-void]").innerText()) && (await line.inputValue()) === "Check the slide in the game first.");
    refuse = false; await line.press("Enter"); await at("[data-ac-post]").waitFor(); await page.waitForTimeout(400);
    check("sent to this chat, from J", posted.length === 1 && posted[0].to === "antigravity:x6" && posted[0].fromId === "j", JSON.stringify(posted[0]));
    check("it pops up at the end, waiting, and the line is empty", /You[^]*Waiting[^]*Check the slide/.test(await at("[data-ac-post]").innerText()) && (await scroll()).left < 3 && (await line.inputValue()) === "", await at("[data-ac-post]").innerText());
    posted.push({ id: "c1", at: new Date().toISOString(), fromId: "claude", to: "antigravity-neon-1", text: "From J's Claude chat: recheck bodies, fish, slide and buttons.", reactions: [], replyTo: null }); posted[0].reactions = [{ by: "antigravity-neon-1", emoji: "👀" }];
    await at('[data-ac-post="c1"]').waitFor({ timeout: 15_000 }); await page.waitForTimeout(300);
    check("another chat's message pops up under its name; J's turns to Seen", /Claude/.test(await at('[data-ac-post="c1"]').innerText()) && /Seen/.test(await at('[data-ac-post="p0"]').innerText()));
    /* pictures and chips, from the same line */
    const paste = (col) => line.evaluate(async (el, c) => { const k = Object.assign(document.createElement("canvas"), { width: 160, height: 90 }), g = k.getContext("2d"); g.fillStyle = c; g.fillRect(0, 0, 160, 90); const f = new File([await new Promise((ok) => k.toBlob(ok, "image/png"))], "a.png", { type: "image/png" }), d = new DataTransfer(); d.items.add(f); el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); }, col);
    await line.click(); await line.pressSequentially("Fix this "); await paste("#ff3366"); await page.waitForFunction(() => /pic/i.test(document.querySelector("[data-agents-left] [data-terminal-line]").value), null, { timeout: 8000 }); await line.press("End"); await line.pressSequentially(" on "); await line.evaluate((el) => { const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set; set.call(el, el.value + "[model Opus low] "); el.dispatchEvent(new Event("input", { bubbles: true })); });
    const typedNow = await line.inputValue(), was2 = posted.length; refuse = true; await line.press("Enter"); await page.waitForTimeout(600);
    check("refused: the picture and the chip stay in the line", (await line.inputValue()) === typedNow && posted.length === was2, typedNow);
    refuse = false; await line.press("Enter"); await page.waitForFunction((n) => document.querySelectorAll("[data-agents-left] [data-ac-post]").length > n, was2); await page.waitForTimeout(500);
    check("the picture and the chip go in one message to this chat", posted.length === was2 + 1 && sentPics.at(-1).length === 1 && posted.at(-1).to === "antigravity:x6" && /\[picture 1\]/.test(posted.at(-1).text), posted.at(-1).text);
    const card = at("[data-ac-post]").last(), img = card.locator("[data-ac-post-pic] img");
    check("the card shows the picture itself, and no file path", (await img.count()) === 1 && (await img.evaluate((e) => e.naturalWidth)) > 0 && !/handovers/.test(await card.innerText()), await card.innerText());
    check("and the chip", (await card.locator("[data-ac-post-chip]").count()) >= 1, await card.innerText());
    await card.scrollIntoViewIfNeeded(); await shot("post-picture-420");
    check("the line is empty again", (await line.inputValue()) === "" && (await at("[data-void-line-pictures]").count()) === 0);
    await paste("#33aaff"); await page.waitForTimeout(700); await line.press("Enter"); await page.waitForTimeout(900);
    check("a picture alone goes too", posted.length === was2 + 2 && sentPics.at(-1).length === 1, posted.at(-1).text);
    /* J, 30 Dec: a picture near the end of a row broke in two and pushed his words to a new line */
    const wipe = async () => { await line.focus(); await page.keyboard.press("Control+a"); await page.keyboard.press("Control+a"); await page.keyboard.press("Backspace"); };
    await line.click(); await line.pressSequentially("make the purple box above the"); await paste("#33aaff"); await page.waitForTimeout(500);
    const boxes = await at("[data-void-inline='pic']").last().evaluate((e) => e.getClientRects().length);
    check("a picture at the end of a row stays in one piece", boxes === 1, String(boxes)); await shot("picture-wrap-420");
    { const q = await at("[data-void-inline='pic']").last().boundingBox(); await page.mouse.click(q.x + q.width / 2, q.y + q.height / 2, { button: "right" }); await page.locator("[data-chip-menu-out]").click({ timeout: 8000 }); await page.waitForTimeout(300); }
    check("a picture is taken out from its own menu, the words stay", (await line.inputValue()).trim() === "make the purple box above the", JSON.stringify(await line.inputValue()));
    await wipe(); await line.pressSequentially("first note"); await line.press("Shift+Enter"); await line.pressSequentially("second note"); await page.keyboard.press("Control+a");
    const sel = () => line.evaluate((e) => e.value.slice(e.selectionStart, e.selectionEnd));
    const once = await sel(); await page.keyboard.press("Control+a"); const twice = await sel();
    check("Ctrl+A takes this note, and again takes them all", once === "second note" && twice === "first note\nsecond note", JSON.stringify([once, twice])); await wipe();
    /* colour: only the part he pressed, and Ctrl+Z */
    const ink = (s) => at(s).first().evaluate((e) => getComputedStyle(e).color);
    const paint = async (s) => { await at(s).first().scrollIntoViewIfNeeded(); await at(s).first().click({ button: "right" }); await page.locator("[data-part-look-panel]").waitFor(); const name = await page.locator("[data-part-look-panel]").getAttribute("data-part-look-panel"); if (!(await page.locator("[data-shard='colour']").count())) await page.locator("[data-shard]").filter({ hasText: "Paint" }).first().click(); await page.locator("[data-shard='colour']").click(); await page.waitForTimeout(250); { const q = await page.locator("[data-huefont-sv]").boundingBox(); await page.mouse.click(q.x + q.width * 0.9, q.y + 8); } await page.waitForTimeout(250); return name; };
    const HEAD = "[data-ac-words] [data-reply-head]", BODY = "[data-ac-words] p", WHO = "[data-ac-who='agent']", was3 = [await ink(HEAD), await ink(BODY), await ink(WHO)];
    const painted = await paint(HEAD), now3 = [await ink(HEAD), await ink(BODY), await ink(WHO)]; await shot("heading-colour-420");
    check("a heading's colour changes the heading alone", now3[0] !== was3[0] && now3[1] === was3[1] && now3[2] === was3[2], JSON.stringify([painted, was3, now3]));
    await page.keyboard.press("Control+z"); await page.waitForTimeout(250); check("Ctrl+Z takes it back", (await ink(HEAD)) === was3[0], await ink(HEAD));
    await page.keyboard.press("Control+Shift+z"); await page.waitForTimeout(250); check("and Ctrl+Shift+Z puts it on again", (await ink(HEAD)) === now3[0]);
    await page.keyboard.press("Control+z"); await page.keyboard.press("Escape"); await page.waitForTimeout(250);
    await apart("420 messages"); await shot("post-420"); await at("[data-ac-back]").click(); await page.waitForTimeout(200);
    check("back on the list, the line goes to the coordinator again", (await to()) === usual, await to());
    await at(`[data-ac-row="claude:${S}3"]`).click(); await at("[data-cp-item]").first().waitFor(); await page.waitForTimeout(200); check("a chat that never looks leaves the line on the coordinator", (await to()) === usual, await to()); await at("[data-ac-back]").click();
    mode = "old"; await at('[data-ac-trouble="old"]').waitFor({ timeout: 20_000 }); check("Helper too old", /double-click Update Polio Helper/.test(await at("[data-ac-trouble]").innerText())); await shot("old-420");
    mode = "off"; await at('[data-ac-trouble="off"]').waitFor({ timeout: 60_000 }); check("Helper off", /Helper on your PC is off/.test(await at("[data-ac-trouble]").innerText()));
  } catch (e) { bad++; console.log(` FAIL  stopped: ${String(e.message).slice(0, 500)}`); if (SHOTS) await page.screenshot({ path: `${SHOTS}/stopped.png` }).catch(() => {}); }
  check("no page errors", !errors.length, errors.slice(0, 3).join(" | "));
  console.log(`console: ${JSON.stringify([...new Set(grumbles)].slice(0, 4))}`); check("no complaint from this page's parts", !grumbles.some((g) => /agentchats|ChatReader|AgentChatsPage|borderLeft/.test(g)));
  await browser.close(); console.log(bad ? `${bad} FAILED` : "page ok"); process.exitCode = bad ? 1 : 0;
}

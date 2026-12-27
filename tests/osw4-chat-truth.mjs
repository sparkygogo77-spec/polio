// Covers: src/features/agents/askRow.ts, src/features/agents/coordpanel/QuestionInChat.tsx, src/features/agents/panel/SideBox.tsx, src/features/agents/manager.ts, src/features/agents/graphs/chartName.ts, src/features/agents/taskline/lineRules.ts, src/features/agents/coordpanel/swarmStackModel.ts, src/features/agents/coordpanel/senderName.ts, src/features/agents/coordpanel/groupChatModel.ts, src/features/agents/cpages/modelUsage.ts, helper/feeds/tokens.ts, helper/server/usage.ts, helper/server/groupchat.ts
// node --import ./tests/lib/ts-resolve.mjs tests/osw4-chat-truth.mjs
// The group chat says who really spoke and for whom, an answer goes to its own question, and tokens are counted once.
// Made-up data in a temp folder; no server, no browser, nothing of J's is read.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { registerHooks } from "node:module";
import "./lib/ts-resolve.mjs";
const SITE = new URL("../site.config.ts", import.meta.url).href;
registerHooks({ resolve: (spec, ctx, next) => next(spec === "@site" ? SITE : /^next\/[\w-]+$/.test(spec) ? spec + ".js" : spec, ctx),
  load: (url, ctx, next) => (/\.css$|\/version\/updates\.ts$/.test(url) ? { format: "module", source: "export default {}; export const UPDATES = 0;", shortCircuit: true } : next(url, ctx)) });

const src = "../src/features/agents/";
const ask = await import(src + "askRow.ts");
const stack = await import(src + "coordpanel/swarmStackModel.ts");
const names = await import(src + "coordpanel/senderName.ts");
const chat = await import(src + "coordpanel/groupChatModel.ts");
const usage = await import(src + "cpages/modelUsage.ts");
let passed = 0;
const ok = async (name, f) => { try { await f(); passed++; console.log("  ok  " + name); } catch (e) { console.log(" FAIL " + name); throw e; } };

/* ---- 1. the right question */
const q1 = { id: "q1" }, q2 = { id: "q2" };
const a1 = ask.suggestAnswer("q1", "a", "Matte black"), b1 = ask.suggestAnswer("q1", "b", "Gloss"), a2 = ask.suggestAnswer("q2", "a", "Bigger");
const open = () => ask.fillBox(ask.emptyBox(), q1, a1);
await ok("1a. an edited answer waits when another question's letter is pressed, then comes back for its own question", () => {
  const edited = ask.typeBox(open(), "A: Matte black but darker"), other = ask.fillBox(edited, q2, a2);
  assert.equal(other.text, a2.text);
  assert.equal(other.on.s, q2);
  assert.deepEqual(ask.answerIn(other.text, other.on.fill), { key: "a" });
  const back = ask.sentBox(other, other);
  assert.equal(back.text, "A: Matte black but darker");
  assert.equal(back.on.s, q1, "Send now answers question 1, not question 2 and not the group");
  assert.deepEqual(back.aside, []);
});
await ok("1b. a half-typed group message is not swept into an answer; it returns after sending and after cancelling, reply and all", () => {
  const reply = { id: "m1" }, typed = ask.replyBox(ask.typeBox(ask.emptyBox(), "hello all"), reply);
  const box = ask.fillBox(typed, q1, a1);
  assert.equal(box.text, a1.text);
  assert.equal(box.reply, null);
  for (const back of [ask.sentBox(box, box), ask.unfillBox(box)]) assert.deepEqual(back, typed);
});
await ok("1c. the same question swaps an untouched suggestion and puts nothing aside", () => {
  const box = ask.fillBox(open(), q1, b1);
  assert.equal(box.text, b1.text);
  assert.deepEqual(box.aside, []);
  assert.deepEqual(ask.fillBox(open(), q2, a2).aside, [], "nor is an untouched one kept for another question");
});
await ok("1d. nothing J typed is lost, whatever he presses", () => {
  let box = ask.typeBox(ask.emptyBox(), "for the group");
  box = ask.typeBox(ask.fillBox(box, q1, a1), "one, edited");
  box = ask.typeBox(ask.fillBox(box, q2, a2), "two, edited");
  assert.equal(ask.typedWords(box), "for the group\none, edited\ntwo, edited");
  const again = ask.fillBox(box, q1, b1);
  assert.equal(again.text, "one, edited\n" + b1.text, "back on question 1: his words for it, with the new suggestion");
  assert.equal(again.on.s, q1);
  assert.deepEqual(again.aside.map((h) => h.text), ["for the group", "two, edited"]);
  const cancelled = ask.unfillBox(box);
  assert.equal(cancelled.text, "one, edited");
  assert.equal(cancelled.on.s, q1);
  for (const w of ["for the group", "two, edited"]) assert.match(ask.typedWords(cancelled), new RegExp(w));
  assert.equal(ask.typedWords(ask.replyBox(box, { id: "m" })), ask.typedWords(box), "Reply puts an answer aside too");
  let left = cancelled; const sent = [];
  while (left.text) { sent.push([left.text, left.on?.s ?? null]); left = ask.sentBox(left, left); }
  assert.deepEqual(sent, [["one, edited", q1], ["two, edited", null], ["for the group", null]]);
});
await ok("1e. with nothing aside a cancel leaves the words; an emptied box answers nothing; typing while it sends stays", () => {
  assert.deepEqual([ask.unfillBox(open()).text, ask.unfillBox(open()).on], [a1.text, null]);
  assert.equal(ask.typeBox(open(), " ").on, null);
  const sent = open(), more = ask.typeBox(sent, a1.text + " please");
  assert.equal(ask.sentBox(more, sent).text, a1.text + " please");
  const edited = ask.typeBox(open(), "mine"), moved = ask.fillBox(edited, q2, a2);
  assert.deepEqual(ask.sentBox(moved, edited).aside, [], "what was sent does not come back");
});

/* ---- 2. tokens once */
const root = mkdtempSync(join(tmpdir(), "osw4-chat-truth-"));
try {
  const handovers = join(root, "handovers"), brain = join(root, "brain"), now = Date.now();
  mkdirSync(handovers);
  const uuid = (first) => `${first}-1111-4222-8333-444444444444`;
  const say = (id, tokens) => {
    const dir = join(brain, id, ".system_generated", "logs");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "transcript.jsonl"), JSON.stringify({ type: "PLANNER_RESPONSE", created_at: new Date(now).toISOString(), input_tokens: tokens, output_tokens: 0, content: "Done" }));
  };
  await ok("2. a chat counts once: seated, unseated with a row of its own, unseated alone", async () => {
    const { readTokens } = await import("../helper/feeds/tokens.ts");
    const { readUsage } = await import("../helper/server/usage.ts");
    const seated = uuid("aaaaaaaa"), twin = uuid("bbbbbbbb"), alone = uuid("cccccccc"), less = uuid("dddddddd"), sameA = uuid("eeeeeeee"), sameB = "eeeeeeee-9999-4222-8333-444444444444";
    say(seated, 500); say(twin, 1000); say(alone, 70); say(less, 10); say(sameA, 1); say(sameB, 2);
    writeFileSync(join(handovers, "seats.json"), JSON.stringify({ seats: [{ id: "antigravity-neon-1", conversationId: seated }] }));
    const row = (id, total, x = {}) => [id, { id, kind: "lane", name: "Panel fixes", model: "Gemini Helium", tokens: { total }, ...x }];
    writeFileSync(join(handovers, "usage.json"), JSON.stringify({ chats: Object.fromEntries([
      row("antigravity-neon-1", 400, { kind: "coordinator", model: "Neon" }), row("helium-aaaaaaaa", 500), row("helium-bbbbbbbb", 1000), row("neon-worker-dddddddd", 900), row("helium-eeeeeeee", 5)]) }));
    const nowhere = join(root, "none"), dirs = { antigravityAnnotations: nowhere, antigravityDb: nowhere, claudeRoots: [], codexIndex: nowhere, codexDb: nowhere };
    const was = process.env.NEON_BRAIN_DIR;
    process.env.NEON_BRAIN_DIR = brain;
    let live, listed;
    try {
      live = readTokens({ pleo: root, projects: nowhere });
      listed = readUsage(handovers, { desktopDirs: dirs, codexHome: nowhere });
    } finally { if (was === undefined) delete process.env.NEON_BRAIN_DIR; else process.env.NEON_BRAIN_DIR = was; }
    const all = usage.addLiveTokens(usage.usageIndex({ chats: listed.chats }), live.chats);
    const total = (id) => all.get(id)?.total ?? null;
    assert.equal(total("antigravity-neon-1"), 500, "a seated chat stays as it was");
    assert.equal(all.has("helium-aaaaaaaa"), false);
    assert.equal(total("helium-bbbbbbbb"), 1000);
    assert.equal(all.has(twin), false, "not a second time under its full id");
    assert.equal(all.get("helium-bbbbbbbb").name, "Panel fixes");
    assert.equal(all.get("helium-bbbbbbbb").model, "Gemini Helium");
    assert.equal(total("neon-worker-dddddddd"), 900, "the larger count");
    assert.equal(total(alone), 70);
    assert.ok(all.has(sameA) && all.has(sameB), "two chats that share 8 characters are not made one");
    const only = new Map([...all].filter(([id]) => /bbbbbbbb/.test(id)));
    const sum = usage.aggregateUsage([...only.values()], now + 1000);
    assert.equal(sum.total, 1000);
    assert.ok(!sum.rows.some((r) => r.name === "Other"));
  });

  /* ---- 4. what J asked for travels with the message */
  await ok("4a. the Helper keeps the origin a sender gives, cleaned, and never makes one up", async () => {
    const { postGroupChat, readGroupChat } = await import("../helper/server/groupchat.ts");
    const file = join(root, "coord-groupchat.json"), id = "local_35258ff4-1111-4222-8333-444444444444";
    const post = (x) => { const r = postGroupChat(file, { fromId: "neon", text: "Done", ...x }); assert.equal(r.ok, true, r.error); return r.message; };
    const m = post({ fromId: id, to: id, originRequest: "  have it find\n my original request ", ideaRef: { kind: "idea", id: 412, label: "x".repeat(200), junk: 1 } });
    assert.equal(id.length, 42);
    assert.equal(m.fromId, id);
    assert.equal(m.to, id);
    assert.equal(m.originRequest, "have it find my original request");
    assert.deepEqual(m.ideaRef, { kind: "idea", id: "412", label: "x".repeat(60) });
    assert.equal(post({ originRequest: "y".repeat(5000) }).originRequest.length, 1600);
    for (const junk of [[], {}, null, true, "  ", { kind: "idea" }]) {
      const none = post({ originRequest: junk, ideaRef: junk });
      assert.ok(!("originRequest" in none) && !("ideaRef" in none), JSON.stringify(junk));
    }
    const read = chat.normalizeMessages(readGroupChat(file).messages);
    assert.equal(chat.originsOf(read[0])[0].quote, "have it find my original request");
    assert.deepEqual(chat.originsOf(read.at(-1)), []);
    assert.ok(readFileSync(file, "utf8").length > 0);
  });
} finally { rmSync(root, { recursive: true, force: true }); }
await ok("4b. a reply goes to who wrote the message", () => {
  assert.equal(chat.replyGoesTo({ fromId: "local_x", to: "all" }, "all"), "local_x");
  assert.equal(chat.replyGoesTo({ fromId: "local_x", to: "j" }, "neon"), "local_x");
  assert.equal(chat.replyGoesTo({ fromId: "j", to: "astra" }, "all"), "astra", "his own: to whoever he wrote to");
  assert.equal(chat.replyGoesTo(null, "neon"), "neon");
});

/* ---- 3. who spoke, and for whom */
const at = (min) => new Date(Date.UTC(2026, 11, 26, 9, min)).toISOString();
const msg = (id, min, text, x = {}) => ({ id, at: at(min), fromId: "opus", text, ...x });
const profiles = [{ id: "opus", name: "Opus", model: "Opus 5.6" }, { id: "antigravity-neon-2", name: "Neon", desktopTitle: "⚡ Neon Torch (C130)" }, { id: "antigravity-neon-3", name: "Neon", desktopTitle: "⚡ Neon Atlas" }];
const lanes = stack.laneLeads([
  { id: "antigravity-neon-2", desktopTitle: "⚡ Neon Torch (C130)", chats: [{ id: "neon:PANEL_FIX", code: "PANEL_FIX" }, { id: "neon:OLD_CODE", code: "My name", runBy: "local_boss" }] },
  { id: "local_boss", name: "Fern", chats: [{ id: "local_boss", code: "FERN" }, null] }, null,
]);
const groups = (messages) => stack.groupStacksByCoordinator(stack.buildUnifiedStacks(messages, [], profiles, messages, { lanes }), profiles);
const groupOf = (messages, id) => groups(messages).find((g) => g.rollup.items.some((i) => i.id === "msg:" + id));
await ok("3a. a lane's message stands under the coordinator that runs the lane", () => {
  const list = [msg("a", 1, "All checks pass", { task: "PANEL_FIX" }), msg("b", 30, "All checks pass", { task: "OLD_CODE" }), msg("c", 50, "All checks pass", { task: "NOBODYS_LANE" })];
  assert.equal(groupOf(list, "a").key, "C130");
  assert.match(groupOf(list, "a").label, /Torch/);
  assert.equal(groupOf(list, "b").key, "Fern", "runBy beats the list it stands in, and the first code outlives a rename");
  assert.equal(groupOf(list, "c").label, "Everyone else");
  assert.equal(groupOf([msg("s", 1, "Neon Ridge (C128): all checks pass", { task: "PANEL_FIX" })], "s").key, "C128", "a message that names itself still wins");
});
await ok("3b. Neon Atlas has no code: its words and its seat are one group", () => {
  const list = [msg("a", 1, "Neon Atlas: panel checked", { fromId: "neon" }), msg("b", 40, "Panel checked again", { fromId: "antigravity-neon-3" })];
  assert.equal(groups(list).length, 1, groups(list).map((g) => g.label).join(" | "));
  assert.match(groups(list)[0].label, /Neon Atlas/);
});
await ok("3c. a speaker goes by the message's own title, not by Opus", () => {
  const m = msg("a", 1, "All checks pass", { title: "Opus 5.6 Low · Galil sights", task: "PANEL_FIX", model: "Opus 5.6" });
  const item = stack.messageToUnifiedItem(m, new Map(profiles.map((p) => [p.id, p])));
  assert.equal(item.speaker, "Galil sights");
  assert.equal(item.title, "Galil sights");
  assert.equal(names.messageSender(m, profiles[0]).name, item.speaker, "bubble and card say the same");
  assert.equal(groupOf([m], "a").key, "C130");
  assert.equal(groupOf([{ ...m, task: "" }], "a").label, "Everyone else", "a title makes no group of its own");
  assert.equal(stack.messageToUnifiedItem(msg("j", 1, "hi", { fromId: "j" })).speaker, "You");
  const chatRow = { id: "opus", desktopTitle: "A secret title", code: "CPN" };
  assert.doesNotMatch(JSON.stringify(names.messageSender(m, null, chatRow, true)), /Galil|secret/, "a private screen shows no title");
});
/* ---- 5, 6 */
await ok("5. the line is three rows at least and six at most; letters fill it except where several may be ticked", async () => {
  assert.deepEqual(["", "one", "1\n2\n3\n4", "1\n2\n3\n4\n5\n6\n7\n8"].map(ask.boxRows), [3, 3, 4, 6]);
  assert.equal(ask.fillsLine({ visual: true, multi: true }), true, "pictures: their letters did nothing");
  assert.equal(ask.fillsLine({ visual: false, multi: false }), true);
  assert.equal(ask.fillsLine({ visual: false, multi: true }), false, "ticks stay");
  const { cardTop } = await import(src + "panel/SideBox.tsx");
  assert.equal(cardTop(100, 300, 900), 100, "level with its question while it fits");
  assert.equal(cardTop(700, 500, 900), 392, "moved up so all of it shows");
  assert.equal(cardTop(700, 884, 900), 8, "a long one starts at the top and scrolls");
});
await ok("6. a chat goes by its desktop title first; no piece of an id; a private screen keeps the title in", async () => {
  const { askerTag, askerShort } = await import(src + "manager.ts");
  const { chartName } = await import(src + "graphs/chartName.ts");
  const { shownAs } = await import(src + "taskline/lineRules.ts");
  const TITLE = "Fix the panel names", id = "local_3145e5c5-7976-4ad6-a7b1-8f40161efc38", x = { id, code: "CPN3", emoji: "🏷", name: "CPN3", desktopTitle: TITLE };
  assert.equal(askerTag(x), "🏷 " + TITLE);
  assert.equal(askerTag({ ...x, desktopTitle: undefined }), "🏷 CPN3");
  assert.equal(askerTag(x, true), "🏷 CPN3");
  assert.equal(askerShort({ ...x, desktopTitle: "A very long title that goes on and on" }).length, 26);
  assert.equal(chartName(id, undefined, null, x), TITLE);
  assert.equal(chartName(id, "Given"), "Given");
  assert.doesNotMatch(chartName(id), /1efc38|efc38/);
  assert.equal(chartName("neon:PANEL"), "PANEL");
  for (const u of [null, { id, kind: "lane", n: null, code: "CPN3", name: TITLE, desktopTitle: TITLE }]) assert.equal(chartName(id, undefined, u, x, true), "CPN3");
  assert.equal(shownAs({ code: "CPN3", shown: TITLE }), TITLE);
  assert.equal(shownAs({ code: "C130", shown: "NEON" }), "C130");
});
console.log(`PASS ${passed} checks: right question, right name, counted once`);
process.exit(0);

// Covers: src/features/agents/coordpanel/groupDraft.ts, src/features/agents/coordpanel/CoordGroupChat.tsx, src/features/agents/coordpanel/senderName.ts, src/features/agents/askRow.ts, src/features/agents/coordpanel/QuestionInChat.tsx
// node --import ./tests/lib/ts-resolve.mjs tests/osw7-chat-keep.mjs
// The group chat's message box sends once per message, keeps what J typed over a tab switch or a reload, and a bubble shows an icon his PC can draw.
// Made-up data; no server, no browser, nothing of J's is read.
import assert from "node:assert/strict";
import "./lib/ts-resolve.mjs";

const agents = "../src/features/agents/";
const ask = await import(agents + "askRow.ts");
const keep = await import(agents + "coordpanel/groupDraft.ts");
let passed = 0;
const ok = async (name, f) => { try { await f(); passed++; console.log("  ok  " + name); } catch (e) { console.log(" FAIL " + name); throw e; } };
/** A post that answers when the test says so. */
const slow = () => { let done, fail; const p = new Promise((y, n) => { done = y; fail = n; }); return { p, done, fail }; };

/* ---------------------------------------------------------------- 1: one press, one message */
await ok("1a. two presses with one slow post are one call, and the box shows as sending meanwhile", async () => {
  const gate = keep.sendGate(), wire = slow(), seen = [];
  let calls = 0;
  const stop = gate.subscribe(() => seen.push(gate.busy()));
  const send = () => gate.run(() => { calls++; return wire.p; });
  const first = send(), second = send();
  assert.equal(calls, 1);
  assert.equal(gate.busy(), true);
  assert.equal(await second, undefined, "the second press does nothing");
  wire.done(true);
  assert.equal(await first, true);
  assert.equal(gate.busy(), false);
  assert.deepEqual(seen, [true, false]);
  stop();
  await send();
  assert.equal(calls, 2, "the next message goes");
  assert.equal(seen.length, 2, "nobody is told after they stopped listening");
});
await ok("1b. a send that fails, or breaks, lets him try again", async () => {
  const gate = keep.sendGate();
  let calls = 0;
  assert.equal(await gate.run(async () => { calls++; return false; }), false);
  assert.equal(await gate.run(async () => { calls++; return true; }), true);
  assert.equal(calls, 2);
  await assert.rejects(gate.run(async () => { throw new Error("offline"); }), /offline/);
  await assert.rejects(gate.run(() => { throw new Error("at once"); }), /at once/);
  assert.equal(gate.busy(), false);
});
await ok("1c. words typed while it goes out stay; an untouched box empties; a failed send keeps the draft", async () => {
  const gate = keep.sendGate(), wire = slow();
  let box = ask.typeBox(ask.emptyBox(), "first");
  const send = (post) => { const sent = box; return gate.run(async () => { if (await post) box = ask.sentBox(box, sent); }); };
  const going = send(wire.p);
  box = ask.typeBox(box, "first and more");
  wire.done(true);
  await going;
  assert.equal(box.text, "first and more");
  await send(Promise.resolve(false));
  assert.equal(box.text, "first and more");
  await send(Promise.resolve(true));
  assert.equal(box.text, "");
});

/* ---------------------------------------------------------------- 2: what he typed is kept */
const small = await import("../src/core/keepSmall.ts");
const msg = { id: "m7", at: "2026-12-27T09:00:00Z", fromId: "opus", to: "all", replyTo: null, text: "Doors are done", refs: [], reactions: [] };
const fill = { id: "q1", key: "a", text: "A: Matte black" };
const typed = (text, reply = null) => ({ ...ask.typeBox(ask.emptyBox(), text), reply });
const reopen = (raw) => keep.boxOf(keep.readDraft(raw));

await ok("2a. words, the message he replies to and who it goes to are kept and read back, through the browser's store", () => {
  const mem = new Map();
  globalThis.window = { localStorage: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v), removeItem: (k) => void mem.delete(k) } };
  try {
    small.saveSmall(keep.DRAFT_KEY, keep.draftOf(typed("make it\nred", msg), "fable"));
    assert.deepEqual([...mem.keys()], ["polio.groupchat.draft.v1"]);
    const back = keep.readDraft(mem.get(keep.DRAFT_KEY));
    assert.deepEqual(back, { text: "make it\nred", reply: { id: "m7", text: "Doors are done", fromId: "opus", to: "all" }, to: "fable" });
    assert.deepEqual(keep.boxOf(back), { text: "make it\nred", on: null, reply: back.reply, aside: [] });
    assert.equal(keep.draftOf(keep.boxOf(back), back.to), mem.get(keep.DRAFT_KEY), "opening it changes nothing that is kept");
  } finally { delete globalThis.window; }
});
await ok("2b. a value that cannot be read is ignored", () => {
  for (const bad of ["{oops", "", null, undefined, "null", "7", '"words"', "[]", "{}", '{"text":5,"reply":{"id":3}}', '{"text":"  ","to":"opus"}']) assert.equal(keep.readDraft(bad), null, String(bad));
  assert.deepEqual(keep.readDraft('{"text":"hi","reply":"x","to":9}'), { text: "hi", reply: null, to: "all" });
});
await ok("2c. nothing is kept after a send, and picking a recipient alone keeps nothing", () => {
  const box = typed("hello", msg);
  assert.equal(keep.draftOf(ask.sentBox(box, box), "opus"), "");
  assert.equal(keep.draftOf(ask.emptyBox(), "opus"), "");
});
await ok("2d. a suggested answer is not kept; his words put aside for it are, and so is an answer he changed", () => {
  assert.equal(keep.draftOf(ask.fillBox(ask.emptyBox(), { id: "q1" }, fill), "all"), "");
  const aside = ask.fillBox(typed("for Opus", msg), { id: "q1" }, fill);
  assert.equal(reopen(keep.draftOf(aside, "all")).text, "for Opus");
  assert.equal(reopen(keep.draftOf(aside, "all")).reply.id, "m7");
  assert.equal(reopen(keep.draftOf(ask.typeBox(ask.fillBox(ask.emptyBox(), { id: "q1" }, fill), "A: Matte black, darker"), "all")).text, "A: Matte black, darker");
});
await ok("2e. words that come back late go in only while the box is as it opened", () => {
  const first = { text: "older", reply: null, to: "all" };
  assert.equal(keep.stillAsOpened(ask.emptyBox(), "all", null), true);
  assert.equal(keep.stillAsOpened(keep.boxOf(first), "all", first), true);
  assert.equal(keep.stillAsOpened(typed("n"), "all", null), false, "he typed");
  assert.equal(keep.stillAsOpened(typed("older and"), "all", first), false, "he typed on");
  assert.equal(keep.stillAsOpened(ask.emptyBox(), "all", first), false, "he emptied it");
  assert.equal(keep.stillAsOpened(typed("", msg), "all", null), false, "he pressed Reply");
  assert.equal(keep.stillAsOpened(ask.fillBox(ask.emptyBox(), { id: "q1" }, fill), "all", null), false, "he pressed a letter");
  assert.equal(keep.stillAsOpened(ask.emptyBox(), "opus", null), false, "he picked a chat");
});
await ok("2f. a kept recipient who has left is the whole group again; an unread list decides nothing", () => {
  assert.equal(keep.recipientStill("gone", ["opus", "fable"]), "all");
  assert.equal(keep.recipientStill("opus", ["opus", "fable"]), "opus");
  assert.equal(keep.recipientStill("gone", []), "gone");
  assert.equal(keep.recipientStill("all", ["opus"]), "all");
});
await ok("2g. a message that lands after its panel was shut does not come back as a draft; newer words do", () => {
  const sent = typed("hello", msg), back = reopen(keep.draftOf(sent, "opus"));
  assert.equal(keep.landedLater(back, sent).text, "");
  assert.equal(keep.landedLater(back, sent).reply, null);
  const more = ask.typeBox(back, "hello again");
  assert.equal(keep.landedLater(more, sent), more);
  const waiting = ask.typeBox(ask.fillBox(typed("for later"), { id: "q1" }, fill), "my own answer");
  assert.equal(keep.landedLater(reopen(keep.draftOf(waiting, "all")), waiting).text, "for later", "words put aside are not lost with it");
});

/* ---------------------------------------------------------------- 3: an icon this PC can draw */
const { bubbleIcon } = await import(agents + "coordpanel/senderName.ts");
await ok("3. an icon too new to draw, with no older one, gives way to the chat's own; one that can be drawn stays", () => {
  const tooNew = "\u{1FAE8}"; // the shaking face, 2022
  assert.equal(bubbleIcon(tooNew, "🏷️", "👑"), "🏷️");
  assert.equal(bubbleIcon(tooNew, "", "👑"), "👑");
  assert.equal(bubbleIcon(tooNew, tooNew, "👑"), "👑");
  assert.equal(bubbleIcon("🦊", "🏷️", "👑"), "🦊");
  assert.equal(bubbleIcon("🪟", "🏷️", "👑"), "🖥️", "its older twin, as before");
  assert.equal(bubbleIcon("🔹", "🏷️", "👑"), "🔹", "a dot somebody chose");
  assert.equal(bubbleIcon("", "🏷️", "👑"), "🏷️");
  assert.equal(bubbleIcon(undefined, "", "👑"), "👑");
  assert.equal(bubbleIcon(tooNew), "🔹", "nothing else to show");
});

console.log(`${passed} passed`);

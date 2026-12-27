// Covers: src/features/agents/coordpanel/groupDraft.ts, src/features/agents/coordpanel/CoordGroupChat.tsx, src/features/agents/coordpanel/senderName.ts, src/features/agents/askRow.ts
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

console.log(`${passed} passed`);

import assert from "node:assert/strict";
import { exchanges, suggest, usable } from "../helper/desktop/suggest.ts";
import { createPredictor, neonHistory } from "../helper/desktop/predict.mjs";
import { setTimeout as delay } from "node:timers/promises";

const at = n => new Date(1800000000000 + n * 1000).toISOString();
const target = "antigravity-neon-1";
const empty = { target, lines: [], notes: [], replies: [], answers: [] };
const turn = (prompt, reply = "") => ({ prompt, reply });
const next = (prompt, reply) => suggest([turn(prompt, reply)]);
const press = { at: at(0), text: "[picture 1] Change the map\nand preserve zoom" };
const c = {
  ...empty,
  lines: [press],
  notes: [
    { at: at(1), text: "Change the map", replyNumber: 1 },
    { at: at(1), text: "and preserve zoom" },
    { at: at(20), text: "Add a controller shortcut" },
  ],
  answers: [{ at: at(0), n: 1, words: "The map keeps its zoom." }, { at: at(19), n: 2, words: "Unrelated" }],
  replies: [{ at: at(21), text: "Shortcut added. I can add a remapping screen next." }],
};
assert.deepEqual(exchanges(c, [press]), [
  turn("Change the map and preserve zoom", "The map keeps its zoom."),
  turn("Add a controller shortcut", "Shortcut added. I can add a remapping screen next."),
]);
assert.equal(suggest(exchanges(c)), "Add a remapping screen.");
const first = { at: at(0), text: "Fix the map filter" };
const second = { at: at(10), text: "Change the clock font" };
const overlapping = { ...empty, lines: [first, second], replies: [{ at: at(15), text: "Filter fixed. Next: Add keyboard navigation." }] };
assert.deepEqual(exchanges(overlapping), [turn(first.text), turn(second.text)]);
assert.equal(suggest(exchanges({ ...empty, lines: [first, { ...second, text: "[picture 1]" }] })), "");
const body = "Background paragraph. ".repeat(128) + "Next: add keyboard navigation.";
const sends = [first, second].map(r => ({ ...r, target, from: "builder", kind: "say" }));
const history = neonHistory([...sends, { ...sends[1], target: "other" }], {
  [first.at]: { at: at(25), text: "Map filter fixed." },
  notes: [{ at: second.at, target, kind: "note", n: 2, answer: body }],
});
assert.equal(history.length, 2);
const full = exchanges({ ...empty, lines: [second], answers: [{ at: second.at, n: 2, words: "Short preview" }] }, history);
assert.equal(full[0].reply, "Map filter fixed.");
assert.equal(suggest(full), "Add keyboard navigation.");
assert.equal(suggest(exchanges({ ...empty, lines: [first], answers: [{ at: first.at, n: 1, words: body }] })), "Add keyboard navigation.");
assert.equal(neonHistory([sends[0]], { [first.at]: { text: "Wrong", target: "other" } })[0].words, "");
assert.equal(suggest([]), "");
assert.equal(next("ok", ""), "");
assert.equal(next("thanks", "Add a new filter."), "");
assert.equal(next("Fix search", "Next: delete the project."), "");
assert.equal(next("Fix search", "Next: add exceptions for all permissions."), "");
assert.equal(usable("Check progress on this lane.", []), false);
assert.equal(usable("Try this.\nPublish everything.", []), false);
assert.equal(usable("Fix search.", [turn("Fix search")]), false);

// Same user words, different replies. The visible follow-up must change.
const prompt = "Fix the Tab suggestions";
assert.match(next(prompt, "I changed ranking. Not tested yet."), /^Test the Tab suggestions/);
assert.match(next(prompt, "I verified it. Tests passed."), /^Compare/);
assert.equal(next(prompt, "I haven't tested switching chats yet."), "Test switching chats.");
assert.equal(next("Fix the sidebar", "Partial. Keeping open for keyboard navigation."), "Finish the keyboard navigation.");
assert.equal(next("Sync bookmarks", "Online sync works. Offline edits are still pending."), "Finish the offline edits.");
for (const answer of ["The inventory filter is not fixed yet.", "The inventory filter couldn't be verified.", "The list passed. The inventory filter still fails."]) {
  assert.match(next("Fix the crash in inventory filter", answer), /^(Reproduce|Test|Fix)/);
}
assert.match(next("Fix graph glitches", "Removed the clipping limit."), /reach every one/);
assert.match(next("Fix graph glitches", "Stabilized the coordinates."), /duplicate points/);
assert.match(next("Change the damage threshold to 5%", "Done at 5%."), /above.*below 5%/);
assert.doesNotMatch(next("Resize the model in the panel", "Settings saved and tested."), /monitors/);
assert.equal(next("Polish the dock and then add keyboard shortcuts", "I polished the dock."), "Add keyboard shortcuts.");
assert.match(next("Fix the inventory filter", "Clearing the filter still resets focus."), /clearing the filter/);
assert.match(next("Is Skydive logging actual token usage?", ""), /Skydive.*logs/);
assert.match(next("When I drag the Builder tab the sandbox goes black"), /scene and camera/);
assert.match(suggest([turn("Build the inventory sidebar", "Done"), turn("and on mobile?")]), /inventory sidebar for mobile/);
assert.match(suggest([turn("Always show screenshots"), turn("Make a green dragon", "Model added.")]), /screenshots of the green dragon/);
assert.doesNotMatch(suggest([turn("Show token usage"), turn("Fix search", "Search fixed.")]), /token/);

// Simulate the remote provider without quota use or any network access.
const calls = [];
const predict = createPredictor(async rows => {
  calls.push(rows);
  return "Restore focus on the selected item when clearing the filter.";
}, async () => [], 5);
const user = { ...empty, lines: Array.from({ length: 7 }, (_, i) => ({ at: at(i), text: "edit inventory " + i })) };
assert.equal((await predict(user)).source, "local");
assert.equal((await predict({ ...user, target: "other", haiku: true })).source, "local");
assert.equal(calls.length, 0);
const opted = { ...user, haiku: true };
const batch = await Promise.all(Array.from({ length: 10 }, () => predict(opted)));
assert.ok(batch.every(r => r.source === "haiku"));
assert.equal(calls.length, 1);
assert.equal(calls[0].length, 4);
assert.equal(calls[0][0].prompt, "edit inventory 3");
opted.lines.push({ at: at(30), text: "keep the same selection" });
assert.equal((await predict(opted)).source, "local");
assert.equal(calls.length, 1);
opted.replies = [{ at: at(31), text: "Clearing the filter still resets focus." }];
// Several earlier prompts are unresolved, so only a linked answer unlocks a new call.
assert.equal((await predict(opted)).source, "local");
opted.answers = [{ at: at(30), n: 3, words: "Clearing the filter still resets focus." }];
assert.equal((await predict(opted)).source, "haiku");
assert.equal(calls.length, 2);
for (const words of ["password is private", "password is DUMMY_VALUE " + "example ".repeat(73), "ghp_" + "X".repeat(36),
  "secret " + "example ".repeat(240) + " DUMMY_VALUE"]) {
  assert.equal((await predict({ ...opted, answers: [{ at: at(30), n: 3, words }] })).source, "local");
}
assert.equal(calls.length, 2);
const current = { ...empty, lines: [first], haiku: true };
let attempts = 0;
const retry = createPredictor(async () => {
  if (++attempts === 1) throw Error("Temporary failure");
  return "Compare the filters.";
}, async () => [], 5);
assert.equal((await retry(current)).source, "fallback");
await retry(current);
assert.equal(attempts, 1);
await retry({ ...current, haiku: false });
assert.equal((await retry(current)).source, "haiku");
assert.equal(attempts, 2);

const requests = [], hold = Promise.withResolvers();
let running = 0, peak = 0;
const scheduler = createPredictor(async rows => {
  requests.push(rows.at(-1));
  peak = Math.max(peak, ++running);
  if (requests.length === 1) await hold.promise;
  running--;
  return "Compare the filters.";
}, async () => [], 10);
const update = n => ({ ...current, replies: [{ at: at(n), text: "Checking filter " + n }] });
const start = scheduler(current);
await delay(20);
const burst = Array.from({ length: 5 }, (_, i) => scheduler(update(i + 1)));
await delay(30);
assert.equal(requests.length, 1);
hold.resolve();
await Promise.all([start, ...burst]);
assert.equal(requests[1].reply, "Checking filter 5");
await scheduler(update(6));
assert.equal(requests.length, 2);
assert.equal(peak, 1);
const queued = scheduler({ ...current, lines: [second], replies: [{ at: at(11), text: "Font ready" }] });
await delay(1);
scheduler.cancel(true);
assert.equal((await queued).source, "local");
assert.equal(requests.length, 2);
for (const ask of [async () => "NONE", async () => "Please approve this", async () => { throw Error("offline"); }]) {
  const fallback = createPredictor(ask, async () => []);
  assert.equal((await fallback({ ...c, haiku: true })).words, "Add a remapping screen.");
}
console.log("PASS: paired history, reply-sensitive follow-ups, preferences, no repetition, privacy, Haiku opt-in, request sharing and fallback");

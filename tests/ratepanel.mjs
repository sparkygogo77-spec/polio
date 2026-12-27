// ⭐ RATEPANEL: note answers (numbered, with a picture path safe for /lanes/file/), @ offers the workspace first,
// a colour saved for its own thing, animation icons, and the removed hints stay removed.
// node --import ./tests/lib/ts-alias.mjs tests/ratepanel.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { answersOf, answerPicture } from "../helper/feeds/notesRead.ts";
import { answerOf } from "../src/features/agents/replies/coordLive.ts";
import { noteMenu } from "../src/features/agents/panel/mention/options.ts";
import { markOf, selectorOf, markName } from "../src/features/agents/panel/fontboard/anyPart.ts";
import { clipIcon } from "../src/features/agents/rounds/clipIcon.ts";

let ok = 0;
const t = (name, fn) => { fn(); ok++; console.log("ok", name); };
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

t("answers are numbered, oldest first, with words, chats and done", () => {
  const a = answersOf({ notes: [
    { n: 2, at: "2026-12-15T19:45:15.176Z", kind: "markup", target: "local_x", answer: "Thumbnails get fixed.", chats: ["⭐ RATEPANEL"], picture: null, done: false },
    { n: 1, at: "2026-12-15T19:43:38.686Z", kind: "verdict", target: "cities-plan-1", option: "A", answer: "Kept **5/10**.", chats: [], picture: "handovers/open/ratepanel/a.webp", done: true },
    { n: "x", at: "bad" },
  ] });
  assert.equal(a.length, 2);
  assert.deepEqual(a.map((x) => x.n), [1, 2]);
  assert.equal(a[0].words, "Kept 5/10.");
  assert.equal(a[0].picture, "open/ratepanel/a.webp");
  assert.equal(a[0].target, "cities-plan-1");
  assert.equal(a[1].target, undefined, "a chat id is not shown");
  assert.equal(a[0].done, true);
});
t("a picture path never climbs out of handovers", () => {
  assert.equal(answerPicture("C:\\Users\\Josh\\Downloads\\New folder\\handovers\\open\\x\\shot.png"), "open/x/shot.png");
  assert.equal(answerPicture("open/x.webp"), "open/x.webp");
  assert.equal(answerPicture("../secrets.png"), "");
  assert.equal(answerPicture("open/../../x.png"), "");
  assert.equal(answerPicture("/etc/x.png"), "");
  assert.equal(answerPicture("open/notes.md"), "");
});
t("a note finds its answer by its press time", () => {
  const list = [{ n: 7, at: "2026-12-15T20:00:00.000Z", kind: "markup", words: "w", chats: [], done: false }];
  assert.equal(answerOf("2026-12-15T20:00:05.000Z", list)?.n, 7);
  assert.equal(answerOf("2026-12-15T21:00:00.000Z", list), null);
});
t("@ offers what is open in the workspace first, W1 W2, and @w lists only them", () => {
  const m = noteMenu([{ i: 0, words: "a note" }], [], "", 12, [], [], [{ name: "Doom gauntlets" }, { name: "Zombie" }, { name: "doom gauntlets" }]);
  assert.deepEqual(m.slice(0, 2).map((o) => o.label), ["W1", "W2"]);
  assert.equal(m[0].token, "the Doom gauntlets open in my workspace");
  assert.equal(m.filter((o) => o.kind === "open").length, 2, "the same thing twice is offered once");
  assert.deepEqual(noteMenu([{ i: 0, words: "a" }], [], "w", 12, [], [], [{ name: "Gun" }]).map((o) => o.label), ["W1"]);
});
t("a colour is saved for its own thing: the mark keeps its short value", () => {
  assert.equal(markOf([[["data-term-who", "me"]]]), "el:data-term-who=me");
  assert.equal(markOf([[["data-term-who", "bot"]]]), "el:data-term-who=bot");
  assert.equal(markOf([["data-manager-cube"]]), "el:data-manager-cube", "old names still work");
  assert.equal(markOf([[["data-x", "a long value with spaces"]]]), "el:data-x");
  assert.equal(selectorOf("el:data-term-who=me"), '[data-agents-left] [data-term-who="me"]');
  assert.equal(selectorOf("el:data-manager-cube"), "[data-agents-left] [data-manager-cube]");
  assert.equal(selectorOf('el:data-x="a"]{}'), null);
  assert.equal(markName("el:data-term-who=me"), "data-term-who");
});
t("animation options get icons", () => {
  assert.equal(clipIcon("Idle"), "🧍");
  assert.equal(clipIcon("crab_hurt"), "💢");
  assert.equal(clipIcon("Death_2"), "💀");
  assert.equal(clipIcon("zzz"), "");
  assert.equal(clipIcon(undefined), "");
});
t("the removed hints and presses are gone", () => {
  const swap = src("src/features/agents/RoundSwap.tsx"), mgr = src("src/features/agents/AgentsManager.tsx"), rail = src("src/features/rounds/RateRail.tsx");
  assert.ok(!/KEYS_HINT/.test(swap) && !/KEYS_HINT/.test(rail), "Rate keys hint");
  /* The strip's Tweak key came back on 17 Dec (7330bd86) and rateplus.mjs looks for it: one key, and it opens and shuts the line. */
  assert.equal(swap.match(/data-swap-tweak=/g)?.length, 1, "Swap tweak");
  assert.match(swap, /<button type="button" data-swap-tweak="" aria-expanded=\{tweaking\}[^>]*?onClick=\{\(\) => setTweaking\(!tweaking\)\}/, "Swap tweak");
  assert.ok(!/data-manager-slides-back=/.test(mgr), "Manager slides back");
  assert.ok(!/<SwapButton /.test(mgr) && !/> One at a time</.test(swap), "One at a time");
  assert.ok(!/Not sent yet/.test(src("src/features/verdict/SendRound.tsx")), "Not sent yet");
});
console.log(`${ok} passed`);

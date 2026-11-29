// 🎯 PANELPICKS: J's seven picks are the defaults, a look kept from before a pick gives way to it once, and the
// open question (with the option on screen) rides along with what J types. Run: node tests/panelpicks.mjs (no server).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const store = new Map();
globalThis.window = globalThis;
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };

const { pickedOnce, PICKED } = await import("../src/features/agents/picks.ts");
const { questionContext } = await import("../src/features/agents/shownOption.ts");

// 1. The pick wins once, then J's own switching is kept.
assert.equal(pickedOnce("console-look"), true, "first read after the pick takes the pick");
assert.equal(pickedOnce("console-look"), false, "after that, what J switches to is kept");
assert.deepEqual({ ...PICKED }, { "chattext-tell": "sides", "console-look": "ruby", "infoline-model-3": "q2", "queuebars-1": "ring", "qcards-1": "tabs", "livework-1": "ghost" });

// 2. The defaults in the code are J's picks, and every reader gives way once.
assert.match(src("src/features/agents/panel/textPrefs.ts"), /tell: "sides" \}/);
assert.match(src("src/features/console/store.ts"), /look: "ruby", boxes/);
assert.match(src("src/features/agents/panel/InfoLine.tsx"), /: "q2"; \} catch \{ return "q2"; \}/);
assert.match(src("src/features/agents/coordpanel/cycler/qcards.ts"), /LAYOUT_PICK: Layout = "tabs"/);
assert.match(src("src/features/queuebar/look.ts"), /LOOK_PICK: Look = "ring"/);
for (const [p, id] of [["src/features/console/store.ts", "console-look"], ["src/features/agents/panel/textPrefs.ts", "chattext-tell"], ["src/features/agents/panel/InfoLine.tsx", "infoline-model-3"], ["src/features/agents/coordpanel/cycler/QuestionCards.tsx", "qcards-1"], ["src/features/queuebar/look.ts", "queuebars-1"], ["src/features/agents/livework/LiveSwitch.tsx", "livework-1"]])
  assert.ok(src(p).includes(`pickedOnce("${id}")`), `${p} gives way to the ${id} pick`);

// 3. Ghost outline is built and switchable.
const lw = src("src/features/agents/livework/LiveWork.tsx");
assert.ok(lw.includes("data-livework-ghost") && lw.includes("dashed"), "ghost outline drawn");
assert.ok(src("src/features/agents/livework/LiveSwitch.tsx").includes("data-livework-look"), "a key swaps ghost and card");

// 4. Typed prompts and Tweak carry the question and the option on screen.
const about = { id: "queuebars-1", title: "Queue bars" };
assert.equal(questionContext(about, null), 'about "Queue bars" (queuebars-1)');
assert.equal(questionContext(about, { id: "queuebars-1", key: "a", label: "A · Rings" }), 'about "Queue bars" (queuebars-1), looking at A (A · Rings)');
assert.equal(questionContext(about, { id: "other", key: "b", label: "x" }), 'about "Queue bars" (queuebars-1)', "another question's option stays out");
const mv = src("src/features/agents/panel/MessageVoid.tsx");
assert.ok(mv.includes("questionContext(toChat.about") && mv.includes("data-void-attached"), "chat line sends the context and shows the chip");
assert.ok(src("src/features/agents/AgentsManager.tsx").includes("sh && sh.id === d.id ?"), "C-Panel Tweak carries the option");
assert.ok(src("src/features/agents/RoundSwap.tsx").includes("setShownOption("), "swap view reports the option on screen");

console.log("panelpicks: ok");

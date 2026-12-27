// Covers: src/features/agents/coordpanel/swarmStackModel.ts, src/features/agents/coordpanel/senderName.ts, src/features/agents/coordpanel/CoordGroupChat.tsx, src/features/agents/coordpanel/QuestionInChat.tsx
// node --import ./tests/lib/ts-resolve.mjs tests/osw5-chat-land.mjs
// A question in the chat is big enough to read. A private screen shows no chat's title on the live cards, and switching it moves no card to another group.
// Made-up data; no server, no browser, nothing of J's is read.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import "./lib/ts-resolve.mjs";
const SITE = new URL("../site.config.ts", import.meta.url).href;
registerHooks({ resolve: (spec, ctx, next) => next(spec === "@site" ? SITE : /^next\/[\w-]+$/.test(spec) ? spec + ".js" : spec, ctx),
  load: (url, ctx, next) => (/\.css$|\/version\/updates\.ts$/.test(url) ? { format: "module", source: "export default {}; export const UPDATES = 0;", shortCircuit: true } : next(url, ctx)) });

const src = "../src/features/agents/coordpanel/";
const stack = await import(src + "swarmStackModel.ts");
const names = await import(src + "senderName.ts");
let passed = 0;
const ok = (name, f) => { try { f(); passed++; console.log("  ok  " + name); } catch (e) { console.log(" FAIL " + name); throw e; } };

const at = (min) => new Date(Date.UTC(2026, 11, 26, 9, min)).toISOString();
const UUID = "local_3145e5c5-7976-4ad6-a7b1-8f40161efc38";
/* Every title has "Zebra" in it, so one search finds any that gets out. */
const profiles = [
  { id: "local_boss", name: "Zebra plan for the house", desktopTitle: "Zebra plan for the house", model: "Opus 5.6" },
  { id: "antigravity-neon-2", name: "⚡ Neon Zebra", desktopTitle: "⚡ Neon Zebra", code: "NZ", model: "Gemini 4 Neon" },
  { id: "antigravity-neon-3", name: "⚡ Neon Torch (C130) Zebra", desktopTitle: "⚡ Neon Torch (C130) Zebra", model: "Gemini 4 Neon" },
];
const chats = [
  { id: "coded", code: "PANEL", desktopTitle: "Zebra panel work", model: "Opus 5.6" },
  { id: UUID, desktopTitle: "Zebra with no code", model: "Fable 5.2" },
  { id: "mine", code: "My words", namedAt: at(0), desktopTitle: "Zebra renamed", model: "Opus 5.6" },
];
const chatOf = names.chatFinder(chats);
const pane = (id, min, x = {}) => ({ id, lastSeen: at(min), state: "work", ...x });
const boss = { coordinator: "Zebra plan for the house", runBy: "local_boss" };
const panes = [
  pane("coded", 1, { code: "PANEL", name: "Zebra panel work", desktopTitle: "Zebra panel work", model: "Opus 5.6", ...boss }),
  pane(UUID, 2, { name: "Zebra with no code", desktopTitle: "Zebra with no code", model: "Fable 5.2", ...boss }),
  pane("mine", 50, { code: "My words", name: "My words", model: "Opus 5.6", coordinator: "⚡ Neon Zebra", runBy: "antigravity-neon-2", status: "Checking" }),
  /* Found only through usage: its code is its id, and nobody is known to run it. */
  pane("codex:3145e5c5-7976-4ad6-a7b1-8f40161efc38", 90, { code: "codex:3145e5c5-7976-4ad6-a7b1-8f40161efc38", name: "Zebra from usage", desktopTitle: "Zebra from usage", model: "GPT-6.3 Astra" }),
  pane("wave", 91, { code: "PAINT", name: "Zebra SWARM_ZEBRA", desktopTitle: "Zebra SWARM_ZEBRA", model: "Opus 5.6", ...boss }),
  pane("torch", 92, { code: "LAMP", name: "Zebra lamp Wave 3", desktopTitle: "Zebra lamp Wave 3", model: "Opus 5.6", coordinator: "⚡ Neon Torch (C130) Zebra", runBy: "antigravity-neon-3" }),
];
const messages = [
  { id: "m1", at: at(3), fromId: "local_boss", text: "All checks pass" },
  { id: "m2", at: at(4), fromId: "opus", text: "Panel is in", task: "PANEL", title: "Zebra panel work", model: "Opus 5.6" },
  { id: "m3", at: at(51), fromId: "antigravity-neon-2", text: "Looks good" },
  { id: "m4", at: at(52), fromId: "local_boss", text: "Thanks", replyTo: "m3" },
];
const lanes = stack.laneLeads([{ id: "local_boss", desktopTitle: "Zebra plan for the house", chats: [{ id: "coded", code: "PANEL" }] }]);
const look = (priv) => ({ chatOf, priv, lanes });
const groups = (priv) => stack.groupStacksByCoordinator(stack.buildUnifiedStacks(messages, panes, profiles, messages, look(priv)), profiles);
const stacksOf = (g) => [...g.active, ...g.completed, ...g.loose];
const itemsOf = (gs) => new Map(gs.flatMap((g) => g.rollup.items.map((i) => [i.id, i])));
/** Every word a card, a stack or a group can show or say on hover; ids and keys are not shown. */
const wordsOf = (gs) => gs.flatMap((g) => [g.label, g.rollup.title, g.rollup.coordinator, g.completedRollup?.title,
  ...stacksOf(g).flatMap((s) => [s.title, s.coordinator, s.headline.speaker, s.headline.summary]),
  ...[...stacksOf(g), g.rollup].flatMap((s) => s.items).flatMap((i) => [i.speaker, i.title, i.summary, i.rawText, i.coordinator, i.stackLabel, i.profileName, i.lead?.name, i.reportMeta])]).filter(Boolean);
const shape = (gs) => gs.map((g) => [g.key, ...["active", "completed", "loose"].map((k) => g[k].map((s) => [s.id, s.kind, s.items.map((i) => i.id)]))]);

ok("private off: every card goes by its desktop title", () => {
  const all = itemsOf(groups(false));
  assert.equal(all.get("pane:coded").speaker, "Zebra panel work");
  assert.equal(all.get("pane:" + UUID).title, "Zebra with no code");
  assert.equal(all.get("pane:coded").coordinator, "Zebra plan for the house");
  assert.ok(groups(false).some((g) => g.label === "Zebra plan for the house"));
});
ok("private on: code word, else model, for the chat and its coordinator", () => {
  const all = itemsOf(groups(true)), says = (id) => { const i = all.get("pane:" + id); return [i.speaker, i.title, i.coordinator]; };
  assert.deepEqual(says("coded"), ["PANEL", "PANEL", "Opus"]);
  assert.deepEqual(says(UUID), ["Fable", "Fable", "Opus"], "a title and no code: its model, never its id");
  assert.deepEqual(says("mine"), ["My words", "My words", "NZ"], "a name J typed stays, and a coordinator with a code goes by it");
  assert.deepEqual(says("codex:3145e5c5-7976-4ad6-a7b1-8f40161efc38").slice(0, 2), ["Astra", "Astra"], "found only through usage");
});
ok("private on: no title is left in any card, stack, group or summary", () => {
  assert.deepEqual(wordsOf(groups(true)).filter((w) => /zebra/i.test(w)), []);
  assert.ok(wordsOf(groups(false)).some((w) => /zebra/i.test(w)), "the check does find one when it is there");
  assert.equal(itemsOf(groups(true)).get("pane:" + UUID).summary, "Fable", "nothing else to say: the summary is not the title");
});
ok("switching private mode moves nothing: same groups, same stacks, same order, same totals", () => {
  assert.deepEqual(shape(groups(true)), shape(groups(false)));
  assert.deepEqual(groups(true).map((g) => [g.rollup.tokens, g.rollup.counts]), groups(false).map((g) => [g.rollup.tokens, g.rollup.counts]));
  assert.ok(groups(true).some((g) => g.key === "C130" && stacksOf(g).some((s) => s.title === "Wave 3")), "a wave keeps its number");
});
ok("the choice itself: typed name, code word, model; a raw id is no code word", () => {
  assert.equal(names.privateName({ id: "x", code: "PANEL", model: "Opus 5.6" }), "PANEL");
  assert.equal(names.privateName({ id: UUID, code: UUID, model: "Opus 5.6" }), "Opus");
  assert.equal(names.privateName({ id: "mine", model: "Opus 5.6" }, chats[2]), "My words");
  assert.equal(names.privateName({ id: "nobody" }), "Agent");
});
const { CompactQuestion } = await import(src + "QuestionInChat.tsx");
ok("the question is 15 px, whole, and its choices stay in the card under it", () => {
  const title = "Which of these would you rather have on the front page when it opens? ".repeat(6).trim();
  const html = renderToStaticMarkup(createElement(CompactQuestion, { title, badge: "Opus", onOpen() {} }, createElement("button", { "data-letter": "a" }, "A")));
  const head = html.slice(html.indexOf("data-chat-question-title"));
  assert.ok(Number(/font-size:(\d+)px/.exec(head)[1]) >= 15);
  assert.ok(head.includes(`>${title}</span>`), "every word is there");
  assert.match(head, /<span style="[^"]*overflow:visible;-webkit-line-clamp:none;overflow-wrap:anywhere"/, "no two-line cut");
  assert.match(html, /flex flex-wrap items-center gap-1 text-plain/, "in a narrow panel the question goes under who asks");
  assert.match(head, /<div class="flex flex-wrap [^"]*">\s*<button data-letter="a"/, "the choices wrap in a row of their own");
});
console.log(`PASS ${passed} checks: private cards, same groups, a question to read`);

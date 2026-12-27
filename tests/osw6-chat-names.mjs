// Covers: src/features/agents/coordpanel/senderName.ts, src/features/agents/coordpanel/QuestionInChat.tsx, src/features/agents/coordpanel/CoordGroupChat.tsx, src/features/agents/cpages/Conversation.tsx, src/features/agents/rounds/clipIcon.ts, src/features/soundear/earRules.ts, src/features/agents/coordpanel/UnifiedGroupDeck.tsx
// node --import ./tests/lib/ts-resolve.mjs tests/osw6-chat-names.mjs
// A question says who asks by the chat's desktop title, and on a private screen by its code or model, in both chats. The message box names the chat it goes to. No icon this PC cannot draw.
// Made-up data; no server, no browser, nothing of J's is read.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import "./lib/ts-resolve.mjs";
const SITE = new URL("../site.config.ts", import.meta.url).href;
registerHooks({ resolve: (spec, ctx, next) => next(spec === "@site" ? SITE : /^next\/[\w-]+$/.test(spec) ? spec + ".js" : spec, ctx),
  load: (url, ctx, next) => (/\.css$|\/version\/updates\.ts$/.test(url) ? { format: "module", source: "export default {}; export const UPDATES = 0;", shortCircuit: true } : next(url, ctx)) });

const agents = "../src/features/agents/";
const names = await import(agents + "coordpanel/senderName.ts");
const { AnswerBar, QuestionInChat } = await import(agents + "coordpanel/QuestionInChat.tsx");
const { GroupQuestions } = await import(agents + "cpages/Conversation.tsx");
const { useLive, usePrivate } = await import(agents + "feed.ts");
let passed = 0;
const ok = (name, f) => { try { f(); passed++; console.log("  ok  " + name); } catch (e) { console.log(" FAIL " + name); throw e; } };

const UUID = "local_3145e5c5-7976-4ad6-a7b1-8f40161efc38";
/* Every title has "Zebra" in it, so one search finds any that gets out. */
const chat = (id, x) => ({ id, name: x.desktopTitle, lane: id, state: "work", history: [], messages: [], emoji: "", code: "", ...x });
const coded = chat("coded", { code: "PANEL", desktopTitle: "Zebra panel work", emoji: "🏷️", model: "Opus 5.6" });
const bare = chat(UUID, { desktopTitle: "Zebra with no code", model: "Fable 5.2" });
const mine = chat("mine", { code: "My words", namedAt: "2026-12-26T09:00:00Z", desktopTitle: "Zebra renamed", model: "Opus 5.6" });
const question = (id, who, c) => ({ kind: "question", id, title: "Which door?", who, ...(c ? { chat: c } : {}),
  d: { id, question: "Which door?", about: who, asked: "2026-12-26T09:00:00Z", answer: "", multi: false, options: [{ key: "a", label: "Left" }, { key: "b", label: "Right" }] } });
const round = (id, who, c) => ({ kind: "round", id, title: "Door round", who, ...(c ? { chat: c } : {}),
  r: { id, title: "Door round", lane: who, at: "2026-12-26T09:00:00Z", chosen: "", sets: [], options: [{ key: "a", label: "Left", picture: "a.png" }] } });

/* [what, slide, its name while private] */
const CASES = [
  ["a desktop title with a code", question("q1", "Zebra panel work", coded), "PANEL"],
  ["a title with no code: its model", question("q2", "Zebra with no code", bare), "Fable"],
  ["a name J typed", question("q3", "Zebra renamed", mine), "My words"],
  ["no chat, a title that names a model", question("q4", "Opus Zebra fix"), "Opus"],
  ["no chat, a title that names nothing", question("q5", "Zebra stripes"), "Agent"],
  ["no chat, a code", question("q6", "HEARTH"), "HEARTH"],
  ["no chat, a title with a code in it", question("q7", "⚡ Neon Zebra (C130)"), "C130"],
  ["no chat, a raw id", question("q8", UUID), "Agent"],
  ["a picture round", round("r1", "Zebra panel work", coded), "PANEL"],
  ["a picture round with no chat", round("r2", "Zebra stripes"), "Agent"],
];
/* The server's first state is what a render here reads. */
const setPrivate = (on) => { usePrivate.getInitialState().on = on; };
const text = (html) => html.replace(/<[^>]*>/g, " ");
const card = (s) => renderToStaticMarkup(createElement(QuestionInChat, { slides: [s], openAt: 0, tone: "red", onShow() {}, onChoose: async () => "", onTweak() {}, onDone() {}, onFill() {} }));
const bar = (s, priv) => renderToStaticMarkup(createElement(AnswerBar, { box: { text: "a", on: { s, fill: { id: s.id, key: "a", text: "a" } }, reply: null, aside: [] }, onUnfill() {}, priv }));

ok("the asker's name: exactly as before when open, code or model or J's own name when private", () => {
  for (const [what, s, name] of CASES) {
    assert.equal(names.askerName(s, false), s.who, what);
    assert.equal(names.askerName(s, true), name, what);
    assert.equal(names.askerLabel(s, false, "as before"), "as before", what);
    assert.ok(names.askerLabel(s, true, "Zebra").endsWith(name), what);
  }
  assert.equal(names.askerLabel(CASES[0][1], true, ""), "🏷️ PANEL", "with its own icon");
});
ok("the group chat's card, its hover words and its Tweak hint", () => {
  for (const [what, s, name] of CASES) {
    setPrivate(true);
    const shut = card(s);
    assert.doesNotMatch(shut, /zebra/i, what);
    assert.ok(text(shut).includes(name), what);
    setPrivate(false);
    if (/^Zebra/.test(s.who)) assert.ok(card(s).includes(s.chat?.namedAt ? "My words" : s.who), what);
  }
});
ok("'Answering …' over the message box", () => {
  for (const [what, s, name] of CASES) {
    assert.ok(text(bar(s, true)).includes(`Answering ${name}: ${s.title}`), what);
    assert.ok(text(bar(s, false)).includes(`Answering ${s.who}: ${s.title}`), what);
  }
});
ok("the main chat's question cards", () => {
  const ds = CASES.filter(([, s]) => s.kind === "question").map(([, s]) => s.d);
  const live = useLive.getInitialState(), was = live.lanes;
  live.lanes = { ...was, base: "", feed: { coordinators: [{ id: "boss", name: "Boss", chats: [coded, bare, mine] }], questions: ds, rounds: [], checks: [] } };
  try {
    for (const d of ds) {
      live.lanes.feed.questions = [d];
      setPrivate(true);
      const shut = renderToStaticMarkup(createElement(GroupQuestions, {}));
      assert.ok(shut.includes("Which door?"), "the card is drawn");
      assert.doesNotMatch(shut, /zebra/i, d.about);
      setPrivate(false);
      if (/^Zebra (panel|with)/.test(d.about)) assert.match(renderToStaticMarkup(createElement(GroupQuestions, {})), /zebra/i, d.about);
    }
  } finally { live.lanes = was; }
});
/* 2 */
ok("the message box names the chat it goes to, never its id", () => {
  const profiles = [
    { id: UUID, name: "Zebra with no code", desktopTitle: "Zebra with no code", model: "Fable 5.2" },
    { id: "coded", name: "Zebra panel work", desktopTitle: "Zebra panel work", code: "PANEL", model: "Opus 5.6" },
    { id: "mine", name: "Zebra renamed", desktopTitle: "Zebra renamed" },
    { id: "antigravity-neon-2", name: "antigravity-neon-2" },
  ];
  const find = names.chatFinder([coded, bare, mine]);
  const says = (id, priv) => names.recipientName(names.shownProfiles(profiles, find, priv), id);
  assert.deepEqual(["all", UUID, "coded", "mine"].map((id) => says(id, false)), ["all coordinators", "Zebra with no code", "Zebra panel work", "My words"]);
  assert.deepEqual([UUID, "coded", "mine"].map((id) => says(id, true)), ["Fable", "PANEL", "My words"], "private");
  for (const priv of [false, true]) assert.equal(says("local_gone", priv), "this chat", "not in the list");
  assert.equal(says("antigravity-neon-2", false), "this chat", "a profile named by its own id");
  assert.equal(names.recipientName([{ id: UUID, name: UUID }], UUID), "this chat");
});

/* 3 */
const { shown, tooNew } = await import("../src/core/lib/oldEmoji.ts");
const { clipIcon } = await import(agents + "rounds/clipIcon.ts");
const { THINGS } = await import("../src/features/soundear/earRules.ts");
const { TokenCostStrip } = await import(agents + "coordpanel/UnifiedGroupDeck.tsx");
ok("no icon that Windows 10 draws as an empty box", () => {
  for (const clip of ["fly", "flap", "glide", "hover", "idle", "attack", "reload"]) assert.deepEqual(tooNew(clipIcon(clip)), [], clip);
  assert.equal(clipIcon("fly"), shown("🪽"));
  assert.deepEqual(THINGS.flatMap((t) => tooNew(t.emoji)), []);
  assert.equal(THINGS.find((t) => t.id === "mammoth").emoji, shown("🦣"));
  const cost = text(renderToStaticMarkup(createElement(TokenCostStrip, { sessions: [{ id: "s", model: "Opus 5.6", effort: "low", tokens: 1200000 }], colors: {}, selectedModel: "all", onSelectModel() {} })));
  assert.match(cost, /💰 Tokens/);
  assert.deepEqual(tooNew(cost), []);
});
console.log(`PASS ${passed} checks: who asks, who it goes to, icons this PC draws`);

import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import ts from "typescript";
import React, { act } from "react";

const require = createRequire(import.meta.url);
const { JSDOM } = require(require.resolve("jsdom", { paths: [process.cwd(), join(homedir(), "PolioHelper/polio")] }));
const dom = new JSDOM('<main></main><input><textarea></textarea><div contenteditable="true"><span></span></div>', { url: "http://localhost" });
const { window } = dom;
const { document, HTMLElement } = window;
Object.assign(globalThis, { window, document, HTMLElement, IS_REACT_ACT_ENVIRONMENT: true });
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: window.localStorage });
HTMLElement.prototype.getClientRects = () => [{}]; // jsdom has no layout
const { createRoot } = require("react-dom/client");

// Run the real component and draft store without the app shell or persistent storage.
function load(name, imports = {}) {
  const source = readFileSync(new URL("../src/features/verdict/" + name, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { fileName: name, compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } });
  const exports = {};
  new Function("require", "exports", outputText)(id => imports[id] ?? require(id), exports);
  return exports;
}
const drafts = load("drafts.ts", { "./draftRules": load("draftRules.ts"), "@/core/keepSmall": {
  saveSmall(key, value) { window.localStorage.setItem(key, value); }, restoreSmall() {},
} });
const useSentRounds = require("zustand").create(() => ({ list: [] }));
const { RateTen } = load("RateTen.tsx", {
  "./roundSend": { useSentRounds },
  "./drafts": drafts, "./verdictRules": load("verdictRules.ts"), "@/core/ui/button": { Button: "button" },
});
const h = React.createElement;
const root = createRoot(document.querySelector("main"));
const find = selector => document.querySelector(selector);
const render = child => act(() => { root.render(child); });
const key = (key, options = {}, target = document.activeElement) => {
  const event = new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...options });
  act(() => { target.dispatchEvent(event); });
  return event.defaultPrevented;
};
const ctrl = { ctrlKey: true };
function Card({ question, option }) {
  const score = drafts.useDrafts(s => s.all[question]?.[option]?.score);
  return h("div", { "data-verdict-for": question, "data-verdict": option },
    h(RateTen, { label: option, score, onRate: n => drafts.setDraft(question, option, { score: n }) }));
}
const card = (question, option = "A") => h(Card, { question, option });
const score = () => find("[data-rate10]").dataset.rateScore;
render(card("one"));
assert.equal(find("[data-rate-hint]").textContent, "Keys 1–9, 0=10 · Ctrl+Z undo");
for (const digit of "1234567890") {
  assert.ok(key(digit));
  assert.equal(score(), digit === "0" ? "10" : digit);
}
assert.equal(find("[data-rate-hint]"), null);
for (const node of document.querySelectorAll("input,textarea,[contenteditable] span")) {
  assert.equal(key("4", {}, node), false);
  assert.equal(key("z", ctrl, node), false);
}
assert.equal(key("z", { ...ctrl, shiftKey: true }), false);
assert.equal(key("1", ctrl), false);
assert.ok(key("z", ctrl));
assert.equal(score(), "9");
assert.ok(key("z", { metaKey: true }));
assert.equal(score(), "8");
act(() => find("[data-rate-undo]").click());
assert.equal(score(), "7");
for (let i = 7; i > 0; --i) assert.ok(key("z", ctrl));
assert.equal(score(), "");
assert.equal(drafts.useDrafts.getState().all.one, undefined);
assert.equal(key("z", ctrl), false);
assert.equal(find("[data-rate-hint]"), null);
render(h("section", null, card("two"), card("two", "B")));
assert.ok(find("[data-rate-hint]"));
const second = find('[data-verdict="B"] [data-rate-pip="2"]');
act(() => { second.focus(); second.click(); });
assert.ok(key("0"));
assert.equal(score(), "");
assert.equal(drafts.useDrafts.getState().all.two.B.score, 10);
assert.equal(find("[data-rate-hint]"), null);
act(() => drafts.setDraft("two", "B", { words: "keep this" }));
assert.ok(key("z", ctrl));
assert.ok(key("z", ctrl));
assert.equal(drafts.useDrafts.getState().all.two.B.words, "keep this");
assert.equal(drafts.useDrafts.getState().all.two.B.score, undefined);
drafts.setTookBack("again", true);
render(card("again"));
assert.ok(key("7"));
act(() => drafts.setDraft("again", "A", null));
assert.equal(score(), "7");
drafts.setTookBack("again", false);
act(() => useSentRounds.setState({ list: [{ id: "again" }] }));
assert.equal(score(), "");
assert.equal(find("[data-rate-undo]"), null);
const row = props => h(RateTen, { roundId: "three", label: "A", onRate() {}, ...props });
render(row({ rateAgain: true, score: 4 }));
act(() => find('[data-rate-pip="8"]').click());
render(row({}));
assert.equal(score(), "8");
assert.ok(key("z", ctrl));
assert.equal(score(), "4");
render(row({ submitted: true }));
assert.equal(score(), "");
assert.equal(key("2"), false);
render(row({ roundId: "four" }));
assert.ok(find("[data-rate-hint]"));
assert.equal(find("[data-rate-undo]"), null);
// Exercise the actual parent branch with a changing feed and rail.
let round = "pinned", rail = false;
const empty = selector => selector({ all: {}, lanes: {}, models: [], open: [] });
// The real save-on-its-own rules; what they would send goes nowhere.
const autoSave = load("autoSave.ts", { "./drafts": drafts, "./verdictRules": load("verdictRules.ts"),
  "./verdictStore": { sendVerdict: async () => {}, tickedOf: () => [], useTicked: { getState: () => ({ all: {} }) } } });
const { RateDrawer } = load("../models/float/RateDrawer.tsx", {
  "@/features/verdict/autoSave": autoSave, "./modelVersionNav": load("../models/float/modelVersionNav.ts"),
  "@/core/lib/atRest": load("../../core/lib/atRest.ts"),
  "@/features/verdict/drafts": drafts, "@/features/verdict/draftRules": load("draftRules.ts"),
  "@/features/verdict/roundSend": { useSentRounds },
  "@/features/verdict/verdictRules": load("verdictRules.ts"),
  "@/features/verdict/verdictStore": { useVerdicts: empty },
  "@/features/verdict/reviewOrder": { lowScore: n => n <= 3 },
  "@/features/verdict/VerdictButtons": { VerdictButtons: () => h("textarea") },
  "@/features/agents/feed": { useLive: selector => selector({ lanes: { feed: { rounds: [round] } } }) },
  "@/features/agents/context": {}, "@/features/agents/shownOption": {},
  "@/features/agents/lanes": { setOf: () => null, isMultiSet: () => false },
  "@/features/agents/panel/MessageVoid": {}, "@/features/tune/stageSettings": {},
  "@/features/play/inventory": {}, "@/features/creatures/sandbox": { useSandbox: empty },
  "@/features/models/roundmix": { roundOfTake: ([id]) => ({ round: { id }, option: { key: "A" } }) },
  "@/features/hub/pane/panels": { usePanels: empty },
  "@/features/rounds/RateScales": {}, "@/features/rounds/rateRules": { hasRates: () => false },
  "@/features/rounds/rates": { useRates: empty, ratesOf: () => ({}) },
  "./oneFocus": { useOneFocus: empty, heldInView: () => null, selection: () => ({}), targetName: n => n },
  "./store": { useFloatModels: empty }, "./consoleLook": { railRates: () => rail },
  "./drawerRules": { versionsOf: () => [], shownVersions: () => ({ shown: [] }) }, "../RoundDiffBar": {},
  "../spawn": { sameFile: (a, b) => a === b }, "../modelGrid": { an94Name: n => n },
});
const setOpen = () => assert.fail("unexpected fold");
const drawer = (open = true, key = "model") => render(h(RateDrawer, { key, name: key, open, setOpen }));
drafts.setTookBack(round, true);
drawer();
// C118 (c6cf4717): the box follows the round on screen and is never carried to another; each round's draft stays its own.
assert.equal(find("[data-one-panel-rating]").dataset.onePanelRating, "pinned");
rail = true;
round = "replacement";
drawer();
assert.equal(find("[data-one-panel-rating]"), null);
assert.ok(find("[data-rate-drawer-in-round]"));
round = "pinned";
drawer();
const cardNode = find("[data-one-panel-rating]");
assert.equal(cardNode.dataset.onePanelRating, "pinned");
drawer();
assert.equal(find("[data-one-panel-rating]"), cardNode);
act(() => find('[data-one-panel-score="2"]').click());
act(() => drafts.setDraft("pinned", "A", { words: "unfinished" }));
act(() => drafts.setDraft("pinned", "A", null));
assert.equal(cardNode.dataset.score, "2");
assert.equal(drafts.useDrafts.getState().all.pinned.A.words, "unfinished");
act(() => useSentRounds.setState({ list: [{ id: "other" }] }));
assert.equal(find("[data-one-panel-rating]"), cardNode);
drafts.setTookBack("pinned", false);
act(() => {
  useSentRounds.setState({ busy: "pinned" });
  drafts.setDraft("pinned", "A", null);
  useSentRounds.setState({ list: [{ id: "pinned" }], busy: "" });
});
assert.ok(find("[data-rate-drawer-in-round]"));
rail = false;
round = "replacement";
drawer();
act(() => find('[data-one-panel-score="8"]').click());
rail = true;
round = "next";
drawer();
assert.equal(find("[data-one-panel-rating]"), null);
assert.ok(find("[data-rate-drawer-in-round]"));
assert.equal(drafts.useDrafts.getState().all.next, undefined);
assert.equal(drafts.useDrafts.getState().all.replacement.A.score, 8);
round = "replacement";
drawer();
assert.equal(find("[data-one-panel-rating]").dataset.onePanelRating, "replacement");
drawer(true, "other focus");
assert.equal(find("[data-one-panel-rating]").dataset.onePanelRating, "replacement");
assert.equal(find("[data-one-panel-rating]").dataset.score, "8");
drawer(false, "other focus");
assert.ok(find('[data-rate-drawer="folded"]'));
act(() => root.unmount());
window.close();
console.log("ok  rate-undo-keys");
process.exit(0); // the last draft's save timer would fire with the window already closed

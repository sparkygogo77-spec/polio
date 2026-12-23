// Covers: src/features/agents/coordpanel/groupChatModel.ts, src/features/agents/cpages/modelUsage.ts, src/features/agents/cpages/PanelGuard.tsx, src/features/agents/cpages/store.ts, src/features/agents/taskline/TaskLine.tsx, src/features/hub/floor/contextCare.ts, src/features/fplab/labRules.ts, src/features/fplab/FpLab.tsx, src/features/models/float/panelWheel.ts
// 🧯 C117 wave 1A: the three crashes and two P1s of handovers/open/LIVE-FULL-NAV-AUDIT-C117.md. `node tests/c117-builder-p0-fixes.mjs`
// needs no server. `BASE=http://localhost:3417 node tests/c117-builder-p0-fixes.mjs` also walks the pages in a real browser.
import "./lib/ts-resolve.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const require = createRequire(import.meta.url);
const src = (p) => readFileSync(new URL("../src/features/" + p, import.meta.url), "utf8").replaceAll("\r\n", "\n");
let n = 0;
const ok = async (name, f) => { try { await f(); n++; console.log("  ok  " + name); } catch (e) { console.log(" FAIL " + name); throw e; } };
function compile(code, imports) {
  const { outputText } = ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } });
  const exports = {};
  new Function("exports", "require", outputText)(exports, (name) => imports[name] ?? require(name));
  return exports;
}

/* ---------------------------------------------------------------- 1. C-Panel Start */
const chat = await import("../src/features/agents/coordpanel/groupChatModel.ts");
const usage = await import("../src/features/agents/cpages/modelUsage.ts");
await ok("1a. a message whose code is a wave's name does not throw, and the name becomes its task", () => {
  /* The shape 118 of the live feed's 250 messages had on 22 Dec. */
  const bad = { id: "m1", at: "2026-12-22T00:00:00Z", from: "astra", text: "[Return] done", code: "WAVE21_GUNS_RAYGUN_ADS" };
  assert.equal(chat.promptDetail(bad).files, 0);
  assert.deepEqual(chat.codeEntriesOf(bad), []);
  const [m] = chat.normalizeMessages([bad]);
  assert.equal(m.code, undefined);
  assert.equal(m.task, "WAVE21_GUNS_RAYGUN_ADS");
  assert.equal(m.fromId, "astra");
  assert.equal(m.to, "all");
  assert.deepEqual([m.refs, m.reactions], [[], []]);
});
await ok("1b. every reader of a message stands on any shape, and a right one is kept whole", () => {
  const junk = [null, 7, "x", {}, { id: 3 }, { id: "a", text: 5, refs: "r", reactions: {}, images: "i", stats: "s", doc: "docs/A.md", code: { file: "x" } }, { id: "b", code: [null, { file: "src/a.ts", added: 2 }, { nope: 1 }] }];
  const got = chat.normalizeMessages(junk);
  assert.deepEqual(got.map((m) => m.id), ["3", "a", "b"]);
  for (const m of got) { chat.promptDetail(m); chat.detailLine(chat.promptDetail(m)); chat.codeEntriesOf(m); chat.docEntriesOf(m); chat.previewExplain(m); chat.effortOf(m); chat.isShipped(m); }
  chat.buildThreads(got); chat.modelPills(got);
  assert.deepEqual(got[1].doc, { file: "A.md", folder: "docs" });
  assert.equal(chat.promptDetail(got[2]).added, 2);
  for (const raw of [undefined, null, "Forbidden", { ok: false }, 403]) assert.deepEqual([chat.normalizeMessages(raw), chat.normalizeProfiles(raw)], [[], []]);
});
await ok("1c. a refused or broken usage answer holds no lists, and what reads it does not throw", () => {
  for (const raw of [null, "Forbidden", [], { ok: false, error: "403" }, { providers: "none", chats: "none", astraLog: { runs: {} }, codex: { sessions: 4 } }, { astraLog: "x", codex: null }]) {
    const f = usage.usageFeedOf(raw);
    for (const list of [f.providers, f.chats, f.astraLog?.runs, f.codex?.sessions]) assert.ok(list === undefined || Array.isArray(list));
    const kept = usage.recentUsage({}, f, new Map(), 1);
    assert.ok(Array.isArray(kept.chats));
    usage.aggregateUsage([...usage.usageIndex(f).values()], 1, f.providers);
    chat.withPinnedProviders(f.providers ?? []);
  }
  const good = { providers: [{ id: "opus", weeklyPct: 4 }], chats: { a: { model: "opus", tokens: 5 } }, astraLog: { runs: [{ id: "r", tokens: 3 }] } };
  assert.equal(usage.usageFeedOf(good).providers.length, 1);
  assert.equal(usage.usageIndex(usage.usageFeedOf(good)).get("a").tokens, 5, "chats as a map by id still read");
});
await ok("1d. GET /limits/usage answering 403 reads as no sizes", async () => {
  const { readSizes } = await import("../src/features/agents/limits/size.ts");
  for (const raw of [null, undefined, "Forbidden", { ok: false }, { ok: false, error: "blocked" }]) assert.doesNotThrow(() => readSizes(raw));
  const { readSince } = await import("../src/features/agents/since.ts");
  const was = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response("{\"ok\":false}", { status: 403 });
    assert.equal(await readSince("http://x/", { tag: "" }), null);
    globalThis.fetch = async () => new Response("[1]", { status: 200 });
    assert.equal(await readSince("http://x/", { tag: "" }), null);
  } finally { globalThis.fetch = was; }
});
const kept = new Map();
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
const store = await import("../src/features/agents/cpages/store.ts");
const { SWAP_KEY } = await import("../src/features/agents/queue/start/swap.ts");
await ok("1e. a page that threw is forgotten: the next open is Chats, J's hidden keys and look stay", () => {
  kept.set(store.PAGES_KEY, JSON.stringify({ open: "start", hidden: ["notes"], look: "line", picked: true })); kept.set(SWAP_KEY, "1");
  store.forgetPage();
  const now = JSON.parse(kept.get(store.PAGES_KEY));
  assert.deepEqual([now.open, now.hidden, now.look, now.picked, kept.get(SWAP_KEY)], ["chats", ["notes"], "line", true, "0"]);
  kept.set(store.PAGES_KEY, "{not json"); assert.doesNotThrow(() => store.forgetPage());
});
await ok("1f. the guard: a page shows its card, the whole panel draws again once and then stops", () => {
  let forgot = 0, reset = 0;
  const { PanelGuard } = compile(src("agents/cpages/PanelGuard.tsx"), { "@/core/shell/crashLog": { keepCrash() {} }, "./store": { forgetPage: () => forgot++, resetCPages: () => reset++ } });
  const make = (whole) => { const g = new PanelGuard({ id: "t", whole, children: "CHILD" }); g.setState = (p) => { g.state = { ...g.state, ...(typeof p === "function" ? p(g.state) : p) }; }; return g; };
  const boom = (g) => { g.state = { ...g.state, ...PanelGuard.getDerivedStateFromError(new Error("i.reduce is not a function")) }; g.componentDidCatch(g.state.failed, {}); return renderToStaticMarkup(g.render()); };
  const was = console.error; console.error = () => {};
  try {
    const page = make(false), card = boom(page);
    assert.match(card, /data-panel-guard-chats/); assert.match(card, /data-panel-guard-again/); assert.equal(forgot, 1);
    const panel = make(true);
    assert.match(boom(panel), /CHILD/); assert.equal(reset, 1);
    assert.match(boom(panel), /data-panel-guard="t"/); assert.equal(reset, 1, "it does not loop");
  } finally { console.error = was; }
  assert.match(src("agents/AgentsManager.tsx"), /<PanelGuard id="start"><StartPage/);
  assert.match(src("agents/AgentsManagerLazy.tsx"), /<PanelGuard id="panel" whole>/);
});

/* ---------------------------------------------------------------- 2. Models → Cards */
await ok("2a. a stage's 3D picture goes back once its canvas has left, never while it is on the page", async () => {
  const { letGo, watchContext } = await import("../src/features/hub/floor/contextCare.ts");
  const said = [], r = (isConnected) => ({ domElement: { isConnected }, dispose: () => said.push("dispose"), forceContextLoss: () => said.push("lose") });
  let later; const wait = (f) => { later = f; };
  letGo(r(false), wait); assert.deepEqual(said, ["dispose"]); later(); assert.deepEqual(said, ["dispose", "lose"]);
  said.length = 0; letGo(r(true), wait); later(); assert.deepEqual(said, ["dispose"], "React's second mount draws on the same canvas");
  const c = new EventTarget(), log = [], care = watchContext(c, { onLost: () => log.push("lost"), onRestored: () => log.push("back") });
  const lost = new Event("webglcontextlost", { cancelable: true });
  c.dispatchEvent(lost); assert.ok(lost.defaultPrevented, "or it never comes back"); assert.ok(care.lost());
  c.dispatchEvent(new Event("webglcontextrestored")); assert.ok(!care.lost()); assert.deepEqual(log, ["lost", "back"]);
  care.stop(); c.dispatchEvent(new Event("webglcontextlost", { cancelable: true })); assert.equal(log.length, 2);
});
await ok("2b. every small stage of the hub uses both, and the cards share one renderer", () => {
  for (const f of ["hub/floor/FloorStage.ts", "animmap/course/CourseStage.ts", "hub/LanternFace.tsx", "hub/rings/ProjectRings.tsx"]) { const s = src(f); assert.match(s, /letGo\(/, f); assert.match(s, /watchContext\(/, f); assert.match(s, /care\.stop\(\)/, f); }
  const card = src("hub/CardPlayer.tsx");
  assert.equal(card.match(/new THREE\.WebGLRenderer/g).length, 1);
  assert.match(card, /renderer = takeShared\(\)/); assert.match(card, /giveShared\(renderer\)/); assert.match(card, /watchContext\(/);
});

/* ---------------------------------------------------------------- 3. /fplab */
await ok("3. /fplab opens the clip it is asked for, never nothing, with a way out while it loads too", async () => {
  const { labFrom, backHome } = await import("../src/features/fplab/labRules.ts");
  const clips = ["lantern-charge", "ring-construct"].map((f) => JSON.parse(src(`fplab/clips/${f}.json`)));
  assert.deepEqual(labFrom("?clip=ring-construct", clips), { clip: "ring-construct", take: "game-wall" });
  const t = clips[1].takes[1].id;
  assert.deepEqual(labFrom(`?clip=ring-construct&take=${t}`, clips), { clip: "ring-construct", take: t });
  for (const q of ["", "?clip=nope&take=nope", "?animq=1"]) assert.equal(labFrom(q, clips).clip, "lantern-charge");
  assert.ok(backHome(1) && !backHome(2));
  assert.doesNotMatch(src("fplab/FpLab.tsx"), /location\.replace/);
  assert.match(src("fplab/index.ts"), /loading: LabComing/);
  for (const k of ["data-fplab-back", "data-fplab-home", "data-fplab-builder"]) assert.ok(src("fplab/LabNav.tsx").includes(k));
});

/* ---------------------------------------------------------------- 4. One rolling line */
await ok("4. the rolling line is one line however much there is to say, and folded it is gone", async () => {
  const rules = await import("../src/features/agents/taskline/lineRules.ts"), live = await import("../src/features/agents/replies/coordLive.ts");
  const long = "Rebuilding the whole gun rack with every attachment ".repeat(8).trim();
  let work = {};
  const { TaskLine, ROLL_H, DOTS_H } = compile(src("agents/taskline/TaskLine.tsx"), {
    "./lineRules": rules, "../replies/coordLive": live, "../lanes": {}, "../manager": {}, "@/features/usage/UsageStrip": {},
    "../coordpanel/peek/store": { loadOpen() {}, usePeekOpen: (f) => f({ work }) },
    "../feed": { useLive: (f) => f({ lanes: {} }) }, "../graph/useTokens": { useTokensLive() {}, useTokenStore: (f) => f({ byId: {} }) },
  });
  const coord = { id: "neon", name: "Neon", code: "C99", history: [], status: long, tasks: [{ title: "Verify seat", done: true }, { title: "Launch lanes" }] };
  const draw = () => renderToStaticMarkup(React.createElement(TaskLine, { coord, chats: [], tones: new Map(), coordTone: "blue", scrub: (x) => x }));
  const html = draw();
  assert.match(html, /data-one-line="" title="[^"]+" style="[^"]*white-space:nowrap;overflow:hidden;text-overflow:ellipsis/);
  assert.doesNotMatch(html, /<ul/, "the task list waits in the opened row"); assert.match(html, />✓ 1\/2</);
  assert.ok(ROLL_H + DOTS_H <= 56); assert.match(html, new RegExp(`data-task-line-roll\\] \\{[^}]*height:${ROLL_H}px`));
  work = { coordinator: false }; assert.equal(draw(), "");
  work = { coordinator: true }; assert.notEqual(draw(), "");
});

/* ---------------------------------------------------------------- 5. The wheel */
await ok("5. the wheel over a panel or a list scrolls it; over the model it still zooms", async () => {
  const { wheelIsPanels } = await import("../src/features/models/float/panelWheel.ts");
  const el = (parentElement, p = {}) => ({ parentElement, scrollHeight: 10, clientHeight: 10, scrollWidth: 10, clientWidth: 10, y: "visible", x: "visible", is: "", matches: (s) => !!p.is && s.includes(p.is), ...p });
  const style = (e) => ({ overflowY: e.y, overflowX: e.x });
  const page = el(null, { scrollHeight: 900, y: "auto" }), root = el(page), canvas = el(root);
  assert.equal(wheelIsPanels(canvas, root, style), false, "what scrolls outside the model's box does not count");
  for (const is of ["[data-behaviour-pane]", "[data-sandbox-wide]", "[data-animmap]"]) assert.equal(wheelIsPanels(el(el(root, { is })), root, style), true, is);
  assert.equal(wheelIsPanels(el(el(root, { scrollHeight: 90, y: "auto" })), root, style), true);
  assert.equal(wheelIsPanels(el(el(root, { scrollHeight: 90, y: "hidden" })), root, style), false);
  assert.equal(wheelIsPanels(el(el(root, { y: "auto" })), root, style), false, "nothing to scroll");
  assert.match(src("models/float/FloatModels.tsx"), /wheelIsPanels\(e\.target, el\)\) return;\n\s+e\.preventDefault\(\)/);
});

if (process.env.BASE) await (await import("./lib/c117-live.mjs")).run(process.env.BASE.replace(/\/$/, ""), ok);
console.log(`PASS ${n} checks${process.env.BASE ? ", the pages walked in a browser too" : " (no browser: set BASE to walk the pages)"}`);
process.exit(0);

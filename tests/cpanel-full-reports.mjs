// Covers: helper/server/groupchat.ts, src/features/agents/coordpanel/groupChatModel.ts, src/features/agents/coordpanel/swarmStackModel.ts, src/features/agents/coordpanel/tokenCostModel.ts, src/features/agents/coordpanel/FullReportDrawer.tsx, src/features/agents/coordpanel/UnifiedGroupDeck.tsx, src/features/agents/coordpanel/CoordGroupChat.tsx, src/features/agents/cpages/Conversation.tsx, src/features/agents/cpages/AllInOneCoordPanel.tsx, src/features/agents/cpages/PageKeys.tsx, src/features/agents/AgentsLeft.tsx
// node --import ./tests/lib/ts-resolve.mjs tests/cpanel-full-reports.mjs   (no browser)
// 📋 J, 23 Dec 2026: "i want coordinators to report to me in the cpanel with a message that expands everything they would give me in the app".
import * as termsPlain from "./lib/terms-plain.mjs";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import "./lib/ts-resolve.mjs";
import * as React from "react";
import * as jsx from "react/jsx-runtime";
import { JSDOM } from "jsdom";

const ts = createRequire(import.meta.url)("typescript");
const dom = new JSDOM("<main></main>", { url: "http://localhost/" });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
const { createRoot } = await import("react-dom/client");

const { renderToStaticMarkup } = await import("react-dom/server");

const helper = await import("../helper/server/groupchat.ts");
const model = await import("../src/features/agents/coordpanel/groupChatModel.ts");
const cost = await import("../src/features/agents/coordpanel/tokenCostModel.ts");
const stacks = await import("../src/features/agents/coordpanel/swarmStackModel.ts");

const read = (p) => readFileSync(new URL("../src/features/agents/" + p, import.meta.url), "utf8");
function load(path, modules) {
  const { outputText } = ts.transpileModule(read(path), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } });
  const out = {};
  new Function("exports", "require", outputText)(out, (k) => { if (k === "@/features/terms/TermText") return termsPlain; assert.ok(k in modules, `unexpected import ${k} in ${path}`); return modules[k]; });
  return out;
}
const base = { react: React, "react/jsx-runtime": jsx };
const drawer = load("coordpanel/FullReportDrawer.tsx", base);
const deck = load("coordpanel/UnifiedGroupDeck.tsx", { ...base, "./groupChatModel": model, "./tokenCostModel": cost, "./swarmStackModel": stacks, "../desktopTitle": await import("../src/features/agents/desktopTitle.ts"), "./files/DocOver": { openDoc() {} }, "./FullReportDrawer": drawer });

let passed = 0;
const ok = async (name, fn) => { await fn(); passed++; console.log("  ✓ " + name); };
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const click = (el) => React.act(async () => { assert.ok(el, "nothing to click"); el.click(); });
async function draw(el, fn) {
  const root = createRoot($("main"));
  await React.act(async () => root.render(el));
  try { await fn(); } finally { await React.act(async () => root.unmount()); }
}
const at = (min) => new Date(Date.UTC(2026, 11, 23, 19, min)).toISOString();
const REPORT = `## C123 report

### 1. Done
- **Opus 5.6 Low** fixed \`groupchat.ts\`
  1. nested **one**
- [x] tests
- [ ] live check

| Model | $/run |
|:--|--:|
| Opus \`a|b\` | 2.27 |

\`\`\`ts
const x = "**not bold**";
\`\`\`
> quoted
<img src=x onerror=alert(1)> [bad](javascript:alert(1)) [good](https://example.com)`;

const dir = mkdtempSync(join(tmpdir(), "gc-report-"));
try {
  const file = join(dir, "coord-groupchat.json");
  await ok("Helper keeps fullReport, model, effort, task and tokens, on disk too", () => {
    const r = helper.postGroupChat(file, { fromId: "opus", text: "Done", fullReport: REPORT.replace(/\n/g, "\r\n"), model: "Opus 5.6", effort: "low", task: "C123", tokens: 42000.4 });
    assert.equal(r.ok, true);
    const kept = helper.readGroupChat(file).messages.at(-1);
    assert.deepEqual([kept.fullReport, kept.model, kept.effort, kept.task, kept.tokens], [REPORT, "Opus 5.6", "low", "C123", 42000]);
  });
  await ok("Helper takes 24,000 characters, refuses one more, and drops junk fields", () => {
    assert.equal(helper.postGroupChat(file, { text: "x", fullReport: "a".repeat(24_000) }).ok, true);
    const over = helper.postGroupChat(file, { text: "x", fullReport: "a".repeat(24_001) });
    assert.deepEqual([over.ok, over.status], [false, 400]);
    const plain = helper.postGroupChat(file, { text: "x", fullReport: 5, model: {}, tokens: "lots" }).message;
    for (const k of ["fullReport", "model", "effort", "task", "tokens"]) assert.ok(!(k in plain), k);
    assert.equal(helper.REPORT_MAX, model.REPORT_MAX, "one limit on both sides");
  });
} finally { rmSync(dir, { recursive: true, force: true }); }

await ok("the feed keeps a report and gives a wrong-shaped one no place", () => {
  const [a, b] = model.normalizeMessages([{ id: "1", fromId: "opus", text: "t", fullReport: REPORT, tokens: "42000", effort: "low" }, { id: "2", text: "t", fullReport: ["x"], tokens: "many" }]);
  assert.deepEqual([a.fullReport, a.tokens, a.effort], [REPORT, 42000, "low"]);
  assert.deepEqual([b.fullReport, b.tokens], [undefined, undefined]);
});
await ok("a report, or an agent's long text, expands; a short line and J's own note do not", () => {
  const long = Array.from({ length: 4 }, (_, i) => `Line ${i}: ${"word ".repeat(12)}`).join("\n");
  assert.equal(model.fullReportOf({ fromId: "opus", text: "Done", fullReport: REPORT }), REPORT);
  assert.equal(model.fullReportOf({ fromId: "opus", text: long }), long.trim());
  assert.equal(model.fullReportOf({ fromId: "opus", text: "Done." }), "");
  assert.equal(model.fullReportOf({ fromId: "opus", text: "a\nb\nc" }), "");
  assert.equal(model.fullReportOf({ fromId: "j", text: long }), "");
  assert.equal(model.reportMeta({ id: "1", at: at(1), fromId: "opus", text: "", model: "Opus 5.6", effort: "low", task: "C123", tokens: 42000 }), "Opus 5.6 · Low effort · C123 · 42k tok");
});
await ok("local_ sessions with no model are Opus; a named model still wins", () => {
  assert.equal(cost.estimateTokenCost({ id: "local_9", model: "", tokens: 1000 }).modelKey, "opus");
  assert.equal(cost.estimateTokenCost({ id: "local_9", fromId: "LANE_X", tokens: 1000 }).modelKey, "opus");
  assert.equal(cost.estimateTokenCost({ id: "local_9", model: "claude-fable-5-2" }).modelKey, "fable");
  assert.equal(cost.estimateTokenCost({ id: "local_9", model: "Gemini Helium" }).modelKey, "helium");
  assert.equal(cost.estimateTokenCost({ id: "mystery" }).modelKey, "other");
});

await ok("the drawer opens to real headings, lists, tables, bold and code, and runs nothing", () => draw(React.createElement(drawer.FullReportDrawer, { text: REPORT, meta: "Opus 5.6" }), async () => {
  assert.equal($("[data-report-body]"), null);
  assert.match($("[data-report-toggle]").textContent, /📋 Expand full report/);
  await click($("[data-report-toggle]"));
  assert.equal($("[data-report-toggle]").getAttribute("aria-expanded"), "true");
  assert.deepEqual($$("[role=heading]").map((h) => h.textContent), ["C123 report", "1. Done"]);
  assert.deepEqual($$("li").map((l) => [l.style.marginLeft, l.textContent]), [["0px", "•Opus 5.6 Low fixed groupchat.ts"], ["14px", "1.nested one"], ["0px", "☑tests"], ["0px", "☐live check"]]);
  assert.equal($("li strong").textContent, "Opus 5.6 Low");
  assert.deepEqual($$("td").map((c) => [c.textContent, c.style.textAlign]), [["Opus a|b", "left"], ["2.27", "right"]]);
  assert.equal($("pre").textContent, 'const x = "**not bold**";');
  assert.equal($("blockquote").textContent, "quoted");
  assert.equal($("img"), null);
  assert.deepEqual($$("a").map((a) => a.getAttribute("href")), ["https://example.com"]);
}));
await ok("Copy puts the whole markdown on the clipboard and says when it could not", () => draw(React.createElement(drawer.FullReportDrawer, { text: REPORT, initialOpen: true }), async () => {
  let got = "";
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { clipboard: { writeText: async (t) => { got = t; } } } });
  await click($("[data-report-copy]"));
  assert.equal(got, REPORT);
  assert.equal($("[data-report-copy]").textContent, "Copied");
  navigator.clipboard.writeText = async () => { throw Error("no"); };
  await click($("[data-report-copy]"));
  assert.equal($("[data-report-copy]").textContent, "Could not copy");
}));
await ok("odd text never hangs or throws", () => {
  for (const t of ["", "|", "| a |\n|", "```\nopen", "- ", "**", "-\n- -\n---", "#", "1. a\n\n2. b", "> ", "*".repeat(24_000), "`".repeat(24_000), "[".repeat(24_000), "- a\n".repeat(6000)]) {
    const start = Date.now();
    if (t.length < 24_000 || !t.startsWith("- ")) renderToStaticMarkup(React.createElement(drawer.ReportBody, { text: t }));
    else drawer.parseReport(t); /* 6,000 list rows: only the reading is timed */
    assert.ok(Date.now() - start < 1000, JSON.stringify(t.slice(0, 12)));
  }
  assert.equal(drawer.parseReport("1. a\n\n2. b")[0].items.length, 2);
});

const wave = [
  { id: "a", at: at(1), fromId: "opus", model: "Opus 5.6", effort: "low", text: "C123_W2 done", fullReport: REPORT, tokens: 42000 },
  { id: "b", at: at(2), fromId: "neon", text: "C123_W2 checked" },
  { id: "c", at: at(3), fromId: "fable", text: "C130_W1 begun" },
];
const drawDeck = (fn) => draw(React.createElement(deck.UnifiedGroupDeck, { messages: wave, panes: [], profiles: [], colors: {}, usageSessions: [{ id: "local_1", tokens: 5000 }, { id: "n", model: "Neon", tokens: 9 }] }), fn);
await ok("stacked view: a folded stack offers its newest report, an open one offers it on its message", () => drawDeck(async () => {
  assert.equal($$("[data-stack-report] [data-report-toggle]").length, 1);
  await click($("[data-stack-report] [data-report-toggle]"));
  assert.match($("[data-report-body]").textContent, /C123 report/);
  assert.match($("[data-report-meta]").textContent, /Opus 5\.6 · Low effort.*42k tok/);
  await click($("[data-expand-all-stacks]"));
  assert.equal($("[data-stack-report]"), null);
  assert.ok($("[data-unified-item='msg:a'] [data-report-toggle]"));
  assert.equal($("[data-unified-item='msg:b'] [data-report-toggle]"), null);
}));
await ok("stacked view: one item is \"1 item\", and the pills and coordinators each keep to one row", () => drawDeck(() => {
  const words = $("[data-unified-group-deck]").textContent;
  assert.match(words, /· 1 item(?!s)/);
  assert.match(words, /· 2 items/);
  assert.ok($("[data-cost-bucket='opus:med']"), "the local_ session is an Opus pill");
  for (const s of ["[data-cost-pills]", "[data-coord-strip]"]) assert.deepEqual([$(s).style.flexWrap, $(s).style.overflowX], ["nowrap", "auto"], s);
}));
await ok("stacked view opens at the newest message, where a new report arrives", () => {
  const h = Object.getOwnPropertyDescriptor(window.Element.prototype, "scrollHeight");
  Object.defineProperty(window.Element.prototype, "scrollHeight", { configurable: true, get: () => 900 });
  return drawDeck(() => assert.equal($("[data-stack-list]").scrollTop, 900)).finally(() => Object.defineProperty(window.Element.prototype, "scrollHeight", h));
});
await ok("the classic bubbles and the Notes chat draw the drawer; Notes hides private words in it", () => {
  assert.match(read("coordpanel/CoordGroupChat.tsx"), /<FullReportDrawer text=\{fullReportOf\(m\)\}/);
  assert.match(read("cpages/Conversation.tsx"), /<FullReportDrawer text=\{scrub\(priv,fullReportOf\(/);
});
await ok("small sizes: one Lanes switch in Start, whole-width panel on a phone, whole tab names, unshrinking Stop", () => {
  assert.equal(read("cpages/AllInOneCoordPanel.tsx").match(/<LaneSwitch\/>/g).length, 1);
  assert.match(read("cpages/AllInOneCoordPanel.tsx"), /data-dock-clear/);
  assert.match(read("cpages/AllInOneCoordPanel.tsx"), /:has\(\[data-report-body\]\)\{min-height:640px/, "an open report gets room");
  assert.match(read("AgentsLeft.tsx"), /@media \(max-width:480px\)\{\[data-agents-left\]\{width:100%!important\}/);
  assert.match(read("AgentsLeft.tsx"), /\[data-pane-stop\][^\n]*\{flex-shrink:0\}/);
  assert.match(read("cpages/PageKeys.tsx"), /inPicture \? "whitespace-nowrap"/);
});
dom.window.close();
console.log(`cpanel-full-reports: ${passed} passed`);

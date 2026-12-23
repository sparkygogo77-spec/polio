// Covers: src/features/agents/cpages/Conversation.tsx, src/features/agents/cpages/UsagePage.tsx, src/features/sandrounds/RoundUi.tsx, src/features/models/float/FloatModels.tsx
// node --import ./tests/lib/ts-resolve.mjs tests/c123-wave5-notes-hud.mjs
// C123 wave 5: Notes reads like the group chat (plain words, @J, origins, a full report behind anything shortened), Usage
// rows keep their facts apart with one icon each, and the Rounds bar stands clear of Void | Sandbox. No server, no browser.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import "./lib/ts-resolve.mjs";

/* The site's own settings file, which the app's bundler finds by tsconfig's "@site", and next/* by its file; styles and the bundler's count of updates are not needed here. */
const SITE = new URL("../site.config.ts", import.meta.url).href;
registerHooks({ resolve: (spec, ctx, next) => next(spec === "@site" ? SITE : /^next\/[\w-]+$/.test(spec) ? spec + ".js" : spec, ctx),
  load: (url, ctx, next) => (/\.css$|\/version\/updates\.ts$/.test(url) ? { format: "module", source: "export default {}; export const UPDATES = 0;", shortCircuit: true } : next(url, ctx)) });

const read = (f) => readFileSync(new URL("../src/features/" + f, import.meta.url), "utf8").replace(/\r\n/g, "\n");
let passed = 0;
const ok = (name, fn) => { fn(); passed++; console.log("  ✓ " + name); };
const React = (await import("react")).default;
const { renderToStaticMarkup } = await import("react-dom/server");
const chat = await import("../src/features/agents/cpages/Conversation.tsx");
const usage = await import("../src/features/agents/cpages/UsagePage.tsx");
const { TokenBar } = await import("../src/features/usage/live/Bars.tsx");
const { roundsBarSpot } = await import("../src/features/sandrounds/RoundUi.tsx");
const { STAGE_BGS } = await import("../src/features/models/float/store.ts");
const notes = read("agents/cpages/Conversation.tsx");

console.log("Notes");
const RAW = "C130 Notes (Opus low): ## Verdict: **C121 Kite** is fixed.\n\n### What I found first\n\n- **Notes** showed raw markdown in `src/features/agents/cpages/Conversation.tsx`.\n- The badge split over two lines.\n- @J please look at the Notes tab.";
ok("a raw report becomes plain words, keeps @J and says it was shortened", () => {
  const { said, shortened } = chat.agentWords(RAW);
  assert.doesNotMatch(said, /##|\*\*|`|Verdict:|\(Opus low\)|What I found first/);
  assert.match(said, /C121 Kite is fixed/);
  assert.match(said, /@J/);
  assert.equal(shortened, true);
});
ok("anything left out can be opened; markup alone is nothing left out", () => {
  assert.equal(chat.agentWords("**All tests pass.**").shortened, false);
  assert.equal(chat.agentWords("Fixed the badge in src/features/agents/cpages/Conversation.tsx.").shortened, true, "short, but its path was dropped");
  assert.equal(chat.agentWords("").shortened, false);
  assert.match(notes, /<FullReportDrawer text=\{scrub\(priv,fullReportOf\([^\n]*\|\| \(r\.shortened\?r\.raw:""\)\)\}/);
});
ok("the bubble draws @J pills and origins, the header has the @J filter", () => {
  assert.match(notes, /<Mentions text=\{scrub\(priv,r\.text\)\}\/>/);
  assert.match(notes, /<OriginChips findIdea=/);
  assert.match(notes.match(/<header[^]*?<\/header>/)[0], /<AtJFilter count=\{forJ\} on=\{onlyJ\}/);
  assert.match(notes, /\(!onlyJ \|\| r\.forJ\)/);
  const html = renderToStaticMarkup(React.createElement(chat.Conversation, { now: Date.now() }));
  assert.match(html, /data-at-j-filter/);
});
ok("chat panes: recent activity is plain and short, and empty stays empty", () => {
  const line = chat.laneLine("## Verdict: **Kite** fixed the `Notes` tab. " + "More words follow here. ".repeat(20));
  assert.doesNotMatch(line, /##|\*\*|`/);
  assert.ok(line.length <= 141, line);
  assert.equal(chat.laneLine("  "), "");
});
ok("Running never splits", () => {
  assert.match(notes, /inline-flex items-center whitespace-nowrap[^"]*">● Running</);
  assert.match(notes, /"inline-flex items-center gap-1 whitespace-nowrap "\+\(l\.running/);
});

console.log("Usage rows");
const row = (label, emoji) => usage.oneIcon({ id: "c1", label, emoji, colour: "#34e3a2" });
ok("one icon a row", () => {
  assert.deepEqual([row("🟢 C122 Lynx", "🟢").emoji, row("🟢 C122 Lynx", "🟢").label], ["🟢", "C122 Lynx"]);
  assert.equal(row("C122 Lynx", "🟢🟢").emoji, "🟢");
  assert.deepEqual([row("⚡ Neon", "").emoji, row("⚡ Neon", "").label], ["⚡", "Neon"], "the name's own icon is used when there is no other");
  assert.equal(row("🟢", "🟢").label, "c1", "a name of only an icon falls back to the id");
  assert.equal(row("3 lanes", "👩‍💻").emoji, "👩‍💻", "a joined emoji stays whole");
  assert.equal(row("3 lanes", "👩‍💻").label, "3 lanes", "a leading number is not an icon");
  assert.equal(row("Plain", "").emoji, "");
});
ok("turns, average, status and total stay apart", () => {
  const f = usage.usageFacts({ turns: 3, total: 58_000, recent: 0 });
  assert.equal(f.turns, "3 turns");
  assert.equal(usage.usageFacts({ turns: 1, total: 5, recent: 0 }).turns, "1 turn");
  assert.equal(f.status, "quiet");
  const c = row("🟢 C122", "🟢");
  const page = read("agents/cpages/UsagePage.tsx");
  assert.match(page, /data-usage-facts="" style=\{\{ paddingRight: 8 \}\}/);
  assert.match(page, /c: oneIcon\(r\.c\)/);
  assert.doesNotMatch(page, /turn\{f\.turns/);
  const info = React.createElement("span", null, `${f.turns} · ${f.average} · `, f.status, " ");
  const text = renderToStaticMarkup(React.createElement(TokenBar, { chat: { ...c, tokens: 58_000, steps: null }, most: 58_000, info })).replace(/<[^>]+>/g, "");
  assert.match(text, /^🟢C1223 turns · .* a turn · quiet 58/u);
});

console.log("Rounds bar");
/* The keys' own places in FloatModels: the dots at right 8, Void | Sandbox left of them. */
const view = (w, h, x = 0) => ({ left: x, top: 40, right: x + w, bottom: 40 + h });
const keysOf = (el) => {
  const dots = { right: el.right - 8, left: el.right - 8 - (STAGE_BGS.length * 20 + 10), top: el.top + 8, bottom: el.top + 34 };
  const right = el.right - (8 + STAGE_BGS.length * 20 + 24);
  return [dots, { right, left: right - 118, top: el.top + 8, bottom: el.top + 34 }];
};
const barBox = (el, at, left) => { const right = el.right - at.right, width = Math.min(360, Math.max(120, el.right - el.left - left - at.right - 8)); return { left: right - width, right, top: el.top + at.top, bottom: el.top + at.top + 34 }; };
const hits = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
ok("clear of Void | Sandbox and the dots at 1440x900, 1280x800, beside panels and in narrow views", () => {
  assert.match(read("models/float/FloatModels.tsx"), /style=\{\{ right: 8 \+ STAGE_BGS\.length \* 20 \+ 24/, "the places used here are the view's own");
  for (const [w, h] of [[1440, 900], [1280, 800], [900, 700], [620, 600], [480, 500]]) for (const x of [0, 400]) for (const side of [8, 120, 330]) for (const left of [8, 54]) {
    if (w - side - left < 140) continue;
    const el = view(w, h, x), keys = keysOf(el), at = roundsBarSpot(el, keys, side, left), bar = barBox(el, at, left);
    for (const k of keys) assert.ok(!hits(bar, k), `${w}x${h} side ${side} left ${left}: ${JSON.stringify({ at, bar, k })}`);
  }
});
ok("beside the keys when there is room, under them when there is not, in the corner when there are none", () => {
  const wide = view(1440, 900), slim = view(480, 500);
  assert.equal(roundsBarSpot(wide, keysOf(wide), 8, 8).top, 8);
  assert.ok(roundsBarSpot(slim, keysOf(slim), 8, 54).top >= 34);
  assert.deepEqual(roundsBarSpot(wide, [null, undefined], 8, 8), { top: 8, right: 8 });
  assert.match(read("sandrounds/RoundUi.tsx"), /box\("\[data-model-bg-picker\]"\), box\("\[data-model-backdrop\]"\)/);
});
console.log(`PASS ${passed} checks`);

/**
 * 📈 TOKENGRAPH job 2 (J, 8 Dec 2026: "let me get another format for how many tokens a chat is using … extend from
 * each chat pane"): each pane's info line carries the chat's own token line in one of six looks (round 1).
 * No browser: graph/tokenLay.ts and the sources.
 *
 *   node tests/tokengraph-looks.mjs
 * Covers: src/features/agents/graph/tokenLay.ts, src/features/agents/panel/TokenLine.tsx, src/features/agents/panel/InfoLine.tsx
 */
import { existsSync, readFileSync } from "node:fs";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const src = (p) => { const u = new URL(`../${p}`, import.meta.url); return existsSync(u) ? readFileSync(u, "utf8") : ""; };

const lay = src("src/features/agents/graph/tokenLay.ts"), line = src("src/features/agents/panel/TokenLine.tsx"), info = src("src/features/agents/panel/InfoLine.tsx");
if (!lay) check("the looks are named", false, "no graph/tokenLay.ts");
else {
  const L = await import("../src/features/agents/graph/tokenLay.ts");
  check("six looks to pick from, each different and described", L.LOOKS.length === 6 && new Set(L.LOOKS).size === 6 && L.LOOKS.every((k) => (L.LOOK_WORDS[k] ?? "").length > 10), L.LOOKS.join(","));
  check("only a known look is kept", L.isLook("ring") && !L.isLook("nope") && !L.isLook(null));
  const c = { id: "x", total: 3000, out: 0, at: 0, turns: [{ n: 1, at: 0, by: "J", tokens: 1000, steps: 1 }, { n: 2, at: 0, by: "wake", tokens: 2000, steps: 2 }],
    steps: [{ at: 0, tokens: 1000, out: 0, kind: "tool", what: "", turn: 1 }, { at: 9 * 60_000, tokens: 1500, out: 0, kind: "think", what: "", turn: 2 }, { at: 10 * 60_000, tokens: 500, out: 0, kind: "reply", what: "", turn: 2 }] };
  check("the turn bars carry each turn's tokens", JSON.stringify(L.turnBars(c).map((b) => b.tokens)) === "[1000,2000]");
  check("the rate look counts the last 10 minutes only", L.spentWithin(c, 15 * 60_000) === 2000);
  check("short numbers read like the rest of the Builder", L.tok(5_918_051) === "5.9M" && L.tok(159_484) === "159k" && L.tok(1234) === "1.2k" && L.tok(40) === "40");
  for (const k of L.LOOKS) check(`the pane's token line draws the "${k}" look`, new RegExp(`look === "${k}"`).test(line) || (k === "rate" && /\/\* rate \*\//.test(line)));
}
check("the pick is kept on this PC and every pane follows it", /polio\.tokenLook/.test(line) && /polio-tokenlook/.test(line));
check("every chat pane's info line carries its token line", /<TokenLine [^>]*\bid=\{chat\.id\}/.test(info));
/* The number is left out of the line only where the same row already says it. */
check("the line shows its tokens unless the row already does", /<TokenLine showTotal=\{!hasTotal\}/.test(info) && /const hasTotal = [^\n]*depth\.reread !== null[^\n]*m\.key === "spent"/.test(info) && /\{showTotal && <span data-token-line-total="">\{tok\(c\.total\)\}/.test(line));

const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);

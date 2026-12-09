/**
 * 📈 TOKENGRAPH job 3 (J, 8 Dec 2026: "the bumps in the line to be associated with thinking and the tokens regarding a
 * specific part of thinking in a turn"): hovering a bump names the step, whether it thought first, its tokens, its turn
 * and the chat's total.
 *
 * Part 1, no browser: graph/tokenLay.ts. Part 2 (with a Builder URL): the Usage page's live graph, fed a made-up read,
 * shows a tip with those words when a thinking bump is hovered.
 *
 *   node tests/tokengraph-hover.mjs
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/tokengraph-hover.mjs http://localhost:3675
 * Covers: src/features/agents/graph/tokenLay.ts, src/features/agents/graph/TokenGraph.tsx, src/features/agents/graph/useTokens.ts
 */
import { existsSync } from "node:fs";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const now = Date.parse("2026-12-08T21:00:00Z");
const chat = (id, start, n, thinkAt) => ({
  id, total: 0, out: 0, at: start + n * 60_000,
  turns: [{ n: 1, at: start, by: "J", tokens: 0, steps: 0 }, { n: 2, at: start + (n / 2) * 60_000, by: "wake", tokens: 0, steps: 0 }],
  steps: Array.from({ length: n }, (_, i) => ({ at: start + (i + 1) * 60_000, tokens: 80_000 + i * 5_000, out: 300 + i, kind: i === thinkAt ? "think" : "tool", what: i === thinkAt ? "Bash: Run the lane start" : `Read: file${i}.ts`, turn: i < n / 2 ? 1 : 2 })),
});
const fix = (c) => { c.total = c.steps.reduce((a, s) => a + s.tokens, 0); for (const t of c.turns) { const s = c.steps.filter((x) => x.turn === t.n); t.tokens = s.reduce((a, x) => a + x.tokens, 0); t.steps = s.length; } return c; };
const read = { ok: true, now, chats: [fix(chat("local_a", now - 40 * 60_000, 20, 12)), fix(chat("local_b", now - 25 * 60_000, 10, 3))] };

const layUrl = new URL("../src/features/agents/graph/tokenLay.ts", import.meta.url);
if (!existsSync(layUrl)) check("a bump can be named", false, "no graph/tokenLay.ts");
else {
  const L = await import(layUrl.href);
  const a = read.chats[0];
  const w = L.bumpWords(a, 12, { label: "PAPERVIEW3", emoji: "📄", colour: "#f0f" });
  check("a thinking bump names the chat, its turn and who started it", /📄 PAPERVIEW3 · turn 2 \(a wake\)/.test(w), w);
  check("… what the step did after thinking", /Thinking, then Bash: Run the lane start/.test(w));
  check("… its tokens, the turn's and the chat's", /tokens this step/.test(w) && new RegExp(`turn ${L.tok(a.turns[1].tokens)} in 10 steps`).test(w) && new RegExp(`chat ${L.tok(a.total)}`).test(w));
  check("a plain bump does not claim it thought", !/Thinking/.test(L.bumpWords(a, 2)));
  const g = L.lay(read.chats, 600, 200, now);
  const p = g.lines[0].pts[12];
  check("the pointer near a bump finds that bump", JSON.stringify(L.nearest(g, p.x + 3, p.y - 2)) === JSON.stringify({ id: "local_a", i: 12 }));
  check("the pointer far from every bump finds none", L.nearest(g, -100, -100) === null);
}

const URL_BASE = process.argv[2];
if (URL_BASE) {
  const { open } = await import("./header-lib.mjs");
  const { page, close } = await open(URL_BASE.replace(/\/$/, ""));
  try {
    const key = page.locator("[data-graphs-key]").first();
    await key.waitFor({ timeout: 120_000 });
    await key.click();
    await page.locator("[data-token-graph]").waitFor({ timeout: 60_000 });
    await page.evaluate((r) => window.__tokengraph.seed(r), read);
    await page.locator('[data-token-line="local_a"]').waitFor({ timeout: 10_000 });
    check("every chat is one line on the live graph", (await page.locator("[data-token-line]").count()) === 2);
    check("a thinking step is a bump of its own", (await page.locator('[data-bump-kind="think"]').count()) === 2);
    const bump = page.locator('[data-bump="local_a:12"]');
    await bump.scrollIntoViewIfNeeded();
    const b = await bump.boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    const tip = page.locator("[data-token-tip]");
    await tip.waitFor({ timeout: 5_000 }).catch(() => {});
    const words = (await tip.textContent().catch(() => "")) ?? "";
    check("hovering the bump names the step and the thinking it belongs to", /Thinking, then Bash: Run the lane start/.test(words) && /turn 2/.test(words), words.replace(/\n/g, " | "));
    check("the graph carries every chat's total at the end", (await page.locator("[data-token-end]").count()) === 2 && /All chats/.test((await page.locator("[data-token-total]").textContent()) ?? ""));
  } catch (e) {
    check("the Usage page's live graph", false, String(e).slice(0, 300));
  } finally { await close(); }
}

const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);

/**
 * 📈 TOKENGRAPH job 1 (J, 8 Dec 2026): one live graph of every chat's tokens, its bumps tied to thinking, aligned
 * across chats, the total at the end. No browser: helper/feeds/tokens.ts on a made-up transcript, graph/tokenLay.ts.
 *
 *   node tests/tokengraph-feed.mjs
 * Covers: helper/feeds/tokens.ts, helper/server/server.ts, src/app/api/lanes/tokens/route.ts,
 *   src/features/agents/graph/tokenLay.ts, src/features/agents/graph/TokenGraph.tsx, src/features/agents/graphs/GraphsPage.tsx
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const has = (p) => existsSync(new URL(`../${p}`, import.meta.url));
const src = (p) => (has(p) ? readFileSync(new URL(`../${p}`, import.meta.url), "utf8") : "");

if (!has("helper/feeds/tokens.ts") || !has("src/features/agents/graph/tokenLay.ts")) {
  check("the token feed and the graph's numbers exist", false, "no helper/feeds/tokens.ts or graph/tokenLay.ts");
} else {
  const feed = await import("../helper/feeds/tokens.ts");
  const L = await import("../src/features/agents/graph/tokenLay.ts");
  const T = (m) => new Date(Date.UTC(2026, 11, 8, 20, m)).toISOString();
  const u = (r, w, o) => ({ input_tokens: 2, cache_creation_input_tokens: w, cache_read_input_tokens: r, output_tokens: o });
  const lines = [
    { type: "user", timestamp: T(0), message: { content: "<system-reminder>x</system-reminder>Make the graph" } },
    { type: "assistant", timestamp: T(1), message: { id: "m1", usage: u(1000, 100, 50), content: [{ type: "thinking", thinking: "" }] } },
    { type: "assistant", timestamp: T(1), message: { id: "m1", usage: u(1000, 100, 50), content: [{ type: "tool_use", name: "mcp__ccd_turn__update_plan", input: {} }] } },
    { type: "assistant", timestamp: T(1), message: { id: "m1", usage: u(1000, 100, 50), content: [{ type: "tool_use", name: "Bash", input: { description: "Run the lane start", command: "node C:\\Users\\J\\secret.mjs" } }] } },
    { type: "user", timestamp: T(2), message: { content: [{ type: "tool_result", content: "ok" }] } },
    { type: "assistant", timestamp: T(3), message: { id: "m2", usage: u(2000, 10, 20), content: [{ type: "tool_use", name: "Read", input: { file_path: "C:\\Users\\J\\polio\\src\\Big.tsx" } }] } },
    { type: "user", isMeta: true, timestamp: T(4), message: { content: "meta" } },
    { type: "user", timestamp: T(5), message: { content: "<task-notification>done</task-notification>" } },
    { type: "assistant", timestamp: T(6), message: { id: "m3", usage: u(3000, 0, 400), content: [{ type: "text", text: "All done, the graph is live." }] } },
    { type: "assistant", isSidechain: true, timestamp: T(7), message: { id: "s1", usage: u(9e6, 0, 1), content: [] } },
  ];
  const f = feed.newFold();
  for (const l of lines) feed.foldLine(f, JSON.stringify(l));
  check("one step a request, its usage counted once across its lines", f.steps.length === 3 && f.steps[0].tokens === 1152, JSON.stringify(f.steps.map((s) => s.tokens)));
  check("a step that thought first is a thinking bump", f.steps[0].kind === "think" && f.steps[1].kind === "tool" && f.steps[2].kind === "reply");
  check("a step is named by what it did, not by the plan update", f.steps[0].what.startsWith("Bash: Run the lane start") && f.steps[1].what === "Read: Big.tsx", JSON.stringify(f.steps.map((s) => s.what)));
  check("no path or command rides out in a step's words", !f.steps.some((s) => /Users|secret|C:\\/.test(s.what)));
  check("J's message and a wake are two turns, a system note does not make a wake", f.turns.length === 2 && f.turns[0].by === "J" && f.turns[1].by === "wake", JSON.stringify(f.turns));
  check("each turn sums its steps' tokens", f.turns[0].tokens === 1152 + 2032 && f.turns[1].tokens === 3402 && f.turns[0].steps === 2);
  check("a helper's own lines stay out of the chat's line", !f.steps.some((s) => s.tokens > 1e6));
  const many = Array.from({ length: 1000 }, (_, i) => ({ at: i, tokens: 10, out: 1, kind: i === 500 ? "think" : "tool", what: "x", turn: i < 600 ? 1 : 2 }));
  const thin = feed.thin(many, 400);
  check("a long chat is thinned to at most 400 bumps, no token lost, no turn mixed", thin.length <= 400 && thin.reduce((a, s) => a + s.tokens, 0) === 10000 && thin.some((s) => s.kind === "think"), `${thin.length}`);

  /* the feed end to end on a made-up PC: a session note names the row, the transcript sits under projects */
  const root = mkdtempSync(join(tmpdir(), "tokengraph-"));
  mkdirSync(join(root, "agents", "hooks", "sessions"), { recursive: true });
  mkdirSync(join(root, "projects", "p"), { recursive: true });
  writeFileSync(join(root, "agents", "hooks", "sessions", "abc.json"), JSON.stringify({ hostId: "local_lane1", session_id: "abc", lastSeen: T(6) }));
  writeFileSync(join(root, "projects", "p", "abc.jsonl"), lines.map((l) => JSON.stringify(l)).join("\n") + "\n");
  const read = feed.readTokens({ pleo: root, projects: join(root, "projects") }, Date.parse(T(10)));
  const c = read.ok ? read.chats[0] : null;
  check("GET /lanes/tokens reads a chat's steps by its row id, total at the end", c?.id === "local_lane1" && c.steps.length === 3 && c.total === 1152 + 2032 + 3402, JSON.stringify(c && { id: c.id, total: c.total }));
  check("nothing shaped like a path leaves this PC", !/Users|projects|abc\.jsonl/.test(JSON.stringify(read)));

  /* the graph: one clock and one scale for every chat */
  const a = { id: "a", total: 300, out: 0, at: 0, turns: [], steps: [{ at: 1000, tokens: 100, out: 0, kind: "tool", what: "", turn: 1 }, { at: 2000, tokens: 200, out: 0, kind: "think", what: "", turn: 1 }] };
  const b = { id: "b", total: 150, out: 0, at: 0, turns: [], steps: [{ at: 1500, tokens: 150, out: 0, kind: "tool", what: "", turn: 1 }] };
  const g = L.lay([a, b], 200, 100, 3000);
  const la = g.lines[0], lb = g.lines[1];
  check("chats line up on one clock: a later step sits further right on every line", lb.pts[0].x > la.pts[0].x && lb.pts[0].x < la.pts[1].x, `${la.pts.map((p) => p.x)} / ${lb.pts.map((p) => p.x)}`);
  check("one token scale: the biggest chat ends at the top, the other in proportion", Math.abs(la.pts[1].y - 0) < 1e-6 && Math.abs(lb.pts[0].y - 50) < 1e-6);
  check("each line ends at its chat's total, the graph carries the sum", la.total === 300 && lb.total === 150 && g.total === 450);
}

const graph = src("src/features/agents/graph/TokenGraph.tsx"), page = src("src/features/agents/graphs/GraphsPage.tsx"), server = src("helper/server/server.ts");
check("the Usage page opened from the coordinator panel shows the live token graph", /<TokenGraph\b/.test(page) && /data-token-graph/.test(graph));
check("the helper and the Builder both serve /lanes/tokens", /path === "\/lanes\/tokens" && method === "GET"/.test(server) && has("src/app/api/lanes/tokens/route.ts"));

const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);

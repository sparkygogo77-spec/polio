/**
 * 🕸 CHATGRAPH (J, 8 Dec 2026, agent graphs and token graphs): who started or woke which chat, and what each wake cost.
 *
 * Part 1, no browser: the feed says what woke a turn and from whom (helper/feeds/tokens.ts wakeOf / foldLine), and the
 * layout (graph/chatGraphLay.ts) on a fixture: nodes, start and wake arrows, labels clear of each other, the lit
 * arrow, the hover words. Part 2 (with a Builder URL): the Usage page's section on a stand-in feed draws the nodes and
 * arrows, a hover names the wake, and the section has its own pixels.
 *
 *   node tests/chatgraph.mjs
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/chatgraph.mjs http://localhost:3693
 * Covers: helper/feeds/tokens.ts, src/features/agents/graph/chatGraphLay.ts, src/features/agents/graph/ChatGraph.tsx, src/features/agents/graphs/GraphsPage.tsx
 */
import { existsSync } from "node:fs";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const id = (n) => `local_${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C = id(1), C2 = id(2), A = id(10), B = id(11), D = id(12);
const now = Date.parse("2026-12-08T21:00:00Z");
const T = (m) => now - m * 60_000;

/* ---------------------------------------------------------------- part 1a: the feed names the wake */
const feedUrl = new URL("../helper/feeds/tokens.ts", import.meta.url);
{
  const F = await import(feedUrl.href);
  if (typeof F.wakeOf !== "function") check("the feed says what woke a turn", false, "no wakeOf in helper/feeds/tokens.ts");
  else {
    const rem = `<system-reminder> The session "🅰 A: x" you started (${A}) finished a turn. It reported: "done" </system-reminder>`;
    const r = F.wakeOf(`${rem}\n<side-sessions-event>None of the sessions you started is working now</side-sessions-event>`);
    check("a lane's finished turn wakes its coordinator: a report from that lane", r.by === "wake" && r.wake?.kind === "report" && r.wake.from.join() === A, JSON.stringify(r));
    const m = F.wakeOf(`Another Claude session sent a message: <cross-session-message from="${C}" from-name="🧭 Coordinator 74"> push now </cross-session-message>`);
    check("another chat's message is a message from that chat", m.wake?.kind === "message" && m.wake.from.join() === C, JSON.stringify(m));
    const g = F.wakeOf(`<cross-session-message from="${C}" from-name="🔀 Merge chat"> Merges 80 is live </cross-session-message>`);
    check("a merge chat's word is a merge", g.wake?.kind === "merge", JSON.stringify(g));
    check("a background job ending is the chat's own job", F.wakeOf("<task-notification><task-id>x</task-id></task-notification>").wake?.kind === "job");
    check("J's typing, a slash command or a paste is J, not a wake",
      F.wakeOf("start everything").by === "J" && F.wakeOf("<command-name>/model</command-name>").by === "J" && F.wakeOf('<pasted_content id="1">x</pasted_content> do this').by === "J");
    check("a long app note before J's words does not make it a wake", F.wakeOf(`<system-reminder>${"x".repeat(5000)}</system-reminder>\nhello`).by === "J");
    /* Folded transcript: a meta message opens a turn when idle, not when it lands while a tool call waits. */
    const f = F.newFold();
    const u = (text, meta = false) => JSON.stringify({ type: "user", isMeta: meta, timestamp: new Date(T(30)).toISOString(), message: { content: text } });
    const a = (mid, stop) => JSON.stringify({ type: "assistant", timestamp: new Date(T(29)).toISOString(), message: { id: mid, stop_reason: stop, usage: { input_tokens: 10, output_tokens: 5 }, content: [{ type: "text", text: "ok" }] } });
    const msg = `Another Claude session sent a message: <cross-session-message from="${C}" from-name="C"> hi </cross-session-message>`;
    for (const l of [u("hello"), a("m1", "tool_use"), u(msg, true), a("m2", null), u(msg, true), a("m3", null)]) F.foldLine(f, l);
    check("a message arriving mid-turn joins that turn; one arriving idle opens a woken turn",
      f.turns.length === 2 && f.turns[1].by === "wake" && f.turns[1].wake?.kind === "message" && f.turns[1].wake.from[0] === C, JSON.stringify(f.turns));
  }
}

/* ---------------------------------------------------------------- part 1b: the layout */
const turn = (n, at, tokens, wake) => ({ n, at, by: wake ? "wake" : "J", tokens, steps: 3, ...(wake ? { wake } : {}) });
const fixture = [
  { id: C, label: "C74", emoji: "🧭", colour: "#7dd3fc", kind: "coordinator", runBy: null, from: T(300), total: 2_400_000,
    turns: [turn(1, T(300), 200_000), turn(2, T(120), 510_000, { kind: "report", from: [A] }), turn(3, T(60), 90_000, { kind: "report", from: [B] }), turn(4, T(30), 60_000, { kind: "report", from: [A] })] },
  { id: C2, label: "C75", emoji: "🛰", colour: "#c4b5fd", kind: "coordinator", runBy: null, from: T(200), total: 0, turns: [] },
  { id: A, label: "TOKENGRAPH", emoji: "📈", colour: "#f472b6", kind: "lane", runBy: C, from: T(250), total: 900_000,
    turns: [turn(1, T(250), 300_000), turn(2, T(100), 120_000, { kind: "message", from: [C] }), turn(3, T(90), 40_000, { kind: "job", from: [] })] },
  { id: B, label: "CHATGRAPH", emoji: "🕸", colour: "#86efac", kind: "lane", runBy: C2, from: T(150), total: 300_000, turns: [turn(1, T(150), 300_000)] },
  { id: D, label: "GONE", emoji: "👻", colour: "#999999", kind: "lane", runBy: C, from: T(2000), total: 0, turns: [] },
];
const layUrl = new URL("../src/features/agents/graph/chatGraphLay.ts", import.meta.url);
if (!existsSync(layUrl)) check("the chat graph can be laid out", false, "no graph/chatGraphLay.ts");
else {
  const L = { ...(await import(layUrl.href)), tok: (await import(new URL("../src/features/agents/graph/tokenLay.ts", import.meta.url).href)).tok };
  const g = L.chatGraph(fixture, 760);
  const ids = g.nodes.map((n) => n.id);
  check("every chat that spent tokens is a node, and the coordinators they point at", ids.length === 4 && [C, C2, A, B].every((x) => ids.includes(x)) && !ids.includes(D), ids.join());
  const nd = Object.fromEntries(g.nodes.map((n) => [n.id, n]));
  check("coordinators sit above lanes", nd[C].y < nd[A].y && nd[C2].y < nd[B].y && nd[C].y === nd[C2].y);
  check("a node is as big as its tokens", nd[C].r > nd[A].r && nd[A].r > nd[B].r && nd[C2].r >= 7);
  const starts = g.arrows.filter((a) => a.type === "start").map((a) => `${a.from}>${a.to}`).sort();
  check("a start arrow runs from each lane's coordinator (runBy) to the lane", starts.join() === [`${C}>${A}`, `${C2}>${B}`].sort().join(), starts.join());
  const wakes = g.arrows.filter((a) => a.type === "wake");
  check("a wake arrow per woken turn, from the chat that woke it", wakes.length === 5 && wakes.filter((a) => a.from === A && a.to === C).length === 2 && wakes.some((a) => a.from === B && a.to === C) && wakes.some((a) => a.from === C && a.to === A), wakes.map((a) => `${a.from.slice(6, 14)}>${a.to.slice(6, 14)}`).join());
  check("a wake nobody else sent is a loop on the chat", wakes.some((a) => a.from === A && a.to === A && a.wake === "job"));
  const lit = g.arrows.filter((a) => a.lit);
  check("the costliest wake is the one lit", lit.length === 1 && lit[0].tokens === 510_000 && g.lit === lit[0].key);
  const twoAC = wakes.filter((a) => a.from === A && a.to === C);
  check("two wakes between the same chats fan apart", Math.hypot(twoAC[0].mid.x - twoAC[1].mid.x, twoAC[0].mid.y - twoAC[1].mid.y) > 12);
  const shown = g.labels.filter((l) => !l.hidden);
  const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const clash = shown.flatMap((a, i) => shown.slice(i + 1).filter((b) => hit(a, b)).map((b) => `${a.text}/${b.text}`));
  check("every wake is labelled with its turn's tokens, no label on another", wakes.every((a) => shown.some((l) => l.arrow === a.key && l.text === L.tok(a.tokens))) && clash.length === 0, clash.join() || `${shown.length} labels`);
  check("labels read as tokens", shown.some((l) => l.arrow === g.lit && l.text === "510k") && shown.some((l) => l.key === `n:${C}` && /🧭 C74 2\.4M/.test(l.text)));
  check("everything fits the box", g.nodes.every((n) => n.x - n.r >= 0 && n.x + n.r <= 760 && n.y + n.r <= g.h) && shown.every((l) => l.x >= 0 && l.x + l.w <= 760 && l.y + l.h <= g.h));
  const p = twoAC[0].pts[8];
  check("the pointer near an arrow finds it; far from all finds none", L.nearestArrow(g, p.x + 2, p.y + 1)?.key === twoAC[0].key && L.nearestArrow(g, -50, -50) === null);
  const name = (x) => ({ [C]: "🧭 C74", [A]: "📈 TOKENGRAPH" })[x] ?? "?";
  const w = L.arrowWords(g.arrows.find((a) => a.lit), name, () => "19:00");
  check("hover words: from → to, when, tokens and what woke it", /📈 TOKENGRAPH → 🧭 C74/.test(w) && /19:00/.test(w) && /510k tokens/.test(w) && /costliest/.test(w) && /TOKENGRAPH's report/.test(w), w.replace(/\n/g, " | "));
  /* A narrow window wraps the lanes into more rows instead of squeezing them. */
  const many = [fixture[0], ...Array.from({ length: 14 }, (_, i) => ({ ...fixture[2], id: id(100 + i), label: `LANE${i}`, turns: [] }))];
  const n = L.chatGraph(many, 420);
  const lanes = n.nodes.filter((x) => x.kind === "lane");
  const minGap = Math.min(...lanes.flatMap((a, i) => lanes.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y))));
  check("a narrow window wraps lanes into rows, every node with room", new Set(lanes.map((x) => x.y)).size > 1 && minGap > 60, `rows ${new Set(lanes.map((x) => x.y)).size}, gap ${minGap.toFixed(0)}`);
}

/* ---------------------------------------------------------------- part 2: the section in the Builder, on a stand-in feed */
const URL_BASE = process.argv[2];
if (URL_BASE) {
  const { open } = await import("./header-lib.mjs");
  const { panelBoxes, overlaps, USAGE_PANELS } = await import("./lib/no-overlap.mjs");
  const { page, close } = await open(URL_BASE.replace(/\/$/, ""));
  try {
    const usage = { ok: true, updated: new Date(now).toISOString(), chats: fixture.map((c) => ({
      id: c.id, kind: c.kind, n: c.kind === "coordinator" ? Number(c.label.slice(1)) : null, code: c.kind === "lane" ? c.label : "", name: c.label, emoji: c.emoji, colour: c.colour,
      runBy: c.runBy, from: new Date(c.from).toISOString(), to: null, contextEnd: null, contextPeak: null, compactions: 0, tokens: c.total, live: true })) };
    await page.route("**/lanes/usage", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(usage) }));
    const key = page.locator("[data-graphs-key]").first();
    await key.waitFor({ timeout: 120_000 });
    await key.click();
    await page.locator("[data-chat-graph]").waitFor({ timeout: 60_000 });
    const read = { ok: true, now, chats: fixture.filter((c) => c.total > 0).map((c) => ({ id: c.id, total: c.total, out: 0, at: now, turns: c.turns, steps: [{ at: c.from, tokens: c.total, out: 0, kind: "tool", what: "x", turn: 1 }] })) };
    await page.evaluate((r) => window.__tokengraph.seed(r), read);
    await page.locator(`[data-chat-node="${C2}"]`).waitFor({ timeout: 15_000 });
    check("the section draws a node per chat", (await page.locator("[data-chat-node]").count()) === 4);
    check("… a dashed start and a solid wake arrow each", (await page.locator('[data-arrow-type="start"]').count()) === 2 && (await page.locator('[data-arrow-type="wake"]').count()) === 5);
    check("… the costliest wake lit", (await page.locator("[data-arrow-lit]").count()) === 1);
    const litKey = await page.locator("[data-arrow-lit]").getAttribute("data-chat-arrow");
    const lab = page.locator(`[data-chat-label="a:${litKey}"]`);
    await lab.scrollIntoViewIfNeeded();
    const svg = await page.locator("[data-chat-graph] svg").boundingBox();
    /* Hover the arrow itself: the middle of its curve, read from the page's own layout. */
    const mid = await page.locator(`[data-chat-arrow="${litKey}"] path`).first().evaluate((p) => { const l = p.getTotalLength(); const q = p.getPointAtLength(l / 2); return { x: q.x, y: q.y }; });
    await page.mouse.move(svg.x + mid.x, svg.y + mid.y);
    const tip = page.locator("[data-chat-tip]");
    await tip.waitFor({ timeout: 5_000 }).catch(() => {});
    const words = (await tip.textContent().catch(() => "")) ?? "";
    check("hovering the lit arrow says who woke whom, the tokens and what woke it", /TOKENGRAPH → .*C74/.test(words) && /510k/.test(words) && /report/.test(words), words.replace(/\n/g, " | "));
    await page.mouse.move(0, 0);
    const bad = overlaps(await panelBoxes(page, USAGE_PANELS));
    check("the section has its own pixels on the Usage page", bad.length === 0, JSON.stringify(bad).slice(0, 200));
  } catch (e) {
    check("the Usage page's chat graph", false, String(e).slice(0, 300));
  } finally { await close(); }
}

const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);

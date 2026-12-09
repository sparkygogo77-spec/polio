/**
 * 📊 USAGEPANES (J, 9 Dec 2026: "i want a new one to handle the failing usage live chart, condense all the information
 * onto single panels and assign them to each chat pane associately and a one button in the c panel that shows all of
 * their usage at once extending out to the right of hte c panel").
 *
 * Part 1, no browser: the card's numbers (usage/cardFacts.ts); the live chart's fault (the live site's own
 * /api/lanes/tokens answered "no chats", so the Helper was never asked) is gone in the sources; the C-Panel mounts the
 * one key and the cards; a pane's token line opens its own card.
 * Part 2 (with a Builder URL): the live site's empty answer faked, the Helper's steps reach the cards anyway; the key
 * puts every chat's card right of the C-Panel, never over it, at three widths; a pane's token line opens that pane's
 * card alone; another view (Questions) puts the cards away; Escape closes them.
 *
 *   node tests/usagepanes.mjs
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/usagepanes.mjs http://localhost:3693
 * Covers: src/features/usage/cardFacts.ts, src/features/usage/UsageStrip.tsx, src/features/agents/graph/useTokens.ts,
 * src/app/api/lanes/tokens/route.ts, src/features/agents/panel/TokenLine.tsx, src/features/agents/AgentsManager.tsx
 */
import { existsSync, readFileSync } from "node:fs";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const src = (p) => { const u = new URL(`../${p}`, import.meta.url); return existsSync(u) ? readFileSync(u, "utf8") : ""; };

const M = 60_000;
const steps = (from, n, each, turnEvery = 5) => Array.from({ length: n }, (_, i) => ({ at: from + (i + 1) * M, tokens: each, out: 100, kind: i % 3 ? "tool" : "think", what: i === n - 1 ? "said: all done here" : `Bash: step ${i}`, turn: 1 + Math.floor(i / turnEvery) }));
const tchat = (id, st) => {
  const turns = [...new Set(st.map((s) => s.turn))].map((n, k) => ({ n, at: st.find((s) => s.turn === n).at, by: k % 2 ? "wake" : "J", tokens: st.filter((s) => s.turn === n).reduce((a, s) => a + s.tokens, 0), steps: st.filter((s) => s.turn === n).length }));
  return { id, total: st.reduce((a, s) => a + s.tokens, 0), out: 0, at: st.at(-1).at, turns, steps: st };
};

/* ------------------------------------------------------------ part 1: no browser */
const factsSrc = src("src/features/usage/cardFacts.ts");
if (!factsSrc) check("the card's numbers", false, "no src/features/usage/cardFacts.ts");
else {
  const F = await import("../src/features/usage/cardFacts.ts");
  const now = Date.UTC(2026, 11, 9, 12);
  const c = tchat("a", steps(now - 25 * M, 20, 150_000));
  const f = F.cardFacts(c, { mb: 900, cpu: 4 }, now);
  check("a card sums the chat's tokens", f.has && f.total === 3_000_000, String(f.total));
  check("a card counts the last 10 minutes and glows past 2M there", f.recent === 750_000 && !f.spiking && F.cardFacts(tchat("b", steps(now - 10 * M, 10, 250_000)), null, now).spiking, String(f.recent));
  check("a card counts turns, steps, J's turns and wakes", f.turns === 4 && f.steps === 20 && f.byJ === 2 && f.woke === 2, JSON.stringify([f.turns, f.steps, f.byJ, f.woke]));
  check("a card says how long it worked and what it did last", F.spanWords(f.upMs) === "19m" && f.last === "all done here");
  check("a card carries memory and CPU", f.mb === 900 && f.cpu === 4);
  const none = F.cardFacts(null, null, now);
  check("a chat with no step in the day still gets a card, saying so", !none.has && none.total === 0 && none.mb === null);
  const sp = F.cardSpark(c, 200, 40);
  const ys = sp.line.split(" ").map((p) => Number(p.split(",")[1]));
  check("the card's line climbs with every step and marks each turn", sp.turnXs.length === 4 && ys.every((y, i) => i === 0 || y <= ys[i - 1]) && ys.at(-1) <= 1.01 && sp.thinkPts.length === 7, `${sp.turnXs.length} turns, last y ${ys.at(-1)}`);
  check("cards stand in the panel's order; one pane's card alone", F.cardOrder([{ id: "c" }, { id: "a" }, { id: "a" }, { id: "b" }], null).map((x) => x.id).join() === "c,a,b" && F.cardOrder([{ id: "c" }, { id: "a" }], "a").length === 1);
  check("spans read short", F.spanWords(40_000) === "40s" && F.spanWords(190 * M) === "3h 10m" && F.spanWords(96 * 60 * M) === "4d");
}
const useTok = src("src/features/agents/graph/useTokens.ts"), route = src("src/app/api/lanes/tokens/route.ts");
check("the live chart's fault: an empty read asks the Helper next", /j\.ok && j\.chats\.length\) \{ seedTokens\(j\); return; \}/.test(useTok) && /if \(empty\) seedTokens\(empty\)/.test(useTok));
check("where no chat runs (the live site) the Builder's own route says so (404), not \"no chats\"", /hooks", "sessions"/.test(route) && /status: 404/.test(route));
const mgr = src("src/features/agents/AgentsManager.tsx"), line = src("src/features/agents/panel/TokenLine.tsx");
check("one key in the C-Panel's head, beside the charts key", /<GraphsKey lit=\{lit\} feed=\{feed\} \/>\s*\{\/\*[^]*?\*\/\}\s*<UsageAllKey lit=\{lit\} owner=/.test(mgr));
check("the cards are mounted right of the docked panel, for its own chats", /<UsageStrip owner=\{col\.coord\?\.id \?\? ""\} chats=\{\[\.\.\.\(col\.coord \? \[col\.coord\] : \[\]\), \.\.\.col\.panes\]\}/.test(mgr));
check("each pane's token line opens its own card", /toggleUsageOne\(id\)/.test(line) && !/openGraphs/.test(line));
check("the cards and the C-Panel are on the no-overlap list", /USAGEPANES_PANELS/.test(src("tests/lib/no-overlap.mjs")));

/* ------------------------------------------------------------ part 2: the page */
const URL_BASE = process.argv[2];
if (URL_BASE) {
  const { open } = await import("./header-lib.mjs");
  const { USAGEPANES_PANELS, panelBoxes, overlaps, describe } = await import("./lib/no-overlap.mjs");
  const { page, close, errors } = await open(URL_BASE.replace(/\/$/, ""));
  const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
  const now = Date.now();
  const read = { ok: true, now, chats: [tchat(uid(25), steps(now - 60 * M, 30, 100_000)), tchat(uid(41), steps(now - 20 * M, 12, 300_000)), tchat(uid(42), steps(now - 90 * M, 8, 50_000))] };
  const cors = { "access-control-allow-origin": "*", "content-type": "application/json" };
  let ownAsked = 0, helperAsked = 0;
  /* the live site's own route, as it answered on 9 Dec: ok, no chats */
  await page.route("**/api/lanes/tokens", (r) => { ownAsked++; return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, now: Date.now(), chats: [] }) }); });
  await page.route("http://127.0.0.1:47821/lanes/tokens", (r) => { helperAsked++; return r.fulfill({ status: 200, headers: cors, body: JSON.stringify(read) }); });
  await page.route("http://127.0.0.1:47821/lanes/load", (r) => r.fulfill({ status: 200, headers: cors, body: JSON.stringify({ ok: true, at: Date.now(), cores: 16, everyMs: 2000, chats: [{ chat: uid(41), name: "SHELF", mb: 1400, ownMb: 400, parts: [], cpu: 6 }] }) }));
  try {
    const key = page.locator("[data-usage-all-key]").first();
    await key.waitFor({ timeout: 60_000 });
    await key.click();
    const strip = page.locator('[data-usage-strip="all"]');
    await strip.waitFor({ timeout: 15_000 });
    await page.waitForFunction((id) => Number(document.querySelector(`[data-usage-card="${id}"] [data-usage-card-total]`)?.getAttribute("data-usage-card-total")) > 0, uid(41), { timeout: 15_000 }).catch(() => {});
    const cards = await page.locator("[data-usage-card]").evaluateAll((els) => els.map((e) => ({ id: e.getAttribute("data-usage-card"), total: Number(e.querySelector("[data-usage-card-total]")?.getAttribute("data-usage-card-total")), text: e.textContent })));
    check("page: the live site's empty answer no longer hides the Helper's steps", ownAsked > 0 && helperAsked > 0 && cards.some((c) => c.total > 0), `own ${ownAsked}, helper ${helperAsked}`);
    check("page: one key puts every chat's card out, in the panel's order", cards.map((c) => c.id).join() === [uid(25), uid(41), uid(42)].join(), cards.map((c) => c.id.slice(-4)).join());
    const shelf = cards.find((c) => c.id === uid(41));
    check("page: a card condenses tokens, last 10 min, turns, work time, memory and CPU, and the last step", !!shelf && shelf.total === 3_600_000 && /3\.6M/.test(shelf.text) && /in 10 min/.test(shelf.text) && /3 turns · 12 steps/.test(shelf.text) && /worked 11m/.test(shelf.text) && /1\.4 GB/.test(shelf.text) && /6 % of this PC/.test(shelf.text) && /Last: all done here/.test(shelf.text), shelf?.text.slice(0, 220));
    const bad = [];
    for (const w of [1500, 1100, 820]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(500);
      const boxes = await panelBoxes(page, USAGEPANES_PANELS);
      const o = overlaps(boxes);
      const panel = boxes.find((b) => b.name === "C-Panel"), cardsBox = boxes.find((b) => b.name === "usage cards");
      if (o.length || !panel || !cardsBox || cardsBox.x < panel.x + panel.w - 2) bad.push(`${w}px: ${describe(o)} ${JSON.stringify({ panel, cardsBox })}`);
    }
    check("page: the cards extend out right of the C-Panel and never cover it, at three widths", !bad.length, bad.join(" | "));
    await page.setViewportSize({ width: 1500, height: 950 });
    await page.locator("[data-usage-card]").first().hover();
    check("page: hovering a card lights its pane in the C-Panel", await page.evaluate((id) => (document.querySelector("style[data-usage-card-light]")?.textContent ?? "").includes(id), uid(25)));
    /* a pane's own token line: that pane's card alone */
    await page.locator("[data-usage-strip-close]").click();
    const lamp = page.locator(`[data-token-line-pane="${uid(42)}"]`).first();
    await lamp.waitFor({ timeout: 15_000 }).catch(() => {});
    if (await lamp.count()) {
      await lamp.click();
      await page.locator('[data-usage-strip="one"]').waitFor({ timeout: 10_000 }).catch(() => {});
      const one = await page.locator("[data-usage-card]").evaluateAll((els) => els.map((e) => e.getAttribute("data-usage-card")));
      check("page: a pane's token line opens that pane's card alone", one.length === 1 && one[0] === uid(42), one.join());
      await page.locator("[data-usage-strip-all]").click();
      check("page: All chats widens it to every card", (await page.locator("[data-usage-card]").count()) === 3);
    } else check("page: a pane's token line opens that pane's card alone", false, "no token line on the LAMP pane (is its pane open?)");
    await page.locator('[data-head-open="questions"]').first().click();
    await page.waitForTimeout(400);
    check("page: another view right of the panel (Questions) puts the cards away", (await page.locator("[data-usage-strip]").count()) === 0 && (await page.locator('[data-right-space="questions"]').count()) === 1);
    await page.keyboard.press("Escape");
    await key.click();
    await strip.waitFor({ timeout: 5_000 });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    check("page: Escape puts the cards away", (await page.locator("[data-usage-strip]").count()) === 0);
    const errs = errors.filter((e) => !/ResizeObserver|hydrat/i.test(e));
    check("page: no page errors", !errs.length, errs.slice(0, 3).join(" | "));
  } finally { await close(); }
}

const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);

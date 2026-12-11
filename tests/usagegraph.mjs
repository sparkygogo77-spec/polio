/**
 * 📈 USAGEGRAPH (J, 11 Dec 2026): one compact usage graph with real metrics, and every Builder page in a grid of keys.
 * J's words: "i need every page in the builder to be accessible in a grid of buttons … put them all under builder";
 * "every page that doesnt have a designated area to be pointed out"; "i pressed graphs and it took me to this old page";
 * "the 3 dots dont work over the usage"; "make sure theyre not always open but are kept as info"; "group chats by model
 * and effort"; "a slower time chart"; "an avg of tokens per min of its active run time"; "show model and effort"; "make
 * each turn a list or infograph of what it did in order".
 *
 * Part 1, no browser: usage/usageFacts.ts, usage/riseMath.ts (span), home/pages.ts (doors).
 * Part 2 (with a Builder URL): /builder/pages, /builder/usage fed made-up chats, and the ⋯ over the C-Panel's Usage.
 *
 *   node tests/usagegraph.mjs
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/usagegraph.mjs http://localhost:3317
 * Covers: src/features/usage/*, src/features/agents/graphs/GraphsPage.tsx, src/features/home/AllPages.tsx, src/features/home/pages.ts
 */
const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const M = 60_000, now = Date.parse("2026-12-11T09:00:00Z");

const F = await import(new URL("../src/features/usage/usageFacts.ts", import.meta.url).href);
const R = await import(new URL("../src/features/usage/riseMath.ts", import.meta.url).href);
const P = await import(new URL("../src/features/home/pages.ts", import.meta.url).href);

/* Run time leaves idle gaps out; tokens a minute over it. */
const ats = [0, 1, 2, 3, 63, 64].map((m) => now + m * M); // 3 min of work, an hour asleep, 1 min of work
const ms = F.activeMs(ats);
check("run time: an hour's idle gap is left out", ms > 3.5 * M && ms < 5 * M, F.minutesWords(ms));
check("tokens a minute over run time", Math.round(F.perMinute(600_000, 5 * M)) === 120_000 && F.perMinute(5, 0) === 0);

/* A turn's steps, in order, runs of one tool folded. */
const st = (what, kind = "tool", tokens = 1000) => ({ at: now, tokens, out: 10, kind, what, turn: 1 });
const g = F.turnGroups([st("Read: a.ts", "think"), st("Read: b.ts"), st("Edit: a.ts"), st("Read: c.ts"), st("", "reply", 500)]);
check("each turn: runs of the same tool fold, order kept", g.map((x) => `${x.tool}${x.n}`).join(" ") === "Read2 Edit1 Read1 Reply1", g.map((x) => `${x.tool}${x.n}`).join(" "));
check("each turn: a group keeps its tokens, names and thinking", g[0].tokens === 2000 && g[0].names.join() === "a.ts,b.ts" && g[0].thought === 1);

/* Past chats by model and effort. */
const mc = (id, model, effort, tokens, kit) => ({ id, label: id, emoji: "x", colour: "#fff", tokens, model, effort, kit, kind: "lane" });
const rows = F.byModelEffort([mc("a", "claude-opus-5-5", "medium", 10e6, "builder-lane"), mc("b", "claude-opus-5-5", "medium", 4e6, "modelling-lane"), mc("c", "claude-fable-5-2", "low", 20e6), mc("d", undefined, undefined, null)]);
check("by model and effort: one row each, biggest spend first", rows.map((r) => r.key).join(" | ") === "Fable 5.2 · low | Opus 5.5 · medium | Model not known · effort not known", rows.map((r) => r.key).join(" | "));
check("by model and effort: average a chat and its kits", rows[1].avg === 7e6 && rows[1].kits.join() === "builder-lane,modelling-lane");

/* A slower chart: the span cuts the clock, a chat that stopped before it leaves. */
const rc = (id, live, from, n) => ({ id, label: id, emoji: "x", colour: "#fff", kind: "lane", runBy: null, live, mb: null, steps: Array.from({ length: n }, (_, i) => ({ at: from + i * M, tokens: 1000 })) });
const chats = [rc("live", true, now - 30 * M, 30), rc("old", false, now - 200 * M, 10)];
const all = R.riseLay(chats, [], 900, 300, now), ten = R.riseLay(chats, [], 900, 300, now, 10 * M);
check("span: the whole day shows both chats", all.icons.length === 2);
check("span: 10 min drops the chat that stopped hours ago and starts the clock 10 min back", ten.icons.length === 1 && ten.t0 === now - 10 * M, `${ten.icons.length} icons`);
check("span: a chat running across the span's start enters at its total then", ten.icons[0].trail[0].y < 300 && ten.icons[0].total === 30_000);

/* Doors: every page says where its key lives, or is pointed out. */
const pages = P.PAGE_GROUPS.flatMap((x) => x.pages);
check("pages: Graphs is gone, Usage opens its own page, Builder pages is listed", !pages.some((p) => p.id === "graphs") && pages.find((p) => p.id === "usage")?.open.route === "/builder/usage" && pages.some((p) => p.id === "pages"));
check("pages: a route in the bar's ⋯ has a door, one with none is pointed out", P.doorOf({ id: "x", open: { route: "/helix" } }, new Set(["/helix"])) === "The bar's ⋯" && P.doorOf({ id: "y", open: { route: "/loadout" } }, new Set()) === null);

const URL_BASE = process.argv[2]?.replace(/\/$/, "");
if (URL_BASE) {
  const { open } = await import("./header-lib.mjs");
  const { page, close } = await open(URL_BASE);
  const nav = new Set();
  try {
    /* The ⋯ over the C-Panel's Usage: its key opens the page, Usage goes away. */
    const key = page.locator("[data-graphs-key]").first();
    await key.waitFor({ timeout: 120_000 });
    await key.click();
    await page.locator("[data-graphs-stage] [data-graphs-page]").waitFor({ timeout: 60_000 });
    await page.locator("[data-topbar-more-toggle]").click();
    const pagesKey = page.locator("[data-topbar-more]").getByText("Builder pages", { exact: true }).first();
    await pagesKey.click();
    await page.locator("[data-builder-pages]").first().waitFor({ state: "visible", timeout: 60_000 });
    check("the ⋯ over Usage: its Builder pages key opens the grid and Usage steps away", (await page.locator("[data-graphs-stage]").count()) === 0 && await page.locator("[data-builder-pages]").first().isVisible());
    const n = Number(await page.locator("[data-builder-pages]").first().getAttribute("data-builder-pages"));
    const lost = Number(await page.locator("[data-builder-pages]").first().getAttribute("data-builder-pages-lost"));
    const keys = await page.locator("[data-builder-pages-grid] [data-home-page]").count();
    const flags = await page.locator("[data-builder-pages-grid] [data-page-no-door]").count();
    check("grid: every page is a key, those with no area pointed out", n > 30 && keys === n && flags === lost && lost > 0, `${keys} keys, ${flags} with no area`);
    if (await page.locator("[data-topbar-more][data-open]").count()) await page.locator("[data-topbar-more-toggle]").click();
    await page.locator('[data-builder-pages-only="lost"]').click();
    check("grid: one press shows only the pages with no area", (await page.locator("[data-builder-pages-grid] [data-home-page]").count()) === lost);
    nav.add("ok");

    /* The Usage page on its own. */
    await page.goto(`${URL_BASE}/builder/usage`);
    await page.locator("[data-token-rise]").first().waitFor({ timeout: 120_000 });
    const folds = await page.locator("[data-usage-fold]").count(), shut = await page.locator('[data-usage-fold][data-open="0"]').count();
    check("Usage: one graph open, every other part folded shut", folds >= 7 && shut === folds, `${shut}/${folds} shut`);
    const steps = (from, list) => list.map((what, i) => ({ at: from + i * M, tokens: 200_000, out: 100, kind: i === 0 ? "think" : what ? "tool" : "reply", what, turn: 1 }));
    const a = steps(now - 8 * M, ["Read: a.ts", "Read: b.ts", "Edit: a.ts", "Bash: npm test", ""]);
    const b = steps(now - 300 * M, ["Read: x", "Edit: x"]);
    const t = (id, s) => ({ id, total: s.reduce((x, y) => x + y.tokens, 0), out: 0, at: s.at(-1).at, turns: [{ n: 1, at: s[0].at, by: "J", tokens: 0, steps: s.length }], steps: s });
    const u = (id, code, live, model, effort) => ({ id, kind: "lane", n: null, code, name: code, emoji: "🅰️", colour: "#ff6bd6", runBy: null, from: new Date(now - 400 * M).toISOString(), to: null, contextEnd: null, contextPeak: null, compactions: 0, tokens: 1e6, live, model, effort });
    await page.evaluate(({ r, us }) => { window.__tokengraph.seed(r); window.__tokenrise.seed({ usage: us, mb: {} }); }, { r: { ok: true, now, chats: [t("local_a", a), t("local_b", b)] }, us: [u("local_a", "ALPHA", true, "claude-opus-5-5", "medium"), u("local_b", "BETA", false, "claude-fable-5-2", "low")] });
    await page.locator('[data-rise-icon="local_b"]').waitFor({ timeout: 10_000 });
    await page.locator('[data-rise-span="10m"]').click();
    await page.waitForTimeout(300);
    check("slower or faster: 10 min leaves out the chat that stopped hours ago", (await page.locator('[data-rise-icon="local_b"]').count()) === 0 && (await page.locator('[data-rise-icon="local_a"]').count()) === 1);
    await page.locator('[data-rise-span="all"]').click();
    await page.locator('[data-rise-icon="local_a"]').click();
    const pane = page.locator('[data-rise-pane="local_a"]');
    await pane.waitFor({ timeout: 5000 });
    const text = await pane.innerText();
    check("pane: model and effort", /Opus 5\.5/.test(text) && /medium/.test(text), text.split("\n").slice(0, 3).join(" / "));
    check("pane: tokens a minute over its run time", Number(await pane.locator("[data-rise-pane-rate]").getAttribute("data-rise-pane-rate")) > 0 && /a minute/.test(text));
    const groups = await pane.locator("[data-rise-turn-group]").evaluateAll((els) => els.map((e) => e.getAttribute("data-rise-turn-group")));
    check("pane: the turn's steps in order, runs folded, with a strip", groups.join(" ") === "Read Edit Bash Reply" && (await pane.locator("[data-rise-turn-strip]").count()) === 1, groups.join(" "));
    await page.locator('[data-usage-fold-key="models"]').click();
    const mrows = await page.locator("[data-usage-model-row]").evaluateAll((els) => els.map((e) => e.getAttribute("data-usage-model-row")));
    check("a fold opens on a press: past chats grouped by model and effort", mrows.length >= 1, mrows.join(" | "));
    /* No overlaps among the page's parts. */
    const { panelBoxes, overlaps, describe } = await import("./lib/no-overlap.mjs");
    const bad = overlaps(await panelBoxes(page, [["race", '[data-usage-section="rise"]'], ...["models", "tokens", "chatgraph", "now", "cost", "running", "kits", "lengths"].map((f) => [f, `[data-usage-fold="${f}"]`])]));
    check("Usage: no part sits on another", !bad.length, describe(bad));
  } catch (e) {
    check(nav.size ? "the Usage page" : "the ⋯ and the pages grid", false, String(e).slice(0, 900));
  } finally { await close(); }
}
const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);

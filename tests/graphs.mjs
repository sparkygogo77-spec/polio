/**
 * 📈 GRAPHS (J, 28 Nov 2026): "a 3d x y graph that shows the peaks of coordinator chat lengths as its own trendline …
 * then … bar graphs of its chats and how many tokens those used … size and color and icon … token size and name".
 *
 * Part 1, no browser: a Pleo folder in temp (usage.json with three coordinators, one compacted, and their chats;
 * lanes.json with a colour J picked and a live chat usage.json has not read). The Helper's read hands over names,
 * colours and sums only (no transcript path, no cli id, nothing key-shaped); a compacted coordinator is not a
 * measured peak and stays out of the line; the line's verdict is said plainly; one row per coordinator, newest first,
 * bars by tokens; what is missing is said. Then the real handovers/usage.json, when this PC has one: the sentence.
 * Part 2 (with a Builder URL): the chart key in the C-Panel's head opens the page in the workspace with the board out
 * of sight, the spheres, the trend and the bar rows show, and Escape puts it away.
 *
 *   node tests/graphs.mjs
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/graphs.mjs http://localhost:3135
 * Covers: helper/server/usage.ts, helper/server/server.ts (/lanes/usage), src/app/api/lanes/usage, src/features/agents/graphs/
 */
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const results = [];
const check = (name, ok, detail = "") => { results.push(!!ok); console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const here = dirname(fileURLToPath(import.meta.url));

let usage, model;
try {
  usage = await import("../helper/server/usage.ts");
  model = await import("../src/features/agents/graphs/model.ts");
} catch (e) { check("the graphs reader and model exist", false, String(e.message).slice(0, 120)); console.log("\n0 of 1 passed"); process.exit(1); }

const dir = mkdtempSync(join(tmpdir(), "graphs-"));
const hand = join(dir, "handovers"); mkdirSync(hand);
const chat = (o) => ({ cli: "5b9192ae-SECRET-CLI", src: "C:/Users/x/.claude/projects/SECRET.jsonl", ate: [{ kind: "shell" }], state: "done", jMessages: 1, tokens: { total: 0 }, compactions: 0, ...o });
writeFileSync(join(hand, "usage.json"), JSON.stringify({ updated: "2026-11-28T03:00:00Z", chats: {
  local_c1: chat({ id: "local_c1", kind: "coordinator", n: 1, code: "ONE", emoji: "🧭", from: "2026-11-01T00:00:00Z", contextEnd: 400_000, tokens: { total: 9e7 } }),
  local_c2: chat({ id: "local_c2", kind: "coordinator", n: 2, code: "TWO", emoji: "🧽", from: "2026-11-05T00:00:00Z", contextEnd: 90_000, compactions: 2, tokens: { total: 5e7 } }),
  local_c3: chat({ id: "local_c3", kind: "coordinator", n: 3, code: "THREE", emoji: "🔵", from: "2026-11-10T00:00:00Z", contextEnd: 200_000, tokens: { total: 2e7 } }),
  local_a: chat({ id: "local_a", kind: "lane", code: "ALPHA", emoji: "📈", runBy: "local_c1", from: "2026-11-01T02:00:00Z", tokens: { total: 3e6 } }),
  local_b: chat({ id: "local_b", kind: "lane", code: "BETA", emoji: "🧪", runBy: "local_c1", from: "2026-11-01T03:00:00Z", tokens: { total: 6e6 } }),
  local_k: chat({ id: "local_k", kind: "lane", code: "KEYED", name: "sk-ant-abcdefghijklmnop", emoji: "🔑", runBy: "local_c3", from: "2026-11-10T02:00:00Z", tokens: { total: 1e6 } }),
} }));
writeFileSync(join(hand, "lanes.json"), JSON.stringify({ coordinators: [{ id: "local_c3", colour: "#bd2e90", chats: [{ id: "local_new", code: "NEW", emoji: "🆕", contextTokens: 50_000, state: "work" }] }] }));

const u = usage.readUsage(hand);
check("the read answers", u.ok && u.chats.length === 7, u.ok ? `${u.chats.length} chats` : u.error);
const text = JSON.stringify(u);
check("no transcript path, cli id or breakdown leaves the PC", !/SECRET|\.jsonl|"ate"|"cli"/.test(text));
check("nothing key-shaped leaves the PC", !text.includes("sk-ant"));
check("J's colour from lanes.json wins", u.chats.find((c) => c.id === "local_c3")?.colour === "#bd2e90");
check("a live chat usage.json has not read shows with no spend", u.chats.some((c) => c.id === "local_new" && c.live && c.tokens === null && c.runBy === "local_c3"));
check("no usage.json says so", usage.readUsage(join(dir, "none")).ok === false);

const pts = model.peaks(u.chats);
check("one point per coordinator, oldest first", pts.map((p) => p.label).join() === "C1,C2,C3", pts.map((p) => p.label).join());
check("the compacted coordinator is not a measured peak", pts.find((p) => p.label === "C2")?.measured === false);
const t = model.trend(pts);
check("the line runs through measured peaks only and falls", t?.count === 2 && t.verdict === "falls", JSON.stringify(t && { count: t.count, v: t.verdict }));
check("the sentence says it plainly", /^Falling: peaks drop about \d+k tokens a day across 2 coordinators/.test(model.says(t)), model.says(t));
const rs = model.rows(u.chats);
check("one row per coordinator with chats, newest first", rs.map((r) => r.label).join() === "C3,C1", rs.map((r) => r.label).join());
check("bars carry emoji, name, colour and tokens", rs[1]?.bars.map((b) => `${b.emoji}${b.label}:${b.tokens}`).join() === "📈ALPHA:3000000,🧪BETA:6000000" && rs[1].bars.every((b) => /^#[0-9a-f]{6}$/.test(b.colour)));
check("a chat not read yet is counted, not drawn", rs[0]?.unmeasured === 1 && rs[0].bars.length === 1);
const gaps = model.missing(u.chats);
check("the page says what is missing", gaps.some((g) => g.startsWith("1 of 3 coordinators compacted")) && gaps.some((g) => g.startsWith("1 chat has not been read for tokens")), gaps.join(" | "));
check("short numbers", model.short(359_445) === "359k" && model.short(37_541_078) === "37.5M");
rmSync(dir, { recursive: true, force: true });

const real = resolve(here, "..", "..", "handovers");
if (existsSync(join(real, "usage.json"))) {
  const r = usage.readUsage(real);
  const rp = r.ok ? model.peaks(r.chats) : [], rt = model.trend(rp);
  console.log(`        this PC: ${rp.length} coordinators, ${rp.filter((p) => p.measured).length} measured peaks. ${model.says(rt)}`);
  check("this PC's numbers read", r.ok && rp.length > 0);
}

const url = process.argv[2];
if (url) {
  /* The C-Panel docked over the sol face board, with a stand-in Helper (header-lib.mjs); the numbers come from this PC's Builder route. */
  const { open } = await import("./header-lib.mjs");
  const { page, close } = await open(url.replace(/\/$/, ""));
  try {
    const key = page.locator("[data-graphs-key]").first();
    await key.waitFor({ timeout: 90_000 });
    check("the chart key is in the C-Panel's head", await key.evaluate((el) => !!el.closest("[data-head-icons]")));
    await key.click();
    await page.locator("[data-graphs-says]").waitFor({ timeout: 20_000 });
    const s = await page.evaluate(() => ({
      says: document.querySelector("[data-graphs-says]")?.textContent ?? "",
      points: document.querySelectorAll("[data-graphs-point]").length,
      trend: document.querySelector("[data-graphs-trend]")?.getAttribute("data-graphs-trend") ?? "",
      rows: document.querySelectorAll("[data-graphs-row]").length,
      bars: document.querySelectorAll("[data-graphs-bar]").length,
      emoji: [...document.querySelectorAll("[data-graphs-bar]")].slice(0, 3).map((b) => b.textContent),
      board: (() => { const b = document.querySelector("[data-studio-scroll]"); return b ? getComputedStyle(b).visibility : "none"; })(),
      stage: (() => { const r = document.querySelector("[data-graphs-stage]")?.getBoundingClientRect(); return r ? r.width * r.height : 0; })(),
    }));
    console.log("       ", JSON.stringify(s).slice(0, 400));
    check("the page opens in the workspace, board out of sight", s.stage > 100_000 && s.board !== "visible");
    check("the sentence says whether it falls", /^(Falling|Rising|Flat)/.test(s.says), s.says);
    check("a sphere per coordinator and the trendline", s.points > 2 && !!s.trend);
    check("bar rows with emoji, count and name", s.rows > 0 && s.bars > 0 && s.emoji.every((x) => /\d/.test(x)));
    if (process.env.GRAPHS_SHOT) { await page.screenshot({ path: process.env.GRAPHS_SHOT }); await page.locator("[data-graphs-rows]").scrollIntoViewIfNeeded(); await page.screenshot({ path: process.env.GRAPHS_SHOT.replace(/.png$/, "-bars.png") }); }
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    check("Escape puts it away", (await page.locator("[data-graphs-stage]").count()) === 0);
  } finally { await close(); }
}

const passed = results.filter(Boolean).length;
console.log(`\n${passed} of ${results.length} passed`);
process.exit(passed === results.length ? 0 : 1);

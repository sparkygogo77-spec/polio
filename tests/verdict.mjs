#!/usr/bin/env node
/**
 * 👍 VERDICT (J, 1 Dec 2026: "I should be able to give prompts to everything with a button like pick, bad attempt, and
 * try again or 3 levels but each promptable of course and each option capable of a different selection but only one
 * pick at a time").
 *
 *   0. pure (verdictRules.ts): each option keeps its own verdict; one Pick a question (picking another moves it, the
 *      other marks stay); the press row and the note an older Helper gets; the answer a Pick writes;
 *   1. the Helper (lanes.ts): a `verdict` press lands in console-presses.json with option, level and words; a wrong
 *      level is refused;
 *   2. the Builder, Questions: every option has Pick, Bad attempt, Try again; a press opens a prompt line; Enter sends
 *      the words as a verdict row; Try again on another option of the same question keeps both; Pick sends its row,
 *      answers the question (so it leaves the list) and pressing it twice sends with no words;
 *   3. no page errors.
 *
 *   npx next dev -p 3292
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/verdict.mjs http://localhost:3292
 *
 * Covers: src/features/verdict/verdictRules.ts, src/features/verdict/verdictStore.ts, src/features/verdict/VerdictButtons.tsx,
 * src/features/agents/inbox/InboxCard.tsx, src/features/agents/RoundSwap.tsx, helper/server/lanes.ts
 */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3292").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- 0. pure ---- */
const V = await import("../src/features/verdict/verdictRules.ts");
let all = {};
all = V.giveVerdict(all, "q1", "a", "bad", " too dark ", "t1");
all = V.giveVerdict(all, "q1", "b", "again", "", "t2");
all = V.giveVerdict(all, "q1", "c", "pick", "the best one", "t3");
check("each option keeps its own verdict (A bad, B try again, C pick)", all.q1.a.level === "bad" && all.q1.a.words === "too dark" && all.q1.b.level === "again" && all.q1.c.level === "pick", JSON.stringify(all));
all = V.giveVerdict(all, "q1", "b", "pick", "", "t4");
check("only one Pick a question: picking B moves it off C, A's bad attempt stays", V.pickOf(all, "q1") === "b" && !all.q1.c && all.q1.a.level === "bad", JSON.stringify(all.q1));
all = V.giveVerdict(all, "q2", "a", "pick", "", "t5");
check("a Pick in another question leaves this one's alone", V.pickOf(all, "q1") === "b" && V.pickOf(all, "q2") === "a");
all = V.giveVerdict(all, "q2", "a", null);
check("a cleared option goes, and an empty question with it", !("q2" in all));
check("the press row: kind verdict, option, level, words", JSON.stringify(V.verdictPress("q1", "a", "bad", " too dark ")) === JSON.stringify({ kind: "verdict", target: "q1", option: "a", level: "bad", text: "too dark" }) && !("text" in V.verdictPress("q1", "a", "again", "  ")));
check("the note an older Helper gets says it in words", V.verdictNote("b", "again", "bigger eyes") === "Try again: B. bigger eyes" && V.verdictNote("c", "pick", "") === "Pick: C");
check("the answer a Pick writes: the key, then the words", V.pickAnswer("b", "") === "b" && V.pickAnswer("b", " warmer ") === "b: warmer");
check("tags: one seeded, \"life stages\", meaning the four stages", V.tagsOrSeed(null).length === 1 && V.tagsOrSeed(null)[0].name === "life stages" && /baby, young, adolescent and adult/.test(V.tagsOrSeed(null)[0].means) && V.tagsOrSeed([]).length === 0);
const T = V.addTag(V.tagsOrSeed(null), V.cleanTag("  four   legs ", "walks on four legs"));
check("a new tag goes first, one of the same name replaces it, an empty one is refused", T.map((t) => t.name).join() === "four legs,life stages" && V.addTag(T, { name: "Four Legs", means: "x" })[0].means === "x" && V.addTag(T, { name: "Four Legs", means: "x" }).length === 2 && V.cleanTag("x", " ") === null);
check("ticked tags ride on the press and in the older Helper's note", JSON.stringify(V.verdictPress("q", "a", "again", "", [T[0]]).tags) === JSON.stringify([{ name: "four legs", means: "walks on four legs" }]) && /Tags \(do these\): four legs = walks on four legs/.test(V.verdictNote("a", "again", "", [T[0]])));
check("three buttons, in this order, no other scale", V.LEVELS.join() === "pick,bad,again" && V.LEVELS.map((l) => V.LEVEL_WORDS[l]).join() === "Pick,Bad attempt,Try again");

/* ---- 0b. one card size (J, 1 Dec: "my questions need to all be the same size even if they don't have an image") ---- */
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const OC = src("src/features/verdict/OptionCard.tsx"), FV = src("src/features/feed/FeedView.tsx"), RS = src("src/features/agents/RoundSwap.tsx"), QS = src("src/features/agents/panel/QuestionStack.tsx");
check("one shared size: OPTION_ASPECT, and a grid whose rows are all as tall as the tallest", OC.includes('OPTION_ASPECT = "16 / 10"') && OC.includes('gridAutoRows: "1fr"'));
check("Feed: an option with no picture gets the plain panel, in the same-size grid", FV.includes(": <PlainOption optionKey={o.key} label={o.label}") && FV.includes("sameSizeGrid(210)") && FV.includes('aspectRatio: "16 / 10"'));
check("rounds and the swap view: a take with no picture shows its words in the picture's box", RS.split("plain={{ key: ").length === 3 && RS.includes("plain ? <PlainOption optionKey={plain.key} label={plain.label} desc={plain.desc} w={w} h={h}"));
check("the question stack: the same plain panel", QS.includes("<PlainOption optionKey={o.key}"));

/* ---- 1. the Helper ---- */
const root = mkdtempSync(join(tmpdir(), "verdict-"));
const handovers = join(root, "handovers");
mkdirSync(handovers, { recursive: true });
const PRESSES = join(handovers, "console-presses.json");
const presses = () => (existsSync(PRESSES) ? JSON.parse(readFileSync(PRESSES, "utf8")) : []);
const HL = await import("../helper/server/lanes.ts");
const p1 = HL.pressLanes(join(root, "p.json"), { kind: "verdict", target: "q1", option: "a", level: "bad", text: "too\r\ndark" }, new Date("2026-12-01T10:00:00Z"));
const row = JSON.parse(readFileSync(join(root, "p.json"), "utf8"))[0];
check("the Helper keeps a verdict press: option, level and words", p1.ok && row.kind === "verdict" && row.option === "a" && row.level === "bad" && row.text === "too\ndark" && row.from === "builder", JSON.stringify(row));
const p2 = HL.pressLanes(join(root, "p.json"), { kind: "verdict", target: "q1", option: "a", level: "great" });
check("…and refuses a level that is not pick, bad or again", !p2.ok && p2.status === 400);
HL.pressLanes(join(root, "p.json"), { kind: "verdict", target: "q1", option: "b", level: "again", tags: [{ name: "life stages", means: "baby, young, adolescent and adult" }] });
const row2 = JSON.parse(readFileSync(join(root, "p.json"), "utf8"))[1];
check("the Helper keeps ticked tags on the press", row2?.tags?.[0]?.name === "life stages" && /adolescent/.test(row2.tags[0].means), JSON.stringify(row2));
check("…and refuses a tag with no meaning", HL.pressLanes(join(root, "p.json"), { kind: "note", target: "q1", text: "x", tags: [{ name: "x", means: "" }] }).status === 400);

/* ---- 2. the Builder ---- */
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C = { id: uid(22), name: "Coordinator 22", lane: "coordinator-22", code: "C22", emoji: "🧭", kind: "coordinator", state: "work", lastSeen: ago(1), turns: 3 };
const SHELF = { id: uid(31), name: "Shelf", lane: "shelf", code: "SHELF", emoji: "📚", kind: "lane", state: "need", runBy: C.id, lastSeen: ago(2), turns: 1 };
const Q = (id, order, question) => ({ id, order, about: "shelf", question, asked: ago(10 + order), answer: "", answeredAt: "",
  options: [{ key: "a", label: `${id} the plain way`, desc: "A long line about what it gives, long enough to wrap onto two or three lines in the card so this option would be the tallest one if the cards were not all one size." }, { key: "b", label: `${id} the careful way` }, { key: "c", label: `${id} the odd way` }] });
const LANES = join(handovers, "lanes.json");
writeFileSync(LANES, JSON.stringify({ updated: ago(0), decisions: [Q("shelf-order", 1, "Which jump comes first?"), Q("shelf-size", 2, "How tall is the shelf?")], merges: [], checks: [], iterations: [],
  coordinators: [{ id: "c22", name: "Coordinator 22", chats: [C, SHELF] }] }, null, 1));
const question = (id) => JSON.parse(readFileSync(LANES, "utf8")).decisions.find((d) => d.id === id);

let live = null;
try {
  const Sv = await import("../helper/server/server.ts");
  const { Pairing } = await import("../helper/server/pairing.ts");
  const runner = { subscribe: () => () => {}, snapshot: () => [], submit: async () => ({}), control: async () => ({ ok: true }) };
  live = await Sv.startHelperServer({ runner, pairing: new Pairing({ show() {} }), port: 0, builderOrigin: new URL(BASE).origin, lanes: { file: LANES, beats: join(root, "beats") } });
} catch (e) { check("a stand-in Helper", false, String(e?.stack ?? e).slice(0, 300)); }
const call = (port, path, { origin = null, method = "GET", body = null } = {}) => new Promise((resolve, reject) => {
  const headers = { ...(origin ? { origin } : {}), ...(body !== null ? { "content-type": "application/json" } : {}) };
  const req = request({ host: "127.0.0.1", port, path, method, headers }, (res) => { const parts = []; res.on("data", (c) => parts.push(c)); res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, buf: Buffer.concat(parts) })); });
  req.on("error", reject); if (body !== null) req.write(body); req.end();
});
async function forward(route) {
  const r = route.request(), u = new URL(r.url());
  if (!live || !(u.pathname === "/health" || u.pathname.startsWith("/lanes"))) return route.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  const res = await call(live.port, u.pathname + u.search, { origin: r.headers()["origin"] ?? null, method: r.method(), body: r.method() === "POST" ? r.postData() ?? "" : null });
  const headers = Object.fromEntries(Object.entries(res.headers).filter(([k]) => !["connection", "transfer-encoding", "keep-alive", "date"].includes(k)));
  return route.fulfill({ status: res.status, headers, body: res.buf });
}
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
await ctx.route(`${HELPER}/**`, forward);
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await openBoard(page, BASE, "solface");
await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 }).catch(() => {});
await page.waitForTimeout(1200);
if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
await page.waitForSelector('[data-head-open="questions"]', { timeout: 30_000 }).catch(() => {});
await page.locator('[data-head-open="questions"]').first().click().catch(() => {});
await page.waitForSelector('[data-inbox-question="shelf-order"]', { timeout: 15_000 }).catch(() => {});
const Qo = (q, o) => `[data-inbox-question="${q}"] [data-inbox-option="${o}"]`;
const buttons = await page.evaluate(() => [...document.querySelectorAll('[data-inbox-question="shelf-order"] [data-inbox-option]')].map((o) => [...o.querySelectorAll("[data-verdict-button]")].map((b) => b.textContent).join("|")));
check("every option has Pick, Bad attempt, Try again", buttons.length === 3 && buttons.every((b) => b === "Pick|Bad attempt|Try again"), JSON.stringify(buttons));
const heights = await page.evaluate(() => [...document.querySelectorAll('[data-inbox-question="shelf-order"] [data-inbox-option]')].map((o) => Math.round(o.getBoundingClientRect().height)));
check("VERDICT 3: every option card in a question is the same size, a long line or not", heights.length === 3 && new Set(heights).size === 1, JSON.stringify(heights));

await page.locator(`${Qo("shelf-order", "a")} [data-verdict-button="bad"]`).click();
const line = await page.locator(`${Qo("shelf-order", "a")} [data-verdict-line="bad"] [data-verdict-words]`).count();
check("a press opens a small prompt line for the words", line === 1 && (await page.locator(`${Qo("shelf-order", "a")} [data-verdict-words]`).getAttribute("placeholder")) === "What is wrong with it? (optional)");
check("…and sends nothing yet", presses().length === 0);
await page.locator(`${Qo("shelf-order", "a")} [data-verdict-words]`).fill("the jump is too slow");
await page.keyboard.press("Enter");
await page.waitForFunction(() => document.querySelector('[data-inbox-question="shelf-order"] [data-inbox-option="a"] [data-verdict]')?.getAttribute("data-verdict-level") === "bad", null, { timeout: 8000 }).catch(() => {});
let p = presses();
check("Enter sends a verdict row with the option, level and words", p.length === 1 && p[0].kind === "verdict" && p[0].target === "shelf-order" && p[0].option === "a" && p[0].level === "bad" && p[0].text === "the jump is too slow", JSON.stringify(p));
check("…the option shows Bad attempt lit, with his words, and the question stays open", (await page.locator(`${Qo("shelf-order", "a")} [data-verdict-button="bad"]`).getAttribute("aria-pressed")) === "true" && /too slow/.test(await page.locator(`${Qo("shelf-order", "a")} [data-verdict-said]`).textContent().catch(() => "")) && question("shelf-order").answer === "");

await page.locator(`${Qo("shelf-order", "b")} [data-verdict-button="again"]`).click();
await page.locator(`${Qo("shelf-order", "b")} [data-verdict-words]`).fill("try it with two jumps");
/* 🏷 tags: the seeded "life stages" is offered; a new tag is named once and offered on the next prompt too. */
check("the prompt line offers the seeded tag \"life stages\"", (await page.locator(`${Qo("shelf-order", "b")} [data-tag="life stages"]`).count()) === 1);
await page.locator(`${Qo("shelf-order", "b")} [data-tag="life stages"]`).click();
await page.locator(`${Qo("shelf-order", "b")} [data-tag-add]`).click();
await page.locator(`${Qo("shelf-order", "b")} [data-tag-new-name]`).fill("four legs");
await page.locator(`${Qo("shelf-order", "b")} [data-tag-new-means]`).fill("Every creature walks on four legs.");
await page.keyboard.press("Enter");
check("a new tag is kept and ticked; Enter in it does not send", (await page.locator(`${Qo("shelf-order", "b")} [data-tag="four legs"]`).getAttribute("aria-pressed")) === "true" && presses().length === 1);
await page.locator(`${Qo("shelf-order", "b")} [data-verdict-send]`).click();
await page.waitForFunction(() => document.querySelector('[data-inbox-question="shelf-order"] [data-inbox-option="b"] [data-verdict]')?.getAttribute("data-verdict-level") === "again", null, { timeout: 8000 }).catch(() => {});
check("the ticked tags travel with the press, each with what it means", JSON.stringify(presses()[1]?.tags?.map((t) => t.name)) === JSON.stringify(["life stages", "four legs"]) && /baby, young, adolescent and adult/.test(presses()[1]?.tags?.[0]?.means ?? ""), JSON.stringify(presses()[1]));
await page.locator(`${Qo("shelf-order", "c")} [data-verdict-button="again"]`).click();
check("…and the new tag is offered on the next prompt, not ticked", (await page.locator(`${Qo("shelf-order", "c")} [data-tag="four legs"]`).getAttribute("aria-pressed")) === "false");
await page.waitForFunction(() => document.querySelector('[data-inbox-question="shelf-order"] [data-inbox-option="b"] [data-verdict]')?.getAttribute("data-verdict-level") === "again", null, { timeout: 8000 }).catch(() => {});
check("Try again on another option keeps both verdicts", presses().length === 2 && presses()[1].level === "again" && (await page.locator(`${Qo("shelf-order", "a")} [data-verdict]`).getAttribute("data-verdict-level")) === "bad");

await page.locator(`${Qo("shelf-order", "c")} [data-verdict-button="pick"]`).click();
await page.locator(`${Qo("shelf-order", "c")} [data-verdict-words]`).fill("simplest");
await page.keyboard.press("Enter");
await page.waitForFunction(() => !document.querySelector('[data-inbox-question="shelf-order"]'), null, { timeout: 10_000 }).catch(() => {});
p = presses();
check("Pick sends its row and answers the question, so it leaves the list", p[2]?.level === "pick" && p[2]?.option === "c" && p[2]?.text === "simplest" && question("shelf-order").answer === "c: simplest" && (await page.locator('[data-inbox-question="shelf-order"]').count()) === 0, JSON.stringify({ p: p[2], a: question("shelf-order").answer }));
const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.verdicts") ?? "{}"));
check("the verdicts are kept for this browser: A bad, B try again, C pick", kept["shelf-order"]?.a?.level === "bad" && kept["shelf-order"]?.b?.level === "again" && kept["shelf-order"]?.c?.level === "pick", JSON.stringify(kept));

await page.locator(`${Qo("shelf-size", "b")} [data-verdict-button="pick"]`).dblclick();
await page.waitForFunction(() => !document.querySelector('[data-inbox-question="shelf-size"]'), null, { timeout: 10_000 }).catch(() => {});
check("pressing Pick twice sends it with no words", question("shelf-size").answer === "b" && presses().at(-1)?.option === "b" && !("text" in (presses().at(-1) ?? {})), JSON.stringify(presses().at(-1)));

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
await live?.close?.();
const failed = results.filter((r) => !r).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);

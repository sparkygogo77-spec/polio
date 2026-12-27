#!/usr/bin/env node
/**
 * ⭐ RATE10 (J, 11 Dec 2026): "give me a new way to rate instead of pick bad or try again, let me give it a 1/10 rating
 * each in a fun and interactive way each option"; "I should be able to give positive feedback without having to pick
 * and provide tags, make sure my tags save for each option when i add them"; "all the tags are the same my custom ones
 * didnt save".
 *
 *   0. pure: a rating is kept on the option (bad for 1 to 4, again for 5 to 10), a Pick keeps it, an option that loses
 *      the pick keeps its rating; the press and the note lead with "Rated n/10 (word)"; a tag needs only its name;
 *   1. the Builder (Questions): every option has ten pips; pointing at one shows its face and word; one press sends the
 *      rating at once (no Pick needed); the keys rate too; the rating, the Pick and the tags never overlap, in a card or
 *      across cards;
 *   2. tags: a tag ticked on one option stays on that option only, stays after a press, goes to the chat when the option
 *      is already rated, and is still there after a reload; a new tag with only a name, left by clicking away, is kept;
 *   3. no page errors.
 *
 *   npx next dev --webpack -p 3315
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/rate10.mjs http://localhost:3315
 *
 * Covers: src/features/verdict/RateTen.tsx, src/features/verdict/VerdictButtons.tsx, src/features/verdict/TagChips.tsx,
 * src/features/verdict/verdictRules.ts, src/features/verdict/verdictStore.ts, src/features/verdict/outbox.ts
 */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";
import { overlaps, describe } from "./lib/no-overlap.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3315").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- 0. pure ---- */
const V = await import("../src/features/verdict/verdictRules.ts");
let all = V.giveVerdict({}, "q", "a", V.levelOfScore(9), "", "t1", 9);
all = V.giveVerdict(all, "q", "b", V.levelOfScore(2), "too flat", "t2", 2);
check("a rating stays on its option: 9 rides as 'again', 2 as 'bad'", all.q.a.score === 9 && all.q.a.level === "again" && all.q.b.score === 2 && all.q.b.level === "bad", JSON.stringify(all));
all = V.giveVerdict(all, "q", "a", "pick", "", "t3");
check("a Pick keeps the rating the option had", all.q.a.level === "pick" && all.q.a.score === 9, JSON.stringify(all.q.a));
all = V.giveVerdict(all, "q", "b", "pick", "", "t4");
check("an option that loses the pick keeps its rating (as that rating)", all.q.a.level === "again" && all.q.a.score === 9 && all.q.b.level === "pick", JSON.stringify(all.q));
const vp = V.verdictPress("q", "a", "again", "the glow is lovely", [{ name: "glow", means: "x" }], 9);
check("the press leads with the rating: 'Rated 9/10 (Love it): …'", vp.kind === "verdict" && vp.level === "again" && vp.text === "Rated 9/10 (Love it): the glow is lovely" && vp.tags[0].name === "glow", JSON.stringify(vp));
check("a rating with no words is its own words", V.verdictPress("q", "a", "bad", "", [], 1).text === "Rated 1/10 (Bin it)");
check("the note for an older Helper says it too", V.verdictNote("c", "again", "", [], 10) === "Rated 10/10 (Perfect): C");
check("the keys: 1 to 9, 0 for 10, nothing else", V.scoreOfKey("7") === 7 && V.scoreOfKey("0") === 10 && V.scoreOfKey("a") === null);
check("a tag with only a name is kept (what it means is filled in)", V.cleanTag(" glow eyes ", "")?.name === "glow eyes" && /glow eyes/.test(V.cleanTag("glow eyes", "").means) && V.cleanTag("  ", " ") === null && V.cleanTag("  ", "x")?.name === "x");
check("every score has a face, a word and a colour", V.SCORES.every((n) => V.SCORE_FACE[n]?.face && V.SCORE_FACE[n]?.word && V.scoreColour(n)));

/* ---- the stand-in Helper and the board ---- */
const root = mkdtempSync(join(tmpdir(), "rate10-"));
const handovers = join(root, "handovers");
mkdirSync(handovers, { recursive: true });
const PRESSES = join(handovers, "console-presses.json");
const presses = () => (existsSync(PRESSES) ? JSON.parse(readFileSync(PRESSES, "utf8")) : []);
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C = { id: uid(84), name: "Coordinator 84", lane: "coordinator-84", code: "C84", emoji: "🧭", kind: "coordinator", state: "work", lastSeen: ago(1), turns: 3 };
const LANE = { id: uid(85), name: "Rate", lane: "rate10", code: "RATE10", emoji: "⭐", kind: "lane", state: "need", runBy: C.id, lastSeen: ago(2), turns: 1 };
const LANES = join(handovers, "lanes.json");
writeFileSync(LANES, JSON.stringify({ updated: ago(0), decisions: [{ id: "lantern-take", order: 1, about: "rate10", question: "Which red lantern?", asked: ago(10), answer: "", answeredAt: "", multi: false,
  options: [{ key: "a", label: "Red Lantern P1a" }, { key: "b", label: "Red Lantern P1b" }, { key: "c", label: "Red Battery Anim1" }] }], merges: [], checks: [],
  coordinators: [{ id: "c84", name: "Coordinator 84", chats: [C, LANE] }] }, null, 1));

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
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 } });
await ctx.route(`${HELPER}/**`, forward);
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: null, beats: [], now: Date.now() }) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(30_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
async function openQuestions() {
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 }).catch(() => {});
  await page.waitForTimeout(1200);
  if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
  await page.waitForSelector('[data-head-open="questions"]', { timeout: 30_000 }).catch(() => {});
  await page.locator('[data-head-open="questions"]').first().click().catch(() => {});
  await page.waitForSelector('[data-inbox-question="lantern-take"]', { timeout: 15_000 }).catch(() => {});
}
await openBoard(page, BASE, "solface");
await openQuestions();
const O = (o) => `[data-inbox-question="lantern-take"] [data-inbox-option="${o}"]`;
const level = (o) => page.locator(`${O(o)} [data-verdict]`).first().getAttribute("data-verdict-level");

/* ---- 1. the rating ---- */
check("every option has ten pips, and Bad attempt / Try again are gone", (await page.locator(`${O("a")} [data-rate-pip]`).count()) === 10 && (await page.locator(`${O("b")} [data-rate-pip]`).count()) === 10 && (await page.locator(`${O("a")} [data-verdict-button="bad"], ${O("a")} [data-verdict-button="again"]`).count()) === 0);
await page.locator(`${O("a")} [data-rate-pip="9"]`).hover();
await page.waitForTimeout(400);
const said9 = (await page.locator(`${O("a")} [data-rate-said]`).textContent()) ?? "";
const lit = await page.locator(`${O("a")} [data-rate-pip]`).evaluateAll((els) => els.map((e) => getComputedStyle(e).backgroundColor));
check("pointing at 9 shows its face and word, and lights pips 1 to 9 only", /🤩/.test(said9) && /9\/10 Love it/.test(said9) && new Set(lit.slice(0, 9)).size >= 1 && lit[9] !== lit[8], `${said9} ${lit.slice(7).join(" ")}`);
const lit3 = await (async () => { await page.locator(`${O("a")} [data-rate-pip="3"]`).hover(); await page.waitForTimeout(400); return page.locator(`${O("a")} [data-rate-pip="1"]`).evaluate((e) => getComputedStyle(e).backgroundColor); })();
check("…and the colour follows the score (a 3 is not a 9's colour)", lit3 !== lit[0], `${lit3} vs ${lit[0]}`);
await page.locator(`${O("a")} [data-rate-pip="9"]`).click();
await page.waitForFunction((s) => document.querySelector(s)?.getAttribute("data-rate-score") === "9", `${O("a")} [data-rate10]`, { timeout: 8000 }).catch(() => {});
await page.waitForTimeout(800);
let p = presses();
check("ONE press on 9 sent the rating at once, as positive feedback with no Pick", p.length === 1 && p[0].kind === "verdict" && p[0].option === "a" && p[0].level === "again" && p[0].text === "Rated 9/10 (Love it)", JSON.stringify(p));
check("the option shows its 9 (and the question is not answered by it)", (await page.locator(`${O("a")} [data-rate10]`).getAttribute("data-rate-score")) === "9" && (await level("a")) === "again" && (await page.locator('[data-inbox-question="lantern-take"]').count()) === 1);
await page.locator(`${O("c")} [data-rate-pip="5"]`).focus();
await page.keyboard.press("2");
await page.waitForTimeout(1200);
p = presses();
check("with the row focused, the key 2 rates C a 2 (a 'bad')", p.length === 2 && p[1].option === "c" && p[1].level === "bad" && /^Rated 2\/10/.test(p[1].text ?? ""), JSON.stringify(p.slice(1)));
const boxes = [];
for (const o of ["a", "b", "c"]) for (const [n, s] of [["rating", "[data-rate10]"], ["pick", '[data-verdict-button="pick"]'], ["tags", "[data-verdict-tags]"]]) {
  const b = await page.locator(`${O(o)} ${s}`).first().boundingBox().catch(() => null);
  if (b && b.width > 1 && b.height > 1) boxes.push({ name: `${o.toUpperCase()} ${n}`, x: b.x, y: b.y, w: b.width, h: b.height });
}
const cards = [];
for (const o of ["a", "b", "c"]) { const b = await page.locator(O(o)).first().boundingBox(); if (b) cards.push({ o, ...b }); }
const outside = boxes.filter((b) => { const c = cards.find((k) => k.o === b.name[0].toLowerCase()); return c && (b.x < c.x - 1 || b.x + b.w > c.x + c.width + 1); });
check("the rating, the Pick and the tags never share pixels, and stay inside their own card", overlaps(boxes.map((b) => ({ ...b, a: b.name }))).length === 0 && outside.length === 0 && boxes.length >= 6, `${describe(overlaps(boxes.map((b) => ({ ...b, a: b.name }))))} outside: ${outside.map((b) => b.name).join()} (${boxes.length} boxes)`);

/* ---- 2. tags ---- */
await page.mouse.move(5, 5);
await page.locator(O("a")).hover();
await page.waitForSelector(`${O("a")} [data-tag="life stages"]`, { timeout: 5000 }).catch(() => {});
await page.locator(`${O("a")} [data-tag="life stages"]`).click();
await page.waitForTimeout(2800);
p = presses();
check("a tag ticked on A (already rated) goes to the chat with A's rating", p.length === 3 && p[2].option === "a" && p[2].tags?.[0]?.name === "life stages" && /^Rated 9\/10/.test(p[2].text ?? ""), JSON.stringify(p.slice(2)));
await page.locator(O("b")).hover();
await page.waitForSelector(`${O("b")} [data-tag-chips]`, { timeout: 5000 }).catch(() => {});
check("B does not have A's tag ticked (tags are per option)", (await page.locator(`${O("b")} [data-tag="life stages"][aria-pressed="true"]`).count()) === 0);
await page.locator(`${O("b")} [data-tag-add]`).click();
await page.locator(`${O("b")} [data-tag-new-name]`).fill("glow eyes");
await page.mouse.click(5, 5);
await page.waitForTimeout(500);
const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("polio.verdict.tags") ?? "[]").map((t) => t.name));
check("a new tag with only a name, left by clicking away, is kept", kept.includes("glow eyes"), JSON.stringify(kept));
await page.locator(`${O("a")} [data-rate-pip="7"]`).click();
await page.waitForTimeout(1200);
p = presses();
check("A's tag stays after another press (re-rated 7 carries it)", p.at(-1)?.option === "a" && /^Rated 7\/10/.test(p.at(-1)?.text ?? "") && p.at(-1)?.tags?.[0]?.name === "life stages", JSON.stringify(p.at(-1)));
await page.reload();
await openQuestions();
await page.waitForTimeout(800);
const chosenA = await page.locator(`${O("a")} [data-tag-chips="chosen"] [data-tag]`).evaluateAll((els) => els.map((e) => e.getAttribute("data-tag")));
const chosenB = await page.locator(`${O("b")} [data-tag-chips="chosen"] [data-tag]`).evaluateAll((els) => els.map((e) => e.getAttribute("data-tag")));
check("after a reload A still has life stages and B has glow eyes, each its own", chosenA.join() === "life stages" && chosenB.join() === "glow eyes", `A ${chosenA} · B ${chosenB}`);
check("after a reload A still shows its 7", (await page.locator(`${O("a")} [data-rate10]`).getAttribute("data-rate-score")) === "7");
await page.locator(O("b")).hover();
await page.waitForSelector(`${O("b")} [data-tag="glow eyes"]`, { timeout: 5000 }).catch(() => {});
await page.screenshot({ path: process.env.RATE10_SHOT || join(root, "rate10.png"), clip: await page.locator('[data-inbox-question="lantern-take"]').first().boundingBox() ?? undefined }).catch(() => {});

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
await live?.close?.();
const failed = results.filter((r) => !r).length;
console.log(failed ? `\n${failed} of ${results.length} failed` : `\nall ${results.length} passed`);
process.exit(failed ? 1 : 0);

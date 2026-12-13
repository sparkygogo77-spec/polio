/**
 * ⏰ WAKEWHY (J, 12 Dec 2026: "tell me if my chats are now using a watcher or system that is forcing them to wake up super
 * often as i see in the usage graph").
 * Part 1, no browser, on a saved transcript (fixtures/wakewhy.jsonl): each wake's cause, its command, what it read again,
 * which wakes changed nothing, the sums for a chat and the day, the hourly warning; no command line leaves the PC.
 * Part 2 (with a url): the Usage page: pointing at a wake says why and what it cost, a press opens that turn.
 *   PW_DEV=3785 node --import ../shared/pw-args.mjs tests/wakewhy.mjs http://localhost:3785 [shots-dir]
 * Covers: src/features/usage/live/, helper/feeds/tokens.ts, src/features/agents/graph/.
 */
import { mkdirSync, mkdtempSync, copyFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const F = await import("../helper/feeds/tokens.ts");
const W = await import("../src/features/usage/live/wakes.ts");
let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${!ok && detail ? ` — ${detail}` : ""}`); };

const T = Date.parse("2026-12-12T10:51:00.000Z"), ME = "local_aaaaaaaa-0000-4000-8000-00000000000f", C = "local_aaaaaaaa-0000-4000-8000-000000000001", L = "local_aaaaaaaa-0000-4000-8000-000000000002";
const dir = mkdtempSync(join(tmpdir(), "wakewhy-")), ses = join(dir, "agents", "hooks", "sessions"), proj = join(dir, "projects", "p");
mkdirSync(ses, { recursive: true }); mkdirSync(proj, { recursive: true });
copyFileSync(fileURLToPath(new URL("./fixtures/wakewhy.jsonl", import.meta.url)), join(proj, "fx.jsonl"));
writeFileSync(join(ses, "fx.json"), JSON.stringify({ session_id: "fx", hostId: ME, lastSeen: new Date(T).toISOString() }));
const read = F.readTokens({ pleo: dir, projects: join(dir, "projects") }, T);
rmSync(dir, { recursive: true, force: true });
const me = read.chats[0], turns = me.turns;
const who = (id) => ({ [C]: { label: "C86", emoji: "🧭", kind: "coordinator" }, [L]: { label: "ALFA", emoji: "🧪", kind: "lane" } })[id];
const why = turns.map((t) => W.whyOf(t, who));
check("each turn says why it began, the command in its own words", why.join(" | ") === [
  "the chat that started it", "a build it left running finished: Build the Builder", "a test it left running failed: wolf.mjs", "a wait it set itself ended: Wait for a calm PC",
  "its own alarm rang: the browser line is long", "the coordinator sent it a message: 🧭 C86", "another chat finished a turn: 🧪 ALFA", "your message"].join(" | "), why.join(" | "));
check("what it read again to wake, and over the turn", turns[1].first === 115_000 && turns[1].read === 350_000 && turns[1].tokens === 351_500 && W.costWords(me, turns[1]) === "read 115k again to wake, 350k over the turn · 352k in all", W.costWords(me, turns[1]));
check("a full chat's summary is the same turn going on", turns.length === 8 && turns[4].steps === 3, JSON.stringify(turns.map((t) => t.steps)));
check("not needed: only looked and went back to waiting; a changed file is work", turns.map((t) => (t.idle ? 1 : 0)).join("") === "00110010", turns.map((t) => (t.idle ? 1 : 0)).join(""));
check("no command line, path or secret leaves", !/SECRET|pw-args|C:|out\.txt|louder too/i.test(JSON.stringify(read)), JSON.stringify(read).match(/.{30}(?:SECRET|pw-args|C:|out\.txt).{10}/i)?.[0]);
check("a command that writes is not a look", F.looksOnly("cat a | grep b; git log -3") && !F.looksOnly("cat a > b") && !F.looksOnly("git push") && !F.looksOnly("node x.mjs") && !F.looksOnly("echo $(rm a)"));

const chat = { ...me, label: "WOLF", emoji: "🐺", colour: "#6bd6ff", kind: "lane", runBy: C };
const coord = { id: C, label: "C86", emoji: "🧭", colour: "#ff9f5a", kind: "coordinator", runBy: null, steps: [{ at: T - 50 * 60_000, tokens: 1_000_000, turn: 1, out: 1, kind: "reply", what: "said: go" }], turns: [{ n: 1, at: T - 51 * 60_000, by: "J", tokens: 1_000_000, steps: 1 }] };
const f = W.wakeFacts([chat, coord], T), mine = f.chats[0];
check("a chat's wakes by cause; J's turn and the start are none", mine.wakes === 6 && mine.by.map((b) => `${b.cause}${b.n}`).sort().join() === "alarm1,build1,coordinator1,report1,test1,wait1" && f.chats.length === 1, JSON.stringify(mine.by));
const idle = turns.filter((t) => t.idle).reduce((a, t) => a + t.tokens, 0);
check("the day: every token, the part on wakes, the part nobody needed", f.day.tokens === 1_000_000 + me.total && f.day.idleTokens === idle && f.day.idle === 3 && f.day.wakeTokens === turns.slice(1, 7).reduce((a, t) => a + t.tokens, 0), JSON.stringify(f.day));
check("the hour: counted, its causes named; older than a day is left out", mine.hour === 6 && mine.worst === 6 && /^woke 6 times in the last hour: 1× /.test(W.oftenWords(mine)) && W.wakeFacts([chat], T + W.HOUR_MS).chats[0].hour === 0 && W.wakeFacts([chat], T + 2 * W.DAY_MS).day.wakes === 0);
check("an older Helper's turns still count and cost", (() => { const t = { n: 2, at: T, by: "wake", wake: { kind: "job", from: [] } }; return W.whyOf(t, who) === "a command it left running finished" && W.costOf(me, t) === turns[1].tokens; })());

const url = process.argv[2]?.replace(/\/$/, ""), shots = process.argv[3];
if (url) {
  const { chromium } = await import("playwright-core");
  const { overlaps, panelBoxes } = await import("./lib/no-overlap.mjs");
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  try {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 1200 } })).newPage();
    page.setDefaultTimeout(60_000);
    const errors = []; page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${url}/builder/usage`);
    const chart = page.locator("[data-graphs-page] [data-usage-live]");
    await chart.waitFor({ timeout: 240_000 });
    const shift = Date.now() - T, at = (c) => ({ id: c.id, total: 0, out: 0, at: 0, turns: c.turns.map((t) => ({ ...t, at: t.at + shift })), steps: c.steps.map((s) => ({ ...s, at: s.at + shift })) });
    await page.evaluate(({ r, us }) => { window.__usagelive.seed({ chats: us, week: null }); window.__tokengraph.seed(r); }, { r: { ok: true, now: Date.now(), chats: [chat, coord].map(at) },
      us: [chat, coord].map((c) => ({ id: c.id, kind: c.kind, n: c.kind === "coordinator" ? 86 : null, code: c.label, name: c.label, emoji: c.emoji, colour: c.colour, runBy: c.runBy, from: null, to: null, contextEnd: null, contextPeak: null, compactions: 0, tokens: 1, live: false, model: "claude-opus-5-5", effort: "medium", turnsJ: 1, wakes: 6, cost: 1 })) });
    await page.locator("[data-live-mark][data-cause]").first().waitFor({ state: "attached" });
    await page.waitForTimeout(1500);
    const marks = await page.locator('[data-live-mark="wake"]').evaluateAll((els) => els.map((e) => e.dataset.cause));
    check("every wake has a mark with its cause", ["build", "test", "wait", "alarm", "coordinator", "report"].every((c) => marks.includes(c)), marks.join());
    await page.locator('[data-cause="build"] button').hover();
    const card = (await page.locator("[data-live-card]").innerText()).replace(/\s+/g, " ");
    check("pointing at a wake: why, which command, what it read again", /woke, a build it left running finished: Build the Builder/.test(card) && /read 115k again to wake/.test(card), card);
    check("under the warning number nothing is said", (await page.locator("[data-wakes-often]").count()) === 0);
    await page.locator("[data-wakes-fold]").click();
    check("the day opens to its causes and chats", (await page.locator("[data-wakes-cause]").count()) === 6 && /6 wakes, at most 6 in an hour/.test(await page.locator(`[data-wakes-chat="${ME}"]`).innerText()));
    await page.getByLabel("Warn at fewer wakes").click();
    check("one lower and the chat is named across the top, with its causes", /WOLF woke 6 times in the last hour: 1× /.test((await page.locator(`[data-wakes-often="${ME}"]`).innerText()).replace(/\s+/g, " ")));
    await page.locator('[data-cause="test"] button').click();
    const told = page.locator("[data-live-told]"), words = (await told.innerText()).replace(/\s+/g, " ");
    check("one press opens what it did in that turn", /Woke: a test it left running failed: wolf\.mjs/.test(words) && /not needed/.test(words) && (await told.locator("[data-usage-did-row]").count()) > 0, words);
    const boxes = overlaps(await panelBoxes(page, [["often", "[data-wakes-often]"], ["fold", "[data-wakes-fold]"], ["all", "[data-wakes-all]"], ["bar", "[data-usage-live-bar]"], ["stage", "[data-live-stage]"], ["keys", "[data-live-keys]"], ["card", "[data-live-card]"], ["told", "[data-live-told]"]]));
    check("no part covers another", boxes.length === 0, JSON.stringify(boxes));
    if (shots) { mkdirSync(shots, { recursive: true }); await page.locator('[data-cause="test"] button').hover(); await chart.screenshot({ path: join(shots, "wakewhy.png") }); }
    await page.getByLabel("The next turn").click();
    check("the arrows step to the next turn", /a wait it set itself ended/.test(await told.innerText()));
    await page.locator("[data-live-told-shut]").click();
    check("and it closes", (await told.count()) === 0);
    await page.setViewportSize({ width: 560, height: 1000 }); await page.waitForTimeout(400);
    const slim = overlaps(await panelBoxes(page, [["often", "[data-wakes-often]"], ["fold", "[data-wakes-fold]"], ["all", "[data-wakes-all]"], ["bar", "[data-usage-live-bar]"], ["stage", "[data-live-stage]"]]));
    check("nor in a narrow window", slim.length === 0, JSON.stringify(slim));
    check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } finally { await browser.close(); }
}
console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);

#!/usr/bin/env node
/**
 * 🎯 ROUNDS3 (J, 6 Dec 2026): one click picks each choice; tags only on hover (and only the tags that fit the round);
 * "3 new + polish this" on a picked option; a round can carry a second pick group (animations).
 *
 *   0. pure: round kind, mob-only tags, the iterate press and its note, `groups` read as sets;
 *   1. the real buttons: one press on Bad attempt sends the verdict at once (no box, no Save); the tag row is hidden
 *      until the card is hovered; a chosen tag stays and rides on the press; mob tags are not offered on an icon round
 *      and nothing from the last card rides on to the next; the words box opens only from "+ say why";
 *      a picked option's "3 new + polish this" sends one iterate row (a note with the older Helper).
 *
 *   npx next dev --webpack -p 3639
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/rounds3.mjs http://localhost:3639
 *
 * Covers: src/features/verdict/*, src/features/agents/lanes.ts
 */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3639").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- 0. pure ---- */
const V = await import("../src/features/verdict/verdictRules.ts");
check("an icon round is 'other', a crab round is 'mob'", V.roundKind("10 question icons iconsets-questions") === "other" && V.roundKind("crab5 stilt Take A") === "mob" && V.roundKind("Colour palette") === "other");
const mobTags = [{ name: "Arctic", means: "x" }, { name: "Collision", means: "x" }, { name: "life stages", means: "x" }, { name: "Biome: reef", means: "x" }, { name: "More detailed", means: "x" }, { name: "Realism", means: "x" }];
check("an icon round is offered More detailed and Realism, not the mob tags", V.tagsFor("other", mobTags).map((t) => t.name).join() === "More detailed,Realism" && V.tagsFor("mob", mobTags).length === 6);
check("a mob tag already chosen stays in view on an icon round", V.tagsFor("other", mobTags, [mobTags[0]]).some((t) => t.name === "Arctic"));
const ip = V.iteratePress("crab5-1", "b", [mobTags[5]]);
check("the iterate press: kind, round, option, new 3, polishOriginal, the chosen tags", ip.kind === "iterate" && ip.target === "crab5-1" && ip.option === "b" && ip.new === 3 && ip.polishOriginal === true && ip.tags.length === 1 && ip.tags[0].name === "Realism", JSON.stringify(ip));
check("its note for an older Helper says it in words", /Iterate: B\. Make a new round: the original B polished, plus 3 new types\./.test(V.iterateNote("b")) && /Realism/.test(V.iterateNote("b", [mobTags[5]])));
const L = await import("../src/features/agents/lanes.ts");
const [gr] = L.readRounds([{ id: "g", options: [{ key: "a", label: "Stilt crab", picture: "p/a.png", pick: true }, { key: "b", label: "Flat crab", picture: "p/b.png" }, { key: "w1", label: "Walk", picture: "p/w1.png" }, { key: "w2", label: "Dig", picture: "p/w2.png" }], groups: [{ key: "design", options: ["a", "b"] }, { key: "anim", forPick: "a", options: ["w1", "w2"] }] }]);
check("a round's `groups` are read as pick groups, the animations one named for the agent's pick, each its own choice", gr.sets.length === 2 && gr.sets[1].label === "Animations for Stilt crab" && gr.sets[1].options.join() === "w1,w2" && gr.sets[0].options.join() === "a,b", JSON.stringify(gr.sets));
const [old] = L.readRounds([{ id: "o", options: [{ key: "a", picture: "p/a.png" }, { key: "b", picture: "p/b.png" }] }]);
check("an old round (no groups) is one group, unchanged", old.sets.length === 1 && old.sets[0].options.join() === "a,b");

const root = mkdtempSync(join(tmpdir(), "rounds3-"));
const handovers = join(root, "handovers");
mkdirSync(handovers, { recursive: true });
const PRESSES = join(handovers, "console-presses.json");
const presses = () => (existsSync(PRESSES) ? JSON.parse(readFileSync(PRESSES, "utf8")) : []);
/* ---- 2. the Builder ---- */
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const C = { id: uid(22), name: "Coordinator 22", lane: "coordinator-22", code: "C22", emoji: "🧭", kind: "coordinator", state: "work", lastSeen: ago(1), turns: 3 };
const SHELF = { id: uid(31), name: "Shelf", lane: "shelf", code: "SHELF", emoji: "📚", kind: "lane", state: "need", runBy: C.id, lastSeen: ago(2), turns: 1 };
const Q = (id, order, question) => ({ id, order, about: "shelf", question, asked: ago(10 + order), answer: "", answeredAt: "",
  options: [{ key: "a", label: `${id} the plain way`, desc: "A long line about what it gives, long enough to wrap onto two or three lines in the card so this option would be the tallest one if the cards were not all one size." }, { key: "b", label: `${id} the careful way` }, { key: "c", label: `${id} the odd way` }] });
const LANES = join(handovers, "lanes.json");
writeFileSync(LANES, JSON.stringify({ updated: ago(0), decisions: [Q("shelf-order", 1, "Which jump comes first?"), Q("iconsets-questions", 2, "Which of the 10 question icons?")].map((d) => ({ ...d, multi: false })), merges: [], checks: [], iterations: [{ id: "crab-r1", lane: "shelf", title: "Crab round", options: [{ key: "a", label: "Plain crab", picture: "pics/a.png" }, { key: "b", label: "Stilt crab", picture: "pics/b.png" }] }],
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
/* 🎯 ROUNDS3: a Pick he already gave on B (it does not answer the question here), for the iterate button. */
await ctx.addInitScript(() => { try { if (!localStorage.getItem("polio.verdicts")) localStorage.setItem("polio.verdicts", JSON.stringify({ "shelf-order": { b: { level: "pick", words: "", at: new Date().toISOString() } } })); } catch {} });
await openBoard(page, BASE, "solface");
await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 }).catch(() => {});
await page.waitForTimeout(1200);
if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
await page.waitForSelector('[data-head-open="questions"]', { timeout: 30_000 }).catch(() => {});
await page.locator('[data-head-open="questions"]').first().click().catch(() => {});
await page.waitForSelector('[data-inbox-question="shelf-order"]', { timeout: 15_000 }).catch(() => {});
const Qo = (q, o) => `[data-inbox-question="${q}"] [data-inbox-option="${o}"]`;

/* ---- 1. the real buttons ---- */
const O = (q, o) => `[data-inbox-question="${q}"] [data-inbox-option="${o}"]`;
check("no words box, no tag row until asked", (await page.locator(`${O("shelf-order", "a")} [data-verdict-words]`).count()) === 0 && (await page.locator(`${O("shelf-order", "a")} [data-tag-chips]`).count()) === 0);
await page.locator(O("shelf-order", "a")).hover();
await page.waitForSelector(`${O("shelf-order", "a")} [data-tag="life stages"]`, { timeout: 5000 }).catch(() => {});
check("hovering the card brings its tag row up (the mob tag is offered on a creature round)", (await page.locator(`${O("shelf-order", "a")} [data-tag="life stages"]`).count()) === 1);
await page.locator(`${O("shelf-order", "a")} [data-tag="life stages"]`).click();
await page.mouse.move(5, 5);
await page.waitForTimeout(300);
check("off hover only the chosen tag stays (no + Tag)", (await page.locator(`${O("shelf-order", "a")} [data-tag-add]`).count()) === 0 && (await page.locator(`${O("shelf-order", "a")} [data-tag]`).count()) === 1);
await page.locator(`${O("shelf-order", "a")} [data-rate-pip="3"]`).click();
await page.waitForFunction(() => document.querySelector('[data-inbox-question="shelf-order"] [data-inbox-option="a"] [data-verdict]')?.getAttribute("data-verdict-level") === "bad", null, { timeout: 8000 }).catch(() => {});
let p = presses();
check("ONE click on Bad attempt sent the verdict, with the chosen tag, no box and no second button", p.length === 1 && p[0].kind === "verdict" && p[0].level === "bad" && p[0].option === "a" && p[0].tags?.[0]?.name === "life stages", JSON.stringify(p));
check("the words box did not open on its own", (await page.locator(`${O("shelf-order", "a")} [data-verdict-words]`).count()) === 0);
/* 🗳 ROUNDTIDY2 (J, 10 Dec) took the take-back button away: a new press changes the mark. */
check("no take-back button (a new press changes it)", (await page.locator(`${O("shelf-order", "a")} [data-verdict-clear]`).count()) === 0);
await page.locator(`${O("shelf-order", "a")} [data-verdict-why]`).click();
await page.waitForSelector(`${O("shelf-order", "a")} [data-verdict-words]`, { timeout: 4000 }).catch(async () => { const h = await page.locator(`${O("shelf-order", "a")} [data-verdict]`).evaluate((e) => e.outerHTML); console.log("DEBUG why-count", (h.match(/data-verdict-why/g) || []).length, "line", (h.match(/data-verdict-line/g) || []).length, "TAIL", h.replace(/ style="[^"]*"/g, "").slice(-900)); });
await page.locator(`${O("shelf-order", "a")} [data-verdict-words]`).fill("the jump is too slow");
await page.keyboard.press("Enter");
await page.waitForFunction(() => document.querySelectorAll('[data-verdict-words]').length === 0, null, { timeout: 8000 }).catch(() => {});
p = presses();
check("'say why' opens the optional box and sends the same verdict again with his words", p.length === 2 && p[1].level === "bad" && /^Rated 3\/10 \(Nope\): the jump is too slow$/.test(p[1].text ?? ""), JSON.stringify(p.slice(1)));

/* the icon round: no mob tags, and nothing rides on from another card */
await page.locator(O("iconsets-questions", "a")).hover();
await page.waitForSelector(`${O("iconsets-questions", "a")} [data-tag-chips]`, { timeout: 5000 }).catch(() => {});
const iconTags = await page.evaluate((sel) => [...document.querySelectorAll(sel + " [data-tag], " + sel + " [data-tag-auto]")].map((e) => e.getAttribute("data-tag") ?? e.getAttribute("data-tag-auto")), O("iconsets-questions", "a"));
check("an icon round offers no mob tag (no life stages, no Biome)", iconTags.length === 0, JSON.stringify(iconTags));
await page.mouse.move(5, 5); await page.waitForTimeout(300); /* the hovered card folds its tag row first, so the pips below stop moving */
await page.locator(`${O("iconsets-questions", "b")} [data-rate-pip="3"]`).click();
await page.waitForFunction(() => document.querySelector('[data-inbox-question="iconsets-questions"] [data-inbox-option="b"] [data-verdict]')?.getAttribute("data-verdict-level") === "bad", null, { timeout: 8000 }).catch(() => {});
p = presses();
check("Bad attempt on an icon carries no tags", p.length === 3 && p[2].option === "b" && !("tags" in p[2]), JSON.stringify(p.slice(1)));

/* 3 new + polish this: on an option already picked */
const RB = `${O("shelf-order", "b")}`;
await page.waitForSelector(`${RB} [data-verdict-iterate]`, { timeout: 8000 }).catch(() => {});
check("a picked option shows '3 new + polish this'", (await page.locator(`${RB} [data-verdict-iterate]`).count()) === 1);
const n0 = presses().length;
await page.locator(`${RB} [data-verdict-iterate]`).first().click();
await page.waitForTimeout(2500);
const last = presses().at(-1);
/* The Helper takes the iterate press itself since 🌉 HELPER2; an older one gets the note. */
check("one press sent it: the iterate press (or, with an older Helper, a note) for the original polished + 3 new", presses().length === n0 + 1 && ((last?.kind === "iterate" && last.option === "b" && last.new === 3 && last.polishOriginal === true) || (last?.kind === "note" && /Iterate: B/.test(last.text) && /3 new types/.test(last.text))), JSON.stringify(last));
check("…and the button says it was asked", /asked/.test((await page.locator(`${RB} [data-verdict-iterate]`).first().textContent()) ?? ""));

check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
await live?.close?.();
const failed = results.filter((r) => !r).length;
console.log(failed ? `
${failed} of ${results.length} failed` : `
all ${results.length} passed`);
process.exit(failed ? 1 : 0);

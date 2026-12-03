#!/usr/bin/env node
/**
 * 📡 FEEDLINE 3 (J's Builder marks of 2 Dec 2026, 22:59 and 23:04; brief Pleo/handovers/open/feedline-brief.md):
 *   1. "contact is still working but its red?": a working chat glows blue, whatever its beat is named (CONTACT's beat
 *      said "fights", its folder) or when only its helper is writing;
 *   2. one feed: the helpers' lines, the black box of steps and the three status lines are one list in time order,
 *      newest at the bottom, helpers indented under their chat;
 *   3. every kind of line has its own mark (reading, changing, testing, building, a server, a helper, a merge, a
 *      question, a picture round, waiting on the lock …), hover says what, where and when;
 *   4. a helper's "spent" is explained on hover (its own tokens, a fresh agent, not reused) with its step count beside;
 *   5. a key says what the glow and every mark mean.
 *
 *   npx next dev --webpack -p 3166
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/feedline3.mjs http://localhost:3166 [shots-dir]
 *
 * Covers: src/features/agents/panel/oneFeed.ts, panel/FeedBox.tsx, lanes.ts (withBeats), watch/watch.ts,
 * watch/WatchLine.tsx, AgentsManager.tsx (the card)
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
function finish() { const bad = results.filter((r) => !r).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0); }

/* ------------------------------------------------------------------ part 1: no browser */
const LN = await import("../src/features/agents/lanes.ts");
const T = await import("../src/features/agents/panel/teach.ts");
let O = null;
try { O = await import("../src/features/agents/panel/oneFeed.ts"); } catch { /* not on base */ }
const NOW = Date.now();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
{
  const row = { id: uid(70), name: "CONTACT", code: "CONTACT", lane: "contact", kind: "lane", state: "work", history: [], messages: [] };
  const feed = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "C", chats: [row] }] };
  const byHost = LN.withBeats(feed, [{ session: "7a64fdf4-d3bf", name: "fights", host: row.id, at: NOW - 10_000 }], NOW).coordinators[0].chats[0];
  check("1a. a beat that names the chat's id keeps it working, whatever its folder", byHost.state === "work", byHost.state);
  const byCode = LN.withBeats({ ...feed, coordinators: [{ id: "c", name: "C", chats: [{ ...row, lane: "fights-old" }] }] }, [{ session: "x", name: "contact", at: NOW - 10_000 }], NOW).coordinators[0].chats[0];
  check("1b. a beat that names the chat's code word keeps it working", byCode.state === "work", byCode.state);
}
if (O) {
  const kindOf = (t) => T.teachOf(t).kind;
  const lines = O.oneFeed({
    steps: [
      { at: NOW - 50_000, text: "Read how the card is drawn in AgentsManager.tsx", kind: "run", source: "step" },
      { at: NOW - 40_000, text: "Wrote oneFeed.ts", kind: "edit", source: "step" },
      { at: NOW - 30_000, text: "Run the type check", kind: "run", source: "step" },
      { at: NOW - 25_000, text: "Waiting for the heavy lock", kind: "run", source: "step" },
      { at: NOW - 20_000, text: "Push and write the merge request", kind: "run", source: "step" },
      { at: NOW - 10_000, text: "Found the cause: the beat is named after the folder.", kind: "", source: "message" },
    ],
    helpers: [{ id: "h1", what: "Survey sandbox code", model: "Opus 5.5", tokens: 4_800_000, out: 9000, at: NOW - 35_000, finished: false, calls: 31 }],
    jobs: [{ purpose: "Builder copy, port 3166", port: 3166, created: NOW - 45_000 }],
    mine: [{ at: NOW - 5_000, text: "keep going", kind: "say" }],
    now: NOW,
  }, kindOf);
  const order = lines.map((l) => l.at);
  check("2a. one feed in time order, newest last", order.every((t, i) => i === 0 || order[i - 1] <= t) && lines.at(-1)?.kind === "you", lines.map((l) => l.kind).join(","));
  check("2b. helpers and servers sit in the same feed, indented", lines.filter((l) => l.depth === 1).map((l) => l.kind).sort().join(",") === "helper,server");
  const kinds = new Set(lines.map((l) => l.kind));
  check("3a. reading, changing, testing, waiting on the lock, merge, said, you each have their own kind", ["read", "edit", "test", "lock", "merge", "message", "you"].every((k) => kinds.has(k)), [...kinds].join(","));
  check("3b. every kind has a word, a colour and a meaning", Object.values(O.FEED_KINDS).every((k) => k.word && /^#/.test(k.ink) && k.means) && O.FEED_KIND_ORDER.length === Object.keys(O.FEED_KINDS).length);
  check("3c. hover names where (the file) and when", /Where: AgentsManager\.tsx/.test(lines[0].hover) && /At \d\d:\d\d/.test(lines[0].hover), lines[0].hover);
  const h = lines.find((l) => l.kind === "helper");
  check("4a. a helper's line shows its spend and its steps", /spent 4\.8M/.test(h?.meta ?? "") && /31 steps/.test(h?.meta ?? ""), h?.meta);
  check("4b. its hover says it is a fresh agent, not reused, its own tokens", /fresh agent/.test(h?.hover ?? "") && /not reused/.test(h?.hover ?? "") && /re-reads/.test(h?.hover ?? ""), h?.hover);
} else {
  ["2a", "2b", "3a", "3b", "3c", "4a", "4b"].forEach((n) => check(`${n}. one feed (oneFeed.ts)`, false, "not on this build"));
}

/* ------------------------------------------------------------------ part 2: the Builder */
const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) finish();
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const HELPER = "http://127.0.0.1:47821";
const C = { id: uid(26), name: "Coordinator 26", code: "C26", emoji: "🧭", lane: "coordinator", kind: "coordinator", state: "work", lastSeen: ago(1), history: [], messages: [] };
const log = (m, text, kind) => ({ at: ago(m), text, kind });
/* CONTACT works in work-fights: its beat is named "fights" but carries its id (host). */
const CONTACT = { id: uid(71), name: "CONTACT", code: "CONTACT", emoji: "🥊", lane: "contact", kind: "lane", runBy: C.id, state: "work", lastSeen: ago(0.5), model: "Opus 5.5", effort: "medium", steps: 40, history: [{ at: ago(30), text: "Started" }], messages: [{ at: ago(3), text: "Found the cause: the registry pack is missing 23 packages." }],
  log: [log(6, "See why offline pack fails", "run"), log(5, "Read package-lock.json", "run"), log(4, "Edited restore.mjs", "edit"), log(2, "Run the tests", "run"), log(1, "Restore the 23 packages from the registry", "run")] };
/* OVERSEE waits on its helpers: the feed calls it idle, its helper wrote 20 s ago. */
const OVERSEE = { id: uid(72), name: "OVERSEE", code: "OVERSEE", emoji: "🧠", lane: "fableview", kind: "lane", runBy: C.id, state: "work", lastSeen: ago(9), history: [], messages: [],
  log: [log(12, "Inspect per-frame viewer functions", "run"), log(11, "Exports and globals in engines", "run"), log(10, "Check brain cast raymarch and globals", "run")] };
/* CRAB5 has not worked in 21 h: idle, violet, frame and glow alike (J, 3 Dec: "this one is blue outline but hasnt been working"). */
const CRAB5 = { id: uid(73), name: "CRAB5", code: "CRAB5", emoji: "🦀", lane: "crab5", kind: "lane", runBy: C.id, state: "work", lastSeen: ago(1260), history: [], messages: [], log: [log(1260, "Started with kit modelling-lane.", "run")] };
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C, CONTACT, OVERSEE, CRAB5] }] };
const BEATS = [{ session: "7a64fdf4-d3bf-494b-b5b3-fc9f3f58e050", name: "fights", host: CONTACT.id, at: Date.now() - 15_000 }];
const WATCH = { ok: true, now: Date.now(), jobs: [], chats: { [OVERSEE.id]: { spent: { total: 9_000_000, out: 50_000, calls: 80, at: Date.now() }, helpers: [
  { id: "a1", what: "Survey sandbox code architecture", type: "general-purpose", model: "Opus 5.5", tokens: 4_800_000, out: 9000, at: Date.now() - 20_000, finished: false, calls: 31 },
  { id: "a2", what: "Digest last week's handovers", type: "general-purpose", model: "Opus 5.5", tokens: 2_000_000, out: 4000, at: Date.now() - 600_000, finished: true, calls: 12 },
] } } };

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1500, height: 950 } });
const origin = new URL(BASE).origin;
await ctx.route(`${HELPER}/**`, (r) => {
  const u = new URL(r.request().url()); const cors = { "access-control-allow-origin": origin };
  if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (u.pathname === "/health") return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: '{"helper":true,"paired":true}' });
  if (u.pathname === "/lanes") return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ feed: FEED, beats: BEATS, now: Date.now() }) });
  if (u.pathname === "/lanes/watch") return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ ...WATCH, now: Date.now() }) });
  return r.fulfill({ status: 404, headers: cors, body: "no" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: BEATS, now: Date.now() }) }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
const page = await ctx.newPage();
await openBoard(page, BASE, "solface");
await page.locator("[data-agents-key]").first().click();
const P = (c) => `[data-agents-left] [data-manager-pane="${c.id}"]`;
await page.locator(P(CONTACT)).waitFor({ timeout: 60000 });
await page.waitForTimeout(2500);

const glowOf = (c) => page.evaluate((p) => { const el = document.querySelector(p); return el ? { glow: el.getAttribute("data-glow") ?? el.getAttribute("data-state"), block: el.getAttribute("data-manager-block") } : null; }, P(c));
const g1 = await glowOf(CONTACT);
check("1c. CONTACT (beat named after its folder) glows blue, not amber", g1?.block === "azure", JSON.stringify(g1));
const g2 = await glowOf(OVERSEE);
check("1d. a chat whose helper is writing glows blue", g2?.block === "azure", JSON.stringify(g2));

const shut = await page.evaluate((p) => { const f = document.querySelector(`${p} [data-one-feed="shut"]`); if (!f) return null; return { lines: [...f.querySelectorAll("[data-one-line]")].map((l) => ({ kind: l.getAttribute("data-one-line"), depth: l.getAttribute("data-one-depth"), mark: !!l.querySelector("[data-one-mark] svg"), hover: l.getAttribute("title") ?? "", words: l.querySelector("[data-one-words]")?.textContent ?? "" })), black: !!document.querySelector(`${p} [data-card-terminal] ol:not([data-one-feed])`), helperRows: document.querySelectorAll(`${p} [data-watch-helper]`).length }; }, P(OVERSEE));
check("2c. shut, the card shows one feed box of its three newest lines", shut?.lines.length === 3, JSON.stringify(shut?.lines.map((l) => l.kind)));
check("2d. the newest line is at the bottom (the helper that just wrote)", shut?.lines.at(-1)?.kind === "helper" && shut?.lines.at(-1)?.depth === "1", JSON.stringify(shut?.lines.at(-1)));
check("3d. every line has its mark", !!shut?.lines.length && shut.lines.every((l) => l.mark));
check("4c. the helper's hover explains what spent means", /fresh agent/.test(shut?.lines.at(-1)?.hover ?? ""), shut?.lines.at(-1)?.hover);
if (SHOTS) await page.locator(P(OVERSEE)).screenshot({ path: `${SHOTS}/oversee-shut.png` });

/* Open it: one box, every line in order, no second list of helpers or steps. */
await page.locator(`${P(OVERSEE)} [data-one-feed="shut"]`).click();
await page.waitForTimeout(700);
const open = await page.evaluate((p) => { const f = document.querySelector(`${p} [data-one-feed="open"]`); if (!f) return null; return { kinds: [...f.querySelectorAll("[data-one-line]")].map((l) => l.getAttribute("data-one-line")), meta: [...f.querySelectorAll("[data-one-meta]")].map((m) => m.textContent), feeds: document.querySelectorAll(`${p} [data-one-feed]`).length, helperRows: document.querySelectorAll(`${p} [data-watch-helper]`).length, ladder: document.querySelectorAll(`${p} [data-pane-news]`).length }; }, P(OVERSEE));
check("2e. open, the same feed grows to every line (steps and both helpers)", open?.kinds.length === 5 && open.kinds.includes("helperDone"), JSON.stringify(open?.kinds));
check("2f. one box only: no separate helper rows, black box or status ladder", open?.feeds === 1 && open.helperRows === 0 && open.ladder === 0, JSON.stringify(open));
check("4d. the helper lines show spend and steps", (open?.meta ?? []).some((m) => /spent 4\.8M/.test(m) && /31 steps/.test(m)), JSON.stringify(open?.meta));
if (SHOTS) await page.locator(P(OVERSEE)).screenshot({ path: `${SHOTS}/oversee-open.png` });

/* 📡 FEEDLINE 4 (J, 3 Dec): no key graphic (a one-line hover); one tall box (no inner box or divider); frame = glow. */
const four = await page.evaluate(({ o, c, r }) => {
  const q = (p) => document.querySelector(p);
  const feed = q(`${o} [data-one-feed="open"]`), box = q(`${o} [data-chat-box="open"]`), bar = q(`${o} [data-manager-bar]`);
  const cs = (el) => el ? getComputedStyle(el) : null;
  const frame = (p) => cs(q(p))?.borderTopColor ?? "";
  return { key: document.querySelectorAll(`${o} [data-one-key-open], ${o} [data-one-key]`).length, hover: feed?.getAttribute("title") ?? "",
    feedBorder: cs(feed)?.borderTopWidth, feedBg: cs(feed)?.backgroundColor, boxBg: cs(box)?.backgroundColor, boxShadow: cs(box)?.boxShadow, barBg: cs(bar)?.backgroundColor,
    contact: frame(c), crab: frame(r), crabBlock: q(r)?.getAttribute("data-manager-block"), crabTurn: q(r)?.getAttribute("data-turn") };
}, { o: P(OVERSEE), c: P(CONTACT), r: P(CRAB5) });
check("5a. no key graphic on the card; the glow is told in a one-line hover", four.key === 0 && /blue working/.test(four.hover) && /violet idle/.test(four.hover), JSON.stringify({ key: four.key, hover: four.hover }));
check("5b. one tall box: the feed, the open part and the input line have no box of their own", four.feedBorder === "0px" && four.feedBg === "rgba(0, 0, 0, 0)" && four.boxBg === "rgba(0, 0, 0, 0)" && four.boxShadow === "none" && four.barBg === "rgba(0, 0, 0, 0)", JSON.stringify(four));
check("1e. a working chat's frame is the working blue", four.contact === "rgb(53, 200, 255)", four.contact);
check("1f. an idle chat's frame and glow are violet, never amber or red", four.crab === "rgb(169, 139, 255)" && four.crabBlock === "azure" && four.crabTurn === "58", JSON.stringify({ crab: four.crab, block: four.crabBlock, turn: four.crabTurn }));
if (SHOTS) await page.locator(P(OVERSEE)).screenshot({ path: `${SHOTS}/oversee-open.png` });
if (SHOTS) await page.locator(P(CRAB5)).screenshot({ path: `${SHOTS}/crab5-shut.png` });
if (SHOTS) await page.locator(P(CONTACT)).screenshot({ path: `${SHOTS}/contact-shut.png` });

await b.close();
finish();

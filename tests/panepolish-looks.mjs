#!/usr/bin/env node
/**
 * 🪟 PANEPOLISH items 2 to 4 (J, 29 Nov 2026: "provide me iterations polishing my existing panels ... the thinking Im
 * viewing could be more educational for me ... a new iterations panel of my c panel head ... i dont like the scroll
 * bars in the c panel especially that horizontal one").
 *
 *   A. the rules, straight under node: `teach.ts` (a step's kind and why; the newest thing learned; the work mix) and
 *      `paneLook.ts` (six pane takes and six head takes beside "now"; an unknown look falls back to "now").
 *   B. the docked panel: "now" is untouched; each pane take draws its own news line from the same steps (kind, why,
 *      ladder, learned, chip, mix); each head take is worn by the head; the take strip pages three at a time with no
 *      scroll bar, and nothing in the panel shows a scroll bar.
 *
 *   POLIO_TURBO_ROOT=C:/Users/Josh/Downloads/Pleo npx next dev -p 3287
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/panepolish-looks.mjs http://localhost:3287 [shots-dir]
 *   (no URL: part A only)
 *
 * Covers: src/features/agents/panel/teach.ts, src/features/agents/panel/paneLook.ts, src/features/agents/panel/PaneNews.tsx, src/features/agents/panel/Boxes.tsx, src/features/agents/panel/PanePolish.tsx, src/features/agents/AgentsManager.tsx
 */
import { mkdirSync } from "node:fs";

const BASE = process.argv[2]?.replace(/\/$/, "") ?? null;
const SHOTS = process.argv[3] ?? null;
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- A. the rules ---- */
const T = await import("../src/features/agents/panel/teach.ts").catch(() => null);
const L = await import("../src/features/agents/panel/paneLook.ts").catch(() => null);
check("A. the rules exist", !!T && !!L);
if (T && L) {
  const kinds = { "Read how card look G is drawn": "read", "Both runs are queued for the lock (probe first, then test)": "wait", "Wrote the red test": "test", "Took round 2 pictures": "picture", "Pushed and wrote the merge request": "send", "Add the paging keys to the strip": "change", "I built your spider showcase": "change", "The production build passes": "build", "Check heavy lock": "read" };
  const got = Object.entries(kinds).map(([t, k]) => [t, k, T.teachOf(t).kind]);
  check("A. a step is named by its kind", got.every(([, k, g]) => k === g), got.filter(([, k, g]) => k !== g).map(([t, k, g]) => `${t}: ${g}≠${k}`).join(" | "));
  check("A. every kind but plain work has a why, a word and a colour", Object.keys(T.TEACH_VERB).every((k) => T.TEACH_VERB[k] && /^#[0-9a-f]{6}$/i.test(T.TEACH_INK[k]) && (k === "work" || T.TEACH_WHY[k].length > 20)));
  check("A. no why is jargon (no file names, no tool names)", Object.values(T.TEACH_WHY).every((w) => !/\.(ts|tsx|mjs|json)\b|tsc|grep|npm|playwright/i.test(w)));
  check("A. words nobody classed are plain work, with no made-up reason", T.teachOf("penDock signature").kind === "work" && T.teachOf("penDock signature").why === "" && T.teachOf("").kind === "work");
  check("A. learned: the newest finding, in the chat's own words", T.learnedOf([{ at: 1, text: "Found the cause: parked chats get no block" }, { at: 2, text: "Read the pane" }, { at: 3, text: "Turns out the strip scrolls because every box is in one row" }]) === "Turns out the strip scrolls because every box is in one row");
  check("A. learned: nothing found, nothing said", T.learnedOf([{ at: 1, text: "Read the pane" }]) === "");
  const mix = T.mixOf([{ text: "Read a" }, { text: "Read b" }, { text: "Wrote the test" }]);
  check("A. the mix counts kinds, largest first", mix[0]?.kind === "read" && mix[0].n === 2 && mix[1]?.kind === "test");
  check("A. six pane takes and six head takes beside now", L.PANE_LOOKS.length === 7 && L.HEAD_LOOKS.length === 7 && L.PANE_LOOKS[0].key === "now" && L.HEAD_LOOKS[0].key === "now");
  check("A. each pane take draws the news its own way", new Set(L.PANE_LOOKS.map((l) => l.news)).size === 7);
  check("A. an unknown look is now; now stays the default until J picks", L.paneLookOf("zz") === "now" && L.headLookOf(null) === "now" && L.DEFAULT_PANE_LOOK === "now" && L.DEFAULT_HEAD_LOOK === "now");
  check("A. now has no style rule of its own", !/look="now"/.test(L.LOOKS_CSS));
}

/* ---- B. the panel ---- */
if (BASE && L) {
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const HELPER = "http://127.0.0.1:47821";
  const ago = (mm) => new Date(Date.now() - mm * 60_000).toISOString();
  const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
  const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(1), sentAt: ago(60 - k), turns: 2, ...extra });
  const C = row(50, "Coordinator 50", "work", { kind: "coordinator", lane: "coordinator-50", code: "C50", emoji: "🧭", messages: [{ at: ago(4), text: "Four rounds are up for you." }] });
  const steps = (list) => list.map((text, i) => ({ at: ago(list.length * 2 - i * 2), text }));
  const HOME = row(51, "HOMEPAGE", "work", { code: "HOMEPAGE", emoji: "🏠", runBy: C.id, area: "Builder", contextPct: 43, note: "Your home page, rebuilt.",
    history: steps(["Read how the home page is put together", "Found the cause: the hero waits for a font that never loads", "Wrote the red test for the hero", "Changed the hero to draw before its font", "Queued for the lock", "Took a picture of the new hero", "Add after check and rerun on GPU"]) });
  const FRUIT = row(52, "FRUITPICK", "work", { code: "FRUITPICK", emoji: "🍓", runBy: C.id, area: "Builder", contextPct: 27,
    history: steps(["Read how card look G is drawn", "Check heavy lock", "Sketch nine question cards"]) });
  const WORK = row(53, "WORKSPACE3", "park", { code: "WORKSPACE3", emoji: "🧭", runBy: C.id, area: "Builder", contextPct: 41,
    history: steps(["Both runs are queued for the lock (probe first, then test)"]) });
  const MEND = row(54, "MENDMERGE5", "work", { code: "MENDMERGE5", emoji: "🧯", runBy: C.id, area: "Harness", report: "You get: clean merges again." });
  const opts = (tag) => ["a", "b"].map((k) => ({ key: k, label: `${tag} ${k}`, picture: `pics/${tag}-${k}.svg` }));
  const ROUNDS = ["one", "two", "three", "four", "five"].map((t, i) => ({ id: `r-${t}`, lane: [HOME, FRUIT, WORK][i % 3].lane, at: ago(5 + i * 9), title: `Round ${t}`, options: opts(t) }));
  const FEED = { decisions: [], merges: [], checks: [], iterations: ROUNDS, coordinators: [{ id: "c", name: "Coordinator", chats: [C, HOME, FRUIT, WORK, MEND] }] };
  const svg = (tag) => `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="600" height="400" fill="#243a52"/><circle cx="300" cy="170" r="90" fill="#35c8ff" opacity=".5"/><text x="60" y="340" font-size="70" fill="#fff">${tag}</text></svg>`;
  /* Blue is only ever a beat: a working chat called a tool just now; one the feed calls working with no beat is idle. */
  const BEATS = () => [HOME, FRUIT].map((x) => ({ session: x.id, name: x.lane, at: Date.now() - 5_000 }));
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
  const origin = new URL(BASE).origin;
  const file = (r) => { const m = new URL(r.request().url()).pathname.match(/\/([\w-]+)\.svg$/) ?? []; return r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg(m[1] ?? "x") }); };
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/lanes/file/")) return file(r);
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") return json({ ok: true, at: Date.now() });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: BEATS(), now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: BEATS(), now: Date.now() }) }));
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  await page.locator("[data-agents-key]").first().click();
  await page.locator("[data-agents-left] [data-manager-pane]").first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);
  const P = "[data-agents-left] ";
  const home = `${P}[data-manager-pane="${HOME.id}"]`;
  /* Open HOMEPAGE and FRUITPICK, as in J's picture. */
  for (const id of [HOME.id, FRUIT.id]) {
    const pane = page.locator(`${P}[data-manager-pane="${id}"]`).first();
    if ((await pane.getAttribute("data-open")) !== "1") await pane.locator("[data-manager-pane-head]").first().click();
  }
  await page.waitForTimeout(500);
  const wear = async (key, v) => { await page.evaluate(([k, val]) => { localStorage.setItem(k, val); dispatchEvent(new Event("polio:looks")); }, [key, v]); await page.waitForTimeout(450); };
  const shot = async (name, sel) => { if (!SHOTS) return; const el = page.locator(sel).first(); if (await el.count()) await el.screenshot({ path: `${SHOTS}/${name}.png` }); };
  const column = `${P}[data-manager-column-body]`;

  /* now */
  const now = await page.evaluate((sel) => { const p = document.querySelector(sel); return { look: p?.getAttribute("data-pane-look"), ticker: !!p?.querySelector("[data-feed-line]"), extra: !!p?.querySelector("[data-pane-news]") }; }, home);
  check("B. now: the pane is untouched (today's line, nothing added)", now.look === "now" && now.ticker && !now.extra, JSON.stringify(now));
  await shot("pane-now", column);

  const read = () => page.evaluate((sel) => {
    const p = document.querySelector(sel), n = p?.querySelector("[data-pane-news]");
    const meta = p?.querySelector("[data-manager-meta]"), bar = p?.querySelector("[data-manager-bar]");
    return { look: p?.getAttribute("data-pane-look"), mode: n?.getAttribute("data-pane-news") ?? "", text: (n?.textContent ?? "").replace(/\s+/g, " ").slice(0, 400), chips: [...(n?.querySelectorAll("[data-teach-chip]") ?? [])].map((c) => c.textContent), steps: n?.querySelectorAll("[data-teach-step]").length ?? 0, mix: n?.querySelector("[data-teach-mix]")?.getAttribute("data-teach-mix") ?? "", learned: n?.getAttribute("data-learned") ?? "", mostly: (n?.querySelector("[data-teach-mix]")?.textContent ?? "").trim(), feed: !!p?.querySelector("[data-feed-line]"), metaH: meta ? meta.getBoundingClientRect().height : -1, barBorder: bar ? getComputedStyle(bar).borderTopWidth : "", w: n ? n.scrollWidth - n.clientWidth : 0 };
  }, home);
  const want = { p1: "teach", p2: "why", p3: "ladder", p4: "learned", p5: "chip", p6: "teach" };
  const seen = {};
  for (const look of ["p1", "p2", "p3", "p4", "p5", "p6"]) {
    await wear(L.PANE_LOOK_KEY, look);
    await page.mouse.move(1200, 600);
    const r = (seen[look] = await read());
    check(`B. ${look}: the pane wears it and draws its own news line`, r.look === look && r.mode === want[look], JSON.stringify({ look: r.look, mode: r.mode }));
    await shot(`pane-${look}`, column);
  }
  check("B. p1: the rolling line names the kind and says why", /Changing|Reading|Picturing|Waiting|Testing/.test(seen.p1.text) && /why:/.test(seen.p1.text), seen.p1.text.slice(0, 160));
  check("B. p2: what it does now with a kind chip, and why under it", seen.p2.chips.length === 1 && /Why: /.test(seen.p2.text) && seen.p2.barBorder === "1px", seen.p2.text.slice(0, 160));
  check("B. p3: its last three steps, each with its kind", seen.p3.steps === 3, String(seen.p3.steps));
  check("B. p4: today's line stays, and the newest finding is under it", seen.p4.feed && seen.p4.learned === "found" && /Found the cause/.test(seen.p4.text), seen.p4.text.slice(0, 160));
  check("B. p5: one still line with a kind chip; End and Aa are folded away until pointed at", seen.p5.chips.length === 1 && seen.p5.metaH === 0, JSON.stringify({ chips: seen.p5.chips, metaH: seen.p5.metaH }));
  check("B. p6: the rolling line over the work mix", /read:\d/.test(seen.p6.mix) && seen.p6.mostly.startsWith("mostly "), seen.p6.mix);
  check("B. no news line runs wider than its pane", Object.values(seen).every((r) => r.w <= 1), Object.entries(seen).map(([k, r]) => `${k}:${r.w}`).join(" "));
  await wear(L.PANE_LOOK_KEY, "now");

  /* the head */
  const head = `${P}[data-manager-head]`;
  const headOf = () => page.evaluate((sel) => { const h = document.querySelector(sel), ic = h?.querySelector("[data-head-icons]"); const r = h?.getBoundingClientRect(), keys = [...(ic?.querySelectorAll("button") ?? [])].map((b) => b.getBoundingClientRect()); const room = h?.querySelector("[data-head-room]"), rr = room?.getBoundingClientRect(); const spill = room ? [...room.querySelectorAll("*")].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.left < rr.left - 1 || b.right > rr.right + 1); }).length : 0; const parts = room ? [...room.querySelectorAll("*")].filter((e) => e.children.length === 0 || e.matches("[data-chat-room]")).map((e) => (e.getAttribute("data-chat-room-count") !== null ? "count" : e.tagName.toLowerCase()) + ":" + Math.round(e.getBoundingClientRect().width)).join(" ") : ""; return { parts, spill, look: h?.getAttribute("data-head-look"), h: r?.height ?? 0, rows: new Set(keys.map((k) => Math.round(k.top / 6))).size, over: ic ? ic.scrollWidth - ic.clientWidth : 0, out: keys.filter((k) => r && (k.right > r.right + 1 || k.left < r.left - 1)).length }; }, head);
  const h0 = await headOf();
  check("B. now: the head is untouched", h0.look === "now", JSON.stringify(h0));
  await shot("head-now", head);
  const heads = {};
  for (const look of ["h1", "h2", "h3", "h4", "h5", "h6"]) {
    await wear(L.HEAD_LOOK_KEY, look);
    heads[look] = await headOf();
    check(`B. ${look}: the head wears it, every key inside the head`, heads[look].look === look && heads[look].out === 0 && heads[look].spill === 0, JSON.stringify(heads[look]));
    await shot(`head-${look}`, head);
  }
  check("B. h1: every key on one line", heads.h1.rows === 1, JSON.stringify(heads.h1));
  await wear(L.HEAD_LOOK_KEY, "now");

  /* the strip and the scroll bars */
  const plus = page.locator(`${P}[data-terminal-toggle][aria-expanded="false"]`).first();
  if (await plus.count()) { await plus.click(); await page.waitForTimeout(900); }
  await page.locator(`${P}[data-terminal-line]`).first().click().catch(() => {});
  if ((await page.locator(`${P}[data-strip-toggle="shut"]`).count())) await page.locator(`${P}[data-strip-toggle]`).first().click();
  await page.waitForSelector(`${P}[data-void-box-kind="round"]`, { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(600);
  const stripOf = () => page.evaluate((p) => {
    const host = document.querySelector(`${p}[data-void-boxes]`), wrap = host?.closest("[data-void-strip]");
    if (!host) return null;
    const hr = host.getBoundingClientRect();
    const inView = [...host.querySelectorAll("[data-void-box-id]")].filter((b) => { const r = b.getBoundingClientRect(); return r.left >= hr.left - 2 && r.right <= hr.right + 2; }).map((b) => b.getAttribute("data-void-box-id"));
    return { ox: getComputedStyle(host).overflowX, bar: host.offsetHeight - host.clientHeight, pages: wrap?.getAttribute("data-void-pages"), page: wrap?.getAttribute("data-void-page"), all: host.querySelectorAll("[data-void-box-id]").length, inView, on: !!wrap?.querySelector('[data-void-page-key="on"]'), back: !!wrap?.querySelector('[data-void-page-key="back"]') };
  }, P);
  const s1 = await stripOf();
  check("B. strip: five rounds, three in view, no scroll bar under them", !!s1 && s1.all === 5 && s1.inView.length === 3 && s1.ox === "hidden" && s1.bar === 0, JSON.stringify(s1));
  check("B. strip: it says page 1 of 2 and offers the next three", s1?.pages === "2" && s1?.page === "1" && s1.on && !s1.back, JSON.stringify(s1));
  await shot("strip-page-1", `${P}[data-void-strip]`);
  await page.locator(`${P}[data-void-page-key="on"]`).first().click().catch(() => {});
  await page.waitForTimeout(700);
  const s2 = await stripOf();
  check("B. strip: › shows the other two, ‹ goes back", !!s2 && s2.page === "2" && s2.back && !s2.on && s2.inView.length >= 2 && !s2.inView.includes(s1?.inView[0]), JSON.stringify(s2));
  await shot("strip-page-2", `${P}[data-void-strip]`);
  const bars = await page.evaluate((p) => [...document.querySelectorAll(`${p}*`)].filter((el) => { const cs = getComputedStyle(el); return (/(auto|scroll)/.test(cs.overflowY) && el.offsetWidth - el.clientWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth) > 1) || (/(auto|scroll)/.test(cs.overflowX) && el.offsetHeight - el.clientHeight - parseFloat(cs.borderTopWidth) - parseFloat(cs.borderBottomWidth) > 1); }).map((el) => el.tagName + [...el.attributes].filter((a) => a.name.startsWith("data-")).map((a) => `[${a.name}]`).join("")).slice(0, 6), P);
  check("B. nothing in the C-Panel draws a scroll bar", bars.length === 0, bars.join(" "));
  await shot("panel", "[data-agents-left]");
  check("B. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  await browser.close();
}

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);

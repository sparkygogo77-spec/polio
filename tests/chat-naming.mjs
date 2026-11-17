#!/usr/bin/env node
/**
 * 🏷️ NAMETAG: THE NAMING CARD (J, 17 Nov 2026; brief handovers/open/chat-naming-brief.md).
 *
 *   1. Whenever a chat starts (New chat or Start a coordinator in the Builder, or a coordinator starting a lane
 *      through agents/name-chat.mjs), a naming card shows at once with a 30 s count ring; the chat is never held.
 *      A touch stops the count; when it runs out the selected option is the name.
 *   2. Three options: emoji, code word, one line. Keep (and Improve, Polish), Retry (3 variations, 3 brand new,
 *      edit the emoji), Clarify (chips, then a round the answers steer). The Claude route is stubbed here.
 *   3. A 4th box: drag an option in to edit it; typed words win.
 *   4. The emoji library finds by name; a made badge is kept and offered again.
 *   5. The name reaches the row: the Helper writes code and emoji on the chat's lanes.json row and a name press.
 *
 *   npx next start -p 3114          (a build of this branch)
 *   node tests/chat-naming.mjs http://127.0.0.1:3114
 *
 * Covers: src/features/agents/naming/names.ts, src/features/agents/naming/NamingCard.tsx, src/features/agents/naming/NamingLayer.tsx, src/features/agents/naming/store.ts, src/app/api/agents/name/route.ts, src/features/agents/AgentsManager.tsx, src/features/agents/lanes.ts, helper/server/lanes.ts, helper/server/server.ts
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://127.0.0.1:3114").replace(/\/$/, "");
/** SHOTS=<folder>: also save pictures of the card (the lane's picture rounds). */
const SHOTS = process.env.SHOTS ?? "";
const shoot = async (loc, name) => { if (SHOTS) await loc.screenshot({ path: join(SHOTS, `${name}.png`) }).catch(() => {}); };
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const tryImport = async (p) => { try { return await import(p); } catch (e) { check(`${p} loads`, false, String(e?.message ?? e).split("\n")[0].slice(0, 160)); return null; } };

/* ------------------------------------------------------------ 1. the pure part, the Helper and the coordinator's script */
const N = await tryImport("../src/features/agents/naming/names.ts");
if (N) {
  const task = "Mark up chips: edits shrink to small bubbles that float into the chat box";
  const start = N.localRoll("start", task, [], 7);
  check("local roll (no key): three options, each an emoji, a code word and a line", start.length === 3 && start.every((o) => o.emoji && /^[A-Z0-9]{2,16}$/.test(o.code) && o.line) && new Set(start.map((o) => o.code)).size === 3, JSON.stringify(start.map((o) => `${o.emoji} ${o.code}`)));
  const vars = N.localRoll("variations", task, start, 8, start[0]);
  check("variations keep the option's idea (its code word stays in all three)", vars.length === 3 && vars.every((o) => o.code.startsWith(start[0].code)), JSON.stringify(vars.map((o) => o.code)));
  const fresh = N.localRoll("fresh", task, start, 9);
  check("brand-new options share nothing with those showing", fresh.length === 3 && fresh.every((o) => !start.some((s) => s.code === o.code || s.emoji === o.emoji)));
  const steer = N.localRoll("steer", task, start, 9, start[0], { tone: "playful", image: "animal", colour: "blue" });
  check("Clarify's answers steer the round: a variation, a fresh one, one in the answered direction (playful, blue)", steer.length === 3 && steer[0].code === start[0].code && ["🫐", "🐳", "🔵", "💧", "🧊", "🦋", "💙", "🌊"].includes(steer[0].emoji), JSON.stringify(steer.map((o) => `${o.emoji} ${o.code}`)));
  check("the count: 30 s from opening, stopped where it was when touched", N.NAMING_SECONDS === 30 && N.secondsLeft(0, 10_000, null) === 20 && N.secondsLeft(0, 50_000, 4_000) === 26 && N.secondsLeft(0, 40_000, null) === 0);
  check("typed words in the 4th box win over the selected option; an empty box uses it", N.nameToUse(start, 1, "🦊 FOXY · quick")?.code === "FOXY" && N.nameToUse(start, 1, "🦊 FOXY")?.emoji === "🦊" && N.nameToUse(start, 1, "")?.code === start[1].code && N.nameToUse(start, 1, "plainword")?.emoji === start[1].emoji);
  const lib = N.emojiLibrary();
  check("a big emoji library (every emoji Windows draws in colour, by name and group)", lib.length > 1200 && N.EMOJI_GROUP_NAMES.length >= 8, `${lib.length} emoji, ${N.EMOJI_GROUP_NAMES.length} groups`);
  check("the library finds by name, and by the word people use (tag → label)", N.searchEmoji("rocket", null)[0]?.emoji === "🚀" && N.searchEmoji("tag", null).some((e) => e.emoji.startsWith("🏷")) && N.searchEmoji("fox", "Animals").some((e) => e.emoji.startsWith("🦊")));
  check("recent picks come first", N.searchEmoji("", null, ["🦊"])[0]?.emoji.startsWith("🦊"));
  const b1 = N.withBadge([], { emoji: "🦊", shape: "tile", colour: "#4dabf7" });
  check("a made badge is kept once, newest first", N.withBadge(b1, { emoji: "🦊", shape: "tile", colour: "#4dabf7" }).length === 1 && N.readBadges(JSON.parse(JSON.stringify(b1))).length === 1 && N.readBadges([{ emoji: "x", shape: "blob", colour: "red" }]).length === 0);
  const ask = N.readNaming("chat-1", { at: new Date().toISOString(), task: "t", by: "🎛️ INPUTS", options: [{ emoji: "🏷️", code: "nametag", line: "l" }] });
  check("a coordinator's naming row reads as a card for that chat; an answered one does not", ask?.target.kind === "chat" && ask.options[0].code === "NAMETAG" && ask.coordinator === "🎛️ INPUTS" && N.readNaming("chat-1", { at: 1, options: [{ emoji: "🏷️", code: "A1" }], chosen: { code: "A1" } }) === null);
}

const HL = await tryImport("../helper/server/lanes.ts");
const tmp = mkdtempSync(join(tmpdir(), "chat-naming-"));
const lanesFile = join(tmp, "lanes.json"), presses = join(tmp, "console-presses.json");
const CHAT = "local_aaaaaaaa-0000-4000-8000-000000000001", COORD = "local_cccccccc-0000-4000-8000-000000000013";
const baseFeed = () => ({ coordinators: [{ id: "c13", name: "Coordinator 13", chats: [
  { id: COORD, name: "Coordinator 13", state: "work", kind: "coordinator", code: "INPUTS", emoji: "🎛️", lastSeen: new Date().toISOString() },
  { id: CHAT, name: "Nametag", state: "work", kind: "lane", runBy: COORD, code: "LANE", emoji: "🔮", lastSeen: new Date().toISOString() },
] }], decisions: [] });
writeFileSync(lanesFile, JSON.stringify(baseFeed(), null, 1));
if (HL) {
  check("the Helper takes a name press only with a code word and an emoji", HL.pressLanes(presses, { kind: "name", target: "press:2026-11-17T10:00:00.000Z", code: "Fox trot", emoji: "🦊" }).ok === true && ["", "x", "🦊🦊 words"].every((e) => HL.pressLanes(presses, { kind: "name", target: "x", code: "FOX", emoji: e }).status === 400) && HL.pressLanes(presses, { kind: "name", target: "x", code: "!", emoji: "🦊" }).status === 400);
  const row0 = JSON.parse(readFileSync(presses, "utf8"))[0];
  check("…saved for the coordinator as one row: the press it names, the code (one word, upper case) and the emoji", row0.kind === "name" && row0.target === "press:2026-11-17T10:00:00.000Z" && row0.code === "FOXTROT" && row0.emoji === "🦊" && row0.from === "builder");
  const r = HL.nameLanes(lanesFile, { id: CHAT, code: "badge", emoji: "🎖️", badge: { shape: "ring", colour: "#FFD43B" } });
  const row = JSON.parse(readFileSync(lanesFile, "utf8")).coordinators[0].chats[1];
  const last = JSON.parse(readFileSync(presses, "utf8")).at(-1);
  check("the name reaches the row: code, emoji, badge and when, and a name press so the coordinator retitles the session", r.ok && row.code === "BADGE" && row.emoji === "🎖️" && row.badge?.colour === "#ffd43b" && !!row.namedAt && last.kind === "name" && last.target === CHAT && last.code === "BADGE");
  check("…an unknown chat or a bad name changes nothing", HL.nameLanes(lanesFile, { id: "nobody", code: "AB", emoji: "🦊" }).status === 404 && HL.nameLanes(lanesFile, { id: CHAT, code: "AB", emoji: "AB" }).status === 400 && JSON.parse(readFileSync(lanesFile, "utf8")).coordinators[0].chats[1].code === "BADGE");
  const served = HL.readLanes({ file: lanesFile, beats: join(tmp, "beats") });
  check("the Builder is handed the chat's naming, badge and namedAt", JSON.stringify(served.feed).includes('"namedAt"') && JSON.stringify(served.feed).includes('"badge"'));
}
const script = join(process.cwd(), "..", "agents", "name-chat.mjs");
if (existsSync(script)) {
  writeFileSync(lanesFile, JSON.stringify(baseFeed(), null, 1));
  const run = spawnSync(process.execPath, [script, CHAT, "--task", "A naming card at every chat start", "--options", "🏷️ NAMETAG: The card that names every chat|🎲 ROLL: Retry rolls fresh names|🎖️ BADGE: The badges you make yourself"], { env: { ...process.env, LANES_FILE: lanesFile }, encoding: "utf8" });
  const row = JSON.parse(readFileSync(lanesFile, "utf8")).coordinators[0].chats[1];
  check("agents/name-chat.mjs: the chat goes to work under the first option at once, and its row carries the card (task, coordinator, three options)", run.status === 0 && row.code === "NAMETAG" && row.emoji === "🏷️" && row.naming?.options?.length === 3 && row.naming.by === "🎛️ INPUTS" && row.naming.task.startsWith("A naming card"), run.stderr || run.stdout);
} else console.log("  --   agents/name-chat.mjs is not beside this checkout (a cloud run): its check is skipped");

/* ------------------------------------------------------------ 2. the route: no key, no names, the card rolls its own */
try {
  const r = await fetch(`${BASE}/api/agents/name`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "nonsense" }) });
  check("the name route refuses a mode it doesn't know", r.status === 400);
} catch (e) { check("the name route answers", false, String(e)); }

/* ------------------------------------------------------------ 3. in the Builder */
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [], posts = [], asks = [];
let feedNow = baseFeed();
let n = 0;
/** The stubbed Claude route: each mode answers with names that say which mode made them. */
const stubNames = (mode) => (mode === "improve" || mode === "polish" ? [{ emoji: mode === "improve" ? "💎" : "✨", code: mode.toUpperCase() + (++n), line: `${mode}d line` }] : [0, 1, 2].map((i) => ({ emoji: ["🛰️", "🧭", "🪁"][i], code: `${mode.toUpperCase()}${++n}`, line: `${mode} ${i}` })));
async function standIn(ctx, origin) {
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, owners: [], pc: null });
    if (method === "POST") {
      const b = JSON.parse(r.request().postData() ?? "{}");
      const at = new Date().toISOString();
      posts.push({ path: u.pathname, ...b, at });
      if (u.pathname === "/lanes/name") { const x = feedNow.coordinators[0].chats.find((c) => c.id === b.id); if (x) { x.code = b.code; x.emoji = b.emoji; x.naming.chosen = { code: b.code }; } return json({ ok: true, id: b.id, code: b.code, emoji: b.emoji, namedAt: at }); }
      return json({ ok: true, kind: b.kind, target: b.target, at });
    }
    if (u.pathname === "/lanes") return json({ feed: feedNow, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>dock stub</title><body>dock" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: feedNow, beats: [], now: Date.now() }) }));
  await ctx.route("**/api/agents/name", (r) => { const b = JSON.parse(r.request().postData() ?? "{}"); asks.push(b); return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, options: stubNames(b.mode) }) }); });
}
const card = (page) => page.locator("[data-naming-card]").first();
const codes = (page) => page.locator("[data-naming-card] [data-naming-option]").evaluateAll((els) => els.map((e) => e.getAttribute("data-naming-code")));
const opened = (page, ms = 15000) => page.locator("[data-naming-card]").first().waitFor({ timeout: ms }).then(() => true).catch(() => false);

try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 } });
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
  await standIn(ctx, origin);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(30_000);
  await page.clock.install();
  await openBoard(page, BASE, "solface");
  const settled = async () => { let a = ""; for (let i = 0; i < 30; i++) { const b = await page.evaluate(() => JSON.stringify(window.__studioNodes?.() ?? [])); if (b === a) return b; a = b; await page.waitForTimeout(1000); } return a; };
  const nodes = await settled();

  /* A. a coordinator starts a chat: its naming row opens the card at once */
  check("no card while no chat is starting", (await page.locator("[data-naming-card]").count()) === 0);
  const chat = feedNow.coordinators[0].chats[1];
  chat.code = "NAMETAG"; chat.emoji = "🏷️";
  chat.naming = { at: new Date(await page.evaluate(() => Date.now())).toISOString(), task: "A naming card at every chat start", by: "🎛️ INPUTS", options: [{ emoji: "🏷️", code: "NAMETAG", line: "The card that names every chat" }, { emoji: "🎲", code: "ROLL", line: "Retry rolls fresh names" }, { emoji: "🎖️", code: "BADGE", line: "The badges you make yourself" }] };
  await page.clock.fastForward(6000);
  const shown = await opened(page);
  check("1: a coordinator's new chat opens the naming card within one read of the feed", shown);
  if (shown) {
    const left = Number(await card(page).getAttribute("data-naming-left"));
    check("1: it counts down from 30 s on a ring", left >= 27 && left <= 30 && (await page.locator("[data-naming-ring]").count()) === 1, String(left));
    await shoot(card(page), "1-card");
    await shoot(page, "0-builder");
    const head = await card(page).innerText();
    check("1: its header names the coordinator and the task; it says the chat is already at work", head.includes("INPUTS") && head.includes("A naming card at every chat start") && /already at work/i.test(head));
    check("2: three options, each emoji, code word and line, under it green Keep, Improve, Polish, red Retry, Clarify", JSON.stringify(await codes(page)) === JSON.stringify(["NAMETAG", "ROLL", "BADGE"]) && (await page.locator("[data-naming-keep]").count()) === 3 && (await page.locator("[data-naming-improve]").count()) === 3 && (await page.locator("[data-naming-polish]").count()) === 3 && (await page.locator("[data-naming-retry]").count()) === 3 && (await page.locator("[data-naming-clarify]").count()) === 3);
    const colours = await page.evaluate(() => [getComputedStyle(document.querySelector("[data-naming-keep]")).backgroundColor, getComputedStyle(document.querySelector("[data-naming-retry]")).backgroundColor]);
    check("2: Keep is green and Retry is red", /rgb\(47, 158, 68\)/.test(colours[0]) && /rgb\(224, 49, 49\)/.test(colours[1]), colours.join(" / "));
    const where = await card(page).boundingBox();
    check("the card sits at the bottom right and leaves the board where it was", where && where.x + where.width > 1400 && where.y + where.height > 900 && (await settled()) === nodes, JSON.stringify(where));

    /* a touch stops the count */
    await page.locator("[data-naming-head]").click();
    await page.clock.fastForward(40_000);
    check("1: a touch stops the countdown: 40 s later the card is still up", (await page.locator("[data-naming-card]").count()) === 1 && (await card(page).getAttribute("data-naming-touched")) === "1");

    /* Improve, Polish */
    await page.locator('[data-naming-improve="0"]').click();
    await page.waitForFunction(() => document.querySelector('[data-naming-option="0"]')?.getAttribute("data-naming-code")?.startsWith("IMPROVE"));
    check("2: Improve changes that option (and only it) with Claude's answer", asks.at(-1)?.mode === "improve" && asks.at(-1)?.from?.code === "NAMETAG" && (await codes(page))[1] === "ROLL");
    await page.locator('[data-naming-polish="1"]').click();
    await page.waitForFunction(() => document.querySelector('[data-naming-option="1"]')?.getAttribute("data-naming-code")?.startsWith("POLISH"));
    check("2: Polish sharpens its option", asks.at(-1)?.mode === "polish" && asks.at(-1)?.from?.code === "ROLL");
    /* Retry: variations, fresh, edit emoji */
    await page.locator('[data-naming-retry="2"]').click();
    await shoot(card(page), "4-retry");
    check("2: Retry opens three choices: 3 variations, 3 brand new, edit the emoji", (await page.locator('[data-naming-retry-menu="2"] button').count()) === 3);
    await page.locator('[data-naming-variations="2"]').click();
    await page.waitForFunction(() => document.querySelector('[data-naming-option="0"]')?.getAttribute("data-naming-code")?.startsWith("VARIATIONS"));
    check("2: 3 variations replaces the three with variations of that option", asks.at(-1)?.mode === "variations" && asks.at(-1)?.from?.code === "BADGE" && (await codes(page)).every((c) => c.startsWith("VARIATIONS")));
    await page.locator('[data-naming-retry="0"]').click();
    await page.locator('[data-naming-fresh="0"]').click();
    await page.waitForFunction(() => document.querySelector('[data-naming-option="0"]')?.getAttribute("data-naming-code")?.startsWith("FRESH"));
    check("2: 3 brand new replaces them with fresh ones, sent the ones showing so it can avoid them", asks.at(-1)?.mode === "fresh" && asks.at(-1)?.showing?.length === 3 && (await codes(page)).every((c) => c.startsWith("FRESH")));
    await page.locator('[data-naming-retry="1"]').click();
    await page.locator('[data-naming-edit-emoji="1"]').click();
    check("2/4: Edit the emoji opens the library", await page.locator("[data-naming-picker]").isVisible());
    await page.locator("[data-naming-picker-search]").fill("rocket");
    const found = await page.locator("[data-naming-pick]").evaluateAll((els) => els.map((e) => e.getAttribute("data-naming-pick")));
    await shoot(card(page), "2-picker");
    check("4: the library finds emoji by name", found.includes("🚀"), found.slice(0, 5).join(" "));
    await page.locator('[data-naming-pick="🚀"]').click();
    check("2: the picked emoji is that option's now", (await page.locator('[data-naming-option="1"] [data-naming-emoji]').first().getAttribute("data-naming-emoji")) === "🚀");
    await page.locator('[data-naming-picker-tab="make"]').click();
    await page.locator('[data-naming-make-shape="tile"]').click();
    await page.locator('[data-naming-make-colour="#ffa94d"]').click();
    await page.locator("[data-naming-make-save]").click();
    check("4: a made badge (the emoji on a tile in a colour) is used at once", (await page.locator('[data-naming-option="1"] [data-naming-badge]').first().getAttribute("data-naming-badge")) === "tile:#ffa94d");
    await page.locator("[data-naming-picker-tab='library']").click();
    check("4: …and saved, offered again in the library", (await page.locator('[data-naming-made-badge="🚀:tile:#ffa94d"]').count()) === 1);
    await page.locator("[data-naming-picker-close]").click();
    /* Clarify */
    await page.locator('[data-naming-clarify="0"]').click();
    await page.locator('[data-naming-answer="tone:playful"]').click();
    await page.locator('[data-naming-answer="image:animal"]').click();
    await page.locator('[data-naming-answer="colour:blue"]').click();
    await shoot(card(page), "3-clarify");
    await page.locator("[data-naming-steer]").click();
    await page.waitForFunction(() => document.querySelector('[data-naming-option="0"]')?.getAttribute("data-naming-code")?.startsWith("STEER"));
    check("2: Clarify asks as chips (tone, image, colour), then three options follow the answers", asks.at(-1)?.mode === "steer" && asks.at(-1)?.answers?.tone === "playful" && asks.at(-1)?.answers?.image === "animal" && asks.at(-1)?.answers?.colour === "blue");
    /* 4th box: drag, then typed words win */
    await page.locator('[data-naming-option="2"]').dragTo(page.locator("[data-naming-fourth]"));
    const dragged = await page.locator("[data-naming-fourth]").inputValue();
    check("3: dragging an option into the 4th box fills it with that option to edit", dragged.includes((await codes(page))[2]), dragged);
    await page.locator("[data-naming-fourth]").fill("🦊 FOXY · my own");
    await page.locator("[data-naming-use]").click();
    await page.locator("[data-naming-card]").waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
    const named = posts.filter((p) => p.path === "/lanes/name").at(-1);
    check("3/5: typed words win: Use sends 🦊 FOXY for this chat, and the card goes", named?.id === CHAT && named.code === "FOXY" && named.emoji === "🦊" && (await page.locator("[data-naming-card]").count()) === 0, JSON.stringify(named));
    await page.clock.fastForward(6000);
    check("an answered card does not open again on the next read", (await page.locator("[data-naming-card]").count()) === 0);
  }

  /* B. a Builder start: New chat saves its press first, and the card opens beside it; time out uses the selected option */
  await page.locator("[data-agents-button]").click();
  const mopen = await page.locator("[data-agents-manager-open]").waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
  if (mopen) await page.locator("[data-agents-manager-open]").click();
  const term = await page.locator("[data-manager-term-input]").waitFor({ timeout: 15000 }).then(() => true).catch(() => false);
  check("the manager's terminal is there to start a chat from", term);
  if (term) {
    await page.locator("[data-manager-term-input]").fill("Build the export panel for the gallery");
    const before = posts.length;
    await page.locator('[data-manager-term-send="new-chat"]').click();
    const up = await opened(page, 5000);
    const press = posts.slice(before).find((p) => p.path === "/lanes/press" && p.kind === "new-chat");
    check("1: New chat goes through at once (its press is saved first), then the card opens", !!press && up && (await card(page).getAttribute("data-naming-target")) === `press:${press.at}`);
    await page.waitForFunction(() => document.querySelector('[data-naming-option="0"]')?.getAttribute("data-naming-code")?.startsWith("START"), null, { timeout: 5000 }).catch(() => {});
    const first = (await codes(page))[0];
    check("2: its three options come from the name route with the chat's task", asks.at(-1)?.mode === "start" && asks.at(-1)?.task === "Build the export panel for the gallery" && first?.startsWith("START"));
    await page.mouse.move(10, 10);
    await page.clock.fastForward(31_000);
    await page.locator("[data-naming-card]").waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
    const np = posts.filter((p) => p.path === "/lanes/press" && p.kind === "name").at(-1);
    check("1: untouched, after 30 s the card goes and the selected (first) option is the name, sent for that press", (await page.locator("[data-naming-card]").count()) === 0 && np?.target === `press:${press?.at}` && np.code === first, JSON.stringify(np));
  }
  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  await ctx.close();
} catch (e) {
  check("the Builder part ran", false, String(e?.stack ?? e).split("\n").slice(0, 3).join(" "));
} finally {
  await browser.close();
  rmSync(tmp, { recursive: true, force: true });
}

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);

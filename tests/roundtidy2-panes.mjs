#!/usr/bin/env node
/**
 * 🗳 ROUNDTIDY2 (J, 10 Dec 2026): the chat panes' question rounds, as J marked them. One check per point:
 *   1. a chat the feed lists twice (one id) is one pane, and pointing at it never brings a second copy;
 *   2. one question list open in the whole Builder: none until one is opened, opening another shuts it;
 *   3. a model option is a square of its model (its emote in the letter's place, letter on its corner); pointing at the
 *      square shows the big model in place of the words; a press keeps it and puts a terminal line under it, whose press
 *      opens the Judge row;
 *   4. the tick box shows only on a pointed-at (or ticked) option, and an unticked pointed-at option glows red;
 *   5. every option marked: "sending in 3 s" with Wait, and Wait stops it;
 *   6. no "Sent today", no take-back button after a Bad attempt;
 *   7. the tokens card opens on hover only: a focus that is not a keyboard focus (the window coming back after a capture) opens nothing.
 *
 *   npx next dev --webpack -p 3286
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/roundtidy2-panes.mjs http://localhost:3286 [--glb file.glb] [--shots dir]
 *
 * Fixture feed only; every Helper call is answered here (`--glb` serves a real model for the takes). Covers:
 * manager.ts (onePerId), AgentsManager.tsx (one list), panel/QuestionStack.tsx, panel/TurnTake.tsx, verdict/VerdictButtons.tsx,
 * panel/TickerBits.tsx (useHoverCard), rounds/boxRules.ts.
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

const arg = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : "");
const BASE = (process.argv[2] ?? "http://localhost:3286").replace(/\/$/, "");
const SHOTS = arg("--shots"), GLB = arg("--glb");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const ago = (min) => new Date(Date.now() - min * 60_000).toISOString();
const uid = (n) => `local_${String(n).padStart(8, "0")}-aaaa-4bbb-8ccc-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C32 = row(32, "Coordinator 32", "work", { kind: "coordinator", lane: "coordinator-32", code: "C32", seat: "green" });
const GZ = row(41, "Gzthree", "need", { code: "GZTHREE", emoji: "🦖", runBy: C32.id, area: "Models", contextTokens: 338000, contextPct: 85 });
const BAT = row(43, "Batpane", "need", { code: "BATPANE", emoji: "🦇", runBy: C32.id, area: "Models" });
const BAT_AGAIN = { ...BAT, state: "work", lastSeen: ago(90) };
const GLB_PATH = "C:/Users/Josh/Documents/LanternLive/creatures/test/model.glb";
const pic = (k) => `pics/${k}.svg`;
const ROUNDS = [
  { id: "gz-anim", lane: "gzthree", at: ago(20), title: "Design 02: its animations", options: [["idle", "Idle"], ["walk", "Walk"], ["swim", "Swim"]].map(([c, l], i) => ({ key: String.fromCharCode(65 + i), label: l, clip: c, picture: pic(c), glb: GLB_PATH })) },
  { id: "bat-anim", lane: "batpane", at: ago(10), title: "The bat-man's animations", options: [["hang", "Hang"], ["glide", "Glide"], ["bite", "Bite"]].map(([c, l], i) => ({ key: String.fromCharCode(65 + i), label: l, clip: `bm_${c}`, picture: pic(c) })) },
];
const FEED = { decisions: [], questions: [], merges: [], checks: [], iterations: ROUNDS, coordinators: [{ id: "c", name: "Coordinator", chats: [C32, GZ, BAT, BAT_AGAIN] }] };
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="140"><rect width="220" height="140" fill="#bfc3c8"/></svg>`;

const { chromium } = await import("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
const posts = [];
const L = "[data-agents-left]";
const glbBytes = GLB && existsSync(GLB) ? readFileSync(GLB) : null;
async function open() {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 } });
  const file = (r) => r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg });
  const lanes = JSON.stringify({ feed: FEED, beats: [], now: Date.now() });
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/lanes/file/")) return file(r);
    if (u.pathname === "/projects/model") return glbBytes ? r.fulfill({ status: 200, contentType: "model/gltf-binary", headers: { "access-control-allow-origin": "*" }, body: glbBytes }) : r.fulfill({ status: 404, headers: { "access-control-allow-origin": "*" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (u.pathname === "/lanes/watch") return json({ ok: true, at: Date.now(), lanes: {} });
    if (method === "POST") { posts.push({ path: u.pathname, body: r.request().postData() ?? "" }); return json({ ok: true, at: Date.now() }); }
    if (u.pathname === "/lanes") return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: lanes });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: lanes }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch { /* none */ } addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(30_000);
  await page.goto(`${BASE}/builder`, { waitUntil: "load", timeout: 240_000 });
  await page.locator("[data-agents-key]").waitFor({ timeout: 90_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector(`${L} [data-manager-column-body]`);
  await page.locator(`${L} [data-manager-pane="${GZ.id}"] [data-pane-asks-bar]`).first().waitFor({ timeout: 20_000 }).catch(() => {});
  return { ctx, page };
}
const pane = (id) => `${L} [data-manager-pane="${id}"]`;
const visible = (page, sel) => page.locator(sel).evaluateAll((els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).length);

try {
  const { ctx, page } = await open();
  const G = pane(GZ.id), B = pane(BAT.id);

  /* 1. One pane per chat id, before and while pointing at it. */
  const batBefore = await page.locator(B).count();
  await page.locator(`${B}`).first().hover();
  await page.waitForTimeout(400);
  const batHover = await page.locator(`${L} [data-manager-pane="${BAT.id}"]`).count();
  check("1 a chat listed twice is one pane, and pointing at it brings no copy", batBefore === 1 && batHover === 1, `${batBefore} → ${batHover}`);

  /* 2. One list open. */
  const openNow = async () => page.locator(`${L} [data-pane-asks-bar="open"]`).evaluateAll((els) => els.map((e) => e.closest("[data-manager-pane]")?.getAttribute("data-manager-pane")));
  const none = await openNow();
  await page.locator(`${G} [data-pane-asks-bar]`).first().click();
  await page.waitForTimeout(250);
  const gOpen = await openNow();
  await page.locator(`${B} [data-pane-asks-bar]`).first().click();
  await page.waitForTimeout(250);
  const bOpen = await openNow();
  const gBoxes = await visible(page, `${G} [data-qbox]`);
  check("2 one question list open in the whole Builder", none.length === 0 && gOpen.length === 1 && gOpen[0] === GZ.id && bOpen.length === 1 && bOpen[0] === BAT.id && gBoxes === 0,
    `start ${none.length}, then ${gOpen.join(",")}, then ${bOpen.join(",")}, gz boxes ${gBoxes}`);

  /* 4 and 6 on the bat's round (no model takes). */
  const BA = `${B} [data-qbox="bat-anim"]`;
  const tickVis = async (k) => page.locator(`${BA} [data-qbox-tick="${k}"]`).evaluate((e) => getComputedStyle(e).visibility);
  await page.mouse.move(5, 5);
  await page.waitForTimeout(150);
  const tickAway = await tickVis("A");
  await page.locator(`${BA} [data-qbox-option="A"]`).hover();
  await page.waitForTimeout(150);
  const tickOn = await tickVis("A");
  const glow = await page.locator(`${BA} [data-qbox-option="A"]`).evaluate((e) => getComputedStyle(e).boxShadow);
  check("4 the tick box shows only on a pointed-at option; unticked, it glows red", tickAway === "hidden" && tickOn === "visible" && /255, 84, 112/.test(glow), `${tickAway} → ${tickOn}, glow ${glow.slice(0, 60)}`);

  await page.locator(`${BA} [data-qbox-option="A"]`).click();
  await page.waitForTimeout(200);
  const bad = page.locator(`${BA} [data-qbox-judge] [data-verdict-button="bad"]`);
  await bad.click();
  await page.waitForTimeout(500);
  const today = await page.locator(`${L} [data-verdict-today]`).count(), takeBack = await page.locator(`${L} [data-verdict-clear]`).count();
  check("6 no Sent today, no take-back button after a Bad attempt", today === 0 && takeBack === 0 && (await page.locator(`${BA} [data-qbox-judged="bad"]`).count()) === 1, `today ${today}, take back ${takeBack}`);

  /* 5. Every option marked: 3 s with Wait. */
  const before = posts.length;
  for (const k of ["B", "C"]) await page.locator(`${BA} [data-qbox-option="${k}"]`).click();
  await page.waitForTimeout(300);
  const waiting = await page.locator(`${BA} [data-qbox-auto-wait]`).count();
  if (waiting) await page.locator(`${BA} [data-qbox-auto-wait]`).click();
  await page.waitForTimeout(3600);
  const sent = posts.slice(before).filter((p) => p.body.includes("bat-anim") && /choose|answer/.test(p.path + p.body));
  const heldWords = await page.locator(`${BA} [data-qbox-auto]`).getAttribute("data-qbox-auto-held").catch(() => "");
  check("5 every option marked: a 3 s wait with Wait, and Wait stops the send", waiting === 1 && sent.length === 0 && heldWords === "1", `wait ${waiting}, sent ${sent.length}, held ${heldWords}`);

  /* 3. The model squares on the gzthree round. */
  await page.locator(`${G} [data-pane-asks-bar]`).first().click();
  await page.waitForTimeout(300);
  const GA = `${G} [data-qbox="gz-anim"]`;
  const squares = await page.locator(`${GA} [data-qbox-model]`).count();
  const emoteLetters = await page.locator(`${GA} [data-qbox-letter-emote]`).evaluateAll((els) => els.map((e) => e.getAttribute("data-qbox-letter-emote")));
  const sq = page.locator(`${GA} [data-qbox-model="B"]`);
  await sq.hover();
  await page.waitForTimeout(400);
  const playing = await sq.getAttribute("data-qbox-model-playing");
  const bigOnHover = await page.locator(`${GA} [data-qbox-big="B"]`).count(), labelGone = await page.locator(`${GA} [data-qbox-label="B"]`).count();
  /* Headless Chrome draws WebGL on the CPU: a real mouse press waits behind the frames, so the presses go straight to the element. */
  await sq.dispatchEvent("click");
  const alive = await Promise.race([page.evaluate(() => 1), new Promise((r) => setTimeout(() => r(0), 8000))]);
  if (!alive) throw new Error("the page froze after a press on a model square");
  await page.waitForTimeout(300);
  const kept = await page.locator(`${GA} [data-qbox-big="B"]`).getAttribute("data-qbox-big-kept").catch(() => "");
  const judgeBefore = await page.locator(`${GA} [data-qbox-judge]`).count();
  await page.locator(`${GA} [data-qbox-talk="B"]`).dispatchEvent("click");
  await page.waitForTimeout(250);
  const judgeAfter = await page.locator(`${GA} [data-qbox-judge="B"]`).count();
  let model = "no --glb";
  if (glbBytes) { await page.waitForTimeout(2500); model = (await page.locator(`${GA} [data-qbox-big="B"] [data-turn-take]`).getAttribute("data-turn-take").catch(() => "")) ?? ""; }
  check("3 model squares, emote in the letter's place; pointing shows the big model, a press keeps it, its line opens the Judge row",
    squares === 3 && emoteLetters.length === 3 && playing === "1" && bigOnHover === 1 && labelGone === 0 && kept === "1" && judgeBefore === 0 && judgeAfter === 1 && (!glbBytes || model === "ready"),
    `squares ${squares}, emotes ${emoteLetters.join(",")}, playing ${playing}, big ${bigOnHover}, label ${labelGone}, kept ${kept}, judge ${judgeBefore}→${judgeAfter}, model ${model}`);
  if (SHOTS) { mkdirSync(SHOTS, { recursive: true }); const r = await page.locator(GA).boundingBox(); if (r) await page.screenshot({ path: path.join(SHOTS, "model-option.png"), clip: r, timeout: 60_000 }).then(() => console.log("  shot model-option"), (e) => console.log("  (no shot: " + e.message.split("\n")[0] + ")")); }

  /* 7. The tokens card: hover only. */
  await page.locator(`${G} [data-pane-asks-bar]`).first().dispatchEvent("click"); /* shut: its models stop drawing, so the mouse gets through */
  await page.waitForTimeout(800);
  const key = page.locator(`${G} [data-info="tokens"]`).first();
  if (await key.count()) {
    await key.hover();
    await page.waitForTimeout(150);
    const onHover = await page.locator("[data-tokens-card]").count();
    await page.mouse.move(5, 5);
    await page.waitForTimeout(150);
    const off = await page.locator("[data-tokens-card]").count();
    await key.evaluate((e) => { e.blur(); e.focus(); });
    await page.waitForTimeout(150);
    const onFocus = await page.locator("[data-tokens-card]").count();
    check("7 the tokens card shows on hover only, never from a focus that came back", onHover === 1 && off === 0 && onFocus === 0, `hover ${onHover}, away ${off}, focus ${onFocus}`);
  } else check("7 the tokens card shows on hover only, never from a focus that came back", false, "no tokens key on the pane");
  await ctx.close();
} catch (e) {
  check("ran", false, e.message);
}
await browser.close();
if (errors.length) console.log("page errors:", errors.slice(0, 3).join(" | "));
const ok = results.filter(Boolean).length;
console.log(`${ok}/${results.length} green`);
process.exit(ok === results.length ? 0 : 1);

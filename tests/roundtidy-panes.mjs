#!/usr/bin/env node
/**
 * 🗳 ROUNDTIDY (J, 9 Dec 2026): the questions and picture rounds in the chat panes, as J marked them. One check per point:
 *   1. one pane-wide bar opens or closes the chat's questions; the status lines stay; no little ▾ on the watch line;
 *   2. an older take of the same design (and its animations) is gone once a newer one is up; designs and animations apart;
 *   3. every option marked (ticked) sends the answer by itself;
 *   4. an animation option shows its universal emote (walk = 🚶), big and coloured, no pale still;
 *   5. tags (the Judge row) open only on a press on an option, one set at a time across every pane.
 * With `--shots <dir>` it also saves the four emote looks (e1..e4) of one pane, for J's round.
 *
 *   npx next dev --webpack -p 3283
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/roundtidy-panes.mjs http://localhost:3283 [--shots dir]
 *
 * Fixture feed only; every Helper call is answered here. Covers: AgentsManager.tsx (QuestionsBar), panel/QuestionStack.tsx,
 * watch/WatchLine.tsx, rounds/supersede.ts (through lanes.ts), rounds/clipEmote.ts, rounds/EmoteIcon.tsx, rounds/boxRules.ts.
 */
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

const BASE = (process.argv[2] ?? "http://localhost:3283").replace(/\/$/, "");
const SHOTS = process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : "";
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const ago = (min) => new Date(Date.now() - min * 60_000).toISOString();
const uid = (n) => `local_${String(n).padStart(8, "0")}-aaaa-4bbb-8ccc-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C32 = row(32, "Coordinator 32", "work", { kind: "coordinator", lane: "coordinator-32", code: "C32", seat: "green" });
const GZ = row(41, "Gzthree", "need", { code: "GZTHREE", emoji: "🦖", runBy: C32.id, area: "Models" });
const BAT = row(43, "Batpane", "need", { code: "BATPANE", emoji: "🦇", runBy: C32.id, area: "Models" });
const pic = (k) => `pics/${k}.svg`;
const clipOpts = (prefix, list) => list.map(([clip, label], i) => ({ key: String.fromCharCode(65 + i), label, clip: `${prefix}_${clip}`, picture: pic(`${prefix}-${clip}`) }));
const GZ_CLIPS = [["idle", "Idle"], ["walk", "Walk (heavy stomp)"], ["swim", "Swim"], ["roar", "Roar"]];
const BAT_CLIPS = [["hang", "Hang"], ["glide", "Glide"], ["bite", "Bite"], ["death", "Death"]];
const ROUNDS = [
  { id: "gz3-1", lane: "gzthree", at: ago(60), title: "Design 02, take 1", options: [{ key: "A", label: "As built", picture: pic("t1") }] },
  { id: "gz3-1-anim", lane: "gzthree", at: ago(60), linked: "gz3-1", title: "Design 02 take 1: its animations", options: clipOpts("gz", GZ_CLIPS) },
  { id: "gz3-2", lane: "gzthree", at: ago(20), linked: "gz3-1", title: "Design 02, take 2", options: [{ key: "A", label: "As built", picture: pic("t2") }] },
  { id: "gz3-2-anim", lane: "gzthree", at: ago(20), linked: "gz3-2", title: "Design 02 take 2: its animations", options: clipOpts("gz", GZ_CLIPS) },
  { id: "bat-1-anim", lane: "batpane", at: ago(10), title: "The bat-man's animations", options: clipOpts("bm", BAT_CLIPS) },
];
const FEED = { decisions: [], questions: [], merges: [], checks: [], iterations: ROUNDS, coordinators: [{ id: "c", name: "Coordinator", chats: [C32, GZ, BAT] }] };
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="140"><rect width="220" height="140" fill="#bfc3c8"/><ellipse cx="110" cy="80" rx="20" ry="40" fill="#eef"/></svg>`;

const { chromium } = await import("playwright-core");
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
const posts = [];
const L = "[data-agents-left]";
async function open(query = "") {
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
  await page.goto(`${BASE}/builder${query}`, { waitUntil: "load", timeout: 240_000 });
  await page.locator("[data-agents-key]").waitFor({ timeout: 90_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector(`${L} [data-manager-column-body]`);
  await page.locator(`${L} [data-manager-pane="${GZ.id}"] [data-qbox]`).first().waitFor({ timeout: 15_000 }).catch(() => {});
  return { ctx, page };
}
const pane = (id) => `${L} [data-manager-pane="${id}"]`;
const visible = (page, sel) => page.locator(sel).evaluateAll((els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).length);

try {
  const { ctx, page } = await open();
  const P = pane(GZ.id);

  /* 1. The bar. */
  const bar = page.locator(`${P} [data-pane-asks-bar]`);
  const had = await bar.count();
  const boxesBefore = await visible(page, `${P} [data-qbox]`);
  const statusBefore = await visible(page, `${P} [data-chat-box]`);
  await bar.first().click();
  await page.waitForTimeout(250);
  const shut = await bar.first().getAttribute("data-pane-asks-bar");
  const boxesShut = await visible(page, `${P} [data-qbox]`);
  const statusShut = await visible(page, `${P} [data-chat-box]`);
  await bar.first().click();
  await page.waitForTimeout(250);
  const boxesBack = await visible(page, `${P} [data-qbox]`);
  const drops = await page.locator(`${L} [data-manager-pane] [data-watch-press]`).count();
  check("1 one bar opens or closes the questions; the status stays; no little ▾", had === 1 && boxesBefore > 0 && shut === "shut" && boxesShut === 0 && statusShut === statusBefore && statusShut > 0 && boxesBack === boxesBefore && drops === 0,
    `bar ${had}, boxes ${boxesBefore}→${boxesShut}→${boxesBack}, status ${statusBefore}/${statusShut}, ▾ ${drops}`);

  /* 2. Old takes gone. */
  const ids = await page.locator(`${P} [data-qbox]`).evaluateAll((els) => els.map((e) => e.getAttribute("data-qbox")));
  check("2 an older take and its animations are gone; the newest design and animations stay apart", !ids.includes("gz3-1") && !ids.includes("gz3-1-anim") && ids.includes("gz3-2") && ids.includes("gz3-2-anim"), ids.join(", "));

  /* 4. Emotes. */
  const anim = `${P} [data-qbox="gz3-2-anim"]`;
  const emotes = await page.locator(`${anim} [data-qbox-emote]`).evaluateAll((els) => els.map((e) => ({ id: e.getAttribute("data-qbox-emote"), text: e.textContent, h: e.getBoundingClientRect().height, bg: getComputedStyle(e).backgroundImage + getComputedStyle(e).backgroundColor })));
  const stills = await page.locator(`${anim} [data-qbox-still]`).count();
  const walk = emotes.find((e) => e.id === "walk");
  check("4 animation options show their emote (walk 🚶), big and coloured, no pale still", emotes.length === 4 && stills === 0 && !!walk && walk.text.includes("🚶") && walk.h >= 30 && /rgb|gradient/.test(walk.bg),
    JSON.stringify(emotes.map((e) => `${e.id}:${e.text}:${Math.round(e.h)}`)));

  /* 5. Tags on a press only, one set at a time. */
  const firstOpt = page.locator(`${anim} [data-qbox-option="B"]`);
  await firstOpt.hover();
  await page.waitForTimeout(200);
  const onHover = await page.locator(`${L} [data-qbox-judge]`).count();
  await firstOpt.click();
  await page.waitForTimeout(200);
  const onPress = await page.locator(`${L} [data-qbox-judge]`).evaluateAll((els) => els.map((e) => e.closest("[data-qbox]")?.getAttribute("data-qbox") + ":" + e.getAttribute("data-qbox-judge")));
  const other = page.locator(`${pane(BAT.id)} [data-qbox="bat-1-anim"] [data-qbox-option="A"]`);
  await other.click();
  await page.waitForTimeout(200);
  const onOther = await page.locator(`${L} [data-qbox-judge]`).evaluateAll((els) => els.map((e) => e.closest("[data-qbox]")?.getAttribute("data-qbox") + ":" + e.getAttribute("data-qbox-judge")));
  check("5 tags open only on a press, one set at a time across panes", onHover === 0 && onPress.length === 1 && onPress[0] === "gz3-2-anim:B" && onOther.length === 1 && onOther[0] === "bat-1-anim:A",
    `hover ${onHover}, press ${onPress.join("|")}, other ${onOther.join("|")}`);

  /* 3. Every option ticked: it sends by itself. */
  const before = posts.length;
  for (const k of ["B", "C", "D"]) await page.locator(`${pane(BAT.id)} [data-qbox="bat-1-anim"] [data-qbox-option="${k}"]`).click();
  await page.waitForTimeout(2500);
  const sent = posts.slice(before).filter((p) => /answer|press|choose/.test(p.path) && p.body.includes("bat-1-anim"));
  check("3 every option marked: the answer goes by itself", sent.length >= 1 && /A, B, C, D|A,B,C,D/.test(sent.map((s) => s.body).join(" ")), sent.map((s) => `${s.path} ${s.body.slice(0, 120)}`).join(" | ") || `posts: ${posts.slice(before).map((p) => p.path).join(",")}`);
  await ctx.close();

  if (SHOTS) {
    mkdirSync(SHOTS, { recursive: true });
    for (const id of ["e1", "e2", "e3", "e4"]) {
      const { ctx: c2, page: p2 } = await open(`?emote=${id}`);
      const el = p2.locator(`${pane(GZ.id)} [data-qbox="gz3-2-anim"]`).first();
      await el.scrollIntoViewIfNeeded();
      await p2.mouse.move(5, 5);
      await p2.waitForTimeout(400);
      await el.screenshot({ path: path.join(SHOTS, `${id}.png`) });
      console.log("  shot", id);
      await c2.close();
    }
  }
} catch (e) {
  check("ran", false, e.message);
}
await browser.close();
if (errors.length) console.log("page errors:", errors.slice(0, 3).join(" | "));
const ok = results.filter(Boolean).length;
console.log(`${ok}/${results.length} green`);
process.exit(ok === results.length ? 0 : 1);

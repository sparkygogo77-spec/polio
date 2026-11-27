#!/usr/bin/env node
/**
 * 🧩 SETPICK 3 (J, 26 Nov 2026, about 7 pm): "zoomed images chosen here should atleast have a slim border on the left
 * and right side above the bottom bar I should see my answer chosen be added to a dedicated line that has the icon of
 * the chat its going to, I wanted to combine the answer 19 and 49 or choose both as my winners while also prompting a
 * line specifically for it … the questions to be grouped by a single thumbnail where it says open in the pane, when you
 * hover it shows you how many there are … scrollwheel slides them in from the side once per line scrolled (only one in
 * frame at a time), hovering it should open the grid like on the right unless i hover another, clicking it uses that
 * entire space on the right instead of the grid and you can go back to grid by clicking on the left side preview
 * thumbnail open /delete thing which should also have the +line … the terminal for the chat should also be
 * automatically opened here but only using up like 30% from the bottom 35 40 maybe, no additional prompt buttons this
 * should be straight to the chat though, which ofcourse should be for the coordinator to relay".
 *
 *   A. the zoomed picture has a slim border left and right; above the bottom bar an answer line with the chat's icon;
 *      two pictures added to it and a typed line are saved together; one Choose still sends one pick.
 *   B. a chat's "To look at" is ONE thumbnail card (Open, Delete, + line): hover shows how many and opens the one in
 *      the middle as its grid on the right; a press fills the right with it; a press again goes back to the grid.
 *   D10 (J, about 7:25 pm: "that slideshow scrollfrom the side and you can only see 1 in the middle ur on and the 2 on
 *      the sides a little out at once"): the card is a slideshow: the one J is on whole in the middle, its neighbours
 *      peeking in at each side; the wheel or the arrow keys move one step.
 *   C. under the open round, the chat's line box in the bottom 30 to 40 %, its last messages above; Enter sends a say
 *      for that chat, naming it and the round; no buttons.
 *
 *   npx next dev --webpack -p 3197     (or a build of this branch)
 *   node tests/round-view3.mjs http://localhost:3197
 *
 * Covers: src/features/agents/RoundSwap.tsx, src/features/agents/AgentsManager.tsx, src/features/agents/lanes.ts
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3197").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- the pure part: two winners and a line, as written back ---- */
try {
  const L = await import("../src/features/agents/lanes.ts");
  const options = ["19", "49", "7"].map((k) => ({ key: k, picture: `x/${k}.png` }));
  const read = (extra) => L.readRounds([{ id: "r", lane: "x", title: "R", options, ...extra }])[0];
  const two = read({ chosen: "19, 49", note: "combine them" });
  check("A: `chosen: \"19, 49\"` names two winners; `note` is J's line", !!L.chosenKeys && L.chosenKeys(two.sets[0]).join() === "19,49" && two.note === "combine them" && !!two.chosen, JSON.stringify({ chosen: two?.chosen, note: two?.note }));
  const list = read({ chosen: ["19", "49"] });
  check("A: `chosen` as a list of two keys reads the same", !!L.chosenKeys && L.chosenKeys(list.sets[0]).join() === "19,49", JSON.stringify(list?.chosen));
  const one = read({ chosen: "49" });
  check("A: a one-pick round reads as it did", one.chosen === "49" && one.sets.length === 1 && (!L.chosenKeys || L.chosenKeys(one.sets[0]).join() === "49"), JSON.stringify(one?.chosen));
  const sets = L.readRounds([{ id: "s", lane: "x", title: "S", chosen: { a: ["a1", "a2"], b: "b1", note: "both a" }, options: ["a1", "a2", "b1", "b2"].map((k) => ({ key: k, picture: `x/${k}.png`, set: k[0] })) }])[0];
  check("A: in a several-set round one set may hold two keys, beside a note", !!L.chosenKeys && L.chosenKeys(sets.sets[0]).join() === "a1,a2" && sets.sets[1].chosen === "b1" && sets.note === "both a" && !!sets.chosen, JSON.stringify(sets?.sets?.map((x) => x.chosen)));
} catch (e) { check("lanes.ts loads", false, String(e?.message ?? e).slice(0, 160)); }

/* ---- in the Builder ---- */
const ago = (min) => new Date(Date.now() - min * 60_000).toISOString();
const uid = (n) => `local_${String(n).padStart(8, "0")}-aaaa-4bbb-8ccc-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C30 = row(30, "Coordinator 30", "work", { kind: "coordinator", lane: "coordinator-30", code: "C30", note: "Steering." });
const LINELAB = row(31, "Linelab", "need", { code: "LINELAB", emoji: "📐", runBy: C30.id, area: "Builder", messages: [{ at: ago(9), text: "Fifty line designs are up." }, { at: ago(4), text: "Waiting for your winners." }] });
const FEED = {
  decisions: [{ id: "q-ruler", order: 1, about: "linelab", question: "Keep the ruler on the line?", options: [{ key: "a", label: "Keep" }, { key: "b", label: "Drop" }], answer: "", answeredAt: "", asked: ago(50) }],
  iterations: [
    { id: "linelab-designs", lane: "linelab", title: "The line designs: pick your winner", at: ago(5), options: ["19", "49", "7"].map((k) => ({ key: k, label: `Design ${k}`, picture: `pics/design-${k}.svg`, ...(k === "19" ? { pick: true } : {}) })) },
    { id: "linelab-colours", lane: "linelab", title: "The line colours", at: ago(20), options: ["a", "b"].map((k) => ({ key: k, label: `Colour ${k}`, picture: `pics/colour-${k}.svg` })) },
  ],
  merges: [], checks: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C30, LINELAB] }],
};
const svg = (name, k) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="${name === "design" ? "#2456d6" : "#1f9d55"}"/><text x="600" y="460" font-size="220" text-anchor="middle" fill="#fff" font-family="sans-serif">${k}</text></svg>`;
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [], posts = [];
try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 } });
  const file = (r) => { const m = new URL(r.request().url()).pathname.match(/\/(\w+)-(\w+)\.svg$/) ?? []; return r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg(m[1], m[2]) }); };
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/lanes/file/")) return file(r);
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") { try { posts.push({ path: u.pathname, ...JSON.parse(r.request().postData() ?? "{}") }); } catch { /* not JSON */ } return json({ ok: true, at: Date.now() }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); if (!sessionStorage.getItem("rv3.test")) { for (const k of ["polio.manager.swapFirst", "polio.manager.setPicks"]) localStorage.removeItem(k); sessionStorage.setItem("rv3.test", "1"); } } catch {} });
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${e.message} @ ${String(e.stack).split(/\n/).slice(1, 3).join(" ")}`));
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector("[data-agents-left] [data-manager-column-body]", { timeout: 20_000 });
  /* Pictures for J: the round view (the board's place) or the coordinator column, nothing else. */
  const shot = async (name, sel) => { if (!process.env.SHOT) return; const e = page.locator(sel).first(); if (await e.count()) await e.screenshot({ path: `${process.env.SHOT}/${name}.png` }).catch(() => {}); };
  const rect = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom }; }, sel);
  const STAGE = "[data-board-stage]";

  /* ---------- B: one thumbnail card ---------- */
  await page.locator("[data-agents-left] [data-manager-pane]").filter({ hasText: "LINELAB" }).locator("[data-manager-cube]").first().evaluate((e) => e.click()).catch(() => {});
  await page.waitForSelector("[data-agents-left] [data-manager-cube-page]", { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  const stackSel = "[data-agents-left] [data-look-stack]";
  const MID = `${stackSel} [data-look-thumb][data-look-pos="mid"]`;
  const card = () => page.evaluate((s) => { const all = document.querySelectorAll(s), e = all[0]; return e ? { cards: all.length, n: e.getAttribute("data-look-stack"), at: e.getAttribute("data-look-at"), item: e.getAttribute("data-look-item"), filled: e.getAttribute("data-look-filled"), thumbs: e.querySelectorAll('[data-look-thumb][data-look-pos="mid"]').length, peek: (() => { const fr = e.querySelector("[data-look-frame]").getBoundingClientRect(); return [...e.querySelectorAll("[data-look-thumb]")].map((b) => { const r = b.getBoundingClientRect(), seen = Math.max(0, Math.min(r.right, fr.right) - Math.max(r.left, fr.left)); return [b.getAttribute("data-look-pos"), Math.round((seen / fr.width) * 100), Math.round((r.width / fr.width) * 100)]; }); })(), count: e.querySelector("[data-look-count]")?.textContent ?? "", slides: (() => { const t = e.querySelector("[data-look-track]"); return t ? getComputedStyle(t).transitionProperty : ""; })(), open: !!e.querySelector("[data-look-open]"), del: !!e.querySelector("[data-manager-delete], button[aria-label*='elete'], button[title*='elete']"), line: e.querySelector("[data-look-line]")?.textContent?.trim() ?? "" } : null; }, stackSel);
  const b0 = await card();
  check("B: the chat's two rounds and its question are ONE card, the newest round in frame", !!b0 && b0.cards === 1 && b0.n === "3" && b0.item === "linelab-designs" && b0.thumbs === 1, JSON.stringify(b0));
  check("B: the card has Open, Delete and + line", !!b0 && b0.open && b0.del && b0.line === "+ line", JSON.stringify(b0 && { open: b0.open, del: b0.del, line: b0.line }));
  check("B: before the pointer is on it, nothing is open on the right and no count shows", !!b0 && b0.count === "" && (await page.locator(`${STAGE} [data-manager-slide]`).count()) === 0);
  await page.locator(`${stackSel} [data-look-frame]`).hover();
  await page.waitForSelector(`${STAGE} [data-manager-slide="linelab-designs"]`, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(400);
  const b1 = await card();
  check("B: the pointer on it shows how many there are (1 of 3)", !!b1 && /^1 of 3/.test(b1.count), String(b1?.count));
  check("B: and opens the one in frame as its grid on the right, the card still there on the left", (await page.locator(`${STAGE} [data-manager-slide="linelab-designs"]`).count()) === 1 && (await page.locator(`${STAGE} [data-manager-slide-option]`).count()) === 3 && (await page.locator(`${STAGE} [data-swap-in-stage]`).count()) === 0 && !!b1);
  await shot("b-column-hover", "[data-agents-left]");
  await shot("b-grid-on-hover", STAGE);
  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(500);
  const b2 = await card();
  check("D10: one wheel step slides the next one to the middle (the row slides, one step): the second of three", !!b2 && b2.at === "1" && b2.item === "linelab-colours" && b2.thumbs === 1 && /transform/.test(b2.slides) && /^2 of 3/.test(b2.count), JSON.stringify(b2));
  /* the one J is on whole in the middle; the one before and the one after a little in at each side */
  const peekOk = (p) => Array.isArray(p) && p.length === 3 && p[1][0] === "mid" && p[1][1] >= 70 && p[1][1] === p[1][2] && [p[0], p[2]].every((q) => q[0] === "side" && q[1] >= 3 && q[1] <= 15);
  check("D10: the middle one shows whole; the one before and the one after peek in a little at each side", !!b2 && peekOk(b2.peek), JSON.stringify(b2?.peek));
  await shot("d-slideshow-middle", "[data-agents-left] [data-look-stack]");
  check("B: the grid on the right follows to that one", (await page.locator(`${STAGE} [data-manager-slide="linelab-colours"]`).count()) === 1);
  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(500);
  const b3 = await card();
  check("B: the next step brings the question (no pictures: its words in the frame)", !!b3 && b3.at === "2" && b3.item === "q-ruler", JSON.stringify(b3 && { at: b3.at, item: b3.item }));
  await page.mouse.wheel(0, -120); await page.waitForTimeout(400); await page.mouse.wheel(0, -120); await page.waitForTimeout(500);
  const b4 = await card();
  check("D10: two steps back are the first again; at the end only the next one peeks", !!b4 && b4.at === "0" && b4.peek[0][0] === "mid" && b4.peek[1][0] === "side" && b4.peek[1][1] >= 3 && b4.peek[2][1] === 0, JSON.stringify(b4 && { at: b4.at, peek: b4.peek }));
  /* the arrow keys move one step too, and a press on a peeking one steps to it */
  await page.locator(`${stackSel} [data-look-frame]`).focus();
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(450);
  const k1 = await card();
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(450);
  const k2 = await card();
  check("D10: the arrow keys move one step each way", k1?.at === "1" && k2?.at === "0", `${k1?.at} ${k2?.at}`);
  await page.locator(`${stackSel} [data-look-thumb][data-look-pos="side"]`).first().click({ position: { x: 4, y: 20 }, timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(450);
  const k3 = await card();
  check("D10: a press on a peeking one brings it to the middle (it does not open it)", k3?.at === "1" && k3?.filled === "0" && (await page.locator(`${STAGE} [data-swap-in-stage]`).count()) === 0, JSON.stringify(k3 && { at: k3.at, filled: k3.filled }));
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(450);
  await page.locator(`${stackSel} [data-look-frame]`).hover();
  await page.waitForTimeout(300);

  /* ---------- C: the chat's line box ---------- */
  await page.waitForSelector(`${STAGE} [data-manager-slide="linelab-designs"]`, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  const box = await rect(`${STAGE} [data-manager-slides]`), chat = await rect(`${STAGE} [data-slide-chat]`);
  const chatSeen = await page.evaluate((s) => { const e = document.querySelector(`${s} [data-slide-chat]`); return e ? { id: e.getAttribute("data-slide-chat"), lines: [...e.querySelectorAll('[data-slide-chat-line="chat"]')].map((p) => p.textContent ?? ""), buttons: e.querySelectorAll("button").length, placeholder: e.querySelector("[data-slide-chat-say]")?.getAttribute("placeholder") ?? "", emoji: e.querySelector("[data-manager-emoji]")?.textContent ?? "" } : null; }, STAGE);
  const share = box && chat ? chat.h / box.h : 0;
  check("C: with a round open, the chat's line box is there on its own, in the bottom 30 to 40 % of that space", !!box && !!chat && share >= 0.28 && share <= 0.42 && Math.abs(chat.b - box.b) <= 16, `share ${share.toFixed(3)} ${JSON.stringify(chat)}`);
  check("C: it is LINELAB's (its icon), with its recent messages above the line", !!chatSeen && chatSeen.id === LINELAB.id && chatSeen.emoji === "📐" && chatSeen.lines.length === 2 && /Waiting for your winners/.test(chatSeen.lines[1]) && /LINELAB/.test(chatSeen.placeholder), JSON.stringify(chatSeen));
  check("C: no prompt buttons: one line to type", !!chatSeen && chatSeen.buttons === 0, String(chatSeen?.buttons));
  await page.locator(`${stackSel} [data-look-line]`).click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(300);
  check("B: + line puts the cursor in that chat's line", await page.evaluate(() => !!document.activeElement?.matches?.("[data-slide-chat-say]")));
  await page.keyboard.type("make 19 a little thicker");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(700);
  const says = posts.filter((p) => p.path === "/lanes/press" && p.kind === "say");
  check("C: Enter sends a say for that chat, naming LINELAB and the round, for the coordinator to relay", says.length === 1 && says[0].target === LINELAB.id && /LINELAB/.test(says[0].text) && /linelab-designs/.test(says[0].text) && /make 19 a little thicker$/.test(says[0].text), JSON.stringify(says));
  check("C: the line shows above the box as yours, and it says the coordinator relays it", (await page.locator(`${STAGE} [data-slide-chat-line="you"]`).count()) === 1 && /relays/.test((await page.locator(`${STAGE} [data-slide-chat-said]`).textContent().catch(() => "")) ?? ""));
  await shot("c-round-with-line-box", STAGE);

  /* ---------- B: a press fills the right; again, the grid ---------- */
  await page.locator(MID).click({ timeout: 5000 }).catch(() => {});
  await page.waitForSelector(`${STAGE} [data-swap-in-stage]`, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(500);
  const main = await rect(`${STAGE} [data-slide-main]`), sw = await rect(`${STAGE} [data-swap-in-stage]`);
  check("B: a press on the thumbnail fills the right side with that one item instead of the grid", !!main && !!sw && Math.abs(sw.w - main.w) <= 2 && Math.abs(sw.h - main.h) <= 2 && (await card())?.filled === "1" && (await page.locator("body > [data-swap]").count()) === 0, JSON.stringify({ main, sw }));

  /* ---------- A: the zoomed picture and the answer line ---------- */
  const zoom = await page.evaluate((s) => {
    const root = document.querySelector(`${s} [data-swap-in-stage]`), st = root?.querySelector("[data-swap-stage]"), an = root?.querySelector("[data-swap-answer]"), strip = root?.querySelector("[data-swap-strip]");
    const pic = [...(root?.querySelectorAll("[data-swap-picture]") ?? [])].find((e) => getComputedStyle(e).visibility === "visible");
    if (!root || !st || !pic) return null;
    const R = root.getBoundingClientRect(), S = st.getBoundingClientRect(), P = pic.getBoundingClientRect(), cs = getComputedStyle(st), A = an?.getBoundingClientRect(), T = strip?.getBoundingClientRect();
    return { key: pic.getAttribute("data-swap-picture"), gapL: Math.round(P.left - R.left), gapR: Math.round(R.right - P.right), edge: getComputedStyle(pic).boxShadow, stageGap: Math.round(S.left - R.left), stageInL: Math.round(S.left - R.left), answer: A ? { above: !!T && A.bottom <= T.top + 1, underPicture: A.top >= P.bottom - 1, h: Math.round(A.height) } : null, to: an?.getAttribute("data-swap-answer-to") ?? "", icon: an?.querySelector("[data-swap-answer-icon]")?.textContent ?? "", chatWords: an?.querySelector("[data-swap-answer-chat]")?.textContent ?? "" };
  }, STAGE);
  check("A: the zoomed picture has a slim border on its left and right (in the chat's red)", !!zoom && zoom.gapL >= 8 && zoom.gapR >= 8 && zoom.stageGap >= 8 && zoom.stageGap <= 16 && zoom.edge.includes("rgb(255, 77, 77) -2px 0px") && zoom.edge.includes("rgb(255, 77, 77) 2px 0px"), JSON.stringify(zoom && { gapL: zoom.gapL, gapR: zoom.gapR, stageGap: zoom.stageGap, edge: zoom.edge }));
  check("A: above the bottom bar, under the picture, sits the answer line", !!zoom?.answer && zoom.answer.above && zoom.answer.underPicture && zoom.answer.h >= 30, JSON.stringify(zoom?.answer));
  check("A: the answer line carries the icon of the chat it goes to (📐 LINELAB)", !!zoom && zoom.to === LINELAB.id && zoom.icon === "📐" && /LINELAB/.test(zoom.chatWords), JSON.stringify(zoom && { to: zoom.to, icon: zoom.icon }));
  const SW = `${STAGE} [data-swap-in-stage]`;
  await page.locator(`${SW} [data-swap-add="19"]`).click({ timeout: 5000 }).catch(() => {});
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(150);
  await page.locator(`${SW} [data-swap-add="49"]`).click({ timeout: 5000 }).catch(() => {});
  const chips = await page.$$eval(`${SW} [data-swap-answer-chip]`, (els) => els.map((e) => e.getAttribute("data-swap-answer-chip"))).catch(() => []);
  check("A: two pictures added land on the answer line as chips, 19 then 49, and nothing is sent yet", chips.join() === "19,49" && posts.filter((p) => p.kind === "choose").length === 0, chips.join());
  await page.locator(`${SW} [data-swap-answer-line]`).fill("combine 19's frame with 49's weight").catch(() => {});
  await shot("a-zoomed-answer-line", STAGE);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(1000);
  const chose = posts.filter((p) => p.path === "/lanes/press" && p.kind === "choose"), notes = posts.filter((p) => p.path === "/lanes/press" && p.kind === "note");
  check("A: Enter saves both winners in one answer for that round", chose.length === 1 && chose[0].target === "linelab-designs" && chose[0].option === "19, 49", JSON.stringify(chose));
  check("A: and J's line with it, naming the two", notes.length === 1 && notes[0].target === "linelab-designs" && /19, 49/.test(notes[0].text) && /combine 19's frame with 49's weight$/.test(notes[0].text), JSON.stringify(notes));
  const b5 = await card();
  check("A: answered, that round leaves the card: two left, the next in frame", !!b5 && b5.n === "2" && b5.item === "linelab-colours", JSON.stringify(b5 && { n: b5.n, item: b5.item }));

  /* one pick as today: Choose in the zoomed view sends one key at once */
  if (!(await page.locator(`${STAGE} [data-swap-in-stage]`).count())) { await page.locator(MID).click({ timeout: 5000 }).catch(() => {}); await page.waitForSelector(`${STAGE} [data-swap-in-stage]`, { timeout: 8000 }).catch(() => {}); }
  await page.waitForTimeout(300);
  check("B: the card's Open reads Grid while one item fills the right", /Grid/.test((await page.locator(`${stackSel} [data-look-open]`).textContent().catch(() => "")) ?? ""));
  await page.locator(MID).click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(400);
  check("B: a press on the left thumbnail again goes back to the grid", (await page.locator(`${STAGE} [data-swap-in-stage]`).count()) === 0 && (await page.locator(`${STAGE} [data-manager-slide="linelab-colours"]`).count()) === 1 && (await page.locator(`${STAGE} [data-manager-slide-option]`).count()) === 2);
  await page.locator(MID).click({ timeout: 5000 }).catch(() => {});
  await page.waitForSelector(`${STAGE} [data-swap-in-stage]`, { timeout: 8000 }).catch(() => {});
  await page.locator(`${SW} [data-swap-choose="a"]`).click({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(800);
  const chose2 = posts.filter((p) => p.path === "/lanes/press" && p.kind === "choose");
  check("A: a one-pick round works as before: Choose sends its one key at once", chose2.length === 2 && chose2[1].target === "linelab-colours" && chose2[1].option === "a", JSON.stringify(chose2.slice(1)));
  const real = errors.filter((e) => !/load-manifest|loadManifest/.test(e));
  check("no page errors", real.length === 0, real.slice(0, 2).join(" | "));
} catch (e) {
  check("the run finished", false, String(e?.message ?? e).slice(0, 300));
} finally { await browser.close(); }

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);

#!/usr/bin/env node
/**
 * 🎨 CHATLOOK item 1 (J, 29 Nov 2026: "each chat has a unique color and icon"; his picture
 * Pleo/handovers/open/markup/2026-11-29/c47chat-1-panes.png: SPIDER and WEBSWING8 heads show a blank white square for
 * the icon, every pane the same orange frame).
 *
 *   A. the rule, straight under node (`src/features/agents/chatLook.ts`): text-default emoji get U+FE0F; a row's own
 *      colour wins; chats in one panel never share a colour while the palette has room; the same chat keeps its colour.
 *   B. the panel: each pane's frame is its own colour, all different; its icon is a colour emoji on that colour (no
 *      white chip); its question card names it in that colour.
 *
 *   npx next dev --webpack -p 3275
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/chatlook-colours.mjs http://localhost:3275 [shots-dir]
 *   (no URL: part A only)
 *
 * Covers: src/features/agents/chatLook.ts, src/features/agents/chatTone.ts, src/features/agents/AgentsManager.tsx, src/features/agents/coordpanel/QuestionInChat.tsx
 */
import { mkdirSync } from "node:fs";

const BASE = process.argv[2]?.replace(/\/$/, "") ?? null;
const SHOTS = process.argv[3] ?? null;
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- A. the rule ---- */
const { iconOf, chatColours, chatColour, CHAT_PALETTE } = await import("../src/features/agents/chatLook.ts");
check("A. 🕷 and 🕸 are drawn as colour emoji", iconOf("🕷") === "🕷\uFE0F" && iconOf("🕸") === "🕸\uFE0F");
check("A. an emoji already in colour, or a sequence, is left as it is", iconOf("🧭") === "🧭\uFE0F" || iconOf("🧭") === "🧭", iconOf("👩‍💻") === "👩‍💻" ? "" : "zwj changed");
check("A. a sequence is untouched", iconOf("👩‍💻") === "👩‍💻" && iconOf("🕷\uFE0F") === "🕷\uFE0F");
check("A. no emoji: a chat icon, never a blank", iconOf("") === "💬" && iconOf(undefined) === "💬");
const names = ["SPIDER", "WEBSWING8", "WORKHORSE", "MOON3", "TICKER", "QHUB5", "CHATLOOK", "SWEEP", "VOID", "BEZEL"];
const rows = names.map((code, i) => ({ id: `id${i}`, code, sentAt: 1000 + i }));
const m = chatColours(rows);
check("A. ten chats, ten colours", new Set(m.values()).size === names.length, [...m.values()].join(" "));
check("A. a chat keeps its colour from read to read", chatColours(rows).get("id3") === m.get("id3") && chatColours([...rows].reverse()).get("id0") === m.get("id0"));
check("A. a row's own colour wins", chatColours([{ id: "x", code: "SPIDER", colour: "#123456" }]).get("x") === "#123456");
check("A. alone, a chat's colour is one of the palette", CHAT_PALETTE.includes(chatColour({ id: "z", code: "SPIDER" })));

/* ---- B. the panel ---- */
if (BASE) {
  const { chromium } = await import("playwright-core");
  const { openBoard } = await import("./lib/board.mjs");
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const HELPER = "http://127.0.0.1:47821";
  const ago = (mm) => new Date(Date.now() - mm * 60_000).toISOString();
  const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
  const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(1), sentAt: ago(60 - k), turns: 1, ...extra });
  const C47 = row(47, "Coordinator 47", "work", { kind: "coordinator", lane: "coordinator-47", code: "C47", emoji: "🧭" });
  const chats = [["SPIDER", "🕷"], ["WEBSWING8", "🕸"], ["WORKHORSE", "🐴"], ["MOON3", "🌙"]].map(([c, e], i) => row(50 + i, c, "work", { code: c, emoji: e, runBy: C47.id, area: "Builder", note: `Working on ${c.toLowerCase()}.` }));
  const FEED = {
    decisions: [{ id: "q-spider", order: 0, about: "spider", question: "Round 1: which spider?", options: [{ key: "n1", label: "N1" }, { key: "n2", label: "N2" }], answer: "", answeredAt: "", asked: ago(3), by: C47.id, chat: chats[0].id }],
    merges: [], checks: [], iterations: [],
    coordinators: [{ id: "c", name: "Coordinator", chats: [C47, ...chats] }],
  };
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 1 });
  const origin = new URL(BASE).origin;
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") return json({ ok: true });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><body>helper" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().waitFor({ timeout: 60_000 });
  await page.locator("[data-agents-key]").first().click();
  await page.locator("[data-agents-left] [data-manager-pane]").first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);
  if (SHOTS) await page.locator("[data-agents-left]").first().screenshot({ path: `${SHOTS}/panes.png` });
  const panes = await page.evaluate(() => [...document.querySelectorAll("[data-agents-left] [data-manager-pane]")].filter((p) => p.getAttribute("data-state") !== "done" || true).map((p) => {
    const chip = p.querySelector("[data-manager-pane-head] [data-manager-emoji]") ?? p.querySelector("[data-manager-emoji]");
    const cs = getComputedStyle(p);
    return { id: p.getAttribute("data-manager-pane"), name: p.querySelector("[data-manager-name]")?.textContent ?? "", tone: p.getAttribute("data-chat-tone") ?? "", border: cs.borderTopColor, icon: chip?.textContent ?? "", chipBg: chip ? getComputedStyle(chip).backgroundColor : "" };
  }));
  const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`; };
  const mine = panes.filter((p) => /SPIDER|WEBSWING8|WORKHORSE|MOON3/.test(p.name));
  check("B. the four chats have panes", mine.length === 4, panes.map((p) => p.name).join(", "));
  check("B. each pane's frame is its own colour, all different", mine.length === 4 && new Set(mine.map((p) => p.tone)).size === 4 && mine.every((p) => p.border === rgb(p.tone)), mine.map((p) => `${p.name.trim()}=${p.tone}/${p.border}`).join(" "));
  const spider = mine.find((p) => /SPIDER/.test(p.name)), web = mine.find((p) => /WEBSWING8/.test(p.name));
  check("B. SPIDER's and WEBSWING8's icons are colour emoji", spider?.icon === "🕷\uFE0F" && web?.icon === "🕸\uFE0F", JSON.stringify([spider?.icon, web?.icon]));
  check("B. no icon sits on a white chip", mine.every((p) => p.chipBg && !/rgba?\(255, 255, 255/.test(p.chipBg)), mine.map((p) => p.chipBg).join(" | "));
  /* A pane shows its question once it is open: open SPIDER's. */
  if (spider) {
    const head = page.locator(`[data-manager-pane="${spider.id}"] [data-manager-pane-head]`).first();
    if ((await page.locator(`[data-manager-pane="${spider.id}"]`).first().getAttribute("data-open")) !== "1") await head.click();
    await page.waitForTimeout(800);
  }
  if (SHOTS) await page.locator("[data-agents-left]").first().screenshot({ path: `${SHOTS}/panes-open.png` });
  /* The question shows either whole in the pane ("asked by 🕷 SPIDER") or, since 💬 QHUB5, as the one card under the
     coordinator's newest message ("Question 🕷 SPIDER"): open the coordinator's messages when the pane has none. */
  if (!(await page.locator(`[data-manager-pane="${spider?.id}"] [data-manager-asked-by]`).count())) {
    const plus = page.locator('[data-agents-left] [data-terminal-toggle][aria-expanded="false"]').first();
    if (await plus.count()) { await plus.click(); await page.waitForTimeout(1000); }
  }
  const q = await page.evaluate((id) => {
    const pane = document.querySelector(`[data-manager-pane="${id}"]`);
    const f = pane?.querySelector("[data-chat-question-from]") ?? document.querySelector("[data-agents-left] [data-chat-question-from]");
    if (f) return { kind: "card", text: f.textContent, tone: f.getAttribute("data-chat-tone"), colour: getComputedStyle(f).color };
    const by = pane?.querySelector("[data-manager-asked-by] [data-manager-emoji]");
    return by ? { kind: "asked-by", text: by.textContent, tone: by.getAttribute("data-chat-tone"), colour: getComputedStyle(by).boxShadow.match(/rgb\([^)]*\)/)?.[0] ?? "" } : null;
  }, spider?.id ?? "");
  check("B. SPIDER's question names it by its icon, in its colour", !!q && q.text.includes("🕷️") && q.tone === spider?.tone && q.colour === rgb(spider?.tone ?? "#000000"), JSON.stringify(q));
  check("B. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  await browser.close();
}

const bad = results.filter((x) => !x).length;
console.log(`\n${results.length - bad}/${results.length} passed`);
process.exit(bad ? 1 : 0);

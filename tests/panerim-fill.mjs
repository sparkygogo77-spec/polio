#!/usr/bin/env node
/**
 * 🎨 PANERIM (J's Mark up, 4 Dec 2026 20:29): one kit icon per chat pane; the pane's body is the kit's colour, deep
 * enough that the icon reads on it; only the rim says the state (red needs you, blue working; idle violet. A done chat has no pane at all.)
 *
 *   npx next dev --webpack -p 3435
 *   node --import file:///<shared>/pw-args.mjs tests/panerim-fill.mjs http://localhost:3435 [shots-dir]
 *
 * Covers: src/features/agents/panel/paneFill.ts, panel/Themed.tsx, AgentsManager.tsx (the card)
 */
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const finish = () => { const bad = results.filter((r) => !r).length; console.log(`\n${results.length - bad}/${results.length} passed`); process.exit(bad ? 1 : 0); };

/* part 1: no browser. Every kit's icon reads on its own ground, and so do white words. */
let F = null;
try { F = await import("../src/features/agents/panel/paneFill.ts"); } catch { /* not on base */ }
const KIT = ["#f6f1ff", "#ffd34d", "#ff9a3c", "#35c8ff", "#3dffae", "#b78cff", "#5f9bff", "#ff5fb8", "#c6ff4d", "hsl(250 95% 64%)"];
const worst = F ? KIT.map((k) => { const f = F.paneFill(k).match(/\d+/g).map(Number); return { k, icon: F.contrast(F.rgbOf(k), f), words: F.contrast([255, 255, 255], f) }; }) : [];
check("2. icon at least 3:1 and white words at least 4.5:1 on every kit's ground", !!worst.length && worst.every((w) => w.icon >= 3 && w.words >= 4.5), worst.map((w) => `${w.k} ${w.icon.toFixed(1)}/${w.words.toFixed(1)}`).join(", "));

const BASE = (process.argv[2] ?? "").replace(/\/$/, "");
if (!BASE) finish();
const SHOTS = process.argv[3] ?? null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const HELPER = "http://127.0.0.1:47821";
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const log = (m, text, kind) => ({ at: ago(m), text, kind });
const C = { id: uid(26), name: "Coordinator 26", code: "C26", emoji: "🧭", lane: "coordinator", kind: "coordinator", state: "work", lastSeen: ago(1), history: [], messages: [] };
const chat = (k, code, emoji, state, kit) => ({ id: uid(k), name: code, code, emoji, lane: code.toLowerCase(), kind: "lane", runBy: C.id, state, kit, lastSeen: ago(0.5), history: [], messages: [],
  log: [log(4, "Read the pane code", "run"), log(2, "Edited paneFill.ts", "edit"), log(1, "Run the type check", "run")] });
const CHATS = [chat(81, "NEEDY", "🦀", "need", "harness-lane"), chat(82, "BUSY", "🌡️", "work", "builder-lane + drawing-loop"), { ...chat(83, "IDLE", "🐊", "work", "modelling-lane"), lastSeen: ago(1260), log: [log(1260, "Read the brief", "run")] }];
const WANT = { NEEDY: { rim: "rgb(255, 77, 77)", kit: "#3dffae" }, BUSY: { rim: "rgb(53, 200, 255)", kit: "#ff9a3c" }, IDLE: { rim: "rgb(169, 139, 255)", kit: "#b78cff" } };
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C, ...CHATS] }] };

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1500, height: 950 } });
const cors = { "access-control-allow-origin": new URL(BASE).origin };
const body = () => JSON.stringify({ feed: FEED, beats: [{ session: "x", name: "busy", host: CHATS[1].id, at: Date.now() - 5_000 }], now: Date.now() });
await ctx.route(`${HELPER}/**`, (r) => {
  const u = new URL(r.request().url());
  if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (u.pathname === "/health") return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: '{"helper":true,"paired":true}' });
  if (u.pathname === "/lanes") return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: body() });
  return r.fulfill({ status: 404, headers: cors, body: "no" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: body() }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); } catch {} });
const page = await ctx.newPage();
await openBoard(page, BASE, "solface");
await page.locator("[data-agents-key]").first().click();
const P = (c) => `[data-agents-left] [data-manager-pane="${c.id}"]`;
await page.locator(P(CHATS[0])).waitFor({ timeout: 90000 });
await page.waitForTimeout(2500);

const STATUS = ["rgb(255, 77, 77)", "rgb(53, 200, 255)", "rgb(61, 255, 174)"];
for (const c of CHATS) {
  const want = WANT[c.code];
  const seen = await page.evaluate(({ p, status }) => {
    const el = document.querySelector(p), fill = el.querySelector("[data-pane-fill]");
    const names = ["color", "backgroundColor", "borderLeftColor", "borderTopColor"];
    const stray = [...el.querySelectorAll("*")].filter((n) => !n.closest("[data-kit-badge]") && n.getBoundingClientRect().width > 0).flatMap((n) => {
      const s = getComputedStyle(n);
      return names.filter((k) => status.includes(s[k]) && (k !== "borderLeftColor" || parseFloat(s.borderLeftWidth) > 0) && (k !== "borderTopColor" || parseFloat(s.borderTopWidth) > 0))
        .map((k) => `${n.tagName} ${[...n.attributes].map((a) => a.name).filter((a) => a.startsWith("data-")).join(" ")} ${k} ${s[k]}`);
    });
    return { badges: el.querySelectorAll("[data-kit-badge]").length, second: el.querySelectorAll("[data-skill-icons]").length, molten: el.querySelectorAll("[data-molten]").length,
      fill: fill ? getComputedStyle(fill).backgroundColor : "", fillsPane: !!fill && Math.abs(fill.getBoundingClientRect().height - el.clientHeight) <= 2,
      rim: getComputedStyle(el).borderTopColor, stray: [...new Set(stray)].slice(0, 8) };
  }, { p: P(c), status: STATUS });
  check(`1. ${c.code}: one kit icon row, at the top`, seen.badges === 1 && seen.second === 0, JSON.stringify({ badges: seen.badges, second: seen.second }));
  check(`3. ${c.code}: the whole pane is its kit's colour`, !!F && seen.fill === F.paneFill(want.kit) && seen.fillsPane && seen.molten === 0, JSON.stringify({ fill: seen.fill, fillsPane: seen.fillsPane, molten: seen.molten }));
  check(`4a. ${c.code}: the rim says its state`, seen.rim === want.rim, seen.rim);
  check(`4b. ${c.code}: nothing inside wears a status colour`, seen.stray.length === 0, seen.stray.join(" | "));
  if (SHOTS) await page.locator(P(c)).screenshot({ path: `${SHOTS}/${c.code.toLowerCase()}.png` });
}
/* Opened, the pane still keeps status colours to its rim. */
await page.locator(`${P(CHATS[0])} [data-manager-pane-head]`).click();
await page.waitForTimeout(800);
const openStray = await page.evaluate(({ p, status }) => [...document.querySelectorAll(`${p} *`)].filter((n) => !n.closest("[data-kit-badge]") && n.getBoundingClientRect().width > 0)
  .flatMap((n) => { const s = getComputedStyle(n); return ["color", "backgroundColor"].filter((k) => status.includes(s[k])).map((k) => `${n.tagName} ${[...n.attributes].map((a) => a.name).join(" ")} ${k} ${s[k]}`); }).slice(0, 8), { p: P(CHATS[0]), status: STATUS });
check("4c. opened, nothing inside wears a status colour", openStray.length === 0, openStray.join(" | "));
if (SHOTS) await page.locator(P(CHATS[0])).screenshot({ path: `${SHOTS}/needy-open.png` });
if (SHOTS) await page.locator("[data-agents-left]").screenshot({ path: `${SHOTS}/column.png` });
await b.close();
finish();

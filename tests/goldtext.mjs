#!/usr/bin/env node
/**
 * 🟡 GOLDTEXT (J, 8 Dec 21:00, 21:09, 21:18), in a real Builder:
 *   A. a chat pane's Added lines: no header row, gold, no box on hover, no outline on the workspace
 *   B. a press clears a line and every one above it; cleared lines stay cleared after a reload
 *   C. a chat's name is in its own colour and thicker; no colour chip behind its icon
 *   D. a coordinator answer written one line per point reads as lines in each chat's colour, each opening that chat's pane
 *
 *   npx next dev --webpack -p 3682
 *   node --import file:///C:/Users/Josh/Downloads/New%20folder/shared/pw-args.mjs tests/goldtext.mjs http://localhost:3682 [shots-dir]
 *
 * Covers: src/features/whatsnew/PaneAdds.tsx, src/features/agents/AgentsManager.tsx (Pane, NameLabel, Emoji),
 * src/features/agents/panel/PointAnswer.tsx, pointLines.ts, ChatText.tsx
 */
import { mkdirSync } from "node:fs";

const BASE = (process.argv[2] ?? "http://localhost:3682").replace(/\/$/, "");
const SHOTS = process.argv[3] ?? null;
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const { chromium } = await import("playwright-core");
const { openBoard } = await import("./lib/board.mjs");
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const HELPER = "http://127.0.0.1:47821";
const ago = (mm) => new Date(Date.now() - mm * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(1), sentAt: ago(60 - k), turns: 1, ...extra });
const REPLY = "Each thing you said:\n1. [PANEQ] questions sit in each pane\n2. [KRAKEN] the kraken swims\n3. [NOPE] nobody does this one";
const C = row(73, "Coordinator 73", "work", { kind: "coordinator", lane: "coordinator-73", code: "C73", emoji: "🧭", messages: [{ at: ago(2), text: REPLY }] });
const steps = ["Read the brief", "Built the pane questions"].map((t, i) => ({ at: ago(20 - i * 5), text: t }));
const paneq = row(74, "PANEQ", "work", { code: "PANEQ", colour: "#3dd6ff", emoji: "💬", runBy: C.id, area: "Builder", note: "Questions in panes.", history: steps });
const kraken = row(75, "KRAKEN", "work", { code: "KRAKEN", colour: "#ff7ad9", emoji: "🐙", runBy: C.id, area: "Builder", note: "Working on the kraken.", history: steps });
const FEED = { decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C, paneq, kraken] }] };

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
await page.locator("[data-agents-key]").first().waitFor({ timeout: 90_000 });
await page.locator("[data-agents-key]").first().click();
const pane = page.locator(`[data-agents-left] [data-manager-pane="${paneq.id}"]`).first();
await pane.waitFor({ timeout: 60_000 });
await page.waitForTimeout(1200);

const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; };
const GOLD = rgb("#ffd666");

/* ---- A ---- */
const adds = pane.locator("[data-pane-add]");
const n0 = await adds.count();
const a = await pane.evaluate((el) => {
  const box = el.querySelector("[data-pane-adds]");
  const lines = [...el.querySelectorAll("[data-pane-add]")].map((l) => getComputedStyle(l).color);
  return { header: box ? /Added|hover to see/i.test([...box.childNodes].filter((c) => !c.matches?.("[data-pane-add]")).map((c) => c.textContent).join(" ")) : null, lines };
});
check("A: lines listed, no header row", n0 >= 2 && a.header === false, JSON.stringify({ n0, header: a.header }));
check("A: every line is gold", a.lines.length > 0 && a.lines.every((c) => c === GOLD), JSON.stringify(a.lines));
await adds.first().hover();
await page.waitForTimeout(1200);
const hov = await adds.first().evaluate((l) => ({ bg: getComputedStyle(l).backgroundColor, outline: getComputedStyle(l).outlineStyle }));
const spots = await page.locator("[data-pane-adds-spot], [data-pane-adds-tip]").count();
check("A: no box on hover and no outline on the workspace", (hov.bg === "rgba(0, 0, 0, 0)" || hov.bg === "transparent") && spots === 0, JSON.stringify({ ...hov, spots }));
if (SHOTS) await pane.screenshot({ path: `${SHOTS}/a-gold-lines.png` });

/* ---- B ---- */
await adds.first().click();
await page.waitForTimeout(300);
const n1 = await adds.count();
check("B: a press on the top line clears it alone", n1 === n0 - 1, `${n0} → ${n1}`);
if (n1 > 0) { await adds.nth(n1 - 1).click(); await page.waitForTimeout(300); }
const n2 = await adds.count();
check("B: a press on the bottom line clears it and every line above", n2 === 0, `${n1} → ${n2}`);
await page.reload();
await page.locator("[data-agents-key]").first().waitFor({ timeout: 90_000 });
if (!(await pane.count())) await page.locator("[data-agents-key]").first().click();
await pane.waitFor({ timeout: 60_000 });
await page.waitForTimeout(1500);
check("B: cleared lines stay cleared after a reload", (await adds.count()) === 0, `${await adds.count()}`);

/* ---- C ---- */
const nm = await page.evaluate(({ p, k }) => [p, k].map((id) => {
  const el = document.querySelector(`[data-agents-left] [data-manager-pane="${id}"]`);
  const w = el?.querySelector("[data-manager-name-words]"), e = el?.querySelector("[data-manager-emoji]");
  if (!w) return null;
  const s = getComputedStyle(w), es = e ? getComputedStyle(e) : null;
  return { color: s.color, weight: Number(s.fontWeight), chip: es ? es.backgroundColor : "", ring: es ? es.boxShadow : "", fill: getComputedStyle(el).backgroundColor };
}), { p: paneq.id, k: kraken.id });
check("C: each name wears its chat's colour", nm[0]?.color === rgb("#3dd6ff") && nm[1]?.color === rgb("#ff7ad9"), JSON.stringify(nm));
check("C: names are thicker (800)", nm.every((x) => x && x.weight >= 800), JSON.stringify(nm.map((x) => x?.weight)));
check("C: no colour chip behind the icon", nm.every((x) => x && (x.chip === "rgba(0, 0, 0, 0)" || x.chip === "") && (x.ring === "none" || x.ring === "")), JSON.stringify(nm.map((x) => [x?.chip, x?.ring])));

/* ---- D ---- */
const pts = page.locator("[data-point-line]");
await pts.first().waitFor({ timeout: 15_000 }).catch(() => {});
const d = await page.evaluate(() => [...document.querySelectorAll("[data-point-line]")].map((l) => ({ code: l.getAttribute("data-point-line"), chat: l.getAttribute("data-point-chat"), link: l.tagName === "A", color: getComputedStyle(l).color, text: l.textContent })));
check("D: one line per point", d.length === 3 && d.map((x) => x.code).join() === "PANEQ,KRAKEN,NOPE", JSON.stringify(d.map((x) => x.code)));
const dp = d.find((x) => x.code === "PANEQ"), dk = d.find((x) => x.code === "KRAKEN"), dn = d.find((x) => x.code === "NOPE");
check("D: each line in its chat's colour, as a link", dp?.link && dk?.link && dp.color === rgb("#3dd6ff") && dk.color === rgb("#ff7ad9"), JSON.stringify([dp, dk]));
check("D: a code no chat has stays plain words", dn && !dn.link, JSON.stringify(dn));
if (SHOTS) await page.locator("[data-point-lines]").first().screenshot({ path: `${SHOTS}/d-answer-lines.png` }).catch(() => {});
await page.locator('[data-point-line="KRAKEN"]').first().evaluate((a) => a.click());
await page.waitForTimeout(1500);
const kp = await page.evaluate((id) => { const el = document.querySelector(`[data-manager-pane="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { jumped: !!el.getAttribute("data-jumped"), open: el.getAttribute("data-open"), inView: r.bottom > 0 && r.top < innerHeight }; }, kraken.id);
check("D: pressing a line opens that chat's pane, in view", kp?.jumped && kp.open === "1" && kp.inView, JSON.stringify(kp));
if (SHOTS) await page.screenshot({ path: `${SHOTS}/d-jumped.png` });

check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(failed ? `\n${failed} FAILED` : "\nall ok");
process.exit(failed ? 1 : 0);

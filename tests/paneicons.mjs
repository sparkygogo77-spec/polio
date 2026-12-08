#!/usr/bin/env node
/**
 * 🧿 PANEICONS (J, 7 Dec 2026; brief handovers/open/paneicons-brief.md):
 *   1. every chat's status line carries an icon per kit, right after the folder; hover shows the kit's sentence in a
 *      dark card (not a white box);
 *   2. a press on a kit icon opens the kit map INSIDE that chat's pane, right under its status line; Esc shuts it;
 *   3. the orbit counts only the chats its rings draw (working or waiting on J), never every chat; with none the
 *      orbit folds itself away, and comes back once a chat works.
 * Red on base: no kit icons, no map, the count is every unarchived chat and an empty orbit stays open.
 *
 *   npx next dev --webpack -p 3654
 *   node --import "file:///C:/Users/Josh/Downloads/New folder/shared/pw-args.mjs" tests/paneicons.mjs http://localhost:3654
 *
 * Covers: src/features/agents/skilltree/KitIcons.tsx, panel/StatusBits.tsx, coordpanel/orbit.ts, ringtidy.ts, AgentsManager.tsx (the count)
 */
import { chromium } from "playwright-core";
import { existsSync } from "node:fs";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3654").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const finish = () => { const f = results.filter((r) => !r).length; console.log(`\n${results.length - f}/${results.length} passed`); process.exit(f ? 1 : 0); };
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state, kind: "lane", lastSeen: ago(k), turns: 1, runBy: uid(25), kit: "builder-lane", ...extra });
const C25 = row(25, "Coordinator 25", "park", { kind: "coordinator", lane: "coordinator-25", code: "C25", emoji: "🧭", colour: "green", kit: undefined });

/* ------------------------------------------------------------------ no browser */
try {
  const R = await import("../src/features/agents/ringtidy.ts");
  const coords = [
    { id: "a", chats: [{ state: "work" }, { state: "need" }, { state: "done" }, { state: "park" }, { state: "work", archived: true }] },
    { id: "b", chats: [{ state: "work" }, { state: "rest" }] },
    { id: "old", retired: true, chats: [{ state: "work" }] },
  ];
  check("3. pure: the count is the chats on the open coordinator's ring (work or need), not every chat", R.ringCount(coords, "a") === 2, String(R.ringCount(coords, "a")));
  check("3. pure: one live coordinator: its ring's chats; retired ones never count", R.ringCount([coords[1], coords[2]], "x") === 1);
  check("3. pure: nothing working: zero", R.ringCount([{ id: "a", chats: [{ state: "done" }, { state: "park" }] }]) === 0);
} catch (e) { check("3. ringtidy.ts has ringCount", false, String(e?.message ?? e).split("\n")[0]); }

/* ------------------------------------------------------------------ browser */
const WORK = [row(31, "Alpha", "work", { kit: "builder-lane + drawing-loop" }), row(32, "Beta", "need")];
const DONE = [row(33, "Gamma", "done"), row(34, "Delta", "park"), row(35, "Eps", "rest")];
let chats = [C25, ...WORK, ...DONE];
const feedNow = () => ({ decisions: [], merges: [], checks: [], iterations: [], coordinators: [{ id: C25.id, name: "Coordinator 25", chats }] });
const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 } });
const origin = new URL(BASE).origin;
const lanes = () => ({ feed: feedNow(), beats: chats.filter((x) => x.state === "work").map((x) => ({ session: x.id, name: x.lane, at: Date.now() })), now: Date.now() });
await ctx.route(`${HELPER}/**`, (r) => {
  const u = new URL(r.request().url()), method = r.request().method();
  const cors = { "access-control-allow-origin": origin, vary: "Origin" };
  const json = (b) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(b) });
  if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
  if (u.pathname === "/health") return json({ helper: true, paired: true });
  if (u.pathname === "/lanes/pc") return r.fulfill({ status: 404, headers: cors, body: "no" });
  if (method === "POST") return json({ ok: true, at: new Date().toISOString() });
  if (u.pathname === "/lanes") return json(lanes());
  return r.fulfill({ status: 200, contentType: "text/html", headers: cors, body: "<!doctype html><body>helper" });
});
await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(lanes()) }));
await ctx.route(/https:\/\/api\.(github|vercel)\.com\/.*/, (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); localStorage.setItem("polio.agents.orbit", "open"); const f = JSON.parse(localStorage.getItem("polio.feeds") || "null"); if (!f) localStorage.setItem("polio.feeds", JSON.stringify({ line: true, steps: true, questions: true, model: true, area: true, folder: true })); } catch {} });
const page = await ctx.newPage();
page.setDefaultTimeout(60_000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const L = "[data-agents-left] ";
const pane = (id) => `${L}[data-manager-pane="${id}"]`;
try {
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").first().click({ timeout: 150_000 });
  await page.locator(pane(WORK[0].id)).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1200);

  /* 1. icons beside the folder */
  const A = pane(WORK[0].id);
  const order = await page.evaluate((sel) => {
    const f = document.querySelector(`${sel} [data-folder-key]`), k = document.querySelector(`${sel} [data-kit-icons]`);
    return { folder: !!f, kits: k?.getAttribute("data-kit-icons") ?? null, next: f?.nextElementSibling === k, sameLine: !!f && !!k && f.closest("[data-info-line]") === k.closest("[data-info-line]") };
  }, A);
  check("1. the chat's status line has its kit icons", order.kits === "builder-lane drawing-loop", JSON.stringify(order));
  check("1. right after the folder, on the same line", order.next && order.sameLine, JSON.stringify(order));
  const key = page.locator(`${A} [data-kit-icon-key="builder-lane"]`);
  await key.hover();
  const tip = page.locator('[data-kit-icons-hover="builder-lane"]');
  await tip.waitFor({ timeout: 5000 }).catch(() => {});
  const look = await tip.evaluate((el) => ({ text: el.textContent, bg: getComputedStyle(el).backgroundColor })).catch(() => null);
  check("1. hover shows the kit and its sentence", !!look && look.text.length > 20 && /builder/i.test(look.text), JSON.stringify(look));
  check("1. in a dark card, not a white box", !!look && /rgba\(8, 10, 18/.test(look.bg), look?.bg);

  /* 2. the map in the pane */
  await key.click();
  await page.waitForTimeout(300);
  const map = await page.evaluate((sel) => {
    const m = document.querySelector("[data-pane-kits]");
    const line = document.querySelector(`${sel} [data-info-line]`);
    return { there: !!m, inPane: !!m?.closest(sel), afterLine: !!line && line.nextElementSibling === m?.parentElement, nodes: [...(m?.querySelectorAll("[data-pane-kit]") ?? [])].map((n) => n.getAttribute("data-pane-kit") + (n.getAttribute("data-lit") === "1" ? "*" : "")), h: m?.getBoundingClientRect().height ?? 0 };
  }, A);
  check("2. a press opens the kit map inside that chat's pane", map.there && map.inPane, JSON.stringify(map));
  check("2. right under its status line", map.afterLine, JSON.stringify(map));
  check("2. every chat's rules, its kit (lit), then its add-on", map.nodes.join() === "core,builder-lane*,drawing-loop" && map.h > 40, map.nodes.join());
  const other = await page.locator(`${pane(WORK[1].id)} [data-pane-kits]`).count();
  check("2. only that pane", other === 0);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  check("2. Esc shuts it", (await page.locator("[data-pane-kits]").count()) === 0 && (await page.locator("[data-pane-kits-host]").count()) === 0);

  /* 3. the orbit's count and its rings */
  const orbit = async () => page.evaluate(() => ({
    count: Number(document.querySelector("[data-agents-orbit-count]")?.getAttribute("data-agents-orbit-count") ?? -1),
    state: document.querySelector("[data-agents-left]")?.getAttribute("data-agents-orbit"),
    rings: document.querySelectorAll("[data-manager-orbs] [data-orrery-ring]").length,
    shown: [...document.querySelectorAll("[data-manager-orbs]")].some((e) => e.getBoundingClientRect().height > 40 && getComputedStyle(e).display !== "none"),
  }));
  let o = await orbit();
  check("3. the count is the two chats on the ring, not all six", o.count === 2, JSON.stringify(o));
  check("3. their rings are drawn and in view", o.rings === 2 && o.shown && o.state === "open", JSON.stringify(o));

  chats = [C25, ...WORK.map((x) => ({ ...x, state: "done" })), ...DONE];
  await page.waitForFunction(() => document.querySelector("[data-agents-orbit-count]")?.getAttribute("data-agents-orbit-count") === "0", null, { timeout: 30_000 }).catch(() => {});
  o = await orbit();
  check("3. none working: the count is 0 and the empty orbit folds away", o.count === 0 && o.state === "shut" && !o.shown, JSON.stringify(o));
  await page.locator("[data-agents-orbit-press]").click();
  await page.waitForTimeout(300);
  check("3. its button still shows the empty one on a press", (await orbit()).state === "open");
  await page.locator("[data-agents-orbit-press]").click();
  chats = [C25, ...WORK, ...DONE];
  await page.waitForFunction(() => document.querySelector("[data-agents-orbit-count]")?.getAttribute("data-agents-orbit-count") === "2", null, { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(500);
  o = await orbit();
  check("3. a chat working again: the orbit comes back by itself", o.count === 2 && o.state === "open" && o.shown, JSON.stringify(o));
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} catch (e) {
  check("the run finished", false, String(e?.message ?? e).split("\n")[0]);
} finally {
  await browser.close();
}
finish();

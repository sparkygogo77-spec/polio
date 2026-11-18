#!/usr/bin/env node
/**
 * 🎞️ STRIP (J, 18 Nov 2026; Pleo/handovers/open/strip-brief.md): the strip of boxes above the coordinator's message
 * box is the one place picture rounds show.
 *
 *   1. the open rounds sit side by side in the strip, and no chat pane shows a round's pictures (not on hover either);
 *   2. newest round first, left to right; more than fit scroll sideways;
 *   3. each thumbnail wears the border of the chat that made it (its pane's state colour), and nothing else;
 *   4. the chat's icon sits in the thumbnail's top-left corner;
 *   5. the label is the round's title (cut short), whole on hover; a press opens the round;
 *   6. a round whose `chosen` is set never shows.
 *
 * A stand-in feed: 4 open rounds (and 1 chosen) from 3 chats in 3 states.
 *
 *   node tests/round-strip.mjs http://localhost:3261     (a build of this branch, or the live Builder)
 *
 * Covers: src/features/agents/panel/Boxes.tsx, src/features/agents/AgentsManager.tsx, src/features/agents/lanes.ts
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3261").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C15 = row(15, "Coordinator 15", "work", { kind: "coordinator", lane: "coordinator-15", code: "C15", note: "Steering.", messages: [{ at: ago(3), text: "Rounds are up." }] });
/* Three chats, three states: the pane colours are need #ff4d4d, work #35c8ff, done #3dffae. */
const RED = row(41, "Redlane", "need", { code: "REDL", emoji: "🍎", runBy: C15.id, area: "Builder" });
const BLUE = row(42, "Bluelane", "work", { code: "BLUL", emoji: "🐳", runBy: C15.id, area: "Builder" });
const GREEN = row(43, "Greenlane", "done", { code: "GRNL", emoji: "🌿", runBy: C15.id, area: "Builder" });
const STATE = { need: "rgb(255, 77, 77)", work: "rgb(53, 200, 255)", done: "rgb(61, 255, 174)" };
const opts = (tag) => ["a", "b"].map((k) => ({ key: k, label: `${tag} ${k}`, picture: `pics/${tag}-${k}.svg` }));
/* Feed order is not age order: the strip must sort by `at`, newest first. */
const ROUNDS = [
  { id: "r-old", lane: "redlane", at: ago(300), title: "The oldest round, with a long title that is cut short in its box", options: opts("old") },
  { id: "r-new", lane: "bluelane", at: ago(5), title: "The newest round", options: opts("new") },
  { id: "r-mid", lane: "greenlane", at: ago(60), title: "A middle round", options: opts("mid") },
  { id: "r-two", lane: "redlane", at: ago(20), title: "Second newest", options: opts("two") },
  { id: "r-gone", lane: "bluelane", at: ago(1), title: "Answered already", chosen: "a", options: opts("gone") },
];
const ORDER = ["r-new", "r-two", "r-mid", "r-old"];
const WHO = { "r-new": BLUE, "r-two": RED, "r-mid": GREEN, "r-old": RED };
const FEED = { decisions: [], iterations: ROUNDS, merges: [], checks: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C15, RED, BLUE, GREEN] }] };
const svg = (tag) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="#345"/><text x="100" y="400" font-size="120" fill="#fff">${tag}</text></svg>`;

const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
try {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const file = (r) => { const m = new URL(r.request().url()).pathname.match(/\/([\w-]+)\.svg$/) ?? []; return r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg(m[1] ?? "x") }); };
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/lanes/file/")) return file(r);
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") return json({ ok: true, at: Date.now() });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.removeItem("polio.manager.swapFirst"); } catch {} });
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector("[data-agents-left] [data-manager-rounds]", { timeout: 20_000 }).catch(() => {});
  await page.locator("[data-agents-left] [data-terminal-line]").click().catch(() => {});
  await page.waitForSelector('[data-agents-left] [data-void-box-kind="round"]', { timeout: 15_000 }).catch(() => {});
  await page.waitForTimeout(500);

  const strip = await page.evaluate(() => {
    const host = document.querySelector("[data-agents-left] [data-void-boxes]");
    const boxes = [...document.querySelectorAll('[data-agents-left] [data-void-box-kind="round"]')];
    return {
      scroll: host ? { sw: host.scrollWidth, cw: host.clientWidth, ox: getComputedStyle(host).overflowX } : null,
      boxes: boxes.map((b) => {
        const r = b.getBoundingClientRect(), cs = getComputedStyle(b), icon = b.querySelector("[data-void-box-icon]"), ir = icon?.getBoundingClientRect();
        const label = b.querySelector("[data-void-box-label]");
        return { id: b.getAttribute("data-void-box-id"), x: r.x, y: r.y, w: r.width, title: b.getAttribute("title") ?? "", border: `${cs.borderTopWidth} ${cs.borderTopStyle} ${cs.borderTopColor}`, same: ["Top", "Right", "Bottom", "Left"].every((s) => cs[`border${s}Color`] === cs.borderTopColor && cs[`border${s}Width`] === cs.borderTopWidth), shadow: cs.boxShadow, outline: cs.outlineStyle,
          icon: icon?.textContent ?? "", iconAt: ir ? { dx: ir.x - r.x, dy: ir.y - r.y } : null, label: label?.textContent ?? "", cut: label ? label.scrollWidth > label.clientWidth && getComputedStyle(label).textOverflow === "ellipsis" : false };
      }),
    };
  });
  const ids = strip.boxes.map((b) => b.id);
  check("6: the four open rounds show, the chosen one does not", ids.length === 4 && !ids.includes("r-gone"), ids.join(","));
  check("2: newest round first, left to right", JSON.stringify(ids) === JSON.stringify(ORDER) && strip.boxes.every((b, i, a) => i === 0 || b.x > a[i - 1].x), ids.join(","));
  check("1: side by side in one row", strip.boxes.length > 1 && strip.boxes.every((b) => Math.abs(b.y - strip.boxes[0].y) < 1));
  check("2: more than fit scroll sideways (no +n)", !!strip.scroll && strip.scroll.sw > strip.scroll.cw + 10 && /auto|scroll/.test(strip.scroll.ox) && (await page.locator("[data-void-box-more]").count()) === 0, JSON.stringify(strip.scroll));
  for (const b of strip.boxes) {
    const chat = WHO[b.id];
    check(`3: ${b.id} wears ${chat.name}'s pane border (${chat.state}) and nothing else`, !!chat && b.same && b.border === `2px solid ${STATE[chat.state]}` && b.shadow === "none" && b.outline === "none", `${b.border} · ${b.shadow}`);
    check(`4: ${b.id} has ${chat.name}'s icon in its top-left corner`, b.icon === chat.emoji && !!b.iconAt && b.iconAt.dx >= 0 && b.iconAt.dx < 12 && b.iconAt.dy >= 0 && b.iconAt.dy < 12, `${b.icon} ${JSON.stringify(b.iconAt)}`);
    const round = ROUNDS.find((r) => r.id === b.id);
    check(`5: ${b.id}'s label is its title, whole on hover`, b.label === round.title && b.title.startsWith(round.title), `${b.label} | ${b.title}`);
  }
  check("5: a long title is cut short in its box", strip.boxes.find((b) => b.id === "r-old")?.cut === true);

  /* 1: no round picture by any chat: hovering each chat pane's head shows no round's pictures. */
  let peeks = 0, panes = 0;
  for (const c of [RED, BLUE, GREEN]) {
    const head = page.locator(`[data-agents-left] [data-manager-pane="${c.id}"] [data-manager-pane-head]`).first();
    if (!(await head.count())) continue;
    panes += 1;
    await head.hover().catch(() => {});
    await page.waitForTimeout(250);
    peeks += await page.locator("[data-manager-peek-pictures]").count();
  }
  const inPanes = await page.locator('[data-agents-left] [data-manager-pane] img[src*="pics/"]').count();
  check("1: no chat pane shows a round's pictures, on hover or in the pane", panes === 3 && peeks === 0 && inPanes === 0, `${panes} panes, ${peeks} peeks, ${inPanes} pictures`);

  /* 5: a press opens it as now */
  await page.mouse.move(5, 5);
  await page.locator('[data-agents-left] [data-void-box-id="r-new"]').click().catch(() => {});
  await page.waitForSelector('[data-manager-slide="r-new"]', { timeout: 10_000 }).catch(() => {});
  check("5: pressing the newest opens that round", (await page.locator('[data-manager-slide="r-new"]').count()) >= 1);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/strip.png` });
  check("no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} catch (e) {
  check("the run finished", false, String(e?.message ?? e).slice(0, 200));
} finally {
  await browser.close();
}
const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);

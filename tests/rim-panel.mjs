#!/usr/bin/env node
/**
 * 💠 RIM (J's Builder mark-up, 24 Nov 2026 about 11:27 am; Pleo/handovers/open/rim-brief.md). Real pointer and presses.
 *
 *  e1. the docked coordinator panel wears the motion boxes' own rim (the nine-cut rim sprite, as thick as theirs), in the
 *      coordinator's colour, and a light travels slowly round it; with reduced motion the light stands still;
 *  e2. a folded chat card is one line: its watch words sit on the name's line, nothing under it;
 *  e3. a chat card has no Archive key, folded or open; End is still there.
 *
 *   npx next dev --webpack -p 3166
 *   node tests/rim-panel.mjs http://localhost:3166
 *   SHOT=<folder> saves rim.png (the panel) and rim-corner.png.
 *
 * Covers: src/features/agents/AgentsManager.tsx, src/features/agents/manager.ts, src/features/agents/watch/WatchLine.tsx, src/core/ui/molten.css
 */
import { existsSync, mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3166").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const SHOT = process.env.SHOT || "";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const MB = 1048576;
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C15 = row(5, "Coordinator 15", "work", { kind: "coordinator", lane: "coordinator-15", code: "C15", emoji: "🧭", turns: 0, note: "Steering the panel polish.", messages: [{ at: ago(3), text: "POLISH2 is building." }] });
const ORBART = row(300, "Orbart", "work", { code: "ORBART", emoji: "🌌", runBy: C15.id, area: "Blender", model: "Opus 5.5", effort: "medium", note: "Blender frames: sun in purple nebula fog for the orb.", turns: 2, steps: 64, budget: 120, contextTokens: 212000, contextPct: 41, history: [{ at: ago(301), text: "Rendered take 3 of the sun." }] });
const TWIN = row(240, "Twin", "work", { code: "TWIN", emoji: "👯", runBy: C15.id, area: "Builder", model: "Fable 5.2 high", note: "Two boards side by side.", turns: 1, steps: 20, budget: 120, contextPct: 12, history: [{ at: ago(241), text: "Type check clean." }] });
const FIT = row(360, "Fit", "done", { code: "FIT", emoji: "📐", runBy: C15.id, area: "Blender", note: "Fit the model to its frame.", turns: 1, contextPct: 63 });
const K3D = row(2900, "K3d", "need", { code: "K3D", emoji: "🧊", runBy: C15.id, area: "Blender", note: "Which key shape?", turns: 1 });
const DOCK = row(3000, "Leftdock", "park", { code: "LEFTDOCK", emoji: "⚓", runBy: C15.id, area: "Builder", note: "Parked until the panel settles.", turns: 1 });
const VOID = row(3100, "Void", "done", { code: "VOID", emoji: "⬛", runBy: C15.id, area: "Builder", note: "The black void under the messages.", turns: 1 });
const CHATS = [ORBART, TWIN, FIT, K3D, DOCK, VOID];
const FEED = {
  decisions: [{ id: "q-k3d", order: 1, about: "k3d", question: "Which key shape for the 3D keys?", options: [{ key: "a", label: "Round", picture: "pics/shot-a.svg" }, { key: "b", label: "Square", picture: "pics/shot-b.svg" }, { key: "c", label: "Bevel", picture: "pics/shot-c.svg" }], answer: "", answeredAt: "", asked: ago(50) }],
  iterations: [{ id: "void-look", lane: "void", title: "The void: which fade?", options: ["a", "b"].map((k) => ({ key: k, label: `Fade ${k}`, picture: `pics/shot-${k}.svg` })) }],
  merges: [], checks: [],
  coordinators: [{ id: "c", name: "Coordinator", chats: [C15, ...CHATS] }],
};
let pcReads = 0;
const pcNow = () => {
  pcReads += 1;
  const wave = [0, 60, 20, 110, 80, 150, 120, 200, 170][pcReads % 9] * MB;
  return { ok: true, at: Date.now(), memTotal: 32 * 1024 * MB, owners: [
    { key: ORBART.id, title: "Orbart", memBytes: 700 * MB + wave, cpu: 5, startedAt: Date.now() - 40 * 60_000, kinds: [{ kind: "shell", count: 2, memBytes: 434 * MB, cpu: 4 }, { kind: "node", count: 1, memBytes: 266 * MB + wave, cpu: 1 }] },
    { key: TWIN.id, title: "Twin", memBytes: 310 * MB + wave / 2, cpu: 2, startedAt: Date.now() - 12 * 60_000, kinds: [{ kind: "node", count: 1, memBytes: 310 * MB + wave / 2, cpu: 2 }] },
    { key: VOID.id, title: "Void", memBytes: 90 * MB, cpu: 0, startedAt: Date.now() - 3 * 3600_000, kinds: [{ kind: "browser", count: 1, memBytes: 90 * MB, cpu: 0 }] },
  ] };
};
const svg = (k) => { const fill = { a: "#d33", b: "#3a3", c: "#33d" }[k] ?? "#888"; return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><rect width="1200" height="800" fill="${fill}"/><rect x="${100 + "abc".indexOf(k) * 300}" y="300" width="200" height="200" fill="#fff"/></svg>`; };

const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
const presses = [];
const pane = (x) => `[data-agents-left] [data-manager-pane="${x.id}"]`;
const HEAD = "[data-agents-left] [data-manager-head]";

async function open(look, motion = "no-preference") {
  const origin = new URL(BASE).origin;
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 }, reducedMotion: motion });
  const file = (r) => r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg((new URL(r.request().url()).pathname.match(/shot-(\w)\.svg$/) ?? [])[1]) });
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname.startsWith("/lanes/file/")) return file(r);
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json(pcNow());
    if (method === "POST") { try { presses.push({ path: u.pathname, ...JSON.parse(r.request().postData() || "{}") }); } catch {} return json({ ok: true, at: Date.now() }); }
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes/file/**", file);
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
  await ctx.addInitScript((l) => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); if (l) localStorage.setItem("polio.manager.pcbar", l); else localStorage.removeItem("polio.manager.pcbar"); } catch {} }, look);
  /* A dev server's own badge sits bottom left over everything; the live Builder has none. */
  await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = "nextjs-portal{display:none!important}"; document.head.append(st); }); });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${e.message} @ ${String(e.stack).split(/\n/).slice(1, 4).join(" ")}`));
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
  await page.locator("[data-agents-key]").click();
  await page.waitForSelector(pane(ORBART), { timeout: 20_000 });
  /* the PC's cost has been read at least once */
  await page.waitForSelector(`${pane(ORBART)} [data-manager-kind]`, { timeout: 15_000 }).catch(() => {});
  return { ctx, page };
}


const COL = "[data-agents-left] [data-manager-column]";
const rimNow = (page) => page.evaluate((sel) => {
  const col = document.querySelector(sel), rim = col?.querySelector(":scope > [data-coord-rim]");
  if (!col || !rim) return null;
  const cs = getComputedStyle(rim), after = getComputedStyle(rim, "::after"), c = col.getBoundingClientRect(), r = rim.getBoundingClientRect();
  return { src: cs.borderImageSource, w: cs.borderTopWidth, kind: rim.getAttribute("data-kind"), tint: cs.filter, anim: after.animationName, dur: after.animationDuration,
    angle: after.getPropertyValue("--coord-rim-a").trim(), light: after.backgroundImage.slice(0, 40), cover: [r.left - c.left, r.top - c.top, c.right - r.right, c.bottom - r.bottom].map(Math.round).join(), outer: col.getAttribute("data-outer") };
}, COL);

try {
  const { ctx, page } = await open("");
  await page.mouse.move(1200, 700);
  await page.waitForTimeout(500);

  /* e1: the rim */
  const a = await rimNow(page);
  check("e1: the docked panel wears the motion boxes' rim sprite, 9 px like theirs, over its whole edge", !!a && /construct\/rim-(green|blue|red)\.png/.test(a.src) && a.w === "9px" && a.cover === "0,0,0,0", JSON.stringify(a));
  check("e1: no plain single coloured line under it any more", (await page.evaluate((sel) => getComputedStyle(document.querySelector(sel)).borderTopWidth, COL)) === "0px");
  check("e1: a light travels round the rim, slowly (one lap in 30 s or more)", !!a && a.anim === "coord-rim-travel" && parseFloat(a.dur) >= 30 && /conic-gradient/.test(a.light), JSON.stringify(a));
  await page.waitForTimeout(1500);
  const b = await rimNow(page);
  check("e1: …and it does move", !!a && !!b && a.angle !== b.angle, `${a?.angle} → ${b?.angle}`);
  if (SHOT) {
    mkdirSync(SHOT, { recursive: true });
    const box = await page.locator(COL).boundingBox();
    await page.screenshot({ path: `${SHOT}/rim.png`, clip: box ?? undefined });
    if (box) await page.screenshot({ path: `${SHOT}/rim-corner.png`, clip: { x: box.x + box.width - 160, y: box.y, width: 160, height: 120 } });
  }

  /* e2: one line when folded (J folds them with the up-arrow chevron at the list's foot) */
  await page.locator("[data-agents-left] [data-manager-fold-toggle='fold']").click();
  await page.waitForSelector("[data-agents-left] [data-manager-fold-toggle='open']", { timeout: 5000 });
  await page.mouse.move(1200, 700);
  await page.waitForTimeout(300);
  if (SHOT) { const box = await page.locator(COL).boundingBox(); await page.screenshot({ path: `${SHOT}/folded.png`, clip: box ?? undefined }); }
  const folded = await page.evaluate(() => [...document.querySelectorAll("[data-agents-left] [data-manager-pane][data-open='0']")].map((p) => {
    const head = p.querySelector("[data-manager-pane-head]"), kids = [...p.children].filter((k) => getComputedStyle(k).display !== "none" && k.getBoundingClientRect().height > 0);
    return { id: p.getAttribute("data-manager-pane"), kids: kids.length, headH: Math.round(head.getBoundingClientRect().height), inline: !!head.querySelector("[data-watch-inline]"), below: !!p.querySelector(":scope > [data-watch]") };
  }));
  check("e2: a folded chat card is one line: the head alone, no line under it, no taller than one row", folded.length >= 3 && folded.every((f) => f.kids <= 2 && !f.below && f.headH <= 24), JSON.stringify(folded));
  check("e2: …its watch words moved up onto the name's line", folded.some((f) => f.inline), JSON.stringify(folded.map((f) => f.inline)));

  /* e3: no Archive key */
  check("e3: no Archive key on a folded chat card", (await page.locator("[data-agents-left] [data-manager-pane] [data-manager-archive]").count()) === 0);
  await page.locator(`${pane(ORBART)} [data-manager-pane-head]`).click();
  await page.waitForSelector(`${pane(ORBART)}[data-open="1"]`, { timeout: 5000 });
  const opened = await page.evaluate((sel) => { const p = document.querySelector(sel); return { archive: p.querySelectorAll("[data-manager-archive]").length, end: p.querySelectorAll("[data-manager-end]").length, watch: !!p.querySelector(":scope > [data-watch]") }; }, pane(ORBART));
  check("e3: an open chat card has no Archive key; End is still there", opened.archive === 0 && opened.end === 1, JSON.stringify(opened));
  check("e2: open, the card keeps its watch line under the name", opened.watch, JSON.stringify(opened));
  await ctx.close();

  /* e1 with reduced motion */
  const still = await open("", "reduce");
  await still.page.waitForTimeout(300);
  const s = await rimNow(still.page);
  check("e1: with reduced motion the rim is there and its light stands still", !!s && /rim-/.test(s.src) && s.anim === "none", JSON.stringify(s));
  await still.ctx.close();

  check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("ran to the end", false, String(e?.stack ?? e).slice(0, 1600));
} finally {
  await browser.close();
}
const failed = results.filter((x) => !x).length;
console.log(`
${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);

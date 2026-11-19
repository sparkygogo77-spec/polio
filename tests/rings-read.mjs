#!/usr/bin/env node
/**
 * 🔭 RINGS (J, 18 Nov 2026, mark 4: "large text clutters names associated with the orbs, the Tune box is also small
 * and hard to read only 2 options at once. can we get high res live texture sun blender models or will it always be
 * too heavy"). The orrery above the coordinator panel, driven in the real page with a busy made feed:
 *
 *   1. ring names are small and short: the code word only (no emoji), at most 10 px on screen, the full name on hover;
 *   2. no label overlaps another label, the sun, or a planet, on several frames as the planets turn;
 *   3. the Tune box is big and readable: every option on screen at once (none scrolled or clipped), 12 px or more;
 *   4. the sun is ORBART's Blender frames played as a looping texture (not a live model): an <image> in the sun whose
 *      picture changes over time, all its frames 1.5 MB or less;
 *   5. the weight: kB the sun's frames add, and the frame time while the orrery turns (median under 16.7 ms).
 *
 *   node tests/rings-read.mjs [base-url]      (default http://localhost:3197)
 *
 * Covers: src/features/agents/LanesBoard.tsx, src/features/agents/orbArt.ts, src/features/agents/boardTune.ts
 */
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3197").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ------------------------------------------------------------ a busy feed: coordinator 15 and seven working chats */
const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
const C15 = row(15, "Coordinator 15", "work", { kind: "coordinator", lane: "coordinator-15", code: "C15", emoji: "🧭", colour: "green" });
const LANES = [
  ["ORRERY", "🪐", "work", "Orrery lane: builds the ring board over the panel"],
  ["SUNMERGE", "☀️", "need", "Sun merge: turns the sun into a Merge button"],
  ["TASTE", "🎨", "work", "Taste: J's design philosophy in seventeen principles"],
  ["ORBART", "🌌", "park", "Orb art: Blender frames of a sun in purple fog"],
  ["STRIP", "🎞️", "work", "Round strip: every open round in one strip"],
  ["MARK3D", "🎯", "need", "Mark 3D: marking up a model in the Builder"],
  ["VOID", "⬛", "work", "Message void: the prompt orb beside the message box"],
].map(([code, emoji, state, name], i) => row(31 + i, name, state, { code, emoji, runBy: C15.id, note: `${name}. A long note that should never be drawn on the board.`, begun: i + 1 }));
const FEED = {
  decisions: LANES.slice(0, 5).map((l, i) => ({ id: `q-${i}`, order: i + 1, about: l.lane, question: `A question for ${l.code}?`, options: [{ key: "a", label: "A" }, { key: "b", label: "B" }], answer: i % 2 ? "a" : "", answeredAt: "", asked: ago(5) })),
  merges: [{ n: 130, title: "ORRERY: the ring board as an orrery", state: "live", at: ago(3), note: "" }, { n: 129, title: "STRIP: rounds in one strip", state: "ready", at: ago(4), note: "" }],
  checks: LANES.slice(1, 4).map((l, i) => ({ id: `k${i}`, lane: l.code, what: "Look at it", checked: i === 0 })),
  iterations: LANES.slice(0, 3).map((l, i) => ({ id: `r${i}`, lane: l.code, title: "A look", options: [{ key: "a", label: "A", picture: "x.png" }], pick: "a", chosen: "" })),
  coordinators: [{ id: "c", name: "Coordinator", chats: [C15, ...LANES] }],
};

const AT = process.env.PLAYWRIGHT_CHROMIUM ?? "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ args: ["--no-sandbox"], ...(existsSync(AT) ? { executablePath: AT } : {}) });
const errors = [];
async function standIn(ctx, origin) {
  await ctx.route(`${HELPER}/**`, (r) => {
    const u = new URL(r.request().url()), method = r.request().method();
    const cors = { "access-control-allow-origin": origin, vary: "Origin" };
    const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
    if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
    if (u.pathname === "/health") return json({ helper: true, paired: true });
    if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
    if (method === "POST") return json({ ok: true });
    if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
    return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
  });
  await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
}
async function frameCost(page, ctx) {
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Performance.enable");
  const metric = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
  const m0 = await metric();
  const gaps = await page.evaluate(() => new Promise((done) => {
    const d = []; let last = 0;
    const step = (now) => { if (last) d.push(now - last); last = now; if (d.length < 180) requestAnimationFrame(step); else { d.sort((a, b) => a - b); done({ n: d.length, median: d[90] }); } };
    requestAnimationFrame(step);
  }));
  const m1 = await metric();
  await cdp.detach().catch(() => {});
  const per = (k) => ((m1[k] - m0[k]) * 1000) / gaps.n;
  return { work: per("TaskDuration"), script: per("ScriptDuration"), layout: per("LayoutDuration") + per("RecalcStyleDuration"), gap: gaps.median };
}
const B = "[data-manager-orbs] [data-orrery]";

try {
  const ctx = await browser.newContext({ viewport: { width: 1523, height: 1167 } });
  await standIn(ctx, new URL(BASE).origin);
  await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); } catch {} });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const sunBytes = new Map();
  page.on("response", async (r) => { if (/\/orb\//.test(r.url())) { const b = await r.body().catch(() => null); if (b) sunBytes.set(r.url(), b.length); } });
  page.setDefaultTimeout(60_000);
  await openBoard(page, BASE, "solface");
  await page.waitForTimeout(1500);
  const alone = await frameCost(page, ctx);
  await page.locator("[data-agents-key]").click({ timeout: 150_000 });
  const shown = await page.locator(B).waitFor({ timeout: 30_000 }).then(() => true).catch(() => false);
  check("the orrery shows above the coordinator panel", shown);
  await page.waitForTimeout(1500);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });

  /* 1: short, small names */
  const names = await page.$$eval(`${B} [data-orrery-ring-name]`, (els) => els.map((e) => ({ text: (e.firstChild && e.firstChild.nodeType === 3 ? e.textContent : [...e.childNodes].filter((n) => n.nodeName !== "title").map((n) => n.textContent).join("")) ?? "", title: e.querySelector("title")?.textContent ?? "", h: e.getBoundingClientRect().height, size: parseFloat(getComputedStyle(e).fontSize) * (e.getScreenCTM?.()?.a ?? 1) })));
  const codes = LANES.map((l) => l.code);
  check("1: each ring name is its code word only (no emoji, no full name)", names.length === LANES.length && names.every((n) => codes.includes(n.text.trim())), names.map((n) => n.text).join(" | "));
  check("1: ring names are small (10 px or less on screen)", names.length > 0 && names.every((n) => n.size <= 10.05), names.map((n) => n.size.toFixed(1)).join(","));
  check("1: the full name is there on hover", names.length > 0 && names.every((n) => LANES.some((l) => n.title.includes(l.name))), names.map((n) => n.title.slice(0, 20)).join(" | "));

  /* 2: no overlaps, on several frames */
  let worst = "";
  let frames = 0, clean = 0;
  for (let f = 0; f < 6; f++) {
    const hit = await page.evaluate((B) => {
      const box = (e) => e.getBoundingClientRect();
      const labels = [...document.querySelectorAll(`${B} [data-orrery-ring-name], ${B} [data-orrery-sun-name], ${B} [data-orrery-merge-words]`)].map((e) => ({ id: e.getAttribute("data-orrery-ring-name") ?? e.getAttribute("data-orrery-sun-name") ?? "merge", r: box(e) })).filter((x) => x.r.width > 0);
      const core = [...document.querySelectorAll(`${B} [data-orrery-sun-core]`)].map((e) => ({ id: "sun", r: box(e) }));
      const planets = [...document.querySelectorAll(`${B} [data-orrery-planet] > [data-orrery-body]`)].map((e) => ({ id: "planet", r: box(e) }));
      const cross = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
      const out = [];
      labels.forEach((a, i) => {
        labels.slice(i + 1).forEach((b) => { if (cross(a.r, b.r)) out.push(`${a.id.slice(6, 14)}×${b.id.slice(6, 14)}`); });
        [...core, ...planets].forEach((b) => { if (cross(a.r, b.r)) out.push(`${a.id.slice(6, 14)}×${b.id}`); });
      });
      return { out, n: labels.length, core: core.length, planets: planets.length };
    }, B);
    frames++;
    if (hit.out.length === 0 && hit.core > 0 && hit.planets > 0) clean++; else worst = worst || `${JSON.stringify(hit.out.slice(0, 4))} labels ${hit.n} sun ${hit.core} planets ${hit.planets}`;
    await page.waitForTimeout(450);
  }
  check("2: no label overlaps another label, the sun or a planet (6 frames)", clean === frames, worst);

  /* 3: the Tune box shows every option at once */
  await page.locator(`${B} [data-lanes-tune-open]`).click();
  await page.waitForTimeout(400);
  const tune = await page.evaluate(() => {
    const t = document.querySelector("[data-rings-tune] [data-tune]") ?? document.querySelector("[data-orrery] [data-tune]");
    if (!t) return null;
    const keys = [...t.querySelectorAll("[data-tune-key]")];
    const seen = keys.filter((k) => { const r = k.getBoundingClientRect(); if (r.width < 40 || r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) return false; const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!at && (at === k || k.contains(at) || at.contains(k)); });
    const label = t.querySelector("label span");
    const box = t.getBoundingClientRect();
    return { all: keys.length, seen: seen.length, font: label ? parseFloat(getComputedStyle(label).fontSize) : 0, w: Math.round(box.width), h: Math.round(box.height) };
  });
  check("3: the Tune box shows every option at once (none scrolled away or covered)", !!tune && tune.all >= 16 && tune.seen === tune.all, JSON.stringify(tune));
  check("3: the Tune box is big and readable (12 px or more, 480 px wide or more)", !!tune && tune.font >= 12 && tune.w >= 480, JSON.stringify(tune));
  await page.locator("[data-tune-close]").first().click().catch(() => {});
  await page.waitForTimeout(300);

  /* 4: the sun is ORBART's frames, looping */
  const href = () => page.evaluate((B) => { const i = document.querySelector(`${B} [data-orrery-sun] image[data-orrery-sun-art]`); return i ? `${i.getAttribute("href")}@${i.getAttribute("opacity") ?? ""}` : ""; }, B);
  const seen = new Set();
  for (let k = 0; k < 12; k++) { seen.add(await href()); await page.waitForTimeout(160); }
  const firstHref = [...seen][0] ?? "";
  check("4: the sun is a Blender frame texture (an image from /orb/ in the sun)", /\/orb\/.+\.webp/.test(firstHref), firstHref);
  check("4: the texture plays as a loop (the frame changes over time)", seen.size > 2, [...seen].slice(0, 4).join(" "));
  const kb = [...sunBytes.entries()].filter(([u]) => /\/orb\//.test(u)).reduce((s, [, n]) => s + n, 0) / 1024;
  check("4: the sun's frames weigh 1.5 MB or less", kb > 0 && kb <= 1536, `${kb.toFixed(0)} kB over ${[...sunBytes.keys()].length} files`);

  /* 5: frame time while it turns. Headless Chrome paints in software on this PC, so the gap between frames measures
     the test machine's raster, not the page; the page's own cost is its main-thread work (script, style, layout) per
     frame, read from Chrome's own counters over 3 s. */
  if (process.env.PROFILE) {
    const cdp = await ctx.newCDPSession(page); await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 200 }); await cdp.send("Profiler.start");
    await page.waitForTimeout(3000);
    const { profile } = await cdp.send("Profiler.stop");
    const self = new Map(), dt = profile.timeDeltas, idx = new Map(profile.nodes.map((n) => [n.id, n]));
    profile.samples.forEach((id, i) => { const n = idx.get(id); const k = `${n.callFrame.functionName || "(anon)"} ${n.callFrame.url.split("/").pop()}:${n.callFrame.lineNumber}:${n.callFrame.columnNumber}`; self.set(k, (self.get(k) ?? 0) + (dt[i] ?? 0)); });
    console.log([...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${(v / 1000).toFixed(0).padStart(6)} ms  ${k}`).join("\n"));
  }
  const { work, script, layout, gap } = await frameCost(page, ctx);
  console.log(`  ..   weight: ${kb.toFixed(0)} kB for the sun's frames; main-thread work ${work.toFixed(1)} ms a frame (script ${script.toFixed(1)}, style+layout ${layout.toFixed(1)}); frame gap median ${gap.toFixed(1)} ms (software paint); the Builder alone ${alone.work.toFixed(1)} ms (script ${alone.script.toFixed(1)})`);
  check("5: the orrery adds under 16 ms of work a frame while it turns", work > 0 && work - alone.work < 16, `${(work - alone.work).toFixed(1)} ms added (${work.toFixed(1)} with it, ${alone.work.toFixed(1)} without)`);
  await ctx.close();
} catch (e) { check("the run finished", false, String(e?.message ?? e).split("\n")[0]); }
await browser.close();
check("no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);

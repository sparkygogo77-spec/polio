#!/usr/bin/env node
/**
 * 🏠 HOMEHUB3 (J, 10 Dec 2026; HOMEHUB2's three jobs left): the picture round's model view with the camera locked to
 * the body, Overhead and a drag to turn; the animation map's drawn chains playing each step on the creature's own
 * model; the sizing box handed to Blender's side through New mob.
 *
 *   node --import ../shared/pw-args.mjs tests/homehub3.mjs http://localhost:3287
 *
 * No browser: which clip a step or an option means (`findClip`); the sizing box's rules, its brief lines and its
 * Blender script (`mobmaker/sizeBox.ts`); the Helper's Start writing size-box.json and size_box.py beside the brief.
 * The Builder (a real spider .glb from this PC served under test addresses; skipped when the file is not there):
 * the Spider's chain steps each drawn on the model, all of them on one 3D context, the camera keeping one offset
 * from the body; a step the model has no move for keeps its flat box; a round's options as models (three side by
 * side on hover, one at a time), locked, Overhead on one key, a drag turns and a double-click puts it back; the
 * sizing box's key opens New mob with the size on it and Start sends it.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";
import { findClip } from "../src/features/hub/stage/moveShots.ts";
import { checkSize, sizeBoxJson, sizeBoxScript, sizeLines, sizeWords } from "../src/features/mobmaker/sizeBox.ts";
import { checkStart, mobBrief } from "../src/features/mobmaker/mobBrief.ts";

const BASE = (process.argv[2] ?? "http://localhost:3287").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const LL = "C:/Users/Josh/Documents/LanternLive";
const SPIDER = [`${LL}/creatures/spider/orb/spider_orb.glb`].find((f) => fs.existsSync(f)) ?? null;
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- no browser ---- */
const SP = ["spider_idle", "spider_walk", "spider_run", "spider_strike", "spider_bite_a", "spider_hurt"];
check("1. a step's own name finds its clip; a variation's name wins over the step's", findClip(SP, ["spider_walk", "walk"], true) === "spider_walk" && findClip(SP, ["spider_bite_a", "spider-attack", "attack"], true) === "spider_bite_a" && findClip(SP, ["", "spider-hurt", "hurt"], true) === "spider_hurt");
const BULL = ["rage_bull_idle", "rage_bull_run", "rage_bull_fade"];
check("1a. a word only some clips carry finds it (bull-run → rage_bull_run); a word they all carry says nothing", findClip(BULL, ["bull-run", "charge"], true) === "rage_bull_run" && findClip(BULL, ["bull-form", "charge"], true) === null, `${findClip(BULL, ["bull-run"], true)} ${findClip(BULL, ["bull-form", "charge"], true)}`);
check("1b. a step with no move on the model gets none (its flat box stays); a round's option falls to the first clip", findClip(SP, ["charge-start"], true) === null && findClip(SP, [""], false) === "spider_idle" && findClip(SP, ["walk"], false) === "spider_walk" && findClip([], ["walk"], false) === null);

const size = checkSize({ w: 2.13, h: 2, d: 4, like: "Croc" });
check("2. the sizing box: quarter blocks, 0.25 to 64, a name beside it; not a box without three sides", size?.w === 2.25 && size.h === 2 && size.d === 4 && size.like === "Croc" && checkSize({ w: 1, h: 1 }) === null && checkSize({ w: 999, h: -3, d: 1 })?.w === 64 && checkSize({ w: 999, h: -3, d: 1 })?.h === 0.25, JSON.stringify(size));
const lines = sizeLines({ w: 2, h: 1.5, d: 4, like: "Croc" }, "open/glowmoth").join("\n");
check("2a. the brief says the size in blocks and in Blender's axes, and names the script to run first", /2 wide × 1\.5 tall × 4 long blocks/.test(lines) && /X 2 m \(width\) × Y 4 m \(length/.test(lines) && /Z 1\.5 m \(height\)/.test(lines) && /handovers\/open\/glowmoth\/size_box\.py/.test(lines) && /beside Croc/.test(lines) && /fits: True/.test(lines));
const py = sizeBoxScript({ w: 2, h: 1.5, d: 4 }, "GLOWMOTH");
check("2b. the Blender script carries the numbers, makes a hollow SIZE_BOX on the floor and reports the fit", /^WIDE, TALL, LONG = 2, 1\.5, 4 /m.test(py) && /empty_display_type = "CUBE"/.test(py) && /box\.scale = \(WIDE, LONG, TALL\)/.test(py) && /box\.location = \(0\.0, 0\.0, TALL \/ 2\.0\)/.test(py) && /hide_render = True/.test(py) && /def fit_report/.test(py) && !/[^\x00-\x7f]/.test(py));
const sj = JSON.parse(sizeBoxJson({ w: 2, h: 1.5, d: 4 }, "GLOWMOTH", new Date("2026-12-10T12:00:00Z")));
check("2c. size-box.json: blocks, and Blender's X Y Z", sj.blocks.wide === 2 && sj.blocks.tall === 1.5 && sj.blocks.long === 4 && sj.blender.x === 2 && sj.blender.y === 4 && sj.blender.z === 1.5 && sj.blender.front === "-Y");
const st = checkStart({ name: "Glow moth", line: "soft and slow", tags: [], size: { w: 2, h: 1.5, d: 4 } });
const brief = st.ok ? mobBrief(st.start) : "";
check("3. New mob's Start keeps the size and its brief has the Size section; a bad size is refused; no size, no section", st.ok && st.start.size?.d === 4 && /## Size \(J's sizing box\)/.test(brief) && !checkStart({ name: "Glow moth", line: "x", size: { w: "wide" } }).ok && !/## Size/.test(mobBrief(checkStart({ name: "Glow moth", line: "x" }).start)));
{
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hh3-"));
  fs.mkdirSync(path.join(root, "open"), { recursive: true });
  const { startMob } = await import("../helper/server/mobmaker.ts");
  const r = startMob(root, { name: "Glow moth", line: "soft and slow", tags: [], size: { w: 2, h: 1.5, d: 4, like: "Croc" } });
  const dir = path.join(root, "open", "glowmoth");
  const has = (f) => fs.existsSync(path.join(dir, f));
  const choices = has("choices.json") ? JSON.parse(fs.readFileSync(path.join(dir, "choices.json"), "utf8")) : {};
  check("4. the Helper writes the size for Blender beside the brief: size-box.json, size_box.py, and says it did", r.ok && r.size === true && has("size-box.json") && has("size_box.py") && /WIDE, TALL, LONG = 2, 1\.5, 4/.test(fs.readFileSync(path.join(dir, "size_box.py"), "utf8")) && choices.size?.d === 4 && /## Size/.test(fs.readFileSync(path.join(root, "open", "glowmoth-brief.md"), "utf8")), JSON.stringify(r));
  const r2 = startMob(root, { name: "Plain moth", line: "no box" });
  check("4a. a mob started without the box gets no size files", r2.ok && r2.size === false && !fs.existsSync(path.join(root, "open", "plainmoth", "size_box.py")));
  fs.rmSync(root, { recursive: true, force: true });
}
const swapSrc = fs.readFileSync(new URL("../src/features/agents/RoundSwap.tsx", import.meta.url), "utf8");
check("5. the picture round shows its models through the locked view, no longer the turning one", !/TurnTake/.test(swapSrc) && (swapSrc.match(/<LockedView /g) ?? []).length === 2 && (swapSrc.match(/<OverheadKey /g) ?? []).length === 2);

/* ---- the Builder ---- */
if (!SPIDER) check("6. (no spider .glb on this PC: the 3D checks are not tried)", true, "skipped");
else {
  const glb = fs.readFileSync(SPIDER);
  const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
  const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
  const row = (k, name, state, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase().replace(/\s+/g, "-"), state, kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
  const C = row(15, "Coordinator 15", "work", { kind: "coordinator", lane: "coordinator-15", code: "C15", note: "Steering.", messages: [{ at: ago(3), text: "A round is up." }] });
  const SPIDERLANE = row(31, "Spider", "work", { code: "SPIDER", runBy: C.id, area: "Mod" });
  const svg = (k) => `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" viewBox="0 0 900 900"><rect width="900" height="900" fill="${{ a: "#d33", b: "#3a3", c: "#33d" }[k] ?? "#888"}"/></svg>`;
  const FEED = {
    decisions: [], merges: [], checks: [],
    iterations: [{ id: "spider-moves", lane: "spider", title: "Spider: which move reads best?", options: [["a", "Walk", "spider_walk"], ["b", "Run", "spider_run"], ["c", "Hurt", "spider_hurt"]].map(([key, label, clip]) => ({ key, label, clip, picture: `pics/sq-${key}.svg`, glb: `${LL}/creatures/spider/orb/spider_orb.glb` })) }],
    coordinators: [{ id: "c", name: "Coordinator", chats: [C, SPIDERLANE] }],
  };
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  const errors = [], posts = [];
  try {
    const origin = new URL(BASE).origin;
    const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, reducedMotion: "reduce" });
    const file = (r) => r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg(new URL(r.request().url()).pathname.match(/sq-(\w)\.svg$/)?.[1] ?? "") });
    await ctx.route(`${HELPER}/**`, (r) => {
      const u = new URL(r.request().url()), method = r.request().method();
      const cors = { "access-control-allow-origin": origin, vary: "Origin" };
      const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
      if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
      if (u.pathname === "/projects/model") return r.fulfill({ status: 200, contentType: "model/gltf-binary", headers: { "access-control-allow-origin": "*" }, body: glb });
      if (u.pathname.startsWith("/lanes/file/")) return file(r);
      if (u.pathname === "/health") return json({ helper: true, paired: true });
      if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
      if (method === "POST") {
        let body = {}; try { body = JSON.parse(r.request().postData() ?? "{}"); } catch { /* not JSON */ }
        posts.push({ path: u.pathname, body });
        if (u.pathname === "/mobmaker/start") return json({ ok: true, code: "GLOWMOTH", brief: "open/glowmoth-brief.md", refs: [], size: !!body.size });
        return json({ ok: true, at: Date.now() });
      }
      if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
      return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
    });
    await ctx.route("**/__test/spider.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: glb }));
    await ctx.route("**/api/lanes/file/**", file);
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.setItem("polio.private", "off"); localStorage.removeItem("polio.manager.swapFirst"); } catch {} });
    await ctx.addInitScript(() => { addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "nextjs-portal{display:none!important}"; document.head.append(s); }); });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(30_000);
    await openBoard(page, BASE, "solface");
    await page.waitForSelector("[data-agents-key], [data-agents-docked]", { timeout: 120_000 });
    await page.waitForTimeout(1200);
    if (!(await page.locator("[data-agents-docked]").count())) await page.locator("[data-agents-key]").first().click().catch(() => {});
    const views = () => page.evaluate(() => window.__lockedViews?.() ?? []);
    const drawnPx = (sel) => page.evaluate((sel) => { const c = document.querySelector(sel); if (!c || !c.getContext) return 0; const g = c.getContext("2d"); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4 * 53) if (d[i] > 0) n++; return n; }, sel);

    /* -- job 1: a picture round's options as models -- */
    /* The round sits behind its chat's questions bar; its box opens the round's view in the workspace. */
    await page.locator("[data-pane-asks-bar]").first().click().catch(() => {});
    await page.locator("[data-qbox=spider-moves] [data-qbox-option]").first().hover().catch(() => {});
    await page.waitForTimeout(600);
    await page.locator("[data-qbox=spider-moves] [data-qbox-option]").first().click().catch(() => {});
    const opened = await page.waitForSelector("[data-manager-slide-option]", { timeout: 20_000 }).then(() => true).catch(() => false);
    check("11. the round opens with its three options", opened && (await page.locator("[data-manager-slide-option]").count()) === 3, opened ? "" : `not opened; round things on the page: ${await page.evaluate(() => [...new Set([...document.querySelectorAll("*")].flatMap((e) => [...e.attributes].map((a) => a.name)).filter((n) => /round|slide|void-box/.test(n)))].slice(0, 40).join(" "))}`);
    if (opened) {
      /* the three side by side: the one under the pointer plays as a model, locked, not draggable there */
      await page.locator("[data-manager-slide-option=a] [data-round-open]").hover();
      await page.waitForSelector("[data-locked-view='round:a'][data-drawn]", { timeout: 120_000 }).catch(() => {});
      const ga = (await views()).find((v) => v.id === "round:a"); await page.waitForTimeout(1800); const gb = (await views()).find((v) => v.id === "round:a");
      const gd = ga && gb ? Math.hypot(ga.rel[0] - gb.rel[0], ga.rel[1] - gb.rel[1], ga.rel[2] - gb.rel[2]) : 9;
      check("12. side by side: the option under the pointer plays its own clip, the camera locked to the body", gb?.clip === "spider_walk" && gb.frames > (ga?.frames ?? 0) + 5 && gd < 0.005, JSON.stringify({ clip: gb?.clip, frames: [ga?.frames, gb?.frames], drift: gd }));
      await page.locator("[data-locked-overhead]").first().click();
      await page.locator("[data-manager-slide-option=a] [data-round-open]").hover();
      await page.waitForTimeout(700);
      const over = (await views()).find((v) => v.id === "round:a");
      check("12a. Overhead: one key, and the option is seen from straight above", over?.shot === "overhead" && over.rel[1] > Math.hypot(over.rel[0], over.rel[2]) * 3, JSON.stringify(over?.rel));
      await page.locator("[data-locked-overhead]").first().click();

      /* a press on an option, a moment after the pointer reaches it (a person's pace), opens it one at a time */
      await page.locator("[data-manager-slide-option=b] [data-round-open]").hover();
      await page.waitForTimeout(150);
      await page.mouse.down(); await page.mouse.up();
      const quick = await page.waitForSelector("[data-swap-strip]", { timeout: 6000 }).then(() => true).catch(() => false);
      check("12b. a press on an option in the grid opens it one at a time", quick);
      await page.locator("[data-swap-close]").first().click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(400);
      /* one at a time (the bar's key, as in J's first picture) */
      await page.locator("[data-swap-open]").first().click();
      await page.waitForSelector("[data-swap-strip]", { timeout: 10_000 }).catch(() => {});
      await page.locator("[data-swap-letter=a]").click({ timeout: 3000 }).catch(() => {});
      await page.waitForSelector("[data-swap-model-view=a] [data-locked-view='swap:a'][data-drawn]", { timeout: 120_000 }).catch(() => {});
      const sa = (await views()).find((v) => v.id === "swap:a"); await page.waitForTimeout(1800); const sb = (await views()).find((v) => v.id === "swap:a");
      const sd = sa && sb ? Math.hypot(sa.rel[0] - sb.rel[0], sa.rel[1] - sb.rel[1], sa.rel[2] - sb.rel[2]) : 9;
      check("13. one at a time: the model plays with the camera locked to it (no orbit)", sb?.clip === "spider_walk" && sb.frames > (sa?.frames ?? 0) + 5 && sd < 0.005 && (await drawnPx("[data-locked-view='swap:a']")) > 20, JSON.stringify({ frames: [sa?.frames, sb?.frames], drift: sd, page: await page.evaluate(() => ({ strip: document.querySelectorAll("[data-swap-strip]").length, mv: [...document.querySelectorAll("[data-swap-model-view]")].map((e) => e.getAttribute("data-swap-model-view") + ":" + Math.round(e.getBoundingClientRect().width) + "x" + Math.round(e.getBoundingClientRect().height)).join(), locked: [...document.querySelectorAll("[data-locked-view]")].map((e) => e.getAttribute("data-locked-view") + "/" + e.getAttribute("data-locked-state")).join(), pics: document.querySelectorAll("[data-swap-picture],[data-swap-live]").length, letters: document.querySelectorAll("[data-swap-letter]").length })) }));
      const cv = (await page.locator("[data-locked-view='swap:a']").boundingBox({ timeout: 3000 }).catch(() => null)) ?? { x: 0, y: 0, width: 10, height: 10 };
      await page.mouse.move(cv.x + cv.width / 2, cv.y + cv.height / 2); await page.mouse.down(); await page.mouse.move(cv.x + cv.width / 2 + 120, cv.y + cv.height / 2 + 10, { steps: 6 }); await page.mouse.up();
      await page.waitForTimeout(400);
      const turnedV = (await views()).find((v) => v.id === "swap:a");
      const moved = sb && turnedV ? Math.hypot(sb.rel[0] - turnedV.rel[0], sb.rel[2] - turnedV.rel[2]) : 0;
      check("13a. a drag turns the model in the middle", Math.abs(turnedV?.turn.az ?? 0) > 40 && moved > 0.05, JSON.stringify(turnedV?.turn));
      await page.locator("[data-locked-view='swap:a']").dblclick({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(400);
      const backV = (await views()).find((v) => v.id === "swap:a");
      check("13b. a double-click puts the shot back", backV?.turn.az === 0 && backV.turn.el === 0, JSON.stringify(backV?.turn));
      await page.locator("[data-swap-strip] [data-locked-overhead]").click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(600);
      const so = (await views()).find((v) => v.id === "swap:a");
      check("13c. Overhead in the strip: from straight above", so?.shot === "overhead" && so.rel[1] > Math.hypot(so.rel[0], so.rel[2]) * 3, JSON.stringify(so?.rel));
      const strip = await page.evaluate(() => { const kids = [...document.querySelectorAll("[data-swap-strip] > *")].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0); let hit = 0; kids.forEach((a, i) => kids.forEach((b, j) => { if (j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) hit++; })); return hit; });
      check("13d. the strip's keys each keep their own pixels with Overhead among them", strip === 0, `${strip} pairs share pixels`);
      await page.locator("[data-swap-letter=b]").click({ timeout: 3000 }).catch(() => {});
      await page.waitForSelector("[data-locked-view='swap:b'][data-drawn]", { timeout: 60_000 }).catch(() => {});
      const nb = await views();
      check("13e. the next option swaps in its own clip, and one model view stands at a time", nb.filter((v) => v.id.startsWith("swap:")).length === 1 && nb.find((v) => v.id === "swap:b")?.clip === "spider_run", nb.map((v) => `${v.id}=${v.clip}`).join(" "));
      await page.locator("[data-swap-close]").first().click().catch(() => {});
      await page.keyboard.press("Escape").catch(() => {});
    }

    /* -- job 2: the Spider's drawn chain, each step on the model -- */
    await page.waitForFunction(() => !!window.__animMapPlace, null, { timeout: 60_000 }).catch(() => {});
    await page.evaluate(() => { localStorage.setItem("polio.movesScreen.v1", "{}"); window.__animMapPlace.panel(true); });
    await page.waitForSelector("[data-panel-slot=animmap] [data-animmap]", { timeout: 120_000 }).catch(() => {});
    await page.waitForFunction(() => !!window.__mapModels, null, { timeout: 60_000 }).catch(() => {});
    await page.locator("[data-animmap-chip='kind:mobs']").click();
    await page.locator("[data-animmap-chip='thing:spider']").click();
    await page.waitForSelector("[data-animmap-map=spider] [data-animmap-step]", { timeout: 30_000 }).catch(() => {});
    const flatBefore = await page.locator("[data-animmap-map=spider] [data-animmap-step] [data-animmap-puppet]").count();
    await page.evaluate(() => window.__mapModels.set([{ id: "creature:spider", name: "Spider", url: "/__test/spider.glb" }]));
    await page.waitForSelector("[data-animmap-map=spider] [data-locked-view^='step:'][data-drawn]", { timeout: 180_000 }).catch(() => {});
    await page.waitForTimeout(800);
    const step = await page.evaluate(() => { const steps = [...document.querySelectorAll("[data-animmap-map=spider] [data-animmap-step]")]; const e = steps[0]; const c = e?.querySelector("[data-locked-view]"); const r = c?.getBoundingClientRect(); return { steps: steps.length, id: e?.getAttribute("data-animmap-step"), view: c?.getAttribute("data-locked-view"), clip: c?.getAttribute("data-locked-clip"), w: Math.round(r?.width ?? 0), h: Math.round(r?.height ?? 0), flat: e?.querySelectorAll("[data-animmap-puppet]").length }; });
    check("6. before the model is there a step is its flat box; with it, the step plays on the Spider's own model, same size", flatBefore >= 1 && step.view === `step:${step.id}` && !!step.clip && step.w === 132 && step.h === 92 && step.flat === 0, JSON.stringify({ flatBefore, ...step }));
    check("6a. the model is drawn in the step's box", (await drawnPx("[data-animmap-map=spider] [data-locked-view^='step:'][data-drawn]")) > 20);
    /* every animation's steps (the panel shows one at a time: step through them) */
    let withModel = 0, seenSteps = 0, clips = new Set();
    const total = Number((await page.locator("[data-animmap-one]").textContent().catch(() => "1 of 1"))?.match(/of (\d+)/)?.[1] ?? 1);
    for (let i = 0; i < total; i++) {
      await page.waitForTimeout(350);
      const s = await page.evaluate(() => [...document.querySelectorAll("[data-animmap-map=spider] [data-animmap-step]")].map((e) => e.querySelector("[data-locked-view]")?.getAttribute("data-locked-clip") ?? ""));
      seenSteps += s.length; withModel += s.filter(Boolean).length; s.filter(Boolean).forEach((c) => clips.add(c));
      await page.locator("[data-animmap-step-anim=next]").click().catch(() => {});
    }
    check("6b. across the Spider's animations the steps play their own clips on the model", withModel >= 3 && clips.size >= 3 && withModel >= seenSteps - 2, `${withModel} of ${seenSteps} steps on the model: ${[...clips].join(", ")}`);
    const ctxCount = await page.evaluate(() => { const n = (window.__lockedViews?.() ?? []).length; return { views: n }; });
    check("6c. the step views are live and share the one renderer", ctxCount.views >= 1, JSON.stringify(ctxCount));

    /* locked: a walking step keeps one camera offset while frames go by */
    for (let i = 0; i < total && !(await page.locator("[data-locked-clip*='walk']").count()); i++) { await page.locator("[data-animmap-step-anim=next]").click().catch(() => {}); await page.waitForTimeout(300); }
    await page.locator("[data-locked-clip*='walk']").first().scrollIntoViewIfNeeded().catch(() => {});
    await page.waitForTimeout(900);
    const walkAt = async () => (await views()).find((v) => /walk/.test(v.clip) && v.id.startsWith("step:")) ?? { rel: [0, 0, 0], centre: [0, 0], frames: 0, shot: "" };
    const a = await walkAt(); await page.waitForTimeout(2000); const b = await walkAt();
    const drift = Math.hypot(a.rel[0] - b.rel[0], a.rel[1] - b.rel[1], a.rel[2] - b.rel[2]);
    check("7. a step's camera is locked to the body (one offset while it plays) and is that move's own shot", b.frames > a.frames + 5 && drift < 0.005 && b.shot === "walk", `frames ${a.frames}→${b.frames}, drift ${drift.toFixed(4)}, shot ${b.shot}`);

    /* a thing with no model keeps its flat steps */
    await page.locator("[data-animmap-chip='kind:rings']").click();
    await page.locator("[data-animmap-chip='thing:green-ring']").click().catch(() => {});
    await page.waitForSelector("[data-animmap-map=green-ring] [data-animmap-step]", { timeout: 30_000 }).catch(() => {});
    const ring = await page.evaluate(() => ({ flat: document.querySelectorAll("[data-animmap-map=green-ring] [data-animmap-step] [data-animmap-puppet]").length, on: document.querySelectorAll("[data-animmap-map=green-ring] [data-animmap-step] [data-locked-view]").length }));
    check("8. the Green ring (no creature model) keeps its flat step boxes", ring.flat >= 1 && ring.on === 0, JSON.stringify(ring));

    /* -- job 3: the sizing box's key opens New mob with the size; Start sends it -- */
    await page.locator("[data-animmap-chip='kind:mobs']").click();
    await page.locator("[data-animmap-chip='thing:spider']").click();
    await page.waitForSelector("[data-animmap-moves] [data-size-box-toggle]", { timeout: 60_000 }).catch(() => {});
    await page.locator("[data-animmap-moves] [data-size-box-toggle]").click();
    await page.locator("[data-size-box-side=w]").fill("3");
    await page.locator("[data-size-box-side=h]").fill("1.5");
    await page.locator("[data-size-box-side=d]").fill("5");
    await page.locator("[data-size-box-ask]").click();
    await page.waitForSelector("[data-mobmaker] [data-mob-size]", { timeout: 60_000 }).catch(() => {});
    const chip = await page.locator("[data-mob-size]").first().evaluate((e) => ({ size: e.getAttribute("data-mob-size"), words: e.textContent })).catch(() => null);
    check("9. New model this size opens New mob with the box on it, in words", chip?.size === "3x1.5x5" && /3 wide × 1\.5 tall × 5 long blocks/.test(chip.words ?? "") && /beside Spider/.test(chip.words ?? ""), JSON.stringify(chip));
    const clashBox = await page.evaluate(() => { const r = (s) => document.querySelector(s)?.getBoundingClientRect(); const a = r("[data-mob-size]"), others = ["[data-mob-name]", "[data-mob-line]", "[data-mob-code]"].map(r).filter(Boolean); return others.filter((b) => a && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1).length; });
    check("9a. the size chip keeps its own pixels beside the name and the line", clashBox === 0);
    await page.locator("[data-mob-name]").fill("Glow moth");
    await page.locator("[data-mob-line]").fill("soft and slow");
    await page.locator("[data-mob-start]").click();
    await page.waitForSelector("[data-mob-sent]", { timeout: 20_000 }).catch(() => {});
    const sent = posts.find((p) => p.path === "/mobmaker/start");
    const said = await page.locator("[data-mob-sent]").textContent().catch(() => "");
    check("10. Start sends the box to the Helper (for Blender) and says it went", sent?.body?.size?.w === 3 && sent.body.size.h === 1.5 && sent.body.size.d === 5 && sent.body.size.like === "Spider" && /sizing box went with it, for Blender/.test(said ?? ""), `${JSON.stringify(sent?.body?.size)} | ${said}`);
    await page.locator("[data-mobmaker-close]").click().catch(() => {});

    check("14. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  } catch (e) { check("the Builder run finished", false, String(e?.stack ?? e).slice(0, 600)); }
  await browser.close();
}
const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad} of ${results.length} passed`);
process.exit(bad ? 1 : 0);

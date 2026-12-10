#!/usr/bin/env node
/**
 * 🏠 HOMEHUB4 (J, 10 Dec 2026; HOMEHUB3's three jobs left): the C-Panel question box's big model with the camera
 * locked and a drag to turn (J: "draggable 3d"); the sizing box sent to Blender for a model that already exists
 * ("Resize <model> to this size"); the animation map's Rage Bull steps on the real Rage Bull .glb of this PC.
 *
 *   node --import ../shared/pw-args.mjs tests/homehub4.mjs http://localhost:3287
 *
 * No browser: the resize ask's rules, its brief and its Blender script (`mobmaker/sizeBox.ts`); the Helper's
 * `/mobmaker/resize` writing the brief, size-box.json, size_box.py and the press; what the real Rage Bull file holds.
 * The Builder (the real spider and Rage Bull .glb served under test addresses; skipped when a file is not there).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";
import { findClip } from "../src/features/hub/stage/moveShots.ts";
import { checkResize, resizeBrief, resizePressText, sizeBoxScript } from "../src/features/mobmaker/sizeBox.ts";

const BASE = (process.argv[2] ?? "http://localhost:3287").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const LL = "C:/Users/Josh/Documents/LanternLive";
const SPIDER = [`${LL}/creatures/spider/orb/spider_orb.glb`].find((f) => fs.existsSync(f)) ?? null;
const BULL = [`${LL}/models_glb/rage_bull.glb`].find((f) => fs.existsSync(f)) ?? null;
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

/* ---- no browser ---- */
const ask = checkResize({ model: "Spider", id: "creature:spider", size: { w: 3.1, h: 1.5, d: 5, like: "Croc" } });
check("1. a resize ask: the model's name, its code word, the box in quarter blocks; none without a model or a box", ask.ok && ask.ask.code === "SIZESPIDER" && ask.ask.size.w === 3 && ask.ask.size.d === 5 && !("like" in ask.ask.size) && !checkResize({ model: "", size: { w: 1, h: 1, d: 1 } }).ok && !checkResize({ model: "Spider", size: { w: 1 } }).ok, JSON.stringify(ask));
const brief = ask.ok ? resizeBrief(ask.ask, new Date("2026-12-10T12:00:00Z")) : "";
check("1a. its brief: a modelling chat, the size in blocks and Blender's axes, the script to run, fits: True before hand-over", /^Kit: modelling-lane · Files: .*creatures\/spider\/\*\*/.test(brief) && /3 wide × 1\.5 tall × 5 long blocks/.test(brief) && /X 3 m \(width\) × Y 5 m/.test(brief) && /handovers\/open\/sizespider\/size_box\.py/.test(brief) && /fits: True/.test(brief) && /creature:spider/.test(brief) && ask.ok && /sizespider-brief\.md/.test(resizePressText(ask.ask)));
const pyFit = sizeBoxScript({ w: 3, h: 1.5, d: 5 }, "SIZESPIDER (Spider)", true), pyNew = sizeBoxScript({ w: 3, h: 1.5, d: 5 }, "GLOWMOTH");
check("1b. the resize script scales the model to the box; a new mob's script only measures", /^FIT = True/m.test(pyFit) && /^FIT = False/m.test(pyNew) && /def fit_to_box\(\)/.test(pyFit) && /print\("SIZE_BOX resized", fit_to_box\(\)\)/.test(pyFit) && /ob\.scale = ob\.scale \* factor/.test(pyFit));
{
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hh4-"));
  fs.mkdirSync(path.join(root, "open"), { recursive: true });
  const { resizeModel } = await import("../helper/server/mobmaker.ts");
  const r = resizeModel(root, { model: "Spider", id: "creature:spider", size: { w: 3, h: 1.5, d: 5 } });
  const dir = path.join(root, "open", "sizespider");
  const has = (f) => fs.existsSync(path.join(dir, f));
  const press = fs.existsSync(path.join(root, "console-presses.json")) ? fs.readFileSync(path.join(root, "console-presses.json"), "utf8") : "";
  check("2. the Helper writes the resize for Blender: the brief, size-box.json, size_box.py (fit on) and the press", r.ok && r.code === "SIZESPIDER" && has("size-box.json") && has("size_box.py") && /^FIT = True/m.test(fs.readFileSync(path.join(dir, "size_box.py"), "utf8")) && fs.existsSync(path.join(root, "open", "sizespider-brief.md")) && JSON.parse(fs.readFileSync(path.join(dir, "size-box.json"), "utf8")).blender.y === 5 && /new-mob/.test(press) && /Resize Spider/.test(press), JSON.stringify(r));
  const r2 = resizeModel(root, { model: "Spider", id: "creature:spider", size: { w: 2, h: 1, d: 3 } });
  check("2a. the same model resized again gets its own folder; a bad ask is refused", r2.ok && r2.code === "SIZESPIDER2" && fs.existsSync(path.join(root, "open", "sizespider2", "size_box.py")) && resizeModel(root, { model: "Spider" }).ok === false, JSON.stringify(r2));
  fs.rmSync(root, { recursive: true, force: true });
}
const qSrc = fs.readFileSync(new URL("../src/features/agents/panel/QuestionStack.tsx", import.meta.url), "utf8");
check("3. the question box's big model is the locked view with Overhead, no longer the turning one", /function BigModel[\s\S]*<LockedView id=\{`qbox:/.test(qSrc) && /function BigModel[\s\S]*<OverheadKey /.test(qSrc) && !/function BigModel[\s\S]*<TurnTake/.test(qSrc));

/* The real Rage Bull file: what moves it holds, against the map's steps. */
const bullMap = JSON.parse(fs.readFileSync(new URL("../src/features/animmap/maps/rage-bull.animmap.json", import.meta.url), "utf8"));
const bullSteps = bullMap.anims.flatMap((a) => (a.chain ?? a.nodes ?? []).map((n) => ({ anim: a.id, id: n.id })));
if (!BULL) check("4. (no Rage Bull .glb on this PC: its steps are not tried on the real model)", true, "skipped");
else {
  const b = fs.readFileSync(BULL);
  const gltf = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString("utf8"));
  const clips = (gltf.animations ?? []).map((a) => a.name);
  const found = bullSteps.map((s) => findClip(clips, [s.id, s.anim], true));
  check("4. the real Rage Bull file: every map step is asked of its own clips; a step with no clip gets none (its drawing stays)", bullSteps.length >= 4 && found.every((f, i) => (clips.length ? f === null || clips.includes(f) : f === null)), `${clips.length} clips in the file (${clips.join(", ") || "none: the game moves it in code"}); steps ${bullSteps.map((s, i) => `${s.id}→${found[i] ?? "drawing"}`).join(", ")}`);
}

/* ---- the Builder ---- */
if (!SPIDER) check("5. (no spider .glb on this PC: the 3D checks are not tried)", true, "skipped");
else {
  const glb = fs.readFileSync(SPIDER), bullGlb = BULL ? fs.readFileSync(BULL) : null;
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
        if (u.pathname === "/mobmaker/resize") return json({ ok: true, code: "SIZESPIDER", brief: "open/sizespider-brief.md", size: true });
        return json({ ok: true, at: Date.now() });
      }
      if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
      return r.fulfill({ status: 200, contentType: "text/html", headers: { "access-control-allow-origin": "*" }, body: "<!doctype html><title>helper stub</title><body>helper" });
    });
    await ctx.route("**/__test/spider.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: glb }));
    if (bullGlb) await ctx.route("**/__test/bull.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: bullGlb }));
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
    const qv = async () => (await views()).find((v) => v.id.startsWith("qbox:"));

    /* -- job 1: the question box's big model -- */
    await page.locator("[data-pane-asks-bar]").first().click().catch(() => {});
    const sq = page.locator("[data-qbox=spider-moves] [data-qbox-model=a]").first();
    await sq.waitFor({ timeout: 30_000 }).catch(() => {});
    await sq.hover().catch(() => {});
    await page.waitForTimeout(200);
    { const r = await sq.boundingBox().catch(() => null); if (r) { await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down(); await page.mouse.up(); } }
    const big = "[data-qbox=spider-moves] [data-qbox-big-model] [data-locked-view^='qbox:']";
    await page.waitForSelector(`${big}[data-drawn]`, { timeout: 120_000 }).catch(() => {});
    const q0 = await qv();
    check("6. a question box's kept option shows its big model through the locked view, playing its own clip", q0?.clip === "spider_walk" && q0.view === "best" && (await page.locator("[data-qbox-big-model] [data-turn-take], [data-qbox-big-model] [data-turntake]").count()) === 0, JSON.stringify(q0 ?? (await page.evaluate(() => [...document.querySelectorAll("[data-qbox] *")].flatMap((e) => [...e.attributes].map((a) => a.name)).filter((n, i, a) => /^data-qbox/.test(n) && a.indexOf(n) === i)))));
    await page.waitForTimeout(1500);
    const q1 = await qv();
    const drift = q0 && q1 ? Math.hypot(q0.rel[0] - q1.rel[0], q0.rel[1] - q1.rel[1], q0.rel[2] - q1.rel[2]) : 9;
    check("6a. it no longer turns by itself: one camera offset from the body while frames go by", (q1?.frames ?? 0) > (q0?.frames ?? 0) + 5 && drift < 0.005 && q1.turn.az === 0, `frames ${q0?.frames}→${q1?.frames}, drift ${drift.toFixed(4)}`);
    const cv = await page.locator(big).first().boundingBox().catch(() => null);
    if (cv) { await page.mouse.move(cv.x + cv.width / 2, cv.y + cv.height / 2); await page.mouse.down(); await page.mouse.move(cv.x + cv.width / 2 + 110, cv.y + cv.height / 2 + 8, { steps: 6 }); await page.mouse.up(); }
    await page.waitForTimeout(400);
    const q2 = await qv();
    check("6b. a drag turns the model, and the box stays open", Math.abs(q2?.turn.az ?? 0) > 40 && (await page.locator(big).count()) === 1, JSON.stringify(q2?.turn));
    await page.locator(big).first().dblclick({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(400);
    const q3 = await qv();
    check("6c. a double-click puts the shot back", q3?.turn.az === 0 && q3.turn.el === 0, JSON.stringify(q3?.turn));
    /* The row re-renders under the pointer (the homehub3 lesson): move, wait, press by hand; say what is under the pointer. */
    const ok = await page.locator("[data-qbox=spider-moves] [data-qbox-big-model] [data-locked-overhead]").boundingBox().catch(() => null);
    let ohErr = "no key";
    if (ok) { const x = ok.x + ok.width / 2, y = ok.y + ok.height / 2; await page.mouse.move(x, y); await page.waitForTimeout(200); ohErr = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? `under the pointer: ${e.tagName} ${[...e.attributes].map((a) => a.name).filter((n) => n.startsWith("data-")).join(" ")}` : "nothing"; }, [x, y]); await page.mouse.down(); await page.mouse.up(); }
    await page.waitForTimeout(600);
    const q4 = await qv();
    const keyIn = await page.evaluate(() => { const b = document.querySelector("[data-qbox-big-model]")?.getBoundingClientRect(), k = document.querySelector("[data-qbox-big-model] [data-locked-overhead]")?.getBoundingClientRect(); return !!b && !!k && k.left >= b.left && k.right <= b.right && k.top >= b.top && k.bottom <= b.bottom; });
    check("6d. Overhead is one key in the big view's corner: from straight above", q4?.shot === "overhead" && q4.rel[1] > Math.hypot(q4.rel[0], q4.rel[2]) * 3 && keyIn, `${JSON.stringify(q4?.rel)} ${q4?.view} keyIn ${keyIn} pressed ${await page.locator("[data-qbox-big-model] [data-locked-overhead]").getAttribute("aria-pressed").catch(() => "gone")} ${ohErr}`);
    await page.keyboard.press("Escape").catch(() => {});

    /* -- job 3: the Rage Bull's steps with the real Rage Bull model standing in -- */
    await page.waitForFunction(() => !!window.__animMapPlace, null, { timeout: 60_000 }).catch(() => {});
    await page.evaluate(() => { localStorage.setItem("polio.movesScreen.v1", "{}"); window.__animMapPlace.panel(true); });
    await page.waitForSelector("[data-panel-slot=animmap] [data-animmap]", { timeout: 120_000 }).catch(() => {});
    await page.waitForFunction(() => !!window.__mapModels, null, { timeout: 60_000 }).catch(() => {});
    if (!bullGlb) check("7. (no Rage Bull .glb: not tried in the Builder)", true, "skipped");
    else {
      await page.locator("[data-animmap-chip='kind:rings']").click();
      await page.locator("[data-animmap-chip='thing:rage-bull']").click();
      await page.waitForSelector("[data-animmap-map=rage-bull] [data-animmap-step]", { timeout: 30_000 }).catch(() => {});
      await page.evaluate(() => window.__mapModels.set([{ id: "creature:rage-bull", name: "Rage Bull", url: "/__test/bull.glb" }]));
      await page.waitForSelector("[data-animmap-moves='rage-bull']", { timeout: 60_000 }).catch(() => {});
      const total = Number((await page.locator("[data-animmap-one]").textContent().catch(() => "1 of 1"))?.match(/of (\d+)/)?.[1] ?? 1);
      let steps = 0, flat = 0, onModel = 0, stuck = 0;
      for (let i = 0; i < total; i++) {
        await page.waitForFunction(() => !document.querySelector("[data-animmap-map=rage-bull] [data-locked-note=loading]"), null, { timeout: 60_000 }).catch(() => {});
        await page.waitForTimeout(500);
        const s = await page.evaluate(() => [...document.querySelectorAll("[data-animmap-map=rage-bull] [data-animmap-step]")].map((e) => ({ flat: !!e.querySelector("[data-animmap-puppet]"), clip: e.querySelector("[data-locked-view]")?.getAttribute("data-locked-clip") ?? "", note: e.querySelector("[data-locked-note]")?.getAttribute("data-locked-note") ?? "" })));
        steps += s.length; flat += s.filter((x) => x.flat).length; onModel += s.filter((x) => x.clip).length; stuck += s.filter((x) => x.note).length;
        await page.locator("[data-animmap-step-anim=next]").click().catch(() => {});
      }
      check("7. with the real Rage Bull model in, each of its steps shows a move (the model's own clip, or its drawing when the file has none) and none is left loading or blank", steps >= 4 && flat + onModel === steps && stuck === 0, `${steps} steps: ${onModel} on the model, ${flat} as drawings, ${stuck} with a note`);
      const moves = await page.evaluate(() => { const m = document.querySelector("[data-animmap-moves='rage-bull']"); return { there: !!m, h: Math.round(m?.getBoundingClientRect().height ?? 0) }; });
      check("7a. the Rage Bull's moves screen stands under its map without breaking", moves.there && errors.length === 0, JSON.stringify(moves));
    }

    /* -- job 2: the sizing box for the model that is already there -- */
    await page.evaluate(() => window.__mapModels.set([{ id: "creature:spider", name: "Spider", url: "/__test/spider.glb" }]));
    await page.locator("[data-animmap-chip='kind:mobs']").click();
    await page.locator("[data-animmap-chip='thing:spider']").click();
    await page.waitForSelector("[data-animmap-moves] [data-size-box-toggle]", { timeout: 60_000 }).catch(() => {});
    await page.locator("[data-animmap-moves] [data-size-box-toggle]").click();
    await page.waitForSelector("[data-size-box-fit]", { timeout: 120_000 }).catch(() => {});
    await page.locator("[data-size-box-fit]").click().catch(() => {});
    await page.waitForTimeout(300);
    const atOwn = await page.locator("[data-size-box-resize]").isDisabled().catch(() => null);
    check("8. with the box at the Spider's own size there is nothing to resize: the key rests", atOwn === true);
    await page.locator("[data-size-box-side=w]").fill("3");
    await page.locator("[data-size-box-side=h]").fill("1.5");
    await page.locator("[data-size-box-side=d]").fill("5");
    const label = await page.locator("[data-size-box-resize]").textContent().catch(() => "");
    const clash = () => page.evaluate(() => { const kids = [...document.querySelectorAll("[data-size-box] > *")].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 1 && r.height > 1); let hit = 0; kids.forEach((a, i) => kids.forEach((b, j) => { if (j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) hit++; })); return hit; });
    check("8a. a changed box offers Resize Spider to this size, every key in the row on its own pixels", /Resize Spider to this size/.test(label ?? "") && (await page.locator("[data-size-box-resize]").isEnabled()) && (await clash()) === 0, `${label} | ${await clash()} pairs share pixels`);
    await page.locator("[data-size-box-resize]").click();
    await page.waitForSelector("[data-size-box-resize-says]", { timeout: 20_000 }).catch(() => {});
    const sent = posts.find((p) => p.path === "/mobmaker/resize");
    const said = await page.locator("[data-size-box-resize-says]").textContent().catch(() => "");
    check("9. the press sends the box and the model to the Helper (for Blender) and says it went", sent?.body?.model === "Spider" && sent.body.id === "creature:spider" && sent.body.size?.w === 3 && sent.body.size.h === 1.5 && sent.body.size.d === 5 && /Spider will be resized to 3 wide × 1\.5 tall × 5 long blocks/.test(said ?? "") && (await page.locator("[data-size-box-resize-says=sent]").count()) === 1, `${JSON.stringify(sent?.body)} | ${said}`);
    check("9a. sent once: the key rests until the box changes, and the row still shares no pixels", (await page.locator("[data-size-box-resize]").isDisabled()) && posts.filter((p) => p.path === "/mobmaker/resize").length === 1 && (await clash()) === 0);
    await page.setViewportSize({ width: 900, height: 950 });
    await page.waitForTimeout(500);
    check("9b. in a narrow window the row wraps and still shares no pixels", (await clash()) === 0, `${await clash()} pairs`);
    await page.locator("[data-size-box-side=w]").fill("4");
    await page.waitForTimeout(200);
    check("9c. a new box can be sent again", (await page.locator("[data-size-box-resize]").isEnabled()) && (await page.locator("[data-size-box-resize-says]").count()) === 0);

    check("10. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
  } catch (e) { check("the Builder run finished", false, String(e?.stack ?? e).slice(0, 600)); }
  await browser.close();
}
const bad = results.filter((r) => !r).length;
console.log(`\n${results.length - bad} of ${results.length} passed`);
process.exit(bad ? 1 : 0);

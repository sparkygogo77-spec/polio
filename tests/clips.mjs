#!/usr/bin/env node
/**
 * 🎬 CLIPS (J, 29 Nov 2026: "I would rather the questions be snippets played from the models themselves of this angle,
 * the pictures are fine though if i really couldnt or didnt need to run the model file viewer").
 *
 *   0. pure: each option's model file is found by the round's title (a .glb before a .blend); the angle comes from
 *      the picture's name (1P, 3P-BACK, SIDE-R, HIGH, strobe = side) with its frame; one clock per round;
 *   1. the Builder: WEBSWING round 3 opened from the rounds, Z1 and Z2 play their model (a canvas, at the side), Z3
 *      with no model file keeps its picture; the full-screen swap plays clips too, and a swap keeps the clock.
 *   2. 🎬 CLIPS2, MOON round 2 as clips (J, 29 Nov: "this is the tyype of question id have to experienceas a video
 *      instead of these images"): the `moon-2c` row in lanes.json plays N1/N2/N3 from moon_r2_n1/2/3.glb in 1st
 *      person, each looping only its flip (the frames in its picture's name), not the 12 s climb before it.
 *
 *   POLIO_TURBO_ROOT=<Pleo> npx next dev --turbopack -p 3263
 *   node tests/clips.mjs http://localhost:3263
 *
 * Covers: src/features/agents/rounds/clips.ts, src/features/agents/rounds/ClipOption.tsx, src/features/agents/RoundSwap.tsx, src/features/models/viewer.ts
 */
import { existsSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { openBoard } from "./lib/board.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3263").replace(/\/$/, "");
const HELPER = "http://127.0.0.1:47821";
const GLB = "../handovers/open/webswing/backup-r2-z-b/webswing_z_z1.glb";
const MOON_DIR = "C:/Users/Josh/Documents/LanternLive/movement/moon";
const results = [];
const check = (name, ok, detail = "") => { results.push(ok === true); console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };

const ROUND = { id: "webswing-3", lane: "webswing", n: 3, title: "🕸 WEBSWING round 3: the web zip. A hop, the line fires. Play: Lanterns, webswing_z_z1 / z2 / z3.", options: [{ key: "Z1", label: "Z1 · High anchor", picture: "handovers/open/webswing/round-3/z1_strobe.png" }, { key: "Z2", label: "Z2 · Level, long", picture: "handovers/open/webswing/round-3/z2_1P_14.png" }, { key: "Z3", label: "Z3 · Low wall", picture: "handovers/open/webswing/round-3/z3_strobe.png", pick: true }] };
const mf = (name, ext = "glb") => ({ name, path: `movement/webswing/${name}.${ext}`, ext, size: 48992, at: Date.now() });
const LIST = { ok: true, blender: true, projects: [{ id: "lanterns", name: "Lanterns", count: 4, groups: [{ name: "webswing", models: [mf("webswing_z_z1", "blend"), mf("webswing_z_z1"), mf("webswing_z_z2"), mf("webswing_z"), mf("webswing_b_b1")] }] }] };

/* ------------------------------------------------------------ 0. pure */
const C = await import("../src/features/agents/rounds/clips.ts").catch((e) => { check("clips.ts loads", false, String(e?.message ?? e).split("\n")[0]); return null; });
if (C) {
  const L = await import("../src/features/agents/lanes.ts");
  const [r] = L.readRounds([ROUND]);
  const files = C.clipFiles(r, LIST);
  check("0: Z1 and Z2 have their model file, Z3 none", files.Z1?.name === "webswing_z_z1" && files.Z2?.name === "webswing_z_z2" && !files.Z3, JSON.stringify(files));
  check("0: a .glb is taken before the .blend of the same name", files.Z1?.ext === "glb" && files.Z1?.path.endsWith(".glb"));
  check("0: no model list, no clips", Object.keys(C.clipFiles(r, null)).length === 0);
  const a = (p) => C.angleOf(p);
  check("0: a strobe is seen from the side", a("x/z1_strobe.png").kind === "aim" && a("x/z1_strobe.png").azimuth === 90 && a("x/z1_strobe.png").polar === 90);
  check("0: 1P and 3P-BACK ride the game cameras, with their frame", a("z3_1P_14.png").kind === "follow" && a("z3_1P_14.png").code === "1P" && a("z3_1P_14.png").frame === 14 && a("z3_3P-BACK_12.png").code === "3P-BACK");
  check("0: SIDE-R and HIGH aim round the model", a("b2_SIDE-R_130.png").azimuth === 90 && a("b2_SIDE-R_130.png").frame === 130 && a("b1_HIGH_43.png").polar < 60);
  check("0: the start is the picture's frame", C.startSeconds(a("z3_1P_25.png"), 24) === 1 && C.startSeconds(a("z1_strobe.png")) === 0);
  check("0: one clock per round", C.roundClock("r", 1000) === 0 && C.roundClock("r", 3500) === 2.5 && C.roundClock("s", 3500) === 0);
}

/* ------------------------------------------------------------ 2. pure: the moon round */
const MOON = JSON.parse(readFileSync("../handovers/lanes.json", "utf8")).iterations.find((r) => r.id === "moon-2c");
const mm = (name, ext = "glb") => ({ name, path: `movement/moon/${name}.${ext}`, ext, size: 18838760, at: Date.now() });
const MOON_LIST = { ok: true, blender: true, projects: [{ id: "lanterns", name: "Lanterns", count: 4, groups: [{ name: "moon", models: [mm("moon_r2", "blend"), mm("moon_r2_n1"), mm("moon_r2_n2"), mm("moon_r2_n3"), mm("moon_r1_m1")] }] }] };
check("2: lanes.json has the moon-2c round, lane moon, N1/N2/N3", MOON?.lane === "moon" && MOON.options.map((o) => o.key).join() === "N1,N2,N3", MOON?.id);
if (C && MOON) {
  const L = await import("../src/features/agents/lanes.ts");
  const [r] = L.readRounds([MOON]);
  const files = C.clipFiles(r, MOON_LIST);
  check("2: N1, N2, N3 play moon_r2_n1, _n2, _n3 (not the whole .blend)", files.N1?.name === "moon_r2_n1" && files.N2?.name === "moon_r2_n2" && files.N3?.name === "moon_r2_n3", JSON.stringify(Object.values(files).map((f) => f.name)));
  const angles = MOON.options.map((o) => C.angleOf(o.picture));
  check("2: every option rides the 1st person camera, with a stretch to loop", angles.every((a) => a.kind === "follow" && a.code === "1P" && a.loop && a.loop.to > a.loop.from), JSON.stringify(angles));
  const n1 = angles[0].loop;
  check("2: the stretch is N1's flip (from before the pull at 12.9 s to the end, 16.9 s)", n1.from <= 12.912 * 24 && n1.to >= 14.652 * 24 && n1.to <= 406, JSON.stringify(n1));
  const xs = [0, 1, 3.3, 5, 9.99, 40].map((t) => C.loopSeconds(n1, t));
  check("2: on the round's clock the stretch goes round and round inside its frames", xs.every((x) => x >= (n1.from - 1) / 24 - 1e-9 && x <= n1.to / 24 + 1e-9) && xs[0] === (n1.from - 1) / 24, xs.map((x) => x.toFixed(2)).join(" "));
  check("2: a picture with one frame still has no stretch", !C.angleOf("z3_1P_14.png").loop);
}

/* ------------------------------------------------------------ 1. the Builder */
const exe = [process.env.PW_CHROMIUM, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((p) => p && existsSync(p));
const live = await fetch(BASE, { method: "HEAD" }).then(() => true, () => false);
if (!live || !existsSync(GLB)) check("1: a Builder and the model file to play", false, `${BASE} ${live ? "up" : "down"}, ${GLB} ${existsSync(GLB) ? "there" : "missing"}`);
else {
  const glb = readFileSync(GLB);
  const browser = await chromium.launch({ headless: true, ...(exe ? { executablePath: exe } : {}), args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const errors = [];
  try {
    const ago = (m) => new Date(Date.now() - m * 60_000).toISOString();
    const uid = (k) => `local_${String(k).padStart(8, "0")}-0000-4000-8000-000000000000`;
    const row = (k, name, extra = {}) => ({ id: uid(k), name, lane: name.toLowerCase(), state: "work", kind: "lane", lastSeen: ago(k), turns: 1, ...extra });
    const C15 = row(15, "Coordinator 15", { kind: "coordinator", lane: "coordinator-15", code: "C15", messages: [{ at: ago(3), text: "A round is up." }] });
    const WEB = row(31, "Webswing", { code: "WEBSWING", runBy: C15.id, area: "Builder" });
    const MOONC = row(32, "Moon", { code: "MOON", runBy: C15.id, area: "Lanterns" });
    const FEED = { decisions: [], iterations: [ROUND, ...(MOON ? [MOON] : [])], merges: [], checks: [], coordinators: [{ id: "c", name: "Coordinator", chats: [C15, WEB, MOONC] }] };
    let moonMode = false;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#335"/></svg>`;
    const origin = new URL(BASE).origin;
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    const pic = (r) => r.fulfill({ status: 200, contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg });
    await ctx.route(`${HELPER}/**`, (r) => {
      const u = new URL(r.request().url()), method = r.request().method();
      const cors = { "access-control-allow-origin": origin, vary: "Origin" };
      const json = (body) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
      if (method === "OPTIONS") return r.fulfill({ status: 204, headers: { ...cors, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type" }, body: "" });
      if (u.pathname.startsWith("/lanes/file/")) return pic(r);
      if (u.pathname === "/projects/models") return json(moonMode ? MOON_LIST : LIST);
      if (u.pathname === "/projects/model") {
        const moon = /moon_r2_n\d/.exec(u.searchParams.get("path") ?? "");
        const body = moon && existsSync(`${MOON_DIR}/${moon[0]}.glb`) ? readFileSync(`${MOON_DIR}/${moon[0]}.glb`) : glb;
        return r.fulfill({ status: 200, contentType: "model/gltf-binary", headers: cors, body });
      }
      if (u.pathname === "/health") return json({ helper: true, paired: true });
      if (u.pathname === "/lanes/pc") return json({ ok: true, at: Date.now(), memTotal: 0, owners: [] });
      if (u.pathname === "/lanes") return json({ feed: FEED, beats: [], now: Date.now() });
      if (method === "POST") return json({ ok: true, at: Date.now() });
      return r.fulfill({ status: 404, headers: cors, body: "" });
    });
    await ctx.route("**/api/lanes/file/**", pic);
    await ctx.route("**/api/lanes", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ feed: FEED, beats: [], now: Date.now() }) }));
    await ctx.addInitScript(() => { try { localStorage.setItem("polio.helper.seen", "1"); localStorage.removeItem("polio.manager.swapFirst"); } catch {} });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(60_000);
    await openBoard(page, BASE, "solface");
    /* How a round opens today (29 Nov): the chat's card in the panel's column → its cube → the look stack → the
       round shows on the board stage (round-view4.mjs F1 does the same). */
    await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
    await page.locator("[data-agents-key]").click();
    const L = "[data-agents-left]";
    await page.waitForSelector(`${L} [data-manager-column-body]`, { timeout: 30_000 });
    await page.waitForTimeout(800);
    await page.locator(`${L} [data-manager-pane]`).filter({ hasText: "WEBSWING" }).locator("[data-manager-cube]").first().evaluate((e) => e.click()).catch(() => {});
    await page.waitForSelector(`${L} [data-look-stack]`, { timeout: 10_000 }).catch(() => {});
    await page.locator(`${L} [data-look-frame]`).first().hover().catch(() => {});
    const opened = await page.waitForSelector('[data-manager-slide="webswing-3"]', { timeout: 15_000 }).then(() => true, () => false);
    check("1: the round opens from WEBSWING's cube", opened, await page.evaluate(() => [...document.querySelectorAll("[data-manager-slide],[data-look-stack],[data-manager-cube]")].map((e) => e.getAttribute("data-manager-slide") ?? e.getAttribute("data-manager-cube") ?? "look").join(",")));
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/1-round-open.png` }).catch(() => {});
    await page.waitForFunction(() => document.querySelectorAll('[data-clip-option][data-clip-state="playing"]').length >= 2, null, { timeout: 30_000 }).catch(() => {});
    const grid = await page.evaluate(() => ({
      clips: [...document.querySelectorAll("[data-clip-option]")].map((e) => ({ k: e.getAttribute("data-clip-option"), s: e.getAttribute("data-clip-state"), a: e.getAttribute("data-clip-angle"), canvas: !!e.querySelector("canvas[data-model-canvas]") })),
      pics: [...document.querySelectorAll("[data-manager-slide-picture]")].map((e) => e.getAttribute("data-manager-slide-picture")),
    }));
    const z1 = grid.clips.find((c) => c.k === "Z1"), z2 = grid.clips.find((c) => c.k === "Z2");
    check("1: Z1 plays from its model, at the side", z1?.s === "playing" && z1.canvas && z1.a === "side", JSON.stringify(grid));
    check("1: Z2 plays from its model, in 1st person (its picture's angle)", z2?.s === "playing" && z2.a === "1P");
    check("1: Z3 has no model file and keeps its picture", grid.pics.includes("Z3") && !grid.clips.some((c) => c.k === "Z3"));
    /* the clip moves: two looks a moment apart differ */
    const shot = () => page.locator('[data-clip-option="Z1"]').screenshot().catch(() => null);
    const s1 = await shot(); await page.waitForTimeout(500); const s2 = await shot();
    check("1: the clip is moving", !!s1 && !!s2 && !s1.equals(s2));
    /* full screen: the swap plays clips too */
    await page.locator('[data-round-open="Z1"]').click().catch(() => {});
    await page.waitForFunction(() => document.querySelectorAll('[data-swap-clip][data-clip-state="playing"]').length >= 2, null, { timeout: 30_000 }).catch(() => {});
    const swap = await page.evaluate(() => [...document.querySelectorAll("[data-swap-clip]")].map((e) => `${e.getAttribute("data-swap-clip")}:${e.getAttribute("data-clip-state")}:${e.getAttribute("data-on")}`));
    check("1: the full-screen swap plays Z1 and Z2 as clips, Z1 in view", swap.includes("Z1:playing:1") && swap.includes("Z2:playing:0"), swap.join(" "));
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(200);
    const on = await page.evaluate(() => document.querySelector('[data-swap-clip][data-on="1"]')?.getAttribute("data-swap-clip"));
    check("1: → swaps to Z2's clip at once", on === "Z2", String(on));

    /* ---------- 2. the moon round, in the Builder ---------- */
    await page.keyboard.press("Escape").catch(() => {});
    if (!MOON || !existsSync(`${MOON_DIR}/moon_r2_n1.glb`)) check("2: the moon files to play", false, MOON_DIR);
    else {
      moonMode = true;
      await page.reload();
      await page.locator("[data-agents-key]").waitFor({ timeout: 30_000 });
      if (!(await page.locator(`${L} [data-manager-column-body]`).count())) await page.locator("[data-agents-key]").click();
      await page.waitForSelector(`${L} [data-manager-column-body]`, { timeout: 30_000 });
      await page.waitForTimeout(800);
      await page.locator(`${L} [data-manager-pane]`).filter({ hasText: "MOON" }).locator("[data-manager-cube]").first().evaluate((e) => e.click()).catch(() => {});
      await page.waitForSelector(`${L} [data-look-stack]`, { timeout: 10_000 }).catch(() => {});
      await page.locator(`${L} [data-look-frame]`).first().hover().catch(() => {});
      const mOpen = await page.waitForSelector('[data-manager-slide="moon-2c"]', { timeout: 15_000 }).then(() => true, () => false);
      check("2: the moon round opens from MOON's cube", mOpen);
      await page.waitForFunction(() => document.querySelectorAll('[data-clip-option][data-clip-state="playing"]').length >= 3, null, { timeout: 120_000 }).catch(() => {});
      const m = await page.evaluate(() => [...document.querySelectorAll("[data-clip-option]")].map((e) => `${e.getAttribute("data-clip-option")}:${e.getAttribute("data-clip-state")}:${e.getAttribute("data-clip-angle")}:${e.getAttribute("data-clip-loop")}:${e.getAttribute("data-clip-file")}`));
      check("2: N1, N2, N3 each play their take in 1st person, looping their flip", ["N1", "N2", "N3"].every((k) => m.some((x) => { const [key, st, ang, loop, file] = x.split(":"); return key === k && st === "playing" && ang === "1P" && /^[0-9]+-[0-9]+$/.test(loop) && file === `moon_r2_${k.toLowerCase()}`; })), m.join(" "));
      const mshot = () => page.locator('[data-clip-option="N1"]').screenshot().catch(() => null);
      const a1 = await mshot(); await page.waitForTimeout(700); const a2 = await mshot();
      check("2: the moon clip is moving", !!a1 && !!a2 && !a1.equals(a2));
      if (process.env.SHOT) { await page.screenshot({ path: `${process.env.SHOT}/2-moon-round.png` }).catch(() => {}); await page.waitForTimeout(1500); await page.screenshot({ path: `${process.env.SHOT}/2-moon-round-later.png` }).catch(() => {}); }
    }
    check("1: no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
  } finally { await browser.close(); }
}

const failed = results.filter((x) => !x).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);

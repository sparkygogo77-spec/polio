#!/usr/bin/env node
/**
 * 🏠 HOMEHUB2 (J, 10 Dec 2026): Focus's keys and the Outside models keys in the top bar; the animation map plays a model's moves in 3D, each from its best angle, camera locked to the body, with Overhead, a drag to turn, the sizing box and the first-person frame.
 *
 *   node --import ../shared/pw-args.mjs tests/homehub2.mjs http://localhost:3287
 *
 * Checks only this branch has. No browser: the shot per move, the first-person views, the sizing box's words
 * (`hub/stage/moveShots.ts`). The Builder (the stand-in Helper of header-lib, a real creature .glb from this PC served
 * under a test address): the Focus row is out of the C-Panel and its keys stand after the build cycle, the Outside
 * models keys before it, nothing sharing pixels; a model's moves each in a square with its shot, the camera keeping
 * one offset from the body while it plays; Overhead; a drag turns it and a double-click puts it back; the hollow box;
 * the first-person frame at 105° with the hand at the game's 70°, and Quake Pro's 110° on a press.
 */
import fs from "node:fs";
import { checker, open } from "./header-lib.mjs";
import { FP_FRAME_FOV, FP_VIEWS, OVERHEAD, QUAKE_PRO, boxPrompt, boxWords, clampSide, shotDir, shotDistance, shotFor, turned } from "../src/features/hub/stage/moveShots.ts";

const BASE = (process.argv[2] ?? "http://localhost:3287").replace(/\/$/, "");
const GLB = ["croc/croc_r1_t1.glb", "croc/croc_a100.glb", "theropods/theropod_t3_stalker.glb"].map((f) => `C:/Users/Josh/Documents/LanternLive/creatures/${f}`).find((f) => fs.existsSync(f)) ?? null;
const { check, done } = checker();

/* ---- no browser ---- */
const ids = ["croc_walk", "croc_run", "croc_bite", "theropod_claw_swipe", "croc_death_roll", "godzilla_heavy_stomp", "croc_threat_rear", "croc_idle", "odd_thing"].map((c) => shotFor(c).id);
check("1. each kind of move has its own shot: a walk, a run, a bite, a swing, a death, a stomp, a roar, an idle", ids.join(" ") === "walk run bite swing fall stomp roar idle quarter", ids.join(" "));
const walk = shotFor("croc_walk"), bite = shotFor("croc_bite");
/* 🦕 MODELFLOOR (J, 11 Dec: "i want to see the front of the mob usually these are unnecessary behind it"): a walk is seen from its front quarter now, not its side. */
check("1a. a walk is seen from its front quarter, a bite low and close at the head", walk.az > 25 && walk.az <= 45 && walk.aim === "body" && bite.el < 8 && bite.aim === "head" && bite.fill > walk.fill, JSON.stringify({ walk, bite }));
const d0 = shotDir(0, 0, 0, 1), d90 = shotDir(90, 0, 0, 1), up = shotDir(OVERHEAD.az, OVERHEAD.el, 0, 1);
check("1b. the shot's direction: 0° is in front, 90° at its side, Overhead above", Math.abs(d0[2] - 1) < 1e-6 && Math.abs(Math.abs(d90[0]) - 1) < 1e-6 && Math.abs(d90[2]) < 1e-6 && up[1] > 0.99, JSON.stringify({ d0, d90, up }));
check("1c. a drag never takes the camera under the floor or past straight down", turned(walk, { az: 400, el: 500 }).el === 89 && turned(walk, { az: 0, el: -500 }).el === -10);
check("1d. the camera stands further back for a wider reach", shotDistance(2, 30, 0.8) > shotDistance(1, 30, 0.8) && shotDistance(1, 30, 0.8) > 1 / Math.sin(Math.PI / 12));
check("2. the first-person frame is 5° under Quake Pro, and Quake Pro is one press away", QUAKE_PRO === 110 && FP_FRAME_FOV === 105 && FP_VIEWS.map((v) => v.fov).join() === "105,110");
check("3. the sizing box: sides in quarter blocks, said in blocks, and it starts a new model's prompt", clampSide(2.13) === 2.25 && clampSide(-4) === 0.25 && boxWords({ w: 2, h: 1.5, d: 4 }) === "2 wide × 1.5 tall × 4 long blocks" && /2 wide × 1.5 tall × 4 long blocks/.test(boxPrompt({ w: 2, h: 1.5, d: 4 }, "Croc")) && /Croc/.test(boxPrompt({ w: 2, h: 1.5, d: 4 }, "Croc")));

/* ---- the Builder ---- */
const { page, errors, close } = await open(BASE);
const boxes = (sels) => page.evaluate((sels) => sels.map(([n, s]) => { const e = [...document.querySelectorAll(s)].find((x) => x.getBoundingClientRect().width > 0); if (!e) return [n, null]; const r = e.getBoundingClientRect(); return [n, [r.left, r.top, r.right, r.bottom]]; }), sels);
const clash = (list) => { const hit = []; list.forEach(([an, a], i) => list.forEach(([bn, b], j) => { if (j > i && a && b && a[0] < b[2] - 1 && b[0] < a[2] - 1 && a[1] < b[3] - 1 && b[1] < a[3] - 1) hit.push(`${an}×${bn}`); })); return hit; };
try {
  /* The Outside models keys need the Helper's /ext: the stand-in answers with no agents (＋ Models and Nano Banana stay). */
  await page.route("http://127.0.0.1:47821/ext", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ agents: [], briefs: [] }) }));
  if (GLB) await page.route("**/__test/creature.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: fs.readFileSync(GLB) }));

  /* -- job 1: the header -- */
  const ids = await page.evaluate(() => { try { return (JSON.parse(localStorage.getItem("builder.builds") ?? "{}").state?.projects ?? []).map((p) => p.id); } catch { return []; } });
  await page.evaluate((b) => window.__cpanelOpened.set([{ build: b, piece: "p-new", name: "Manager slides", at: Date.now() }]), ids[0]);
  await page.waitForSelector("[data-head-slot=after] [data-focus-cycler]", { timeout: 20_000 }).catch(() => {});
  const head = await page.evaluate(() => ({
    after: document.querySelectorAll("[data-head-slot=after] [data-focus-cycler]").length,
    inPanel: document.querySelectorAll("[data-agents-left] [data-focus-cycler]").length,
    keys: ["[data-cpanel-cycler-name]", "[data-focus-press]", "[data-cpanel-cycler-close]"].map((s) => document.querySelectorAll(`[data-head-slot=after] ${s}`).length).join(""),
    name: document.querySelector("[data-head-slot=after] [data-focus-name]")?.textContent ?? "",
    close: document.querySelector("[data-head-slot=after] [data-cpanel-cycler-close]")?.getAttribute("aria-label") ?? "",
    buildName: [...document.querySelectorAll("[data-site-build]")].filter((e) => e.getBoundingClientRect().width > 0).length,
  }));
  check("4. the Focus row is gone from the C-Panel: its three keys stand in the top bar, after the build cycle", head.after === 1 && head.inPanel === 0 && head.keys === "111" && head.name === "Manager slides" && head.close === "Close Manager slides", JSON.stringify(head));
  check("4a. with Focus's card there, the build's own name is not said a second time", head.buildName === 0, `visible build names: ${head.buildName}`);
  await page.waitForSelector("[data-head-slot=before] [data-ext-dock]", { timeout: 30_000 }).catch(() => {});
  const dock = await page.evaluate(() => ({ before: document.querySelectorAll("[data-head-slot=before] [data-ext-dock]").length, all: document.querySelectorAll("[data-ext-dock]").length, door: document.querySelectorAll("[data-head-slot=before] [data-ext-door-chip]").length, nano: document.querySelectorAll("[data-head-slot=before] [data-ext-nano-chip]").length, order: [...document.querySelectorAll("[data-site-head] > *")].map((e) => e.getAttribute("data-head-slot") ?? (e.hasAttribute("data-build-cycle") ? "cycle" : e.hasAttribute("data-kind-hop") ? "hop" : "?")).join(" ") }));
  check("5. the two Outside models keys (＋ Models, Nano Banana) stand in the top bar, before the build cycle", dock.before === 1 && dock.all === 1 && dock.door === 1 && dock.nano === 1 && dock.order.startsWith("before cycle after"), JSON.stringify(dock));
  for (const w of [1500, 1100]) {
    await page.setViewportSize({ width: w, height: 950 }); await page.waitForTimeout(400);
    const bad = clash(await boxes([["＋ Models", "[data-head-slot=before] [data-ext-door-chip]"], ["Nano Banana", "[data-head-slot=before] [data-ext-nano-chip]"], ["previous build", "[data-cycle-prev]"], ["next build", "[data-cycle-next]"], ["Focus card", "[data-head-slot=after] [data-cpanel-cycler-name]"], ["Focus press", "[data-head-slot=after] [data-focus-press]"], ["Close", "[data-head-slot=after] [data-cpanel-cycler-close]"], ["hop", "[data-kind-hop]"], ["pages", "[data-page-strip]"]]));
    check(`5a. at ${w}px no two of those keys share pixels`, bad.length === 0, bad.join(" "));
  }
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.locator("[data-head-slot=after] [data-cpanel-cycler-name]").click();
  const listed = await page.waitForSelector("[data-cpanel-cycler-list]", { timeout: 5000 }).then(() => true).catch(() => false);
  check("5b. Focus's card still opens its list from up there", listed);
  await page.keyboard.press("Escape");

  /* -- jobs 2 and 3: the map in the C-Panel, a creature stood in -- */
  if (!GLB) check("6. (no creature .glb on this PC: the 3D checks are not tried)", true, "skipped");
  else {
    await page.evaluate(() => { localStorage.setItem("polio.movesScreen.v1", "{}"); window.__animMapPlace.panel(true); });
    await page.waitForSelector("[data-panel-slot=animmap] [data-animmap]", { timeout: 120_000 }).catch(() => {});
    await page.waitForFunction(() => !!window.__mapModels, null, { timeout: 60_000 }).catch(() => {});
    await page.evaluate(() => window.__mapModels.set([{ id: "creature:croc", name: "Croc", url: "/__test/creature.glb" }]));
    await page.locator("[data-animmap-chip='kind:mobs']").click();
    await page.locator("[data-animmap-chip='thing:model:croc']").click();
    await page.waitForSelector("[data-animmap-moves] [data-move-cell]", { timeout: 120_000 }).catch(() => {});
    await page.waitForFunction(() => { const c = window.__moveGrid?.cells() ?? []; return c.length > 0 && c.filter((x) => x.frames > 2).length >= Math.min(2, c.length); }, null, { timeout: 180_000 }).catch(() => {});
    const cells = await page.evaluate(() => window.__moveGrid?.cells() ?? []);
    const dom = await page.evaluate(() => [...document.querySelectorAll("[data-move-cell]")].map((e) => ({ clip: e.getAttribute("data-move-cell"), shot: e.getAttribute("data-shot"), name: e.querySelector("[data-move-name]")?.textContent, words: e.querySelector("[data-move-shot]")?.textContent })));
    check("6. a creature with no drawn map plays every move on its model, one square each, named", cells.length >= 2 && dom.length === cells.length && dom.every((d) => d.name && d.words), `${cells.length} moves: ${dom.map((d) => `${d.name}=${d.shot}`).join(", ")} | ${await page.evaluate(() => JSON.stringify({ map: document.querySelector("[data-animmap]")?.getAttribute("data-animmap-mode") ?? null, grid: document.querySelector("[data-move-grid]")?.getAttribute("data-move-grid") ?? null, chips: [...document.querySelectorAll("[data-animmap-chip]")].map((e) => e.getAttribute("data-animmap-chip")).join(",") }))}`);
    const kinds = new Set(dom.map((d) => d.shot));
    check("6a. the moves do not all share one camera: each kind has its own shot", kinds.size >= 2 && dom.every((d) => d.shot === shotFor(d.clip).id), [...kinds].join(", "));
    const drawn = await page.evaluate(() => { const c = document.querySelector("[data-move-canvas][data-drawn]"); if (!c) return 0; const g = c.getContext("2d"); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4 * 97) if (d[i] > 0) n++; return n; });
    check("6b. the model is drawn in its square", drawn > 20, `${drawn} sampled pixels drawn`);

    /* locked: over a second and a half of the move, the camera keeps one offset from the body */
    const moving = cells.find((c) => /walk|run/.test(c.clip)) ?? cells[0];
    const at = async () => (await page.evaluate(() => window.__moveGrid?.cells() ?? [])).find((c) => c.clip === moving?.clip) ?? { rel: [0, 0, 0], centre: [0, 0], frames: 0, dist: 1, turn: { az: 0, el: 0 }, box: "", shot: "" };
    /* A square off screen rests: bring the one being read into view first. */
    const see = async (ms = 900) => { await page.locator(`[data-move-canvas="${moving.clip}"]`).scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(ms); };
    await see();
    const a = await at(); await page.waitForTimeout(2500); const b = await at();
    const drift = Math.hypot(a.rel[0] - b.rel[0], a.rel[1] - b.rel[1], a.rel[2] - b.rel[2]);
    check("7. the camera is locked to the body while the move plays (same offset, frames going by)", b.frames > a.frames && drift < 0.005, `${moving.clip}: frames ${a.frames}→${b.frames}, offset drift ${drift.toFixed(4)}, body moved ${Math.hypot(a.centre[0] - b.centre[0], a.centre[1] - b.centre[1]).toFixed(3)}`);

    await page.locator("[data-animmap-moves] [data-moves-view=overhead]").click();
    await see(1500);
    const over = await at();
    check("8. Overhead: one press and every move is seen from straight above", over.shot === "overhead" && over.rel[1] / over.dist > 0.98 && (await page.locator('[data-move-cell][data-shot="overhead"]').count()) === cells.length, JSON.stringify({ rel: over.rel, dist: over.dist }));
    await page.locator("[data-animmap-moves] [data-moves-view=best]").click();
    await page.waitForTimeout(600);

    const cv = page.locator(`[data-move-canvas="${moving.clip}"]`);
    await cv.scrollIntoViewIfNeeded();
    const r = await cv.boundingBox();
    await see(1500);
    const before = await at();
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down(); await page.mouse.move(r.x + r.width / 2 + 60, r.y + r.height / 2, { steps: 6 }); await page.mouse.up();
    await see(1500);
    const turnedTo = await at();
    await cv.dblclick();
    await see(1500);
    const backTo = await at();
    check("9. a drag on a square turns its model (same distance), a double-click puts the shot back", Math.abs(turnedTo.turn.az) > 20 && Math.abs(turnedTo.dist - before.dist) < 0.01 && Math.hypot(turnedTo.rel[0] - before.rel[0], turnedTo.rel[2] - before.rel[2]) > 0.05 && backTo.turn.az === 0 && Math.hypot(backTo.rel[0] - before.rel[0], backTo.rel[2] - before.rel[2]) < 0.01, JSON.stringify({ az: turnedTo.turn.az, before: before.rel, turned: turnedTo.rel, back: backTo.rel }));

    await page.locator("[data-animmap-moves] [data-size-box-toggle]").click();
    await page.waitForSelector("[data-size-box]", { timeout: 5000 }).catch(() => {});
    await see(1500);
    const boxed = await at();
    const words = await page.locator("[data-size-box-words]").textContent().catch(() => "");
    await page.locator("[data-size-box-side=h]").fill("3");
    await see(1500);
    const taller = await at();
    const fit = await page.locator("[data-size-box-fit]").count();
    check("10. the sizing box: a hollow box round the model, in blocks, that follows the numbers", boxed.box === "2x2x4" && /2 wide × 2 tall × 4 long blocks/.test(words ?? "") && taller.box === "2x3x4" && fit === 1 && (await page.locator("[data-size-box-ask]").count()) === 1, JSON.stringify({ box: boxed.box, words, taller: taller.box, fit }));
    const bad = clash(await boxes([["title", "[data-moves-head] span"], ["Best angles", "[data-moves-view=best]"], ["Overhead", "[data-moves-view=overhead]"], ["Sizing box", "[data-size-box-toggle]"], ["box sides", "[data-size-box-side=w]"], ["box words", "[data-size-box-words]"], ["first square", "[data-move-cell]"]]));
    check("10a. the screen's keys and squares each keep their own pixels", bad.length === 0, bad.join(" "));

    /* -- the first-person frame, on the Green ring's charging -- */
    await page.locator("[data-animmap-chip='kind:rings']").click();
    await page.locator("[data-animmap-chip='thing:green-ring']").click().catch(() => {});
    await page.waitForSelector("[data-fp-frame] [data-drawn]", { timeout: 120_000 }).catch(() => {});
    const fp1 = await page.evaluate(() => { const f = document.querySelector("[data-fp-frame]"); const h = f?.querySelector("[data-world-fov]"); return f ? { take: f.getAttribute("data-fp-frame"), world: h?.getAttribute("data-world-fov"), hand: h?.getAttribute("data-hand-fov"), canvas: !!f.querySelector("canvas") } : null; });
    await page.locator("[data-fp-fov='110']").click().catch(() => {});
    await page.waitForTimeout(700);
    const fp2 = await page.evaluate(() => { const h = document.querySelector("[data-fp-frame] [data-world-fov]"); return { world: h?.getAttribute("data-world-fov"), hand: h?.getAttribute("data-hand-fov") }; });
    check("11. a first-person animation has its frame from your eyes: the world at 105°, the arm at the game's 70° hand view", !!fp1 && fp1.canvas && fp1.world === "105" && fp1.hand === "70" && /^lantern-charge\//.test(fp1.take ?? ""), JSON.stringify(fp1));
    check("11a. Quake Pro is one press: the world widens to 110°, the arm stays as the game draws it", fp2.world === "110" && fp2.hand === "70", JSON.stringify(fp2));
  }
  check("12. no page errors", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await close();
}
done();

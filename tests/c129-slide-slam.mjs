// node --import ./tests/lib/ts-resolve.mjs tests/c129-slide-slam.mjs            the rules, no server
// BASE=http://localhost:3934 MOB=<a creature .glb> SHOTS=<folder> node --import ./tests/lib/ts-resolve.mjs tests/c129-slide-slam.mjs   and the real sandbox
// Covers: src/features/play/powerSlam.ts, src/features/play/modPhysics.ts, src/features/play/ModPhysicsPanel.tsx, src/features/playtest/physics.ts
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import { Group, Scene, Vector3 } from "three";
import { Player } from "../src/features/world/player.ts";
import { FROST, GROUND, SLIDE, bindModPhysics, slideSpeedDefaults, slideTier, stepTitanfallSlide, useModPhysics } from "../src/features/play/modPhysics.ts";
import { computeSlamCrater, usePowerSlam } from "../src/features/play/powerSlam.ts";

const tick = .05, near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} expected ${b}`);
const store = useModPhysics.getState;

/* ── the slides ── */
assert.equal(store().frostWalker, false, "Frost Walker boots start off");
assert.equal(slideTier(store()), GROUND);
assert.equal(slideTier({ ...store(), frostWalker: true }), FROST);
const flat = { heightAt: () => 0, waterAt: () => null };
function slideRun(frost, ticks, world = flat) {
  store().update({ frostWalker: frost });
  const p = new Player(); p.setMode("walk"); p.place(0, 1.62, 0);
  p.held.add("KeyW").add("ControlLeft");
  for (let i = 0; i < 30; i++) p.step(tick, world);
  p.held.add("ShiftLeft");
  const speeds = [];
  for (let i = 0; i < ticks; i++) { p.step(tick, world); speeds.push(p.body.slide?.state === "slide" ? p.body.slide.speed * 20 : 0); }
  return { p, speeds };
}
const ground = slideRun(false, 60).speeds, frost = slideRun(true, 60).speeds;
const ran = s => s.filter(Boolean).length;
near(ground[0], .286 * 1.15 * 20, .15);
near(frost[0], .286 * 1.3 * 20, .15);
assert.ok(ground[0] > 5.7, "the normal slide still starts faster than a sprint");
assert.ok(ran(ground) >= 17 && ran(ground) <= 22, `it runs out by itself in about a second (${ran(ground)} ticks)`);
assert.ok(ran(frost) > 50, `Frost Walker glides on for nearly 3 s (${ran(frost)} ticks)`);
// Downhill: the boots gain, the normal slide never does.
const input = { sprint: true, crouch: true, grounded: true, speed: .3 };
const down = tier => stepTitanfallSlide({ state: "slide", speed: .3, carry: 0 }, input, -.5, tick, tier).speed;
near(down(FROST), .3 * .98 + .04); assert.ok(down(FROST) > .3);
assert.ok(down(GROUND) <= .3);
near(stepTitanfallSlide({ state: "slide", speed: .8, carry: 0 }, input, 0, tick, GROUND).speed, .8 * .88);
near(stepTitanfallSlide({ state: "slide", speed: .3, carry: 0 }, { ...input, jump: true }, 0, tick, GROUND).speed, .3);
near(stepTitanfallSlide(null, { ...input, rested: false }, 0, tick, GROUND).speed, .3);
// Sliders scale the push and the caps; they are kept, and reset leaves the switch alone.
store().update({ slideSpeed: 9, frostSlideSpeed: 99, frostWalker: false });
near(slideRun(false, 1).speeds[0], 9, .2);
assert.equal(store().frostSlideSpeed, 16);
store().update({ frostWalker: true });
store().resetSlideSpeeds();
assert.deepEqual([store().slideSpeed, store().frostSlideSpeed, store().frostWalker], [slideSpeedDefaults.slideSpeed, slideSpeedDefaults.frostSlideSpeed, true]);
store().update({ frostWalker: false });

/* ── the slam ── */
const plan = computeSlamCrater([.5, 1, .5], 3, true, (_, y) => y <= 0);
assert.equal(plan.cells.length, 48, "7×7 less the block you stand on");
assert.ok(plan.cells.every(c => c.at[1] === 0 && c.cleared > c.lit));

function arena() {
  const gone = new Set(), mob = { root: new Group(), base: new Vector3(3, 1, 0), pace: 1, status: { dead: false } };
  const world = { heightAt: () => 1, waterAt: () => null, solid: (x, y, z) => y < 1 && !gone.has([x, y, z].map(Math.floor).join()) };
  const edits = { drops: [], index() {}, world: w => w, solid: (w, x, y, z) => w.solid(x + .5, y + .5, z + .5), stats: {}, dropCrater: (_, at) => { gone.add(at.join()); return 1; } };
  const kit = { edits, gun: { debris: { pieces: [] }, live: [] }, doom: { shots: [] } };
  const st = { guests: [mob], loose: [], scene: new Scene(), groundAt: () => 1, root: null, mainIsScenery: () => false, playKit: () => kit, oneWorld: () => world, loop: { running: true } };
  const p = new Player(); p.setMode("fly"); p.place(.5, 14, .5, 0, -1.2);
  const bound = bindModPhysics(st, p);
  const run = (n, h = 1 / 60) => { for (let i = 0; i < n; i++) p.step(h, world); };
  return { gone, mob, p, st, bound, run };
}
const a = arena();
a.p.held.add("ShiftLeft").add("ControlLeft");
let kind = "", threw = 0;
for (let i = 0; i < 120; i++) { a.run(1); kind ||= a.p.body.landing?.kind ?? ""; threw = Math.max(threw, a.mob.base.y - 1); }
assert.equal(kind, "slam"); assert.equal(a.p.mode, "walk");
assert.equal(a.gone.size, 48); assert.ok(threw > 1, `mob thrown ${threw} up`); assert.ok(a.mob.base.x > 5, "and away");
a.run(300); assert.equal(a.gone.size, 48, "one slam, one crater");
assert.equal(a.st.scene.children.length, 0, "the ring and the blocks are cleared away");
a.bound.dispose();

const b = arena();
b.p.held.add("ShiftLeft"); b.run(120);
assert.equal(b.p.mode, "fly"); assert.equal(b.gone.size, 0);
assert.match(usePowerSlam.getState().note, /Too slow/);
b.bound.dispose(); assert.equal(usePowerSlam.getState().note, "");
// Told it is too slow, holding Ctrl in that same dive still slams.
const late = arena(); late.p.held.add("ShiftLeft");
for (let i = 0; i < 120 && !/Too slow/.test(usePowerSlam.getState().note); i++) late.run(1);
late.p.held.add("ControlLeft"); late.run(120);
assert.equal(late.gone.size, 48); assert.equal(usePowerSlam.getState().note, "");
late.bound.dispose();
const g = arena(); g.p.pitch = 0;
g.p.held.add("ShiftLeft"); g.run(120);
assert.equal(usePowerSlam.getState().note, "", "coming down to land is not nagged");
g.bound.dispose();

// A super jump slams on landing, deeper charge, wider hole. A drop too short to slam says so.
const dug = [.6, 2.5].map(charge => {
  const c = arena(); c.p.setMode("walk"); c.p.place(.5, 2.62, .5); c.run(10);
  c.p.held.add("ShiftLeft"); c.run(Math.round(charge * 60)); c.p.held.add("Space"); c.run(4); c.p.held.clear();
  let landed = false; for (let i = 0; i < 400; i++) { c.run(1); landed ||= !!c.p.body.landing?.power; }
  assert.ok(landed); assert.ok(c.mob.base.x > 4, "it throws the mob too");
  c.bound.dispose();
  return c.gone.size;
});
assert.ok(dug[0] > 0 && dug[1] > dug[0], `${dug}`);
const low = arena(); low.p.setMode("walk"); low.p.place(.5, 5.12, .5, 0, -1.2);
low.p.held.add("ShiftLeft"); low.run(120);
assert.equal(low.gone.size, 0); assert.match(usePowerSlam.getState().note, /Too low/);
low.bound.dispose();

// Shift tapped in the air (from C118's c6cf47170): looking down and 3 blocks up it slams, on blocks, slopes and never in water.
function tap({ up = 5, pitch = -1.2, held = false, world = {} } = {}) {
  const c = arena(); Object.assign(c.st.oneWorld(), world);
  c.p.setMode("walk"); c.p.place(.5, 1 + up + 1.62, .5, 0, pitch);
  if (held) c.p.body.wasShift = true;
  c.p.held.add("ShiftLeft"); c.run(2); c.p.held.clear();
  let armed = false; const seen = new Set();
  for (let i = 0; i < 90; i++) { c.run(1); armed ||= !!c.p.body.slamArmed; if (c.p.body.landing) seen.add(c.p.body.landing); }
  c.bound.dispose();
  return { armed, slams: [...seen].filter(l => l.kind === "slam").length, dug: c.gone.size };
}
assert.deepEqual(tap(), { armed: true, slams: 1, dug: 48 });
assert.equal(tap({ up: 2.5 }).armed, false, "a jump's height never slams");
assert.equal(tap({ pitch: 0 }).armed, false, "pressing Shift to land in a slide never slams");
assert.equal(tap({ held: true }).armed, false, "a crouch already held never slams");
assert.equal(tap({ world: { heightAt: x => 1.25 + x / 4, solid: (x, y) => y < 1.25 + x / 4 } }).slams, 1, "smooth slopes count as ground");
assert.deepEqual(tap({ world: { waterAt: () => 1.2 } }), { armed: true, slams: 0, dug: 0 });
console.log("ok  slide tiers, sliders, crater, throw and refusals");

/* ── the real sandbox, with real keys ── */
if (process.env.BASE) {
  const { chromium } = await import("playwright-core");
  const { BASE, SHOTS, MOB = "C:/Users/Josh/Documents/LanternLive/creatures/mammoth/not_picked/mammoth_r3_t2.glb" } = process.env;
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: Number(process.env.WIDE ?? 1900), height: 1000 } });
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    const shot = name => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png` });
    await page.route("**/models/c129-mob.glb", r => r.fulfill({ contentType: "model/gltf-binary", body: readFileSync(MOB) }));
    await page.goto(`${BASE}/builder`, { waitUntil: "domcontentloaded", timeout: 300_000 });
    for (let i = 0; i < 120; i++) {
      if (await page.evaluate(() => { if (window.__floatModels?.view) return true; window.__home?.leave?.(); return false; }).catch(() => false)) break;
      await page.waitForTimeout(1000);
    }
    // A cold dev server can reload the page once more just after it opens.
    await page.waitForTimeout(4000);
    await page.waitForFunction(() => { window.__home?.leave?.(); return !!window.__floatModels?.view; }, null, { timeout: 60_000, polling: 500 });
    const id = await page.evaluate(b => window.__floatModels.sandbox([{ name: "dark_lantern", url: `${b}/models/dark_lantern.glb`, ext: "glb" }]), BASE);
    await page.waitForFunction(i => !!window.__floatModels.smart(i)?.gen, id, { timeout: 150_000, polling: 500 });
    await page.evaluate(b => window.__floatModels.sandboxAdd({ name: "mammoth", url: `${b}/models/c129-mob.glb` }), BASE);
    await page.waitForFunction(i => window.__floatModels.smart(i).guests.length > 0, id, { timeout: 90_000, polling: 500 });
    await page.waitForTimeout(3000);
    await page.locator("[data-model-game]:visible").first().evaluate(b => b.click());
    await page.waitForFunction(i => { const s = window.__floatModels.smart(i); return s.flyer?.play && s.playKit() && s.flyer.player.onPhysicsFrame; }, id, { timeout: 120_000 });
    const S = (fn, arg) => page.evaluate(([i, f, a]) => (0, eval)(`(${f})`)(window.__floatModels.smart(i), a), [id, fn.toString(), arg]);
    // Record what happens each drawn frame, so a slow page misses nothing.
    await S(st => {
      const log = window.__c129 = { kind: "", threw: 0, tilt: 0, slide: [], notes: [], frame: 0, start: new Map() };
      const f = st.flyer.player, was = f.onPhysicsFrame;
      const mobs = () => [...(st.gen?.mobs?.list ?? []).map(m => m.root), ...st.guests.map(g => g.root), st.root].filter(Boolean);
      log.reset = () => { Object.assign(log, { kind: "", threw: 0, tilt: 0, slide: [], notes: [], frame: 0 }); log.start = new Map(mobs().map(m => [m, m.position.y])); };
      log.reset();
      const loop = () => {
        const b = st.flyer.player.body;
        log.kind ||= b.landing?.kind ?? "";
        for (const [m, y] of log.start) log.threw = Math.max(log.threw, m.position.y - y);
        if (b.landing) log.tilt = Math.max(log.tilt, Math.abs(st.camera.rotation.z));
        if (b.slide?.state === "slide") log.slide.push([b.time, b.slide.speed * 20]);
        const n = document.querySelector("[data-slam-note]")?.textContent; if (n && log.notes.at(-1) !== n) log.notes.push(n);
        requestAnimationFrame(loop);
      };
      loop();
    });
    const log = () => page.evaluate(() => { const { start, reset, ...l } = window.__c129; return l; });
    const reset = () => page.evaluate(() => window.__c129.reset());
    const canvas = await page.locator("[data-mod-physics]:visible").first().evaluate(e => { const r = e.closest("[data-float-model]").querySelector("canvas").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await page.mouse.move(...canvas);
    // A flat, dry run, clear of trees.
    const spot = await S(st => {
      const w = st.oneWorld(), list = [...(st.gen?.mobs?.list ?? []).map(m => m.root.position), ...st.guests.map(g => g.root.position), st.root?.position].filter(Boolean);
      let run = null;
      for (let x = -60; x <= 60 && !run; x += 4) for (let z = -60; z <= 60; z += 4) { let good = true; for (let k = -1; k < 22 && good; k++) for (const s of [-1, 0, 1]) if (Math.abs(w.heightAt(x + s, z - k) - w.heightAt(x, z)) > .01 || w.solid(x + s, w.heightAt(x, z) + 1, z - k) || w.waterAt(x + s, z - k) !== null) good = false; if (good) { run = [x + .5, w.heightAt(x, z), z]; break; } }
      return { run, mobs: list.length };
    });
    console.log("spot", JSON.stringify(spot));
    const place = (mode, [x, y, z], up, pitch) => S((st, a) => { const p = st.flyer.player; p.setMode(a.mode); p.place(a.x, a.y + a.up + 1.62, a.z, 0, a.pitch); st.rest(false); }, { mode, x, y, z, up, pitch });
    const dug = () => S(st => st.playKit().edits.stats.broken);

    await place("fly", spot.run, 12, -1.2); await reset();
    await page.keyboard.down("ShiftLeft"); await page.waitForFunction(() => window.__c129.notes.length, null, { timeout: 10_000 }).catch(() => {});
    // The note has its own pixels: nothing else with words or a press lies under it.
    const under = await page.evaluate(() => {
      const n = document.querySelector("[data-slam-note] span"); if (!n) return "no note";
      const a = n.getBoundingClientRect(), own = n.closest("[data-slam-note]");
      return [...document.querySelectorAll("button, [data-play-hotbar], [data-mod-physics], [data-physics-panel], [data-minimap], label, span")].filter(e => !own.contains(e) && !e.contains(own) && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.closest("[data-float-model]")).filter(e => { const b = e.getBoundingClientRect(); return b.width && b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top; }).map(e => e.outerHTML.slice(0, 120)).join(" | ");
    });
    await shot("too-slow"); await page.keyboard.up("ShiftLeft");
    assert.equal(under, "");
    const slow = await log(); 
    assert.ok(spot.run, "a flat, dry run");
    // It roams (into the sea, once): stand it on the dry ground just before the dive.
    await place("fly", spot.run, 9, -1.2);
    await S((st, [x, y, z]) => { const g = st.guests[0]; g.base.set(x + 4, y, z); g.root.position.copy(g.base); }, spot.run);
    console.log("too slow:", slow.kind || "no slam", slow.notes);
    assert.ok(slow.notes.some(n => /Too slow/.test(n)), "a slow dive says why");

    await reset(); const before = await dug();
    await page.keyboard.down("ControlLeft"); await page.keyboard.down("ShiftLeft");
    await page.waitForFunction(() => window.__c129.kind, null, { timeout: 8_000 }).catch(async () => {
      await shot("no-slam");
      assert.fail("no slam: " + JSON.stringify({ log: await log(), me: await S(st => { const p = st.flyer.player, b = p.body; return { mode: p.mode, on: st.flyer.on, play: st.flyer.play, cursor: st.flyer.cursor, paused: st.paused, keys: [...p.keys], speed: p.speed, pos: b.pos, vel: b.vel, ground: b.onGround, wet: b.inWater, note: b.note, hooked: !!p.onPhysicsFrame }; }) }));
    });
    await page.keyboard.up("ShiftLeft"); await page.keyboard.up("ControlLeft");
    await page.waitForTimeout(250); await shot("slam-ring");
    await page.waitForTimeout(1500); const slam = await log(), hole = await dug() - before; await shot("slam-crater");
    console.log("slam:", JSON.stringify({ kind: slam.kind, hole, away: await S(st => { const p = st.flyer.player, m = st.guests[0].root.position; return Math.hypot(m.x - p.x, m.z - p.z); }), threw: slam.threw, tilt: slam.tilt }));
    assert.equal(slam.kind, "slam"); assert.deepEqual(await page.locator("[data-slam-note] span").allTextContents(), [], "no old refusal over a slam that worked"); assert.ok(hole >= 30, `dug ${hole}`); assert.ok(slam.threw > .5, "a mob goes up"); assert.ok(slam.tilt > .002, "the view shakes");

    await S(st => st.playKit().edits.resetTerrain());
    await place("walk", spot.run, 8, -1.2); await reset(); const was = await dug();
    await page.keyboard.press("ShiftLeft", { delay: 80 });
    await page.waitForFunction(() => window.__c129.kind, null, { timeout: 8_000 }); await page.waitForTimeout(1500);
    const tapped = await log(), tapHole = await dug() - was;
    console.log("tap Shift:", tapped.kind, tapHole); assert.equal(tapped.kind, "slam"); assert.ok(tapHole >= 30);
    await S(st => st.playKit().edits.resetTerrain());
    const clear = () => S((st, [x, y, z]) => { const g = st.guests[0]; g.base.set(x - 15, y, z + 25); g.root.position.copy(g.base); }, spot.run);
    const slideFor = async () => {
      await clear(); await place("walk", spot.run, 0, 0); await page.waitForTimeout(400); await reset();
      await page.keyboard.down("KeyW"); await page.keyboard.down("ControlLeft"); await page.waitForTimeout(900);
      await page.keyboard.down("ShiftLeft"); await page.waitForTimeout(500); const mid = shot(`slide-${await S(() => window.__c129.slide.length)}`); await mid;
      await page.waitForTimeout(1300);
      for (const k of ["ShiftLeft", "ControlLeft", "KeyW"]) await page.keyboard.up(k);
      const { slide } = await log();
      return { seconds: +(slide.at(-1)[0] - slide[0][0]).toFixed(2), at: await S(st => { const b = st.flyer.player.body; return [...b.pos.map(v => +v.toFixed(1)), b.note]; }), from: +Math.max(...slide.map(s => s[1])).toFixed(1), to: +slide.at(-1)[1].toFixed(1) };
    };
    const normal = await slideFor();
    if (!await page.locator('[data-physics-panel="Move"]:visible').count()) await page.locator('[data-mod-physics] button[title="Movement"]:visible').first().evaluate(b => b.click());
    const boots = page.locator('[aria-label="Frost Walker boots"]:visible').first();
    await page.waitForTimeout(400); await shot("panel-open");
    await boots.evaluate(b => { const box = b.closest(".overflow-auto"); box.scrollTop += b.getBoundingClientRect().top - box.getBoundingClientRect().top - 60; b.click(); });
    await page.waitForTimeout(300); await shot("panel");
    // The panel and what stands beside it each have their own pixels.
    const covered = await page.evaluate(() => {
      const a = [...document.querySelectorAll('[data-physics-panel="Move"]')].find(e => e.checkVisibility()).getBoundingClientRect();
      return [...document.querySelectorAll("[data-rate-corner] > *, [data-play-hotbar], [data-minimap], [data-sandrounds-bar]")].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.height && b.left < a.right - 1 && b.right > a.left + 1 && b.top < a.bottom - 1 && b.bottom > a.top + 1; }).map(e => e.outerHTML.slice(0, 100));
    });
    assert.deepEqual(covered, []);
    const glide = await slideFor();
    console.log("slides:", JSON.stringify({ normal, glide }));
    assert.ok(normal.seconds < 1.3 && normal.to < 3.5); assert.ok(glide.seconds > normal.seconds * 1.4 && glide.from > normal.from && glide.to > normal.to);
    assert.deepEqual(errors, []);
    console.log("ok  slam and both slides played in the sandbox");
  } finally { await browser.close(); }
}

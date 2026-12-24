#!/usr/bin/env node
/**
 * ⚙ ENGINE (J, 29 Nov 2026, Builder sends 18:58 and 19:00: "always render shaders but optimize it so it runs like the
 * game or better because looking at my destroyed crater blocks the dirt blocks still have some green image glitching
 * to it so our engine is wrong … give me a sun too like the game out far that lights up every workspace … far off in
 * space at one point i can look at"; "only render them when in frame when i need them. It should be easy to navigate
 * and smooth and instant to swap between things").
 *
 * The sun by itself (no Builder, no browser; `--sun` runs only these):
 *   S1. only true shells round the scene stay out of the shadows: a torso that carries its limbs casts, a sky does not;
 *   S2. an instanced part is as big as all its copies: a shell made of copies does not cast, a small cluster does;
 *   S3. a guest dressed after the first model adds to the count of casters, and leaves it when it goes;
 *   S4. straight overhead (and underfoot) the sun still has a sideways and an up, so its shadow box snaps to texels;
 *   S5. the shadow map is drawn at most once in SHADOW_GAP ms, and a held-back draw still comes.
 * Model views, in the Builder:
 *   1. a sun: one light from one place in the sky, and what stands in it casts a shadow on the ground;
 *   2. the sun can be looked at: a bright disc in the sky;
 *   3. a camera turn does not draw the shadows again; a take that plays does, once in SHADOW_GAP ms;
 *   4. a view out of frame stops (no loop turns, no frames) and is back at once when it is swapped in;
 *   5. first person keeps its depth: the far plane sits just behind the model.
 * Play, which walks in the Builder's own sandbox (its old block world, `__playtest`, is no longer opened by anything):
 *   6. a dug hole's rim keeps its grass and the bowl is dirt: no dirt top flickers green;
 *   7. standing still, the shadow map keeps to its gap; no warning is written every frame;
 *   8. the sun is in Play's sky too;
 *   9. shaders are on when Play opens; switched off they stay off, in Play and out of it, and come back when asked;
 *  10. no page errors.
 * It also prints the frame rate (waiting for the graphics card each frame), for the handover.
 *
 *   node tests/engine.mjs --sun                    (S1 to S5 only: no server)
 *   node tests/engine.mjs http://localhost:3277    (everything)
 *
 * Needs a graphics card (the pictures are read back): it asks headless Chromium for the real one. With no Builder at the
 * address it says so and fails at once; it never runs longer than five minutes.
 *
 * Covers: src/features/models/engine/sun.ts, src/features/models/viewer.ts, src/features/models/float/FloatModels.tsx, src/features/models/ViewBar.tsx, src/features/models/stage/flycam.ts, src/features/play/blocks.ts
 */
import "./lib/ts-resolve.mjs";
import { chromium } from "playwright-core";
import * as THREE from "three";
import { checker } from "./header-lib.mjs";
import { openBoard } from "./lib/board.mjs";
import { CUBE, engineGlb } from "./engine-rig.mjs";

const { Sun, SHADOW_GAP } = await import("../src/features/models/engine/sun.ts");
const args = process.argv.slice(2), BASE = (args.find((a) => /^https?:/.test(a)) ?? "http://localhost:3277").replace(/\/$/, "");
const { check, done } = checker();

/* ---- The sun by itself ---- */
{
  const mesh = (w, h, d, at = [0, 0, 0]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial()); m.position.set(...at); return m; };
  const copies = (size, spots) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshStandardMaterial(), spots.length); spots.forEach((p, i) => m.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...p))); return m; };
  const corners = (r) => [-r, r].flatMap((x) => [-r, r].flatMap((y) => [-r, r].map((z) => [x, y, z])));

  /* A torso with its limbs hung on it (nested, as a voxel rig is), a head, and a sky round it all. */
  const rig = new THREE.Group(), torso = mesh(1, 2, 1), limbs = [mesh(1, 1, 1, [3, 3, 3]), mesh(1, 1, 1, [-3, -3, -3])];
  torso.add(...limbs); rig.add(torso);
  const was = THREE.Box3.prototype.setFromObject; let measured = 0;
  const bare = new Sun();
  THREE.Box3.prototype.setFromObject = function (...a) { measured++; return was.apply(this, a); };
  try { bare.dress(rig); } finally { THREE.Box3.prototype.setFromObject = was; }
  const rigCasts = [torso, ...limbs].every((m) => m.castShadow), sky = mesh(20, 20, 20), all = new THREE.Group();
  all.add(rig, sky); bare.dress(all);
  check("S1. a torso that carries its limbs casts and a sky round them does not; the whole is measured once, not once a part", rigCasts && torso.castShadow && !sky.castShadow && measured === 1, JSON.stringify({ rigCasts, sky: sky.castShadow, measured }));

  const shell = copies(1, corners(10)), cluster = copies(0.5, [[0, 0, 0], [1, 0, 0]]), town = new THREE.Group();
  town.add(shell, cluster, mesh(1, 1, 1)); bare.dress(town);
  check("S2. a shell made of copies does not cast; a small cluster of copies does", !shell.castShadow && cluster.castShadow, JSON.stringify({ shell: shell.castShadow, cluster: cluster.castShadow }));

  const scene = new THREE.Scene(), sun = new Sun(), main = new THREE.Group(), guest = new THREE.Group();
  sun.addTo(scene); main.add(mesh(1, 1, 1), mesh(1, 1, 1, [3, 0, 0])); guest.add(mesh(1, 1, 1), mesh(1, 1, 1, [0, 3, 0]), mesh(1, 1, 1, [0, 0, 3]));
  scene.add(main); sun.dress(main); const one = sun.stats().casting;
  scene.add(guest); sun.dress(guest); const both = sun.stats().casting;
  sun.dress(guest); const again = sun.stats().casting;
  guest.removeFromParent(); const left = sun.stats().casting;
  check("S3. a guest's casters add to the first model's, are not counted twice, and go with it", one === 2 && both === 5 && again === 5 && left === 2, JSON.stringify({ one, both, again, left }));

  const noon = [[0, 1, 0], [0, -1, 0], [0.01, 1, 0.01], [0.3, 0.6, 0.2]].map((d) => {
    sun.aim(new THREE.Vector3(...d), new THREE.Color(1, 1, 1));
    const { right, upv, dir } = sun, unit = [right, upv].every((v) => Math.abs(v.length() - 1) < 1e-6), square = [right.dot(dir), upv.dot(dir), right.dot(upv)].every((x) => Math.abs(x) < 1e-6);
    /* The box follows a real move along the ground, and holds for one smaller than a texel. */
    const texel = 32 / sun.mapSize, at = (x, z) => { sun.stale = false; sun.fit(new THREE.Vector3(x, 0, z), 16, 40); return sun.light.target.position.clone(); };
    const a = at(0, 0), b = at(7, 5), across = (v) => v.clone().addScaledVector(dir, -v.dot(dir)), moved = across(b.clone().sub(a)).distanceTo(across(new THREE.Vector3(7, 0, 5))) < 2 * texel, redrawn = sun.stale;
    at(7 + texel * 0.05, 5);
    return unit && square && moved && redrawn && !sun.stale;
  });
  check("S4. straight overhead, underfoot and nearly so, the shadow box still moves with the view in whole texels", noon.every(Boolean), JSON.stringify(noon));

  const clock = performance.now; let now = 1000, draws = 0, held = 0, late = 0;
  const cam = new THREE.PerspectiveCamera(), gl = { shadowMap: {} };
  performance.now = () => now;
  try {
    const s2 = new Sun();
    for (let i = 0; i < 60; i++) { gl.shadowMap.needsUpdate = false; s2.stale = true; s2.frame(gl, cam); if (gl.shadowMap.needsUpdate) draws++; if (s2.pending) held++; now += 10; }
    const n = s2.shadowDraws; for (let i = 0; i < 20; i++) { s2.frame(gl, cam); now += 10; } late = s2.shadowDraws - n;
  } finally { performance.now = clock; }
  check("S5. 600 ms of something moving: one shadow draw in each gap, and the one held back at the end still comes, once", draws === 600 / SHADOW_GAP && held === 60 - draws && late === 1, JSON.stringify({ draws, held, late }));
}
if (args.includes("--sun")) process.exit(done());

if (!(await fetch(`${BASE}/api/version`, { signal: AbortSignal.timeout(20_000) }).then((r) => r.ok, () => false))) {
  check(`a Builder answers at ${BASE} (checks 1 to 10 need one; --sun runs without)`, false);
  process.exit(done());
}
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
/* It never hangs: five minutes, then it is closed and red. */
const tooLong = setTimeout(() => { check("the run finished inside five minutes", false); const code = done(); void browser.close().finally(() => process.exit(code)); }, 300_000);
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
const errors = [], warnings = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "warning") warnings.push(m.text()); });
await page.route("**/engine-test/*.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: engineGlb({ moving: /moving/.test(r.request().url()) }) }));
const lum = (p) => (p ? 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2] : -1);
const wait = (ms) => page.waitForTimeout(ms);
/** A view's frames and shadow draws over `ms`, timed in the page; `paced`: the shadows kept to their gap (a draw waits for the first frame after it). */
const over = async (id, ms) => {
  const o = await page.evaluate(async ([id, ms]) => { const F = window.__floatModels, a = F.engine(id), t0 = performance.now(); await new Promise((r) => setTimeout(r, ms)); const b = F.engine(id); return { ms: Math.round(performance.now() - t0), frames: b.drawn - a.drawn, shadows: b.sun.shadowDraws - a.sun.shadowDraws }; }, [id, ms]);
  return { ...o, most: Math.floor(o.ms / SHADOW_GAP) + 1, least: Math.floor(o.ms / (SHADOW_GAP + (2 * o.ms) / Math.max(1, o.frames))) - 1 };
};
const fm = (fn, ...args) => page.evaluate(([f, a]) => window.__floatModels[f]?.(...a), [fn, args]);

try {
  /* ---- Model views ---- */
  await openBoard(page, BASE, "solface");
  /* Every load lands on Home; the board, and the 3D layer with it, comes up once Home is left. */
  await page.waitForFunction(() => { if (window.__floatModels) return true; window.__home?.leave?.(); return false; }, null, { timeout: 90_000, polling: 500 });
  const gpu = await page.evaluate(() => { const gl = document.createElement("canvas").getContext("webgl2"); const e = gl?.getExtension("WEBGL_debug_renderer_info"); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : "?"; });
  console.log("graphics:", gpu);
  const has = await page.evaluate(() => typeof window.__floatModels.engine === "function");
  const [S, M] = await fm("add", [{ name: "engine-still", url: "/engine-test/still.glb", ext: "glb" }, { name: "engine-moving", url: "/engine-test/moving.glb", ext: "glb" }]);
  await fm("focus", S);
  await page.waitForFunction((id) => !!document.querySelector(`[data-float-model="${id}"][data-float-ready]`), S, { timeout: 90_000 }).catch(() => {});
  await wait(1200);

  /* 1. The sun and its shadow. Where the cube's shadow falls on the ground, and the same distance the other way. */
  const st0 = has ? await fm("engine", S) : null;
  const d = st0?.sunDir ?? null;
  let shade = null, lit = null;
  if (d) {
    const k = CUBE.centre[1] / d[1];
    shade = await fm("pixelAt", S, [-d[0] * k, 0, -d[2] * k]);
    lit = await fm("pixelAt", S, [d[0] * k * 1.6, 0, d[2] * k * 1.6]);
  }
  check("1. model views have the sun, and the cube's shadow lies on the ground under it", !!d && st0.sun.casting >= 2 && lum(shade) > 0 && lum(shade) < 0.8 * lum(lit), `sun ${d ? d.map((x) => x.toFixed(2)) : "none"} · shadow ${Math.round(lum(shade))} lit ${Math.round(lum(lit))}`);

  /* 2. The sun can be looked at. */
  let disc = null, sky = null;
  if (has) {
    await fm("lookAtSun", S);
    await wait(300);
    [disc, sky] = await page.evaluate(async (id) => {
      const url = window.__floatModels.still(id);
      const img = new Image(); img.src = url; await img.decode();
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
      const g = c.getContext("2d"); g.drawImage(img, 0, 0);
      /* 15° above the middle of a 40° view. */
      const y = Math.round(c.height * (0.5 - Math.tan((15 * Math.PI) / 180) / Math.tan((20 * Math.PI) / 180) / 2));
      return [[...g.getImageData(Math.round(c.width / 2), y, 1, 1).data], [...g.getImageData(8, 8, 1, 1).data]];
    }, S);
  }
  check("2. the sun can be looked at: a bright disc in the sky, clear sky beside it", !!disc && lum(disc) > 200 && disc[3] > 200 && sky[3] < 40, `disc ${disc} · corner ${sky}`);

  /* 3. Shadows are drawn again only when something that casts moved. */
  let turn = null, play = null;
  if (has) {
    const a = await fm("engine", S);
    for (let i = 0; i < 6; i++) { await fm("spin", S, 12); await wait(60); }
    const b = await fm("engine", S);
    turn = { frames: b.drawn - a.drawn, shadows: b.sun.shadowDraws - a.sun.shadowDraws };
    await fm("focus", M);
    await page.waitForFunction((id) => !!document.querySelector(`[data-float-model="${id}"][data-float-ready]`), M, { timeout: 60_000 }).catch(() => {});
    await wait(600);
    play = await over(M, 1000);
  }
  check("3. turning the camera draws frames but not the shadows again; a take that plays draws both, the shadows once a gap", !!turn && turn.frames >= 3 && turn.shadows <= 1 && play.frames >= 10 && play.shadows >= Math.max(1, play.least) && play.shadows <= play.most, JSON.stringify({ turn, play }));

  /* 4. Out of frame, a view stops; swapped in, it is back at once. (M is in view now, S is behind the board's veil.) */
  let out = null, back = null;
  if (has) {
    await wait(500);
    const s0 = await fm("engine", S), m0 = await fm("engine", M);
    await wait(800);
    const s1 = await fm("engine", S), m1 = await fm("engine", M);
    out = { stillInFrame: s1.inFrame, stillTicks: s1.ticks - s0.ticks, movingInFrame: m1.inFrame, movingFrames: m1.drawn - m0.drawn };
    /* Swap: S comes in, M goes out. How long until S draws again. */
    back = await page.evaluate(async ([s, m]) => {
      const F = window.__floatModels, before = F.engine(s).drawn, t0 = performance.now();
      F.focus(s);
      while (F.engine(s).drawn === before && performance.now() - t0 < 3000) await new Promise((r) => requestAnimationFrame(r));
      const ms = Math.round(performance.now() - t0);
      await new Promise((r) => setTimeout(r, 700));
      const a = F.engine(m).ticks;
      await new Promise((r) => setTimeout(r, 500));
      return { ms, movingInFrame: F.engine(m).inFrame, movingTicks: F.engine(m).ticks - a, woke: F.engine(s).woke };
    }, [S, M]);
  }
  check("4. a view out of frame stops, the one in frame plays; swapped in, it draws again within four tenths of a second", !!out && out.stillInFrame === false && out.stillTicks === 0 && out.movingInFrame === true && out.movingFrames >= 10 && back.ms < 400 && back.movingInFrame === false && back.movingTicks === 0, JSON.stringify({ out, back }));

  /* 5. First person keeps its depth. */
  let depth = null;
  if (has) {
    await fm("follow", S, "1P");
    await wait(300);
    const e = await fm("engine", S);
    depth = { near: e.near, far: +e.far.toFixed(1), ratio: Math.round(e.far / e.near) };
    await fm("follow", S, null);
  }
  check("5. first person: the far plane sits just behind the model (near to far under 1 : 5000)", !!depth && depth.near <= 0.06 && depth.ratio < 5000, JSON.stringify(depth));
  await fm("focus", null);
  await fm("remove", S); await fm("remove", M);

  /* ---- Play: in the Builder's sandbox, its own world round the model ---- */
  const P = await fm("sandbox", [{ name: "engine-still", url: "/engine-test/still.glb" }]);
  await page.waitForFunction((id) => !!window.__floatModels.smart(id)?.root, P, { timeout: 60_000 });
  await page.evaluate((id) => { const st = window.__floatModels.smart(id); return st.world ? null : st.setWorld({ envUrl: "", water: false, anchor: [0, 0, 0], floor: true, person: [4, 0, 4], look: "_root" }); }, P);
  const openPlay = async () => {
    await page.locator("[data-model-game]:visible").first().click();
    await page.waitForFunction((id) => window.__floatModels.playState(id)?.playing && !!window.__floatModels.smart(id).playKit()?.shown, P, { timeout: 60_000 });
    await wait(2500);
  };
  await openPlay();
  warnings.length = 0;

  /* 7. Standing still: frames go on, the shadow map keeps to its gap; nothing is warned about every frame. */
  const still = await over(P, 1500), spam = warnings.filter((w) => /PCFSoftShadowMap/.test(w)).length;
  check("7. Play, standing still: the shadow map is drawn at most once a gap, not every frame, and no warning is written every frame", still.frames >= 20 && still.shadows <= still.most && still.shadows < still.frames && spam <= 1, JSON.stringify({ still, shadowWarnings: spam }));

  /* 8. The sun in Play's sky: from over the trees, turned to face it, the middle of the picture is the bright disc. */
  const sun = await page.evaluate(async (id) => {
    const F = window.__floatModels, st = F.smart(id), d = st.engineStats().sunDir, p = st.flyer.player, home = [p.x, p.y, p.z, p.yaw, p.pitch], V = st.camera.position.constructor, want = new V(...d);
    const face = async (yaw, pitch) => { F.playPlace(id, home[0], home[1] + 40, home[2], yaw, pitch); for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r)); return st.camera.getWorldDirection(new V()).dot(want); };
    let best = { dot: -2 };
    for (const yaw of [Math.atan2(d[0], d[2]), Math.atan2(-d[0], -d[2]), Math.atan2(d[0], -d[2]), Math.atan2(-d[0], d[2])]) for (const pitch of [Math.asin(d[1]), -Math.asin(d[1])]) { const dot = await face(yaw, pitch); if (dot > best.dot) best = { dot, yaw, pitch }; }
    const facing = await face(best.yaw, best.pitch), at = (v) => F.pixelAt(id, st.camera.position.clone().addScaledVector(v, 20).toArray());
    const px = at(want), beside = at(want.clone().applyAxisAngle(new V(0, 1, 0), 0.4).normalize());
    F.playPlace(id, ...home);
    return { facing: +facing.toFixed(3), px, beside };
  }, P);
  check("8. Play has the sun in its sky: facing it, a bright disc, the sky beside it darker", sun.facing > 0.9 && lum(sun.px) > 200 && lum(sun.beside) < lum(sun.px) - 20, JSON.stringify(sun));

  /* 9. Shaders: on when Play opens; his switch holds through Play and out of it. */
  const look = async () => ({ on: await fm("shaders", P), shadows: (await over(P, 600)).shadows }), press = async () => { await page.locator("[data-model-sun]:visible").first().click(); await wait(300); };
  const opened = await look(); await press();
  const off = await look(); await page.locator("[data-model-game]:visible").first().click(); await page.waitForFunction((id) => !window.__floatModels.playState(id).playing, P, { timeout: 10_000 });
  const outside = await look(); await openPlay();
  const back2 = await look(); await press();
  const asked = await look();
  check("9. shaders are on when Play opens; switched off they stay off (no shadow is drawn) out of Play and in it again, and come back when asked", opened.on && opened.shadows > 0 && [off, outside, back2].every((x) => x.on === false && x.shadows === 0) && asked.on && asked.shadows > 0, JSON.stringify({ opened, off, outside, again: back2, asked }));

  /* Frame rate, for the handover (not a check: it is this PC's). */
  const fps = await page.evaluate((id) => new Promise((res) => {
    const gl = window.__floatModels.smart(id).renderer.getContext(), px = new Uint8Array(4);
    const gaps = []; let last = performance.now(); const t0 = last;
    const f = () => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const now = performance.now(); gaps.push(now - last); last = now; if (now - t0 < 3000) requestAnimationFrame(f); else { gaps.sort((a, b) => a - b); res({ fps: Math.round(gaps.length / 3), worstMs: Math.round(gaps[gaps.length - 1]) }); } };
    requestAnimationFrame(f);
  }), P);
  console.log("Play, shaders on, at the screen's rate:", JSON.stringify(fps));

  /* 6. A hole dug in flat grass, seen straight down from two heights in Play: every block top read from the picture. */
  const crater = await page.evaluate(async (id) => {
    const F = window.__floatModels, st = F.smart(id), kit = st.playKit(), world = st.oneWorld(), p = st.flyer.player, e = kit.edits, R = 2, key = (...a) => a.join(",");
    /* The nearest level grass under open sky (no tree between it and the camera). You stand by it first (only what is near you can be dug), then clear the plants off it. */
    const ox = p.x, oz = p.z, tick = (ms) => new Promise((r) => setTimeout(r, ms));
    let spot = null;
    for (let r = 4; r < 90 && !spot; r++) for (let a = 0; a < 6.28 && !spot; a += 1.5 / r) {
      const x = Math.floor(ox + Math.cos(a) * r), z = Math.floor(oz + Math.sin(a) * r), y = st.groundAt(x + 0.5, z + 0.5);
      if (y === null || y !== Math.round(y)) continue;
      let ok = true;
      for (let i = -R - 1; i <= R + 1 && ok; i++) for (let k = -R - 1; k <= R + 1 && ok; k++) ok = st.groundAt(x + i + 0.5, z + k + 0.5) === y && world.blockAt(x + i, y - 1, z + k) === "grass";
      if (!ok) continue;
      F.playPlace(id, x + 0.5, y + 1.62, z + R + 2.5, 0, 0); await tick(300);
      /* leaves are drawn but not solid, so the drawn blocks are asked */
      for (let i = -R - 2; i <= R + 2 && ok; i++) for (let k = -R - 2; k <= R + 2 && ok; k++) for (let h = y; h < y + 20 && ok; h++) ok = !e.drawn.has(key(x + i, h, z + k));
      if (ok) spot = [x, y, z];
    }
    if (!spot) return null;
    const [cx, top, cz] = spot, cells = [];
    for (let i = -R - 1; i <= R + 1; i++) for (let k = -R - 1; k <= R + 1; k++) e.breakAt(world, [cx + i, top, cz + k], "plant");
    for (let i = -R; i <= R; i++) for (let j = -R; j <= 0; j++) for (let k = -R; k <= R; k++) if (i * i + j * j + k * k <= R * R) cells.push([cx + i, top - 1 + j, cz + k]);
    const dug = e.carveCells(world, cells).length;
    await tick(400);
    const kind = (px) => { if (!px) return "unseen"; const [r, g, b] = px; return g > r * 1.08 && g > b * 1.08 ? "green" : r > g * 1.05 && g > b * 1.02 ? "dirt" : "other"; };
    const hole = new Set(cells.map((c) => key(...c))), rim = {}, bowl = {};
    for (const up of [14, 19]) {
      /* still in Play: over the hole, looking down; the reads below are all of one moment (nothing falls between them) */
      F.playPlace(id, cx + 0.5, top + up, cz + 0.5, 0, -1.55); for (let n = 0; n < 3; n++) await new Promise((r) => requestAnimationFrame(r));
      for (let i = -R - 1; i <= R + 1; i++) for (let k = -R - 1; k <= R + 1; k++) {
        const x = cx + i, z = cz + k; let y = top; const open = hole.has(key(x, top - 1, z));
        while (hole.has(key(x, y - 1, z))) y--;
        if (!open && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => hole.has(key(x + a, top - 1, z + b)))) continue;
        for (const [fx, fz] of [[0.3, 0.3], [0.7, 0.3], [0.5, 0.5], [0.3, 0.7], [0.7, 0.7]]) { const c = kind(F.pixelAt(id, [x + fx, y, z + fz])), into = open ? bowl : rim; into[c] = (into[c] ?? 0) + 1; }
      }
    }
    return { spot, dug, rim, bowl };
  }, P);
  check("6. a dug hole: the rim keeps its grass and the bowl is dirt, with no dirt top flickering green", !!crater && crater.dug > 0 && crater.rim.green > 20 && !crater.rim.dirt && crater.bowl.dirt > 20 && !crater.bowl.green, JSON.stringify(crater));
  if (process.env.ENGINE_SHOT) (await import("node:fs")).writeFileSync(process.env.ENGINE_SHOT, Buffer.from((await fm("still", P)).split(",")[1], "base64"));

  check("10. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("the run finished", false, String(e?.stack ?? e).slice(0, 600));
} finally {
  clearTimeout(tooLong);
  await browser.close();
}
process.exit(done());

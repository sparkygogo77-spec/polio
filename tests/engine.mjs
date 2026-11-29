#!/usr/bin/env node
/**
 * ⚙ ENGINE (J, 29 Nov 2026, Builder sends 18:58 and 19:00: "always render shaders but optimize it so it runs like the
 * game or better because looking at my destroyed crater blocks the dirt blocks still have some green image glitching
 * to it so our engine is wrong … give me a sun too like the game out far that lights up every workspace … far off in
 * space at one point i can look at"; "only render them when in frame when i need them. It should be easy to navigate
 * and smooth and instant to swap between things").
 *
 * Red on the base, green with this lane. Model views, on the Builder's board:
 *   1. a sun: one light from one place in the sky, and what stands in it casts a shadow on the ground;
 *   2. the sun can be looked at: a bright disc in the sky;
 *   3. a camera turn does not draw the shadows again; a take that plays does;
 *   4. a view out of frame stops (no loop turns, no frames) and is back at once when it is swapped in;
 *   5. first person keeps its depth: the far plane sits just behind the model.
 * Play:
 *   6. a crater's rim keeps its grass and the bowl is dirt: no dirt top flickers green;
 *   7. standing still, the shadow map is not drawn again every frame; no warning is written every frame;
 *   8. the sun is in Play's sky too;
 *   9. shaders are always on: a kept "everything off" comes back on once, and after that his switch is his;
 *  10. no page errors.
 * It also prints the frame rates (waiting for the graphics card each frame), for the handover.
 *
 *   node --import file:///C:/Users/Josh/Downloads/Pleo/shared/pw-args.mjs tests/engine.mjs http://localhost:3277
 *
 * Needs a graphics card (the pictures are read back): it asks headless Chromium for the real one.
 *
 * Covers: src/features/models/engine/sun.ts, src/features/models/viewer.ts, src/features/models/float/FloatModels.tsx, src/features/playtest/shaders.ts, src/features/playtest/PlayStage.ts
 */
import { chromium } from "playwright-core";
import { checker } from "./header-lib.mjs";
import { openBoard } from "./lib/board.mjs";
import { CUBE, engineGlb } from "./engine-rig.mjs";

const BASE = (process.argv[2] ?? "http://localhost:3277").replace(/\/$/, "");
const { check, done } = checker();
const browser = await chromium.launch({ args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
const errors = [], warnings = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "warning") warnings.push(m.text()); });
await page.route("**/engine-test/*.glb", (r) => r.fulfill({ status: 200, contentType: "model/gltf-binary", body: engineGlb({ moving: /moving/.test(r.request().url()) }) }));
const lum = (p) => (p ? 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2] : -1);
const wait = (ms) => page.waitForTimeout(ms);
const fm = (fn, ...args) => page.evaluate(([f, a]) => window.__floatModels[f]?.(...a), [fn, args]);

try {
  /* ---- Model views ---- */
  await openBoard(page, BASE, "solface");
  await page.waitForFunction(() => !!window.__floatModels, null, { timeout: 90_000 });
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
    const m0 = await fm("engine", M);
    await wait(700);
    const m1 = await fm("engine", M);
    play = { frames: m1.drawn - m0.drawn, shadows: m1.sun.shadowDraws - m0.sun.shadowDraws };
  }
  check("3. turning the camera draws frames but not the shadows again; a take that plays draws both", !!turn && turn.frames >= 3 && turn.shadows <= 1 && play.frames >= 10 && play.shadows >= play.frames * 0.8, JSON.stringify({ turn, play }));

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

  /* ---- Play ---- */
  const openPlay = async () => {
    await page.goto(`${BASE}/models?model=${encodeURIComponent("/engine-test/still.glb")}&name=engine`);
    await page.waitForSelector("[data-model-game]", { timeout: 90_000 });
    await page.locator("[data-model-game]").click();
    await page.waitForFunction(() => !!window.__playtest, null, { timeout: 30_000 });
    await wait(1200);
  };
  await openPlay();
  warnings.length = 0;

  /* 6. The crater: straight down on it from 14 up, every block top read from the picture. */
  const crater = await page.evaluate(async () => {
    const st = window.__playtest;
    st.load("flat");
    const at = [12.5, 0, 12.5];
    const dug = st.dig(at, 4);
    /* The dirt bits a dig throws up fall and go (1.1 s) before time is frozen for the picture. */
    await new Promise((r) => setTimeout(r, 1600));
    st.frozen = true;
    st.player.pos = [12.5, 14, 12.5]; st.player.vel = [0, 0, 0];
    st.input.yaw = st.player.yaw = 0; st.input.pitch = st.player.pitch = -1.55;
    await new Promise((r) => setTimeout(r, 900));
    const c = st.renderer.domElement, o = document.createElement("canvas");
    o.width = c.width; o.height = c.height;
    const g = o.getContext("2d");
    g.drawImage(c, 0, 0);
    const img = g.getImageData(0, 0, o.width, o.height);
    const V = st.camera.position.constructor;
    const kind = (x, y, z) => {
      const v = new V(x, y, z).project(st.camera);
      if (Math.abs(v.x) > 0.98 || Math.abs(v.y) > 0.98) return null;
      const px = Math.floor(((v.x + 1) / 2) * o.width), py = Math.floor(((1 - v.y) / 2) * o.height), i = (py * o.width + px) * 4;
      const [r, gr, b] = [img.data[i], img.data[i + 1], img.data[i + 2]];
      return gr > r * 1.08 && gr > b * 1.08 ? "green" : r > gr * 1.05 && gr > b * 1.02 ? "dirt" : `other(${r},${gr},${b})`;
    };
    /* The rim: ground blocks still there next to the hole. Their top is the ground: grass, every pixel of it. */
    const rim = { green: 0, dirt: 0, other: 0 }, bowl = { green: 0, dirt: 0, other: 0 };
    const solid = st.scene.world.solid;
    for (let x = 4; x <= 21; x++) for (let z = 4; z <= 21; z++) {
      const open = !solid(x, -1, z);
      const nextToHole = !open && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => !solid(x + dx, -1, z + dz));
      if (!open && !nextToHole) continue;
      /* The top that shows: the ground level on the rim, the first solid block down in the bowl. */
      let y = 0;
      if (open) { y = -1; while (y > -12 && !solid(x, y - 1, z)) y--; }
      for (const [fx, fz] of [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]]) {
        const k = kind(x + fx, y, z + fz);
        if (!k) continue;
        const into = open ? bowl : rim;
        into[k.startsWith("other") ? "other" : k]++;
      }
    }
    return { dug, rim, bowl };
  });
  check("6. a crater: the rim keeps its grass and the bowl is dirt, with no dirt top flickering green", crater.dug > 0 && crater.rim.green > 20 && crater.rim.dirt === 0 && crater.bowl.dirt > 20 && crater.bowl.green === 0, JSON.stringify(crater));

  /* 7. Standing still: frames go on, the shadow map stands; nothing is warned about every frame. */
  const still = await page.evaluate(async () => {
    const st = window.__playtest;
    if (!st.engineStats) return null;
    st.frozen = false; st.load("tower");
    await new Promise((r) => setTimeout(r, 600));
    const a = st.engineStats(), f0 = st.renderer.info.render.frame;
    await new Promise((r) => setTimeout(r, 1000));
    const b = st.engineStats();
    return { frames: st.renderer.info.render.frame - f0, shadows: b.shadowDraws - a.shadowDraws };
  });
  const spam = warnings.filter((w) => /PCFSoftShadowMap/.test(w)).length;
  check("7. standing still the shadow map is not drawn again every frame, and no warning is written every frame", !!still && still.frames >= 20 && still.shadows <= 2 && spam <= 1, JSON.stringify({ still, shadowWarnings: spam }));

  /* 8. The sun in Play's sky: turned to face it, the middle of the picture is the bright disc. */
  const sun = await page.evaluate(async () => {
    const st = window.__playtest;
    const d = st.engineStats?.().sunDir;
    if (!d) return null;
    st.load("flat"); st.frozen = true;
    const V = st.camera.position.constructor, want = new V(d[0], d[1], d[2]);
    let best = { dot: -2, yaw: 0, pitch: 0 };
    const pitch = Math.asin(d[1]);
    for (const yaw of [Math.atan2(d[0], d[2]), Math.atan2(-d[0], -d[2]), Math.atan2(d[0], -d[2]), Math.atan2(-d[0], d[2]), Math.atan2(d[2], d[0]), Math.atan2(-d[2], -d[0])]) for (const p of [pitch, -pitch]) {
      st.player.yaw = yaw; st.player.pitch = p;
      await new Promise((r) => setTimeout(r, 120));
      const dot = st.camera.getWorldDirection(new V()).dot(want);
      if (dot > best.dot) best = { dot, yaw, pitch: p };
    }
    st.player.yaw = best.yaw; st.player.pitch = best.pitch;
    await new Promise((r) => setTimeout(r, 400));
    const c = st.renderer.domElement, o = document.createElement("canvas");
    o.width = c.width; o.height = c.height;
    const g = o.getContext("2d"); g.drawImage(c, 0, 0);
    const v = want.clone().multiplyScalar(1000).add(st.camera.position).project(st.camera);
    const px = [...g.getImageData(Math.floor(((v.x + 1) / 2) * o.width), Math.floor(((1 - v.y) / 2) * o.height), 1, 1).data];
    return { facing: +best.dot.toFixed(3), px };
  });
  check("8. Play has the sun in its sky: facing it, a bright disc", !!sun && sun.facing > 0.9 && lum(sun.px) > 200, JSON.stringify(sun));

  /* 9. Always on, once. */
  const KEEP = "polio.playtest.shaders.v1";
  await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k) ?? "{}"); const on = Object.fromEntries(Object.keys(s.on ?? { bloom: 1 }).map((x) => [x, false])); localStorage.setItem(k, JSON.stringify({ on, val: s.val ?? {}, profile: "OFF" })); }, KEEP);
  await openPlay();
  const once = await page.evaluate(() => window.__playtest.shaders.state());
  await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)); for (const x of Object.keys(s.on)) s.on[x] = false; s.profile = "OFF"; localStorage.setItem(k, JSON.stringify(s)); }, KEEP);
  await openPlay();
  const his = await page.evaluate(() => window.__playtest.shaders.state());
  check("9. shaders are always on: a kept \"everything off\" comes back on once; switched off after that, it stays off", once.composer === true && once.shadows === true && his.composer === false, JSON.stringify({ once: once.composer, afterHisOff: his.composer }));
  await page.evaluate((k) => localStorage.removeItem(k), KEEP);

  /* Frame rates, for the handover (not a check: they are this PC's). */
  await openPlay();
  const fps = await page.evaluate(() => new Promise((res) => {
    const gl = document.querySelector("[data-playtest-canvas]").getContext("webgl2"), px = new Uint8Array(4);
    const gaps = []; let last = performance.now(); const t0 = last;
    const f = () => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const now = performance.now(); gaps.push(now - last); last = now; if (now - t0 < 3000) requestAnimationFrame(f); else { gaps.sort((a, b) => a - b); res({ fps: Math.round(gaps.length / 3), worstMs: Math.round(gaps[gaps.length - 1]) }); } };
    requestAnimationFrame(f);
  }));
  console.log("Play, shaders on, at the screen's rate:", JSON.stringify(fps));

  check("10. no page errors", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("the run finished", false, String(e?.stack ?? e).slice(0, 600));
} finally {
  await browser.close();
}
done();

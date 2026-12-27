#!/usr/bin/env node
/**
 * 🔁 SAMEFEEL (J, 6 Dec 2026: "the physics are also not 1 to 1 in the builder to the game"). Red on the base, green on
 * the branch. No server. The same keys go through two players, tick by tick:
 *   - THE GAME: a plain model written from Minecraft's rules (LivingEntity.aiStep / travel / jumpFromGround, 20 ticks a
 *     second) and the mod's afterMove hooks (slide/SlidePhysics.java + SlideSlamClient, WebShooterClient + WebRope),
 *     on flat ground and one wall;
 *   - THE BUILDER: src/features/playtest/physics.ts, stepped at Play's 480 steps a second.
 * The feet must agree at every tick within 0.01 block:
 *   1. walk 40 ticks; 2. sprint 20 ticks, then a sprint-jump to touchdown; 3. fall from 10 blocks;
 *   4. sprint 20 ticks, then crouch in Frost Walker boots: the long Titanfall slide for 20 ticks (its speed too), and
 *      without the boots a shorter one (the default since 1ee11abf3); 5. one web zip to a wall, to its perch;
 *   6. the same 2 s walked at 60 fps and at 480 steps a second land on the same tick places (frame-rate free).
 *
 *   node tests/samefeel.mjs
 *
 * Covers: src/features/playtest/physics.ts
 */
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const P = await import("../src/features/playtest/physics.ts");
const { useModPhysics } = await import("../src/features/play/modPhysics.ts");
const TOL = 0.01;
/* The plain game: no ring, so no super speed (FAST builds only with the ring on). */
P.TUNE.superSprint = P.TUNE.sprint;

/* ───────────── The game's model, from the Java (not from physics.ts) ───────────── */
const G = 0.08, FALL = 0.98, GROUND = 0.6 * 0.91, AIR = 0.91, WALK = 0.1, SPRINT_K = 1.3, SNEAK = 0.3, JUMP = 0.42;
const SL = { SPRINT: 0.286, ENTRY: 1.3, FRICTION: 0.98, SLOPE: 0.08, END: 0.12, MOST: 0.9, START: 0.2 };
const W = { DRAG: 0.99, ZIP_PULL: 80, ZIP_TOP: 36, ZIP_WEIGHT: 0.1, ARRIVE: 1.5, PERCH: 10, LINE_SPEED: 160, HAND_UP: 1.9 };
/** A wall's near face (blocks x -5..5, y 0..10 at z -21..-20), or none. */
function game(start, wall) {
  const s = { pos: [...start], dm: [0, start[1] <= 0 ? -G * FALL : 0, 0], onGround: start[1] <= 0, sprint: false, wasSprint: false, wasShift: false,
    jumpDelay: 0, slide: null, zip: null, perch: 0, pulling: 0 };
  /** Entity.move on flat ground (and the wall): y first, then x, z. */
  const move = (d) => {
    const before = [...s.pos];
    let ny = s.pos[1] + d[1], vCol = false;
    if (ny < 0) { ny = 0; vCol = true; }
    s.pos[1] = ny;
    s.pos[0] += d[0];
    let nz = s.pos[2] + d[2], hCol = false;
    if (wall && nz - 0.3 < -20 && s.pos[2] - 0.3 >= -20 - 1e-9) { nz = -20 + 0.3; hCol = true; }
    s.pos[2] = nz;
    if (vCol) s.dm[1] = 0;
    if (hCol) s.dm[2] = 0;
    s.onGround = vCol && d[1] < 0;
    return { moved: s.pos.map((v, i) => v - before[i]), hCol };
  };
  /** One tick. keys: {w, sprint, shift, jump, zipAt (a point: shoot), zip (held)} ; yaw 0 looks along -Z. */
  return (k) => {
    /* The mod's line flies before the move (WebShooterClient.beforeMove). */
    if (k.zipAt && !s.zip) { s.zip = { at: k.zipAt, fly: Math.hypot(k.zipAt[0] - s.pos[0], k.zipAt[1] - s.pos[1] - W.HAND_UP, k.zipAt[2] - s.pos[2]) }; s.pulling = 0; }
    if (!k.zip) s.zip = null;
    if (s.zip && s.zip.fly > 0) s.zip.fly = Math.max(0, s.zip.fly - W.LINE_SPEED / 20);
    /* LocalPlayer: sprint on with W held, off when crouching. */
    s.sprint = !!(k.sprint && k.w && !k.shift);
    /* LivingEntity.aiStep. */
    for (let i = 0; i < 3; i++) if (Math.abs(s.dm[i]) < 0.003) s.dm[i] = 0;
    if (!k.jump) s.jumpDelay = 0; else if (s.jumpDelay > 0) s.jumpDelay--;
    if (k.jump && s.onGround && s.jumpDelay === 0) {
      s.dm[1] = Math.max(JUMP, s.dm[1]);
      if (s.sprint) s.dm[2] -= 0.2;
      s.jumpDelay = 10;
    }
    const f = s.onGround ? GROUND : AIR;
    const speed = s.onGround ? WALK * (s.sprint ? SPRINT_K : 1) : s.sprint ? 0.026 : 0.02;
    const zza = (k.w ? 1 : 0) * 0.98 * (k.shift ? SNEAK : 1);
    s.dm[2] -= zza * speed;
    const { moved, hCol } = move([...s.dm]);
    s.dm = [s.dm[0] * f, (s.dm[1] - G) * FALL, s.dm[2] * f];
    /* WebShooterClient.afterMove. */
    const held = s.zip && s.zip.fly <= 0;
    if (s.perch > 0) { s.perch--; s.dm = [0, 0, 0]; }
    else if (held) {
      if (!s.onGround) s.dm = [s.dm[0] * W.DRAG / AIR, s.dm[1] / FALL * W.DRAG, s.dm[2] * W.DRAG / AIR];
      s.pulling++;
      const d = [s.zip.at[0] - s.pos[0], s.zip.at[1] - s.pos[1] - W.HAND_UP, s.zip.at[2] - s.pos[2]], dl = Math.hypot(...d);
      const stalled = s.pulling > 4 && Math.hypot(...moved) < 0.05;
      if (dl < W.ARRIVE || stalled) { s.zip = null; s.perch = W.PERCH; s.dm = [0, 0, 0]; }
      else {
        s.dm = s.dm.map((v, i) => v + (d[i] / dl) * (W.ZIP_PULL / 400) + (i === 1 ? G * FALL * (1 - W.ZIP_WEIGHT) : 0));
        const l = Math.hypot(...s.dm), top = W.ZIP_TOP / 20;
        if (l > top) s.dm = s.dm.map((v) => (v * top) / l);
      }
    }
    /* SlideSlamClient.afterMove (the slide only). */
    const flat = Math.hypot(moved[0], moved[2]);
    if (!s.slide) {
      if (s.onGround && k.shift && !s.wasShift && (s.wasSprint || flat >= SL.START)) {
        const dir = flat > 1e-2 ? [moved[0] / flat, moved[2] / flat] : [0, -1];
        s.slide = { dir, speed: Math.min(SL.MOST, Math.max(flat, SL.SPRINT) * SL.ENTRY) };
        s.dm[0] = dir[0] * s.slide.speed; s.dm[2] = dir[1] * s.slide.speed;
      }
    } else if (!s.onGround || !k.shift || hCol) s.slide = null;
    else {
      s.slide.speed = Math.max(0, Math.min(SL.MOST, s.slide.speed * SL.FRICTION - moved[1] * SL.SLOPE));
      if (s.slide.speed < SL.END) s.slide = null;
      else { s.dm[0] = s.slide.dir[0] * s.slide.speed; s.dm[2] = s.slide.dir[1] * s.slide.speed; }
    }
    s.wasShift = !!k.shift;
    s.wasSprint = s.sprint;
    return { pos: [...s.pos], moved, slide: s.slide?.speed ?? 0 };
  };
}

/* ───────────── The Builder, at Play's rate ───────────── */
function builder(start, boxes) {
  const world = P.worldOf(boxes);
  const p = P.newPlayer(start, 0, 0);
  p.onGround = start[1] <= 0;
  const per = Math.round(P.STEPS_PER_SECOND / 20);
  return {
    p,
    tick(k) {
      const input = { forward: !!k.w, sprint: !!k.sprint, crouch: !!k.shift, jump: !!k.jump, zip: !!k.zip, yaw: 0, pitch: k.pitch ?? 0 };
      for (let i = 0; i < per; i++) P.step(world, p, input, 1 / P.STEPS_PER_SECOND);
      return { pos: [...(p.clock?.at ?? p.pos)], slide: p.slide?.speed ?? 0 };
    },
  };
}

/** Runs `keys(t)` for `n` ticks through both; the worst gap over every tick. */
function compare(name, start, n, keys, { wall = false, slide = false } = {}) {
  const g = game(start, wall), b = builder(start, wall ? [{ min: [-5, 0, -21], max: [5, 10, -20] }] : []);
  let worst = 0, at = -1, gs = null, bs = null, slideGap = 0;
  for (let t = 0; t < n; t++) {
    const k = keys(t), a = g(k), c = b.tick(k);
    const d = Math.hypot(a.pos[0] - c.pos[0], a.pos[1] - c.pos[1], a.pos[2] - c.pos[2]);
    if (d > worst) { worst = d; at = t; }
    if (slide) slideGap = Math.max(slideGap, Math.abs(a.slide - c.slide));
    gs = a; bs = c;
  }
  const f = (v) => v.map((x) => x.toFixed(3)).join(", ");
  check(name, worst <= TOL && slideGap <= 1e-3, `worst ${worst.toFixed(4)} b${at >= 0 ? ` at tick ${at + 1}` : ""}${slide ? `, slide speed gap ${slideGap.toFixed(4)} b/t` : ""}; end game [${f(gs.pos)}] builder [${f(bs.pos)}]`);
  return { g: gs, b: bs };
}

compare("1. walk 40 ticks: the feet agree every tick", [0, 0, 0], 40, () => ({ w: true }));
compare("2. sprint 20 ticks, then a sprint-jump to touchdown", [0, 0, 0], 40, (t) => ({ w: true, sprint: true, jump: t === 20 }));
compare("3. fall from 10 blocks: every tick and the touchdown", [0, 10, 0], 40, () => ({}));
const slideKeys = (t) => ({ w: true, sprint: t < 20, shift: t >= 20 });
const boots = useModPhysics.getState().frostWalker;
check("4. the boots are off unless you put them on", boots === false, `frostWalker ${boots}`);
useModPhysics.setState({ frostWalker: true });
const sl = compare("4a. sprint 20 ticks, then crouch in Frost Walker boots: the slide for 20 ticks", [0, 0, 0], 40, slideKeys, { slide: true });
useModPhysics.setState({ frostWalker: boots });
check("4b. the slide is still going after 20 ticks, faster than a walk", sl.b.slide > 0.13, `builder slide ${(sl.b.slide * 20).toFixed(2)} b/s, game ${(sl.g.slide * 20).toFixed(2)} b/s`);
{
  /** How far the slide itself carries you, and its ticks, held until it ends. */
  const slideOf = (frostWalker) => {
    useModPhysics.setState({ frostWalker });
    const b = builder([0, 0, 0], []);
    let from = 0, at = 0, ticks = 0;
    for (let t = 0; t < 200; t++) {
      const c = b.tick(slideKeys(t));
      if (t === 19) from = c.pos[2];
      if (c.slide > 0) { ticks++; at = c.pos[2]; }
      else if (ticks) break;
    }
    useModPhysics.setState({ frostWalker: boots });
    return { far: from - at, ticks };
  };
  const plain = slideOf(false), frost = slideOf(true);
  check("4c. the plain slide is a real slide, and shorter than the boots' glide", plain.ticks > 5 && plain.far > 1 && plain.far < frost.far && plain.ticks < frost.ticks,
    `plain ${plain.far.toFixed(2)} b in ${plain.ticks} ticks, boots ${frost.far.toFixed(2)} b in ${frost.ticks} ticks`);
}
const zp = compare("5. one web zip to a wall 20 blocks off, to its perch", [0, 0, 0], 60, (t) => ({ zip: true, zipAt: t === 0 ? [0, 1.62, -20] : null }), { wall: true });

check("5b. the zip reached the wall and perched", zp.b.pos[2] < -18.5, `builder feet z ${zp.b.pos[2].toFixed(2)}, game ${zp.g.pos[2].toFixed(2)}`);

/* 6. Frame-rate free: the same 2 s at 60 fps and at 480 steps a second. */
{
  const world = P.worldOf([]);
  const a = P.newPlayer([0, 0, 0]), b = P.newPlayer([0, 0, 0]);
  a.onGround = b.onGround = true;
  const input = (t) => ({ forward: true, sprint: true, jump: t > 0.5 && t < 0.6, yaw: 0, pitch: 0 });
  for (let i = 0; i < 120; i++) P.step(world, a, input(i / 60), 1 / 60);
  for (let i = 0; i < 960; i++) P.step(world, b, input(i / 480), 1 / 480);
  const pa = a.clock?.at ?? a.pos, pb = b.clock?.at ?? b.pos;
  const d = Math.hypot(pa[0] - pb[0], pa[1] - pb[1], pa[2] - pb[2]);
  check("6. 2 s at 60 fps and at 480 steps a second end on the same place", d < 1e-6, `gap ${d.toExponential(2)} b`);
}

process.exit(done());

// 🔦 FPLAB2: writes the game-matched takes from the Lantern Ring mod's own numbers (site-10, read only):
//   - lantern-charge.json: the "Game" take first (ChargeMotion / ChargePoses / LanternFirstPerson / LanternGlare)
//   - ring-construct.json: the ring construct clip (RingFirstPerson aim poses, HeldConstructs wall size)
// Run `node src/features/fplab/clips/gen-game.mjs` after changing a number here. Every number names its Java line;
// paths are under site-10/src/{client,main}/java/com/sparky/lanternring/.
import { readFileSync, writeFileSync } from "node:fs";

const here = new URL(".", import.meta.url);
// 🏊 SAMEFEEL2: every charge number comes from game-numbers.json, which mod-numbers.mjs READS out of the mod's Java files
// (with each one's file:line): no hand-kept copy here. Run mod-numbers.mjs, then this.
const GAME = JSON.parse(readFileSync(new URL("game-numbers.json", here), "utf8"));
const N = (k) => { const n = GAME.numbers[k]; if (!n) throw new Error(`${k} missing from game-numbers.json`); return n.value; };
const r2 = (x) => Math.round(x * 1000) / 1000;
const v = (a) => a.map(r2);
const deg = (rad) => r2((rad * 180) / Math.PI);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }; // ChargeMotion.java:173-176
const lerp = (a, b, k) => a + (b - a) * k;
const lerp3 = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));
const TICK = 0.05;

// ---- the charge timeline (ticks) ---------------------------------------------------------------------------------
const ticks = (s) => Math.max(1, Math.round(s / TICK));
const HOLD = ticks(N("charge_hold")); //   LanternCharge.hold()
const REACH = Math.max(4, ticks(N("charge_reach"))); // LanternCharge.reach() (min 4)
const CHARGE = REACH + Math.max(10, ticks(N("charge_time"))); // LanternCharge.charge() = reach + charge_time
const DONE = HOLD + CHARGE; // LanternCharge.done() = hold() + charge()
const SETTLE = N("SETTLE");
const SNAP = N("SNAP");
const SHOW_END = N("SHOW_END"), LINE_START = N("LINE_START"), LINE_END = N("LINE_END"), PULL_START = N("PULL_START");
const RAISE_END = N("RAISE_END");
const HOVER = N("HOVER");

/** ChargeMotion.at (ChargeMotion.java:37-57): show, line, pull, raise weights `t` ticks in; `pin` ticks the ring stays
 * seated after full (ChargeMotion.pin: the Dark Lantern G3's afterglow, 0 for the others). */
function weights(t, pin = 0) {
  if (t < HOLD) return { show: 0, line: 0, pull: 0, raise: 0.12 * smooth(t / HOLD) };
  if (t < DONE) {
    const u = (t - HOLD) / REACH;
    const x = clamp((u - PULL_START) / (1 - PULL_START), 0, 1);
    return { show: smooth(u / SHOW_END), line: smooth((u - LINE_START) / (LINE_END - LINE_START)), pull: x * x * x, raise: 0.12 + 0.88 * smooth(u / RAISE_END) };
  }
  const a = t - DONE - pin;
  if (a < 0) return { show: 1, line: 1, pull: 1, raise: 1 };
  const pop = 1 - smooth(a / SNAP), back = 1 - smooth((a - 1) / (SETTLE - 1));
  return { show: back, line: back, pull: pop, raise: back };
}
/** ChargeMotion.built (ChargeMotion.java:86-89): 0..1 of the light built since the ring hit the port. */
const built = (t) => clamp((t - HOLD - REACH) / Math.max(1, DONE - HOLD - REACH), 0, 1);

// ---- 1st person, ring hand (right): RingFirstPerson ---------------------------------------------------------------
const FORWARD = [N("FORWARD_FIST"), N("FORWARD_ELBOW"), N("FORWARD_BACK")]; // RingFirstPerson.java:73-75 (default RING_FORWARD, LabSettings.java:79)
const SHOW = [N("SHOW_FIST"), N("SHOW_ELBOW"), N("SHOW_BACK")]; // RingFirstPerson.java:88-90
const AIM = [[0.17, -0.2, -0.95], [0.4, -0.5, -0.2], [0, 1, 0]]; //       RingFirstPerson.java:81-83
const GUARD = [[0.2, -0.24, -0.74], [0.42, -0.46, -0.32], [0, 0.7, 1]]; // RingFirstPerson.java:99-101
// The lens: the lab has no lens point, so it is placed off the raised lantern (BELIEVED, see fplab2.md): the raised
// handle top GRIP_RAISED (LanternFirstPerson.java:46), the lantern hanging below it, its port turned
// raisedYaw = 40 deg toward the ring hand (LanternFirstPerson.java:72), the lens ~0.08 out along that normal.
const yaw = (N("raisedYaw") * Math.PI) / 180;
const NORMAL = [Math.sin(yaw), 0, Math.cos(yaw)];
// It hangs hangSide = 0.1 toward the middle from the fist (LanternFirstPerson.java:79, 230); centre ~0.15 under the top.
const LENS = [-0.02 + 0.1 + 0.08 * NORMAL[0], -0.04 - 0.15, -1.3 + 0.08 * NORMAL[2]];
const INTO = NORMAL.map((x) => -x);
// pressRing (RingFirstPerson.java:300-307): back of the hand up, then turned pressRoll = 90 deg (line 96) about the
// arm: thumb up, knuckles down; the back of the hand ends up level, facing away from the lantern side.
const BACK_PRESS = [NORMAL[2], 0, -NORMAL[0]].map((x) => -x);
const atLens = (off) => { const fist = LENS.map((x, i) => x + NORMAL[i] * off); return [fist, fist.map((x, i) => x - INTO[i] * 0.6), BACK_PRESS]; };
const LINE = atLens(HOVER), PRESS = atLens(0);
const blendAim = (a, b, w) => (w <= 0 ? a : w >= 1 ? b : [lerp3(a[0], b[0], w), lerp3(a[1], b[1], w), lerp3(a[2], b[2], w)]);

// ---- 1st person, lantern hand (left): LanternFirstPerson ----------------------------------------------------------
const GRIP = N("GRIP"), SHOULDER = N("SHOULDER"); //            LanternFirstPerson.java:44-45
const GRIP_RAISED = N("GRIP_RAISED"), SHOULDER_RAISED = N("SHOULDER_RAISED"); // LanternFirstPerson.java:46, 51
const GRIP_LIFT = N("GRIP_LIFT"); //                                          LanternFirstPerson.java:56
const curve = (a, m, b, t) => a.map((x, i) => (1 - t) * (1 - t) * x + 2 * (1 - t) * t * m[i] + t * t * b[i]); // LanternFirstPerson.java:510-513
const LANTERN_BACK = [0, 1, 0.6]; //                                                LanternFirstPerson.java:203

// ---- 3rd person: ChargePoses (radians, right-handed player) -------------------------------------------------------
const lanternX = N("lanternX"), lanternY = N("lanternY"), lanternZ = N("lanternZ"); // ChargePoses.java:13 (left arm of a right-handed player: y = -fl*lanternY, z = fl*-lanternZ, fl = -1)
const showX = N("showX"), showY = N("showY"), showZ = N("showZ"); //        ChargePoses.java:15
const lineX = N("lineX"), lineY = N("lineY"), lineZ = N("lineZ"); //          ChargePoses.java:20
const pressX = N("pressX"), pressY = N("pressY"), pressZ = N("pressZ"); //        ChargePoses.java:22

// ---- the lantern's light: LanternGlare.light (LanternGlare.java:109-127) ------------------------------------------
const IDLE = N("IDLE"), PEAK = N("PEAK"); //   LanternGlare.java:34, 36
const LANTERN_SETTLE = ticks(N("lantern_settle")); //    RingTuning.java:162 lantern_settle 0.6 s
function light(t) {
  if (t < HOLD) return IDLE + 0.25 * (t / HOLD); // LanternFirstPerson.glow (java:529-533), flicker left out
  if (t < DONE) { const x = (t - HOLD) / (DONE - HOLD); return 1 + 1.4 * x + 2.6 * x * x; } // java:117 without the flicker
  const a = t - DONE;
  if (a < PEAK) return 5;
  const s = clamp((a - PEAK) / LANTERN_SETTLE, 0, 1);
  return IDLE + (4 - IDLE) * (1 - s) ** 3;
}

// ---- 🏊 SAMEFEEL3: the lantern after the ring touches the port (ChargeMotion.java:119-200) --------------------------
const SWING = N("SWING"), SWING_REST = N("SWING_REST"), LEAN = N("LEAN"), TILT = N("TILT"), MEET = N("MEET"), PROP = N("PROP"), KNOCK = N("KNOCK");
const SLOT_REST = N("SLOT_REST");
/** ChargeMotion.pin (java:66-68): the Dark Lantern G3 keeps the ring seated through its afterglow (LanternFirstPerson
 * CLIMAX + HOLD + FLASH + UNDO, java:492-494) less PIN_BEFORE: it pulls out a second before the glow has ended. */
const AFTERGLOW = N("CLIMAX") + N("HOLD") + N("FLASH") + N("UNDO");
const PIN = AFTERGLOW - N("PIN_BEFORE");
/** Ticks since the ring hit the port (ChargeMotion.onPort, java:109-112), -1 off it. */
const onPort = (t) => { const c = t - HOLD - REACH; return t < 0 || c < 0 || t >= DONE ? -1 : c; };
/** ChargeMotion.swing (java:186-193): the floating / hanging lantern knocked back on its handle, a dying pendulum. */
function swing(t) {
  const c = t - HOLD - REACH;
  if (t < 0 || c < 0) return 0;
  const a = t - DONE;
  if (a >= 0) return SWING_REST * (1 - smooth(a / 6)) - 0.45 * SWING * Math.exp(-a / 6) * Math.sin(a * 0.6);
  return SWING_REST * smooth(c / 4) + SWING * Math.exp(-c / 6) * Math.sin(c * 0.6);
}
/** ChargeMotion.tilt (java:146-154): top tipped toward you; knocked away when the ring sticks, springs back propped. */
function tilt(t, raise, pull) {
  const base = TILT * raise, c = t - HOLD - REACH, a = t - DONE;
  if (a >= 0) return base + PROP * (1 - smooth(a / (SETTLE * 0.6)));
  if (c < 0) return base + MEET * pull;
  return base + PROP + Math.exp(-c / 3) * ((MEET - PROP) * Math.cos(c) - KNOCK * Math.sin(c));
}
/** ChargeMotion.shift (java:157-164): blocks toward you as the ring comes on. */
function shift(t, pull) {
  const c = t - HOLD - REACH, a = t - DONE;
  if (a >= 0) return 0.025 * (1 - smooth(a / (SETTLE * 0.6)));
  if (c < 0) return 0.045 * pull;
  return 0.025 + 0.02 * (1 - smooth(c / 5));
}
/** ChargeMotion.lean (java:170-177): 0..1 tipped over onto the ring. */
function lean(t) {
  const c = t - HOLD - REACH, a = t - DONE;
  if (c < 0) return 0;
  if (a < 0) return smooth(c / 6);
  return 1 - smooth(a / (SETTLE * 0.6));
}
/** ChargeMotion.lanternPull (java:124-128): drawn toward the ring hand, knocked back a little as it hits. */
function lanternPull(c) {
  if (c < 0) return 0;
  return 0.022 * smooth(built(c + HOLD + REACH)) - 0.018 * Math.exp(-c / 2.2) * Math.sin(c * 1.4);
}
/** Rotations about x then y, as the lab applies the float's swing and turn (degrees). */
function turnXY(v, xDeg, yDeg) {
  const y = (yDeg * Math.PI) / 180, x = (xDeg * Math.PI) / 180;
  const a = [v[0] * Math.cos(y) + v[2] * Math.sin(y), v[1], -v[0] * Math.sin(y) + v[2] * Math.cos(y)];
  return [a[0], a[1] * Math.cos(x) - a[2] * Math.sin(x), a[1] * Math.sin(x) + a[2] * Math.cos(x)];
}

/**
 * The floating lantern (LanternFirstPerson.java:283-304, summoned from its slot: always FLOAT, java:194): its handle top
 * glides SLOT_REST → GRIP_RAISED by the raise, the lens turns raisedYaw by the raise, it swings on contact. The lens the
 * ring hand docks on follows it (RingFirstPerson.java:193 reads the drawn lantern's lens), so the swing moves the fist.
 */
function floatAt(t, w) {
  const p = lerp3(SLOT_REST, GRIP_RAISED, w.raise);
  const sw = swing(t), turn = N("raisedYaw") * w.raise;
  // The lens: ~0.15 under the handle top and 0.08 out on the port's face (BELIEVED as for the held one, fplab2.md).
  const off = turnXY([0, -0.15, 0.08], sw, turn), normal = turnXY([0, 0, 1], sw, turn);
  return { p, r: [sw, turn, 0], lens: p.map((x, i) => x + off[i]), normal };
}
const aimAt = (lens, normal, off) => {
  const fist = lens.map((x, i) => x + normal[i] * off);
  return [fist, fist.map((x, i) => x + normal[i] * 0.6), [normal[2], 0, -normal[0]].map((x) => -x)];
};

/** `at` "hand": the lantern in the off hand (two buttons); "float": summoned (Shift + R, right button). `g3`: the Dark
 * Lantern G3's afterglow, the ring seated through it. */
function gameCharge({ at = "hand", g3 = false } = {}) {
  const pin = g3 ? PIN : 0;
  const end = DONE + pin + SETTLE + 4;
  const armR = [], armL = [], tpR = [], tpL = [], glow = [], shake = [], lantern = [];
  for (let t = 0; t <= end; t++) {
    const w = weights(t, pin);
    const s = r2(t * TICK);
    if (at === "float") {
      const f = floatAt(t, w);
      lantern.push({ t: s, p: v(f.p), r: v(f.r), raise: r2(w.raise) });
    } else {
      // LanternFirstPerson.java:253-263: drawn in to the ring hand (+x), toward you (+z), tipped, leaned, turned.
      const turn = N("raisedYaw") * smooth((w.raise - 0.3) / 0.7);
      lantern.push({ t: s, p: v([lanternPull(onPort(t)), 0, shift(t, w.pull)]), r: v([tilt(t, w.raise, w.pull), turn, LEAN * lean(t)]), raise: r2(w.raise) });
    }
    if (t % 2) continue;
    // RingFirstPerson.render (java:183-191): rest → show → line → press, one blend after another.
    const f = at === "float" ? floatAt(t, w) : null;
    let a = blendAim(FORWARD, SHOW, w.show);
    a = blendAim(a, f ? aimAt(f.lens, f.normal, HOVER) : LINE, w.line);
    a = blendAim(a, f ? aimAt(f.lens, f.normal, 0) : PRESS, w.pull);
    armR.push({ t: s, aim: [v(a[0]), v(a[1]), v(a[2])] });
    const grip = curve(GRIP, GRIP_LIFT, GRIP_RAISED, w.raise);
    if (at === "hand") armL.push({ t: s, aim: [v(grip), v(lerp3(SHOULDER, SHOULDER_RAISED, w.raise)), LANTERN_BACK] });
    // ChargePoses.pose (java:44-59), right-handed: fl = -1, fr = 1; the buzz is left to the shake track.
    const lift = -0.45 * Math.sin(clamp(w.raise * 1.15, 0, 1) * Math.PI);
    tpL.push({ t: s, r: [deg(lerp(0, lanternX + lift, w.raise)), deg(lerp(0, lanternY, w.raise)), deg(lerp(0, lanternZ, w.raise))] });
    let sx = lerp(showX, lineX, w.line), sy = lerp(showY, lineY, w.line), sz = lerp(showZ, lineZ, w.line);
    sx = lerp(sx, pressX, w.pull); sy = lerp(sy, pressY, w.pull); sz = lerp(sz, pressZ, w.pull);
    const reach = Math.max(w.show, w.line);
    tpR.push({ t: s, r: [deg(lerp(0, sx, reach)), deg(lerp(0, sy, reach)), deg(lerp(0, sz, reach))] });
    glow.push({ t: s, v: r2(g3 && t >= DONE ? darkGlow(t - DONE) : light(t)) });
    // ChargeMotion.buzz (java:167-171): 0.0025 * built^2, x6 in 3rd person (ChargePoses.java:45) = 0.86 deg at full;
    // the lab's shake 1 = 3 deg, so full buzz is shake 0.29. Gone the moment the ring jumps off.
    const b = t < DONE ? built(t) : 0;
    shake.push({ t: s, v: r2(0.29 * b * b) });
  }
  const lanternTrack = { at, keys: thin(lantern) };
  if (at === "float") return {
    ...thinned({ armR, armL, tpR, tpL, glow, shake }),
    id: g3 ? "game-float-g3" : "game-float",
    label: g3 ? "Game: floating, Dark Lantern G3" : "Game: floating (Shift + R)",
    note: `The summoned lantern as the mod draws it (${GAME.from.ref} ${GAME.from.commit}): it floats beside you and never goes into a hand (LanternFirstPerson.java:194). Hold right click: in ${HOLD * TICK} s it starts to rise, glides in front of you and turns its port to the ring hand while the ring hand shows the ring, lines up and is pulled on (${REACH * TICK} s); the ring knocks it back on its handle and it swings like a pendulum (${SWING} deg, dying), the light builds over ${r2((DONE - HOLD - REACH) * TICK)} s, ${g3 ? `then the G3's afterglow (${r2(AFTERGLOW * TICK)} s): the ring stays seated until a second before it ends` : "the ring jumps off, the lantern swings forward a little"} and it floats back down.`,
    duration: r2(end * TICK),
    ring: true,
    lantern: lanternTrack,
  };
  return {
    id: "game",
    label: "Game (as in the mod)",
    ...thinned({ armR, armL, tpR, tpL, glow, shake }),
    note: `The mod's own charge, numbers read from its files (${GAME.from.ref} ${GAME.from.commit}): ${HOLD * TICK} s hold, the lantern rises in the off hand, the ring hand shows the ring, lines up off the port and the port pulls it on (${REACH * TICK} s), the light builds over ${r2((DONE - HOLD - REACH) * TICK)} s to 5 with a buzz, the ring jumps off and the arms settle (${SETTLE * TICK} s). ChargeMotion, ChargePoses, RingFirstPerson, LanternFirstPerson, LanternGlare, RingTuning.`,
    duration: r2(end * TICK),
    itemHand: "L",
    ring: true,
    lantern: lanternTrack,
  };
}

/** The tracks with the keys a straight line between their neighbours gives back dropped (the arm's aim within 2 mm,
 * the 3rd-person arm within 0.25 deg, glow 0.001, shake 0.003). */
function thinned(k) {
  return {
    fp: k.armL.length ? { arm: thinBy(k.armR, 0.002), armL: thinBy(k.armL, 0.002) } : { arm: thinBy(k.armR, 0.002) },
    tp: { armR: thinBy(k.tpR, 0.25), armL: thinBy(k.tpL, 0.25) },
    glow: thinBy(k.glow, 0.001),
    shake: thinBy(k.shake, 0.003),
  };
}
/** Drops the keys a straight line between the kept ones gives back within `tol` (every number of a key but its time). */
function thinBy(keys, tol) {
  if (keys.length < 3) return keys;
  const nums = (k) => Object.entries(k).filter(([n]) => n !== "t").flatMap(([, x]) => (Array.isArray(x) ? x.flat() : [x]));
  const out = [keys[0]];
  let from = 0;
  for (let i = 1; i < keys.length - 1; i++) {
    const a = keys[from], c = keys[i + 1], na = nums(a), nc = nums(c);
    let ok = true;
    for (let j = from + 1; j <= i && ok; j++) {
      const k = (keys[j].t - a.t) / (c.t - a.t);
      ok = nums(keys[j]).every((x, n) => Math.abs(x - (na[n] + (nc[n] - na[n]) * k)) < tol);
    }
    if (!ok) { out.push(keys[i]); from = i; }
  }
  out.push(keys[keys.length - 1]);
  return out;
}
/** Drops the keys a straight line between the kept ones gives back within 0.002 blocks / 0.25 deg / 0.005 raise. */
function thin(keys) {
  const out = [keys[0]];
  for (let i = 1; i < keys.length - 1; i++) {
    const a = out[out.length - 1], c = keys[i + 1];
    // Keep key i if any key between the last kept one and i + 1 is off the straight line between them.
    let ok = true;
    for (let j = keys.indexOf(a) + 1; j <= i && ok; j++) {
      const b = keys[j], k = (b.t - a.t) / (c.t - a.t), m = (x, y) => x + (y - x) * k;
      ok = b.p.every((x, n) => Math.abs(x - m(a.p[n], c.p[n])) < 0.002) && b.r.every((x, n) => Math.abs(x - m(a.r[n], c.r[n])) < 0.25) && Math.abs(b.raise - m(a.raise, c.raise)) < 0.005;
    }
    if (!ok) out.push(keys[i]);
  }
  out.push(keys[keys.length - 1]);
  return out;
}

/** The Dark Lantern G3's light after full (LanternFirstPerson.darkLight, java:519-535): charge 1 → 1.4 over CLIMAX, held
 * through HOLD + FLASH, then "the colour coming undone" over UNDO. The lab's glow is 5 at full: 5 x the charge
 * (BELIEVED: the G3 draws charge frames, not a brightness; the flash pulse is left out so the full plateau stays flat). */
function darkGlow(a) {
  const CLIMAX = N("CLIMAX"), HELD = N("HOLD") + N("FLASH"), UNDO = N("UNDO");
  const c = a < CLIMAX + HELD ? 1 + 0.4 * smooth(a / CLIMAX) : 1.4 * (1 - smooth((a - CLIMAX - HELD) / UNDO));
  return Math.max(IDLE, 5 * c);
}

// ---- the ring construct --------------------------------------------------------------------------------------------
const aim = (p) => [v(p[0]), v(p[1]), v(p[2])];
/** 3rd-person pointing: FlightPoses.java:261-262, the arm along the look: xRot = head.xRot - PI/2 (level look: -90). */
const POINT_TP = [-90, 0, 0];
const REST_TP = [0, 0, 0];
const ringTake = (id, label, note, construct, fpPose, extra = {}) => {
  const { fadeAt, goneAt } = construct;
  return {
    id, label, note,
    duration: r2(goneAt + 0.5),
    ring: true,
    fp: { arm: extra.fpArm ?? [
      { t: 0, aim: aim(FORWARD) },
      { t: 0.25, aim: aim(fpPose) }, // the punch out (FlightPoses.localPoint blend; its speed is BELIEVED)
      { t: r2(fadeAt - 0.2), aim: aim(fpPose) },
      { t: r2(goneAt), aim: aim(FORWARD) },
    ] },
    tp: { armR: [
      { t: 0, r: REST_TP }, { t: 0.25, r: extra.tpPose ?? POINT_TP }, { t: r2(fadeAt - 0.2), r: extra.tpPose ?? POINT_TP }, { t: r2(goneAt), r: REST_TP },
    ] },
    glow: [{ t: 0, v: 0.6 }, { t: 0.25, v: 2.2 }, { t: r2(construct.start + construct.spread + 0.6), v: 3 }, { t: r2(fadeAt), v: 1.4 }, { t: r2(goneAt), v: 0.6 }],
    construct,
    tpCam: extra.tpCam ?? [[2.2, 2.6, 4.6], [0, 1.6, -1.5]],
  };
};

function ringConstruct() {
  return {
    id: "ring-construct",
    name: "Ring construct",
    item: "ring",
    slot: "construct",
    takes: [
      ringTake("game-wall", "Game: the Wall",
        "As in the mod: the arm punches out to aim (RingFirstPerson AIM_FIST) and the 9x9 Wall stands 3 blocks ahead (HeldConstructs.placeWall), but formed J's way: random points light, circles spread and join.",
        { shape: "wall", anchor: "world", at: [0, 0.5, -3], cell: 1, size: [9, 9], start: 0.3, spread: 0.5, speed: 6, points: 7, fadeAt: 3.4, goneAt: 4.0, opacity: 0.55, seed: 7 },
        AIM),
      ringTake("shield", "Shield in front",
        "The fist pushes straight out (RingFirstPerson GUARD_FIST) and a round shield forms a step ahead from a few points, finer cells.",
        { shape: "disc", anchor: "world", at: [0.2, 1.45, -1.5], cell: 0.22, size: [4], start: 0.25, spread: 0.35, speed: 9, points: 5, fadeAt: 3.0, goneAt: 3.5, opacity: 0.5, seed: 3 },
        GUARD, { tpCam: [[1.8, 2.2, 3.4], [0, 1.4, -1]] }),
      ringTake("fist-hammer", "Hammer round the fist",
        "Cast like a spell: the fist comes up and a hammer forms round it from points on the handle and head, a solid 3D construct (mod-design 62).",
        { shape: "hammer", anchor: "fist", at: [0, 0.03, 0.12], cell: 0.08, size: [7, 3, 6], start: 0.3, spread: 0.4, speed: 14, points: 6, fadeAt: 3.0, goneAt: 3.5, opacity: 0.6, seed: 11 },
        SHOW, { tpPose: [-110, -10, 0], tpCam: [[1.6, 2.2, 2.6], [0.2, 1.7, -0.6]] }),
      /* 🫨 FEELPACK (J, 16 Dec: "lantern capabilities"; Gemini's pack): three more, each formed from random points (mod-design 8). */
      ringTake("beam-lance", "Lance from the fist",
        "The arm aims (RingFirstPerson AIM_FIST) and a long lance of light forms out from the fist along the look, guard first, points spreading to the tip. Not in the mod yet.",
        { shape: "lance", anchor: "fist", at: [0, 0.03, -0.1], cell: 0.08, size: [22, 4], start: 0.2, spread: 0.3, speed: 18, points: 5, fadeAt: 3.0, goneAt: 3.5, opacity: 0.6, seed: 17 },
        AIM),
      ringTake("cage-dome", "Dome over you",
        "The fist comes up (SHOW_FIST) and the Dome forms round you from points all over it, 4.5 blocks out (HeldConstructs DOME_RADIUS), see-through like the blue hex Dome (mod-design 45).",
        { shape: "dome", anchor: "world", at: [0, 0, 0], cell: 0.5, size: [9], start: 0.3, spread: 0.6, speed: 8, points: 8, fadeAt: 3.6, goneAt: 4.2, opacity: 0.45, seed: 21 },
        SHOW, { tpCam: [[7, 5, 9], [0, 1.5, 0]] }),
      ringTake("blade-slash", "Blade slash",
        "A blade forms up out of the fist (SHOW_FIST), then cuts down and forward with the edge leading (mod-design 62: heavy, a short charge, never fast) into the aim pose.",
        { shape: "blade", anchor: "fist", at: [0, 0.05, 0], cell: 0.07, size: [12, 3], start: 0.2, spread: 0.3, speed: 16, points: 4, fadeAt: 3.0, goneAt: 3.5, opacity: 0.6, seed: 29 },
        AIM, { tpPose: [-120, 0, 20], tpCam: [[1.6, 2.2, 2.6], [0.2, 1.7, -0.6]], fpArm: [
          { t: 0, aim: aim(FORWARD) }, { t: 0.3, aim: aim(SHOW) }, { t: 1.2, aim: aim(SHOW) }, { t: 1.55, aim: aim(AIM) }, { t: 2.8, aim: aim(AIM) }, { t: 3.5, aim: aim(FORWARD) },
        ] }),
    ],
  };
}

const chargePath = new URL("lantern-charge.json", here);
const charge = JSON.parse(readFileSync(chargePath, "utf8"));
const GAME_IDS = ["game", "game-float", "game-float-g3"];
charge.takes = [gameCharge(), gameCharge({ at: "float" }), gameCharge({ at: "float", g3: true }), ...charge.takes.filter((t) => !GAME_IDS.includes(t.id))];
const compact = (o) => JSON.stringify(o, null, 2).replace(/\[\s+([-\d.,\s]+?)\s+\]/g, (_, x) => `[${x.split(/,\s*/).join(", ")}]`).replace(/\{\s+"t": ([^{}]*?)\s+\}/g, (m) => m.replace(/\s*\n\s*/g, " "));
writeFileSync(chargePath, compact(charge) + "\n");
writeFileSync(new URL("ring-construct.json", here), compact(ringConstruct()) + "\n");
console.log("wrote lantern-charge.json (game take first) and ring-construct.json");

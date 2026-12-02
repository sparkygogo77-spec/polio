// 🔦 FPLAB2: writes the game-matched takes from the Lantern Ring mod's own numbers (site-10, read only):
//   - lantern-charge.json: the "Game" take first (ChargeMotion / ChargePoses / LanternFirstPerson / LanternGlare)
//   - ring-construct.json: the ring construct clip (RingFirstPerson aim poses, HeldConstructs wall size)
// Run `node src/features/fplab/clips/gen-game.mjs` after changing a number here. Every number names its Java line;
// paths are under site-10/src/{client,main}/java/com/sparky/lanternring/.
import { readFileSync, writeFileSync } from "node:fs";

const here = new URL(".", import.meta.url);
const r2 = (x) => Math.round(x * 1000) / 1000;
const v = (a) => a.map(r2);
const deg = (rad) => r2((rad * 180) / Math.PI);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }; // ChargeMotion.java:173-176
const lerp = (a, b, k) => a + (b - a) * k;
const lerp3 = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));
const TICK = 0.05;

// ---- the charge timeline (ticks) ---------------------------------------------------------------------------------
const HOLD = 10; //    RingTuning.java:148  charge_hold 0.5 s (LanternCharge.hold())
const REACH = 18; //   RingTuning.java:154  charge_reach 0.9 s (LanternCharge.reach())
const CHARGE = 120; // RingTuning.java:150  charge_time 6.0 s (LanternCharge.charge())
const DONE = HOLD + CHARGE; // LanternCharge.java:59 done() = hold() + charge()
const SETTLE = 16; //  LanternCharge.java:26
const SNAP = 2; //     ChargeMotion.java:23
const SHOW_END = 0.45, LINE_START = 0.28, LINE_END = 0.76, PULL_START = 0.7; // ChargeMotion.java:17
const RAISE_END = 0.55; //                                                    ChargeMotion.java:19
const HOVER = 0.13; //                                                         ChargeMotion.java:21

/** ChargeMotion.at (ChargeMotion.java:37-57): show, line, pull, raise weights `t` ticks in. */
function weights(t) {
  if (t < HOLD) return { show: 0, line: 0, pull: 0, raise: 0.12 * smooth(t / HOLD) };
  if (t < DONE) {
    const u = (t - HOLD) / REACH;
    const x = clamp((u - PULL_START) / (1 - PULL_START), 0, 1);
    return { show: smooth(u / SHOW_END), line: smooth((u - LINE_START) / (LINE_END - LINE_START)), pull: x * x * x, raise: 0.12 + 0.88 * smooth(u / RAISE_END) };
  }
  const a = t - DONE;
  const pop = 1 - smooth(a / SNAP), back = 1 - smooth((a - 1) / (SETTLE - 1));
  return { show: back, line: back, pull: pop, raise: back };
}
/** ChargeMotion.built (ChargeMotion.java:86-89): 0..1 of the light built since the ring hit the port. */
const built = (t) => clamp((t - HOLD - REACH) / Math.max(1, DONE - HOLD - REACH), 0, 1);

// ---- 1st person, ring hand (right): RingFirstPerson ---------------------------------------------------------------
const FORWARD = [[0.32, -0.32, -0.8], [0.55, -0.75, -0.1], [0, 1, 0]]; // RingFirstPerson.java:73-75 (default RING_FORWARD, LabSettings.java:79)
const SHOW = [[0.32, -0.26, -0.98], [0.45, -1.0, -0.82], [0, 0.3, -1]]; // RingFirstPerson.java:88-90
const AIM = [[0.17, -0.2, -0.95], [0.4, -0.5, -0.2], [0, 1, 0]]; //       RingFirstPerson.java:81-83
const GUARD = [[0.2, -0.24, -0.74], [0.42, -0.46, -0.32], [0, 0.7, 1]]; // RingFirstPerson.java:99-101
// The lens: the lab has no lens point, so it is placed off the raised lantern (BELIEVED, see fplab2.md): the raised
// handle top GRIP_RAISED (LanternFirstPerson.java:46), the lantern hanging below it, its port turned
// raisedYaw = 40 deg toward the ring hand (LanternFirstPerson.java:72), the lens ~0.08 out along that normal.
const yaw = (40 * Math.PI) / 180;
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
const GRIP = [-0.4, 0.15, -1.0], SHOULDER = [-0.75, -0.5, -0.35]; //            LanternFirstPerson.java:44-45
const GRIP_RAISED = [-0.02, -0.04, -1.3], SHOULDER_RAISED = [-0.55, -0.95, -0.4]; // LanternFirstPerson.java:46, 51
const GRIP_LIFT = [-0.32, 0.1, -1.2]; //                                          LanternFirstPerson.java:56
const curve = (a, m, b, t) => a.map((x, i) => (1 - t) * (1 - t) * x + 2 * (1 - t) * t * m[i] + t * t * b[i]); // LanternFirstPerson.java:510-513
const LANTERN_BACK = [0, 1, 0.6]; //                                                LanternFirstPerson.java:203

// ---- 3rd person: ChargePoses (radians, right-handed player) -------------------------------------------------------
const lanternX = -1.25, lanternY = 0.5, lanternZ = 0.2; // ChargePoses.java:13 (left arm of a right-handed player: y = -fl*lanternY, z = fl*-lanternZ, fl = -1)
const showX = -2.1, showY = 0.05, showZ = 0.25; //        ChargePoses.java:15
const lineX = -1.3, lineY = -0.25, lineZ = 0; //          ChargePoses.java:20
const pressX = -1.4, pressY = -0.4, pressZ = 0; //        ChargePoses.java:22

// ---- the lantern's light: LanternGlare.light (LanternGlare.java:109-127) ------------------------------------------
const IDLE = 0.6, PEAK = 4; //   LanternGlare.java:34, 36
const LANTERN_SETTLE = 12; //    RingTuning.java:162 lantern_settle 0.6 s
function light(t) {
  if (t < HOLD) return IDLE + 0.25 * (t / HOLD); // LanternFirstPerson.glow (java:529-533), flicker left out
  if (t < DONE) { const x = (t - HOLD) / (DONE - HOLD); return 1 + 1.4 * x + 2.6 * x * x; } // java:117 without the flicker
  const a = t - DONE;
  if (a < PEAK) return 5;
  const s = clamp((a - PEAK) / LANTERN_SETTLE, 0, 1);
  return IDLE + (4 - IDLE) * (1 - s) ** 3;
}

function gameCharge() {
  const end = DONE + SETTLE + 4;
  const armR = [], armL = [], tpR = [], tpL = [], glow = [], shake = [];
  for (let t = 0; t <= end; t += 2) {
    const w = weights(t);
    const s = r2(t * TICK);
    // RingFirstPerson.render (java:183-191): rest → show → line → press, one blend after another.
    let a = blendAim(FORWARD, SHOW, w.show);
    a = blendAim(a, LINE, w.line);
    a = blendAim(a, PRESS, w.pull);
    armR.push({ t: s, aim: [v(a[0]), v(a[1]), v(a[2])] });
    const grip = curve(GRIP, GRIP_LIFT, GRIP_RAISED, w.raise);
    armL.push({ t: s, aim: [v(grip), v(lerp3(SHOULDER, SHOULDER_RAISED, w.raise)), LANTERN_BACK] });
    // ChargePoses.pose (java:44-59), right-handed: fl = -1, fr = 1; the buzz is left to the shake track.
    const lift = -0.45 * Math.sin(clamp(w.raise * 1.15, 0, 1) * Math.PI);
    tpL.push({ t: s, r: [deg(lerp(0, lanternX + lift, w.raise)), deg(lerp(0, lanternY, w.raise)), deg(lerp(0, lanternZ, w.raise))] });
    let sx = lerp(showX, lineX, w.line), sy = lerp(showY, lineY, w.line), sz = lerp(showZ, lineZ, w.line);
    sx = lerp(sx, pressX, w.pull); sy = lerp(sy, pressY, w.pull); sz = lerp(sz, pressZ, w.pull);
    const reach = Math.max(w.show, w.line);
    tpR.push({ t: s, r: [deg(lerp(0, sx, reach)), deg(lerp(0, sy, reach)), deg(lerp(0, sz, reach))] });
    glow.push({ t: s, v: r2(light(t)) });
    // ChargeMotion.buzz (java:167-171): 0.0025 * built^2, x6 in 3rd person (ChargePoses.java:45) = 0.86 deg at full;
    // the lab's shake 1 = 3 deg, so full buzz is shake 0.29. Gone the moment the ring jumps off.
    const b = t < DONE ? built(t) : 0;
    shake.push({ t: s, v: r2(0.29 * b * b) });
  }
  return {
    id: "game",
    label: "Game (as in the mod)",
    note: "The mod's own charge: 0.5 s hold, the lantern rises in the off hand, the ring hand shows the ring, lines up off the port and the port pulls it on (0.9 s), the light builds over 6 s to 5 with a buzz, the ring jumps off and the arms settle (0.8 s). Numbers from ChargeMotion, ChargePoses, RingFirstPerson, LanternFirstPerson, LanternGlare.",
    duration: r2(end * TICK),
    itemHand: "L",
    ring: true,
    fp: { arm: armR, armL },
    tp: { armR: tpR, armL: tpL },
    glow,
    shake,
  };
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
    fp: { arm: [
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
    ],
  };
}

const chargePath = new URL("lantern-charge.json", here);
const charge = JSON.parse(readFileSync(chargePath, "utf8"));
charge.takes = [gameCharge(), ...charge.takes.filter((t) => t.id !== "game")];
const compact = (o) => JSON.stringify(o, null, 2).replace(/\[\s+([-\d.,\s]+?)\s+\]/g, (_, x) => `[${x.split(/,\s*/).join(", ")}]`).replace(/\{\s+"t": ([^{}\[\]]+?|[^{}]*?\]\]?)\s+\}/g, (m) => m.replace(/\s*\n\s*/g, " "));
writeFileSync(chargePath, compact(charge) + "\n");
writeFileSync(new URL("ring-construct.json", here), compact(ringConstruct()) + "\n");
console.log("wrote lantern-charge.json (game take first) and ring-construct.json");

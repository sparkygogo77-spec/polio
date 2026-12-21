#!/usr/bin/env node
/**
 * 🧠 INTELLIGENT_MOBS_LAB, headless:
 *   - a cow turns away and runs from a swing; a pig ignores aim, swings and shots and only bolts once it is hit;
 *   - a villager reacts to a gun aimed (ADS) within 18° of them, and not to one aimed 30° off, nor to a hip-held gun;
 *   - a secret agent updates its last-known position only while it can see you (no wallhack), hears you out of view only
 *     as a bearing off by up to ±25° (tighter close up), puts its hand to its earpiece for 0.5 s, then radios agents within
 *     32 blocks into pinch flanks from opposite sides; an agent 40 blocks away hears nothing;
 *   - rare roles (secret agent about 1 in 10), the callout words and the directional voice cue.
 *   node tests/intelligent-mobs-lab.mjs
 */
import { register } from "node:module";
register("./lib/ts-resolve.mjs", import.meta.url);
globalThis.performance ??= { now: () => Date.now() };

const M = await import("../src/features/play/intelligentMobs.ts");
const { MobMind, quietPlayer, facingOf, angleBetween, flatDist, yawOf, rollVillagerRole, rng, calloutText, voiceCue, buildVillagerRig, buildAnimalRig, poseRig,
  ADS_CONE, HEAR_ERROR, RADIO_RANGE, RADIO_POSE } = M;

let bad = 0;
const ok = (v, what, more = "") => { if (!v) bad++; console.log(v ? "ok  " : "FAIL", what, v ? "" : more); };
const r2 = (n) => Math.round(n * 100) / 100;
const DT = 1 / 60;
const run = (mind, p, secs) => { const ev = []; for (let i = 0; i < Math.round(secs / DT); i++) ev.push(...mind.step(DT, p)); return ev; };
/** a mob at `pos` facing the player at `eye` */
const facing = (pos, eye) => yawOf([eye[0] - pos[0], 0, eye[2] - pos[2]]);
const lookAt = (eye, at) => { const d = [at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]], l = Math.hypot(...d); return d.map((x) => x / l); };
const rotY = (v, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
const EYE = [0, 1.62, 0];

/* ───────── cows: a swing, and they wheel round and bolt ───────── */
{
  const mind = new MobMind({ seed: 3 });
  const cow = mind.spawn("cow", [0, 0, -5], facing([0, 0, -5], EYE));
  run(mind, quietPlayer(EYE, [0, 0, -1]), 0.5);
  ok(cow.state === "idle" || cow.state === "wander", "a cow grazes while you just stand there", cow.state);
  const p = { ...quietPlayer(EYE, [0, 0, -1]), holding: "melee", swing: true };
  const ev = mind.step(DT, p);
  ok(cow.state === "flee" && ev.some((e) => e.type === "flee"), "it notices the swing at once (same frame)", cow.state);
  const startD = flatDist(cow.pos, EYE);
  run(mind, quietPlayer(EYE, [0, 0, -1]), 0.3);
  const away = [cow.pos[0] - EYE[0], 0, cow.pos[2] - EYE[2]], turnOff = angleBetween(facingOf(cow.yaw), away);
  ok(turnOff < 40, `within 0.3 s it has turned away from you (${Math.round(turnOff)}° off straight away)`);
  run(mind, quietPlayer(EYE, [0, 0, -1]), 1.5);
  const d = flatDist(cow.pos, EYE);
  ok(d > startD + 4, `and runs (${r2(startD)} → ${r2(d)} blocks away in 1.8 s)`);
}

/* ───────── pigs: too dumb to notice, until hit ───────── */
{
  const mind = new MobMind({ seed: 4 });
  const pig = mind.spawn("pig", [0, 0, -3], facing([0, 0, -3], EYE));
  const threat = { ...quietPlayer(EYE, lookAt(EYE, [0, 0.5, -3])), holding: "gun", ads: true, fired: true, swing: false };
  const ev1 = run(mind, threat, 1);
  const ev2 = run(mind, { ...quietPlayer(EYE, [0, 0, -1]), holding: "melee", swing: true }, 1);
  ok(pig.state !== "panic" && !ev1.concat(ev2).some((e) => e.id === pig.id && (e.type === "panic" || e.type === "heard")), "a pig ignores a gun in its face, shots and swings", pig.state);
  const d0 = flatDist(pig.pos, EYE);
  mind.hit(pig.id, 2, EYE);
  const ev3 = mind.step(DT, quietPlayer(EYE));
  ok(pig.state === "panic" && ev3.some((e) => e.type === "panic"), "hit, it panics", pig.state);
  run(mind, quietPlayer(EYE), 2);
  ok(flatDist(pig.pos, EYE) > d0 + 4, `and bolts away (${r2(d0)} → ${r2(flatDist(pig.pos, EYE))})`);
}

/* ───────── civilians: the 18° aim cone ───────── */
{
  const at = (deg, ads = true, dist = 6) => {
    const mind = new MobMind({ seed: 5 }), pos = [0, 0, -dist];
    const v = mind.spawn("villager", pos, facing(pos, EYE));
    const look = rotY(lookAt(EYE, [0, 1.2, -dist]), deg);
    const ev = run(mind, { ...quietPlayer(EYE, look), holding: "gun", ads }, 0.2);
    return { v, ev, reacted: ev.some((e) => e.id === v.id && (e.type === "hands_up" || e.type === "scatter")) };
  };
  const a0 = at(0), a10 = at(10), a16 = at(16), a30 = at(30), hip = at(0, false), far = at(5, true, 16);
  ok(a0.reacted && a0.v.state === "hands_up" && a0.v.pose === "hands_up", "aimed straight at, close: hands up", a0.v.state);
  ok(a10.reacted && a16.reacted, `aimed 10° and 16° off (inside the ${ADS_CONE}° cone): they react`);
  ok(!a30.reacted, "aimed 30° off: they don't", a30.v.state);
  ok(!hip.reacted, "a gun held at the hip, not aimed down sights: no reaction", hip.v.state);
  ok(far.reacted && far.v.state === "scatter", "aimed at from further off: they scatter instead", far.v.state);
  /* a villager facing away doesn't see you aim */
  const mind = new MobMind({ seed: 6 }), pos = [0, 0, -6], v = mind.spawn("villager", pos, facing(pos, EYE) + Math.PI);
  const ev = run(mind, { ...quietPlayer(EYE, lookAt(EYE, [0, 1.2, -6])), holding: "gun", ads: true }, 0.3);
  ok(!ev.some((e) => e.type === "hands_up"), "a villager with its back to you never sees the gun");
  const sw = run(mind, { ...quietPlayer(EYE, [0, 0, -1]), holding: "melee", swing: true }, DT);
  ok(!sw.some((e) => e.type === "scatter"), "nor a swing 6 blocks behind its back", v.state);
  const close = [0, 0, -3], v2 = mind.spawn("villager", close, facing(close, EYE) + Math.PI);
  const sw2 = run(mind, { ...quietPlayer(EYE, [0, 0, -1]), holding: "melee", swing: true }, DT);
  ok(sw2.some((e) => e.id === v2.id && e.type === "scatter"), "but a swing right behind them (3 blocks) sends them running", v2.state);
}

/* ───────── secret agents: sight, memory, hearing, radio, flanks ───────── */
{
  let wall = false;
  const mind = new MobMind({ seed: 9, blocked: () => wall });
  const A = [0, 0, -20], B = [10, 0, -24], C = [-9, 0, -22], FAR = [40, 0, -20];
  const a = mind.spawn("mib_agent", A, facing(A, EYE), "a");
  const b = mind.spawn("mib_agent", B, facing(B, EYE) + Math.PI, "b"); // facing away: only the radio can tell them
  const c = mind.spawn("mib_agent", C, facing(C, EYE) + Math.PI, "c");
  const far = mind.spawn("mib_agent", FAR, facing(FAR, EYE) + Math.PI, "far");
  ok(flatDist(A, FAR) > RADIO_RANGE && flatDist(A, B) <= RADIO_RANGE && flatDist(A, C) <= RADIO_RANGE, `layout: b and c within ${RADIO_RANGE} blocks of a, "far" is ${r2(flatDist(A, FAR))}`);

  /* aim at agent a: it sees you, remembers you exactly, goes hostile, and its hand goes to the earpiece */
  const aim = { ...quietPlayer(EYE, lookAt(EYE, [0, 1.6, -20])), holding: "gun", ads: true };
  const ev1 = mind.step(DT, aim);
  ok(a.sees && a.memory?.seen && a.memory.via === "sight" && flatDist(a.memory.pos, EYE) < 0.01, "in its view: last-known position = exactly where you are");
  ok(a.hostile && a.state === "radio" && a.pose === "radio" && ev1.some((e) => e.type === "radio_start"), "it goes hostile and raises its hand to the earpiece", `${a.state} ${a.pose}`);
  ok(!b.sees && !c.sees && b.memory === null, "b and c (backs turned) know nothing yet");
  const before = run(mind, aim, RADIO_POSE - 3 * DT);
  ok(!before.some((e) => e.type === "callout") && a.pose === "radio", `no words until the hand has been up ${RADIO_POSE} s`);
  const ev2 = run(mind, aim, 6 * DT);
  const call = ev2.find((e) => e.type === "callout");
  ok(!!call && call.to.includes("b") && call.to.includes("c") && !call.to.includes("far"), `then the callout goes to b and c, not "far" (${call ? call.to.join(",") : "none"})`);
  ok(!!call && /north|south|east|west/.test(call.text), `the words name a direction: "${call?.text}"`);
  const rb = ev2.find((e) => e.type === "radio_receive" && e.id === "b"), rc = ev2.find((e) => e.type === "radio_receive" && e.id === "c");
  ok(!!rb && !!rc && b.state === "flank" && c.state === "flank" && b.memory?.via === "radio" && !b.memory.seen, "b and c get your position by radio and start to flank");
  ok(far.memory === null && far.state !== "flank" && !far.hostile, "the agent 40 blocks away heard nothing");
  /* pinch: b and c come at the last-known spot from opposite sides */
  if (rb && rc) {
    const lkp = rb.lkp, ob = [rb.flank[0] - lkp[0], 0, rb.flank[2] - lkp[2]], oc = [rc.flank[0] - lkp[0], 0, rc.flank[2] - lkp[2]];
    ok(rb.side === -rc.side && angleBetween(ob, oc) > 120, `opposite flank sides (b ${rb.side > 0 ? "right" : "left"}, c ${rc.side > 0 ? "right" : "left"}; ${Math.round(angleBetween(ob, oc))}° apart around you)`);
  } else ok(false, "opposite flank sides");
  ok(a.state === "engage", "a goes back to fighting after the call", a.state);

  /* break line of sight and move: a keeps the OLD position (no wallhack) */
  wall = true;
  const moved = [6, 1.62, 4];
  run(mind, quietPlayer(moved, [0, 0, -1]), 0.5);
  ok(!a.sees && flatDist(a.memory.pos, EYE) < 0.01 && flatDist(a.memory.pos, moved) > 6, "behind a wall you move: it still thinks you're where it last saw you");
  ok(a.state === "investigate" && a.goal && flatDist(a.goal, EYE) < 0.01, "and heads for that spot, not for you", a.state);

  /* out of view, a gunshot: heard as a bearing off by up to ±25°, tighter when close */
  const errs = (dist, n = 160) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      const m2 = new MobMind({ seed: 100 + i, blocked: () => true }), pos = [0, 0, -dist];
      const g = m2.spawn("mib_agent", pos, facing(pos, EYE) + Math.PI);
      const ev = m2.step(DT, { ...quietPlayer(EYE), holding: "gun", fired: true });
      const h = ev.find((e) => e.type === "heard");
      if (h) out.push({ err: h.errDeg, spread: h.spreadDeg, real: angleBetween([h.guess[0] - pos[0], 0, h.guess[2] - pos[2]], [EYE[0] - pos[0], 0, EYE[2] - pos[2]]), mem: g.memory });
    }
    return out;
  };
  const farE = errs(50), nearE = errs(4);
  const maxFar = Math.max(...farE.map((e) => Math.abs(e.err))), maxNear = Math.max(...nearE.map((e) => Math.abs(e.err)));
  ok(farE.length === 160 && farE.every((e) => Math.abs(e.err) <= HEAR_ERROR + 1e-9 && e.real <= HEAR_ERROR + 0.01), `far shot (50 blocks): every guess within ±${HEAR_ERROR}° (worst ${r2(maxFar)}°)`);
  ok(maxFar > 15 && farE.filter((e) => Math.abs(e.err) > 1).length > 140, "and it really is uncertain (guesses spread out, rarely spot-on)");
  ok(maxNear < maxFar / 2.5, `close shot (4 blocks): tighter (worst ${r2(maxNear)}° vs ${r2(maxFar)}°)`);
  ok(farE.every((e) => e.mem && !e.mem.seen && e.mem.via === "hearing"), "a sound out of view is remembered as a guess, never as seen");
  /* the hostile agent behind the wall hears your shot and radios the guess (after its cooldown) */
  run(mind, quietPlayer(moved), 4);
  const ev3 = run(mind, { ...quietPlayer(moved), holding: "gun", fired: true }, DT).concat(run(mind, quietPlayer(moved), 0.6));
  const heard = ev3.find((e) => e.type === "heard" && e.id === "a");
  const call2 = ev3.find((e) => e.type === "callout" && e.id === "a");
  ok(!!heard && Math.abs(heard.errDeg) <= HEAR_ERROR && a.memory.via !== "sight", `behind the wall it hears the shot (off by ${heard ? r2(heard.errDeg) : "?"}°) and guesses`);
  ok(!!call2 && /Possible contact/.test(call2.text), `and radios the guess as "possible": "${call2?.text}"`);
}

/* ───────── rare roles, words, voice direction, rigs ───────── */
{
  const r = rng(42), counts = {};
  for (let i = 0; i < 20000; i++) { const s = rollVillagerRole(r); counts[s] = (counts[s] ?? 0) + 1; }
  const mib = counts.mib_agent / 20000;
  ok(mib > 0.085 && mib < 0.115 && counts.villager > 20000 * 0.7, `secret agents are rare: ${Math.round(mib * 1000) / 10}% of villagers (knights ${counts.knight}, smiths ${counts.blacksmith}, wizards ${counts.wizard})`);
  ok(calloutText([0, 0, 0], [0, 0, -30], true) === "Contact, north, thirty out. Moving to flank.", "callout words: compass + distance");
  const right = voiceCue(EYE, [0, 0, -1], [10, 1.6, 0], false), left = voiceCue(EYE, [0, 0, -1], [-10, 1.6, 0], false), behind = voiceCue(EYE, [0, 0, -1], [0, 1.6, 12], true);
  ok(right.pan > 0.9 && left.pan < -0.9, `a voice to your right is in your right ear (pan ${r2(right.pan)} / ${r2(left.pan)})`);
  ok(behind.behind && behind.lowpass < 1000 && behind.gain < right.gain, "one behind a wall is behind you, muffled and quieter");
  const near = voiceCue(EYE, [0, 0, -1], [0, 1.6, -4], false), farV = voiceCue(EYE, [0, 0, -1], [0, 1.6, -40], false);
  ok(near.gain > farV.gain * 2, `closer is louder (${r2(near.gain)} vs ${r2(farV.gain)})`);
  /* the agent rig: suit, shades, earpiece, pistol; its arm goes up to the ear in the radio pose */
  const rig = buildVillagerRig("mib_agent"), mob = { pose: "radio", poseT: 0, vel: [0, 0, 0], state: "radio" };
  for (let i = 0; i < 60; i++) poseRig(rig, mob, i * DT, DT);
  ok(rig.armR.rotation.x < -2 && rig.tool !== null && rig.muzzle !== null, `radio pose: right arm up at the ear (${r2(rig.armR.rotation.x)} rad), pistol in hand`);
  mob.pose = "hands_up"; for (let i = 0; i < 60; i++) poseRig(rig, mob, i * DT, DT);
  ok(rig.armL.rotation.x < -2.5 && rig.armR.rotation.x < -2.5, "hands-up pose: both arms raised");
  let boxes = 0; rig.root.traverse((o) => { if (o.isMesh && o !== rig.hitbox) boxes++; });
  const cowRig = buildAnimalRig("cow"), pigRig = buildAnimalRig("pig");
  ok(boxes >= 20 && cowRig.quad && pigRig.quad, `blocky bodies: agent ${boxes} boxes, cow and pig on four legs`);
}

console.log(bad ? `\n${bad} FAILED` : "\nall passed");
process.exit(bad ? 1 : 0);

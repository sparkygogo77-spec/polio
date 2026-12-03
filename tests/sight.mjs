#!/usr/bin/env node
/**
 * 👁 SIGHT (J via CONTACT's notes, 2 Dec ~22:55): every field scales with Size; attackers stay on the ground and play
 * their own clips (no climbing the titanoboa); cones from each eye node along its own gaze; the creature's own body,
 * other bodies and world blocks block sight (the drawn cone and "can see" use one ray test); markups record the fields;
 * one Body per creature from its skeleton (🔮 FABLEVIEW #6); the view's own swimmer settles on the sea bed at rest.
 * Runs the maths in Node (`senses.ts`, `sensesBody.ts` with three, `sensesContact.ts`, `scenes.ts`) and reads wiring from source.
 *
 *   node tests/sight.mjs
 *
 * Red on base: sizes grow only the per-radius part, a climb attack is picked for a fight, eyes ignore their own turn,
 * nothing blocks sight, markups carry no fields, there is no Body.
 */
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { checker } from "./header-lib.mjs";
import { withParts } from "./stagesplit-src.mjs";

/* sensesBody.ts imports "./senses" with no extension (the bundler's way): let Node find the .ts. */
registerHooks({ resolve(spec, ctx, next) { try { return next(spec, ctx); } catch (e) { if (spec.startsWith(".") && !/\.[a-z]+$/i.test(spec)) return next(spec + ".ts", ctx); throw e; } } });

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const src = (p) => { try { return readFileSync(new URL(p, ROOT), "utf8"); } catch { return ""; } };
const load = async (p) => { try { return await import(new URL(p, ROOT).href); } catch (e) { console.log(`no ${p}:`, e.message.split("\n")[0]); return null; } };
const S = await load("src/features/creatures/senses.ts");
const B = await load("src/features/creatures/sensesBody.ts");
const C = await load("src/features/creatures/sensesContact.ts");
const K = await load("src/features/creatures/scenes.ts");
const THREE = await import("three");
const near = (a, b, e = 0.02) => Math.abs(a - b) <= e;

/* 1. Every field follows the Size slider: twice the size, twice every range (J's own values too); width stays. */
{
  const a = S.sensesOf("titanoboa", 3, {}, 1), b = S.sensesOf("titanoboa", 6, {}, 2);
  const own1 = S.sensesOf("tiger", 1, { see: 10, hear: 4, reach: 0.3 }, 1), own3 = S.sensesOf("tiger", 3, { see: 10, hear: 4, reach: 0.3 }, 3);
  check("1. Size 2 doubles sight, hearing, ground and reach (the species' and J's own); the cone's width stays",
    ["see", "hear", "feel", "reach"].every((k) => near(b[k], 2 * a[k], 0.03)) && b.half === a.half && near(own3.see, 30) && near(own3.hear, 12) && near(own3.reach, 0.9) && own3.half === own1.half,
    JSON.stringify({ a: [a.see, a.hear, a.feel, a.reach], b: [b.see, b.hear, b.feel, b.reach], own3: [own3.see, own3.hear, own3.reach] }));
  const stage = withParts(ROOT, "src/features/models/viewer.ts"), pane = src("src/features/creatures/sensesPane.tsx");
  check("1b. The sandbox hands each creature's Size to its senses, drags and sliders keep J's values at Size 1",
    /sensesOf\(c\.name, c\.r, this\.senseOver\[c\.key\], c\.k\)/.test(stage) && /k: this\.sized/.test(stage) && /k: g\.size/.test(stage) && /\* size;/.test(stage) && /ss\?\.size/.test(pane));
}

/* 2. Fighters keep to clips made on the ground: no climb attack, no hurt in a tree; a fighter stands on the ground. */
{
  const orang = ["orangutan_climb_attack", "orangutan_tree_hang_idle", "orangutan_attack_swipe", "orangutan_tree_hit", "orangutan_hurt", "orangutan_death_fall_tree", "orangutan_death"];
  const strike = K?.clipFor("strike", orang), hurt = K?.clipFor("hurt", orang), die = K?.clipFor("die", orang);
  check("2. The orangutan strikes with its ground attack, flinches with its own hurt and dies with its own death (no climb, tree or hang clip)",
    strike === "orangutan_attack_swipe" && hurt === "orangutan_hurt" && die === "orangutan_death" && K?.clipFor("strike", ["boa_bite", "boa_climb"]) === "boa_bite", JSON.stringify({ strike, hurt, die }));
  const g = src("src/features/creatures/guest.ts");
  check("2b. In a fight the guest stands on the ground (no trunk or climb pose) and rests and moves only with ground clips",
    /const fighting = !!this\.fighter && this\.task\?\.kind === "fight";/.test(g) && /this\.state === "dead" \|\| fighting \? "land"/.test(g) && /sort\.rests\.filter\(groundClip\)/.test(g) && /movesHere\(this\.groundFn\)\.filter\(groundClip\)/.test(g));
}

/* 3. Cones from each eye node along that eye's own gaze. */
{
  let ok = false, info = "";
  if (B) {
    const root = new THREE.Group(), head = new THREE.Object3D(), eL = new THREE.Object3D(), eR = new THREE.Object3D();
    head.name = "head"; eL.name = "eye_L"; eR.name = "eye_R";
    head.position.set(0, 1, 1); eL.position.set(0.2, 0.1, 0.2); eR.position.set(-0.2, 0.1, 0.2);
    root.add(head); head.add(eL, eR);
    const rig = B.rigOf(root);
    const at = { x: 0, y: 0, z: 0 };
    const s0 = B.shapeOf(rig, root, at, 0, 0, 30, 1);
    eL.rotation.y = 0.5; /* the left eye alone turns 0.5 rad further out */
    const s1 = B.shapeOf(rig, root, at, 0, 0, 30, 1);
    eL.rotation.y = 0; head.rotation.x = 0.4; /* the head nods down */
    const s2 = B.shapeOf(rig, root, at, 0, 0, 30, 1);
    const yaw = (d) => Math.atan2(d[0], d[2]);
    const [l0, r0] = s0.eyes, [l1, r1] = s1.eyes, [l2] = s2.eyes;
    ok = near(l0.at[0], 0.2) && near(r0.at[0], -0.2) && near(yaw(l0.dir), Math.PI / 6) && near(yaw(r0.dir), -Math.PI / 6)
      && near(yaw(l1.dir), Math.PI / 6 + 0.5) && near(yaw(r1.dir), yaw(r0.dir)) && l2.dir[1] < -0.3;
    info = JSON.stringify({ l0: l0.dir.map((v) => +v.toFixed(2)), l1: l1.dir.map((v) => +v.toFixed(2)), r1: r1.dir.map((v) => +v.toFixed(2)), l2: l2.dir.map((v) => +v.toFixed(2)) });
  }
  check("3. Each cone starts at its eye node and follows that eye's own turn (one eye turning moves only its cone; a nod tips them)", ok, info);
}

/* 4. Its own body, other bodies and blocks stop sight: one ray test for the drawn cone and for "can see". */
{
  const ok4 = !!S?.sightClear && !!S?.coneRays;
  const me = S.sensesOf("tiger", 1);
  const eyes = [{ at: [0, 1, 0], dir: [0, 0, 1] }];
  const p = (block) => S.perceive({ eyes, ear: [0, 1, 0], feet: [0, 0, 0], s: me, block }, { at: [0, 1, 5], r: 0.4, heard: 0, moving: false }).seen;
  const wall = { solid: (x, y, z) => z >= 2 && z < 3 && y < 4 }, belly = { caps: [[-1, 1, 2.5, 1, 1, 2.5, 0.5]] }, head = { caps: [[0, 1, -0.2, 0, 1, 0.1, 0.3]] };
  const clear = ok4 && p(null) && p(head);
  const blocked = ok4 && !p(wall) && !p(belly);
  const rays = ok4 ? S.coneRays([0, 1, 0], [0, 0, 1], 30, 8, wall, 3, 8) : null;
  const short = rays ? rays.lens.filter((l) => l < 8 - 1e-3) : [];
  check("4. A block or a body between hides it; the eye's own head round it does not", clear && blocked, JSON.stringify({ clear, blocked }));
  check("4b. The drawn cone's rays stop at the wall (about 2 blocks out), the same test as seeing", !!rays && short.length > 0 && short.every((l) => l >= 1.9 && l <= 2.4), JSON.stringify(short.slice(0, 6).map((l) => +l.toFixed(2))));
  const stage = withParts(ROOT, "src/features/models/viewer.ts"), view = src("src/features/creatures/sensesView.ts");
  check("4c. The sandbox gives both the same blockers (own body, other bodies, the place's blocks) and the view draws the cut cone",
    /block: this\.sightBlock\(id, me\.shape, o\.id\)/.test(stage) && /this\.senseView\.draw\([^)]*this\.sightBlock\(id, s\.shape\)\)/.test(stage) && /coneRays\(e\.at, e\.dir, s\.half, s\.see, block/.test(view) && /pl\.kind\(/.test(stage));
}

/* 5. A markup lists every shown field and which ones the ink crosses. */
{
  const sess = src("src/features/markup/model/session.ts"), view = src("src/features/creatures/sensesView.ts");
  check("5. The markup's data has every shown field (type, owner, origin, size, angle) and each mark the fields its ink crosses",
    /fields: this\.stage\.senseFields\?\.\(\) \?\? \[\]/.test(sess) && /stroke\.fields = touched/.test(sess) && /fields: \[\.\.\.new Set\(c\.strokes\.flatMap\(\(s\) => s\.fields \?\? \[\]\)\)\]/.test(sess)
    && /type: "sight", owner, origin: p\(e\.at\), size: r2\(s\.see\), dir: p\(e\.dir\), angle: r2\(s\.half\)/.test(view) && /touched\(screen: \[number, number\]\[\]\)/.test(view));
}

/* 6. One Body per creature from its skeleton: contact, sight and ground read it. */
{
  const b = C?.bodyFrom?.("boa", { x: 10, z: 0, gy: 2, y: 0, r: 1, heading: 0, caps: [[0, 0.3, -1, 0, 0.3, 1, 0.3], [0, 0.3, 1, 0, 0.6, 2, 0.25]] }, "skeleton");
  const g = b ? C.groundGap(b, () => 2) : null, none = C?.bodyFrom?.("x", { x: 0, z: 0, r: 1, heading: 0 }, "skeleton");
  check("6. A body is its capsules in the world: lowest flesh on the ground (gap 0), its middle, and a plain one when nothing was read",
    !!b && b.from === "skeleton" && b.caps.length === 2 && near(b.low, 2) && near(g ?? 9, 0) && near(b.mid[0], 10) && none?.from === "circle",
    JSON.stringify(b && { low: b.low, high: b.high, mid: b.mid, r: b.r, g }));
  const stage = withParts(ROOT, "src/features/models/viewer.ts");
  check("6b. The sandbox builds it from the rig (skeleton or parts) and sight and being seen read it", /bodyFrom\(id, \{[^]{0,160}rigOf\(c\.root, c\.skip\)\.skinned \? "skeleton" : "parts"\)/.test(stage) && /this\.bodyNow\(o\.id\)/.test(stage) && /bodyState/.test(stage));
}

/* 7. The view's own swimmer, resting in the sea, settles on the bed (and rises again to move). */
{
  const life = withParts(ROOT, "src/features/models/viewer.ts");
  check("7. Resting in the sea the view's own model sinks onto the bed; moving, it rises to its swimming height",
    /if \(!floor && w\.water && L\?\.state === "rest" && gap > 0\.02\) w\.base\.y -= gap \* 0\.08;/.test(life) && /L\?\.state === "move" && w\.base\.y < L\.home\.y/.test(life));
}
done();

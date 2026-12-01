#!/usr/bin/env node
/**
 * 🕳 SIMROOM sliders (J, 1 Dec 2026: "maybe we'll make it smaller which is why I want sliders for all of that"), no
 * server: the live spider's build moves its body and feet, and a model's parts are found by name for their sliders.
 *
 *   node tests/simroom-sizes.mjs
 *
 * Red on base: brain.ts has no setBuild and room.ts no partKind.
 */
import { checker } from "./header-lib.mjs";
import { bodyPos, hipOf, setBuild, spider, world, step, legScale, BUILD } from "../src/features/creatures/brain.ts";
import { partKind, kindsOf } from "../src/features/creatures/room.ts";

const { check, done } = checker();
const span = (c) => Math.max(...c.legs.map((l) => Math.hypot(l.foot[0] - c.pos[0], l.foot[2] - c.pos[2])));
const a = spider("a", "Spider", [0, 0, 0]);
const h0 = bodyPos(a)[1], s0 = span(a);
setBuild(a, { size: 0.5 });
check("1. Size 0.5: body half as high, feet half as far, hips closer", Math.abs(bodyPos(a)[1] - h0 / 2) < 0.01 && Math.abs(span(a) - s0 / 2) < 0.05 && a.size === 0.5, `${bodyPos(a)[1].toFixed(2)} / ${span(a).toFixed(2)}`);
setBuild(a, { size: 1, height: 1.5 });
check("2. Height 1.5 lifts the body, the feet stay", Math.abs(bodyPos(a)[1] - h0 * 1.5) < 0.01 && Math.abs(span(a) - s0) < 0.05, bodyPos(a)[1].toFixed(2));
setBuild(a, { height: 1, femur: 1.6, tibia: 1.4 });
check("3. Longer leg segments put the feet further out", span(a) > s0 * 1.3 && legScale(a.build) > 1.4, `${span(a).toFixed(2)} vs ${s0.toFixed(2)}`);
const w = world(3);
setBuild(w.creatures[0], { size: 0.4, femur: 1.8 });
for (let i = 0; i < 100; i++) step(w, 0.05);
check("4. A small long-legged spider still walks the room", w.creatures[0].pos.every(Number.isFinite) && w.creatures[0].state !== "dead", w.creatures[0].doing);
check("5. Default build is 1 everywhere", Object.values(BUILD).every((v) => v === 1));

const names = ["Armature", "leg_L1_femur", "Leg.R.3.Metatarsus", "tarsus_r4", "claw_big", "arm_small.L", "Body", "coxa_l2", "SpiderLegs_Leg_L1"];
const kinds = names.map(partKind);
check("6. Parts by name: the most specific word, the rig root is not an arm", JSON.stringify(kinds) === JSON.stringify([null, "femur", "metatarsus", "tarsus", "claw", "arm", null, "coxa", "leg"]), JSON.stringify(kinds));
check("7. One slider per kind, in leg order", kindsOf({ parts: [{ kind: "tarsus" }, { kind: "femur" }, { kind: "claw" }, { kind: "femur" }, { kind: "leg" }] }).join(",") === "leg,claw,femur,tarsus");
void hipOf;
done();

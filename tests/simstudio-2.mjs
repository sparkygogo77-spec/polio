#!/usr/bin/env node
/**
 * 🎬 SIMSTUDIO part 2 (J, 1 Dec 2026, megalodon marks): "the screen shouldn't move with the animation"; "it swam off
 * the coral: every model is bound by its display box (sea floor, walls)"; "hurt = instant damage and its hurt reaction
 * with the red damage flash like in game, not a video".
 *
 *   node tests/simstudio-2.mjs        (no server; Node 24 loads the .ts directly)
 *
 * Red on base: src/features/hub/simRules.ts does not exist there, and the scene has no bounds, still camera or hurt.
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";
import { withParts } from "./stagesplit-src.mjs";
const { check, done } = checker();

const { keepInBox, deadZone, hurtRed, hurtClip, HURT_TIME, outOfBox } = await import("../src/features/hub/simRules.ts");
const box = { min: [-50, -30, -50], max: [50, 10, 50] };
const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-9);

/* 1. Bounds: inside stays, a wall stops it, the floor holds it up. */
check("1. Inside the box it is left alone", same(keepInBox([3, -7, 4], box, 2, -20, 1), [3, -7, 4]));
check("2. Past a wall it is pulled back to the wall less the margin", same(keepInBox([80, -7, -70], box, 2, -20, 1), [48, -7, -48]));
check("3. Under the sea floor it is lifted onto it", same(keepInBox([0, -25, 0], box, 2, -20, 1.5), [0, -18.5, 0]));
check("4. With no ground found it only keeps to the walls", same(keepInBox([0, -29, 0], box, 2, null, 1), [0, -29, 0]));
check("5. A leap out of the water is allowed (40 blocks over the box)", keepInBox([0, 30, 0], box, 2, -20, 1)[1] === 30 && keepInBox([0, 90, 0], box, 2, -20, 1)[1] === 50);

/* 2. The camera does not sway with the animation. */
let at = [0, 0, 0];
for (let t = 0; t < 200; t++) at = deadZone(at, [Math.sin(t / 5) * 1.2, Math.cos(t / 7) * 0.8, 0], 2);
check("6. A sway inside the dead zone never moves the camera's spot", same(at, [0, 0, 0]));
at = [0, 0, 0];
for (let x = 0; x <= 30; x++) at = deadZone(at, [x, 0, 0], 2);
check("7. A real move drags it along, staying the zone's width behind", same(at, [28, 0, 0]));

/* 3. Hurt: red at once for half a second, as in Minecraft. */
check("8. Red at once when hit", hurtRed(0) === 1);
check("9. Still red most of the way", hurtRed(HURT_TIME * 0.5) === 1 && hurtRed(HURT_TIME * 0.85) > 0 && hurtRed(HURT_TIME * 0.85) < 1);
check("10. Gone after half a second", HURT_TIME === 0.5 && hurtRed(0.5) === 0 && hurtRed(-1) === 0);
check("11. The hurt clip is found by name", hurtClip([{ name: "mega_swim" }, { name: "mega_hurt" }])?.name === "mega_hurt" && hurtClip([{ name: "swim" }]) === null);

/* 4. Wired in the scene and the pane. */
const v = withParts(new URL("../", import.meta.url), "src/features/models/viewer.ts");
const pane = fs.readFileSync(new URL("../src/features/hub/BehaviourPane.tsx", import.meta.url), "utf8");
check("12. The scene keeps the body in its box every frame", /keepInBox\(raw\.toArray\(\)/.test(v) && /root\.position\.copy\(w\.base\)/.test(v));
check("13. The camera follows through the dead zone, not the body", /w\.follow = deadZone\(/.test(v) && !/const d = here\.clone\(\)\.sub\(w\.last\)/.test(v));
check("14. hurt() plays the hurt clip once and goes back", /hurt\(\): boolean/.test(v) && /LoopOnce/.test(v) && /this\.playOnly\(back\)/.test(v));
check("15. The pane has Hurt it", /data-sim-hurt=""[^]{0,300}?stage\(\)\?\.hurt\(\)/.test(pane));

/* 5. J ~19:45: the camera never inside a creature; a creature is a shell. */
const mam = { min: [-2, 0, -3], max: [2, 4, 3] };
check("16. A camera inside a creature is put just outside its nearest face", JSON.stringify(outOfBox([1.5, 2, 0], mam, 0.4)) === JSON.stringify([2.4, 2, 0]) && outOfBox([5, 2, 0], mam, 0.4) === null);
check("17. The scene pushes the camera out and draws creatures front faces only", /outOfBox\(\s*this\.camera\.position/.test(v) && /mat\.side = THREE\.FrontSide/.test(v));
done();

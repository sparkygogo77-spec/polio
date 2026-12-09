// 🐂 BULLMAP (J, 9 Dec 2026): the Rage Bull's ram as a small 3D model in the animation map. No server.
//   node tests/bullmap.mjs
// 1. the small model is the bull's real model: every one of its boxes drawn as a solid (faces, not a blur), the four
//    legs found and swinging;
// 2. the count beside it is the Construct Lab's loop: the ram played once breaks as many blocks as the lab's own run,
//    rising through the run;
// 3. the bull's map: every step plays the bull, its seconds are the ram's at J's game values, its links land.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { drawBull3d, legOf } from "../src/features/constructlab/bull3d.ts";
import { ramRun, brokenBy } from "../src/features/constructlab/ramRun.ts";
import { gameValues, track } from "../src/features/constructlab/model.ts";
import { makeScene, runAll } from "../src/features/constructlab/sim.ts";
import { findNode, queueAnim } from "../src/features/animmap/mapRules.ts";

const here = dirname(fileURLToPath(import.meta.url));
const read = (p) => JSON.parse(readFileSync(join(here, "..", p), "utf8"));
const bull = read("src/features/constructlab/constructs/rage_bull.json");
const map = read("src/features/animmap/maps/rage-bull.animmap.json");
let bad = 0;
const ok = (cond, what) => { console.log(`${cond ? "ok  " : "FAIL"} ${what}`); if (!cond) bad++; };

/* 1. the model: a canvas that only counts what is drawn */
const calls = { fill: 0, paths: [] };
const fake = new Proxy({}, { get: (_, k) => (k === "fill" ? () => { calls.fill++; } : k === "moveTo" ? (x, y) => { calls.paths.push([x, y]); } : () => {}), set: () => true });
const pose = { yaw: -0.55, pitch: 0.32, gallop: 0, stride: 0.6, formed: 1, alpha: 1 };
const faces = drawBull3d(fake, bull.model.boxes, 66, 74, 92, pose);
ok(faces >= bull.model.boxes.length * 2 && calls.fill === faces, `every box drawn as a solid: ${faces} lit faces for ${bull.model.boxes.length} boxes`);
const xs = calls.paths.map((p) => p[0]), ys = calls.paths.map((p) => p[1]);
ok(Math.max(...xs) - Math.min(...xs) < 132 && Math.abs(Math.max(...ys) - 74) < 8, `small: fits a 132 px step (${Math.round(Math.max(...xs) - Math.min(...xs))} px wide), feet on the ground (lowest ${Math.max(...ys).toFixed(1)}, ground 74)`);
const legs = [0, 1, 2, 3].map((l) => bull.model.boxes.filter((b) => legOf(b) === l).length);
ok(legs.every((n) => n >= 3), `four legs found (${legs.join(", ")} boxes)`);
calls.paths.length = 0; drawBull3d(fake, bull.model.boxes, 66, 74, 92, { ...pose, gallop: 0 }); const a = JSON.stringify(calls.paths);
calls.paths.length = 0; drawBull3d(fake, bull.model.boxes, 66, 74, 92, { ...pose, gallop: Math.PI / 2 }); const b = JSON.stringify(calls.paths);
ok(a !== b, "the legs gallop (two phases draw differently)");
calls.fill = 0; const half = drawBull3d(fake, bull.model.boxes, 66, 74, 92, { ...pose, formed: 0.4 });
ok(half > 0 && half < faces, `it forms from the ground up (${half} of ${faces} faces at 40%)`);

/* 2. the count */
const v = gameValues(bull);
const r = ramRun(bull, v);
const lab = runAll(makeScene(track(bull, v), v, 7));
ok(r.total === lab.broken, `the map's count is the lab's: ${r.total} blocks (lab ${lab.broken})`);
ok(brokenBy(r, 0) === 0 && brokenBy(r, r.run / 2) > 0 && brokenBy(r, r.run / 2) < brokenBy(r, r.run + 2), `it climbs through the run (0 → ${brokenBy(r, r.run / 2)} → ${brokenBy(r, r.run + 2)})`);

/* 3. the map */
const steps = map.anims.flatMap((x) => x.chain);
ok(steps.length >= 3 && steps.every((n) => n.model === "rage_bull"), `every step of the bull's map plays the bull (${steps.length})`);
const ram = map.anims.find((x) => x.id === "ram");
const secs = Object.fromEntries(ram.chain.map((n) => [n.role, n.seconds]));
ok(Math.abs(secs.enter - r.charge) < 0.01 && Math.abs(secs.loop - r.run) < 0.01 && Math.abs(secs.leave - r.fade) < 0.01, `the ram's steps last the game's seconds: charge ${secs.enter}, run ${secs.loop}, fade ${secs.leave} (ram ${r.charge}, ${r.run}, ${r.fade})`);
ok(map.links.every((l) => findNode(map, l.from) && findNode(map, l.to)), `every link lands (${map.links.length})`);
ok(queueAnim(ram, {}).every((q) => q.model === "rage_bull"), "queued, the steps still play the bull");

console.log(bad ? `RESULT_BULLMAP FAIL ${bad}` : "RESULT_BULLMAP");
process.exit(bad ? 1 : 0);

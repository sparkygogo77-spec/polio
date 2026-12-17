#!/usr/bin/env node
/**
 * 🌊 SIMVIEW2 step 0, no server: where the models of one sandbox stand and how they keep apart (`creatures/herd.ts`).
 *
 *   node tests/simview2.mjs
 *
 * Red on base: herd.ts does not exist there.
 */
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";
import { withParts } from "./stagesplit-src.mjs";

const { check, done } = checker();
let herd = null;
try { herd = await import("../src/features/creatures/herd.ts"); } catch (e) { check("0. creatures/herd.ts loads", false, String(e?.message ?? e)); done(); process.exit(1); }
const { spots, separate, memberId, promptText } = herd;

/* 1. A row: the first in the middle, the others each side, each its own width plus the gap from the next. */
const radii = [3, 1, 5, 0.5];
const sp = spots(radii, 2);
let apart = true;
for (let i = 0; i < sp.length; i++) for (let j = i + 1; j < sp.length; j++) if (Math.hypot(sp[i].x - sp[j].x, sp[i].z - sp[j].z) < radii[i] + radii[j] + 1.99) apart = false;
check("1. Spots: the first in the middle, the rest each side, none inside another (a giant beside a small one)", sp[0].x === 0 && sp[1].x > 0 && sp[2].x < 0 && sp[3].x > sp[1].x && apart, JSON.stringify(sp));

/* 2. Two standing in one spot are pushed apart to their two radii; a held one does not move. */
const b = [{ x: 0, z: 0, r: 2 }, { x: 0.5, z: 0, r: 1 }];
const hits = separate(b, 4);
check("2. Separate: two overlapping models end their two radii apart, half each", hits === 1 && Math.abs(Math.hypot(b[1].x - b[0].x, b[1].z - b[0].z) - 3) < 0.01 && b[0].x < 0 && b[1].x > 0.5, JSON.stringify(b));
const f = [{ x: 0, z: 0, r: 2, fixed: true }, { x: 1, z: 0, r: 1 }];
separate(f);
check("3. Separate: a model held still keeps its spot; the other takes the whole push", f[0].x === 0 && Math.abs(f[1].x - 3) < 0.01, JSON.stringify(f));
const same = [{ x: 4, z: 4, r: 1 }, { x: 4, z: 4, r: 1 }];
separate(same);
check("4. Separate: two in the very same spot still come apart (no divide by zero)", Math.abs(Math.hypot(same[1].x - same[0].x, same[1].z - same[0].z) - 2) < 0.01 && Math.abs(same[0].x - 3) < 0.01, JSON.stringify(same));
const crowd = Array.from({ length: 8 }, (_, i) => ({ x: (i % 3) * 0.3, z: Math.floor(i / 3) * 0.3, r: 1 + (i % 2) }));
for (let k = 0; k < 30; k++) separate(crowd);
let worst = Infinity;
for (let i = 0; i < crowd.length; i++) for (let j = i + 1; j < crowd.length; j++) worst = Math.min(worst, Math.hypot(crowd[i].x - crowd[j].x, crowd[i].z - crowd[j].z) - crowd[i].r - crowd[j].r);
check("5. Separate: a heap of eight settles with no one inside another within a few frames", worst > -0.05, `worst gap ${worst.toFixed(3)}`);

/* 6. Ids and the prompt's words. */
const u = "http://127.0.0.1:47821/projects/model?project=lanterns&path=creatures%2Fspidercrab%2Ftakes_r3%2Fcrab3r2_stilt.glb";
check("6. A member's id comes from its file", memberId(u) === "creatures-spidercrab-takes-r3-crab3r2-stilt-glb", memberId(u));
const t = promptText("crab3r2_stilt", "creatures/spidercrab/takes_r3/crab3r2_stilt.glb", " longer legs ", ["megalodon_r2_t1"]);
check("7. A prompt names the model and its file, then J's words, then who else stands there", t.startsWith("[Sandbox] crab3r2_stilt (creatures/spidercrab/takes_r3/crab3r2_stilt.glb): longer legs") && t.includes("In the same sandbox: megalodon_r2_t1"), t);

/* 12-15. The Creatures room's statuses (creatures/status.ts). */
const S = await import("../src/features/creatures/status.ts");
const st = S.freshStatus();
const blows = [1, 2, 3, 4, 5].map(() => S.hit(st));
check("12. Health: five hits of 4 take 20; only the last kills; a dead one takes no more", blows.join() === "false,false,false,false,true" && st.dead && st.hp === 0 && S.hit(st) === false, JSON.stringify({ blows, st }));
S.revive(st);
check("13. Revive: full health, alive", !st.dead && st.hp === st.maxHp);
check("14. Mood: calm rests longest and acts least; enraged hardly rests and goes a third quicker", S.restBy("calm", 10) > S.restBy("hunting", 10) && S.restBy("hunting", 10) > S.restBy("enraged", 10) && S.actBy("enraged", 8) < S.actBy("calm", 8) && S.speedBy("enraged") > S.speedBy("calm") && !S.fastMove("calm") && S.fastMove("hunting"));
check("15. Its death clip and its fastest / slowest move by name and speed", S.deathClip(["walk", "spider_death_curl"]) === "spider_death_curl" && S.deathClip(["walk"]) === null && S.moveFor(["walk", "dash"], { walk: 1, dash: 5 }, true) === "dash" && S.moveFor(["walk", "dash"], { walk: 1, dash: 5 }, false) === "walk");
const gw = readFileSync(new URL("../src/features/models/genWorld.ts", import.meta.url), "utf8");
check("16. World size: the generated world builds as many chunks out as J sets (1 to 12)", /setRadius\(r: number, x: number, z: number\)/.test(gw) && /chunksAround\(x, z, this\.radius\)/.test(gw));

/* 8. Source: a round's "open all" goes to one sandbox; every model in it gets a pane; the pane sends J's words as a Builder send. */
const swap = readFileSync(new URL("../src/features/agents/RoundSwap.tsx", import.meta.url), "utf8");
const pane = readFileSync(new URL("../src/features/hub/BehaviourPane.tsx", import.meta.url), "utf8");
const fm = withParts(new URL("../", import.meta.url), "src/features/models/float/FloatModels.tsx");
check("8. A round's All in model view opens one sandbox (not side-by-side views)", /if \(f\.sandbox\) \{ f\.sandbox\(/.test(swap));
check("9. The pane: a strip of every model, Add a model, a guest pane with Swap, Remove, verdict and words", ["data-sandbox-strip", "data-sandbox-add", "data-guest-pane", "data-sim-swap", "data-sandbox-remove", "data-sandbox-prompt", "<TakeVerdict name={m.name} />"].every((x) => pane.includes(x)));
check("10. Words go as a Builder send (a say press to the coordinator)", /postPress\(pp\.press\(\{ kind: "say", target: "coordinator", text: withIterations\(promptText\(/.test(pane));
check("11. The model view: Shift-click selects a model and an ordinary click attacks, on the ground sends the selected one there", /st\?\.who\(e\.clientX, e\.clientY\)/.test(fm) && fm.includes("e.shiftKey || hit.id === me") && fm.includes("st.attack(me, hit.id)") && /st\.ping\(inSandbox \? sbSel : "main"/.test(fm));
done();

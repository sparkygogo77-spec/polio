#!/usr/bin/env node
/**
 * 🥊 CONTACT (J, 2 Dec: "update on fighting physics? their largely messed"; "they dont touch eachother and strike well
 * beyond their range"; "the titanaboa sent it insanely far, it just looks funny without proper hit physics registration").
 * Runs the import-free maths (`sensesContact.ts`, `fight.ts`, `senses.ts`) in Node and reads the wiring from source.
 *
 *   node tests/contact.mjs
 *
 * Red on base: hits are tested on the ground plane (a claw 0.3 block over a body counts) and bodies are held apart by
 * circles; there are no capsules, no grip, no spark in the replay.
 */
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";
import { withParts } from "./stagesplit-src.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const src = (p) => { try { return readFileSync(new URL(p, ROOT), "utf8"); } catch { return ""; } };
let C = null, F = null, S = null;
try { C = await import(new URL("src/features/creatures/sensesContact.ts", ROOT).href); } catch (e) { console.log("no contact maths:", e.message.split("\n")[0]); }
try { F = await import(new URL("src/features/creatures/fight.ts", ROOT).href); } catch (e) { console.log("no fight engine:", e.message.split("\n")[0]); }
try { S = await import(new URL("src/features/creatures/senses.ts", ROOT).href); } catch (e) { console.log("no senses:", e.message.split("\n")[0]); }
check("1. Bodies are capsules in 3D and the engine strikes and holds with them", !!C && !!F?.contactOf && !!F?.holdOn && !!F?.fleshGap);
if (!C || !F?.contactOf || !S) { done(); process.exit(1); }
const { makeFighter, stepFight, duel, contactOf, fleshGap, toBody, tipOf } = F;
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/* A snake lying along x, its flesh 0.3 thick, its back 0.6 over the ground; a crab whose claw is right over it. */
const snake = () => { const s = makeFighter({ id: "snake", name: "titanoboa", x: 0, z: 0, heading: Math.PI / 2, r: 3, walk: 0 }, rng(1)); s.caps = [[-3, 0.3, 0, 3, 0.3, 0, 0.3]]; s.body = [[-3.3, -0.3, 3.3, 0.3]]; s.phase = "recover"; s.t = 5; return s; };
const crab = (tipY) => {
  const c = makeFighter({ id: "crab", name: "spider crab", x: 0, z: -1, heading: 0, r: 0.8, walk: 0 }, rng(2));
  c.tip = [0, 1]; c.tipY = tipY; c.reach = 0.1; c.caps = [[0, 0.5, 0, 0, 0.5, 0, 0.45]];
  c.grips = true; c.phase = "strike"; c.t = 0.3; c.lunge = 0; c.speed = 0;
  return c;
};
const strike = (tipY) => { const a = crab(tipY), b = snake(); return { a, b, events: stepFight(a, b, 1 / 30, () => 0.99) }; };
const over = strike(0.9), on = strike(0.6);
const [tx, tz] = tipOf(over.a);
check("2. A claw 0.3 block over the body does not hit (the old ground-plane test called it touching)",
  !over.events.some((e) => e.kind === "hit") && Math.abs(contactOf(over.a, over.b).gap - 0.3) < 0.01 && toBody(over.b, tx, tz) === 0,
  `part to flesh ${contactOf(over.a, over.b).gap.toFixed(3)}, on the ground plane ${toBody(over.b, tx, tz)}, events ${over.events.map((e) => e.kind)}`);
const hit = on.events.find((e) => e.kind === "hit");
check("3. The same claw touching the body's back hits, and the hit carries where they met (the replay's spark)",
  !!hit && hit.gap <= 0.1 && Array.isArray(hit.at3) && Math.abs(hit.at3[1] - 0.6) < 0.05 && Math.hypot(hit.at3[0], hit.at3[2]) < 0.05,
  JSON.stringify(hit && { gap: hit.gap, at3: hit.at3 }));
check("4. A landed hit keeps its grip a moment (a bite, a coil, a clinch)", (on.a.hold ?? 0) > 0, `hold ${on.a.hold}`);

/* Head pitch: the cones tip with the head. */
const [eyeUp] = S.eyeDirs(0, 20, 0.5), [eyeLevel] = S.eyeDirs(0, 20, 0);
const aboveAhead = [0, 4, 6];
check("5. Sight cones follow the head's pitch: tipped up, it sees what is above and ahead",
  Math.abs(eyeUp[1] - Math.sin(0.5)) < 1e-9 && S.inCone([0, 1, 0], eyeUp, 25, 20, aboveAhead) && !S.inCone([0, 1, 0], eyeLevel, 25, 20, aboveAhead), JSON.stringify(eyeUp));

/* Whole fights with bodies as capsules: nothing overlaps; while one holds the other they touch (within 0.2 block). */
const fightWith = (seed) => {
  const a = makeFighter({ id: "crab", name: "spider crab", x: 0, z: 0, heading: 0, r: 1.2, walk: 1.5 }, rng(seed));
  a.tip = [0.3, 1.5]; a.tipY = 0.5; a.reach = 0.15; a.caps = [[0, 0.6, -0.3, 0, 0.6, 0.3, 0.6], [-0.8, 0.4, 0.7, 0.8, 0.4, 0.7, 0.2]]; a.grips = true;
  const b = makeFighter({ id: "snake", name: "titanoboa", x: 0.5, z: 7, heading: Math.PI, r: 3, walk: 1 }, rng(seed + 1));
  b.tip = [0, 3]; b.tipY = 0.35; b.reach = 0.2; b.caps = [[0, 0.35, -3, 0, 0.35, 0, 0.35], [0, 0.35, 0, 0, 0.45, 2.7, 0.35]]; b.grips = true;
  const frames = [];
  const r = duel(a, b, { seconds: 45, rand: rng(seed + 2), onFrame: (t) => frames.push({ t, gap: fleshGap(a, b), held: (a.hold ?? 0) > 0 || (b.hold ?? 0) > 0, ground: a.onGround && b.onGround }) });
  return { ...r, frames };
};
const runs = [11, 12, 13].map(fightWith), frames = runs.flatMap((r) => r.frames), hits = runs.flatMap((r) => r.events.filter((e) => e.kind === "hit"));
const minGap = Math.min(...frames.map((f) => f.gap)), held = frames.filter((f) => f.held && f.ground), heldMax = Math.max(...held.map((f) => f.gap)), heldMin = Math.min(...held.map((f) => f.gap));
check("6. Bodies never pass through each other (flesh gap never under −0.02 block)", frames.length > 100 && minGap >= -0.02, `closest ${minGap.toFixed(3)} over ${frames.length} frames`);
check("7. While grappling they touch: never more than 0.2 block apart, never overlapping", held.length >= 10 && heldMax <= 0.2 && heldMin >= -0.02, `${held.length} held frames, gap ${heldMin.toFixed(3)} … ${heldMax.toFixed(3)}`);
check("8. Both land hits, each with its striking part on the other's flesh (within its reach)", hits.some((e) => e.from === "crab") && hits.some((e) => e.from === "snake") && hits.every((e) => e.gap <= 0.2 + 1e-6 && e.at3), `${hits.length} hits, widest ${Math.max(...hits.map((e) => e.gap)).toFixed(3)}`);

/* A mammoth and an orangutan with no model read (one upright capsule each) still fight at contact. */
const mo = duel(makeFighter({ id: "mammoth", x: 0, z: 0, r: 3, walk: 1.4 }, rng(21)), makeFighter({ id: "orangutan", x: 9, z: 1, heading: Math.PI, r: 0.8, walk: 2.2 }, rng(22)), { seconds: 60, rand: rng(23) });
const moHits = mo.events.filter((e) => e.kind === "hit");
check("9. A mammoth and an orangutan (no model) both land hits at contact; the big one reaches down to the small one", moHits.some((e) => e.from === "mammoth") && moHits.some((e) => e.from === "orangutan") && moHits.every((e) => e.gap <= 0.1 + 1e-6), `${moHits.length} hits`);

/* The wiring: the model is read as capsules and head pitch; the viewer holds bodies apart by flesh for everyone, keeps a
   grip, and the replay shows a spark where it touched and the knock-back arrow. */
const body = src("src/features/creatures/sensesBody.ts"), viewer = withParts(new URL("../", import.meta.url), "src/features/models/viewer.ts"), pane = src("src/features/creatures/FightPane.tsx");
check("10. Capsules come off the skin round each bone (and off each mesh), and the head bone's pitch tips the cones", /function skinSegs/.test(body) && /function pitchOf/.test(body) && /eyeDirs\(heading \+ headYaw, axis, pitch\)/.test(body) && /caps, pitch/.test(body));
check("11. The sandbox holds every pair apart by flesh (in a fight or not) and a fighter keeps its grip", /private touchApart\(\)/.test(viewer) && /this\.touchApart\(\);/.test(viewer) && /separateBodies\(a, b\)/.test(viewer) && /holdOn\(f, them\)/.test(viewer) && /f\.caps = s\.shape\.caps/.test(viewer));
check("12. The replay stops on the hit with a spark where it touched and an arrow as far as it really slid", /sim_spark/.test(viewer) && /sim_knock_arrow/.test(viewer) && /H\.slid/.test(viewer) && /markHit\(true\)/.test(viewer) && /replayLastHit/.test(pane));
done();

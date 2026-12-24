#!/usr/bin/env node
/**
 * 👁 SENSES (J, 2 Dec: sight cones from each side of the head, a hearing sphere, all 3D and draggable; "damage physics
 * still arent proper, they dont touch eachother and strike well beyond their range, where are my settings").
 * Runs the import-free maths (`senses.ts`, `fight.ts`) in Node and reads the wiring from source.
 *
 *   node tests/senses.mjs
 *
 * Red on base: there are no senses (flat rings only) and a strike lands when two circles touch, however far the jaw is.
 */
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";
import { withParts } from "./stagesplit-src.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const src = (p) => { try { return readFileSync(new URL(p, ROOT), "utf8"); } catch { return ""; } };
let S = null, F = null;
try { S = await import(new URL("src/features/creatures/senses.ts", ROOT).href); } catch (e) { console.log("no senses:", e.message.split("\n")[0]); }
try { F = await import(new URL("src/features/creatures/fight.ts", ROOT).href); } catch (e) { console.log("no fight engine:", e.message.split("\n")[0]); }
check("1. The senses exist", !!S && !!F);
if (!S || !F) { done(); process.exit(1); }
const { sensesOf, speciesOf, eyeDirs, inCone, perceive, dragValue, setTune, TUNE, MC_TUNE, SPECIES } = S;

const snake = sensesOf("titanoboa_r1_t1", 3), croc = sensesOf("crocodile_giant", 3), cat = sensesOf("tiger", 1), crab = sensesOf("spidercrab_clips", 1);
check("2. A snake and a crocodile have side eyes with a small overlap in front; a big cat looks forward (wide overlap)",
  snake.eyes === "side" && croc.eyes === "side" && 2 * (snake.half - snake.axis) <= 40 && 2 * (croc.half - croc.axis) <= 40 && 2 * (cat.half - cat.axis) >= 100,
  JSON.stringify({ snake: [snake.half, snake.axis], croc: [croc.half, croc.axis], cat: [cat.half, cat.axis] }));
check("3. Every species has its numbers and a source; the snake's note says it leads with smell and the ground, not its eyes",
  SPECIES.every((s) => s.total > 0 && s.overlap >= 0 && s.source) && /smell/i.test(snake.note) && /ground/i.test(snake.note) && snake.see < croc.see && snake.feel > snake.see,
  `${snake.note} | see ${snake.see} feel ${snake.feel}`);
check("4. The giant crocodile MODELFIX is building is read as a crocodilian; the spider crab as a crab", speciesOf("sarcosuchus_giant").label === "crocodilian" && crab.species === "crab", `${speciesOf("sarcosuchus_giant").label} ${crab.species}`);

/* Cones: from each eye, turned out; a point behind is not seen, one off to the side is; turning the head turns them. */
const [l, r] = eyeDirs(0, snake.axis);
const eyesAt = (yaw) => eyeDirs(yaw, snake.axis).map((dir, i) => ({ at: [i ? -0.2 : 0.2, 1, 0], dir }));
const seen = (yaw, p) => eyesAt(yaw).some((e) => inCone(e.at, e.dir, snake.half, snake.see, p, 0.2));
check("5. Two cones, one per eye, each turned out to its side", l[0] > 0 && r[0] < 0 && Math.abs(l[2] - r[2]) < 1e-9, JSON.stringify([l, r]));
check("6. Seen to the side and in front, not straight behind; out of range not seen", seen(0, [5, 1, 1]) && seen(0, [0, 1, 4]) && !seen(0, [0, 1, -5]) && !seen(0, [0, 1, snake.see + 5]));
check("7. Turning the head turns the cones (behind is seen once it looks round)", !seen(0, [0, 1, -5]) && seen(Math.PI, [0, 1, -5]));
const me = { eyes: eyesAt(0), ear: [0, 1, 0], feet: [0, 0, 0], s: snake };
const behindStill = perceive(me, { at: [0, 1, -5], r: 0.3, heard: 1, moving: false }), behindWalking = perceive(me, { at: [0, 1, -5], r: 0.3, heard: 6, moving: true });
check("8. Something still behind it goes unnoticed; walking behind it, it feels the ground", !behindStill.any && behindWalking.felt, JSON.stringify({ behindStill, behindWalking }));

/* Drag: the cone's end sets how far it sees, its rim how wide, the sphere's edge how far it hears. */
check("9. A drag sets the range along the cone, the width off its axis, a sphere's radius",
  dragValue("see", [0, 0, 0], [0, 0, 1], [0.3, 0, 12]) === 12 && Math.round(dragValue("width", [0, 0, 0], [0, 0, 1], [1, 0, 1])) === 45 && dragValue("hear", [0, 0, 0], [0, 0, 1], [3, 4, 0]) === 5);
const big = sensesOf("titanoboa_r1_t1", 3, { see: 40, width: 20 });
check("10. J's own values win over the species'", big.see === 40 && big.half === 20, JSON.stringify(big));

/* Fights that touch: two long snakes whose circles overlap but whose jaws are far from each other's bodies. */
const { makeFighter, duel, strikeGap, reachNow, tipOf } = F;
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const snakeF = (id, x, heading, body) => makeFighter({ id, name: "titanoboa", x, z: 0, heading, r: 5, walk: 0 }, rng(3));
const far = () => {
  /* Bodies are a thin line along x (their length); jaws at the head end, 4.5 blocks out; they face away from each other. */
  const a = snakeF("a", 0, -Math.PI / 2), b = snakeF("b", 3, Math.PI / 2);
  a.tip = [0, 4.5]; b.tip = [0, 4.5]; a.body = [[-0.3, -0.3, 4.5, 0.3]]; b.body = [[-4.5, -0.3, 0.3, 0.3]];
  return [a, b];
};
const [fa, fb] = far();
const g0 = strikeGap(fa, fb);
/* Each opens with a strike facing away: both must miss. In the 4 s one may turn right round and bite (big bodies turn
   faster since C129FIGHT): that hit counts only with its jaw on the other's body, measured here on the frame it lands. */
const opening = (() => {
  const [a, b] = far(); a.walk = b.walk = 0; a.phase = b.phase = "windup"; a.t = b.t = 0.01;
  const frames = [], r = duel(a, b, { seconds: 4, rand: rng(9), onFrame: (time) => { frames.push({ time, a: strikeGap(a, b), b: strikeGap(b, a) }); } });
  const strikes = r.events.filter((e) => e.kind === "hit" || e.kind === "whiff");
  const first = ["a", "b"].map((id) => strikes.find((e) => e.from === id)?.kind);
  /* The closest its jaw came within a tenth of a second of the hit (the blow itself knocks the other back). */
  const hits = strikes.filter((e) => e.kind === "hit").map((e) => ({ said: e.gap, seen: Math.min(...frames.filter((f) => Math.abs(f.time - e.time) < 0.1).map((f) => f[e.from])), reach: reachNow(e.from === "a" ? a : b) }));
  return { first, hits };
})();
check("11. Circles that overlap are not a hit: the jaw must reach the body (out of reach, both miss; a later hit is a real touch)",
  g0 > 1 && opening.first.every((k) => k === "whiff") && opening.hits.every((h) => h.said <= h.reach && h.seen <= h.reach + 0.05), `jaw to body ${g0.toFixed(2)}, ${JSON.stringify(opening)}`);
const touching = (() => {
  const a = makeFighter({ id: "a", name: "spider crab", x: 0, z: 0, heading: 0, r: 2, walk: 1.5 }, rng(4)), b = makeFighter({ id: "b", name: "titanoboa", x: 0, z: 6, heading: Math.PI, r: 5, walk: 1 }, rng(5));
  a.tip = [0.4, 1.6]; a.body = [[-2, -2, 2, 2]]; b.tip = [0, 4]; b.body = [[-0.4, -4, 0.4, 4]];
  return duel(a, b, { seconds: 60, rand: rng(6) }).events.filter((e) => e.kind === "hit");
})();
check("12. A crab and a snake that close in do land hits, each with its striking part on the other's body (gap within reach)", touching.length > 0 && touching.every((e) => e.gap <= 0.4 + 1e-6), `${touching.length} hits, gaps ${touching.slice(0, 5).map((e) => e.gap.toFixed(2)).join(" ")}`);
check("13. A hit lands where the striking part is", touching.length > 0 && touching.every((e) => Array.isArray(e.at) && e.at.length === 2));

/* Settings: damage and knockback multiply; Reset to Minecraft puts 1× back. */
const once = () => { const a = makeFighter({ id: "a", name: "spider", x: 0, z: 0, r: 0.5, walk: 2 }, rng(7)), b = makeFighter({ id: "b", name: "spider", x: 2.5, z: 0, heading: Math.PI, r: 0.5, walk: 2 }, rng(8)); return duel(a, b, { seconds: 30, rand: rng(10) }).events.find((e) => e.kind === "hit" && !e.crit); };
const base = once(); setTune({ damage: 2, knock: 3 }); const doubled = once(); setTune(MC_TUNE);
check("14. Settings: damage 2× doubles a hit, knockback 3× triples it; Reset to Minecraft is 1× everywhere", !!base && !!doubled && Math.abs(doubled.damage - base.damage * 2) < 0.02 && Math.abs(doubled.knock - base.knock * 3) < 0.0021 /* knock is rounded to 0.001 */ && Object.values(TUNE).every((v) => v === 1), JSON.stringify({ base: base && [base.damage, base.knock], doubled: doubled && [doubled.damage, doubled.knock] }));
void tipOf;

/* J (21:10): "the titanaboa sent it insanely far": knock-back scales with the real hit and stays inside Minecraft-like limits. */
const { hitKnock, takeHit, KNOCK_MAX, KNOCK_SLIDE } = F;
const heavy = hitKnock(0, 125, 8, 3, 2), light = hitKnock(0, 1, 8, 3, 2), slow = hitKnock(0, 125, 8, 0, 2), ravager = hitKnock(1.5, 1e4, 1, 9, 2);
const crabT = makeFighter({ id: "crab", name: "spider crab", x: 0, z: 0, r: 2, walk: 1 }, rng(11));
takeHit(crabT, { kind: "hit", from: "snake", to: "crab", at: [0, 0], gap: 0, damage: 4, knock: KNOCK_MAX, dir: [1, 0], mass: 125, speed: 3, blocked: false });
let slid = 0; for (let k = 0; k < 200; k++) { const x0 = crabT.x; crabT.phase = "stagger"; crabT.t = 1; F.stepFight(crabT, makeFighter({ id: "far", x: 500, z: 0, r: 1, walk: 0 }), 0.05, rng(12)); slid += Math.abs(crabT.x - x0); }
check("19. Knock-back scales with the hit (a heavy, fast striker more than a light or still one), never over the strongest mob's, and never slides a body further than 3 of its radius",
  heavy > slow && heavy > light && ravager <= KNOCK_MAX && slid <= KNOCK_SLIDE * crabT.r + 0.05, JSON.stringify({ heavy, light, slow, ravager, slid: Math.round(slid * 100) / 100, cap: KNOCK_SLIDE * crabT.r }));

/* Wiring. */
const viewer = withParts(new URL("../", import.meta.url), "src/features/models/viewer.ts"), view = src("src/features/creatures/sensesView.ts"), pane = src("src/features/creatures/FightPane.tsx"), spane = src("src/features/creatures/sensesPane.tsx"), body = src("src/features/creatures/sensesBody.ts");
check("15. The view draws 3D cones, spheres and a ground dome with handles to drag (no flat rings)", /LatheGeometry/.test(view) && /SphereGeometry/.test(view) && /sim_handle_/.test(view) && /setPointerCapture/.test(view) && /this\.drawSenses\(\)/.test(viewer));
check("16. Senses are read off any model's eyes, ears, jaw or claw and body", /eye/.test(body) && /ear/.test(body) && /claw\|pincer/.test(body) && /isBone/.test(body));
check("17. Each creature notices only what it sees, hears or feels; fighters strike with their real part", /g\.others = \(\) => this\.perceivedBy\(g\.id\)/.test(viewer) && /this\.feedShapes\(\)/.test(viewer) && /strikeGap/.test(viewer + src("src/features/creatures/fight.ts")));
check("18. The Fights panel has Settings with Reset to Minecraft; the creature's pane has Senses sliders", /data-fight-settings/.test(pane) && /Reset to Minecraft/.test(pane) && /data-sense=/.test(spane) && /SensesPane/.test(src("src/features/hub/BehaviourPane.tsx")));
process.exit(done());

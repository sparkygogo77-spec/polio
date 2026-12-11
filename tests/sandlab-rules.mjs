#!/usr/bin/env node
/**
 * 🐂 SANDLAB rules (node, no browser): the animation ring's layout, its lines and the per-creature damage.
 *   node tests/sandlab-rules.mjs
 */
import { checker } from "./header-lib.mjs";
import { ringSpots, spotsOf, drawLine, iconFor, clipLabel, linesText, clampSpot } from "../src/features/hub/mob/ringRules.ts";
import { MOB_DAMAGE, damageBy, setMobDamage } from "../src/features/creatures/mobDamage.ts";

const { check, done } = checker();
const six = ["Idle", "Walk", "Run", "Rage_Charge", "Hurt", "Death"];
const r = ringSpots(six);
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
check("1. Six clips stand on a ring, evenly apart, none on another", six.every((c) => Math.abs(d(r[c], { x: 0.5, y: 0.5 }) - 0.4) < 1e-9) && Math.abs(d(r.Idle, r.Walk) - d(r.Run, r.Rage_Charge)) < 1e-9);
const many = Array.from({ length: 30 }, (_, i) => `clip${i}`), g = ringSpots(many);
check("2. Thirty clips make a grid: every spot its own, inside the box", new Set(many.map((c) => `${g[c].x.toFixed(3)},${g[c].y.toFixed(3)}`)).size === 30 && many.every((c) => g[c].x > 0 && g[c].x < 1 && g[c].y > 0 && g[c].y < 1));
const s = spotsOf(six, { at: { Run: { x: 0.1, y: 0.2 } }, lines: [] });
check("3. A dragged clip keeps J's spot, the rest stay on the ring", s.Run.x === 0.1 && s.Walk.x === r.Walk.x);
check("3b. A drag past the edge stays inside", JSON.stringify(clampSpot({ x: -1, y: 2 })) === JSON.stringify({ x: 0.04, y: 0.94 }));
let L = drawLine([], "Walk", "Run");
check("4. A new line follows directly", L.length === 1 && L[0].type === "follows");
L = drawLine(L, "Run", "Walk");
check("4b. The same pair again (either way) steps to the next relation", L.length === 1 && L[0].type === "can-follow");
L = drawLine(drawLine(drawLine(L, "Walk", "Run"), "Walk", "Run"), "Walk", "Run");
check("4c. After never connects, the line goes", L.length === 0);
check("4d. A clip to itself draws nothing", drawLine([], "Walk", "Walk").length === 0);
const icons = ["idle", "walk", "run", "charge", "hurt", "death", "walk-bob", "pick-up"];
check("5. Clips wear the map's icons by name", iconFor("Armature|Rage_Charge.001", icons) === "charge" && iconFor("WalkBob", icons) === "walk" && iconFor("Walk_Bob", icons) === "walk-bob" && iconFor("Breathe Stand", icons) === "idle" && iconFor("swish", icons) === "move");
check("6. Clip names in plain words", clipLabel("Armature|Rage_Charge.001") === "Rage charge" && clipLabel("walkCycle") === "Walk cycle");
check("7. Lines as words for the chat", linesText("Rage Bull", [{ from: "Walk", to: "Run", type: "follows" }]) === "Animation map for Rage Bull:\nWalk → Run (follows directly)");
setMobDamage("g1", 2.5); setMobDamage("main", 1);
check("8. Damage is each creature's own (1 is not stored)", damageBy("g1") === 2.5 && damageBy("g2") === 1 && !("main" in MOB_DAMAGE));
setMobDamage("g1", 99);
check("8b. Damage stays within 0..10", damageBy("g1") === 10);
done();

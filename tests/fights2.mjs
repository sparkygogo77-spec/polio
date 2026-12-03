#!/usr/bin/env node
/**
 * ⚔ FIGHTS 2 (J, 2 Dec: "perfect fight physics to minecraft, arrows stick how they should, damage makes sense"):
 * Minecraft Java Edition's combat numbers (`src/features/creatures/mc.ts`) and the fight engine using them.
 *
 *   node tests/fights2.mjs
 *
 * Red on base: there is no mc.ts (health and damage came from size, knockback from mass, no invulnerability).
 */
import { checker } from "./header-lib.mjs";
import { readFileSync } from "node:fs";
import { withParts } from "./stagesplit-src.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
let MC = null, F = null;
try { MC = await import(new URL("src/features/creatures/mc.ts", ROOT).href); F = await import(new URL("src/features/creatures/fight.ts", ROOT).href); } catch (e) { console.log("missing:", e.message.split("\n")[0]); }
check("1. Minecraft's combat rules exist (mc.ts)", !!MC && !!F);
if (!MC || !F) { done(); process.exit(1); }
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

const sp = MC.mcStatsFor("spiderlegs_orb_weaver"), mam = MC.mcStatsFor("mammoth_r3_t2"), crab = MC.mcStatsFor("crab3r2_stilt");
check("2. Mob numbers from the wiki: spider 16 health / 2 damage, mammoth as a ravager 100 / 12, crab as a zombie 20 / 3 with 2 armour", sp.health === 16 && sp.damage === 2 && mam.as === "ravager" && mam.health === 100 && mam.damage === 12 && crab.health === 20 && crab.armor === 2, JSON.stringify({ sp, mam, crab }));

const k = MC.knockback([0, 0, 0], 1, 0, 0.4);
const k2 = MC.knockback([0.2, 0.3, 0], 1, 0, 0.4);
check("3. Knockback 0.4: pushed away from the attacker, lifted min(0.4, vy/2 + 0.4); old speed halved", near(k[0], 0.4) && near(k[1], 0.4) && near(k[2], 0) && near(k2[0], 0.5) && near(k2[1], 0.4), JSON.stringify({ k, k2 }));
const g = MC.knockback([0, 0, 0], 1, 0, MC.meleeKnock(0), 1);
check("4. Knockback resistance 1 (an iron golem) is not pushed; a ravager's attack_knockback 1.5 pushes harder", g[0] === 0 && g[1] === 0 && MC.meleeKnock(1.5) > MC.meleeKnock(0) && near(MC.meleeKnock(1.5), 1.15));

const i1 = MC.throughIframes(0, 0, 6), i2 = MC.throughIframes(i1.left, i1.last, 4), i3 = MC.throughIframes(i1.left, i1.last, 9);
check("5. Invulnerability 0.5 s (10 ticks): a weaker hit inside it does nothing, a stronger one only its difference, neither knocks back", near(i1.left, 0.5) && i1.knock && i2.take === 0 && !i2.knock && i3.take === 3 && !i3.knock);
check("6. Armour (CombatRules): 3 damage on 2 armour → 2.94; 10 damage on 20 armour → 4", near(MC.afterArmor(3, 2), 2.94) && near(MC.afterArmor(10, 20), 4));
check("7. A critical (falling) hit is × 1.5", MC.hitDamage(4, true) === 6 && MC.hitDamage(4, false) === 4);
check("8. Fall damage = ceil(blocks fallen − 3)", MC.mcFallDamage(3) === 0 && MC.mcFallDamage(4) === 1 && MC.mcFallDamage(24) === 21 && MC.mcFallDamage(4.2) === 2);

/* A body knocked up: gravity 0.08, drag 0.98: up for 5 ticks, peak ≈ 1.25 blocks, down in ~12 ticks; ground friction 0.546. */
let p = [0, 0, 0], v = [0.4, 0.4, 0], peak = 0, t = 0, first = null;
for (; t < 40; t++) { const r = MC.bodyTick(p, v, 0); if (t === 0) first = r; p = r.p; v = r.v; peak = Math.max(peak, p[1]); if (r.onGround && t > 0) break; }
check("9. Gravity 0.08/tick² and drag 0.98: a 0.4 lift peaks about 1.2 blocks up and lands in under a second", peak > 1.1 && peak < 1.35 && t < 20 && near(first.v[1], (0.4 - 0.08) * 0.98), `peak ${peak.toFixed(3)} after ${t} ticks`);

const a = MC.loose([0, 0, 0], [1, 0, 0], MC.bowPower(1));
const s0 = Math.hypot(...a.v);
MC.arrowTick(a);
check("10. Bow: full draw after 1 s (power (t²+2t)/3), 3 blocks/tick; arrow drag 0.99 then gravity 0.05", near(MC.bowPower(1), 1) && near(MC.bowPower(0.5), 1.25 / 3) && near(s0, 3) && near(a.v[0], 2.97) && near(a.v[1], -0.05));
const b = MC.loose([0, 0, 0], [1, 0, 0], 1), c = MC.loose([0, 0, 0], [1, 0, 0], 0.5);
const dmg = [...Array(200)].map(() => MC.arrowDamage(b));
check("11. Arrow damage = ceil(speed × 2): 6 at full draw (+ 0…4 critical), 3 at half", Math.min(...dmg) === 6 && Math.max(...dmg) <= 10 && Math.max(...dmg) > 6 && MC.arrowDamage(c) === 3, `${Math.min(...dmg)}…${Math.max(...dmg)}`);
let fl = MC.loose([0, 1.5, 0], [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6), 0], 1), n = 0;
while (fl.p[1] > 0 && n < 400) { MC.arrowTick(fl); n++; }
check("12. A full-draw arrow at 30° on flat ground flies the game's ~100+ blocks in a few seconds", fl.p[0] > 90 && fl.p[0] < 140 && n < 100, `${fl.p[0].toFixed(1)} blocks in ${n} ticks`);
check("13. Stuck arrows fall out one at a time after 20 × (30 − count) ticks", MC.arrowOutTicks(1) === 580 && MC.arrowOutTicks(29) === 20);

/* The engine uses them: a spider vs a crab: health 16 / 20, every hit's damage is the mob's (crit × 1.5, crab's armour). */
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const A = F.makeFighter({ id: "spider", x: 0, z: 0, r: 0.7, walk: 2.2 }, rng(3)), B = F.makeFighter({ id: "crab", x: 8, z: 0, heading: Math.PI, r: 0.6, walk: 1.4 }, rng(4));
const d = F.duel(A, B, { seconds: 120, rand: rng(5) });
const hits = d.events.filter((e) => e.kind === "hit");
const okDmg = hits.every((e) => e.from === "spider" ? (e.damage === MC.hitDamage(2, !!e.crit, 2) ) : e.damage === 3);
check("14. In a duel health is the mob's and each hit does the mob's damage (the spider's 2 through the crab's 2 armour, × 1.5 when critical)", A.maxHp === 16 && B.maxHp === 20 && hits.length > 3 && okDmg && d.deadAt !== null, JSON.stringify(hits.slice(0, 6).map((e) => [e.from, e.damage, e.crit])));
check("15. The spider leaps (LeapAtTargetGoal) and lands critical hits from the leap", hits.some((e) => e.from === "spider" && e.crit));
const viewer = withParts(new URL("../", import.meta.url), "src/features/models/viewer.ts");
check("16. Each hit shows its damage as a number and in hearts", /damageLabel\(/.test(viewer) && /♥/.test(viewer));
done();

#!/usr/bin/env node
/**
 * 🔨 ANVIL (J, 11 Dec 2026), the plain rules: what is an item, its game size, how it lies, the villager's names, who
 * walks the rings, and a bare fist's punch. No browser.
 *
 *   node tests/anvil-rules.mjs
 */
import { LANTERN_TALL, baseName, gameScale, itemKind, layAxes, nextName, onAnvil } from "../src/features/models/anvil/items.ts";
import { ringModels } from "../src/features/hub/rings/ringPlan.ts";
import { HandMotion } from "../src/features/play/hand.ts";

let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` - ${detail}` : ""}`); };
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";

check("1. A gun and a lantern are items, whatever folder they are in", itemKind("gun1911b_F", `${H}guns%2Fgun1911b_F.glb`) === "gun" && itemKind("dark_lantern") === "lantern" && onAnvil("gun1911b_F", "/models/gun1911b_F.glb"));
check("1b. Creatures are not (nor a Gundam, nor anything in J's lanterns project for its folder's name)", ["zombie_A.baked", "croc_r1_t1", "mammoth", "Gundam"].every((n) => itemKind(n, `${H}creatures%2F${n}.glb`) === null) && !onAnvil("spider", `${H}creatures%2Fspider%2Fspider.glb`));
check("2. Game size: a lantern a third of a block tall, the 1911 as made, anything big brought to half a block", Math.abs(gameScale("lantern", [0.39, 1, 0.39]) - LANTERN_TALL) < 1e-9 && gameScale("gun", [0.216, 0.13, 0.03]) === 1 && gameScale("thing", [2, 1, 0.2]) === 0.25);
const g = layAxes([0.216, 0.131, 0.032]), l = layAxes([0.386, 1, 0.395]);
check("3. It lies flat: thinnest side up, longest along the anvil", g.up === 2 && g.along === 0 && l.up === 0 && l.along === 1 && new Set([l.up, l.along, l.across]).size === 3, JSON.stringify({ g, l }));
const names = [nextName(null, 0.5)];
for (let i = 0; i < 40; i++) names.push(nextName(names.at(-1), (i * 0.37) % 1));
check("4. The villager: Chud first, then never the same name twice running", names[0] === "Chud" && names.every((n, i) => !i || (n && n !== names[i - 1])) && new Set(names).size > 8, names.slice(0, 5).join(", "));
const file = (name, at) => ({ name, at, cover: { name, path: `${name}.glb`, ext: "glb", at } });
const ring = ringModels("mod:lanterns", [{ id: "f", name: "croc_wip", url: "http://x/croc_wip.glb", project: { id: "models:lanterns" } }], [file("mammoth", 1), { ...file("shark", 2), files: [1, 2, 3].map((n) => file(`shark_r${n}`, n).cover) }, file("squid_test", 9), file("crab", 5)], (p) => p).map((m) => m.name);
check("5. The rings: the most worked-over walk first, nothing unfinished", ring[1] === "shark" && ring[2] === "crab" && !ring.some((n) => /wip|test/.test(n)), ring.join(", "));
const h = new HandMotion(), still = { yaw: 0, pitch: 0 }, go = () => h.step(1 / 60, still, { dx: 0, dz: 0 }, true);
h.fists = true; go(); h.swing();
let most = 0, side = null; for (let i = 0; i < 30; i++) { const p = go(); if (p.punch.out > most) { most = p.punch.out; side = p.punch.left; } }
h.swing(); const other = go().punch.left;
h.fists = false; for (let i = 0; i < 30; i++) go(); h.swing(); go(); const arc = go();
check("6. Bare fists punch, one then the other, and come back; with an item the arm swings as before", most > 0.9 && side !== other && arc.punch.out === 0 && arc.arm.ry > 0, `out ${most.toFixed(2)}`);
check("7. A file's own name", baseName(`${H}a%2Fgun1911b_F.glb`) === "gun1911b_F" && baseName("/models/dark_lantern_g3.glb") === "dark_lantern_g3");
console.log(bad ? `\n${bad} failed` : "\nall ok");
process.exit(bad ? 1 : 0);

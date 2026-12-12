#!/usr/bin/env node
/**
 * 🧱 SANDROUNDS (J, 12 Dec 2026), the plain rules: the grid of 20, a shot's numbers (card, clip, words), the mix, what is
 * new on a model, the note, and the person's day, house and hands. No browser.
 *
 *   node tests/sandrounds-rules.mjs
 */
import * as R from "../src/features/sandrounds/rules.ts";
import * as B from "../src/features/creatures/companion/brain.ts";
import { itemKind, onAnvil } from "../src/features/models/anvil/items.ts";

let bad = 0;
const check = (name, ok, detail = "") => { if (!ok) bad++; console.log(`${ok ? "  ok  " : " FAIL "} ${name}${detail ? ` - ${detail}` : ""}`); };
const near = (a, b, e = 1e-3) => Math.abs(a - b) < e;

const g = R.gridSpots(20, 1, 1);
check("1. Twenty stand five wide and four high, centred, no two in one place", new Set(g.map((p) => p[0])).size === 5 && new Set(g.map((p) => p[1])).size === 4 && near(g.reduce((s, p) => s + p[0] + p[1], 0), 0) && new Set(g.map(String)).size === 20);
check("1b. A short last row is centred; the 23rd is on the second page", near(R.gridSpots(7, 1, 1).slice(4).reduce((s, p) => s + p[0], 0), 0) && R.pageOf([...Array(30).keys()], 22)[0] === 20 && R.wrap(-1, 20) === 19);

const card = { muzzle_flash_x: 1.3, slide_back_mm: 30, hammer_fall_deg: 48, kick_up_deg: 12, kick_back_mm: 11, sound: { type: "deep boom with a tail", volume_db: 163, gain: 1, reach_blocks: 64, files: "../gun1911/sounds/A" } };
const q = R.feelOf({ feel: card }), w = R.feelOf({ why: "Kicks up 14 degrees; sound: heavy .50 pistol, deep boom, heard 72 blocks away." });
check("2. A card's numbers are read", q.flash === 1.3 && q.slide === 30 && q.kick === 12 && q.back === 11 && q.reach === 64 && q.set === "A", JSON.stringify(q));
check("2b. With no card, the words give them", w.kick === 14 && w.reach === 72 && w.type === "heavy .50 pistol, deep boom" && w.set === "A", JSON.stringify(w));
const turn = (deg) => [Math.sin((deg * Math.PI) / 360), 0, 0, Math.cos((deg * Math.PI) / 360)];
const clip = R.feelOfClip([{ name: "g_slide.position", values: [0, 0, 0, -0.03, 0, 0, 0, 0, 0] }, { name: "g_hammer.quaternion", values: [...turn(0), ...turn(48)] }, { name: "g_casing.position", values: [0, 0, 0, 0, 0.3, 0.4] }]);
check("2c. A clip is measured: slide 30 mm, hammer 48°, case thrown 50 cm", clip.slide === 30 && clip.hammer === 48 && clip.shell === 50, JSON.stringify(clip));

const of = (k) => ({ D: R.feelOf({ feel: { ...card, kick_up_deg: 5, kick_back_mm: 4 } }), Q: q })[k] ?? null;
const m = R.toggleMix({}, "kick", "D");
check("3. D's kick goes on Q with both its numbers; the rest stays Q's; pressed again it is off", R.mixed(q, m, of).kick === 5 && R.mixed(q, m, of).back === 4 && R.mixed(q, m, of).flash === 1.3 && Object.keys(R.toggleMix(m, "kick", "D")).length === 0);
check("3b. Every quality carries something", R.QUALITIES.every((x) => R.FIELDS[x.id].length > 0) && R.ratio(60, 30) === 2 && R.ratio(5, 0) === 1);
check("3c. Full beside it, silent past its reach", near(R.heard(q, 0), 1) && R.heard(q, 64) === 0 && R.heard(q, 30) < R.heard(q, 10));

const parts = ["slide", "barrel", "hammer", "gripsafety", "safety", "flash", "casing", "root"];
check("4. \"levers, beavertail and barrel become real boxes\" lights those parts, never the flash", JSON.stringify(R.newParts("levers, beavertail and barrel become real boxes", parts).sort()) === JSON.stringify(["barrel", "gripsafety", "safety"]), R.newParts("levers, beavertail and barrel become real boxes", parts).join());
check("4b. Words that name no part: the part shaped least like the others'", R.newParts("more of everything", parts, R.changedParts({ slide: [10, 1], hammer: [90, 1] }, [{ slide: [10, 1], hammer: [12, 1] }, { slide: [10, 1], hammer: [12, 1] }])).join() === "hammer");
check("4c. Eight words at most", R.shortNew("New: one two three four five six seven eight nine ten. More").split(" ").length === 9);
const note = R.roundNote({ title: "Which 1911", pick: "Q", mix: { kick: "D", flash: "Q" }, say: (x, k) => R.sayQuality(x, of(k)), marks: { Q: 2, D: 0 } });
check("5. The note: the pick, the mix by option, the marks; nothing taken from itself", /Pick: Q/.test(note) && /kick from D: 5° · 4 mm/.test(note) && !/flash from/.test(note) && /Q \(2\)/.test(note) && !/D \(0\)/.test(note), JSON.stringify(note));

const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=creatures%2F";
check("6. A model chat's gun under creatures/ is an item on the anvil; a creature there is not", onAnvil("gundepth_Q", `${H}gundepth%2Fgundepth_Q.glb`) && onAnvil("arsenal_awm_2_2", `${H}arsenal%2Farsenal_awm_2_2.glb`) && itemKind("arsenal_awm_2_2") === "gun" && !onAnvil("spider", `${H}spider%2Fspider.glb`) && !onAnvil("Gundam", `${H}Gundam.glb`));

const all = { dropped: false, using: false, tree: true, plant: true };
const n0 = { ...B.START, left: 10 };
check("7. A thing dropped to him comes first, then using it, then hunger, then wood, planks, the house", B.nextDoing(n0, { ...all, dropped: true, using: true }) === "fetch" && B.nextDoing(n0, { ...all, using: true }) === "use" && B.nextDoing({ ...n0, food: 5 }, all) === "forage" && B.nextDoing({ ...n0, food: 5, apples: 1 }, all) === "eat" && B.nextDoing(n0, all) === "chop" && B.nextDoing({ ...n0, logs: 4 }, all) === "craft" && B.nextDoing({ ...n0, planks: 3 }, all) === "build" && B.nextDoing({ ...n0, left: 0, food: 20 }, all) === "rest");
/* a whole day: he gets his house up and never starves */
let n = { ...B.START, left: B.house().length }, t = 0, low = 20;
while (n.left > 0 && t < 5000) { const d = B.nextDoing(n, all); t += 3; n.food = B.hungrier(n.food, 3, d !== "rest"); low = Math.min(low, n.food); if (d === "chop") { n.logs++; if (n.logs % 6 === 0) n.apples++; } else if (d === "craft") n = B.craft(n); else if (d === "build") { n.planks--; n.left--; } else if (d === "eat") { n.apples--; n.food += 4; } else if (d === "forage") n.food += 2; }
check("7b. Left alone he finishes his house and never starves", n.left === 0 && low > 0, `${Math.round(t / 60)} min of work, food never under ${low.toFixed(1)}`);
const h = B.house(), at = new Set(h.map(String));
check("8. His house: every block once, a door two high, a roof", at.size === h.length && !at.has("0,0,2") && !at.has("0,1,2") && at.has("0,2,2") && h.filter((b) => b[1] === 3).length === 25);

const gun = B.gripsOf("gun", { min: [-0.02, 0, -0.016], max: [0.196, 0.14, 0.016] }, [0.07, 0.078, 0]), rifle = B.gripsOf("gun", { min: [-0.2, 0, -0.03], max: [1, 0.2, 0.03] }, [0.04, 0.05, 0]);
check("9. The fist is behind and under the trigger; both hands on a pistol's grip; a rifle's left hand is out under the barrel", gun.main[0] < 0.07 && gun.main[1] < 0.078 && Math.abs(gun.off[0] - gun.main[0]) < 0.03 && gun.scale > 2 && rifle.off[0] - rifle.main[0] > 0.2 && rifle.scale === 1, JSON.stringify({ gun, rifle }));
check("9b. Every thing has a hand on it", ["gun", "lantern", "food", "block", "thing"].every((k) => B.gripsOf(k, { min: [-0.5, 0, -0.5], max: [0.5, 1, 0.5] }, null).main.every(Number.isFinite)) && B.kindOf("arsenal_glove_2") === "glove" && B.kindOf("Dark Lantern") === "lantern" && B.kindOf("croc_r1") === "thing" && B.kindOf("Stone block") === "block");
const e = B.elbow(0.375, 0.2875, 0.5);
check("9c. The elbow bends so both bones keep their length", near(Math.hypot(e.along, e.off), 0.375) && near(Math.hypot(e.reach - e.along, e.off), 0.2875) && B.elbow(0.375, 0.2875, 2).reach < 0.6626);

console.log(bad ? `\n${bad} failed` : "\nall ok");
process.exit(bad ? 1 : 0);

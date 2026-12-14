#!/usr/bin/env node
/**
 * 🔊 SOUNDEAR: the sounds and their rules, in plain Node: every file is there, evened out and under the ceiling; every
 * thing has its moments; every clip's marks lead to a sound; distance, walls, water and rooms do what they should.
 *   node tests/soundear.mjs
 */
import fs from "node:fs";
import { GUNS, GUN_CUES, THINGS, cuesFor, guessCues, heardAt, isInside, momentOf, passed, shotMix, soundFor, thingOf } from "../src/features/soundear/earRules.ts";

let bad = 0;
const check = (name, ok, more = "") => { if (!ok) bad++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : ` ${more}`}`); };
const made = JSON.parse(fs.readFileSync("src/features/soundear/made.json", "utf8")), cues = JSON.parse(fs.readFileSync("src/features/soundear/cues.json", "utf8")), have = (id) => id in made;

const gone = Object.keys(made).filter((k) => !fs.existsSync(`public/sounds/ear/${k}.ogg`)), files = fs.readdirSync("public/sounds/ear", { recursive: true }).filter((f) => f.endsWith(".ogg"));
check(`every sound has its file, and no file is unlisted (${files.length})`, !gone.length && files.length === Object.keys(made).length, gone.join());
const clipped = Object.entries(made).filter(([, m]) => m.peak >= 0.97), off = Object.entries(made).filter(([, m]) => Math.abs(m.lufs - m.want) > 1.2);
check("nothing clips", !clipped.length, clipped.map(([k, m]) => `${k} ${m.peak}`).join());
check("loudness is evened out (within 1.2 dB of what each kind should be)", !off.length, off.map(([k, m]) => `${k} ${m.lufs}/${m.want}`).join());
const voices = Object.entries(made).filter(([k]) => /\/(attack|hurt|death)$/.test(k)), thin = voices.filter(([, m]) => m.layers.length < 3);
check("every creature's attack, hurt and death is at least three layers", !thin.length, thin.map(([k]) => k).join());
const holes = THINGS.flatMap((t) => ["idle", "attack", "hurt", "death"].filter((m) => !have(`${t.id}/${m}`)).map((m) => `${t.id}/${m}`));
check("every creature has idle, attack, hurt and death", !holes.length, holes.join());
const gunHoles = GUNS.flatMap((g) => ["shot_1", "shot_2", "shot_3", "far", "indoors", "silenced_1", "dry_click", "mag_release", "mag_out", "mag_in", "slide_back", "slide_home", "slide_lock", "case_eject"].filter((m) => !have(`${g.id}/${m}`)).map((m) => `${g.id}/${m}`));
check("every gun has near, far, indoors, silenced, empty click and each reload step", !gunHoles.length, gunHoles.join());
const silent = [...Object.entries(cues), ...Object.entries(GUN_CUES)].flatMap(([t, c]) => Object.entries(c).flatMap(([clip, q]) => q.filter(([m, at]) => typeof at !== "number" || !soundFor(have, t, m)).map(([m]) => `${t} ${clip} ${m}`)));
check("no mark in any clip is silent", !silent.length, silent.join());

const who = { "creatures/shark/megalodon_a100.glb": "megalodon", "trex_r3_t3a_a101.glb": "trex", "spidercrab_clips": "spidercrab", "spider_orb_a101.glb": "spider", "gun1911b_A.glb": "gun_pistol", "arsenal_awm_2_2": "gun_sniper", "rn_deagle_2_A": "gun_heavy", "theropod_t6sa_lab_hybrid": "theropod", "bluevillager_plain": "villager", "green lantern": null, "duel_trex_mammoth": null, "wolf_r1": "wolf", "big one http://127.0.0.1:47821/projects/model?project=lanterns&path=creatures%2Fbigfoot%2Fbigfoot_film_r1.glb": "bigfoot", "http://127.0.0.1:47821/projects/model?project=lanterns&path=lanterns%2Fgreen_lantern.glb": null, "nightbat_r2_tB": "nightbat" };
for (const [n, t] of Object.entries(who)) if ((thingOf(n)?.id ?? null) !== t) check(`${n} is ${t}`, false, thingOf(n)?.id);
check("the right voice for each file name", true);
check("a clip is read off its name", momentOf("wolf_bite") === "attack" && momentOf("lz_run") === "step" && momentOf("croc_death") === "death" && momentOf("croc_death_roll") === "attack");
check("a walk with no marks has two footfalls", guessCues("wolf_walk", 0.8).length === 2);

const lead = (m) => made[`trex/${m}`].hit, bite = cuesFor(cues, "trex", "trex_bite", 1.79);
const start = bite[0][1] - lead("attack"), at = [];
for (let t = 0, p = -1; t < 3.6; p = t % 1.79, t += 1 / 60) for (const x of passed(bite, lead, p, t % 1.79)) at.push([t, x]);
check("the T-rex's bite sounds once a loop, its snap on the clip's snap", at.length === 2 && Math.abs(at[0][0] - start) < 0.03 && Math.abs(at[1][0] - 1.79 - start) < 0.03, JSON.stringify(at));
const late = passed([["death", 1.25]], () => 1.6, -1, 0.01);
check("a fall that comes sooner than the file's thud starts inside the file", late.length === 1 && Math.abs(late[0].skip - 0.35) < 1e-6);

const t = THINGS.find((x) => x.id === "trex"), near = heardAt({ dist: 3 }, t), mid = heardAt({ dist: 40 }, t), far = heardAt({ dist: 120 }, t), wall = heardAt({ dist: 40, wall: 2 }, t);
check("further is quieter and duller", near.gain > mid.gain && mid.gain > far.gain && far.gain > 0 && near.top > mid.top && mid.top > far.top, JSON.stringify([near, mid, far]));
check("a wall dulls it and takes some of it", wall.gain < mid.gain * 0.6 && wall.top < 2000, JSON.stringify(wall));
check("past its reach it is gone, and from the air into water it is a murmur", heardAt({ dist: 200 }, t).gain === 0 && heardAt({ dist: 10, surface: true }, t).top <= 600);
check("thunder after the flash: a far one arrives late", far.late > 0.3 && near.late === 0);
check("a shot: near, then both, then far; its own indoors and through a can", shotMix({ dist: 5 })[0][0] === "shot_1" && shotMix({ dist: 45 }).length === 2 && shotMix({ dist: 90 })[0][0] === "far" && shotMix({ dist: 5, inside: true })[0][0] === "indoors" && shotMix({ dist: 5, silenced: true })[0][0] === "silenced_1");
check("indoors needs a roof and walls", isInside(true, [1, 1, 1, 1, 1, 1, 0, 0].map(Boolean)) && !isInside(false, Array(8).fill(true)) && !isInside(true, [1, 1, 0, 0, 0, 0, 0, 0].map(Boolean)));
console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);

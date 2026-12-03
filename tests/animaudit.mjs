#!/usr/bin/env node
/**
 * 🎞 ANIMAUDIT (J, 3 Dec 2026: every creature's animations checked and fixed; Play's Esc finished). No server: the
 * import-free helpers run as they are, the rest is read from the sources.
 *   - clips are sorted for what they are: a staged fight or kill is never a walk or a rest, an overlay ("_layer_") is
 *     never a rest, a snake's slither / creep / concertina are moves, a mammoth's swat and swing are acts;
 *   - a walk played in place keeps the file's own surge about its steady line, so moved at its speed it goes as filed;
 *   - each move has its own line (a crab's walk is not along its scuttle);
 *   - a rest whose end is not its start is played once, never looped;
 *   - the walk plays at the pace the creature really goes (hunting or enraged too);
 *   - Play's block world plays ONE clip of a creature file, every clip of a take cut into parts;
 *   - Esc with Play's menu up plays on; 1st person follows the view slider once J has moved it.
 *
 *   node tests/animaudit.mjs
 */
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";
import { kindOf, sortClips, inPlaceTravel, clipLoops, strideOf } from "../src/features/creatures/life.ts";
import { takeClipsToPlay } from "../src/features/playtest/takes.ts";

const { check, done } = checker();
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const k = (name, travel = [0, 0, 0], duration = 4) => kindOf({ name, duration, travel });

check("1. A staged fight or kill is a scene for the pane, never a walk or a rest",
  k("crab_fight_shark_shark_wins", [5, 0, -9], 12) === "skip" && k("crab_fight_shark_crab_wins") === "skip" && k("spider_kill_floor_wrap", [50, 0, 10], 36) === "skip" && k("spider_travel_tour", [-20, 0, 3], 28) === "skip",
  [k("crab_fight_shark_shark_wins", [5, 0, -9], 12), k("crab_fight_shark_crab_wins"), k("spider_kill_floor_wrap", [50, 0, 10], 36), k("spider_travel_tour", [-20, 0, 3], 28)].join(" "));
check("2. An overlay clip (a tongue flick, an eye lid) is never a rest",
  ["titanoboa_layer_tongue_flick", "titanoboa_layer_head_scan", "titanoboa_layer_spine_breathe"].every((n) => k(n) === "skip") && k("spider_layer_fangs_feed") === "act");
check("3. A snake's slither, creep and concertina are moves (creep and concertina were rests, played on the spot)",
  k("titanoboa_slither", [0, 0, -4.4], 3.2) === "move" && k("titanoboa_creep", [0, 0, -0.47], 1.58) === "move" && k("titanoboa_concertina", [0.45, 0, -1.24], 4) === "move");
check("4. A mammoth's swat, swing and sweep are acts (they were rests and a walk)",
  k("mammoth_swat_boulder", [0, 0, -1.4], 7) === "act" && k("mammoth_tusk_swing") === "act" && k("mammoth_sweep_snow", [0, 0, -2.6], 8) === "act" && k("titanoboa_constrict") === "act" && k("titanoboa_shed") === "act");
check("5. What was right stays: walk, swim, idle, bite, death",
  k("croc_walk", [0, 0, -1.6], 2) === "move" && k("croc_swim", [0, 0, -4], 2.6) === "move" && k("croc_idle") === "rest" && k("croc_bite") === "act" && k("croc_death") === "skip" && k("crab_feed_walk", [5, 0, -10], 14) === "move" && k("titanoboa_rest_digest") === "rest");

const s = sortClips([
  { name: "crab_walk", duration: 11, travel: [8.9, 0, 16.8] },
  { name: "crab_scuttle", duration: 5, travel: [26.5, 0, 0] },
  { name: "crab_idle", duration: 9, travel: [0, 0, 0] },
  { name: "crab_doze", duration: 9, travel: [0, 0, 0], loops: false },
]);
check("6. Each move has its own line: the crab's walk goes 62° off its scuttle",
  Math.abs(s.dir.crab_scuttle - Math.PI / 2) < 1e-6 && Math.abs(((s.dir.crab_scuttle - s.dir.crab_walk) * 180) / Math.PI - 62) < 1.5, JSON.stringify(s.dir));
check("7. A rest whose end is not its start is marked to play once", s.once.length === 1 && s.once[0] === "crab_doze" && s.rests.includes("crab_idle"));

/* A walk that surges: 0 → 1 → 6 → 8 blocks over 3 s (steady would be 0, 2.67, 5.33, 8). */
const times = [0, 1, 2, 3], vals = [0, 0.5, 0, 0, 0.6, 1, 0, 0.5, 6, 0, 0.5, 8];
const sway = inPlaceTravel(times, vals, true), still = inPlaceTravel(times, vals, false), flat = inPlaceTravel(times, vals, false, true);
const back = [1, 2, 3].map((i) => sway[i * 3 + 2] + (8 * times[i]) / 3);
check("8. A move in place keeps the file's surge: carried along at its steady speed it is where the file has it",
  back.every((z, i) => Math.abs(z - vals[(i + 1) * 3 + 2]) < 1e-5) && Math.abs(sway[11]) < 1e-6 && sway[4] === Math.fround(0.6), JSON.stringify([...sway].map((n) => Math.round(n * 100) / 100)));
check("9. Anything else stays where it is (and a climbing clip keeps its height too)",
  [1, 2, 3].every((i) => still[i * 3] === 0 && still[i * 3 + 2] === 0) && still[4] === Math.fround(0.6) && flat[4] === 0.5);

const q = (deg) => [0, Math.sin((deg * Math.PI) / 360), 0, Math.cos((deg * Math.PI) / 360)];
check("10. A clip that ends where it starts loops; one that ends turned 60° or shifted past its reach does not",
  clipLoops([{ name: "a.quaternion", size: 4, values: [...q(0), ...q(40), ...q(2)] }, { name: "a.position", size: 3, values: [0, 0, 0, 1, 0, 0, 0.05, 0, 0] }], 0.5)
  && !clipLoops([{ name: "a.quaternion", size: 4, values: [...q(0), ...q(60)] }], 0.5)
  && !clipLoops([{ name: "a.position", size: 3, values: [0, 0, 0, 0, 2, 0] }], 0.5));

const croc = ["croc_idle", "croc_walk", "croc_bite", "croc_death"].map((name) => ({ name, nodes: ["croc_motion", "croc_head", "croc_jaw", "croc_footL", "croc_footR"] }));
const take = [{ name: "player", nodes: ["rig_player", "arm_l"] }, { name: "web", nodes: ["strand", "anchor"] }, { name: "door", nodes: ["door"] }];
check("11. Play's block world plays one clip of a creature file (its idle), never all blended",
  JSON.stringify(takeClipsToPlay([croc[1], croc[0], croc[2], croc[3]])) === '["croc_idle"]' && JSON.stringify(takeClipsToPlay([...croc.slice(1), { name: "croc_layer_blink", nodes: ["croc_jaw"] }])) === '["croc_walk"]');
check("12. A take cut into a clip per part still plays every clip", takeClipsToPlay(take).length === 3 && takeClipsToPlay([take[0]]).length === 1);

const stage = src("src/features/playtest/PlayStage.ts");
check("13. PlayStage loads and restarts a take through that pick", (stage.match(/of this\.takePlays\(/g) ?? []).length === 2 && !/for \(const clip of gltf\.animations\) mixer!\.clipAction/.test(stage));
const guest = src("src/features/creatures/guest.ts");
check("14. A guest's walk plays at the pace it really goes, against the clip's own speed",
  /this\.sort\.speed\[this\.baseName\] \?\? this\.speed\) \* this\.size/.test(guest) && !/Math\.min\(1, this\.cur \/ Math\.max\(0\.05, want\)\)/.test(guest));
check("15. A guest's body is turned to the move's own line, and a rest that does not loop plays once",
  /this\.heading - this\.face\)/.test(guest) && !/this\.heading - this\.forward\)/.test(guest) && /this\.setBase\(r, this\.sort\.once\.includes\(r\)\)/.test(guest));
const life = src("src/features/models/stage/life.ts");
check("16. The first creature of a sandbox does the same (surge kept, own line, pace, once)",
  /L\.sort\.moves\.includes\(name\) \? strideOf\(/.test(life) && /L\.heading - L\.face\)/.test(life) && /L\.base\?\.setEffectiveTimeScale/.test(life) && /L\.sort\.once\.includes\(name\)/.test(life));
const play = src("src/features/playtest/Playtest.tsx");
check("17. Esc with Play's menu up plays on (it did nothing)", /if \(menuRef\.current\) \{ if \(!e\.repeat\) stage\.current\?\.lock\(\); return; \}/.test(play));

/* A walk filed along a quarter circle of radius 10 (the travel node turns 90° as it goes): 15.7 blocks along its nose. */
{
  const n = 31, T = [], P = [], Q = [];
  for (let i = 0; i < n; i++) { const a = (Math.PI / 2) * (i / (n - 1)); T.push(i / 10); P.push(10 * (1 - Math.cos(a)), 0, 10 * Math.sin(a)); Q.push(0, Math.sin(a / 2), 0, Math.cos(a / 2)); }
  const st = strideOf(T, P, T, Q), flat = strideOf(T, P);
  check("19. A walk filed along a curve is measured along the body's own nose (15.7 blocks, not the 14.1 straight across), with no side-step left in place",
    Math.abs(st.travel[2] - 15.7) < 0.05 && Math.abs(st.travel[0]) < 0.05 && Math.abs(Math.hypot(flat.travel[0], flat.travel[2]) - 14.14) < 0.05 && [...st.sway].every((v) => Math.abs(v) < 0.02), JSON.stringify(st.travel.map((v) => Math.round(v * 100) / 100)));
}

const flySrc = src("src/features/models/fly.ts"), barSrc = src("src/features/models/ViewBar.tsx");
check("20. J's pick C: a right press while you play frees the mouse (cursor mode) and puts the common buttons in the middle of the view; looking again puts them away",
  flySrc.includes("if (e.button === 2 && this.play) { e.preventDefault(); e.stopPropagation(); this.menu = true; this.freeMouse(); return; }") && flySrc.split(/\s+/).join(" ").includes("takeMouse() { this.cursor = false; this.menu = false;") &&flySrc.includes('"contextmenu", noMenu')
  && barSrc.includes('data-model-play-menu=""') && ["look", "rings", "free", "fov"].every((n) => barSrc.includes(`data-model-play-menu-${n}=""`)) && barSrc.includes("if (!host || !play.on || !playMenu) return null;"));

const store = new Map();
globalThis.localStorage = { getItem: (key) => (store.has(key) ? store.get(key) : null), setItem: (key, v) => void store.set(key, String(v)), removeItem: (key) => void store.delete(key) };
const fov = await import("../src/features/playtest/fov.ts");
const before = fov.chosenFov();
fov.keepFov(85);
check("18. 1st person follows the view slider once J has moved it (until then his Quake Pro 110°)",
  before === null && fov.chosenFov() === 85 && /code === "1P" \? chosenFov\(\) \?\? FIRST_FOV/.test(src("src/features/models/stage/flycam.ts")) && !/code === "1P" \? FIRST_FOV/.test(src("src/features/models/stage/flycam.ts")), `before ${before}, after ${fov.chosenFov()}`);

process.exit(done());

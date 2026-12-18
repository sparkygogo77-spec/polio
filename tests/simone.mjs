#!/usr/bin/env node
/**
 * 🎬 SIMONE part 1 (J, 1 Dec ~20:45: "the pane here works like trash where are my controls and thumbs down tweaking
 * options, I still have too many views we need to merge"): source checks, no server.
 *   node tests/simone.mjs
 */
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";
import { glowLevels, glowUrl } from "../src/features/hub/glow.ts";
import { fly, isLooseBlock, seeded, throwFrom, touches, wentBack } from "../src/features/hub/shatter.ts";
import { withParts } from "./stagesplit-src.mjs";

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const { check, done } = checker();
const picker = src("src/features/hub/SpeciesPicker.tsx");
const pane = src("src/features/hub/BehaviourPane.tsx"), fm = withParts(new URL("../", import.meta.url), "src/features/models/float/FloatModels.tsx"), v = withParts(new URL("../", import.meta.url), "src/features/models/viewer.ts");

check("1. The picker is one small button; the grid is a separate box beside the pane, never inside it", /function PickButton/.test(pane) && /function PickGrid/.test(pane) && /<SpeciesPicker creatures=/.test(pane) && /right: paneWidth \+ 16/.test(picker) && /* 🌊 SIMVIEW2: the sandbox's Add and guest Swap grids sit beside the pane too (between the picker and the pane). */
  /\{picking && s && swap && !sel && !sandbox \? <PickGrid [^]{0,1400}?<div data-behaviour-pane=""/.test(pane));
check("2. Grid tiles shrink to fit (no clipped, sideways-scrolling strip)", /minmax\(76px, 1fr\)/.test(picker) && /overflowX: "hidden"/.test(picker));
check("3. The pane keeps the source, Tweak and differences, with the guest verdict and main rating drawer", /<SourceLine name=\{name\} onStep=\{onStep\} \/>/.test(pane) && /<TakeVerdict name=\{m\.name\}/.test(pane) && /<VerdictButtons question=\{question\} option=\{hit \? hit\.option\.key : "take"\}/.test(pane) && /<RateDrawer key=\{focusName\}/.test(fm) && /<TakeTweak name=\{name\} \/>/.test(pane) && /<TakeDiff name=\{name\}/.test(pane));
check("4. Controls (size, pace, Hurt it) are not inside any fold", /<Controls stage=\{stage\}/.test(pane) && !/\{on \? \([^]{0,400}?<Controls/.test(pane) && /data-pane-slider=\{attr\}/.test(pane));
check("5. The bottom console no longer repeats the source, the Tweak or the differences", !/<SourceLine/.test(fm) && !/<TakeTweak/.test(fm) && !/<TakeDiff/.test(fm));
check("6. The questions are folded behind one button", /data-model-questions-toggle/.test(fm) && /\{asks \? <QuestionRow /.test(fm));
check("7. The model pane stays out of Desk and Rig and the bar reserves room for it", /const paneOn = ctrl && !desk;/.test(fm) && /\{paneOn && !rigOn \? <BehaviourPane name=\{m\.name\}/.test(fm) && /reservePane \? paneWidth \+ 16 : 0/.test(fm) && /paneOn \? paneWidth \+ 16 : 12/.test(fm));
check("8. The viewer sizes the model and paces its clips live", /setSize\(f: number\)[^]{0,200}?this\.root\.scale\.multiplyScalar\(k \/ this\.sized\)/.test(v) && /setPace\(f: number\) \{ if \(this\.mixer\) this\.mixer\.timeScale/.test(v) && /this\.root = obj;\s*\r?\n\s*this\.sized = 1;/.test(v));

/* Part 4 (J's crab wall mark, 20:30): the rules. */
check("9. The wall's blocks are loose; a prey's pieces are not", isLooseBlock("crab_chunk_wall_07") && isLooseBlock("crab_chunk_wall_07_mesh") && !isLooseBlock("crab_chunk_fish_02_mesh") && !isLooseBlock("crab_chunk_bite0_mesh") && !isLooseBlock("crab_AR_claw_mesh"));
const r = seeded(3), t = throwFrom([5, 1, 0], [0, 1, 0], 1, r);
check("10. A touched block is thrown away from the touch, up, spinning", t.v[0] > 4 && t.v[1] > 3 && Math.abs(t.spin[0]) + Math.abs(t.spin[1]) + Math.abs(t.spin[2]) > 0);
const knock = throwFrom([5, 1, 0], [0, 1, 0], 0.6, seeded(3));
check("11. A knock-on is softer than a hit", Math.hypot(...knock.v) < Math.hypot(...t.v));
const p = [5, 1, 0], vel = [...t.v], sp = [...t.spin];
let moving = true, n = 0, top = 1;
while (moving && n < 2000) { moving = fly(p, vel, sp, 1 / 60, 0, 0.5); top = Math.max(top, p[1]); n++; }
check("12. It rises, falls and comes to rest on the floor within a few seconds", top > 1.5 && !moving && Math.abs(p[1] - 0.5) < 1e-6 && n < 600 && p[0] > 6, JSON.stringify({ top, n, p }));
check("13. Boxes touch when they overlap or nearly do", touches([[0, 0, 0], [1, 1, 1]], [[1.02, 0, 0], [2, 1, 1]]) && !touches([[0, 0, 0], [1, 1, 1]], [[1.5, 0, 0], [2, 1, 1]]));
check("14. The wall stands again when the clip starts over (not on a small step back)", wentBack(7.8, 0.1) && !wentBack(7.8, 7.79));
check("15. The viewer finds the blocks on load and steps them each frame and on a seek", v.includes("this.findLoose(obj)") && v.includes("const held = this.paused || !!this.replaying;") && v.includes("if (this.loose.length) this.stepLoose(held ? 0") && v.includes("if (this.loose.length) this.stepLoose(0);"));

/* Part 3 (J's dark lantern mark, 20:27): the glow file goes on the lantern, with a strength. */
check("16. A lantern's glow file is found beside it (Helper path or plain path); not for other models or the glow itself",
  glowUrl("/models/dark_lantern.glb") === "/models/dark_lantern_glow.glb" &&
  glowUrl("http://127.0.0.1:47821/projects/file?project=mod%3Alanterns&path=kl_assets%2Fdark_lantern.glb") === "http://127.0.0.1:47821/projects/file?project=mod%3Alanterns&path=kl_assets%2Fdark_lantern_glow.glb" &&
  glowUrl("/models/dark_lantern_glow.glb") === null && glowUrl("/models/crab2_r2_biomech.glb") === null);
check("17. Glow strength: 0 is off, 1 as made, 3 the most", glowLevels(0).opacity === 0 && glowLevels(0).light === 0 && glowLevels(1).light === 6 && glowLevels(9).light === 18 && glowLevels(3).opacity === 1);
check("18. The model view puts the glow on the lantern and the pane has its slider", fm.includes("const glow = typeof src === \"string\" ? glowUrl(src) : null;") && pane.includes('attr="glow"') && v.includes("async addGlow(url: string)"));
done();

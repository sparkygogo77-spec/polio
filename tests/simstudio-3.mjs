#!/usr/bin/env node
/**
 * 🎬 SIMSTUDIO part 3 (J, 1 Dec ~20:10: "still waiting to be able to use MY spider model and swap it"; ~20:35: "give me
 * just a thumbnail pic preview of the model I'm selecting, name them better").
 *
 *   node tests/simstudio-3.mjs        (no server; Node 24 loads the .ts directly)
 *
 * Red on base: simStudio.ts has no niceName / stages there, and the room starts the spider on live legs.
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";
const { check, done } = checker();

const { niceName, swapChoices } = await import("../src/features/hub/simStudio.ts");

check("1. A take's name in plain words, creature left to the heading", niceName("mammoth_r3_t6_baby").label === "Take 6 · baby · round 3", niceName("mammoth_r3_t6_baby").label);
check("2. Its life stage is read from the name", niceName("mammoth_r3_t3_young").stage === "young" && niceName("mega_bite").stage === "");
check("3. A move reads as words", niceName("mega_bite_ambush").label === "Bite Ambush" && niceName("spider_look_r3_1").label === "Look · take 1 · round 3", niceName("spider_look_r3_1").label);
check("4. J's own spider is named as his", niceName("spider_clips").label === "Your spider · every move");

const f = (path, at, ext = "glb") => ({ name: path.split("/").at(-1).replace(/\.\w+$/, ""), path, ext, at });
const groups = [{ name: "creatures", models: [
  f("creatures/mammoth/mammoth_r3_t6_baby.glb", 5), f("creatures/mammoth/mammoth_r3_t3_young.glb", 9), f("creatures/mammoth/mammoth_r3_t4.glb", 7),
  f("creatures/mammoth/mammoth_r3_t2_baby.glb", 3), f("creatures/mammoth/mammoth_r3_t2_baby.blend", 4, "blend"),
] }];
const m = swapChoices(groups)[0];
check("5. Every take newest first", m.choices.map((x) => x.at).join(",") === "9,7,5,3", m.choices.map((x) => x.name).join(","));
check("6. Grouped by life stage: baby, young … then the rest", m.stages.map((s) => `${s.stage || "other"}:${s.choices.length}`).join(",") === "baby:2,young:1,other:1", JSON.stringify(m.stages.map((s) => [s.stage, s.choices.length])));

const pane = fs.readFileSync(new URL("../src/features/hub/BehaviourPane.tsx", import.meta.url), "utf8");
check("7. The picker shows pictures (Helper previews), the hovered one big, by stage", /usePreview\(url\)/.test(pane) && /data-sim-swap-big/.test(pane) && /c\.stages\.map/.test(pane) && /data-sim-swap-to=\{x\.path\}/.test(pane) && !/<select data-sim-swap/.test(pane));
const box = fs.readFileSync(new URL("../src/features/creatures/CreatureBox.tsx", import.meta.url), "utf8");
check("8. The room's spider wears J's look from the start", /new CreatureStage\(host\.current, w\); stage\.current = st;[^]{0,400}?st\.setLook\("clips"\)/.test(box));

done();

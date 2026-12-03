#!/usr/bin/env node
/**
 * 🎬 SIMSTUDIO part 1 (J, 1 Dec 2026, megalodon marks): "I can't swap the model in this screen, only tweak; I should be
 * able to swap between all models, and on the screen where I can see all the models I should be able to scrap them".
 *
 *   node tests/simstudio.mjs        (no server; Node 24 loads the .ts directly)
 *
 * Red on base: src/features/hub/simStudio.ts does not exist there, and the sim's pane has no Model picker.
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";
import { withParts } from "./stagesplit-src.mjs";
const { check, done } = checker();

const { swapChoices, pathOf, withPath, scrapIn, unscrapIn, notScrapped, creatureOf } = await import("../src/features/hub/simStudio.ts");

const f = (path, at, ext = "glb") => ({ name: path.split("/").at(-1).replace(/\.\w+$/, ""), path, ext, at });
const groups = [
  { name: "creatures", models: [
    f("creatures/shark/swim/mega_swim.glb", 5),
    f("creatures/shark/bite/mega_bite.glb", 9),
    f("creatures/shark/bite/mega_bite.blend", 12, "blend"),
    f("creatures/shark/ocean/env_ocean_newworld5.glb", 20),
    f("creatures/mammoth/walk/mammoth_walk.glb", 3),
    f("creatures/Spider_Crab/crab_idle.glb", 7),
    f("creatures/stray.glb", 1),
  ] },
  { name: "movement", models: [f("movement/webswing/ws.glb", 30)] },
];

/* 1. The picker offers every creature's takes, grouped, scene files and other areas left out. */
const all = swapChoices(groups);
check("1. One group per creature, by name", all.map((c) => c.name).join(",") === "Mammoth,Shark,Spider crab", all.map((c) => c.name).join(","));
const shark = all.find((c) => c.id === "creature:shark");
check("2. Scene files (env_*) are not offered", !all.some((c) => c.choices.some((x) => /env_/.test(x.path))));
check("3. Newest first; a .blend beside its .glb is left out (simstudio-3)", shark?.choices.map((x) => x.name + "." + x.ext).join(",") === "mega_bite.glb,mega_swim.glb", shark?.choices.map((x) => x.name).join(","));
check("4. Each take names its set", shark?.choices[0]?.set === "Bite" && all.find((c) => c.id === "creature:spidercrab")?.choices[0]?.set === "Takes");
check("5. Move folders and loose files are not creatures", !all.some((c) => c.choices.some((x) => /movement|stray/.test(x.path))));
check("6. Spider_Crab reads as the hub's one id", creatureOf("creatures/Spider_Crab/x.glb") === "spidercrab");

/* 2. Swapping keeps the Helper and project, changes only the file. */
const url = "http://127.0.0.1:47821/projects/model?project=lanterns&path=creatures%2Fshark%2Fswim%2Fmega_swim.glb";
const to = withPath(url, "creatures/mammoth/walk/mammoth_walk.glb");
check("7. The swapped address keeps the project", new URL(to).searchParams.get("project") === "lanterns" && pathOf(to) === "creatures/mammoth/walk/mammoth_walk.glb", to);
check("8. A non-Helper address has no path", pathOf("not a url") === "");

/* 3. Scrap: hidden with a Trash to put it back; scrapped creatures leave the picker too. */
let trash = scrapIn([], { id: "creature:mammoth", name: "Mammoth", at: 1 });
trash = scrapIn(trash, { id: "creature:shark", name: "Shark", at: 2 });
check("9. Newest scrap first in the Trash", trash.map((s) => s.id).join(",") === "creature:shark,creature:mammoth");
check("10. Scrapping again does not double it", scrapIn(trash, { id: "creature:mammoth", name: "Mammoth", at: 3 }).length === 2);
const models = [{ id: "creature:shark" }, { id: "creature:mammoth" }, { id: "creature:spider" }];
check("11. The models screen hides the scrapped", notScrapped(models, trash).map((m) => m.id).join(",") === "creature:spider");
check("12. Put back shows it again", notScrapped(models, unscrapIn(trash, "creature:shark")).map((m) => m.id).join(",") === "creature:shark,creature:spider");
check("13. Scrapped creatures leave the picker", swapChoices(groups, trash.map((s) => s.id)).map((c) => c.id).join(",") === "creature:spidercrab");

/* 4. Wired in: the sim's pane has the picker for every creature model, the models screen has Scrap with a confirm and the Trash. */
const pane = fs.readFileSync(new URL("../src/features/hub/BehaviourPane.tsx", import.meta.url), "utf8");
const float = withParts(new URL("../", import.meta.url), "src/features/models/float/FloatModels.tsx");
const mod = fs.readFileSync(new URL("../src/features/hub/ModPage.tsx", import.meta.url), "utf8");
check("14. The sim's pane has the Model picker", /data-sim-swap=""/.test(pane) && /swapChoices\(/.test(pane));
check("15. The model window swaps in place (same column) and shows the pane for any creature", /swap=\{[^]{0,120}?\{ url: m\.url, to: \(src\) => stepModel\(m\.id/.test(float) && /\^creatures\\\//.test(float));
check("16. Scrap asks first, then hides; the Trash puts it back", /data-hub-scrap-sure/.test(mod) && /data-hub-scrap-yes[^]{0,200}?scrap\(m\.id/.test(mod) && /data-hub-unscrap[^]{0,200}?unscrap\(s\.id\)/.test(mod) && /notScrapped\(lib\.models, scrapped\)/.test(mod));

done();

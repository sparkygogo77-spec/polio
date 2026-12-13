#!/usr/bin/env node
/**
 * 🏠 HUB round hub-1 (J, 30 Nov 2026): My projects on Home, every project one tier: Lanterns, each website, and the
 * Builder, Console helper and Helper tray icon interfaces; New offers what J asked for plus the options he was missing.
 *
 *   node tests/hub-projects.mjs        (no server; Node 24 loads the .ts directly)
 *
 * Red on base: src/features/hub/hubData.ts does not exist there.
 */
import { checker } from "./header-lib.mjs";
const { check, done } = checker();

const { myProjects, NEW_OPTIONS, OWN_INTERFACES, PROJECT_TAKES, modLibrary, MOD_SECTIONS, statesOf, sceneOf, questionsFor, clipWords, clipState, simFor } = await import("../src/features/hub/hubData.ts");
const colour = (id) => `#${id.length.toString(16).padStart(6, "0")}`;

/* 1. Helper off: no mod (🔌 HELPERPROJ, 9 Dec: Lanterns loads only through the Helper), the sites newest first, then the three interfaces. */
const off = myProjects(null, [{ id: "a", name: "Old site", updatedAt: 1 }, { id: "b", name: "New site", updatedAt: 9 }], colour);
check("1. No mod shows with the Helper off", !off.some((p) => p.what === "Mod"), off.map((p) => p.id).join(", "));
check("2. Each website is a project, newest first", off[0]?.id === "site:b" && off[1]?.id === "site:a", off.map((p) => p.id).join(", "));
check("3. Builder, Console helper, Helper tray icon, Documents and Picture editor are projects", ["ui:builder", "ui:console", "ui:tray"].every((id) => off.some((p) => p.id === id)) && ["ui:docs", "ui:draw"].every((id) => off.some((p) => p.id === id)) && OWN_INTERFACES.length === 5);

/* 2. Helper on: its mods (Lanterns with its model count). */
const on = myProjects([{ id: "lanterns", name: "Lanterns", count: 387 }], [], colour);
check("4. With the Helper on, Lanterns carries its model count", on[0]?.count === 387 && on[0].icon === "lantern", JSON.stringify(on[0]));

/* 3. One tier: no project carries a size or rank, and every one has its own icon and colour. */
check("5. Every project has the same fields (no size or rank)", off.every((p) => !("size" in p) && !("rank" in p) && p.icon && p.colour));

/* 4. New: J's named options, plus the missing ones. */
const ids = NEW_OPTIONS.map((o) => o.id);
check("6. New offers models, animations, sound effects, graphics/VFX, menus, mod settings and a website", ["model", "animation", "sound", "graphics", "menu", "settings", "site"].every((i) => ids.includes(i)), ids.join(", "));
check("7. New proposes the options J was missing (marked as not asked)", NEW_OPTIONS.filter((o) => !o.asked).length >= 4, NEW_OPTIONS.filter((o) => !o.asked).map((o) => o.id).join(", "));
check("8. Four takes on the arrangement", PROJECT_TAKES.length === 4);
/* 5. Inside a mod (brief item 2): one model per creature, its folders its animation sets; items one model each. */
const f = (path, at, ext = "glb") => ({ name: path.split("/").pop().replace(/\.\w+$/, ""), path, ext, at });
const groups = [
  { name: "creatures", models: [f("creatures/spider/looks/spider_look_r2_eyed.glb", 50), f("creatures/spider/looks/1215_eyed.blend", 49, "blend"), f("creatures/spider/hill/spider_r5_h4.glb", 40), f("creatures/shark/shark_r1_t1.glb", 30)] },
  { name: "movement", models: [f("movement/webswing/webswing_b_b1.glb", 20), f("movement/super_jump/super_jump_rise.blend", 10, "blend"), f("movement/land_tight.blend", 5, "blend")] },
  { name: "models_glb", models: [f("models_glb/yellow_lantern.glb", 8)] },
  { name: "lanterns_drill", models: [f("lanterns_drill/yellow_lantern.glb", 9)] },
];
const lib = modLibrary(groups);
const spider = lib.models.find((m) => m.id === "creature:spider");
check("9. The spider is ONE model, with its looks and hill climbs as animation sets", lib.models.filter((m) => /^creature:spider$/.test(m.id)).length === 1 && spider?.anims.map((a) => a.name).sort().join(",") === "Hill,Looks", JSON.stringify(spider?.anims.map((a) => a.name)));
check("10. Shark, mammoth and spider are all tiles (mammoth before it has a file)", ["spider", "shark", "mammoth"].every((c) => lib.models.some((m) => m.id === `creature:${c}`)) && lib.models.find((m) => m.id === "creature:mammoth")?.count === 0);
check("11. A set opens its newest .glb", spider?.anims.find((a) => a.name === "Looks")?.open?.path === "creatures/spider/looks/spider_look_r2_eyed.glb");
check("12. One yellow lantern item, not two", lib.models.filter((m) => m.id === "item:yellow_lantern").length === 1);
const fin = modLibrary(groups, ["creature:spider"]);
check("13. Unfinished models come first; one marked finished goes after them", fin.models.at(-1)?.id === "creature:spider" && fin.models[0]?.kind === "Creature", fin.models.map((m) => m.id).join(", "));
check("14. Animations: the moves (webswing, super jump, loose) and every creature's sets", ["movement/webswing", "movement/super_jump", "movement/movement", "spider/looks", "spider/hill"].every((id) => lib.animations.some((a) => a.id === id)), lib.animations.map((a) => a.id).join(", "));
check("15. A mod has Models, Animations, Sounds, Behaviour, Menus, Website and Graphics", MOD_SECTIONS.map((s) => s.id).join(",") === "models,animations,questions,feed,sounds,behaviour,menus,website,graphics");
/* 6. J, 1 Dec: states on the one model, a scene for every creature, questions inside each project, the spider crab next. */
check("16. The spider crab has a tile waiting for it", lib.models.some((m) => m.id === "creature:spidercrab" && m.name === "Spider crab"));
const st = statesOf(spider);
check("17. The spider's states sit on its one model: hill climbs under Travelling, looks under Looks, sleeping not made yet", st.find((x) => x.state.id === "travel")?.sets.some((a) => a.id === "spider/hill") && st.find((x) => x.state.id === "look")?.sets.length === 1 && st.find((x) => x.state.id === "sleep")?.sets.length === 0, st.map((x) => x.state.id + ":" + x.sets.length).join(", "));
const lib2 = modLibrary([{ name: "creatures", models: [f("creatures/shark/megalodon_r2_t1.glb", 10), f("creatures/shark/ocean/env_ocean_newworld5.glb", 20)] }]);
check("18. Each creature opens in its scene: spider on the steppe (🌊 SIMVIEW: every creature has a world; its cave stays the Creatures room course), shark the ocean (7 blocks down), spider crab the ocean floor, mammoth the steppe", /env_steppe/.test(sceneOf("creature:spider").world?.env ?? "") && sceneOf("creature:spider").course === "tunnel" && sceneOf("creature:shark").world?.water && sceneOf("creature:shark").world?.anchor[1] === -7 && /env_ocean/.test(sceneOf("creature:spidercrab").world?.env ?? "") && sceneOf("creature:spidercrab").world?.floor && /env_steppe/.test(sceneOf("creature:mammoth").world?.env ?? ""));
check("18b. Clip names in plain words, with their state", clipWords("mega_bite_ambush") === "Bite from ambush" && clipWords("mega_breach") === "Leaps out of the water" && clipState("creature:shark", "mega_swim_fast") === "Swimming" && clipState("creature:shark", "mega_bite_lunge") === "Attacking", clipWords("mega_bite_ambush") + " | " + clipWords("mega_breach"));
check("18c. The ocean scene file is not counted as a take of the shark", !lib2.models.find((m) => m.id === "creature:shark")?.anims.some((a) => a.files.some((f) => /^env_/.test(f.name))) && lib2.models.find((m) => m.id === "creature:shark")?.cover?.name === "megalodon_r2_t1");
const qs = [{ id: "a", question: "Which spider sleep pose?", answer: "" }, { id: "b", question: "Header colour for the site?", answer: "" }, { id: "c", question: "Shark fin shape?", answer: "B" }, { id: "d", question: "Anything", project: "site:x" }];
const lq = questionsFor("mod:lanterns", qs);
check("19. A project's questions: only its own, open ones first", lq.map((q) => q.id).join(",") === "a,c" && questionsFor("site:x", qs).map((q) => q.id).join(",") === "d", lq.map((q) => q.id).join(","));
const H = "http://127.0.0.1:47821/projects/model?project=lanterns&path=";
const sh = simFor(H + encodeURIComponent("creatures/shark/megalodon_r2_t1.glb"));
check("20. A shark file opened in the workspace knows its ocean from its own address (so a reload keeps it)", sh?.id === "creature:shark" && sh.world.water && new URL(sh.world.envUrl).searchParams.get("path") === "creatures/shark/ocean/env_ocean_newworld5.glb" && new URL(sh.world.envUrl).searchParams.get("project") === "lanterns", JSON.stringify(sh));
check("21. An item and the ocean file itself open alone", simFor(H + encodeURIComponent("models_glb/yellow_lantern.glb")) === null && simFor(H + encodeURIComponent("creatures/shark/ocean/env_ocean_newworld5.glb")) === null && simFor("not a url") === null);
done();

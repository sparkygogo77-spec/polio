#!/usr/bin/env node
/**
 * 🎬 ANIMPLAY (J, 3 Dec 2026: "Fov is wrong and my hand is gone … pressing esc should enable cursor mode … thoughts say
 * words"): Play's field of view, your hand, the mouse modes and the thoughts' words, with no server.
 *
 *   node tests/animplay.mjs
 *
 * Covers: src/features/playtest/fov.ts src/features/playtest/arm.ts src/features/playtest/PlayStage.ts
 *         src/features/models/fly.ts src/features/models/stage/flycam.ts src/features/models/stage/thoughts.ts
 *         src/features/models/ViewBar.tsx src/features/creatures/plainName.ts
 */
import { readFileSync } from "node:fs";
import { withParts } from "./stagesplit-src.mjs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const root = new URL("../", import.meta.url);
const read = (p) => { try { return readFileSync(new URL(p, root), "utf8"); } catch { return ""; } };
const load = async (p) => { try { return await import(new URL(p, root).href); } catch { return null; } };

/* 1. The field of view. */
const fov = await load("src/features/playtest/fov.ts");
check("1. Play's field of view is the game's: 70 by default, a setting from 30 to 110",
  !!fov && fov.FOV_DEFAULT === 70 && fov.keptFov() === 70 && fov.clampFov(5) === 30 && fov.clampFov(400) === 110 && fov.clampFov(NaN) === 70 && fov.clampFov(89.6) === 90,
  fov ? `default ${fov.FOV_DEFAULT}, kept ${fov.keptFov()}, 5→${fov.clampFov(5)}, 400→${fov.clampFov(400)}` : "no src/features/playtest/fov.ts");
check("2. Sprinting widens it 15% and flying 10%, as the game does",
  !!fov && Math.abs(fov.fovNow(70, { sprinting: true }) - 80.5) < 1e-6 && Math.abs(fov.fovNow(70, { flying: true, sprinting: true }) - 77) < 1e-6 && fov.fovNow(70, {}) === 70,
  fov ? `sprint ${fov.fovNow(70, { sprinting: true })}, fly ${fov.fovNow(70, { flying: true })}` : "");
check("3. The hand is drawn as under the game's 70° hand view, whatever the world's view is",
  !!fov && Math.abs(fov.handScale(70) - 1) < 1e-9 && fov.handScale(110) > 2 && fov.handScale(30) < 0.4,
  fov ? `×${fov.handScale(110).toFixed(2)} at 110°, ×${fov.handScale(30).toFixed(2)} at 30°` : "");

/* 2. Play's own block world. */
const play = read("src/features/playtest/PlayStage.ts");
check("4. Play's block world uses that setting (no fixed 110° lens)",
  play.includes("fovNow(this.fov, p)") && play.includes("keptFov()") && !play.includes("PerspectiveCamera(110") && !/p\.sprinting \? 126\.5 : 110/.test(play));
check("5. Its hand is the game's arm (the Held view's), and the web leaves from its fist",
  play.includes("new GameArm()") && play.includes("this.gameArm.fist(this.hand, this.camera)") && !play.includes("const sleeve = new THREE.Mesh"));
const menu = read("src/features/playtest/Playtest.tsx");
check("6. Play's menu has the field of view slider", menu.includes("data-playtest-fov-slider") && menu.includes("FOV_MIN") && menu.includes("FOV_MAX"));

/* 3. Play in the sandbox (the stage's walk). */
const fly = read("src/features/models/fly.ts");
const cam = read("src/features/models/stage/flycam.ts") || read("src/features/models/viewer.ts");
const stage = withParts(new URL("../", import.meta.url), "src/features/models/viewer.ts");
check("7. Play in a sandbox is seen through the kept field of view (it kept the orbit camera's 40°)",
  cam.includes('this.flyer.fov = mode === "walk" ? keptFov() : null') && (fly.includes("cam.fov = this.fov") || fly.includes("fovFor(this.fov")));
/* ✋ PLAYHAND: the arm now rides in the play kit (play/kit.ts), on the camera through its swaying hand. */
const kit = read("src/features/play/kit.ts");
check("8. Your arm is on the eye while you play in a sandbox", ((cam.includes("new GameArm(true)") && cam.includes("this.camera.add(this.playArm.group)")) || (cam.includes("new PlayKit()") && kit.includes("new GameArm(true)") && kit.includes("camera.add(this.hand)"))) && stage.includes("this.playDress();"));
check("9. No rings or waves across the view while you play unless asked",
  cam.includes("const hide = playing && !this.playRings") && cam.includes('c.name === "sim_senses") c.visible = !hide') && cam.includes("this.ringGroup.visible = !hide"));
check("10. Esc frees the mouse and the view holds still; Esc again or a press on the view takes it back",
  fly.includes('e.code === "Escape"') && fly.includes("if (this.cursor) this.takeMouse(); else this.freeMouse();") && fly.includes("if (this.cursor || !this.drag) return;") && fly.includes('"pointerlockchange"')
  && /const press = [^]{0,2000}?this\.cursor = false;/.test(fly)); // PLAYHAND and SAMEFEEL3 put the hand and charge presses first
const bar = read("src/features/models/ViewBar.tsx");
/* HOTBARINV (225a9386) took the "Mouse look / Cursor free" strip off the view: the menu a right press opens (in cursor mode) has the ways back. */
const menu11 = bar.slice(bar.indexOf('data-model-play-menu=""'), bar.indexOf("<FeelSwitch", bar.indexOf('data-model-play-menu=""')));
check("11. The view knows which mode you are in, the menu goes back to looking and to the free cam, F lands or flies, and FOV and Rings are there",
  bar.includes("st.flyer.lookNow()") && bar.includes("!play.on || !playMenu")
  && /data-model-play-menu-look=""[^\n]*takeMouse\(\)\}>Look again</.test(menu11) && /data-model-play-menu-free=""[^\n]*toggleFly\("fly"\)\}>Free cam</.test(menu11)
  && menu11.includes("data-model-play-menu-fov") && menu11.includes("data-model-play-menu-rings")
  && /e\.code !== "KeyF"/.test(bar) && bar.includes('if (st.flyer?.on) st.land(); else st.fly("fly");')
  && bar.includes("data-model-play-fov") && bar.includes("data-model-play-rings"));
const standIns = ["playDress", "setPlayFov", "setPlayRings", "playState"].filter((n) => !stage.includes(`${n}(...a: Parameters<typeof flycam.${n}>)`));
check("12. Each new stage part has its stand-in on the stage", standIns.length === 0, standIns.join(", "));

/* 4. Thoughts say words. */
const plain = await load("src/features/creatures/plainName.ts");
const names = { main: "crab5_reef", "creatures-croc-croc-r1-t1-glb": "croc_r1_t1", "creatures-titanoboa-titanoboa-r1-t1-glb": "titanoboa_r1_t1" };
const said = plain ? [
  plain.sayPlain("winding up at creatures-croc-croc-r1-t1-glb", names, "main"),
  plain.sayPlain("hit by main: fighting back", names, "creatures-croc-croc-r1-t1-glb"),
  plain.sayPlain("creatures-titanoboa-titanoboa-r1-t1-glb dodged", names, "main"),
  plain.sayPlain("curious 0.41 → explore", names, "main"),
  plain.plainName("spiderlegs_orb_weaver"), plain.plainName("megalodon_r3_t1.glb"), plain.plainName("stone_golem_r2_t1.glb"),
] : [];
check("13. A thought names the other creature in words, never by its file",
  said[0] === "winding up at the croc" && said[1] === "hit by the spider crab: fighting back" && said[2] === "the titanoboa dodged" && said[3] === "curious, so it goes exploring"
  && said[4] === "the spider" && said[5] === "the megalodon" && said[6] === "the stone golem", JSON.stringify(said));
const thoughts = read("src/features/models/stage/thoughts.ts") || stage;
check("14. The labels over their heads go through it", thoughts.includes("sayPlain(m.text, names, m.id)"));

process.exit(done());

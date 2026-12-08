#!/usr/bin/env node
/**
 * 🎬 ANIMPOLISH item 4 (J, 3 Dec 03:56, Home's creature card: "put here as animations i can watch and loop for each
 * starting from the position the model preview is already in … all of them are listed as other takes i want them to play
 * here and I want the button to pull it into the scene to say Open instead").
 *
 *   node tests/animpolish-card.mjs          (Node only, no server)
 *
 * Red on base: src/features/hub/cardPlay.ts and CardPlayer.tsx do not exist; the card says "In its scene · …".
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const read = (p) => { try { return fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8"); } catch { return ""; } };

let cp = null;
try { cp = await import("../src/features/hub/cardPlay.ts"); } catch (e) { check("0. The card's play rules exist", false, String(e.message).slice(0, 120)); }
if (cp) {
  const f = (name, at, ext = "glb") => ({ name, path: `creatures/${name}.${ext}`, ext, at });
  const takes = cp.playableTakes([f("mammoth_r3_t1", 1), f("mammoth_r3_t2", 3), f("x", 2, "blend"), f("mammoth_r3_t2", 3)]);
  check("1. Every playable take listed once, newest first (.blend left out)", takes.map((t) => t.name).join(",") === "mammoth_r3_t2,mammoth_r3_t1", takes.map((t) => t.name).join(","));
  check("2. Overlay layers are not take buttons", cp.playableClips(["croc_idle", "croc_layer_tongue", "croc_walk"]).join(",") === "croc_idle,croc_walk");
  check("3. A press starts the walk when nothing plays; a take that has the playing clip keeps it", cp.firstClip(["crab_idle", "crab_walk", "crab_threat"], null) === "crab_walk" && cp.firstClip(["crab_idle", "crab_threat"], "crab_threat") === "crab_threat" && cp.firstClip(["boa_digest"], "crab_walk") === "boa_digest");
  check("4. Plain labels", cp.clipLabel("titanoboa_threat_rear") === "threat rear" && cp.takeLabel("mammoth_r3_t2.glb", "Mammoth") === "r3 t2", `${cp.clipLabel("titanoboa_threat_rear")} / ${cp.takeLabel("mammoth_r3_t2.glb", "Mammoth")}`);
  check("5. The scene button's word is Open", cp.SCENE_WORD === "Open");
}

const page = read("src/features/hub/ModPage.tsx");
const player = read("src/features/hub/CardPlayer.tsx");
const tile = read("src/features/models/poseTile.ts");
check("6. The card button no longer reads \"In its scene ·\"", page.length > 0 && !/In its scene · \{scene\.label\}<\/button>/.test(page) && /\{SCENE_WORD\}<\/button>/.test(page));
check("7. The card's picture becomes the player while a take plays", /<CardPlayer url=\{play\.url\}/.test(page));
check("8. A set's press lists every take on the card (no hidden other takes) and each plays here", /data-hub-takes=/.test(page) && /data-hub-take=/.test(page) && /playTake\(f\)/.test(page));
check("9. The player starts from the picture's own pose and fades into the pressed clip, looping", /const pose = signaturePose\(url, root, clips\);\s+let held = holdPose\(mixer, pose\)/.test(player) && /crossFadeFrom\(l\.now, FADE/.test(player) && /LoopRepeat/.test(player));
check("10. The picture and the player share one pose and one camera", /export function signaturePose/.test(tile) && /export function frameCamera/.test(tile) && /holdPose\(mixer, signaturePose\(url, root, gltf\.animations/.test(tile));
done();

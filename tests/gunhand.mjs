#!/usr/bin/env node
/** 🔫 GUNHAND, the sums: pieces and faces of a joined mesh, a gun's moves and parts, wounds by round and creature. No server.
 *  node tests/gunhand.mjs */
import { checker } from "./header-lib.mjs";
import { faceOf, pieceTris, piecesOf, sideWord } from "../src/features/models/select/pieces.ts";
import { colourSet, moveOf, triesFor, viewsFor } from "../src/features/play/handRules.ts";
import { headBlocks, headShots, hideOf, LOOSE, madeOf, matterOf, roundOf, zoneOf } from "../src/features/play/woundRules.ts";
const { check, done } = checker();
/* two boxes side by side in one mesh, sharing no corner */
const box = (x, w) => { const c = (i) => [x + (i & 1 ? w : 0), i & 2 ? 1 : 0, i & 4 ? 1 : 0], q = [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]]; return q.flatMap(([a, b, d, e]) => [a, b, d, a, d, e].flatMap(c)); };
const at = new Float32Array([...box(0, 1), ...box(1.2, 0.5)]), t = { at, count: 24 }, p = piecesOf(t);
check("1. Two boxes in one mesh are two pieces of 12 triangles", new Set(p).size === 2 && pieceTris(p, 0).length === 12 && pieceTris(p, 20).length === 12);
check("2. A face is two triangles of its own box", [0, 5, 13, 22].every((i) => faceOf(t, p, i).length === 2));
check("3. Faces are named on a gun along +x", sideWord([1, 0, 0]) === "front" && sideWord([0, 1, 0]) === "top" && sideWord([0, 0, -1]) === "left" && sideWord([0.6, 0.6, 0.5]) === "sloped");
const clips = ["g_idle", "g_fire", "g_fire_last", "g_empty", "g_dry", "g_reload", "g_reload_empty", "g_inspect"];
check("4. Each of a 1911's eight moves has an icon of its own", new Set(clips.map((c) => moveOf(c).icon)).size === 8, clips.map((c) => moveOf(c).icon).join());
check("5. The reloads sit inside the magazine", moveOf("g_reload").part === "mag" && moveOf("g_reload_empty").part === "mag" && moveOf("g_fire").part === "gun");
check("6. A colour picked shows at once", colourSet("#ff0000", 0).much === 0.8 && colourSet("#ff0000", 0.3).much === 0.3 && colourSet("#ff0000", 0).tint === 0xff0000);
check("7. A ring's list holds nothing only a gun does", !triesFor("ring").some((x) => x.id === "reload") && triesFor("gun").length >= 9 && viewsFor("mag").length === 2);
check("8. A bigger round makes a bigger hole", roundOf("awm").hole > roundOf("deagle").hole && roundOf("deagle").hole > roundOf("gundepth_A").hole);
check("9. Two 1911 rounds or one sniper round take a person's head apart; a giant's takes more", headShots(1, 0.5) === 2 && headShots(17, 0.5) === 1 && headShots(1, 2) > 4);
check("10. A mammoth's hide stops a pistol, not a sniper; a person's stops neither", hideOf(4, "flesh") > 1 && hideOf(4, "flesh") < 17 && hideOf(1.9, "flesh") === 0);
check("11. Zombies, bones and golems never bleed; people do", !madeOf("zombie_A").blood && !madeOf("skeleton").blood && !madeOf("iron golem").blood && !!madeOf("villager").blood);
check("12. Head, body and limbs hold different matter", matterOf("head", "flesh").join() !== matterOf("body", "flesh").join() && matterOf("head", "flesh").length === 3);
check("13. A head is 64 blocks at most, none under 1/16, under the cap of loose ones", headBlocks([0.5, 0.5, 0.5]).length === 64 && headBlocks([0.1, 0.1, 0.1]).length === 1 && headBlocks([3, 3, 3]).length <= 64 && 64 * 2 < LOOSE && headBlocks([0.5, 0.5, 0.5]).some((b) => b.layer === 2));
check("14. Where it struck: the part's name first, then the height", zoneOf(["jaw"], 0.1, true) === "head" && zoneOf(["arm_l"], 0.9, true) === "limb" && zoneOf(["x"], 0.95, true) === "head" && zoneOf(["x"], 0.6, true) === "body");
done();

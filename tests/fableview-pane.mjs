#!/usr/bin/env node
/**
 * 🔮 FABLEVIEW (J, 2 Dec: "everything is taking a long time to load into the sandbox"; measured: the sandbox's pane
 * re-renders every 400 ms and rebuilt the whole swap list and species list each time, 1.6 s of every 10 s).
 * The pane now gets the same list object while the Helper's list and the Trash are unchanged, so the species list
 * memoised on it is built once.
 *
 *   node tests/fableview-pane.mjs
 *
 * Red on base: there is no kept list (`swapChoicesKept`), and the pane calls `swapChoices` on every render.
 */
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";
import { withParts } from "./stagesplit-src.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const src = (p) => { try { return readFileSync(new URL(p, ROOT), "utf8"); } catch { return ""; } };
const S = await import(new URL("src/features/hub/simStudio.ts", ROOT).href);
check("1. The kept list exists", typeof S.swapChoicesKept === "function" && typeof S.onlyKept === "function");
if (typeof S.swapChoicesKept !== "function") { done(); process.exit(1); }

const file = (c, n, at) => ({ name: n, path: `creatures/${c}/${n}.glb`, ext: "glb", at });
const groups = [{ name: "creatures", models: [file("titanoboa", "titanoboa_r1_t1", 2), file("titanoboa", "titanoboa_r1_t2", 3), file("spidercrab", "spidercrab_clips", 1)] }];
const trash = [];
const a = S.swapChoicesKept(groups, trash), b = S.swapChoicesKept(groups, trash);
check("2. The same Helper list and Trash give the very same list (nothing rebuilt)", a === b && a.length === 2);
check("3. It holds what the plain list holds", JSON.stringify(a) === JSON.stringify(S.swapChoices(groups, [])));
const c = S.swapChoicesKept(groups, [{ id: "creature:titanoboa" }]);
check("4. A scrapped creature leaves it (a new list)", c !== a && c.length === 1 && c[0].id === "creature:spidercrab");
const d = S.swapChoicesKept([{ name: "creatures", models: [...groups[0].models, file("mammoth", "mammoth_r1", 9)] }], trash);
check("5. A new file from the Helper shows (a new list)", d.length === 3);
check("6. No list yet: empty, and the same empty list each time", S.swapChoicesKept(undefined, trash) === S.swapChoicesKept(undefined, trash) && S.swapChoicesKept(undefined, trash).length === 0);
check("7. One creature alone is the same list of one each time", S.onlyKept(d[0]) === S.onlyKept(d[0]) && S.onlyKept(d[0])[0] === d[0]);

const pane = src("src/features/hub/BehaviourPane.tsx");
check("8. The pane uses the kept list, and no longer builds one per render", /swapChoicesKept\(groups, scrapped\)/.test(pane) && !/\bswapChoices\(/.test(pane) && /onlyKept\(mine\)/.test(pane));
const stage = withParts(new URL("../", import.meta.url), "src/features/models/viewer.ts");
check("9. The thought labels no longer ask the page where the canvas is on every frame (kept half a second, and after a resize)",
  stage.includes("private canvasBox()") && /private drawThoughts\(\) \{[^]{0,160}?const r = this\.canvasBox\(\);/.test(stage) && stage.includes("this.canvasAt = null; this.sizeDue = true"));
check("10. On the live site a program's log is not read back after every link", stage.includes('checkShaderErrors = process.env.NODE_ENV !== "production"'));
process.exit(done());

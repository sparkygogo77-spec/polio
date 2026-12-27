#!/usr/bin/env node
/**
 * ♊ NEONFIX (findings b): the sandbox and model-view findings of the outside audit, one check each. Red before the
 * fixes, green with them. No server, no browser.
 *   1. brain.ts aim(): the block you look at is found, from all six sides (behaviour), and can then be broken;
 *   2-8. a narrow look at the fixed lines of each file (source).
 *
 *   node tests/neonfix-findings-b.mjs
 *
 * Covers: src/features/creatures/brain.ts, src/features/creatures/CreatureStage.ts, src/features/creatures/PlacePicker.tsx,
 *   src/features/creatures/CreatureBox.tsx, src/features/models/ViewBar.tsx, src/features/models/poseTile.ts,
 *   src/features/models/float/FloatModels.tsx, src/features/models/float/light.ts
 */
import { readFileSync } from "node:fs";

let failed = 0;
const check = (name, ok, detail = "") => { if (ok !== true) failed++; console.log(`${ok === true ? "  ok  " : " FAIL "} ${name}${detail ? ` — ${detail}` : ""}`); };
const src = (p) => readFileSync(new URL(`../src/features/${p}`, import.meta.url), "utf8");
/** The text of one function or block: from `start` to the first `end` after it. */
const part = (text, start, end) => { const i = text.search(start); if (i < 0) return ""; const rest = text.slice(i); const j = rest.slice(1).search(end); return j < 0 ? rest : rest.slice(0, j + 1); };

/* 1. behaviour */
try {
  const B = await import("../src/features/creatures/brain.ts");
  const w = B.world(3);
  const block = { min: [5, 3, 5], max: [6, 4, 6], kind: "block", mat: "stone" };
  w.boxes = [block]; w.creatures.length = 0;
  const sides = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const got = sides.map((d) => {
    const eye = [5.5 - d[0] * 3, 3.5 - d[1] * 3, 5.5 - d[2] * 3];
    const a = B.aim(w, eye, d, 8);
    return a.box === block && !!a.n && a.n[0] === -d[0] && a.n[1] === -d[1] && a.n[2] === -d[2];
  });
  check("1. aim() finds the block looked at, from all six sides", got.every(Boolean), `found ${got.map((g) => (g ? "y" : "n")).join("")}`);
  const off = B.aim(w, [5.5, 8, 0], [0, 0, 1], 8);
  const a = B.aim(w, [5.5, 3.5, 2], [0, 0, 1], 8);
  check("1b. looking past it finds nothing; the block found can be broken", off.box === null && off.point === null && B.breakBox(w, a.box) === true && w.boxes.length === 0, `past ${off.box ? "a box" : "none"} · left ${w.boxes.length}`);
} catch (e) { check("1. brain.ts loads and aims", false, String(e).slice(0, 300)); }

/* 2 */
{
  const t = src("creatures/CreatureStage.ts");
  const room = part(t, /private buildRoom\(\)/, /\n  private lamps/), end = part(t, /\n  dispose\(\) \{/, /\n  \}/);
  check("2. buildRoom() leaves the shared cube; dispose() frees it", /roomMeshes\) \{[^\n]*g !== this\.cube[^\n]*g\.dispose\(\)/.test(room) && !/geometry\?\.dispose\?\.\(\)/.test(room) && /this\.cube\.dispose\(\)/.test(end));
}
/* 3 */
{
  const go = part(src("creatures/PlacePicker.tsx"), /const go = async \(id: string\)/, /\n  goRef\.current = go/);
  const take = go.indexOf("const mine = ++goSeq.current"), file = go.indexOf("await loadPlaceFile(id)"), stale = go.lastIndexOf("if (mine !== goSeq.current) return;"), load = go.indexOf("loadPlace(f");
  check("3. PlacePicker go(): a pick that is no longer the newest does not load its place", take >= 0 && file > take && stale > file && load > stale, `take ${take} file ${file} stale ${stale} load ${load}`);
}
/* 4 */
{
  const t = src("creatures/CreatureBox.tsx");
  const put = part(t, /const putIn = React\.useCallback/, /\n  \}, \[\]\);/), course = part(t, /const goCourse = React\.useCallback/, /\n  \}, \[w, putIn\]\);/);
  check("4. CreatureBox: a course's put-back loop stops when the course changes or the room closes",
    /const gen = \+\+courseGen\.current/.test(course) && /if \(gen !== courseGen\.current\) return; await putIn\(m, false, gen\)/.test(course)
    && /await st\.addModel\(m\.url, m\.name, stale\); if \(stale\(\)\) return;/.test(put) && /stage\.current !== st/.test(put)
    && /gone = true; courseGen\.current \+= 1;/.test(t)
    && /async addModel\([^)]*stale\?: \(\) => boolean\) \{\s*\n[^\n]*loadAsync[^\n]*\n[^\n]*\n\s*if \(stale\?\.\(\)\) \{ disposeLoadedModel\(g\.scene, null\); return; \}/.test(src("creatures/CreatureStage.ts")));
}
/* 5 */
{
  const t = src("models/ViewBar.tsx");
  /* Since 225a93867 the bar reads the store through its hook (React takes that off) and one effect pauses and gives back. */
  const wait = part(t, /const marking = useMarkup\(s => s\.on\);/, /\n  \}, \[[^\n]*\]\);/);
  check("5. ViewBar: a Mark up wait still open when the bar goes is taken off the store, and the world runs again",
    !/useMarkup\.subscribe/.test(t) && /const paused = st\.paused;[\s\S]*st\.paused = true;[\s\S]*return \(\) => \{ st\.paused = paused; st\.isDirty = true; \};/.test(wait));
}
/* 6 */
{
  const t = src("models/poseTile.ts");
  const draw = part(t, /async function draw\(/, /\n\}/), free = part(t, /function freeDrawn\(/, /\n\}/);
  const fin = draw.indexOf("} finally {");
  check("6. poseTile draw(): every way out frees the file (maps, mixer cache, shadow map)",
    fin > 0 && draw.indexOf("if (box.isEmpty()) return null;") < fin && draw.indexOf("catch { return null; }") < fin && draw.indexOf("try {") < draw.indexOf("if (box.isEmpty())")
    && /mixer\.uncacheRoot\(root\);\s*freeDrawn\(scene\);/.test(draw.slice(fin)) && /isTexture\) \(v as THREE\.Texture\)\.dispose\(\)/.test(free) && /shadow\?\.dispose\?\.\(\)/.test(free));
}
/* 7 */
{
  const t = src("models/float/FloatModels.tsx");
  const eff = part(t, /three\.js, the viewer and MARK3D's session load/, /\}, \[m\.id, worldRev\]\);/);
  const clean = eff.slice(eff.lastIndexOf("return () => {"));
  const load = eff.indexOf("await stage.load(src, m.name);"), world = eff.indexOf("stage.setWorld("), glow = eff.indexOf("stage.addGlow(");
  const guards = [eff.slice(load, world), eff.slice(world, glow)].map((s) => /if \(gone\) return;/.test(s));
  check("7. FloatModelView: the cleanup cancels the queued frame and the waiting save; no world or glow on a closed stage",
    load > 0 && guards.every(Boolean) && /cancelAnimationFrame\(queued\)/.test(clean) && /window\.clearTimeout\(saving\)/.test(clean)
    && clean.indexOf("clearTimeout(saving)") < clean.indexOf("stage?.dispose()") && !/\n\s+let (queued|saving) = 0;/.test(eff), `guards ${guards.join(",")}`);
}
/* 8 */
{
  const sky = part(src("models/float/light.ts"), /export function gradientSky\(/, /\n\}/);
  const made = /const (\w+) = new THREE\.SphereGeometry\(/.exec(sky)?.[1] ?? "";
  check("8. gradientSky(): the sky ball's geometry and material are freed after the bake",
    !!made && sky.indexOf(`${made}.dispose()`) > sky.indexOf("fromScene(") && /\bm\.dispose\(\)/.test(sky), `geometry ${made || "not named"}`);
}

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);

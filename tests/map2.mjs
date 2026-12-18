#!/usr/bin/env node
/**
 * 🗺 MAP2 (J, 6 Dec): the sandbox map turns with the view, holds the whole world, draws icons. No server.
 *   node tests/map2.mjs
 * Red on base: src/features/creatures/minimap/view.ts does not exist.
 */
import { readFileSync } from "node:fs";
import { territoryPaths } from "../src/features/creatures/minimap/power.ts";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const src = (p) => { try { return readFileSync(new URL(p, ROOT), "utf8"); } catch { return ""; } };
const V = await import(new URL("src/features/creatures/minimap/view.ts", ROOT).href).catch((e) => ({ __err: e.message }));
check("1. The map's view module is there", !V.__err && typeof V.project === "function", V.__err ?? "ok");
if (V.__err) done();

const rect = { x0: -64, z0: -64, x1: 96, z1: 96 }, SIZE = 156;
const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;

/* 2. "Up" is where the camera looks, at three headings: a spot ahead of the camera lands straight above the middle. */
for (const [name, tx, tz] of [["+z", 10, 40], ["-x", -30, 10], ["+x diagonal", 40, -40]]) {
  const cam = { x: 10, z: 10, tx, tz }, v = V.viewOf(rect, cam, SIZE, 4), d = Math.hypot(tx - 10, tz - 10);
  const [sx, sy] = V.project(v, 10 + ((tx - 10) / d) * 20, 10 + ((tz - 10) / d) * 20), [mx, my] = V.project(v, 10, 10);
  check(`2. Looking ${name}: the spot ahead is straight up from the middle`, near(sx, SIZE / 2, 0.05) && sy < SIZE / 2 - 5 && near(mx, SIZE / 2) && near(my, SIZE / 2), `${sx.toFixed(2)},${sy.toFixed(2)}`);
}
{ /* a spot to the camera's right lands on the right of the map (looking +z, right is -x) */
  const v = V.viewOf(rect, { x: 0, z: 0, tx: 0, tz: 10 }, SIZE, 4);
  check("3. A spot on your right is on the map's right", V.project(v, -10, 0)[0] > SIZE / 2 && V.project(v, 10, 0)[0] < SIZE / 2);
  const v2 = V.viewOf(rect, { x: 0, z: 0, tx: 0, tz: -10 }, SIZE, 4);
  check("4. Looking -z (the old map): +x is on the right, -z is up", V.project(v2, 10, 0)[0] > SIZE / 2 && V.project(v2, 0, -10)[1] < SIZE / 2);
  const m = V.matrixOf(v).match(/matrix\(([^)]*)\) translate\(([^)]*)\)/), n = m[1].split(" ").map(Number), o = m[2].split(" ").map(Number);
  const wx = 12, wz = -5, dx = wx + o[0], dz = wz + o[1];
  check("5. The SVG matrix agrees with project()", near(n[0] * dx + n[2] * dz + n[4], V.project(v, wx, wz)[0], 1e-6) && near(n[1] * dx + n[3] * dz + n[5], V.project(v, wx, wz)[1], 1e-6));
}

/* 6. 🧩 CPANELLEFT (J, 8 Dec: "make the map fil the whole box"): the box's 4 corners always land on the world, at every heading,
   camera anywhere in the world and every zoom; and you are on the map (in the middle unless the map stopped at the edge). */
{
  let ok = true, onMap = true, mid = true, worst = Infinity;
  const back = (v, sx, sy) => { const s = Math.sin(v.heading), c = Math.cos(v.heading), r = (sx - SIZE / 2) / v.k, a = (SIZE / 2 - sy) / v.k; return [v.x - c * r + s * a, v.z + s * r + c * a]; };
  for (const z of [1, 2, 4]) for (const cam of [{ x: 16, z: 16 }, { x: -60, z: 90 }, { x: 90, z: -60 }, { x: 30, z: 0 }])
    for (let a = 0; a < 360; a += 15) {
      const h = (a * Math.PI) / 180, v = V.viewOf(rect, { ...cam, tx: cam.x + Math.sin(h), tz: cam.z + Math.cos(h) }, SIZE, z);
      for (const [sx, sy] of [[0, 0], [SIZE, 0], [0, SIZE], [SIZE, SIZE]]) {
        const [wx, wz] = back(v, sx, sy), m = Math.min(wx - rect.x0, rect.x1 - wx, wz - rect.z0, rect.z1 - wz);
        worst = Math.min(worst, m); if (m < -1e-6) ok = false;
      }
      const [yx, yy] = V.project(v, cam.x, cam.z);
      if (yx < 0 || yy < 0 || yx > SIZE || yy > SIZE) onMap = false;
      if (z === 4 && cam.x === 30 && !(near(yx, SIZE / 2) && near(yy, SIZE / 2))) mid = false;
    }
  check("6. The world fills the whole box: its 4 corners are on the ground at 24 headings, 4 camera spots, 3 zooms", ok, `closest to the edge ${worst.toFixed(2)} m`);
  check("6b. You are in the middle of the map when away from the world's edge", mid);
  const vz = V.viewOf(rect, { x: 16, z: 16, tx: 16, tz: 30 }, SIZE, 2);
  check("7. A zoom step in magnifies (never the default)", near(vz.k, V.viewOf(rect, { x: 16, z: 16, tx: 16, tz: 30 }, SIZE).k * 2, 1e-9));
}

/* 8. A known sand column draws sand; water, leaves and grass draw as themselves. */
{
  const T = await import(new URL("src/features/creatures/terrain.ts", ROOT).href);
  let sand = null, water = null, grass = null;
  for (let x = 0; x < 200 && !(sand && water); x++) for (let z = -60; z < 60; z++) {
    const t = V.topOf("sea", x, z, 5);
    if (t.kind === "sand" && !sand) sand = [x, z, t];
    if (t.kind === "water" && !water) water = [x, z, t];
  }
  for (let x = 40; x < 400 && !grass; x += 7) { const t = V.topOf("sea", x, 3, 5); if (t.kind === "grass") grass = [x, 3, t]; }
  check("8. A sand column on the beach draws sand, exactly the block colour", !!sand && sand[2].colour === V.TOP.sand && T.blockAt("sea", sand[0], sand[1], 5) === "sand", JSON.stringify(sand));
  check("9. The sea draws blue (water over the bed) and the land's grass draws grass", !!water && water[2].colour !== V.TOP.sand && !!grass && grass[2].colour === V.TOP.grass);
  const leafy = V.leafColumns("land", { x0: -160, z0: -160, x1: 160, z1: 160 }, 5);
  const [lx, lz] = [...leafy][0]?.split(",").map(Number) ?? [];
  check("10. A column under a tree's leaves draws leaves", leafy.size > 0 && V.topOf("land", lx, lz, 5, leafy).kind === "leaves", `${leafy.size} leaf columns`);
  const px = V.paintTop("sea", { x0: 0, z0: -64, x1: 128, z1: 64 }, 5), i = (sand[1] + 64) * 128 + sand[0];
  const hex = (r, g, b) => "#" + [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("");
  check("11. The painted picture has the sand column's colour at its pixel (one pixel a block)", px.w === 128 && px.h === 128 && (hex(px.data[i * 4], px.data[i * 4 + 1], px.data[i * 4 + 2]) === V.TOP.sand), `pixel ${i}`);
}

/* 12. Icons: none under the floor, however small the creature or the zoom; a big one grows. */
{
  const v = V.viewOf(rect, { x: 0, z: 0, tx: 0, tz: 1 }, SIZE);
  let least = Infinity;
  for (const r of [0.05, 0.3, 1, 2]) for (const z of [1, 2, 4]) least = Math.min(least, V.iconSide(V.viewOf(rect, { x: 0, z: 0, tx: 0, tz: 1 }, SIZE, z), r));
  check("12. No icon under 18 px, whatever the creature's size or the zoom", least >= 18 && V.ICON_FLOOR === 18, `least ${least}`);
  check("13. A bigger creature gets a bigger icon once past the floor", V.iconSide(V.viewOf(rect, { x: 0, z: 0, tx: 0, tz: 1 }, SIZE, 4), 12) > V.iconSide(V.viewOf(rect, { x: 0, z: 0, tx: 0, tz: 1 }, SIZE, 4), 8));
}

/* 14. The map has no canvas, no model and no round ring. */
{
  const mm = src("src/features/creatures/minimap/Minimap.tsx"), code = mm.replace(/\/\*[^]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  check("14. No canvas element, 3D model or WebGL in the map's file", !/<canvas|<model-viewer|WebGLRenderer|createElement\("canvas"\)|poseTile|from "three"/.test(code));
  check("15. No round container: no circle, clipPath ring or border-radius ring on the icons", !/<circle|<clipPath|strokeDasharray/.test(code));
  const ic = src("src/features/creatures/minimap/icons.ts");
  check("16. The icon is a silhouette cut from the model's picture (cached once per file)", /poseTile/.test(ic) && /new Map/.test(ic) && /alpha|\[o \+ 3\]/.test(ic));
  check("17. The map draws the blocks under the dominance colours (blocks image first, then the ruler patches at see-through)", /data-minimap-blocks[^]{0,400}data-minimap-ground/.test(code) && /opacity=\{0\.[1-5]\d*\}/.test(code));
  check("18. The map turns each frame with the camera (matrixOf on the world group)", /matrixOf\(v\)/.test(code) && /frameLoop\(loop\)/.test(code) && /function frameLoop[^]{0,600}requestAnimationFrame\(go\)/.test(src("src/core/lib/atRest.ts")));
  check("19. The map's outer box is untouched: same width, same corner style prop", /width: saved\.open \? (?:SIZE|px) \+ 12/.test(code) && /const SIZE = 156/.test(code));
}
{
  const { areas, borders } = territoryPaths([0, 0, -1, 1, 0, 1, 1, 1, 1], 3);
  check("20. Joined map areas keep every owner and leave neutral cells empty", areas.size === 2 &&
    areas.get(0) === "M0 0H2v1H0ZM1 1H2v1H1Z" &&
    areas.get(1) === "M0 1H1v1H0ZM2 1H3v1H2ZM0 2H3v1H0Z");
  check("21. Every border is drawn once", borders === "M0 1h1M2 0v1M2 1h1M1 1v1M1 2h1M2 1v1");
  const plain = territoryPaths(new Array(1024).fill(0),32);
  check("22. A single ruler gets one path covering all rows and no borders", plain.areas.size === 1 && plain.areas.get(0).split("Z").length === 33 && !plain.borders);
}
process.exit(done());

#!/usr/bin/env node
/**
 * 🧪 SANDBOX: every take in the Lanterns library is a case to try in Play, with a "tested" tick (unticked by default);
 * grass ground, F freezes, B breaks a block, any .glb imports. Red on the base (no takes.ts), green with this lane.
 *
 *   node tests/playtest-sandbox.mjs
 *
 * Covers: src/features/playtest/takes.ts, src/features/playtest/PlayStage.ts, src/features/playtest/Playtest.tsx
 */
import { readFileSync, existsSync } from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const has = existsSync(new URL("../src/features/playtest/takes.ts", import.meta.url));
check("0. takes.ts exists", has);
if (has) {
  const T = await import("../src/features/playtest/takes.ts");
  const files = [
    { name: "webswing_z_z1", path: "movement/webswing/webswing_z_z1.glb", ext: "glb", at: 3 },
    { name: "webswing_z_z2", path: "movement/webswing/webswing_z_z2.glb", ext: "glb", at: 3 },
    { name: "webswing_z_z3", path: "movement/webswing/webswing_z_z3.glb", ext: "glb", at: 3 },
    { name: "webswing_z_z3", path: "movement/webswing/webswing_z_z3.blend", ext: "blend", at: 4 },
    { name: "moon_r2", path: "movement/moon/moon_r2.blend", ext: "blend", at: 2 },
  ];
  const s = T.takesOf(files);
  const ws = s.find((x) => x.name === "movement/webswing/webswing_z");
  check("1. situational variants Z1/Z2/Z3 are one series of three cases, not a choice", ws?.takes.length === 3, JSON.stringify(s.map((x) => [x.name, x.takes.length])));
  check("2. a .glb and .blend of one take are one case, played from the .glb", ws?.takes[2].glb === "movement/webswing/webswing_z_z3.glb");
  check("3. a .blend-only take is listed (not playable until saved as .glb)", s.some((x) => x.takes.some((t) => t.name === "moon_r2" && t.glb === null)));
  check("4. ticks start unticked", T.testedTakes().size === 0);
  const nx = T.nextUntested(s, new Set([ws.takes[0].id]), ws.takes[0].id);
  check("5. Next untested skips ticked and .blend-only takes", nx?.name === "webswing_z_z2", nx?.name);
  const b = T.blocksOf([{ min: [0.0, 0, 0], max: [4, 14.2, 4] }, { min: [-300, -300, -300], max: [300, 300, 300] }]);
  check("6. a set's tower becomes blocks; a planet-sized part stays looks only", b.length === 1 && b[0].max[1] === 15, JSON.stringify(b));
}
const stage = readFileSync(new URL("../src/features/playtest/PlayStage.ts", import.meta.url), "utf8");
const ui = readFileSync(new URL("../src/features/playtest/Playtest.tsx", import.meta.url), "utf8");
check("7. grass ground instead of the grid", /grassTexture\(\)/.test(stage) && !/blockTexture\("#2a2147"/.test(stage));
check("8. F freezes time, B breaks the block looked at", /KeyF/.test(stage) && /KeyB/.test(stage) && /breakBlock/.test(stage));
check("9. Play's menu has a Takes page with ticks, Next untested and Import", /data-take-tick/.test(ui) && /data-takes-next/.test(ui) && /data-takes-import/.test(ui));
done();

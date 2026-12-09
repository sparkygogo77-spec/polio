// 🦖 MODELGRID: one check per job of J's 8 Dec notes. No server: pure helpers run in Node 24, the wiring is read from
// the source. Run: node tests/modelgrid.mjs  (each job prints PASS or FAIL; exit 1 if any fails)
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const src = (p) => { try { return readFileSync(resolve(root, p), "utf8"); } catch { return ""; } };
const load = async (p) => { try { return await import(pathToFileURL(resolve(root, p)).href); } catch { return null; } };
const results = [];
async function job(name, fn) {
  try { await fn(); results.push([name, true, ""]); } catch (e) { results.push([name, false, e.message]); }
}
const ok = (c, why) => { if (!c) throw new Error(why); };

const grid = await load("src/features/models/modelGrid.ts");

await job("1 Add turns the grid into the models we don't have; free tiles with close/clone/settings; own glyphs", () => {
  ok(grid, "models/modelGrid.ts missing");
  const all = [{ id: "rex", name: "Trex", choices: [{ path: "c/rex/1.glb" }, { path: "c/rex/2.glb" }] }, { id: "croc", name: "Croc", choices: [{ path: "c/croc/1.glb" }] }, { id: "spider", name: "Spider", choices: [{ path: "c/sp/1.glb" }] }];
  const miss = grid.missingModels(all, ["c/rex/2.glb", "c/sp/1.glb"]);
  ok(miss.length === 1 && miss[0].id === "croc", "missing models should be only Croc: " + JSON.stringify(miss.map((m) => m.id)));
  const g = new Set(Array.from({ length: 12 }, (_, i) => grid.memberGlyph(i).glyph));
  ok(g.size === 12, "12 models should wear 12 different glyphs");
  const bp = src("src/features/hub/BehaviourPane.tsx"), mg = src("src/features/hub/ModelGridAdd.tsx");
  ok(!/title="Add a model to the sandbox"/.test(bp), "Add still opens the left picker");
  ok(/<ModelGrid\b/.test(bp), "the pane does not use ModelGrid");
  ok(/data-grid-clone/.test(mg) && /data-sandbox-delete/.test(mg) && /data-grid-settings/.test(mg) && /data-grid-glyph/.test(mg), "tile icon row (close, clone, settings) or glyph missing");
});

await job("2 Resize the box; kept at once (no Confirm)", () => {
  ok(grid, "models/modelGrid.ts missing");
  const mem = new Map(), store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  grid.saveBox("behaviour-pane", { w: 5000, h: 20 }, store);
  const back = grid.readBox("behaviour-pane", { w: 264, h: null }, store);
  ok(back.w === grid.BOX_MAX_W && back.h === grid.BOX_MIN_H, "saved size is not clamped and read back: " + JSON.stringify(back));
  ok(grid.readBox("other", { w: 264, h: null }, store).w === 264, "an unsaved box should keep its size");
  const bp = src("src/features/hub/BehaviourPane.tsx"), mg = src("src/features/hub/ModelGridAdd.tsx");
  ok(/useBoxResize\(/.test(bp) && /width: sized\.box\.w/.test(bp), "the pane does not take its size from useBoxResize");
  ok(/const up = \(\) => \{[^}]*saveBox\(/.test(mg), "the size is not saved when the hand lets go");
});

await job("3 A giant size limit in the sandbox", () => {
  ok(grid, "models/modelGrid.ts missing");
  ok(grid.SIZE_MAX >= 50, "size limit should be at least 50x, is " + grid.SIZE_MAX);
  ok(grid.sizeFromSlider(grid.SLIDER_STEPS) === grid.SIZE_MAX && grid.sizeFromSlider(0) === grid.SIZE_MIN, "slider ends are wrong");
  ok(Math.abs(grid.sizeFromSlider(grid.sliderFromSize(1)) - 1) < 0.02, "1x does not sit on the slider");
  ok(Math.abs(grid.sizeFromSlider(grid.sliderFromSize(3)) - 3) < 0.05, "3x does not round-trip");
  const sp = src("src/features/creatures/ScenesPane.tsx");
  ok(!/min=\{0\.25\} max=\{3\}/.test(sp) && /sizeFromSlider\(/.test(sp), "the Size slider still stops at 3x");
});

await job("4 Every chat's model easy to see", async () => {
  const meta = await load("src/features/agents/graphs/chatMeta.ts");
  ok(meta && meta.modelsLine, "chatMeta.modelsLine missing");
  const line = meta.modelsLine([{ model: "Opus 5.5" }, { model: "Opus 5.5" }, { model: "Sonnet 5.5" }, { model: "" }]);
  ok(line === "Opus 5.5 ×2 · Sonnet 5.5 · 1 not recorded", "models line: " + line);
  ok(meta.modelTint("Opus 5.5") !== meta.modelTint("Sonnet 5.5"), "Opus and Sonnet should differ in tint");
  ok(/data-now-models=/.test(src("src/features/agents/graphs/NowGraph.tsx")), "the usage stacks do not show their models");
});

await job("5 The coordinator ring draws once a frame at most and less when only hovered", async () => {
  const gate = await load("src/features/agents/ring/frameGate.ts");
  ok(gate, "agents/ring/frameGate.ts missing");
  const base = { now: 1000, last: 990, still: false, busy: true, hidden: false, over: true, dragging: false, dirty: false, idleFps: 12 };
  ok(!gate.wantsDraw(base), "hover should not draw 10 ms after the last draw (was every frame)");
  ok(gate.wantsDraw({ ...base, last: 1000 - 1000 / gate.HOVER_FPS }), "hover should draw at HOVER_FPS");
  ok(gate.wantsDraw({ ...base, dirty: true }), "a moved drag should draw");
  ok(!gate.wantsDraw({ ...base, hidden: true, dirty: true }), "a hidden board should not draw");
  ok(gate.wantsDraw({ ...base, still: true, dirty: true }) && !gate.wantsDraw({ ...base, still: true }), "reduced motion: draw only on drag");
  const lb = src("src/features/agents/LanesBoard.tsx");
  const move = /const move = \(ev: PointerEvent\) => \{\s*if \(!moved && Math\.hypot[^]*?\n    \};/.exec(lb)?.[0] ?? "";
  ok(move && !/\bdraw\(\)/.test(move) && /dirty = true/.test(move), "the ring's pointermove still draws on every move");
  ok(/wantsDraw\(/.test(lb), "the frame loop does not use the gate");
});

for (const [n, pass, why] of results) console.log(`${pass ? "PASS" : "FAIL"}  job ${n}${pass ? "" : "\n      " + why}`);
process.exit(results.every((r) => r[1]) ? 0 : 1);

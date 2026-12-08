#!/usr/bin/env node
/**
 * 🧊 ONESANDBOX (J, 7 Dec 2026: "I need one button deletes for these and i dont like that multiple can be open at once
 * fr, it should be one that is seperate from this board i dont have an interest in putting a sandbox on a board ever";
 * 8 Dec: "i should be able to request iteration count from this prompt im using, I still cannot prompt here"; "the map
 * in the sandbox here should take up the").
 * Runs the float store in Node (no page) and reads the wiring from source.
 *
 *   node tests/onesandbox.mjs
 *
 * Red on base: a creature put on the board floats there, two sandboxes stand at once, closing one drops it back on the
 * board, the box closes from a ⋯ menu (two presses), the sandbox prompt is covered while marking and has no iterations,
 * the map is fixed at 156 px.
 */
import "./lib/node-ts.mjs";
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const ROOT = new URL("..", import.meta.url);
const src = (p) => { try { return readFileSync(new URL(p, ROOT), "utf8"); } catch { return ""; } };

/* A browser's storage, enough for the store. */
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
globalThis.fetch = () => Promise.reject(new Error("no network in this test"));

const S = await import(new URL("src/features/models/float/store.ts", ROOT).href);
const st = () => S.useFloatModels.getState();
const creature = (c, f) => ({ name: f, url: `https://helper.test/projects/model?project=lanterns&path=creatures/${c}/${f}.glb` });
const plain = { name: "dark_lantern", url: "/models/dark_lantern.glb" };
const inView = (id) => st().columns.some((c) => c.kind === "model" && c.id === id);
const sandboxes = () => st().models.filter((m) => m.url && /creatures\//.test(m.url));

/* 1. A sandbox put on the board does not float there: it opens in view. */
{
  const [id] = S.addFloating([creature("spider", "spider_a")], { x: 0, y: 0 }, null);
  check("1. A creature put on the board opens in view instead (a sandbox never floats on the board)", !!id && inView(id), JSON.stringify(st().columns));
}

/* 2. Opening another sandbox replaces it: only one is ever open. */
{
  const before = sandboxes().map((m) => m.id);
  const id = S.viewModel(creature("kraken", "kraken_b"), null);
  const now = sandboxes();
  check("2. Opening a second sandbox replaces the first: one sandbox, the new one, in view", now.length === 1 && now[0].id === id && inView(id) && !before.includes(id), JSON.stringify(now.map((m) => m.name)));
}

/* 2b. Even side by side, two sandboxes never stand together. */
{
  const keep = sandboxes()[0];
  const [other] = S.addFloating([creature("shark", "shark_c")], { x: 0, y: 0 }, null, true);
  S.besideFloating({ kind: "model", id: other }, { kind: "model", id: keep.id });
  const cols = st().columns.filter((c) => c.kind === "model");
  check("2b. Put beside the one in view, a second sandbox replaces it (never two side by side)", sandboxes().length === 1 && cols.length === 1 && cols[0].id === other, JSON.stringify(cols));
}

/* 3. Closing the sandbox takes it away: it never drops back onto the board. */
{
  const at = st().columns.findIndex((c) => c.kind === "model");
  S.closeColumn(at);
  check("3. Closing the sandbox (its one ×) takes it away: nothing left floating on the board", sandboxes().length === 0 && st().columns.length === 0, JSON.stringify(st().models.map((m) => m.name)));
}

/* 4. A single model still floats on the board, and closing its view leaves it there. */
{
  const [id] = S.addFloating([plain], { x: 0, y: 0 }, null);
  const floats = st().models.some((m) => m.id === id) && !inView(id);
  S.focusFloating(id);
  S.closeColumn(0);
  check("4. A single model (not a sandbox) still floats on the board, and stays there when its view closes", floats && st().models.some((m) => m.id === id), JSON.stringify(st().models.map((m) => m.name)));
}

/* 5. A sandbox left on the board by an older visit is gone after a reload. */
{
  mem.set("polio.float-models.v1", JSON.stringify([{ id: "old-sb", name: "crab5_stilt", set: "s", take: 1, takes: 1, x: 0, y: 0, w: 360, h: 360, bytes: 1, url: creature("spidercrab", "crab5_stilt").url }]));
  const loader = src("src/features/models/float/store.ts");
  check("5. A reload drops a sandbox left on the board (only the one in view comes back)", /isSandbox\(m\) && \(m\.id !== inView/.test(loader));
}

/* 6. One press closes every floating model and every model column. */
{
  const fm = src("src/features/models/float/FloatModels.tsx"), split = src("src/features/models/split/SplitStage.tsx"), menu = src("src/features/models/split/CloseMenu.tsx");
  check("6. The box on the board closes with one press (a ×, no ⋯ menu first)", /CloseMenu label="Take it off the board"[^\n]*\bone\b/.test(fm) && /if \(one\)[^]{0,400}data-close-one=""[^]{0,80}\{\.\.\.item\}[^]{0,200}onClick=\{onClose\}/.test(menu));
  check("6b. A model or sandbox in view closes with one press on its column head", /onClose=\{\(\) => closeColumn\(i\)\} one=\{c\.kind === "model"\}/.test(split));
}

/* 7. The sandbox prompt takes words while marking, and asks for a number of iterations. */
{
  const pane = src("src/features/hub/BehaviourPane.tsx"), fm = src("src/features/models/float/FloatModels.tsx"), pick = src("src/features/models/float/IterPick.tsx");
  check("7. The sandbox's pane lets presses through Mark up (its prompt can be typed in while marking)", /data-behaviour-pane="" data-model-pane="" data-markup-pass=""/.test(pane));
  check("7b. The sandbox prompt sends an iterations count (off, 3, 6, 9) with its words",
    /withIterations\(promptText\(name, pathOf\(url\), words, others\), iters\)/.test(pane) && /<IterPick value=\{iters\} set=\{setIters\} where="sandbox-prompt" \/>/.test(pane) && /ITERATIONS\.map/.test(pick));
  check("7c. The mark-up's own prompt (Mark models) asks for iterations too", /note=\{withIterations\([^]{0,200}, iters\)\}/.test(fm) && /<IterPick value=\{iters\} set=\{setIters\} where="markup" \/>/.test(fm));
}

/* 8. The map fills the top-left corner J looped (bigger than the old fixed 156 px on a big sandbox). */
{
  const fm = src("src/features/models/float/FloatModels.tsx"), map = src("src/features/creatures/minimap/Minimap.tsx");
  const body = fm.match(/export function mapSide[^]*?\n}\n/)?.[0] ?? "";
  let side = (box, pane) => 156;
  if (body) try { side = new Function("paneWidth", `${body.replace("export function mapSide", "return function").replace(/: \{ w: number; h: number \}, paneOn: boolean\): number/, ", paneOn)")}`)(300); } catch { /* base: none */ }
  const big = side({ w: 1600, h: 1000 }, true), small = side({ w: 600, h: 400 }, true);
  check("8. The sandbox map takes up its top-left corner: about half the height on a big sandbox, never under 156 px or over 440", big >= 380 && big <= 440 && small === 156, JSON.stringify({ big, small }));
  check("8b. The map is drawn at that size (its own units only scale)", /side=\{mapSide\(boxSize, paneOn\)\}/.test(fm) && /width=\{px\} height=\{px\} data-minimap-side=\{px\}/.test(map));
}

done();

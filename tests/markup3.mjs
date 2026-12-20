// ✏️ MARKUP3: Mark up over the consoles (not into the sandbox under them), menus over the sandbox, the Mark up console's
// extra box and x/y/z keys gone; one note per colour with Shift+Enter; the notes stack up out of the bar; one right-click
// menu everywhere with Mark up, the crosshair and kept/dropped suggested controls; Iterations reaching the model's prompt.
// No server: the pure menu runs in Node 24, the wiring is read from source.
// Run: node tests/markup3.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const has = (p) => fs.existsSync(path.join(root, p));
let pass = 0, fail = 0;
const ok = async (name, fn) => { try { await fn(); pass++; console.log(`ok - ${name}`); } catch (e) { fail++; console.log(`not ok - ${name}: ${String(e.message).split("\n")[0]}`); } };

const store = read("src/features/models/float/store.ts");
const layer = read("src/features/markup/MarkupLayer.tsx");
const float = read("src/features/models/float/FloatModels.tsx");
const panel = read("src/features/markup/model/Mark3dPanel.tsx");
const session = read("src/features/markup/model/session.ts");

await ok("1. ink over a console on a model stays on the console: only points where the model shows land in the sandbox", () => {
  assert.match(store, /export function showsAt\(/);
  assert.match(store, /landOnModels[^]*?showsAt\(s\.el, x, y\)/);
  assert.match(store, /CONSOLE = "\[data-markup-pass\]/);
});

await ok("1. a console takes ink: only its keys and boxes are holes in Mark up's layer", () => {
  assert.match(layer, /PASS_KEYS = "button/);
  assert.match(layer, /function passHoles(?:(?!\n\}\n)[^])*?querySelectorAll<HTMLElement>\(PASS_KEYS\)/);
});

await ok("1. a right-click that stays put opens the menu over the sandbox; the extra box and x/y/z are gone", () => {
  assert.match(float, /onContextMenu=\{\(e\) => \{ e\.preventDefault\(\); if \(!stayedPut\(rightAt\.current, e\)\) e\.stopPropagation\(\); \}\}/);
  assert.doesNotMatch(float, /<textarea[^>]*Anything else for the modeller/);
  assert.doesNotMatch(panel, /StretchHandle|data-mark3d-stretches/);
});

await ok("2. one note, many drawings: Shift+Enter starts the next note in the next colour", () => {
  assert.match(session, /nextNote\(\) \{/);
  assert.match(session, /private gatherInto\(shape: Shape\)/);
  assert.match(session, /else if \(this\.gatherInto\(shape\)\)/);
  assert.match(session, /words: this\.laying \? "" : this\.pendingWords/);
  assert.match(panel, /if \(e\.key !== "Enter" \|\| e\.nativeEvent\.isComposing\) return; e\.preventDefault\(\); if \(e\.shiftKey\) session\.nextNote\(\); else void sendNotes\(session\)/);
  assert.match(panel, /boxShadow: live \? `0 0 8px \$\{ink\}66/);
});

await ok("3. while typing, the notes stack upward out of the bar, each in its colour, over the page", () => {
  assert.match(panel, /function NoteStack\(/);
  assert.match(panel, /data-mark3d-note-stack=/);
  assert.match(panel, /bottom: window\.innerHeight - at\.top \+ 4/);
  assert.match(panel, /createPortal\(\s*<ol data-mark3d-note-stack/);
});

await ok("4. every right-click ends with Mark up, the crosshair and suggested controls to keep or drop", async () => {
  assert.ok(has("src/features/markup/menu.ts"), "menu.ts");
  globalThis.localStorage ??= (() => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; })();
  const menu = await import(pathToFileURL(path.join(root, "src/features/markup/menu.ts")).href);
  let marked = 0, picked = 0;
  const act = { markup: () => marked++, pick: () => picked++ };
  const first = menu.universalEntries([], act);
  const ids = first.filter((e) => e.id).map((e) => e.id);
  assert.deepEqual(ids.slice(0, 2), ["markup3.markup", "markup3.pick"]);
  first.find((e) => e.id === "markup3.markup").onSelect({});
  first.find((e) => e.id === "markup3.pick").onSelect({});
  assert.equal(marked + picked, 2);
  const sug = first.find((e) => e.id === "markup3.suggested");
  assert.ok(sug.children.length >= 3 && sug.children.length <= 6, "a short list");
  assert.ok(sug.children.every((c) => c.checked === false));
  sug.children[0].onSelect();
  const kept = menu.readKept();
  assert.deepEqual(kept, [menu.SUGGESTED[0].id]);
  const second = menu.universalEntries(kept, act);
  assert.ok(second.some((e) => e.id === `markup3.kept.${menu.SUGGESTED[0].id}`), "a kept control moves up into the menu");
  second.find((e) => e.id === "markup3.suggested").children[0].onSelect();
  assert.deepEqual(menu.readKept(), [], "unticked, it is dropped again");
  assert.match(read("src/features/markup/index.ts"), /scope: "\*"[^]{0,120}universalEntries\(readKept\(\)/);
});

await ok("5. the coordinator's Iterations key reaches the model's prompt (works while marking a model)", () => {
  assert.match(float, /useIterations\.subscribe\(\(st, was\) => \{ if \(st\.at !== was\.at\) setIters\(st\.n\); \}\)/);
});

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

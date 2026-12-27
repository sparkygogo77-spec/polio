// 🔀 STARTSWAP: one button swaps the chat panes for the start cards (newest at the bottom), each coloured as its pane; the
// model as its mark; the line without "working of"; panes on a very dark shade of their icon's colour; one shared hover
// box in place of the browser's black-on-white tooltip. No server: Node 24 runs the import-free .ts directly, and the
// drawing is checked in its source. Run: node tests/startswap.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startCardsOf, preparedWords, modelKind, modelWords } from "../src/features/agents/queue/queue.ts";
import { paneFill, PANE_DEEP, rgbOf, contrast } from "../src/features/agents/panel/paneFill.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
let n = 0; const ok = (name, fn) => { fn(); n++; console.log(`ok ${n} ${name}`); };

ok("1. start cards: prepared only, once each, oldest first so the newest is at the bottom", () => {
  const chats = [
    { id: "local_w", code: "WORK", state: "work", sentAt: 50 },
    { id: "pending:NEW", state: "work", sentAt: 300 },
    { id: "pending:OLD", state: "work", sentAt: 100 },
    { id: "pending:OLD", state: "work", sentAt: 400 },
    { id: "pending:DONE", state: "done", sentAt: 200 },
    { id: "pending:MID", state: "work", begun: 200 },
  ];
  assert.deepEqual(startCardsOf(chats).map((x) => x.id), ["pending:OLD", "pending:MID", "pending:NEW"]);
  // no times: the order they were written in (written later = newer = lower)
  assert.deepEqual(startCardsOf([{ id: "pending:A", state: "work" }, { id: "pending:B", state: "work" }]).map((x) => x.id), ["pending:A", "pending:B"]);
});

ok("1. one button in the queue line swaps every column's panes for its start cards, and back", () => {
  const line = src("src/features/agents/queue/QueueLine.tsx"), am = src("src/features/agents/AgentsManager.tsx");
  assert.match(line, /data-queue-swap=""[^]{0,200}?aria-pressed=\{swap\}[^]{0,200}?setStartSwap\(!swap\)/);
  assert.match(am, /const startSwap = useStartSwap\(\);/);
  assert.match(am, /\{!startSwap \? null : isDocked \? <PanelGuard id="start"><StartPage feed=\{feed\}[^]{0,80}?\/><\/PanelGuard> : <StartCards chats=\{\[\.\.\.col\.panes, \.\.\.col\.foot\]\} \/>\}/);
  assert.match(am, /\(startSwap \? \[\] : steadyPanes\(/);
});

ok("2. no working count; the model is its mark, its words on the hover", () => {
  const line = src("src/features/agents/queue/QueueLine.tsx");
  assert.equal(preparedWords(7), "7 prepared");
  assert.doesNotMatch(line, /queueWords\(|workingOf\(|slotsNow/);
  assert.doesNotMatch(line, /\{modelCode\(x\.model/);
  assert.match(line, /<ModelIcon kind=\{modelKind\(OPUS\)\}/); // every card goes through Neon for Opus
  assert.equal(modelKind("Sonnet 5.5"), "sonnet"); assert.equal(modelKind("Opus 5.5"), "opus"); assert.equal(modelKind("Fable 5.2"), "fable"); assert.equal(modelKind("gpt"), "other");
  assert.equal(modelWords("Sonnet 5.5", "medium"), "Sonnet 5.5 · medium effort");
  const icons = src("src/features/agents/icons/index.tsx");
  assert.match(icons, /export function ModelIcon/);
});

/* 🟡 GOLDTEXT: no fill or edge in the chat's colour; its code word wears it, on the one dark ground. */
ok("2-3. boxes and cards wear their chat's colour on its code word, on the one dark ground", () => {
  const line = src("src/features/agents/queue/QueueLine.tsx");
  assert.match(line, /const tone = useChatColour\(x\)[^]{0,120}?return \{ tone, ground: paneFill\(null, PANE_DEEP\) \}/);
  assert.match(line, /data-start-card=\{code\}[^]{0,300}?background: ground, border: "1px solid rgba\(255,255,255,\.22\)"/);
  assert.match(line, /data-queue-box=\{code\}[^]{0,300}?background: ground, border: "1px solid rgba\(255,255,255,\.22\)"/);
  assert.match(line, /data-queue-code="" style=\{\{ color: tone/);
});

/* 🔤 PANELFONT (J, 10 Dec): the ground is the dark opposite of the name's colour, so the name pops on it. */
ok("3. a pane's ground is the very dark opposite of its name's colour (not its kit's)", () => {
  const am = src("src/features/agents/AgentsManager.tsx");
  assert.match(am, /fill=\{oppositeDark\(headLook\.color \?\? own\)\}/);
  assert.doesNotMatch(am, /fill=\{paneFill\(kitTone\)\}/);
  for (const c of ["#4fb2ff", "#ff6b9a", "#ffd23f", "#5dff9c", "#9b6bff"]) {
    const deep = rgbOf(paneFill(c, PANE_DEEP).replace(/^rgb\((\d+), (\d+), (\d+)\)$/, (_, r, g, b) => "#" + [r, g, b].map((v) => Number(v).toString(16).padStart(2, "0")).join("")));
    const mid = rgbOf(paneFill(c).replace(/^rgb\((\d+), (\d+), (\d+)\)$/, (_, r, g, b) => "#" + [r, g, b].map((v) => Number(v).toString(16).padStart(2, "0")).join("")));
    assert.ok(Math.max(...deep) <= Math.max(...mid), `${c} deeper than before`);
    assert.ok(Math.max(...deep) < 80, `${c} very dark: ${deep}`);
    assert.ok(contrast([255, 255, 255], deep) >= 4.5, `${c} words read`);
    const [r, g, b] = rgbOf(c); const [dr, dg, db] = deep;
    const top = Math.max(r, g, b), dtop = Math.max(dr, dg, db);
    assert.ok((top === r ? dr : top === g ? dg : db) === dtop, `${c} keeps its hue`);
  }
  assert.equal(paneFill("#4fb2ff"), paneFill("#4fb2ff", 0.5), "the default is unchanged");
});

ok("4. one shared hover box in the look of the part it opens from, no browser tooltip where applied", () => {
  const tip = src("src/features/agents/queue/InfoTip.tsx");
  assert.match(tip, /export function lookOf/);
  assert.match(tip, /background: shown\.ground/);
  assert.match(tip, /createPortal/);
  for (const p of ["src/features/agents/queue/QueueLine.tsx", "src/features/agents/coordpanel/TopEdge.tsx", "src/features/agents/coordpanel/LineQueue.tsx"]) {
    const s = src(p);
    assert.match(s, /<InfoTip /, `${p} uses the shared box`);
    assert.doesNotMatch(s, /\stitle=\{|\stitle="/, `${p} has no browser tooltip left`);
  }
});

console.log(`${n} passed`);

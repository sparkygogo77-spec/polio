#!/usr/bin/env node
// Covers: src/features/models/float/modelVersionNav.ts, src/features/models/float/RateDrawer.tsx,
//         src/features/sandrounds/RoundUi.tsx, src/core/ui/slider.tsx, src/features/agents/AgentsManager.tsx
/**
 * 🧹 WAVE22 builder UI notes:
 *   1. the Sandrounds bar puts itself away (× / Rounds tab) and stands aside while another model view is picked
 *   2. every Builder slider hands its drag on at most once a frame, flushing on release and keys
 *   3. versions are found model first, then version, and early versions keep their ratings
 *   4. one press opens a chat pane whole
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { familyOf, groupByModel, pickFamily, ratingsOf, stepVersion, versionText } from "../src/features/models/float/modelVersionNav.ts";

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log(`ok - ${name}`); };

/* ------------------------------------------------------------------ 3. model-first versions (pure) */
check("familyOf reads the model and its version from names and files", () => {
  assert.deepEqual(familyOf("mammoth_v4.glb"), { id: "mammoth", version: 4 });
  assert.deepEqual(familyOf("Mammoth v2"), { id: "mammoth", version: 2 });
  assert.deepEqual(familyOf("neon_gun_1911_v3.glb"), { id: "1911", version: 3 });
  assert.deepEqual(familyOf("neon_gun_m16a2_v2.glb"), { id: "m16a2", version: 2 });
  assert.deepEqual(familyOf("C:/Users/Josh/Documents/LanternLive/models/mammothv5.glb"), { id: "mammoth", version: 5 });
  assert.deepEqual(familyOf("http://127.0.0.1:47821/projects/model?project=lanterns&path=models%2Fneon_gun_1911_v1.glb"), { id: "1911", version: 1 });
  assert.equal(familyOf("mammoth").version, null);
  assert.equal(familyOf("desert_eagle_take2").id, "desert-eagle");
  assert.equal(familyOf("desert_eagle_take2").version, 2);
});

const rounds = [
  /* newest first, as the drawer lists them: a combined round mixes the mammoth and the 1911 */
  { round: "combo-3", key: "A", label: "A", name: "mammoth_v5", url: "/projects/model?project=lanterns&path=mammoth_v5.glb", current: true },
  { round: "combo-3", key: "B", label: "B", name: "neon_gun_1911_v3", url: "/projects/model?project=lanterns&path=neon_gun_1911_v3.glb" },
  { round: "mammoth-2", key: "C", label: "C", name: "mammoth_v4", url: "/projects/model?project=lanterns&path=mammoth_v4.glb" },
  { round: "1911-2", key: "A", label: "A", name: "neon_gun_1911_v2", url: "/projects/model?project=lanterns&path=neon_gun_1911_v2.glb" },
  { round: "mammoth-1", key: "B", label: "B", name: "mammoth_v2", url: "/projects/model?project=lanterns&path=mammoth_v2.glb" },
  { round: "mammoth-1", key: "A", label: "A", name: "mammoth_v1", url: "/projects/model?project=lanterns&path=mammoth_v1.glb" },
  { round: "1911-1", key: "A", label: "A", name: "neon_gun_1911_v1", url: "/projects/model?project=lanterns&path=neon_gun_1911_v1.glb" },
];
const scores = { "mammoth-1:A": 6, "mammoth-1:B": 7, "1911-1:A": 9, "combo-3:A": 8 };
const scoreOf = (v) => scores[`${v.round}:${v.key}`];

check("groupByModel splits a combined round into its models, the one in view first", () => {
  const fams = groupByModel(rounds);
  assert.deepEqual(fams.map((f) => f.id), ["mammoth", "1911"]);
  assert.equal(fams[0].current, true);
  assert.equal(fams[0].label, "Mammoth");
  assert.deepEqual(fams[0].versions.map((x) => x.n), [5, 4, 2, 1]);
  assert.deepEqual(fams[1].versions.map((x) => x.n), [3, 2, 1]);
  /* nothing lost: every version is in exactly one model */
  assert.equal(fams.reduce((n, f) => n + f.versions.length, 0), rounds.length);
});

check("early versions keep their ratings (found by their own round and key)", () => {
  const [mammoth, m1911] = groupByModel(rounds);
  assert.deepEqual(ratingsOf(mammoth, scoreOf), [{ n: 5, score: 8 }, { n: 4, score: undefined }, { n: 2, score: 7 }, { n: 1, score: 6 }]);
  assert.deepEqual(ratingsOf(m1911, scoreOf).at(-1), { n: 1, score: 9 });
});

check("unnumbered takes are numbered by their place (oldest is v1)", () => {
  const fams = groupByModel([{ round: "r3", key: "A", name: "wolf" }, { round: "r2", key: "A", name: "wolf" }, { round: "r1", key: "A", name: "wolf" }]);
  assert.equal(fams.length, 1);
  assert.deepEqual(fams[0].versions.map((x) => `${x.v.round}:${x.n}`), ["r3:3", "r2:2", "r1:1"]);
});

check("pickFamily keeps J's pick, else the model in view", () => {
  const fams = groupByModel(rounds);
  assert.equal(pickFamily(fams, null).id, "mammoth");
  assert.equal(pickFamily(fams, "1911").id, "1911");
  assert.equal(pickFamily(fams, "gone").id, "mammoth");
  assert.equal(pickFamily([], null), null);
});

check("stepVersion walks one model's versions, wrapping", () => {
  const [mammoth] = groupByModel(rounds);
  assert.equal(stepVersion(mammoth, "combo-3:A", 1).round, "mammoth-2");
  assert.equal(stepVersion(mammoth, "mammoth-1:A", 1).round, "combo-3");
  assert.equal(stepVersion(mammoth, "combo-3:A", -1).key, "A");
  assert.equal(stepVersion(mammoth, "combo-3:A", -1).round, "mammoth-1");
  assert.equal(stepVersion(mammoth, null, 1).round, "combo-3");
});

check("versionText prefers the file, then the name, then the label", () => {
  assert.equal(versionText({ round: "r", key: "A", url: "/x?path=wolf_v2.glb", name: "Big boy", label: "A" }), "/x?path=wolf_v2.glb");
  assert.equal(versionText({ round: "r", key: "A", name: "wolf_v2", label: "A" }), "wolf_v2");
});

check("RateDrawer shows models first, then that model's versions", () => {
  const s = src("src/features/models/float/RateDrawer.tsx");
  assert.match(s, /from "\.\/modelVersionNav"/);
  assert.match(s, /groupByModel\(all\)/);
  assert.match(s, /data-rate-drawer-family=/);
  assert.match(s, /data-rate-drawer-ver="-1"/);
  assert.match(s, /shownVersions\(reveal \? mine : kept, older\)/);
  /* the rows still carry their round:key, so scores and older tests find them */
  assert.match(s, /data-rate-drawer-row=\{`\$\{v\.round\}:\$\{v\.key\}`\}/);
});

/* ------------------------------------------------------------------ 1. Sandrounds bar */
check("the Sandrounds bar can be put away and stands aside for another model view", () => {
  const s = src("src/features/sandrounds/RoundUi.tsx");
  assert.match(s, /data-sandrounds-hide=""/);
  assert.match(s, /data-sandrounds-unhide=""/);
  assert.match(s, /localStorage\?\.setItem\("sandrounds:hidden"/);
  assert.match(s, /useFloatModels\(\(s\) => \{ const on = s\.selected \?\? s\.focused; return !!mine && !!on && on !== mine/);
  assert.match(s, /hidden=\{away \|\| stowed\}/);
  /* its keys are left to the other view */
  assert.match(s, /keysTaken\(\) \|\| aside\.current\) return;/);
  /* its groups wrap instead of overlapping */
  assert.match(s, /flex min-w-0 flex-wrap items-center" style=\{\{ gap: 3, maxWidth: "100%" \}\} role="group" aria-label="Questions"/);
  /* the Options row stays on one line since e124da759, so the grid and the x keep their place in it (visual-qa-polish 6b); its chips scroll */
  assert.match(s, /data-sandrounds-option-row="" className="flex w-full min-w-0 flex-nowrap items-center"/);
  assert.match(s, /flex min-w-0 flex-1 flex-nowrap items-center" style=\{\{ gap: 3, \.\.\.\(handOn \? \{ display: "none" \} : null\) \}\} role="group" aria-label="Options"/);
  assert.match(s, /data-sandrounds-chips=\{items\.length\} className="flex min-w-0 shrink items-center" style=\{\{[^}]*overflowX: "auto"/);
});

/* ------------------------------------------------------------------ 2. slider */
check("the Slider coalesces drags to one change per frame and flushes on commit", () => {
  const s = src("src/core/ui/slider.tsx");
  assert.match(s, /requestAnimationFrame\(\(\) => \{ raf\.current = 0; flush\(\); \}\)/);
  assert.match(s, /if \(!raf\.current\) raf\.current = requestAnimationFrame/);
  assert.match(s, /onValueCommit=\{\(v\) => \{\s*flush\(\);\s*onValueCommit\?\.\(v\);/);
  assert.match(s, /cancelAnimationFrame\(raf\.current\)/);
  assert.match(s, /React\.useEffect\(\(\) => \(\) => flush\(\), \[flush\]\)/);
  /* the thumb follows the hand at once while controlled */
  assert.match(s, /value=\{controlled \? live \?\? value : undefined\}/);
});

check("the Slider's frame gate: many moves in a frame reach the page once, with the newest value", () => {
  /* the same gate as slider.tsx, driven by a fake frame clock */
  const frames = [];
  const raf = (f) => { frames.push(f); return frames.length; };
  const heard = [];
  let pending = null, id = 0;
  const flush = () => { id = 0; const v = pending; pending = null; if (v) heard.push(v); };
  const move = (v) => { pending = v; if (!id) id = raf(() => { id = 0; flush(); }); };
  move([1]); move([2]); move([3]);
  assert.deepEqual(heard, []);
  frames.shift()();
  assert.deepEqual(heard, [[3]]);
  move([4]); flush(); /* the release flushes at once */
  assert.deepEqual(heard, [[3], [4]]);
});

/* ------------------------------------------------------------------ 4. chat pane */
check("one press opens a chat pane whole", () => {
  const s = src("src/features/agents/AgentsManager.tsx");
  /* the open chat box no longer waits on Words */
  assert.match(s, /\{full \? \(\s*<div data-chat-box="open"/);
  assert.doesNotMatch(s, /\{words && full \? \(/);
  /* the open feed gets an open pane's room */
  assert.match(s, /const OPEN_FEED_H = TERMINAL_H \* 3;/);
  assert.match(s, /maxHeight=\{OPEN_FEED_H\}/);
  /* the column scrolls the whole pane into view on the same press */
  assert.match(s, /scrollIntoView\?\.\(\{ block: "nearest", behavior: "smooth" \}\)/);
});

console.log(`\n${passed} checks passed`);

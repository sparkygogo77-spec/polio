#!/usr/bin/env node
/**
 * Targeted regression suite for the 6 live Builder Visual QA UI Polish fixes + Carbon P0/P1 root causes.
 *
 * Run directly (no flags required):
 *   node tests/visual-qa-polish.mjs
 */
import { register, stripTypeScriptTypes } from "node:module";
register("./lib/ts-resolve-hooks.mjs", import.meta.url);

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, "..");
const read = (rel) => readFileSync(path.join(REPO, rel), "utf8");

const {
  COLLAPSED_START_ROUTES,
  INSPECTOR_ROUTES,
  newsSpot,
  shouldAutoExpandNews,
} = await import("../src/features/whatsnew/corner.ts");
const { placePanel } = await import("../src/features/play/gunSettings/rules.ts");
const { handPanelSpot } = await import("../src/features/models/float/clear.ts");
const { buttonSlots, BUTTON_SIZE } = await import("../src/features/hub/sandui/holdRules.ts");
const {
  TALL_GRASS_CLEARANCE,
  anvilGridMidY,
  gunStageClearZone,
} = await import("../src/features/sandrounds/rules.ts");
const { GenWorld } = await import("../src/features/models/genWorld.ts");

let passed = 0;
let failed = 0;

function check(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ok   ${name}`);
  } catch (err) {
    failed += 1;
    console.error(` FAIL  ${name} — ${err?.message ?? err}`);
  }
}

const overlaps = (a, b) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

console.log("Builder Live Visual QA Polish — regression suite\n");

/* ========================================================================== */
/* 1. What's New drawer occlusion on /anatomy, /oc-map, /home                 */
/* ========================================================================== */
check("1a. What's New starts collapsed on /anatomy, /oc-map, /home, and workspace inspector tabs", () => {
  assert.ok(INSPECTOR_ROUTES.test("/anatomy") && INSPECTOR_ROUTES.test("/oc-map"));
  assert.ok(COLLAPSED_START_ROUTES.test("/home") && COLLAPSED_START_ROUTES.test("/anatomy"));
  assert.equal(shouldAutoExpandNews("/anatomy", null, false, false), false);
  assert.equal(shouldAutoExpandNews("/oc-map", null, false, false), false);
  assert.equal(shouldAutoExpandNews("/home", null, false, false), false);
  assert.equal(shouldAutoExpandNews("/builder", "/anatomy", false, false), false);
  assert.equal(shouldAutoExpandNews("/builder", "/oc-map", false, false), false);
  assert.equal(shouldAutoExpandNews("/builder", null, false, true), false);
  assert.equal(shouldAutoExpandNews("/builder", null, false, false), true);
});

check("1b. newsSpot shifts compact pill strictly left of right-hand inspectors & clears legends", () => {
  const inspector = { left: 880, right: 1268, top: 74, bottom: 744 };
  const legend = { left: 420, right: 820, top: 716, bottom: 748 };
  const spot = newsSpot(1280, 760, 220, 36, [legend], [inspector]);
  const pill = {
    left: 1280 - spot.right - 220,
    right: 1280 - spot.right,
    top: 760 - spot.bottom - 36,
    bottom: 760 - spot.bottom,
  };
  assert.equal(overlaps(pill, inspector), false, `Pill ${JSON.stringify(pill)} overlapped inspector`);
  assert.ok(pill.right <= inspector.left, `Expected pill left of inspector, got ${JSON.stringify(pill)}`);
  assert.equal(overlaps(pill, legend), false, `Pill ${JSON.stringify(pill)} overlapped legend`);
});

check("1c. WhatsNew & MergeNews hide duplicate open summary pill and track anatomy/oc-map inspectors", () => {
  const cornerSrc = read("src/features/whatsnew/corner.ts");
  const wnSrc = read("src/features/whatsnew/WhatsNew.tsx");
  const mergeSrc = read("src/features/whatsnew/MergeNews.tsx");
  assert.match(cornerSrc, /\[data-anatomy-explainer\]/);
  assert.match(cornerSrc, /\[data-oc-inspector\]/);
  assert.match(cornerSrc, /\[data-oc-legend\]/);
  assert.match(wnSrc, /useWorkspacePages/);
  assert.match(wnSrc, /shouldFoldNewsNow/);
  assert.match(wnSrc, /\{!open && <Button/);
  assert.match(mergeSrc, /shouldFoldNewsNow/);
});

/* ========================================================================== */
/* 2. Play / Sandbox HUD overlaps (/home)                                     */
/* ========================================================================== */
check("2a. Gun settings clears the left vertical tool rail (including shifted 🐾 icon) and sights", () => {
  const spot = placePanel({ w: 1280, h: 800 }, [], [], { left: 96, top: 48 }, 32, false, 102);
  assert.ok(spot.left >= 110, `Expected spot.left >= 110 (clearing rail), got ${spot.left}`);
  assert.ok(spot.left + spot.width < 580, `Expected spot clear of center sights, got right=${spot.left + spot.width}`);

  const panelSrc = read("src/features/play/gunSettings/GunSettingsPanel.tsx");
  const rulesSrc = read("src/features/play/gunSettings/rules.ts");
  assert.match(panelSrc, /HOME\s*=\s*\{\s*left:\s*96/);
  assert.match(rulesSrc, /\[data-sandbox-panels\]/);
});

check("2b. HandPanel stays clear of RateCorner & PlayHotbar on both wide (1280px) and narrow (640px) layouts", () => {
  const rateWide = { left: 860, right: 1268, top: 8, bottom: 40 };
  const hotbarWide = { left: 440, right: 840, top: 724, bottom: 788 };
  const wideSpot = handPanelSpot({ w: 1280, h: 800 }, { w: 260, h: 280, minH: 120 }, [rateWide], hotbarWide, 780, { right: 12, top: 52 });
  const wideRect = { left: 1280 - wideSpot.right - 260, right: 1280 - wideSpot.right, top: wideSpot.top, bottom: wideSpot.top + Math.min(280, wideSpot.room ?? 280) };
  assert.equal(overlaps(wideRect, rateWide), false, `Wide HandPanel overlapped RateCorner: ${JSON.stringify(wideRect)}`);
  assert.equal(overlaps(wideRect, hotbarWide), false, `Wide HandPanel overlapped PlayHotbar: ${JSON.stringify(wideRect)}`);

  const rateNarrow = { left: 180, right: 628, top: 8, bottom: 46 };
  const hotbarNarrow = { left: 120, right: 520, top: 620, bottom: 684 };
  const narrowSpot = handPanelSpot({ w: 640, h: 700 }, { w: 240, h: 260, minH: 120 }, [rateNarrow], hotbarNarrow, 680, { right: 12, top: 20 });
  assert.ok(narrowSpot.top >= rateNarrow.bottom + 8, `Expected narrow HandPanel below RateCorner (${rateNarrow.bottom + 8}), got ${narrowSpot.top}`);
  assert.ok(narrowSpot.top + (narrowSpot.room ?? 260) <= hotbarNarrow.top, `Expected narrow HandPanel above PlayHotbar (${hotbarNarrow.top}), got ${narrowSpot.top + (narrowSpot.room ?? 260)}`);

  const tightSpot = handPanelSpot({ w: 640, h: 420 }, { w: 240, h: 360, minH: 120 }, [rateNarrow], { left: 120, right: 520, top: 340, bottom: 404 }, 410, { right: 12, top: 20 });
  assert.ok(tightSpot.top >= rateNarrow.bottom + 8);
  assert.ok(typeof tightSpot.room === "number" && tightSpot.top + tightSpot.room <= 340, `Tight HandPanel must clamp room above hotbar: ${JSON.stringify(tightSpot)}`);

  const floatSrc = read("src/features/models/float/FloatModels.tsx");
  const handSrc = read("src/features/play/HandPanel.tsx");
  assert.match(floatSrc, /--rate-corner-bottom/);
  assert.match(handSrc, /handPanelSpot/);
  assert.match(handSrc, /--rate-corner-bottom/);
});

check("2c. Floating ⭐ Doom badge clears PlayHotbar (slot 3) while keeping 2-arg backward compatibility", () => {
  const doom = { id: "builtin-doom", label: "Doom", icon: "⭐", docked: false, edge: "free", x: 0.5, y: 0.4 };
  const box = { w: 1620, h: 1068 };
  const base = buttonSlots([doom], box).visible.find((x) => x.b.id === doom.id)?.pos;
  assert.deepEqual(base, { left: 790, top: box.h * 0.4 - BUTTON_SIZE / 2, edge: "free", docked: false });

  const hotbarOverDoom = { left: 660, right: 980, top: 390, bottom: 468 };
  const shifted = buttonSlots([doom], box, [hotbarOverDoom]).visible.find((x) => x.b.id === doom.id)?.pos;
  assert.ok(shifted, "Expected shifted Doom slot");
  const badgeBox = { left: shifted.left - 8, right: shifted.left + BUTTON_SIZE + 8, top: shifted.top, bottom: shifted.top + BUTTON_SIZE + 18 };
  assert.equal(overlaps(badgeBox, hotbarOverDoom), false, `Doom badge ${JSON.stringify(badgeBox)} still overlaps hotbar`);

  const sandUiSrc = read("src/features/hub/sandui/SandUi.tsx");
  const playBarSrc = read("src/features/play/PlayBar.tsx");
  const viewBarSrc = read("src/features/models/ViewBar.tsx");
  assert.match(sandUiSrc, /\[data-play-hotbar\]/);
  assert.match(playBarSrc, /\[data-sandui-placed\]/);
  assert.match(playBarSrc, /\[data-sandui-launcher\]/);
  assert.match(playBarSrc, /\[data-anvil-bar\]/);
  assert.match(viewBarSrc, /setLauncher\(false\)/);
});

check("2d. Crater Simulator collapsible headers are full-width block rows & Weapon Wound Shape uses 3-col grid", () => {
  const labsSrc = read("src/features/play/SandboxLabs.tsx");
  assert.match(labsSrc, /data-lab-section=\{name\}\s+className="w-full/);
  assert.match(labsSrc, /data-lab-group=\{name\}[^>]*className="[^"]*\bw-full\b/);
  assert.match(labsSrc, /"UI & Studio"/);
  assert.match(labsSrc, /"Exports"/);

  const physSrc = read("src/features/play/ModPhysicsPanel.tsx");
  assert.match(physSrc, /grid-cols-3/);
  assert.match(physSrc, /rateCornerFor\(host\)\?\.querySelectorAll\(RATE_CARDS\)/);
  assert.match(read("src/features/models/float/clear.ts"), /matches\("\[data-rate-corner\]"\)/);
});

/* ========================================================================== */
/* 3. Human Anatomy 3D (/anatomy)                                             */
/* ========================================================================== */
check("3. Anatomy top region preset bar uses justify-start + dynamic wrap/scroll & non-overlapping drawers", () => {
  const src = read("src/features/anatomy/AnatomyPage.tsx");
  const presetIdx = src.indexOf("data-anatomy-presets");
  assert.ok(presetIdx > 0, "Missing data-anatomy-presets marker");
  const presetChunk = src.slice(presetIdx, presetIdx + 360);
  assert.match(presetChunk, /justify-start/);
  assert.doesNotMatch(presetChunk, /justify-center/);
  assert.match(presetChunk, /overflow-x-auto/);
  assert.match(presetChunk, /flex-wrap/);
  assert.match(src, /new ResizeObserver/);
  const usesFlexNonOverlap = /flex-col/.test(src) && /shrink-0/.test(src) && /min-h-0 flex-1/.test(src);
  assert.ok(/top:\s*drawerTop/.test(src) || usesFlexNonOverlap, "Drawers must sit below top header via drawerTop or flex-col layout");
  assert.match(src, /data-anatomy-legend=/);
  assert.match(src, /pb-8/);
});

/* ========================================================================== */
/* 4. Orange County 3D Map (/oc-map) & Left Workspace Tab Rail                */
/* ========================================================================== */
check("4a. OC Map removes duplicate ResizeObserver, adds WebGL recovery, spaces weather metrics & avoids title truncation", () => {
  const pageSrc = read("src/features/ocmap/OcMapPage.tsx");
  const sceneSrc = read("src/features/ocmap/scene.ts");
  assert.doesNotMatch(pageSrc, /new ResizeObserver/, "OcMapPage.tsx must not attach a duplicate ResizeObserver");
  assert.match(pageSrc, /onContextLost/);
  assert.match(pageSrc, /data-oc-context-lost/);
  assert.match(pageSrc, /data-oc-inspector=/);
  assert.match(pageSrc, /data-oc-legend=/);
  assert.match(pageSrc, /data-oc-weather-metrics=/);
  assert.match(pageSrc, /gap-x-2/);
  assert.match(pageSrc, /data-oc-drawer-title=""/);
  const titleLine = pageSrc.split("\n").find((l) => l.includes("data-oc-drawer-title")) ?? "";
  assert.doesNotMatch(titleLine, /\btruncate\b/, "OC Map drawer header must not truncate title");

  assert.match(sceneSrc, /webglcontextlost/);
  assert.match(sceneSrc, /webglcontextrestored/);
  assert.match(sceneSrc, /this\.renderer\.render\(this\.scene,\s*this\.camera\)/);
  assert.match(sceneSrc, /clamp\([^,]+verticalExaggeration,\s*0\.5,\s*6\.0\)/);
});

check("4b. Left workspace vertical tab rail scrolls cleanly with top/bottom indicators & scrollIntoView", () => {
  const src = read("src/features/agents/pages/PagesHost.tsx");
  assert.match(src, /data-workspace-tabs-scroll="up"/);
  assert.match(src, /data-workspace-tabs-scroll="down"/);
  assert.match(src, /scrollIntoView/);
  assert.match(src, /overscrollBehavior:\s*"contain"/);
  assert.match(src, /width:\s*34/);
});

/* ========================================================================== */
/* 5. Learning Studio (/learn)                                                */
/* ========================================================================== */
check("5. Learning Studio moves LIVE 3D badge into top preview bar above SVG & strips local GLB prefix", () => {
  const src = read("src/features/learning/LearningHubPage.tsx");
  assert.match(src, /\.ls-preview-bar\s*\{/);
  const liveCardIdx = src.indexOf('className="ls-live-card"');
  assert.ok(liveCardIdx > 0, "Missing .ls-live-card");
  const liveCardChunk = src.slice(liveCardIdx, liveCardIdx + 1200);
  const barPos = liveCardChunk.indexOf("data-ls-preview-bar");
  const wrapPos = liveCardChunk.indexOf('className="ls-preview-wrap"');
  assert.ok(barPos > 0 && wrapPos > barPos, "Expected data-ls-preview-bar above .ls-preview-wrap");
  assert.doesNotMatch(liveCardChunk.slice(wrapPos), /ls-overlay-top/, "Live card SVG must not overlay badges on top of artwork");
  assert.match(src, /<text x="48" y="48" fill="#fcd34d">FAULT TRACE<\/text>/);
  assert.match(src, /<text x="18" y="34">5&apos; → 3&apos; STRAND<\/text>/);
  assert.match(src, /replace\(\/\^\.\*\\\/LanternLive\\\/\/i,\s*""\)/);
});

/* ========================================================================== */
/* 6. Models Here titles, Rounds close alignment & Staged Gun grass clearance */
/* ========================================================================== */
check("6a. Models Here & SceneHead avoid mid-word 4-line wrapping (break-normal + truncate)", () => {
  const bpSrc = read("src/features/hub/BehaviourPane.tsx");
  const headSrc = read("src/features/creatures/SceneHead.tsx");
  const drawerSrc = read("src/features/models/float/RateDrawer.tsx");
  assert.match(bpSrc, /\[data-scene-name\]\]:break-normal/);
  assert.match(bpSrc, /\[data-scene-name\]\]:truncate/);
  assert.doesNotMatch(bpSrc, /\[data-scene-name\]\]:\[overflow-wrap:anywhere\]/);
  assert.match(headSrc, /break-normal truncate/);
  assert.match(drawerSrc, /break-normal truncate/);
});

check("6b. Rounds bar keeps × close button inline inside non-wrapping option row", () => {
  const src = read("src/features/sandrounds/RoundUi.tsx");
  const rowStart = src.indexOf('data-sandrounds-option-row=""');
  assert.ok(rowStart > 0, "Missing data-sandrounds-option-row");
  const rowChunk = src.slice(rowStart, rowStart + 3800);
  assert.match(rowChunk.slice(0, 120), /flex-nowrap/);
  const namePos = rowChunk.indexOf("data-sandrounds-name");
  const gridPos = rowChunk.indexOf("data-sandrounds-grid");
  const closePos = rowChunk.indexOf("data-sandrounds-close");
  const rowEndPos = rowChunk.indexOf("</div>");
  assert.ok(namePos > 0 && gridPos > namePos && closePos > gridPos && closePos < rowEndPos,
    "Expected name, grid button, and × close button inline inside the same non-wrapping option row");
});

check("6c. Staged gun round rules clear tall grass & GenWorld.setFoliageClearZones clears & restores foliage", () => {
  assert.ok(TALL_GRASS_CLEARANCE >= 1.8, `Expected tall grass clearance >= 1.8, got ${TALL_GRASS_CLEARANCE}`);
  const midFlat = anvilGridMidY(65, 2, 0.5, 64);
  const midSlope = anvilGridMidY(65, 2, 0.5, 66);
  assert.ok(midFlat - 0.5 >= 65.75, `Flat floor too low: ${midFlat}`);
  assert.ok(midSlope - 0.5 >= 66 + TALL_GRASS_CLEARANCE, `Sloped floor (${midSlope - 0.5}) fails to clear adjacent tall grass`);

  const zone = gunStageClearZone(0, 0, 5, 0.78);
  assert.ok(zone.minX < -3.5 && zone.maxX > 3.5 && zone.minZ <= -2.5 && zone.maxZ >= 4.5);

  const gen = new GenWorld("land", 5);
  gen.radius = 1;
  gen.follow(1, 1, true);
  const countInZone = (z) => {
    let n = 0;
    for (const chunk of gen.group.children) {
      for (const child of chunk.children) {
        if (child.name !== "gen_plants" && child.name !== "gen_flowers") continue;
        for (let i = 0; i < child.count; i++) {
          const e = child.instanceMatrix.array;
          const x = e[i * 16 + 12], zz = e[i * 16 + 14];
          if (x >= z.minX && x <= z.maxX && zz >= z.minZ && zz <= z.maxZ) n++;
        }
      }
    }
    return n;
  };
  const testZone = { minX: -12, maxX: 12, minZ: -12, maxZ: 12 };
  const before = countInZone(testZone);
  assert.ok(before > 0, `Expected plants inside ${JSON.stringify(testZone)} before clearing, found ${before}`);

  gen.setFoliageClearZones([testZone]);
  const during = countInZone(testZone);
  assert.equal(during, 0, `Expected 0 plants inside foliage clear zone, found ${during}`);

  gen.setFoliageClearZones([]);
  const after = countInZone(testZone);
  assert.equal(after, before, `Expected plants restored after clearing foliage zone (${after} vs ${before})`);
  gen.dispose();

  const standSrc = read("src/features/sandrounds/stand.ts");
  assert.match(standSrc, /anvilGridMidY/);
  assert.match(standSrc, /gunStageClearZone/);
  assert.match(standSrc, /setFoliageClearZones/);
  assert.match(standSrc, /restoreStageProps/);
});

/* ========================================================================== */
/* 7. Review fixes: one rebuild, clear backdrop, Doom, Charge, icons, labels  */
/* ========================================================================== */
const THREE = await import("three");
const { RoundStand } = await import("../src/features/sandrounds/stand.ts");
/* guests.ts brings the whole settings page with it, so its one small function is read out of it and run as it is */
const FAR_DRAW = 60;
const cullFar = new Function("ModelStage", `${stripTypeScriptTypes(read("src/features/models/stage/guests.ts").match(/export (function cullFar\([\s\S]*?\n\})/)[1])}\nreturn cullFar;`)({ FAR_DRAW });
const { iconCols, iconWindow, inStageBackdrop } = await import("../src/features/sandrounds/rules.ts");
const { declutterLabels } = await import("../src/features/ocmap/declutter.ts");
const { rateSpot } = await import("../src/features/models/float/clear.ts");

/** A stage with a real land, a villager, his hut and one guest: what a gun round is staged in. */
function gunStage() {
  const scene = new THREE.Scene(), gen = new GenWorld("land", 5);
  gen.radius = 1; gen.follow(1, 1, true); scene.add(gen.group);
  let drops = 0;
  const drop = gen.drop.bind(gen);
  gen.drop = (o) => { drops++; return drop(o); };
  const obj = (x, z) => { const o = new THREE.Group(); o.position.set(x, 1, z); scene.add(o); return o; };
  const person = obj(3, -15), guestRoot = obj(-4, -12), plank = new THREE.Mesh();
  plank.name = "gen_blocks"; plank.userData.house = true; gen.group.add(plank);
  const guest = { root: guestRoot, base: guestRoot.position, radius: 1 };
  const anvil = { state: "lying", now: null, shelf: [], rise: 0, turn: new THREE.Quaternion(), top: new THREE.Vector3(0, 1, 0), group: new THREE.Group(), holder: new THREE.Group(), forge: { finish() {}, letView() {}, solids: () => [] }, lift() {}, leave() {}, async show() {}, bring() {}, clear() {} };
  const st = { scene, camera: new THREE.PerspectiveCamera(), anvil, anvilOf: () => anvil, controls: { target: new THREE.Vector3(), update() {}, enabled: true, maxDistance: 10 }, renderer: { domElement: { clientWidth: 1200, clientHeight: 800 } },
    sun: { dress() {}, stale: false }, guests: [guest], farHidden: new Set(), person: null, world: { person, base: new THREE.Vector3() }, gen, flyer: null, wakeFights() {}, groundAt: () => 0, setFollow() {}, land() {}, dirty: false, disposed: false, paused: false };
  const r = new RoundStand(st);
  /* the round as `open` leaves it, without fetching files */
  r.id = "guns"; r.cells = [..."ABC"].map((key) => ({ item: { key, name: key, url: "" }, box: new THREE.Group(), inner: new THREE.Group(), root: null, shot: null, fresh: [], shape: {}, size: new THREE.Vector3(), spot: new THREE.Vector3(), at: new THREE.Vector3(), k: 1 }));
  r.key = "A"; r.view = "one";
  return { st, r, gen, person, guest, plank, drops: () => drops };
}

check("7a. Stepping A -> B -> C builds the land under the guns once, not twice a press", () => {
  const { r, gen, drops } = gunStage();
  r.show("A", "grid");
  const first = drops();
  assert.ok(first >= 1 && first <= 4, `Expected 1 to 4 chunks built again for the first grid, got ${first}`);
  r.show("B", "one"); r.show("C", "one"); r.show("A", "one"); r.show("A", "grid");
  assert.equal(drops(), first, "The same footprint must not build a chunk again");
  gen.setFoliageClearZones([{ minX: -3, maxX: 3, minZ: -3, maxZ: 3 }]);
  assert.ok(drops() > first, "Another footprint does");
  gen.dispose();
});

check("7b. Villager, his hut and guests leave the backdrop, stay out while they wander, and all come back", () => {
  const { st, r, gen, person, guest, plank } = gunStage();
  const seen = () => [person.visible, guest.root.visible, plank.visible];
  r.show("A", "grid");
  assert.deepEqual(seen(), [false, false, false]);
  st.farHidden.add(guest); cullFar.call(st);
  assert.equal(guest.root.visible, false, "cullFar must not show a guest the round put away");
  st.farHidden.clear();
  person.position.set(0, 1, 40); r.step(0.3);
  assert.equal(person.visible, true, "Clear of the view he is shown again");
  person.position.set(5, 1, -18); r.step(0.3);
  assert.equal(person.visible, false, "Wandering in behind the guns hides him");
  st.flyer = { on: true }; r.step(0.016);
  assert.deepEqual(seen(), [true, true, true], "Walking about in Play has nobody unseen and no unseen wall");
  st.flyer = null; r.step(0.016);
  assert.deepEqual(seen(), [false, false, false]);
  r.show("B", "one"); r.step(0.016);
  assert.deepEqual(seen(), [true, true, true]);
  r.show("A", "grid"); r.close();
  assert.deepEqual(seen(), [true, true, true]);
  assert.ok(![person, guest.root, plank].some((o) => "stageHidden" in o.userData));
  assert.ok(inStageBackdrop(3, -19) && inStageBackdrop(16, -19) && !inStageBackdrop(0, 12));
  gen.dispose();
});

check("7c. The dark-metal rim is in the grid's own materials (no lamp added) and its shader hooks still exist in three", () => {
  const src = read("src/features/sandrounds/stand.ts");
  assert.match(src, /rimmed\(l, rim\)/);
  assert.doesNotMatch(src, /new THREE\.\w*Light\(/, "A lamp would light the land and make every shader compile again");
  const frag = THREE.ShaderLib.standard.fragmentShader;
  for (const hook of ["#include <common>", "#include <opaque_fragment>", "vViewPosition"]) assert.ok(frag.includes(hook), hook);
});

check("7d. Loose placed buttons (Doom) wait while a round is out; docked ones stay", () => {
  const src = read("src/features/models/float/FloatModels.tsx");
  const css = src.match(/const ROUND_HIDES_BADGES_CSS = `([^`]+)`/)?.[1] ?? "";
  assert.ok(css.includes('[data-sandrounds]:is([data-view="grid"],[data-view="one"])'));
  assert.match(css, /visibility:hidden!important;pointer-events:none!important/);
  for (const edge of ["left", "right", "bottom"]) assert.ok(css.includes(`[data-edge="${edge}"]`));
  assert.match(src, /<style>\{ROUNDS_OVER_BADGES_CSS \+ ROUND_HIDES_BADGES_CSS\}/);
});

check("7e. Charge stands under the rating corner, which never looks at Charge", () => {
  const pane = read("src/features/models/hub/pane/charge.tsx"), src = read("src/features/models/float/FloatModels.tsx");
  assert.ok(pane.includes('"max(72px, var(--rate-corner-bottom, 0px))"') && /top: LAB_TOP/.test(pane));
  const corner = src.slice(src.indexOf("function RateCorner("), src.indexOf("data-rate-corner="));
  assert.doesNotMatch(corner, /\[data-charge-pane\]/);
  assert.equal(rateSpot([], { left: 0, right: 1280, top: 0, bottom: 760 }, 8).top, 40);
});

check("7f. 213 round icons: only the rows in view are drawn, and every one can be reached", () => {
  const n = 213, h = 340, g = iconCols(n, 396, h), pitch = g.size + 4, rows = Math.ceil(n / g.cols), met = new Set();
  let most = 0;
  for (let top = 0; top <= rows * pitch - 4 - h + pitch; top += 7) {
    const w = iconWindow(n, g.cols, pitch, top, h);
    most = Math.max(most, w.to - w.from);
    for (let i = w.from; i < w.to; i++) met.add(i);
    const a = Math.floor(top / pitch) * g.cols, b = Math.min(n, Math.ceil((top + h) / pitch) * g.cols);
    if (a < n - h / pitch * g.cols) assert.ok(w.from <= a && w.to >= b, `Row in view not drawn at ${top}: ${JSON.stringify(w)}`);
  }
  assert.equal(met.size, n);
  assert.ok(g.size >= 32 && most <= 130, `Expected at most 130 of ${n} drawn, got ${most}`);
  assert.deepEqual(iconWindow(5, 5, 48, 0, 340), { rows: 1, first: 0, from: 0, to: 5 });
  assert.deepEqual([iconWindow(3, 9, 36, 900, 340).from, iconWindow(0, 9, 36, 0, 340).to], [0, 0], "Filtered down while scrolled");
  const src = read("src/features/sandrounds/Board.tsx");
  for (const hook of ["data-sandrounds-icons-find", "data-sandrounds-icons-title", "iconWindow(", "React.memo("]) assert.ok(src.includes(hook), hook);
});

check("7g. OC map names: none lies on another or is cut at the side, the selected one always shows, no blinking", () => {
  const box = (x, y, rank, more = {}) => ({ x, y, w: 120, h: 40, rank, distance: 50, shown: true, ...more });
  assert.deepEqual(declutterLabels([box(300, 100, 3000), box(340, 110, 5689), box(600, 100, 10)], 1000), [false, true, true]);
  assert.deepEqual(declutterLabels([box(300, 100, 9000), box(310, 100, 0, { keep: true })], 1000), [false, true]);
  assert.deepEqual(declutterLabels([box(50, 100, 9), box(980, 100, 9), box(10, 300, 0, { keep: true })], 1000), [false, false, true]);
  const near = (shown) => declutterLabels([box(300, 100, 9), box(425, 100, 1, { shown })], 1000)[1];
  assert.deepEqual([near(true), near(false)], [true, false], "One already shown keeps its place where a new one would wait");
  assert.match(read("src/features/ocmap/scene.ts"), /this\.declutterPills\(\)/);
});

check("7h. The workspace tab rail keeps one padding, so tabs do not jump while it scrolls", () => {
  const src = read("src/features/agents/pages/PagesHost.tsx");
  assert.match(src, /padding: "8px 3px", scrollPaddingBlock: 22/);
  assert.doesNotMatch(src, /padding: `\$\{railScroll/);
});

check("8a. Arrival cancels pending grid loads and restores the backdrop even with no actors", () => {
  const { st, r, gen, person, guest, plank } = gunStage();
  st.moveOnPurpose = () => {};
  r.show("A", "grid");
  const before = r.ver;
  void r.arrive([]);
  assert.equal(r.id, "arrival");
  assert.ok(r.ver > before);
  for (const o of [person, guest.root, plank]) assert.ok(o.visible && !o.userData.stageHidden);
  assert.equal(gen.foliageClearZones.length, 0);
  assert.equal(r.rim.value, 0);
  r.dispose(); gen.dispose();
});

check("8b. A bad ground sample cannot send the grid and camera to infinity", () => {
  for (const y of [null, NaN, Infinity, -Infinity]) {
    assert.equal(anvilGridMidY(65, 2, 0.5, y), anvilGridMidY(65, 2, 0.5));
  }
});

check("8c. Hand controls clear a second card after moving down, and stay reachable on short screens", () => {
  const rate = { left: 260, right: 628, top: 40, bottom: 140 };
  const charge = { ...rate, top: 160, bottom: 210 };
  const base = { right: 12, top: 52 };
  const stacked = handPanelSpot({ w: 640, h: 500 }, { w: 240, h: 90 }, [rate, charge], null, 500, base);
  assert.ok(stacked.top >= 218);
  const short = handPanelSpot({ w: 640, h: 320 }, { w: 240, h: 260, minH: 210 }, [], { left: 100, right: 540, top: 248, bottom: 312 }, 320, base);
  assert.ok(short.top + short.room <= 240);
});

check("8d. Corrupt saved shortcut positions stay on screen and the whole label clears the hotbar", () => {
  const box = { w: 800, h: 500 };
  for (const x of [NaN, undefined, null, Infinity]) {
    const { pos } = buttonSlots([{ x, y: x }], box).visible[0];
    assert.ok(pos.left >= 0 && pos.left <= 760 && pos.top >= 0 && pos.top <= 460);
  }
  const bar = { left: 250, right: 550, top: 400, bottom: 480 };
  const { pos } = buttonSlots([{ x: 230 / 800, y: 420 / 500 }], box, [bar]).visible[0];
  assert.ok(pos.left + BUTTON_SIZE + 30 <= bar.left || pos.top + BUTTON_SIZE + 18 <= bar.top);
});

check("8e. Learning GLB tooltip uses the same relative path as its label, including Windows separators", () => {
  const src = read("src/features/learning/LearningHubPage.tsx");
  assert.doesNotMatch(src, /title=\{mod\.glbPath\}/);
  assert.match(src, /title=\{glbLabel\}/);
  assert.match(src, /GLB: \{glbLabel\}/);
  assert.ok(src.includes('replaceAll("\\\\", "/")'));
  assert.match(src, /copyTextSafe\(mod.glbPath\)/);
});

const { rateCornerFor, RATE_CARDS } = await import("../src/features/models/float/clear.ts");
check("8f. Each sandbox measures its own toolbar and drawer without the full-height comparison overlay", () => {
  const corner = { matches: s => s === "[data-rate-corner]" };
  const host = sibling => ({ closest: s => s === "[data-float-model]" ? { nextElementSibling: sibling } : null });
  assert.equal(rateCornerFor(host(corner)), corner);
  assert.equal(rateCornerFor(host({ matches: () => false })), null);
  assert.equal(rateCornerFor(host(null)), null);
  assert.equal(RATE_CARDS, ":scope > :not([data-round-diff-overlay])");
  const hand = read("src/features/play/HandPanel.tsx");
  assert.match(hand, /rateCornerFor\(me\)/);
  assert.match(hand, /root\.querySelector<HTMLElement>\("\[data-play-hotbar\]"\)/);
  assert.match(hand, /overflowY: fitAt\?\.room != null \? "auto"/);
  assert.match(read("src/features/models/float/FloatModels.tsx"), /drawnBoxes\(me\.current, RATE_CARDS\)/);
});

check("8g. Escape clears the filter, then closes the icon board without changing the underlying round", () => {
  const board = read("src/features/sandrounds/Board.tsx");
  const handler = board.match(/data-sandrounds-icons=.*?onKeyDown=\{(.+?)\} style=/)?.[1];
  assert.ok(handler);
  const actions = [];
  const key = new Function("find", "setFind", "onClose", "return " + handler);
  for (const find of ["gun", ""]) {
    key(find, s => actions.push(s), () => actions.push("close"))({
      key: "Escape", stopPropagation() { actions.push("stop"); }, preventDefault() {},
    });
  }
  assert.deepEqual(actions, ["stop", "", "stop", "close"]);
  const ui = read("src/features/sandrounds/RoundUi.tsx");
  assert.match(ui, /<IconGrid onClose=\{\(\) => setIcons\(false\)\}/);
  assert.match(ui, /if \(!open \|\| pic \|\| icons\) return;/);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);

#!/usr/bin/env node
/**
 * Targeted regression suite for the 6 live Builder Visual QA UI Polish fixes + Carbon P0/P1 root causes.
 *
 * Run directly (no flags required):
 *   node tests/visual-qa-polish.mjs
 */
import { register } from "node:module";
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
  assert.match(physSrc, /\[data-rate-corner\]/);
});

/* ========================================================================== */
/* 3. Human Anatomy 3D (/anatomy)                                             */
/* ========================================================================== */
check("3. Anatomy top region preset bar uses justify-start + dynamic wrap/scroll & drawerTop", () => {
  const src = read("src/features/anatomy/AnatomyPage.tsx");
  const presetIdx = src.indexOf("data-anatomy-presets");
  assert.ok(presetIdx > 0, "Missing data-anatomy-presets marker");
  const presetChunk = src.slice(presetIdx, presetIdx + 360);
  assert.match(presetChunk, /justify-start/);
  assert.doesNotMatch(presetChunk, /justify-center/);
  assert.match(presetChunk, /overflow-x-auto/);
  assert.match(presetChunk, /flex-wrap/);
  assert.match(src, /new ResizeObserver/);
  assert.match(src, /top:\s*drawerTop/);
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

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);

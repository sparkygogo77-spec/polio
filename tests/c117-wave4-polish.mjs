// node --import ./tests/lib/ts-resolve.mjs tests/c117-wave4-polish.mjs
// Covers: C117 Wave 4 — Play RMB mob part-wheel suppression, attachmentHighlight (Muzzle/Comp & Upper Receiver), 1911 ADS default size, What's New & Gun Panel clearance
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { JSDOM } from "jsdom";
import { consumeAimMenu, aimMenuActive } from "../src/features/play/adsInput.ts";
import { attachmentHighlight } from "../src/features/models/anvil/gunParts.ts";
import { defaultAdsSize } from "../src/features/play/adsViewmodelRules.ts";

// 1. Slow/retargeted contextmenu after aiming & firing while aiming still suppressed until next gesture
{
  const dom = new JSDOM("<canvas id='c'></canvas>");
  const canvas = dom.window.document.getElementById("c");
  const guard = consumeAimMenu(canvas);
  assert.ok(guard);
  // Left click (firing) while aiming must NOT clear the aim guard
  canvas.dispatchEvent(new dom.window.MouseEvent("pointerdown", { button: 0, bubbles: true }));
  assert.equal(aimMenuActive(dom.window), true, "left-click while aiming keeps RMB wheel suppressed");
  guard.release();
  // Even after release, delayed contextmenu from mob/part release is still suppressed
  const ctx = new dom.window.MouseEvent("contextmenu", { button: 2, cancelable: true, bubbles: true });
  canvas.dispatchEvent(ctx);
  assert.equal(ctx.defaultPrevented, true, "delayed contextmenu after RMB release suppressed");
  guard.clear();
}

// 2. attachmentHighlight skips hidden flash/hammer and picks visible muzzle/barrel & receiver/slide
{
  const root = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial();
  const make = (name) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat); m.name = name; return m; };
  const flash = make("g_flash");
  const barrel = make("g_barrel");
  const hammer = make("g_hammer_1");
  const slide = make("g_slide");
  const receiver = make("g_upper_receiver");
  root.add(flash, barrel, hammer, slide, receiver);

  const muzzlePick = attachmentHighlight(root, "Muzzle / Comp");
  assert.equal(muzzlePick?.name, "g_barrel", "Muzzle / Comp skips flash and highlights barrel");

  const upperPick = attachmentHighlight(root, "Upper Receiver");
  assert.equal(upperPick?.name, "g_upper_receiver", "Upper Receiver picks upper receiver, never hammer");

  const rootSlideOnly = new THREE.Group();
  rootSlideOnly.add(make("g_hammer_1"), make("g_slide"));
  assert.equal(attachmentHighlight(rootSlideOnly, "Upper Receiver")?.name, "g_slide", "Upper Receiver falls back to slide over hammer");
}

// 3. 1911 & B23R default ADS size multipliers
{
  assert.equal(defaultAdsSize("1911 · A · Big blocks"), 0.6);
  assert.equal(defaultAdsSize("gun_b23r_helium_high_v2.glb"), 0.72);
  assert.equal(defaultAdsSize("BO2 AN-94"), 1);
}

// 4. sandboxMenu stops aimed mob/part contextmenu before picking
{
  const src = readFileSync(new URL("../src/features/hub/sandui/sandboxMenu.ts", import.meta.url), "utf8");
  assert.ok(src.includes("aimed = true") && src.includes("aimed || aimMenuActive(win)"), "sandboxMenu suppresses aimed release across all targets");
}

console.log("ok  C117 Wave 4 mob RMB wheel suppression, attachmentHighlight (Muzzle/Comp & Upper Receiver), 1911 ADS default size");

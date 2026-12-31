// node --import ./tests/lib/ts-resolve.mjs tests/c117-ads-3p-rmb.mjs
// Covers: C117 Wave 1B — RMB ADS contextmenu suppression, DSR-50 ScopeLens gating, AN-94/DSR-50 defaults, PlayBar radial-wheel ignore, Doom ADS hide
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { consumeAimMenu } from "../src/features/play/adsInput.ts";
import { AN94, DSR50, rifleDefaults } from "../src/features/play/rifleDefaults.ts";
import { defaultsFor } from "../src/features/play/ballistics.ts";
import { throughScope } from "../src/features/models/held/scope.ts";
import { GunState } from "../src/features/play/gunRules.ts";

// 1. RMB ADS suppresses contextmenu once on canvas and cleans up
{
  const dom = new JSDOM("<canvas id='c'></canvas>");
  const canvas = dom.window.document.getElementById("c");
  const guard = consumeAimMenu(canvas);
  assert.ok(guard);
  const ev = new dom.window.MouseEvent("contextmenu", { button: 2, cancelable: true, bubbles: true });
  let bubbled = false;
  dom.window.addEventListener("contextmenu", () => { bubbled = true; });
  canvas.dispatchEvent(ev);
  assert.equal(ev.defaultPrevented, true, "RMB contextmenu prevented after ADS");
  assert.equal(bubbled, false, "propagation stopped immediately");
  guard.clear();
}

// 2. AN-94 & DSR-50 realistic defaults + chamber-included capacity
{
  assert.equal(AN94.test("exp_s56low_opuslow_gun_an94_v2.glb"), true);
  assert.equal(DSR50.test("helium_high_gun_dsr50_v1.glb"), true);
  assert.deepEqual(rifleDefaults("BO2 AN-94"), { rounds: 30, rate: 600 });
  assert.deepEqual(rifleDefaults("BO2 DSR-50"), { rounds: 5, rate: 60 });
  const an = defaultsFor("BO2 AN-94");
  assert.equal(an.mode, "Burst");
  assert.equal(an.burstCount, 2);
  assert.equal(an.bulletMm, 5.45);
  assert.equal(an.rpm, 600);
  const g = new GunState({ includesChamber: true, magazine: 30, reserve: 90, damage: 30, damage_min: 20, falloff_start_blocks: 20, falloff_end_blocks: 60, headshot_x: 2, sound_range_blocks: 40, rpm_max: 600 });
  assert.equal(g.loaded, 30);
}

// 3. DSR-50 ScopeLens triggers only when scoped & aimed >= 0.85
{
  assert.equal(throughScope("helium_high_gun_dsr50_v1", 0.9, 0, true), true);
  assert.equal(throughScope("helium_high_gun_dsr50_v1", 0.5, 0, true), false);
  assert.equal(throughScope("BO2 AN-94", 1.0, 0, true), false);
  assert.equal(throughScope("helium_high_gun_dsr50_v1", 1.0, 0.5, true), false);
}

// 4. The hotbar ignores radial wheel & review.css hides floating Doom shortcut in Void/ADS
{
  const bar = readFileSync(new URL("../src/features/play/PlayBar.tsx", import.meta.url), "utf8");
  assert.ok(bar.includes("[data-small-wheel]"), "PlayHotbar ignores radial context wheel");
  const css = readFileSync(new URL("../src/features/play/review.css", import.meta.url), "utf8");
  assert.ok(css.includes("builtin-doom") && css.includes("data-gun-ads"), "review.css hides Doom shortcut in Void & ADS");
}

console.log("ok  C117 Wave 1B ADS RMB suppression, DSR-50 ScopeLens, AN-94/DSR-50 defaults, PlayBar & Doom ADS hide");

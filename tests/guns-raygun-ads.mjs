// Covers: src/features/play/adsViewmodelRules.ts, src/features/play/craterSim.ts, src/features/play/woundRules.ts,
//         src/features/play/AdsViewmodelPanel.tsx, src/features/models/float/FloatModels.tsx
// WAVE21 (J, 21 Dec 2026): sight editor, Ray Gun splash craters, Ray Gun leg/arm wounds, floating attachment labels.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  sightPresets, normalizeSight, sightAlignment, mergeSightSpecs, swapSightKind, sightPicture, parseSightStore,
  defaultSightFor, adsPresets, FRONT_STYLES, spreadAttachmentPulls, layoutPartLabels,
} from "../src/features/play/adsViewmodelRules.ts";
import { computeRayGunSplash, craterPlan, FRAGILE_SURFACES } from "../src/features/play/craterSim.ts";
import { resolveRayGunImpact, RAYGUN_BODY_MAX } from "../src/features/play/woundRules.ts";

let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log("ok", name); };

/* ── 1. Sights ── */
check("every front style is supported", () => {
  assert.deepEqual([...FRONT_STYLES].sort(), ["fiber_u_notch", "ghost_ring", "holo_reticle", "post", "reflex_frame", "ring_crosshair", "tritium_3dot"]);
  for (const style of FRONT_STYLES) assert.equal(normalizeSight({ front: { style } }).front.style, style);
});
check("presets are on the barrel line (+X), dead centre", () => {
  for (const [id, s] of Object.entries(sightPresets)) {
    const a = sightAlignment(s);
    assert.ok(a.onAxis, id);
    assert.ok(a.direction.x > 0.9999, id);
    const pic = sightPicture(s);
    assert.ok(Math.abs(pic.aim.x - pic.centre.x) < 1e-9 && Math.abs(pic.aim.y - pic.centre.y) < 1e-9, id);
  }
});
check("ray gun true inline: ring crosshair + U brackets centred on the same point", () => {
  const s = sightPresets.raygun_inline;
  assert.equal(s.front.style, "ring_crosshair");
  assert.equal(s.rear.style, "u_bracket");
  assert.equal(s.elevation, 0); assert.equal(s.windage, 0);
  const pic = sightPicture(s, 200);
  const ring = pic.shapes.find(x => x.role === "front_ring");
  assert.ok(ring && ring.cx === 100 && ring.cy === 100);
  const rear = pic.shapes.filter(x => x.role === "rear" && x.type === "rect");
  assert.ok(rear.length >= 2);
  const left = rear[0], right = rear[1];
  assert.ok(Math.abs((left.x + left.w + right.x) / 2 - 100) < 1e-9, "notch centred");
  assert.equal(defaultSightFor.raygun_pap, "raygun_inline");
  assert.ok(sightAlignment({ ...s, elevation: 0.5 }).offAxisDeg > 0.5, "a raised front is reported off axis");
});
check("desert eagle tactical glows (3-dot, not boring)", () => {
  const s = sightPresets.deagle_tactical;
  assert.equal(s.front.style, "tritium_3dot");
  assert.ok(s.glow.intensity >= 0.8);
  const dots = sightPicture(s).shapes.filter(x => x.type === "circle" && x.glow);
  assert.equal(dots.length, 3);
  assert.equal(defaultSightFor.deagle, "deagle_tactical");
});
check("normalize clamps garbage", () => {
  const s = normalizeSight({ front: { style: "laser_sword", width: 99 }, elevation: -40, glow: { color: "red", intensity: 7 } });
  assert.equal(s.front.style, "post"); assert.equal(s.front.width, 2); assert.equal(s.elevation, -1);
  assert.equal(s.glow.color, "#7cff6b"); assert.equal(s.glow.intensity, 1);
});
check("merge: optic over irons, co-witnessed on one line", () => {
  const m = mergeSightSpecs(sightPresets.deagle_tactical, sightPresets.reflex_red);
  assert.equal(m.kind, "attachment");
  assert.deepEqual(m.mergedFrom, ["deagle_tactical", "reflex_red"]);
  assert.equal(m.cowitness.front.style, "tritium_3dot");
  assert.ok(sightAlignment(m).onAxis);
  // An iron passed as the "attachment" is swapped into an optic first.
  const m2 = mergeSightSpecs(sightPresets.m1911_post, sightPresets.ghost_ring);
  assert.equal(m2.kind, "attachment");
  assert.ok(["reflex_frame", "holo_reticle"].includes(m2.front.style));
});
check("swap: iron <-> attachment round trip", () => {
  const optic = swapSightKind(sightPresets.raygun_inline);
  assert.equal(optic.kind, "attachment"); assert.equal(optic.front.style, "holo_reticle");
  const back = swapSightKind(optic);
  assert.equal(back.kind, "iron"); assert.equal(back.front.style, "ring_crosshair");
  assert.equal(back.glow.color, sightPresets.raygun_inline.glow.color);
});
check("storage parse survives junk and keeps valid entries", () => {
  assert.deepEqual(parseSightStore("{nope"), { custom: [], worn: {} });
  const st = parseSightStore(JSON.stringify({ custom: [{ id: "x", front: { style: "ghost_ring" } }, 5], worn: { deagle: "x", nope: "y" } }));
  assert.equal(st.custom.length, 1); assert.equal(st.custom[0].front.style, "ghost_ring");
  assert.deepEqual(st.worn, { deagle: "x" });
  assert.deepEqual(Object.keys(adsPresets).length, 9, "existing gun presets untouched");
});

/* ── 2. Ray Gun splash craters ── */
check("ray gun clears only the fragile top skin, scorches solid ground shallowly", () => {
  const blocks = [];
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) {
    blocks.push({ at: [x, -1, z], kind: "stone" }, { at: [x, 0, z], kind: "dirt" });
    blocks.push({ at: [x, 1, z], kind: (x + z) % 3 === 0 ? "snow_layer" : (x + z) % 3 === 1 ? "foliage" : "grass_tuft" });
  }
  blocks.push({ at: [0, 3, 0], kind: "thin_glass" }, { at: [3, 2, 3], kind: "glass_pane" }, { at: [5, 1, 0], kind: "foliage" });
  const s = computeRayGunSplash([0, 1, 0], 3, blocks);
  assert.ok(s.cleared.length > 10);
  for (const b of s.cleared) assert.ok(FRAGILE_SURFACES.includes(b.kind), b.kind);
  assert.ok(!s.cleared.some(b => b.kind === "stone" || b.kind === "dirt"), "solid ground is never removed");
  assert.ok(s.cleared.some(b => b.kind === "thin_glass"), "thin glass near the centre goes");
  assert.ok(!s.cleared.some(b => b.kind === "glass_pane" && b.at[0] === 3), "far glass stays");
  assert.ok(!s.cleared.some(b => b.at[0] === 5), "out of radius stays");
  assert.ok(s.maxDepth <= 1, "shallow scorch, not a quarry");
  assert.ok(s.scorched.length > 0);
  // Compare: a grenade crater of the same radius digs real blocks.
  assert.ok(craterPlan([0, 0, 0], { radius: 3, depth: 2, rim: true, layers: true, debris: 0 }).cells.length > s.cleared.length);
  assert.ok(s.pushRadius >= 0.75 && s.pushRadius <= 1.6, "tight push zone");
  assert.ok(s.pushImpulse > 10, "powerful push");
});
check("a fragile block under a solid one is protected", () => {
  const s = computeRayGunSplash([0, 0, 0], 3, [{ at: [0, 0, 0], kind: "snow_layer" }, { at: [0, 1, 0], kind: "stone" }]);
  assert.equal(s.cleared.length, 0);
});

/* ── 3. Ray Gun wounds ── */
const dir = [1, 0, 0];
const crowd = [
  { id: "z1", kind: "zombie", at: [10.2, 0, 0] }, { id: "v1", kind: "villager", at: [10, 0, 0.3] },
  { id: "z2", kind: "zombie", at: [9.6, 0, -0.4] }, { id: "v2", kind: "villager", at: [10.8, 0, 0.7] },
  { id: "far", kind: "zombie", at: [20, 0, 0] },
];
check("splash: legs off zombies (crawl) and villagers (die of leg loss)", () => {
  const r = resolveRayGunImpact({ mode: "splash", origin: [10, 0, 0], bulletDir: dir, mobs: crowd, splashRadius: 3, seed: 7 });
  assert.equal(r.mode, "splash");
  assert.ok(r.affected.length >= 3);
  assert.ok(!r.affected.some(a => a.id === "far"), "small zone");
  const z = r.affected.find(a => a.id === "z1"), v = r.affected.find(a => a.id === "v1");
  assert.deepEqual([z.legsSevered, z.state, z.alive], [true, "crawling", true]);
  assert.deepEqual([v.legsSevered, v.state, v.alive], [true, "fatal_leg_loss", false]);
  assert.ok(z.detached.some(d => d.part === "left_leg") && z.detached.some(d => d.part === "right_leg"));
  for (const a of r.affected) assert.ok(a.strength <= 1 && a.strength >= 0.3);
  const edge = r.affected.find(a => a.id === "v2");
  assert.ok(!edge || edge.strength < r.affected[0].strength, "hurts most at the centre");
});
check("body: fewer mobs than splash, blasted back along the bullet, arms fly forward and apart", () => {
  const splash = resolveRayGunImpact({ mode: "splash", origin: [10, 0, 0], bulletDir: dir, mobs: crowd, splashRadius: 3, seed: 7 });
  for (const seed of [1, 2, 3, 42, 999]) {
    const r = resolveRayGunImpact({ mode: "body", origin: [0, 1, 0], bulletDir: dir, bulletSpeed: 60, mobs: crowd, targetId: "v1", seed });
    assert.ok(r.affected.length >= 1 && r.affected.length <= RAYGUN_BODY_MAX);
    assert.ok(r.affected.length < splash.affected.length);
    const t = r.affected[0];
    assert.equal(t.id, "v1");
    assert.ok(t.knockbackImpulse[0] > 0, "pushed along the bullet");
    assert.ok(t.knockbackImpulse[1] > 0, "sent flying");
    assert.ok(t.armsSevered);
    const arms = t.detached.filter(d => d.part === "left_arm" || d.part === "right_arm");
    assert.equal(arms.length, 2);
    for (const a of arms) {
      assert.ok(a.velocity[0] > 0, "momentum: dot(velocity, bullet) > 0");
      assert.ok(Math.hypot(...a.spin) > 0, "spins");
    }
    const [l, rr] = arms, nl = Math.hypot(...l.velocity), nr = Math.hypot(...rr.velocity);
    const cos = (l.velocity[0] * rr.velocity[0] + l.velocity[1] * rr.velocity[1] + l.velocity[2] * rr.velocity[2]) / (nl * nr);
    assert.ok(cos < 0.995, "disconnected directions");
    assert.ok(l.velocity[2] * rr.velocity[2] < 0, "arms split to opposite sides");
  }
  const a = resolveRayGunImpact({ mode: "body", origin: [0, 1, 0], bulletDir: dir, mobs: crowd, targetId: "z1", seed: 5 });
  const b = resolveRayGunImpact({ mode: "body", origin: [0, 1, 0], bulletDir: dir, mobs: crowd, targetId: "z1", seed: 5 });
  assert.deepEqual(a, b, "seeded: replays match");
  assert.equal(a.affected[0].state, "blasted"); assert.equal(a.affected[0].alive, true);
  const c = resolveRayGunImpact({ mode: "body", origin: [0, 1, 0], bulletDir: dir, mobs: crowd, targetId: "z1", seed: 6 });
  assert.notDeepEqual(a.affected[0].detached, c.affected[0].detached, "random per shot");
  // Shooting along -Z: arms still go with the bullet.
  const d = resolveRayGunImpact({ mode: "body", origin: [0, 0, 5], bulletDir: [0, 0, -1], mobs: [{ id: "q", kind: "zombie", at: [0, 0, 0] }], seed: 3 });
  for (const arm of d.affected[0].detached) assert.ok(arm.velocity[2] < 0);
});

/* ── 4. Floating attachments ── */
check("float separation: wider, no two parts crowd", () => {
  const pulls = [[0, -0.29, 0], [0, 0.27, 0], [0, 0.27, 0], [0.18, 0.06, 0], [0.18, 0.06, 0], [0, 0, 0]];
  const out = spreadAttachmentPulls(pulls);
  const mean = out.reduce((s, p) => s + Math.hypot(...p), 0) / out.length;
  for (let i = 0; i < out.length; i++) for (let j = 0; j < i; j++)
    assert.ok(Math.hypot(out[i][0] - out[j][0], out[i][1] - out[j][1], out[i][2] - out[j][2]) >= 0.3 * mean, `${i}-${j}`);
  assert.ok(Math.hypot(...out[0]) > Math.hypot(...pulls[0]), "further apart than before");
});
check("labels never overlap", () => {
  const laid = layoutPartLabels([{ name: "mag", x: 100, y: 100 }, { name: "sight", x: 105, y: 102 }, { name: "barrel", x: 110, y: 98 }]);
  for (let i = 0; i < laid.length; i++) for (let j = 0; j < i; j++)
    assert.ok(Math.abs(laid[i].y - laid[j].y) >= 20 || Math.abs(laid[i].x - laid[j].x) >= 90);
});
check("UI wiring: editor and labels are rendered", () => {
  const panel = readFileSync(new URL("../src/features/play/AdsViewmodelPanel.tsx", import.meta.url), "utf8");
  for (const s of ["<SightEditor", "SIGHT_STORAGE_KEY", "localStorage.setItem", "mergeSightSpecs", "swapSightKind", "sightPicture", "<Slider"]) assert.ok(panel.includes(s), s);
  const float = readFileSync(new URL("../src/features/models/float/FloatModels.tsx", import.meta.url), "utf8");
  for (const s of ["<AttachmentLabels", "data-float-attach-label", "Labels: always", "spreadAttachmentPulls", "layoutPartLabels"]) assert.ok(float.includes(s), s);
});

console.log(`\nguns-raygun-ads: ${passed} checks passed`);

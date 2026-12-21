// Weapon-local centimetres. +X forward, +Y up, +Z right.
export type Box = { min: readonly [number, number, number]; max: readonly [number, number, number] };

function box(start: number, end: number, bottom: number, top: number, radius: number, z = 0): Box {
  return { min: [start, bottom, z - radius], max: [end, top, z + radius] };
}

// Approximate fitting envelopes. Renderers can substitute measured bounds.
function preset(label: string, scale: number, yAnchor: number, fov: number,
  length: number, width: number, magX: number, magDepth: number, supportX: number) {
  return {
    label, scale, yAnchor, fov, minClearance: 0.6,
    parts: {
      receiver: box(0, length, -3, 3, width),
      magazine: box(magX, magX + 5, -magDepth, -2, width * 0.75),
      grip: box(1, 7, -13, -2, 1.8),
    },
    hand: box(supportX - 4, supportX + 4, -9, 0, 3, -3),
  };
}

export const adsPresets = {
  m1911: preset("M1911", 2.1, -0.09, 58, 21, 1.6, 1, 14, 8),
  deagle: preset("Desert Eagle", 2, -0.11, 56, 27, 2, 2, 15, 9),
  mp5: preset("MP5", 1.87, -0.08, 54, 42, 2.4, 14, 21, 24),
  ak74u: preset("AK-74U", 1.79, -0.1, 52, 48, 2.6, 16, 22, 25),
  m16: preset("M16", 1.74, -0.07, 50, 64, 2.3, 17, 20, 31),
  awm: preset("AWM", 1.55, -0.04, 24, 80, 3, 18, 14, 35),
  olympia: preset("Olympia", 1.72, -0.12, 60, 72, 2.5, 8, 5, 30),
  raygun_pap: preset("Ray Gun PaP", 1.91, -0.14, 59, 33, 4, 3, 15, 14),
  wunderwaffe: preset("Wunderwaffe", 1.63, -0.13, 55, 60, 5, 14, 17, 28),
};
export type Gun = keyof typeof adsPresets;

const unit = (v: number) => Number.isNaN(v) ? 0 : Math.max(0, Math.min(1, v));
function ease(blend: number) {
  const t = unit(blend);
  return t * t * (3 - 2 * t);
}

// Scale around the rear sight. Anchors are normalized screen coordinates, positive up.
export function solveAdsViewmodel(gun: Gun, blend: number, hipFov = 80) {
  const p = adsPresets[gun];
  const t = ease(blend);
  return {
    scale: 1 - t + p.scale * t,
    xAnchor: 0.38 * (1 - t),
    yAnchor: -0.51 * (1 - t) + p.yAnchor * t,
    fov: hipFov * (1 - t) + Math.min(hipFov, p.fov) * t,
  };
}

function displaced(hand: Box, push: number): Box {
  const move = ([x, y, z]: Box["min"]): Box["min"] => [x, y - push, z - push * 0.8];
  return { min: move(hand.min), max: move(hand.max) };
}

function gap(a: Box, b: Box) {
  const axis = (i: 0 | 1 | 2) => Math.max(0, a.min[i] - b.max[i], b.min[i] - a.max[i]);
  return Math.hypot(axis(0), axis(1), axis(2));
}

// Ease back toward the resting pose, but enforce separation immediately.
// Each correction passes one box's lower or outer face permanently. Recheck
// earlier boxes in case pushing past the receiver entered the magazine.
export function resolveLeftHandOffset(hand: Box, parts: readonly Box[], minClearance = 0.6,
  previousPush = 0, deltaSeconds = 1 / 60) {
  let push = Math.max(0, previousPush) * Math.exp(-12 * Math.max(0, deltaSeconds));
  let resolved = displaced(hand, push);
  const margin = Math.max(0, minClearance) + 1e-7;
  for (let pass = 0; pass < parts.length; pass++) {
    const hit = parts.find(part => gap(resolved, part) < margin - 5e-8);
    if (!hit) break;
    push = Math.min(hand.max[1] - hit.min[1] + margin, (hand.max[2] - hit.min[2] + margin) / 0.8);
    resolved = displaced(hand, push);
  }
  return {
    push, offset: { x: 0, y: -push, z: -0.8 * push }, hand: resolved,
    clearance: Math.min(...parts.map(part => gap(resolved, part))),
  };
}

// Apply once at the common pivot, or reuse the same transform for separate rigs.
export function sampleCoupledBreathing(seconds: number, blend: number, amplitude = 0.35) {
  const phase = seconds * Math.PI / 2;
  const strength = amplitude * (1 - 0.75 * ease(blend));
  const pose = { phase, y: strength * Math.sin(phase), z: strength * 0.4 * Math.cos(phase) };
  return { gun: pose, rightArm: pose, leftHand: pose };
}

// Feed normalized samples from one reload. Reset previous to 0 only when a
// new reload is accepted. Repeated trigger presses cannot rewind the bar.
export function stepReloadBar(previous: number, sample: number) {
  const progress = Math.max(unit(previous), unit(sample));
  const stage = progress >= 1 ? "ready" : progress >= 0.78 ? "rack" : progress >= 0.32 ? "insert" : "mag_out";
  return { progress, stage } as const;
}

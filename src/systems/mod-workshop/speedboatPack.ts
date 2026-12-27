/**
 * Universal Modification Workshop — 18 ft speedboat pack (plain data, no Three.js, no Builder imports).
 * White runabout with navy sides and a red stripe, a simple V-shaped bottom and a V8 under the rear hatch.
 *
 * Option and slot ids are the exact ones boatPhysics.ts reads. That solver has no sliders, so this pack has none:
 * a slider that changes nothing would be a lie. Copy rule: `plainSummary` is what you feel, `tradeoff` is the catch.
 * For boats y = 0 is the waterline (not the ground) and z = 0 is roughly the middle of the hull.
 */
import type {
  BoatSlotId, MeshPrimitive, ModdableItemPack, ModOption, ModSlot, PartMeshDesc, SourcedNumber,
} from "./types.ts";

/* ---- Shape kit (local copy on purpose: packs may only import ./types.ts) ----
 * Metres. +Z = nose, +Y = up, +X = the car's left. Ground is y = 0; z = 0 is halfway between the axles.
 * Every position is a spot on the whole vehicle, not relative to its rig group. `size` is the full width/height/depth
 * before rotation (cylinders and cones stand along Y). `rotation` is radians in Three's default XYZ order.
 */
type V3 = readonly [number, number, number];
type Line = readonly (readonly [number, number])[];
type Group = PartMeshDesc["rigGroup"];
type Look = Partial<Omit<PartMeshDesc, "id" | "primitive" | "position" | "size" | "color" | "rigGroup">>;

const parts: PartMeshDesc[] = [];
const r4 = (n: number) => Math.round(n * 1e4) / 1e4 + 0;
const v3 = (v: V3): V3 => [r4(v[0]), r4(v[1]), r4(v[2])];
const SIDES = [[1, "left"], [-1, "right"]] as const;

function add(primitive: MeshPrimitive, id: string, rigGroup: Group, color: string, position: V3, size: V3, look: Look = {}) {
  parts.push({ id, primitive, rigGroup, color, position: v3(position), size: v3(size), ...look, ...(look.rotation ? { rotation: v3(look.rotation) } : {}) });
}
const box = add.bind(null, "box");
const cyl = add.bind(null, "cylinder");
const ball = add.bind(null, "sphere");
const cone = add.bind(null, "cone");

/** Height (or width) of a line drawn along the vehicle, at any point along it. */
function at(line: Line, z: number): number {
  let before = line[0];
  for (const point of line) {
    if (before && point[0] >= z) {
      const span = point[0] - before[0];
      return span <= 0 ? point[1] : before[1] + ((point[1] - before[1]) * (z - before[0])) / span;
    }
    before = point;
  }
  return before ? before[1] : 0;
}
const steps = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
const spans = (stops: readonly number[]) => stops.slice(1).map((b, i) => ({ a: stops[i] ?? b, b, i }));

/** Round pipe through a list of points, with a ball at each bend so corners look bent, not cut. */
function pipe(id: string, group: Group, color: string, dia: number, points: readonly V3[], look: Look = {}) {
  points.forEach((p, i) => {
    const q = points[i + 1];
    if (i > 0 && q) ball(`${id}-bend${i}`, group, color, p, [dia, dia, dia], look);
    if (!q) return;
    const d: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    const len = Math.hypot(...d);
    cyl(`${id}-run${i}`, group, color, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], [dia, len, dia], { ...look, rotation: [Math.atan2(d[2], d[1]), 0, -Math.asin(d[0] / len)] });
  });
}

/* ---- Hull: straight panels between a few measured lines ---- */
const WHITE = "#f5f7fa";
const NAVY = "#14284f";
const RED = "#d42a2a";
const SHELL: Look = { transparentShell: true, metalness: 0.15, roughness: 0.25 };
const STERN = -2.6;
const BOW = 2.75;
const KEEL: Line = [[STERN, -0.38], [0.8, -0.38], [1.2, -0.35], [1.55, -0.275], [1.85, -0.165], [2.15, -0.005], [2.42, 0.19], [2.65, 0.4], [BOW, 0.52]];
const CHINE_Y: Line = [[STERN, -0.03], [0.4, -0.03], [1, 0], [1.55, 0.075], [2, 0.19], [2.42, 0.36], [BOW, 0.55]];
const CHINE_X: Line = [[STERN, 1], [0.2, 1.01], [0.6, 0.97], [1, 0.89], [1.4, 0.76], [1.7, 0.63], [2, 0.47], [2.3, 0.29], [2.54, 0.14], [BOW, 0.02]];
const RAIL_Y: Line = [[STERN, 0.58], [0, 0.63], [1.5, 0.73], [BOW, 0.86]];
const RAIL_X: Line = [[STERN, 1.08], [0.2, 1.12], [0.6, 1.1], [1, 1.035], [1.4, 0.92], [1.7, 0.8], [2, 0.645], [2.3, 0.45], [2.54, 0.25], [BOW, 0.045]];
const STATIONS = [STERN, -1.7, -0.75, 0.2, 0.6, 0.8, 1, 1.2, 1.4, 1.55, 1.7, 1.85, 2, 2.15, 2.3, 2.42, 2.54, 2.65, BOW];

/** A flat panel laid on four corner points: p/q run along the boat on one edge, r/s on the other. */
function panel(id: string, group: Group, color: string, p: V3, q: V3, r: V3, s: V3, thick: number, look: Look = {}) {
  const mid = (m: V3, n: V3): V3 => [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2, (m[2] + n[2]) / 2];
  const minus = (m: V3, n: V3): V3 => [m[0] - n[0], m[1] - n[1], m[2] - n[2]];
  const cross = (m: V3, n: V3): V3 => [m[1] * n[2] - m[2] * n[1], m[2] * n[0] - m[0] * n[2], m[0] * n[1] - m[1] * n[0]];
  const unit = (m: V3): V3 => { const l = Math.hypot(...m); return [m[0] / l, m[1] / l, m[2] / l]; };
  const along = minus(mid(q, s), mid(p, r));
  const over = minus(mid(r, s), mid(p, q));
  const z = unit(along);
  const y = unit(cross(z, over));
  const x = cross(y, z);
  const width = Math.abs(over[0] * x[0] + over[1] * x[1] + over[2] * x[2]);
  box(id, group, color, mid(mid(p, q), mid(r, s)), [width + 0.02, thick, Math.hypot(...along) + 0.024], { ...look, rotation: [Math.atan2(-z[1], z[2]), Math.asin(Math.max(-1, Math.min(1, z[0]))), Math.atan2(-y[0], x[0])] });
}

for (const { a, b, i } of spans(STATIONS)) {
  const z = (a + b) / 2;
  const slope = (line: Line) => at(line, b) - at(line, a);
  const [railY, railX] = [at(RAIL_Y, z), at(RAIL_X, z)];
  for (const [side, name] of SIDES) {
    const bottom = (t: number, d: number): V3 => [side * at(CHINE_X, d) * t, at(KEEL, d) + (at(CHINE_Y, d) - at(KEEL, d)) * t, d];
    const flank = (t: number, d: number): V3 => [side * (at(CHINE_X, d) + (at(RAIL_X, d) - at(CHINE_X, d)) * t), at(CHINE_Y, d) + (at(RAIL_Y, d) - at(CHINE_Y, d)) * t, d];
    for (const [half, from, to] of [["inner", 0, 0.5], ["outer", 0.5, 1]] as const) {
      panel(`bottom-${half}-${name}-${i}`, "waterHull", WHITE, bottom(from, a), bottom(from, b), bottom(to, a), bottom(to, b), 0.024, SHELL);
    }
    // Three bands up each side: navy, a red stripe, then white under the rail.
    for (const [band, from, to, color] of [["navy", 0, 0.62, NAVY], ["stripe", 0.62, 0.76, RED], ["white", 0.76, 1, WHITE]] as const) {
      panel(`side-${band}-${name}-${i}`, "bodyShell", color, flank(from, a), flank(from, b), flank(to, a), flank(to, b), 0.026, SHELL);
    }
    pipe(`chine-${name}-${i}`, "waterHull", WHITE, 0.05, [bottom(1, a), bottom(1, b)], SHELL);
    pipe(`rub-rail-${name}-${i}`, "bodyShell", "#cbd5e1", 0.045, [flank(1, a), flank(1, b)], { ...SHELL, metalness: 0.8 });
    if (z < 0.9) box(`side-deck-${name}-${i}`, "bodyShell", WHITE, [side * (railX - 0.12), railY + 0.01, z], [0.24, 0.03, b - a + 0.01], SHELL);
  }
  pipe(`keel-${i}`, "waterHull", "#dbe2ea", 0.045, [[0, at(KEEL, a), a], [0, at(KEEL, b), b]], SHELL);
  const lift: Look = { ...SHELL, rotation: [-Math.atan2(slope(RAIL_Y), b - a), 0, 0] };
  if (z > 0.9) box(`foredeck-${i}`, "bodyShell", WHITE, [0, railY + 0.012, z], [railX * 2 - 0.02, 0.03, Math.hypot(b - a, slope(RAIL_Y)) + 0.01], lift);
  if (z > 1 && z < 2.5) box(`foredeck-stripe-${i}`, "bodyShell", RED, [0, railY + 0.03, z], [0.13, 0.012, Math.hypot(b - a, slope(RAIL_Y)) + 0.01], lift);
}
box("transom", "bodyShell", NAVY, [0, 0.26, STERN], [2.06, 0.6, 0.05], SHELL);
for (const [i, half] of [0.76, 0.5, 0.25].entries()) box(`transom-low-${i}`, "waterHull", WHITE, [0, -0.08 - i * 0.085, STERN + 0.004], [half * 2, 0.09, 0.05], SHELL);
box("transom-stripe", "bodyShell", RED, [0, 0.38, STERN - 0.028], [2.06, 0.07, 0.012], SHELL);
box("swim-step", "bodyShell", "#8a6742", [0, 0.09, -2.84], [1.7, 0.04, 0.44], { roughness: 0.8 });
for (let i = 0; i < 4; i++) box(`swim-step-seam-${i}`, "bodyShell", "#3f2d1c", [0, 0.112, -2.69 - i * 0.1], [1.68, 0.004, 0.01]);

/* ---- Cockpit ---- */
box("cockpit-floor", "chassis", "#b7a385", [0, 0.1, -0.35], [1.8, 0.03, 2.3], { roughness: 0.9 });
box("dash", "bodyShell", NAVY, [0, 0.66, 0.78], [1.86, 0.2, 0.3], SHELL);
cyl("steering-wheel", "chassis", "#0f1217", [-0.45, 0.72, 0.54], [0.34, 0.03, 0.34], { rotation: [1.1, 0, 0] });
box("throttle", "chassis", "#cbd5e1", [-0.86, 0.72, 0.4], [0.03, 0.16, 0.03], { rotation: [0.35, 0, 0], metalness: 0.8 });
box("windshield", "bodyShell", "#8fc3e8", [0, 0.92, 0.79], [1.3, 0.4, 0.018], { ...SHELL, rotation: [-0.6, 0, 0], metalness: 0.5, roughness: 0.05 });
box("windshield-frame", "bodyShell", "#cbd5e1", [0, 1.09, 0.675], [1.34, 0.03, 0.03], { ...SHELL, metalness: 0.85 });
for (const [side, name] of SIDES) {
  box(`windshield-wrap-${name}`, "bodyShell", "#8fc3e8", [side * 0.83, 0.87, 0.53], [0.018, 0.4, 0.66], { ...SHELL, rotation: [0, side * -0.5, side * 0.3], metalness: 0.5, roughness: 0.05 });
  box(`windshield-wrap-frame-${name}`, "bodyShell", "#cbd5e1", [side * 0.77, 1.075, 0.52], [0.028, 0.028, 0.68], { ...SHELL, rotation: [0, side * -0.5, 0], metalness: 0.85 });
  box(`seat-${name}`, "chassis", WHITE, [side * 0.45, 0.34, -0.12], [0.5, 0.2, 0.48], { roughness: 0.8 });
  box(`seat-back-${name}`, "chassis", WHITE, [side * 0.45, 0.62, -0.36], [0.5, 0.48, 0.12], { rotation: [-0.16, 0, 0], roughness: 0.8 });
  box(`seat-stripe-${name}`, "chassis", RED, [side * 0.45, 0.63, -0.292], [0.12, 0.44, 0.02], { rotation: [-0.16, 0, 0], roughness: 0.8 });
  pipe(`bow-rail-${name}`, "bodyShell", "#e2e8f0", 0.022, [[side * 0.86, 0.75, 1.3], [side * 0.72, 0.92, 1.6], [side * 0.36, 0.96, 2.3], [side * 0.08, 0.96, 2.6]], { ...SHELL, metalness: 0.9 });
  box(`cleat-${name}`, "bodyShell", "#cbd5e1", [side * 1.0, 0.63, -2.35], [0.03, 0.03, 0.14], { metalness: 0.9 });
}
box("rear-bench", "chassis", WHITE, [0, 0.32, -1.1], [1.7, 0.2, 0.36], { roughness: 0.8 });
box("rear-bench-back", "chassis", NAVY, [0, 0.54, -1.27], [1.7, 0.32, 0.08], { roughness: 0.8 });
box("bow-light-green", "bodyShell", "#22c55e", [-0.04, 0.9, 2.62], [0.05, 0.03, 0.05]);
box("bow-light-red", "bodyShell", "#ef4444", [0.04, 0.9, 2.62], [0.05, 0.03, 0.05]);

/* ---- Engine hatch: a padded lid hinged at its front edge ---- */
box("hatch", "cover", WHITE, [0, 0.66, -1.93], [1.6, 0.05, 1.2], SHELL);
for (let i = 0; i < 3; i++) box(`hatch-pad-${i}`, "cover", i === 1 ? NAVY : WHITE, [(i - 1) * 0.5, 0.71, -1.93], [0.48, 0.07, 1.12], { ...SHELL, roughness: 0.85 });
for (const [side, name] of SIDES) box(`hatch-vent-${name}`, "bodyShell", "#10151d", [side * 0.93, 0.655, -1.9], [0.12, 0.02, 0.6], SHELL);

/* ---- Marine V8: ends and covers only, so the moving pistons stay visible ---- */
const crank: V3 = [0, 0, -1.9];
const METAL: Look = { slotId: "boost", metalness: 0.6, roughness: 0.4 };
box("engine-bed-left", "chassis", "#8b95a3", [0.3, -0.09, -1.9], [0.07, 0.08, 0.9]);
box("engine-bed-right", "chassis", "#8b95a3", [-0.3, -0.09, -1.9], [0.07, 0.08, 0.9]);
box("oil-pan", "engineBlock", "#1f3b73", [0, -0.12, -1.9], [0.28, 0.09, 0.5], METAL);
box("engine-rear-plate", "engineBlock", "#1f3b73", [0, 0.07, -2.19], [0.42, 0.32, 0.04], METAL);
box("timing-cover", "engineBlock", "#2b4f94", [0, 0.07, -1.61], [0.3, 0.3, 0.04], METAL);
for (const [side, name] of SIDES) {
  const tilt = -side * (Math.PI / 4);
  const out = (d: number, z: number, across = 0): V3 => [side * (d + across) * Math.SQRT1_2, crank[1] + (d - across) * Math.SQRT1_2, z];
  box(`cylinder-head-${name}`, "engineBlock", "#9aa4b2", out(0.3, -1.9), [0.16, 0.05, 0.52], { ...METAL, rotation: [0, 0, tilt] });
  box(`valve-cover-${name}`, "engineBlock", RED, out(0.355, -1.9), [0.14, 0.06, 0.52], { ...METAL, rotation: [0, 0, tilt], label: "Marine V8" });
  box(`water-manifold-${name}`, "intakeExhaust", "#59616d", [side * 0.38, 0.14, -1.92], [0.1, 0.12, 0.52], { slotId: "exhaust", metalness: 0.5, label: "Water-cooled exhaust manifold" });
}
for (const [id, x, y, d] of [["crank", 0, 0, 0.17], ["alternator", 0.22, 0.2, 0.11], ["water-pump", 0, 0.2, 0.12]] as const) cyl(`pulley-${id}`, "engineBlock", "#1f242c", [x, y, -1.57], [d, 0.035, d], { ...METAL, rotation: [Math.PI / 2, 0, 0] });

const boosted = (variant: string, label: string): Look => ({ slotId: "boost", onlyVariants: [variant], label, metalness: 0.5, roughness: 0.4 });
{
  const look = boosted("na", "Factory intake");
  box("na-intake", "engineSwap", "#252a33", [0, 0.31, -1.9], [0.26, 0.09, 0.44], look);
  cyl("na-flame-guard", "engineSwap", "#d5dbe3", [0, 0.41, -1.9], [0.28, 0.1, 0.28], { ...look, metalness: 0.9 });
  cyl("na-flame-guard-cap", "engineSwap", RED, [0, 0.468, -1.9], [0.2, 0.018, 0.2], look);
}
{
  const look = boosted("marine-supercharger", "Supercharger: instant push, driven by a belt");
  box("blower-base", "engineSwap", "#6b7686", [0, 0.29, -1.9], [0.28, 0.05, 0.48], look);
  box("blower-case", "engineSwap", "#d5dbe3", [0, 0.38, -1.9], [0.27, 0.14, 0.44], { ...look, metalness: 0.85, roughness: 0.25 });
  for (let i = 0; i < 6; i++) box(`blower-fin-${i}`, "engineSwap", "#9aa5b4", [0, 0.458, -2.06 + i * 0.064], [0.26, 0.022, 0.022], { ...look, metalness: 0.8 });
  box("blower-intake", "engineSwap", RED, [0, 0.52, -1.9], [0.2, 0.1, 0.26], look);
  cyl("blower-pulley", "engineSwap", "#1f242c", [0, 0.38, -1.58], [0.13, 0.05, 0.13], { ...look, rotation: [Math.PI / 2, 0, 0] });
  for (const [side, name] of SIDES) box(`blower-belt-${name}`, "engineSwap", "#0b0d11", [side * 0.075, 0.19, -1.57], [0.008, 0.38, 0.032], { ...look, rotation: [0, 0, side * 0.05] });
}
{
  const look = boosted("marine-turbo", "Marine turbo: builds, then runs faster");
  const axis: V3 = [Math.PI / 2, 0, 0];
  box("turbo-intake", "engineSwap", "#aeb7c4", [0, 0.31, -1.9], [0.26, 0.09, 0.46], look);
  cyl("turbo-air-side", "engineSwap", "#cbd5e1", [0.44, 0.38, -1.68], [0.21, 0.09, 0.21], { ...look, rotation: axis, metalness: 0.85 });
  cyl("turbo-inlet", "engineSwap", "#e2e8f0", [0.44, 0.38, -1.61], [0.13, 0.06, 0.13], { ...look, rotation: axis, metalness: 0.85 });
  cyl("turbo-middle", "engineSwap", "#64748b", [0.44, 0.38, -1.77], [0.1, 0.1, 0.1], { ...look, rotation: axis });
  cyl("turbo-hot-side", "engineSwap", "#8a5a3c", [0.44, 0.38, -1.86], [0.2, 0.09, 0.2], { ...look, rotation: axis, glowRole: "turbo" });
  pipe("turbo-feed", "engineSwap", "#8a5a3c", 0.06, [[0.4, 0.18, -2.0], [0.44, 0.38, -1.9]], { ...look, glowRole: "turbo" });
  box("turbo-cooler", "engineSwap", "#d7dee8", [-0.4, 0.38, -1.9], [0.16, 0.14, 0.4], { ...look, glowRole: "intercooler", label: "Lake-water boost cooler" });
  pipe("turbo-charge", "engineSwap", "#e2e8f0", 0.06, [[0.4, 0.47, -1.68], [0, 0.5, -1.64], [-0.4, 0.42, -1.7]], look);
  pipe("turbo-cooled", "engineSwap", "#e2e8f0", 0.06, [[-0.4, 0.42, -2.08], [-0.2, 0.43, -2.14], [0, 0.34, -2.1]], look);
}

/* ---- Drive leg, propeller, tabs, exhaust ---- */
const HUB: V3 = [0, -0.52, -3.02];
box("drive-mount", "chassis", "#2b3038", [0, -0.11, -2.68], [0.36, 0.32, 0.12], { metalness: 0.5 });
box("drive-upper", "chassis", "#3b424d", [0, -0.08, -2.84], [0.2, 0.28, 0.3], { metalness: 0.5, label: "Drive leg: steers and carries power to the propeller" });
box("drive-leg", "chassis", "#3b424d", [0, -0.3, -2.86], [0.1, 0.44, 0.24], { metalness: 0.5 });
box("drive-plate", "chassis", "#4b5563", [0, -0.27, -2.92], [0.34, 0.02, 0.46], { metalness: 0.5 });
cyl("drive-torpedo", "chassis", "#3b424d", [0, HUB[1], -2.82], [0.13, 0.34, 0.13], { rotation: [Math.PI / 2, 0, 0], metalness: 0.5 });
cone("drive-nose", "chassis", "#3b424d", [0, HUB[1], -2.57], [0.13, 0.16, 0.13], { rotation: [Math.PI / 2, 0, 0], metalness: 0.5 });
box("drive-skeg", "chassis", "#3b424d", [0, -0.67, -2.84], [0.02, 0.2, 0.2], { rotation: [0.25, 0, 0], metalness: 0.5 });

// More pitch = blades twisted further from flat, so each turn screws the boat further forward.
for (const [variant, blades, twist, length, width, color, label] of [
  ["pitch-17-holeshot", 4, 0.5, 0.155, 0.125, "#1f242c", "17-inch four-blade propeller: strong start"],
  ["pitch-19-balanced", 3, 0.62, 0.16, 0.14, "#aeb7c4", "19-inch propeller: balanced"],
  ["pitch-23-topspeed", 3, 0.85, 0.165, 0.125, "#d9a441", "23-inch propeller: top speed"],
] as const) {
  const look: Look = { slotId: "prop", onlyVariants: [variant], label, metalness: 0.85, roughness: 0.2 };
  cyl(`prop-hub-${variant}`, "propeller", color, HUB, [0.11, 0.16, 0.11], { ...look, rotation: [Math.PI / 2, 0, 0] });
  cone(`prop-tip-${variant}`, "propeller", color, [0, HUB[1], HUB[2] - 0.12], [0.1, 0.09, 0.1], { ...look, rotation: [-Math.PI / 2, 0, 0] });
  for (let i = 0; i < blades; i++) {
    const turn = (i / blades) * Math.PI * 2;
    const reach = 0.04 + length / 2;
    // Turn the blade around the shaft, then twist it along its own length, written as XYZ angles.
    const [s, c, sp, cp] = [Math.sin(turn), Math.cos(turn), Math.sin(twist), Math.cos(twist)];
    box(`prop-blade-${variant}-${i}`, "propeller", color, [HUB[0] - s * reach, HUB[1] + c * reach, HUB[2]], [width, length, 0.014], { ...look, rotation: [Math.atan2(-s * sp, cp), Math.asin(c * sp), Math.atan2(s, c * cp)] });
  }
}

const tabs: Look = { slotId: "trim", onlyVariants: ["hydraulic-trim-tabs"], label: "Trim tabs: hold the nose down", metalness: 0.85, roughness: 0.25 };
for (const [side, name] of SIDES) {
  box(`tab-blank-${name}`, "trimTabs", "#dbe2ea", [side * 0.62, -0.02, STERN - 0.035], [0.4, 0.07, 0.02], { slotId: "trim", onlyVariants: ["fixed-hull"], label: "Plain hull: add trim tabs here" });
  box(`tab-plate-${name}`, "trimTabs", "#d5dbe3", [side * 0.62, -0.15, STERN - 0.17], [0.46, 0.016, 0.3], { ...tabs, rotation: [-0.2, 0, side * 0.33] });
  box(`tab-hinge-${name}`, "trimTabs", "#64748b", [side * 0.62, -0.12, STERN - 0.035], [0.46, 0.03, 0.03], { ...tabs, rotation: [0, 0, side * 0.33] });
  pipe(`tab-ram-${name}`, "trimTabs", "#1f242c", 0.045, [[side * 0.62, 0.05, STERN - 0.04], [side * 0.62, -0.05, STERN - 0.13]], tabs);
  pipe(`tab-rod-${name}`, "trimTabs", "#e2e8f0", 0.02, [[side * 0.62, -0.05, STERN - 0.13], [side * 0.62, -0.15, STERN - 0.22]], tabs);

  const wet: Look = { slotId: "exhaust", onlyVariants: ["wet-stock"], label: "Factory exhaust: exits under water", metalness: 0.4, roughness: 0.6 };
  const thru: Look = { slotId: "exhaust", onlyVariants: ["thru-hull-cooled"], label: "Through-hull exhaust", metalness: 0.9, roughness: 0.15 };
  pipe(`exhaust-wet-${name}`, "intakeExhaust", "#30363f", 0.09, [[side * 0.38, 0.14, -2.18], [side * 0.34, 0.04, -2.34], [side * 0.1, -0.04, -2.6]], wet);
  pipe(`exhaust-thru-${name}`, "intakeExhaust", "#d5dbe3", 0.1, [[side * 0.38, 0.14, -2.18], [side * 0.6, 0.22, -2.4], [side * 0.6, 0.22, -2.58]], thru);
  pipe(`exhaust-water-${name}`, "intakeExhaust", "#2563eb", 0.03, [[side * 0.2, 0.2, -1.64], [side * 0.48, 0.24, -1.9], [side * 0.56, 0.29, -2.4]], { ...thru, label: "Extra cooling water", metalness: 0.1 });
  cyl(`exhaust-tip-${name}`, "intakeExhaust", "#eef2f7", [side * 0.6, 0.22, STERN - 0.08], [0.15, 0.13, 0.15], { ...thru, rotation: [Math.PI / 2, 0, 0] });
  cyl(`exhaust-tip-hole-${name}`, "intakeExhaust", "#07090c", [side * 0.6, 0.22, STERN - 0.148], [0.12, 0.006, 0.12], { ...thru, rotation: [Math.PI / 2, 0, 0] });
}

/* ---- What you can change ---- */
const option = (slotId: BoatSlotId, id: string, name: string, shortName: string, c: { whatYouFeel: string; theCatch: string; lb: number; usd: number }): ModOption => ({
  id, slotId, name, shortName, plainSummary: c.whatYouFeel, tradeoff: c.theCatch, visualVariant: id, massDeltaLb: c.lb, costEstimateUsd: c.usd,
});
const estimated = (value: number, unit: string, note?: string): SourcedNumber => ({ value, unit, status: "estimated", ...(note ? { note } : {}) });

const SLOTS: readonly ModSlot[] = [
  {
    id: "prop", group: "Drive", label: "Propeller", cameraPresetId: "propeller", defaultOptionId: "pitch-19-balanced",
    plainWhatItDoes: "Works like a gear for the water. The inches tell you how far it would screw itself forward in one full turn.",
    options: [
      option("prop", "pitch-17-holeshot", "17-inch quick-start propeller", "17-inch", { whatYouFeel: "Jumps up and starts skimming sooner. Great with friends aboard or someone on skis.", theCatch: "The engine runs out of revs early, so your top speed drops.", lb: 0, usd: 450 }),
      option("prop", "pitch-19-balanced", "19-inch all-round propeller", "19-inch", { whatYouFeel: "A good start and a good top speed. It suits the factory engine.", theCatch: "Not the best at either end, and it holds back a boosted engine.", lb: 0, usd: 0 }),
      option("prop", "pitch-23-topspeed", "23-inch top-speed propeller", "23-inch", { whatYouFeel: "Each turn moves the boat further, so extra engine power finally becomes speed.", theCatch: "Hard to turn from a standstill, so the start is clearly slower. With the factory engine you only gain a little speed for it.", lb: 2, usd: 650 }),
    ],
  },
  {
    id: "boost", group: "Engine", label: "Air feed", cameraPresetId: "engine-bay", needsCoverOpen: true, defaultOptionId: "na",
    plainWhatItDoes: "Pushes extra air into the V8 so it can burn more fuel and turn the propeller harder.",
    options: [
      option("boost", "na", "Factory intake", "Factory", { whatYouFeel: "Smooth, simple and easy to trust far from the dock.", theCatch: "No extra shove when the boat is loaded with people.", lb: 0, usd: 0 }),
      option("boost", "marine-supercharger", "Marine supercharger", "Supercharger", { whatYouFeel: "Instant push the moment you move the lever. It helps most while the boat is still climbing over its own wave.", theCatch: "Runs hot if you hold it flat out, and it is the heaviest choice, right at the back.", lb: 78, usd: 7200 }),
      option("boost", "marine-turbo", "Marine turbo", "Turbo", { whatYouFeel: "Takes a moment to build, then gives the most power of all once you are moving fast.", theCatch: "Makes the most heat, so it fades sooner unless you upgrade the exhaust too.", lb: 58, usd: 8400 }),
    ],
  },
  {
    id: "trim", group: "Hull", label: "Trim tabs", cameraPresetId: "transom", defaultOptionId: "fixed-hull",
    plainWhatItDoes: "Small flaps at the back that push the rear up and the nose down.",
    options: [
      option("trim", "fixed-hull", "Plain hull", "Plain", { whatYouFeel: "Light and simple, with nothing to adjust.", theCatch: "The nose points at the sky as you speed up, and the boat can start to bounce when you go fast.", lb: 0, usd: 0 }),
      option("trim", "hydraulic-trim-tabs", "Powered trim tabs", "Trim tabs", { whatYouFeel: "The nose stays down so you can see ahead. It starts skimming at a lower speed and stops bouncing.", theCatch: "A little extra weight and a little extra drag at top speed.", lb: 34, usd: 1100 }),
    ],
  },
  {
    id: "exhaust", group: "Engine", label: "Exhaust", cameraPresetId: "transom", defaultOptionId: "wet-stock",
    plainWhatItDoes: "Gets hot gas away from the engine. On a boat, cool water is mixed in to keep the pipes from overheating.",
    options: [
      option("exhaust", "wet-stock", "Factory underwater exhaust", "Factory", { whatYouFeel: "Quiet. The sound goes into the water behind you.", theCatch: "Heat builds up on long flat-out runs, so the engine eases off to protect itself.", lb: 0, usd: 0 }),
      option("exhaust", "thru-hull-cooled", "Cooled through-hull exhaust", "Through-hull", { whatYouFeel: "A little more power, and it stays strong run after run. You also get a proper V8 rumble.", theCatch: "Much louder, and some lakes do not allow it.", lb: -8, usd: 1900 }),
    ],
  },
];

export const SPEEDBOAT_PACK: ModdableItemPack = {
  id: "speedboat-18", category: "boats", name: "18 ft Speedboat", subtitle: "Marine V8 with a steerable rear drive", yearLabel: "Modern runabout", accent: RED,
  plainPitch: "A simple little boat with a big engine. Go fast enough and it climbs on top of the water and skims. Every part here changes how it gets there.",
  specs: {
    kind: "boat", lengthFt: estimated(18, "ft"), dryWeightLb: estimated(2700, "lb", "Before people, fuel and gear."), baseHp: estimated(260, "hp", "Typical of a small marine V8."),
    redlineRpm: 5000, idleRpm: 650, hullDeadriseDeg: 19, stockProp: "pitch-19-balanced", stockBoost: "na", stockTrim: "fixed-hull", stockExhaust: "wet-stock",
  },
  slots: SLOTS,
  presets: [
    { id: "factory", name: "Factory", tagline: "Easy days on the lake.", selections: { prop: "pitch-19-balanced", boost: "na", trim: "fixed-hull", exhaust: "wet-stock" }, tuning: {} },
    { id: "ski-day", name: "Ski Day", tagline: "Up and skimming fast, even with a full boat.", selections: { prop: "pitch-17-holeshot", boost: "marine-supercharger", trim: "hydraulic-trim-tabs", exhaust: "wet-stock" }, tuning: {} },
    { id: "smooth-cruiser", name: "Smooth Cruiser", tagline: "Nose down, no bouncing, happy all day.", selections: { prop: "pitch-19-balanced", boost: "na", trim: "hydraulic-trim-tabs", exhaust: "thru-hull-cooled" }, tuning: {} },
    { id: "top-speed", name: "Top Speed", tagline: "Slow to start, very quick to finish.", selections: { prop: "pitch-23-topspeed", boost: "marine-turbo", trim: "hydraulic-trim-tabs", exhaust: "thru-hull-cooled" }, tuning: {} },
  ],
  cameraPresets: [
    { id: "hero", label: "Whole boat", position: [4.1, 2.1, 4.6], target: [0, 0.3, 0] },
    { id: "engine-bay", label: "Engine hatch", position: [1.35, 1.75, -3.7], target: [0, 0.2, -1.95], openCover: true },
    { id: "propeller", label: "Propeller", position: [0.95, -0.3, -4.1], target: [0, -0.45, -2.95] },
    { id: "transom", label: "Back end", position: [1.6, 0.75, -4.7], target: [0, 0.05, -2.6] },
    { id: "hull", label: "Bottom of the hull", position: [3.2, -1.6, 3.4], target: [0, -0.1, 0.2] },
  ],
  rig: {
    // No wheels: wheel sizes are zero on purpose.
    lengthM: 5.5, widthM: 2.24, heightM: 1.75, wheelbaseM: 0, trackM: 0, wheelRadiusM: 0, bodyColor: WHITE, accentColor: NAVY,
    engine: {
      layout: "marine-v8", cylinders: 8, firingOrderDeg: [0, 630, 270, 180, 450, 360, 540, 90], center: crank, boreScale: 0.97, strokeAmp: 0.044, crankRadius: 0.044,
      hasBeltPulley: true, hasCoolingFan: false, coverHinge: [0, 0.64, -1.33], coverOpenAngleDeg: 62, coverAxis: "x",
    },
    parts,
  },
};

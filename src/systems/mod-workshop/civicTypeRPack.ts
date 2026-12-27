/**
 * Universal Modification Workshop — Civic Type R pack (plain data, no Three.js, no Builder imports).
 * 2.0L turbo hot hatch with a sideways engine and front-wheel drive. Its factory turbo, geared differential and red brakes are the starting point.
 *
 * Option, slot and slider ids are the exact ones carPhysics.ts reads. Copy rule: `plainSummary` is what you feel
 * from the driver's seat, `tradeoff` is the catch.
 */
import type {
  CarSlotId, MeshPrimitive, ModdableItemPack, ModOption, ModSlot, PartMeshDesc, SourcedNumber, TuningKnobSpec,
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

/** Flat panels following a line along the car: hood, roof, deck, fender tops. */
function skin(id: string, group: Group, color: string, stops: readonly number[], y: Line, x: number, width: (z: number) => number, look: Look = {}, thick = 0.03) {
  for (const { a, b, i } of spans(stops)) {
    const ya = at(y, a);
    const yb = at(y, b);
    const mid = (a + b) / 2;
    box(`${id}-${i}`, group, color, [x, (ya + yb) / 2 - thick / 2, mid], [width(mid), thick, Math.hypot(b - a, yb - ya) + 0.008], { ...look, rotation: [-Math.atan2(yb - ya, b - a), 0, 0] });
  }
}

interface BodyShape {
  axleZ: number;
  wheelR: number;
  archR: number;
  tail: number;
  nose: number;
  /** Half the body's width along its length. */
  half: Line;
  sill: Line;
  crease: Line;
  belt: Line;
  /** How far the shoulder leans in between the crease and the window line. */
  tuck: number;
  roof: Line;
  /** Inward lean of the side glass per metre of height. */
  lean: number;
  /** Where the windscreen, solid roof and rear glass meet. */
  screenZ: number;
  rearGlassZ: number;
  pillarsZ: readonly number[];
}
const SHELL: Look = { transparentShell: true, metalness: 0.35, roughness: 0.32 };
const GLASS: Look = { transparentShell: true, metalness: 0.6, roughness: 0.08 };

function buildBody(s: BodyShape, paint: string, trim: string) {
  const arch = [-1, -0.97, -0.89, -0.76, -0.55, -0.2, 0.2, 0.55, 0.76, 0.89, 0.97, 1].map((k) => k * s.archR);
  const [rear, front] = [arch.map((k) => k - s.axleZ), arch.map((k) => k + s.axleZ)];
  const stops = [
    ...steps(s.tail, rear[0]!, 3), ...rear.slice(1), ...steps(rear[11]!, front[0]!, 8).slice(1), ...front.slice(1), ...steps(front[11]!, s.nose, 5).slice(1),
  ];
  for (const [side, name] of SIDES) {
    for (const { a, b, i } of spans(stops)) {
      const z = (a + b) / 2;
      const fromAxle = Math.min(Math.abs(z - s.axleZ), Math.abs(z + s.axleZ));
      const low = Math.max(at(s.sill, z), fromAxle < s.archR ? s.wheelR + Math.sqrt(s.archR ** 2 - fromAxle ** 2) : 0);
      const [half, crease, belt] = [at(s.half, z), at(s.crease, z), at(s.belt, z)];
      const yaw = Math.atan2(at(s.half, b) - at(s.half, a), b - a) * side;
      const depth = Math.hypot(b - a, at(s.half, b) - at(s.half, a)) + 0.006;
      if (crease > low + 0.01) {
        box(`side-low-${name}-${i}`, "bodyShell", paint, [side * (half - 0.024), (crease + low) / 2, z], [0.04, crease - low, depth], { ...SHELL, rotation: [0, yaw, 0] });
      }
      // The shoulder tilts with the car's own lines so its edge reads as one long curve, not a staircase.
      const from = Math.max(crease - 0.015, low);
      const pitch = -Math.atan2((at(s.belt, b) - at(s.belt, a) + at(s.crease, b) - at(s.crease, a)) / 2, b - a);
      if (belt > from + 0.01) {
        const tuck = (s.tuck * (belt - from)) / (belt - crease);
        box(`side-high-${name}-${i}`, "bodyShell", paint, [side * (half - 0.02 - (s.tuck - tuck) - tuck / 2), (belt + from) / 2, z], [0.04, Math.hypot(belt - from, tuck), depth + 0.004], { ...SHELL, rotation: [pitch, yaw, side * Math.atan2(tuck, belt - from)] });
      }
    }
    box(`rear-liner-${name}`, "chassis", "#0d1015", [side * 0.5, s.wheelR + 0.12, -s.axleZ], [0.02, 0.62, s.archR * 2], { roughness: 1 });
    for (const [end, z0] of [["front", s.axleZ], ["rear", -s.axleZ]] as const) {
      for (const { a, b, i } of spans(steps(-Math.PI / 2, Math.PI / 2, 10))) {
        const turn = (a + b) / 2;
        const z = z0 + Math.sin(turn) * s.archR;
        box(`arch-${end}-${name}-${i}`, "bodyShell", trim, [side * (at(s.half, z) - 0.03), s.wheelR + Math.cos(turn) * s.archR, z], [0.08, 0.042, s.archR * (b - a) + 0.008], { ...SHELL, rotation: [turn, 0, 0] });
      }
    }
    // Side glass: columns between the window line and the roof, leaning in like a real cabin.
    const roofStart = s.roof[0]?.[0] ?? 0;
    const roofEnd = s.roof[s.roof.length - 1]?.[0] ?? 0;
    for (const { a, b, i } of spans(steps(roofStart, roofEnd, 20))) {
      const z = (a + b) / 2;
      const h = at(s.roof, z) - at(s.belt, z);
      if (h < 0.03) continue;
      const pillar = s.pillarsZ.some((p) => p >= a && p < b);
      box(`side-glass-${name}-${i}`, "bodyShell", pillar ? trim : "#101827", [side * (at(s.half, z) - s.tuck - 0.03 - (h * s.lean) / 2), at(s.belt, z) + h / 2 - 0.02, z], [0.02, (h - 0.02) * Math.hypot(1, s.lean), b - a + 0.004], { ...GLASS, rotation: [0, 0, side * Math.atan(s.lean)] });
    }
    for (const { a, b, i } of spans(s.roof.map((p) => p[0]))) {
      const edge = (z: number) => at(s.half, z) - s.tuck - 0.045 - Math.max(0, at(s.roof, z) - at(s.belt, z)) * s.lean;
      const [ya, yb, z] = [at(s.roof, a), at(s.roof, b), (a + b) / 2];
      box(`roof-rail-${name}-${i}`, "bodyShell", paint, [side * ((edge(a) + edge(b)) / 2), (ya + yb) / 2 - 0.008, z], [0.065, 0.045, Math.hypot(b - a, yb - ya) + 0.02], { ...SHELL, rotation: [-Math.atan2(yb - ya, b - a), side * Math.atan2(edge(b) - edge(a), b - a), 0] });
    }
  }
  const across = (z: number) => 2 * (at(s.half, z) - s.tuck - 0.05 - Math.max(0, at(s.roof, z) - at(s.belt, z)) * s.lean);
  for (const { a, b, i } of spans(s.roof.map((p) => p[0]))) {
    const mid = (a + b) / 2;
    const glass = mid > s.screenZ || mid < s.rearGlassZ;
    skin(`roof-${i}`, "bodyShell", glass ? "#101827" : paint, [a, b], s.roof, 0, across, glass ? GLASS : SHELL, 0.025);
  }
}

/** Fender tops (inner > 0, one strip each side) or a full-width deck (inner = 0). */
function buildDeck(s: BodyShape, id: string, paint: string, stops: readonly number[], inner: number) {
  const outer = (z: number) => at(s.half, z) - s.tuck;
  if (inner <= 0) return skin(id, "bodyShell", paint, stops, s.belt, 0, (z) => outer(z) * 2, SHELL);
  for (const [side, name] of SIDES) {
    for (const { a, b, i } of spans(stops)) {
      const mid = (a + b) / 2;
      const width = Math.max(0.03, outer(mid) - inner);
      skin(`${id}-${name}-${i}`, "bodyShell", paint, [a, b], s.belt, side * (inner + width / 2), () => width, SHELL);
    }
  }
}

interface CornerShape {
  axleZ: number;
  halfTrack: number;
  wheelR: number;
  rimR: number;
  rim: string;
  spokes: number;
  spokeWidth: number;
  /** Caliper colours: factory, big kit, carbon kit. */
  calipers: readonly [string, string, string];
  springs: readonly [string, string, string];
}

/** Wheels, tyres, brakes and springs. The brakes sit just behind the spokes so every swap is visible from outside. */
function buildCorners(c: CornerShape) {
  const flat: V3 = [0, 0, Math.PI / 2];
  for (const [end, z] of [["front", c.axleZ], ["rear", -c.axleZ]] as const) {
    const wheels: Group = end === "front" ? "frontWheels" : "rearWheels";
    const brakes: Group = end === "front" ? "brakesFront" : "brakesRear";
    const glowRole = end === "front" ? "brakeFront" : "brakeRear";
    const shrink = end === "front" ? 1 : 0.93;
    for (const [side, name] of SIDES) {
      const id = `${end}-${name}`;
      const x = (out: number) => side * (c.halfTrack + 0.095 + out);
      const disc = (dia: number, thick: number): V3 => [dia, thick, dia];
      const mid = (inset: number): V3 => [x(inset), c.wheelR, z];

      const tyre = (variant: string, width: number, color: string, roughness: number, label: string) =>
        cyl(`tyre-${variant}-${id}`, wheels, color, mid(-width / 2), disc(c.wheelR * 2, width), { slotId: "tires", onlyVariants: [variant], rotation: flat, roughness, metalness: 0, label });
      tyre("street-all-season", 0.2, "#20242b", 0.95, "All-season tyre");
      tyre("summer-hp", 0.215, "#15181d", 0.8, "Summer tyre");
      tyre("semi-slick", 0.235, "#0b0c0f", 0.5, "Track tyre");
      // Tread you can tell apart: many rain grooves, two grooves, and an almost bald tyre with a painted sidewall.
      for (const [variant, cuts] of [["street-all-season", [-0.16, -0.12, -0.08, -0.04]], ["summer-hp", [-0.14, -0.075]], ["semi-slick", [-0.118]]] as const) {
        for (const cut of cuts) cyl(`tread-${variant}-${id}${cut}`, wheels, "#3b424d", mid(cut), disc(c.wheelR * 2 + 0.003, 0.009), { slotId: "tires", onlyVariants: [variant], rotation: flat, roughness: 1 });
      }
      cyl(`sidewall-semi-slick-${id}`, wheels, "#eab308", mid(-0.002), disc(c.rimR * 2 + 0.06, 0.008), { slotId: "tires", onlyVariants: ["semi-slick"], rotation: flat, roughness: 0.7 });

      cyl(`rim-lip-${id}`, wheels, c.rim, mid(0), disc(c.rimR * 2 + 0.014, 0.02), { slotId: "tires", rotation: flat, metalness: 0.8, roughness: 0.25 });
      cyl(`rim-well-${id}`, wheels, "#14171c", mid(0.004), disc(c.rimR * 2 - 0.02, 0.018), { slotId: "brakes", rotation: flat, roughness: 0.9 });
      for (let i = 0; i < c.spokes; i++) {
        const turn = (i / c.spokes) * Math.PI * 2;
        const reach = c.rimR - 0.03;
        box(`spoke-${id}-${i}`, wheels, c.rim, [x(0.034), c.wheelR + Math.cos(turn) * (reach / 2 + 0.03), z + Math.sin(turn) * (reach / 2 + 0.03)], [0.014, reach, c.spokeWidth], { slotId: "tires", rotation: [turn, 0, 0], metalness: 0.8, roughness: 0.25 });
      }
      cyl(`hub-${id}`, wheels, "#2b3038", mid(0.037), disc(0.075, 0.018), { rotation: flat, metalness: 0.6 });

      const brake = (variant: string, dia: number, rotor: string, hat: string, caliper: string, length: number, label: string) => {
        const look: Look = { slotId: "brakes", onlyVariants: [variant], label };
        cyl(`rotor-${variant}-${id}`, brakes, rotor, mid(0.016), disc(dia * shrink, 0.012), { ...look, rotation: flat, glowRole, metalness: 0.7, roughness: 0.4 });
        cyl(`rotor-hat-${variant}-${id}`, brakes, hat, mid(0.019), disc(dia * 0.48, 0.013), { ...look, rotation: flat, metalness: 0.6 });
        const turn = end === "front" ? -0.95 : 0.95;
        const r = (dia * shrink) / 2 - 0.022;
        box(`caliper-${variant}-${id}`, brakes, caliper, [x(0.019), c.wheelR + Math.cos(turn) * r, z + Math.sin(turn) * r], [0.016, 0.062, length * shrink], { ...look, rotation: [turn, 0, 0], metalness: 0.3, roughness: 0.35 });
      };
      brake("stock-iron", c.rimR * 1.36, "#9aa1ab", "#6b7280", c.calipers[0], 0.13, "Factory brakes");
      brake("slotted-big-brake", c.rimR * 1.62, "#b4bac3", "#111827", c.calipers[1], 0.185, "Big slotted brakes");
      brake("carbon-ceramic", c.rimR * 1.68, "#3a3f47", "#c7a04a", c.calipers[2], 0.2, "Carbon-ceramic brakes");
      for (let i = 0; i < 6; i++) {
        const turn = (i / 6) * Math.PI * 2;
        const r = c.rimR * 0.6;
        box(`rotor-slot-${id}-${i}`, brakes, "#3f4650", [x(0.0225), c.wheelR + Math.cos(turn) * r * shrink, z + Math.sin(turn) * r * shrink], [0.002, 0.085, 0.007], { slotId: "brakes", onlyVariants: ["slotted-big-brake"], rotation: [turn + 0.5, 0, 0] });
      }

      const sx = side * (c.halfTrack - 0.21);
      const spring = (variant: string, color: string, top: number, coils: number, dia: number, label: string) => {
        const look: Look = { slotId: "suspension", onlyVariants: [variant], label, metalness: 0.4, roughness: 0.4 };
        const base = c.wheelR - 0.02;
        cyl(`shock-${variant}-${id}`, "suspension", variant === "coilovers" ? "#d4a017" : "#30363f", [sx, (base - 0.12 + top) / 2, z], [0.05, top - base + 0.12, 0.05], look);
        for (let i = 0; i < coils; i++) cyl(`coil-${variant}-${id}-${i}`, "suspension", color, [sx, base + ((top - base) * (i + 0.5)) / coils, z], [dia, 0.018, dia], { ...look, rotation: [0.12, 0, 0] });
      };
      const top = c.wheelR + 0.3;
      spring("stock", c.springs[0], top, 4, 0.125, "Factory springs");
      spring("sport-springs", c.springs[1], top - 0.03, 5, 0.12, "Lowering springs");
      spring("coilovers", c.springs[2], top - 0.05, 7, 0.09, "Coilovers");
      cyl(`coilover-collar-${id}`, "suspension", "#2563eb", [sx, c.wheelR + 0.01, z], [0.105, 0.03, 0.105], { slotId: "suspension", onlyVariants: ["coilovers"], metalness: 0.7 });
      for (const lean of [-0.16, 0.16]) pipe(`arm-${id}-${lean > 0 ? "a" : "b"}`, "chassis", "#4b5563", 0.034, [[side * (c.halfTrack - 0.05), c.wheelR - 0.09, z], [side * 0.36, c.wheelR - 0.1, z + lean]], { slotId: "suspension", metalness: 0.5 });
    }
  }
}

/** One turbo: cool silver side squeezes fresh air, rusty side is spun by exhaust and glows. `along` is its shaft direction. */
function turbo(id: string, variant: string, c: V3, dia: number, along: "x" | "z", flip: 1 | -1, label: string) {
  const look: Look = { slotId: "induction", onlyVariants: [variant], label };
  const rotation: V3 = along === "x" ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0];
  const on = (d: number): V3 => (along === "x" ? [c[0] + d * flip, c[1], c[2]] : [c[0], c[1], c[2] + d * flip]);
  cyl(`${id}-air-side`, "engineSwap", "#cbd5e1", on(dia * 0.42), [dia, dia * 0.42, dia], { ...look, rotation, metalness: 0.85, roughness: 0.25 });
  cyl(`${id}-inlet`, "engineSwap", "#e2e8f0", on(dia * 0.75), [dia * 0.62, dia * 0.28, dia * 0.62], { ...look, rotation, metalness: 0.85, roughness: 0.25 });
  cyl(`${id}-inlet-hole`, "engineSwap", "#0b0f16", on(dia * 0.895), [dia * 0.5, dia * 0.02, dia * 0.5], { ...look, rotation });
  cyl(`${id}-middle`, "engineSwap", "#64748b", c, [dia * 0.5, dia * 0.5, dia * 0.5], { ...look, rotation, metalness: 0.6 });
  cyl(`${id}-hot-side`, "engineSwap", "#8a5a3c", on(-dia * 0.4), [dia * 0.94, dia * 0.4, dia * 0.94], { ...look, rotation, glowRole: "turbo", metalness: 0.5, roughness: 0.6 });
  cyl(`${id}-hot-exit`, "engineSwap", "#744a32", on(-dia * 0.7), [dia * 0.6, dia * 0.26, dia * 0.6], { ...look, rotation, glowRole: "turbo", metalness: 0.5, roughness: 0.6 });
}

/* ---- Copy helpers: every part says what you feel and what it costs you ---- */
interface Copy {
  whatYouFeel: string;
  theCatch: string;
  lb: number;
  wheelLb?: number;
  usd: number;
}
const option = (slotId: CarSlotId, id: string, name: string, shortName: string, c: Copy): ModOption => ({
  id, slotId, name, shortName, plainSummary: c.whatYouFeel, tradeoff: c.theCatch, visualVariant: id, massDeltaLb: c.lb, costEstimateUsd: c.usd,
  ...(c.wheelLb === undefined ? {} : { unsprungDeltaLb: c.wheelLb }),
});
const reference = (value: number, unit: string, note?: string): SourcedNumber => ({ value, unit, status: "reference", ...(note ? { note } : {}) });
const estimated = (value: number, unit: string, note?: string): SourcedNumber => ({ value, unit, status: "estimated", ...(note ? { note } : {}) });

const BOOST_KNOB: TuningKnobSpec = {
  id: "boostTarget", label: "Boost trim", lowLabel: "Gentler", highLabel: "Harder", unit: "psi", min: -6, max: 8, step: 0.5, defaultValue: 0,
  plainTip: "Adds or removes air pressure compared with what the fitted part normally runs. More pressure means more shove and more heat. Does nothing without a turbo or supercharger.",
};
const SUSPENSION_KNOBS: readonly TuningKnobSpec[] = [
  { id: "rideHeightIn", label: "Ride height", lowLabel: "Lower", highLabel: "Higher", unit: "in", min: -3, max: 1, step: 0.1, defaultValue: -1.2, plainTip: "Lower leans less in corners. Past about 1.6 inches down, the wheels run out of room and the car skips over bumps. Only works with coilovers." },
  { id: "stiffness", label: "Spring stiffness", lowLabel: "Soft", highLabel: "Stiff", unit: "/10", min: 0, max: 10, step: 0.5, defaultValue: 5, plainTip: "Stiffer keeps the body flat in corners. Too soft or too stiff and it takes longer to calm down after a bump. Only works with coilovers." },
  { id: "camberDeg", label: "Wheel lean", lowLabel: "Tops lean in", highLabel: "Upright", unit: "°", min: -5, max: 0, step: 0.1, defaultValue: -0.7, plainTip: "Leaning the wheel tops inward helps in corners but uses less of the tyre when braking and launching. The stock suspension can only move a little; coilovers open up the full range." },
];

/* ---- Body ---- */
const PAINT = "#f3f4f6";
const TRIM = "#14171c";
const RED = "#dc2626";
const BODY: BodyShape = {
  axleZ: 1.368, wheelR: 0.323, archR: 0.405, nose: 2.27, tail: -2.3, tuck: 0.06, lean: 0.42,
  half: [[-2.3, 0.8], [-2.1, 0.88], [-1.368, 0.945], [-0.8, 0.905], [0.8, 0.905], [1.368, 0.945], [1.85, 0.91], [2.12, 0.82], [2.27, 0.68]],
  sill: [[-2.3, 0.38], [-1.76, 0.25], [-1, 0.17], [1.8, 0.18], [2.27, 0.2]],
  crease: [[-2.3, 0.76], [-1.368, 0.76], [0, 0.7], [1.368, 0.72], [1.9, 0.63], [2.27, 0.56]],
  belt: [[-2.3, 0.98], [-2, 1.0], [-1.368, 0.985], [0, 0.94], [1, 0.915], [1.368, 0.895], [1.85, 0.81], [2.12, 0.73], [2.27, 0.66]],
  roof: [[-2.08, 1.02], [-1.65, 1.2], [-1.15, 1.325], [-0.5, 1.395], [0, 1.405], [0.28, 1.36], [0.42, 1.31], [1.08, 0.955]],
  screenZ: 0.35, rearGlassZ: -1.15, pillarsZ: [-1.5, -1.35, -0.42, 0.42],
};
const HOOD: Line = [[1.06, 0.955], [1.45, 0.935], [1.85, 0.86], [2.14, 0.755]];
buildBody(BODY, PAINT, TRIM);
buildDeck(BODY, "fender-top", PAINT, steps(1.0, 2.1, 6), 0.62);
buildDeck(BODY, "tail-deck", PAINT, [-2.3, -2.15, -2.02], 0);
buildDeck(BODY, "haunch", PAINT, steps(-2.02, -1.3, 3), 0.7);
box("cowl", "bodyShell", TRIM, [0, 0.925, 1.04], [1.3, 0.03, 0.12], SHELL);

skin("hood", "cover", PAINT, [1.07, 1.25, 1.45, 1.65, 1.85, 2, 2.14], HOOD, 0, () => 1.24, SHELL);
box("hood-scoop", "cover", TRIM, [0, 0.925, 1.62], [0.5, 0.022, 0.11], { ...SHELL, rotation: [0.16, 0, 0] });
box("hood-scoop-lip", "cover", PAINT, [0, 0.945, 1.55], [0.54, 0.02, 0.05], { ...SHELL, rotation: [0.3, 0, 0] });

box("nose-bar", "bodyShell", PAINT, [0, 0.64, 2.24], [1.38, 0.1, 0.07], SHELL);
box("nose-under-hood", "bodyShell", PAINT, [0, 0.71, 2.18], [1.3, 0.06, 0.12], { ...SHELL, rotation: [0.3, 0, 0] });
box("nose-chin", "bodyShell", TRIM, [0, 0.2, 2.25], [1.4, 0.05, 0.1], SHELL);
box("nose-chin-line", "bodyShell", RED, [0, 0.225, 2.305], [1.36, 0.012, 0.012], SHELL);
box("nose-beam", "bodyShell", PAINT, [0, 0.5, 2.25], [1.32, 0.05, 0.06], SHELL);
box("upper-grille", "bodyShell", "#090b0f", [0, 0.565, 2.235], [1.1, 0.08, 0.05], SHELL);
for (let i = 0; i < 4; i++) box(`grille-bar-${i}`, "bodyShell", "#1a1e25", [0, 0.27 + i * 0.055, 2.24], [0.94, 0.014, 0.04], SHELL);
box("nose-badge", "bodyShell", RED, [0, 0.645, 2.285], [0.1, 0.075, 0.012], SHELL);
box("nose-badge-letter", "bodyShell", "#f8fafc", [0, 0.645, 2.293], [0.05, 0.012, 0.008], SHELL);
for (const [side, name] of SIDES) {
  for (const x of [0.018, -0.018]) box(`nose-badge-post-${name}-${x > 0 ? "a" : "b"}`, "bodyShell", "#f8fafc", [side * 0.024 + x * 0.05, 0.645, 2.293], [0.01, 0.05, 0.008], SHELL);
  box(`corner-intake-${name}`, "bodyShell", "#090b0f", [side * 0.6, 0.36, 2.24], [0.16, 0.2, 0.05], SHELL);
  box(`headlight-${name}`, "bodyShell", "#0f141b", [side * 0.7, 0.67, 2.15], [0.3, 0.12, 0.12], { ...SHELL, rotation: [0, side * 0.72, 0] });
  box(`headlight-strip-${name}`, "bodyShell", "#f8fafc", [side * 0.715, 0.7, 2.187], [0.27, 0.018, 0.06], { ...SHELL, rotation: [0, side * 0.72, 0] });
  for (let i = 0; i < 2; i++) box(`headlight-lamp-${name}-${i}`, "bodyShell", "#dbeafe", [side * (0.68 + i * 0.085), 0.655, 2.228 - i * 0.075], [0.06, 0.035, 0.03], { ...SHELL, rotation: [0, side * 0.72, 0] });
  for (const [id, z] of [["front", 0.72], ["middle", -0.36], ["rear", -1.02]] as const) {
    // The rear seam stops at the wheel arch instead of hanging across the opening.
    const low = id === "rear" ? 0.55 : 0.21;
    box(`door-seam-${id}-${name}`, "bodyShell", "#8b929e", [side * 0.902, (0.89 + low) / 2, z], [0.012, 0.89 - low, 0.01], SHELL);
  }
  for (const [id, z] of [["front", -0.2], ["rear", -0.88]] as const) box(`door-handle-${id}-${name}`, "bodyShell", PAINT, [side * 0.905, 0.8, z], [0.03, 0.03, 0.16], SHELL);
  box(`fender-vent-${name}`, "bodyShell", TRIM, [side * 0.915, 0.6, 0.88], [0.03, 0.2, 0.07], { ...SHELL, rotation: [0.25, 0, 0] });
  box(`mirror-${name}`, "bodyShell", TRIM, [side * 0.97, 1.02, 0.6], [0.18, 0.11, 0.12], SHELL);
  box(`mirror-arm-${name}`, "bodyShell", TRIM, [side * 0.87, 0.95, 0.6], [0.12, 0.03, 0.05], SHELL);
  box(`sill-${name}`, "bodyShell", TRIM, [side * 0.89, 0.16, 0], [0.09, 0.05, 1.92], SHELL);
  box(`tail-light-${name}`, "bodyShell", "#e11d2e", [side * 0.6, 0.875, -2.3], [0.42, 0.085, 0.03], SHELL);
  box(`tail-light-core-${name}`, "bodyShell", "#ff8a8a", [side * 0.6, 0.875, -2.318], [0.36, 0.02, 0.01], SHELL);
  box(`rear-vent-${name}`, "bodyShell", TRIM, [side * 0.66, 0.5, -2.32], [0.14, 0.2, 0.03], SHELL);
}
box("tail-face", "bodyShell", PAINT, [0, 0.83, -2.27], [1.58, 0.28, 0.05], SHELL);
box("tail-bumper", "bodyShell", PAINT, [0, 0.57, -2.28], [1.58, 0.26, 0.07], SHELL);
box("tail-diffuser", "bodyShell", TRIM, [0, 0.36, -2.24], [1.4, 0.18, 0.09], SHELL);
for (let i = 0; i < 4; i++) box(`diffuser-fin-${i}`, "bodyShell", "#262b33", [-0.48 + i * 0.32, 0.3, -2.28], [0.016, 0.13, 0.14], SHELL);
box("tail-badge", "bodyShell", RED, [0, 0.88, -2.3], [0.1, 0.075, 0.012], SHELL);
box("plate", "bodyShell", "#d1d5db", [0, 0.68, -2.32], [0.32, 0.13, 0.012], SHELL);

/* ---- Under the skin ---- */
const crank: V3 = [0.06, 0.36, 1.42];
box("floor", "chassis", "#2a2f37", [0, 0.19, -0.35], [1.5, 0.03, 2.4], { metalness: 0.4 });
box("dash", "chassis", "#1c2027", [0, 0.86, 0.6], [1.4, 0.17, 0.3]);
cyl("steering-wheel", "chassis", "#0f1217", [0.38, 0.88, 0.3], [0.34, 0.03, 0.34], { rotation: [1.25, 0, 0] });
box("firewall", "chassis", "#2a2f37", [0, 0.55, 0.9], [1.3, 0.66, 0.03]);
box("rear-bench", "chassis", "#20242b", [0, 0.45, -1.0], [1.2, 0.18, 0.46], { roughness: 0.9 });
// Ahead of the engine, so it no longer runs through the differential.
box("front-crossmember", "chassis", "#59616d", [0, 0.21, 1.7], [1.0, 0.07, 0.16], { metalness: 0.5 });
box("rear-beam", "chassis", "#59616d", [0, 0.28, -1.368], [1.0, 0.09, 0.12], { metalness: 0.5 });
for (const [side, name] of SIDES) {
  box(`frame-rail-${name}`, "chassis", "#59616d", [side * 0.53, 0.42, 1.55], [0.07, 0.1, 1.15], { metalness: 0.5 });
  box(`seat-${name}`, "chassis", RED, [side * 0.38, 0.45, -0.12], [0.46, 0.16, 0.5], { roughness: 0.9 });
  box(`seat-back-${name}`, "chassis", RED, [side * 0.38, 0.8, -0.4], [0.44, 0.66, 0.13], { rotation: [-0.24, 0, 0], roughness: 0.9 });
  cyl(`half-shaft-${name}`, "chassis", "#9ca3af", [side * 0.48, 0.323, 1.32], [0.045, 0.42, 0.045], { rotation: [0, 0, Math.PI / 2], metalness: 0.7, label: "Front drive shaft" });
}

/* ---- Sideways four-cylinder: front face left open so the moving pistons stay visible ---- */
const METAL: Look = { slotId: "induction", metalness: 0.7, roughness: 0.4 };
box("oil-pan", "engineBlock", "#6b7280", [0.06, 0.25, 1.42], [0.44, 0.09, 0.3], METAL);
box("engine-back-wall", "engineBlock", "#7b8592", [0.06, 0.48, 1.3], [0.46, 0.34, 0.03], METAL);
box("engine-end-plate", "engineBlock", "#7b8592", [-0.18, 0.47, 1.42], [0.03, 0.36, 0.28], METAL);
box("timing-cover", "engineBlock", "#8b95a3", [0.3, 0.47, 1.42], [0.03, 0.36, 0.26], METAL);
box("cylinder-head", "engineBlock", "#9aa4b2", [0.06, 0.685, 1.42], [0.48, 0.07, 0.25], METAL);
box("valve-cover", "engineBlock", RED, [0.06, 0.75, 1.42], [0.48, 0.07, 0.23], { ...METAL, metalness: 0.25, label: "2.0L turbo four-cylinder" });
for (let i = 0; i < 4; i++) box(`coil-pack-${i}`, "engineBlock", "#14171c", [-0.1 + i * 0.105, 0.795, 1.42], [0.06, 0.025, 0.09], METAL);
cyl("oil-cap", "engineBlock", "#14171c", [0.26, 0.8, 1.48], [0.05, 0.035, 0.05], METAL);
box("gearbox", "engineBlock", "#8b95a3", [-0.38, 0.37, 1.4], [0.36, 0.3, 0.34], { metalness: 0.6, label: "Gearbox: sends the push to the front wheels" });
for (const [id, y, z, d] of [["crank", 0.36, 1.42, 0.15], ["alternator", 0.55, 1.52, 0.1], ["pump", 0.56, 1.36, 0.1]] as const) {
  cyl(`pulley-${id}`, "engineBlock", "#1f242c", [0.34, y, z], [d, 0.03, d], { ...METAL, rotation: [0, 0, Math.PI / 2] });
}
for (let i = 0; i < 4; i++) pipe(`intake-runner-${i}`, "intakeExhaust", "#343b47", 0.05, [[-0.1 + i * 0.105, 0.67, 1.3], [-0.1 + i * 0.105, 0.72, 1.17]], METAL);
box("intake-plenum", "intakeExhaust", "#252a33", [0.06, 0.72, 1.12], [0.48, 0.11, 0.11], METAL);
cyl("throttle", "intakeExhaust", "#cbd5e1", [-0.23, 0.72, 1.12], [0.09, 0.1, 0.09], { ...METAL, rotation: [0, 0, Math.PI / 2], metalness: 0.85 });
for (let i = 0; i < 4; i++) pipe(`manifold-${i}`, "intakeExhaust", "#8a6a50", 0.036, [[-0.1 + i * 0.105, 0.67, 1.55], [0.06 + (i - 1.5) * 0.05, 0.6, 1.62]], { slotId: "exhaust", metalness: 0.5 });
box("battery", "chassis", "#1b1f26", [0.5, 0.68, 1.12], [0.2, 0.18, 0.22]);
box("fuse-box", "chassis", "#111418", [-0.5, 0.72, 1.1], [0.18, 0.12, 0.22]);

/* ---- Five ways to feed it ---- */
const induct = (variant: string, label: string): Look => ({ slotId: "induction", onlyVariants: [variant], label, metalness: 0.5, roughness: 0.4 });
{
  const look = induct("na", "Turbo removed");
  box("na-cover-plate", "engineSwap", "#59616d", [0.06, 0.58, 1.64], [0.26, 0.09, 0.05], look);
  pipe("na-duct", "engineSwap", "#1b1f26", 0.085, [[-0.29, 0.72, 1.12], [-0.42, 0.74, 1.24], [-0.42, 0.7, 1.55]], look);
  box("na-airbox", "engineSwap", "#1b1f26", [-0.42, 0.68, 1.72], [0.3, 0.18, 0.28], look);
}
{
  const v = "small-single-turbo";
  turbo("small-turbo", v, [0.1, 0.55, 1.7], 0.15, "x", 1, "Factory turbo: quick to wake up");
  pipe("small-intake", "engineSwap", "#1b1f26", 0.075, [[0.22, 0.55, 1.7], [0.42, 0.62, 1.7]], induct(v, "Air pipe"));
  box("small-airbox", "engineSwap", "#1b1f26", [0.45, 0.7, 1.58], [0.26, 0.16, 0.3], induct(v, "Factory airbox"));
  pipe("small-to-cooler", "engineSwap", "#cbd5e1", 0.055, [[0.16, 0.48, 1.72], [0.42, 0.36, 1.86], [0.42, 0.36, 2.0]], induct(v, "Boost pipe"));
}
{
  const v = "big-single-turbo";
  turbo("big-turbo", v, [0.08, 0.62, 1.78], 0.24, "x", 1, "Big turbo: waits, then hits hard");
  pipe("big-riser", "engineSwap", "#8a5a3c", 0.07, [[0.02, 0.58, 1.63], [-0.02, 0.6, 1.74]], { ...induct(v, "Exhaust feed"), glowRole: "turbo" });
  cone("big-filter", "engineSwap", RED, [0.37, 0.62, 1.78], [0.19, 0.16, 0.19], { ...induct(v, "Air filter"), rotation: [0, 0, -Math.PI / 2], roughness: 0.9 });
  pipe("big-to-cooler", "engineSwap", "#e2e8f0", 0.075, [[0.18, 0.51, 1.8], [0.44, 0.4, 1.88], [0.44, 0.36, 2.0]], induct(v, "Boost pipe"));
}
{
  const v = "twin-turbo";
  for (const [side, name] of SIDES) {
    turbo(`twin-turbo-${name}`, v, [0.06 + side * 0.17, 0.57, 1.72], 0.14, "x", side, "One of two medium turbos");
    cone(`twin-filter-${name}`, "engineSwap", RED, [0.06 + side * 0.36, 0.57, 1.72], [0.12, 0.11, 0.12], { ...induct(v, "Air filter"), rotation: [0, 0, -side * Math.PI / 2], roughness: 0.9 });
    pipe(`twin-to-cooler-${name}`, "engineSwap", "#cbd5e1", 0.052, [[0.06 + side * 0.23, 0.51, 1.74], [0.06 + side * 0.36, 0.38, 1.88], [side * 0.4, 0.36, 2.0]], induct(v, "Boost pipe"));
  }
}
{
  const look = induct("supercharger", "Supercharger: instant push, driven by a belt");
  box("blower-case", "engineSwap", "#d5dbe3", [0.06, 0.6, 1.68], [0.38, 0.17, 0.18], { ...look, metalness: 0.85, roughness: 0.25 });
  for (let i = 0; i < 6; i++) box(`blower-fin-${i}`, "engineSwap", "#9aa5b4", [-0.08 + i * 0.056, 0.695, 1.68], [0.02, 0.022, 0.17], { ...look, metalness: 0.8 });
  cyl("blower-pulley", "engineSwap", "#1f242c", [0.31, 0.6, 1.68], [0.12, 0.04, 0.12], { ...look, rotation: [0, 0, Math.PI / 2] });
  box("blower-belt", "engineSwap", "#0b0d11", [0.335, 0.52, 1.55], [0.03, 0.01, 0.3], { ...look, rotation: [-0.75, 0, 0] });
  pipe("blower-duct", "engineSwap", "#1b1f26", 0.085, [[-0.12, 0.62, 1.68], [-0.38, 0.66, 1.72]], look);
  cone("blower-filter", "engineSwap", RED, [-0.44, 0.67, 1.73], [0.16, 0.16, 0.16], { ...look, rotation: [0, 0, Math.PI / 2], roughness: 0.9 });
}
for (const variant of ["small-single-turbo", "big-single-turbo", "twin-turbo", "supercharger"]) {
  pipe(`return-${variant}`, "engineSwap", variant === "small-single-turbo" ? "#1b1f26" : "#d5dbe3", 0.062, [[-0.44, 0.36, 2.0], [-0.6, 0.45, 1.82], [-0.58, 0.68, 1.4], [-0.3, 0.72, 1.12]], induct(variant, "Cooled air going back to the engine"));
}

/* ---- Cooling, exhaust, diff, aero ---- */
const cool = (variant: string, label: string): Look => ({ slotId: "cooling", onlyVariants: [variant], label, metalness: 0.6, roughness: 0.45 });
box("radiator-stock", "cooling", "#3b424d", [0, 0.48, 1.97], [0.7, 0.34, 0.04], cool("stock", "Factory radiator"));
box("cooler-stock", "cooling", "#8f99a7", [0, 0.35, 2.06], [0.72, 0.13, 0.06], { ...cool("stock", "Factory boost cooler"), glowRole: "intercooler" });
box("radiator-big", "cooling", "#aab4c2", [0, 0.49, 1.95], [0.94, 0.36, 0.07], cool("big-fmic-radiator", "Big radiator"));
box("cooler-big", "cooling", "#d7dee8", [0, 0.36, 2.1], [0.82, 0.26, 0.11], { ...cool("big-fmic-radiator", "Big boost cooler: chills squeezed air"), glowRole: "intercooler" });
for (let i = 0; i < 8; i++) box(`cooler-fin-${i}`, "cooling", "#7d8896", [0, 0.255 + i * 0.03, 2.158], [0.78, 0.008, 0.01], cool("big-fmic-radiator", "Big boost cooler"));
for (const [side, name] of SIDES) box(`cooler-tank-${name}`, "cooling", "#eef2f7", [side * 0.44, 0.36, 2.1], [0.08, 0.28, 0.13], cool("big-fmic-radiator", "Big boost cooler"));
{
  const dull: Look = { slotId: "exhaust", onlyVariants: ["stock"], label: "Factory triple exhaust", metalness: 0.5, roughness: 0.6 };
  const free: Look = { slotId: "exhaust", onlyVariants: ["high-flow-exhaust"], label: "Free-flowing triple exhaust", metalness: 0.85, roughness: 0.22 };
  pipe("exhaust-stock", "intakeExhaust", "#6b7280", 0.055, [[0, 0.5, 1.66], [0, 0.18, 1.55], [0, 0.15, 0.8], [0, 0.15, -1.1], [0, 0.26, -1.65]], dull);
  box("muffler-stock", "intakeExhaust", "#59616d", [0, 0.3, -1.88], [0.72, 0.16, 0.34], dull);
  pipe("exhaust-free", "intakeExhaust", "#d5dbe3", 0.08, [[0, 0.5, 1.66], [0, 0.18, 1.55], [0, 0.15, 0.8], [0, 0.15, -1.1], [0, 0.3, -1.75]], free);
  cyl("muffler-free", "intakeExhaust", "#e2e8f0", [0, 0.3, -1.93], [0.18, 0.36, 0.18], { ...free, rotation: [Math.PI / 2, 0, 0] });
  for (const [i, x] of [-0.13, 0, 0.13].entries()) {
    for (const [variant, dia, color, look] of [["stock", 0.095, "#9aa4b2", dull], ["free", 0.122, "#5b7fd1", free]] as const) {
      const d = i === 1 ? dia * 1.12 : dia;
      cyl(`tip-${variant}-${i}`, "intakeExhaust", color, [x, 0.36, -2.29], [d, 0.17, d], { ...look, rotation: [Math.PI / 2, 0, 0] });
      cyl(`tip-hole-${variant}-${i}`, "intakeExhaust", "#07090c", [x, 0.36, -2.377], [d * 0.8, 0.006, d * 0.8], { ...look, rotation: [Math.PI / 2, 0, 0] });
    }
  }
}
for (const [variant, color, label] of [["open", "#6b7280", "Open differential"], ["helical-lsd", "#2563eb", "Factory geared limited-slip differential"], ["clutch-2way-lsd", RED, "Clutch limited-slip differential"]] as const) {
  const look: Look = { slotId: "differential", onlyVariants: [variant], label, metalness: 0.6, roughness: 0.4 };
  cyl(`diff-${variant}`, "chassis", color, [-0.24, 0.3, 1.24], [0.23, 0.17, 0.23], { ...look, rotation: [0, 0, Math.PI / 2] });
  for (let i = 0; i < (variant === "open" ? 1 : 3); i++) cyl(`diff-ring-${variant}-${i}`, "chassis", "#cbd5e1", [-0.29 + i * 0.05, 0.3, 1.24], [0.245, 0.014, 0.245], { ...look, rotation: [0, 0, Math.PI / 2] });
}
{
  const plain: Look = { slotId: "aero", onlyVariants: ["stock"], label: "Factory rear wing", roughness: 0.4 };
  const track: Look = { slotId: "aero", onlyVariants: ["track-aero"], label: "Track wing and splitter", metalness: 0.3, roughness: 0.35 };
  box("wing-stock", "aero", TRIM, [0, 1.24, -2.16], [1.34, 0.03, 0.22], { ...plain, rotation: [0.08, 0, 0] });
  box("wing-track", "aero", "#16191f", [0, 1.46, -2.2], [1.66, 0.028, 0.3], { ...track, rotation: [0.16, 0, 0] });
  box("wing-track-flap", "aero", RED, [0, 1.502, -2.35], [1.64, 0.018, 0.08], { ...track, rotation: [0.5, 0, 0] });
  box("splitter", "aero", "#16191f", [0, 0.165, 2.2], [1.64, 0.022, 0.36], track);
  for (const [side, name] of SIDES) {
    box(`wing-stock-post-${name}`, "aero", TRIM, [side * 0.5, 1.12, -2.12], [0.03, 0.24, 0.12], { ...plain, rotation: [0.2, 0, 0] });
    box(`wing-stock-end-${name}`, "aero", TRIM, [side * 0.67, 1.225, -2.16], [0.025, 0.09, 0.24], plain);
    box(`wing-track-post-${name}`, "aero", "#2b3038", [side * 0.46, 1.23, -2.14], [0.022, 0.46, 0.12], { ...track, rotation: [0.12, 0, 0] });
    box(`wing-track-end-${name}`, "aero", "#16191f", [side * 0.84, 1.45, -2.22], [0.018, 0.17, 0.36], track);
    box(`skirt-${name}`, "aero", "#16191f", [side * 0.95, 0.14, 0], [0.12, 0.02, 1.92], track);
    for (let i = 0; i < 2; i++) box(`dive-plane-${name}-${i}`, "aero", "#16191f", [side * 0.89, 0.36 + i * 0.14, 2.02], [0.13, 0.014, 0.24], { ...track, rotation: [0.32, side * -0.5, 0] });
  }
}
buildCorners({ axleZ: 1.368, halfTrack: 0.805, wheelR: 0.323, rimR: 0.241, rim: "#363b45", spokes: 10, spokeWidth: 0.024, calipers: [RED, "#eab308", "#1d4ed8"], springs: ["#1f242c", RED, "#eab308"] });

/* ---- What you can change ---- */
const SLOTS: readonly ModSlot[] = [
  {
    id: "induction", group: "Engine", label: "Air feed", cameraPresetId: "engine-bay", needsCoverOpen: true, defaultOptionId: "small-single-turbo", knobs: [BOOST_KNOB],
    plainWhatItDoes: "Decides how air gets into this small engine. The turbo is the reason a 2.0L can keep up with much bigger ones.",
    options: [
      option("induction", "na", "No turbo", "No turbo", { whatYouFeel: "Very direct and gentle. Your foot and the engine are perfectly in step, and the front tyres rarely spin.", theCatch: "You give up a large part of the power. This is a small engine without its helper.", lb: -28, usd: 900 }),
      option("induction", "small-single-turbo", "Factory turbo", "Factory", { whatYouFeel: "Wakes up early and gives a solid shove through the middle of the revs, where you drive most of the time.", theCatch: "It is small, so there is only so much more air it can give you near the top.", lb: 0, usd: 0 }),
      option("induction", "big-single-turbo", "Big single turbo", "Big turbo", { whatYouFeel: "Calm at first, then a wild rush in the top half of the revs.", theCatch: "You wait about a second for it to spin up, and the front tyres have to steer and handle all that power at once.", lb: 18, usd: 5200 }),
      option("induction", "twin-turbo", "Twin turbo", "Twin turbo", { whatYouFeel: "Stronger than factory and still quick to respond, with a push that holds on longer.", theCatch: "A tight squeeze on a four-cylinder. It is a lot of parts and heat for a small engine bay.", lb: 14, usd: 7600 }),
      option("induction", "supercharger", "Supercharger", "Supercharger", { whatYouFeel: "Push from the instant you touch the pedal, with no waiting at all.", theCatch: "It replaces the turbo and makes a bit less power than the factory setup, because the engine has to turn it with a belt. It is also the heaviest choice.", lb: 40, usd: 4900 }),
    ],
  },
  {
    id: "brakes", group: "Wheels", label: "Brakes", cameraPresetId: "front-wheel", defaultOptionId: "stock-iron",
    plainWhatItDoes: "Turns speed into heat. Bigger or tougher discs can take more heat before they stop gripping.",
    options: [
      option("brakes", "stock-iron", "Factory red Brembos", "Red Brembos", { whatYouFeel: "Strong bite straight away and an easy pedal to judge. These are already good brakes.", theCatch: "After many hard stops in a row the iron discs get too hot and stops grow longer.", lb: 0, wheelLb: 0, usd: 0 }),
      option("brakes", "slotted-big-brake", "Big slotted brakes", "Big brakes", { whatYouFeel: "Stop after stop, the pedal feels the same. Bigger discs have more metal to soak up heat.", theCatch: "A little more weight in each wheel, so bumps take slightly longer to settle.", lb: 16, wheelLb: 4, usd: 3100 }),
      option("brakes", "carbon-ceramic", "Carbon-ceramic brakes", "Carbon", { whatYouFeel: "Far lighter wheels, so the car feels nimble over rough roads, and they do not mind heat.", theCatch: "The first cold stop is longer because they need warmth to grab. They cost a fortune for a hatchback.", lb: -48, wheelLb: -12, usd: 9200 }),
    ],
  },
  {
    id: "tires", group: "Wheels", label: "Tyres", cameraPresetId: "front-wheel", defaultOptionId: "summer-hp",
    plainWhatItDoes: "The front pair here has to pull, steer and do most of the stopping, so tyres matter even more than usual.",
    options: [
      option("tires", "street-all-season", "All-season tyres", "All-season", { whatYouFeel: "Relaxed and dependable in rain and cold weather.", theCatch: "The front tyres spin more easily when you floor it, and corners feel softer.", lb: 0, wheelLb: 0, usd: 800 }),
      option("tires", "summer-hp", "Factory summer tyres", "Summer", { whatYouFeel: "Crisp steering and a firm hold on a warm road.", theCatch: "Not for freezing weather, and only average in heavy rain.", lb: 0, wheelLb: 0, usd: 0 }),
      option("tires", "semi-slick", "Track tyres", "Track", { whatYouFeel: "The nose goes exactly where you point it, and far less power is lost to wheelspin.", theCatch: "On a wet road they float and grip worse than normal tyres. They also wear out fast, front pair first.", lb: -4, wheelLb: -1, usd: 1500 }),
    ],
  },
  {
    id: "suspension", group: "Chassis", label: "Springs and shocks", cameraPresetId: "front-wheel", defaultOptionId: "stock", knobs: SUSPENSION_KNOBS,
    plainWhatItDoes: "Holds the car up and keeps the tyres pressed on the road over bumps and through corners.",
    options: [
      option("suspension", "stock", "Factory suspension", "Factory", { whatYouFeel: "Firm but livable, even on a rough commute.", theCatch: "When you floor it the nose lifts, which takes weight off the wheels doing the work.", lb: 0, usd: 0 }),
      option("suspension", "sport-springs", "Lowering springs", "Lowered", { whatYouFeel: "Sits an inch lower and rocks back less, so the front tyres hold on better.", theCatch: "A firmer ride with nothing to adjust.", lb: -3, usd: 350 }),
      option("suspension", "coilovers", "Adjustable coilovers", "Coilovers", { whatYouFeel: "Turns in sharply and stays level. You choose the height, stiffness and wheel lean with the sliders.", theCatch: "Go too low and it bangs off its rubber stops instead of soaking up bumps.", lb: -12, wheelLb: -2, usd: 2100 }),
    ],
  },
  {
    id: "differential", group: "Drivetrain", label: "Front differential", cameraPresetId: "front-low", defaultOptionId: "helical-lsd",
    plainWhatItDoes: "Splits the engine's push between the two front wheels, the same two that steer.",
    options: [
      option("differential", "open", "Open differential", "Open", { whatYouFeel: "Light, easy steering at any speed.", theCatch: "Floor it out of a corner and the inside tyre just spins. The car pushes wide instead of pulling forward.", lb: -6, usd: 300 }),
      option("differential", "helical-lsd", "Factory geared limited-slip", "Geared", { whatYouFeel: "The car pulls itself around the corner when you get on the power. This is the factory car's best trick.", theCatch: "You can feel a small tug in the steering wheel under full power.", lb: 0, usd: 0 }),
      option("differential", "clutch-2way-lsd", "Clutch limited-slip", "Clutch", { whatYouFeel: "Both front tyres dig in almost as one, for the strongest launch this layout can manage.", theCatch: "The steering fights you in tight turns and tugs harder on uneven roads.", lb: 5, usd: 1600 }),
    ],
  },
  {
    id: "cooling", group: "Engine", label: "Boost cooler", cameraPresetId: "nose", defaultOptionId: "stock",
    plainWhatItDoes: "A turbo heats the air it squeezes. The cooler behind the front grille chills that air again before it is burned.",
    options: [
      option("cooling", "stock", "Factory cooler", "Factory", { whatYouFeel: "Quick response, and plenty for daily driving.", theCatch: "After a few hard runs in a row it is soaked with heat, and you can feel the power sag.", lb: 0, usd: 0 }),
      option("cooling", "big-fmic-radiator", "Big front cooler", "Big cooler", { whatYouFeel: "The sixth hard run feels nearly like the first. It fills the lower grille, so everyone can see it.", theCatch: "More weight on an already heavy nose, and boost arrives a tiny bit later.", lb: 24, usd: 1100 }),
    ],
  },
  {
    id: "exhaust", group: "Engine", label: "Exhaust", cameraPresetId: "rear", defaultOptionId: "stock",
    plainWhatItDoes: "Lets burnt gas out through the three pipes in the middle. That gas also spins the turbo on its way.",
    options: [
      option("exhaust", "stock", "Factory triple exhaust", "Factory", { whatYouFeel: "Civilised, with the signature three-pipe look.", theCatch: "It slows the gas a little, so the turbo takes longer to wake up.", lb: 0, usd: 0 }),
      option("exhaust", "high-flow-exhaust", "Free-flowing triple exhaust", "Free-flow", { whatYouFeel: "The turbo wakes up sooner and the engine pulls harder near the top of the revs.", theCatch: "Noticeably louder, with a drone on the motorway.", lb: -28, usd: 1500 }),
    ],
  },
  {
    id: "aero", group: "Body", label: "Wing and splitter", cameraPresetId: "rear", defaultOptionId: "stock",
    plainWhatItDoes: "Uses rushing air to press the car onto the road.",
    options: [
      option("aero", "stock", "Factory rear wing", "Factory", { whatYouFeel: "Steady at speed without slowing you down much.", theCatch: "It is a compromise, so it adds less grip than a proper track wing.", lb: 0, usd: 0 }),
      option("aero", "track-aero", "Track wing kit", "Track wing", { whatYouFeel: "Fast bends feel calmer because air is pushing both ends of the car down.", theCatch: "It catches the wind on long straights and does very little in slow corners.", lb: 22, usd: 2200 }),
    ],
  },
];

export const CIVIC_TYPE_R_PACK: ModdableItemPack = {
  id: "civic-type-r", category: "cars", name: "Civic Type R", subtitle: "2.0L turbo, front-wheel drive", yearLabel: "2023 style", accent: RED,
  plainPitch: "A practical hatchback that turns like a race car. The front wheels pull, steer and stop, so every upgrade is really about helping those two tyres.",
  specs: {
    kind: "car", drivetrain: "FWD",
    curbWeightLb: reference(3188, "lb"), frontWeightPct: estimated(62, "%", "Engine and gearbox both sit over the front wheels."), wheelbaseIn: reference(107.7, "in"), cgHeightIn: estimated(20, "in"),
    baseHp: reference(315, "hp"), baseHpRpm: 6500, baseTorqueLbFt: reference(310, "lb-ft"), baseTorqueRpm: 2600, redlineRpm: 7000, idleRpm: 800,
    stockInduction: "small-single-turbo", stockBrakes: "stock-iron", stockTires: "summer-hp", stockDiff: "helical-lsd", stockSuspension: "stock", stockCooling: "stock", stockExhaust: "stock", stockAero: "stock",
    cornerUnsprungLb: 90, dragCdA: 0.72, gearRatios: [3.63, 2.12, 1.53, 1.13, 0.91, 0.73], finalDrive: 3.84,
  },
  slots: SLOTS,
  presets: [
    { id: "factory", name: "Factory", tagline: "Already one of the best front-drive cars around.", selections: { induction: "small-single-turbo", brakes: "stock-iron", tires: "summer-hp", suspension: "stock", differential: "helical-lsd", cooling: "stock", exhaust: "stock", aero: "stock" }, tuning: { boostTarget: 0, rideHeightIn: -1.2, stiffness: 5, camberDeg: -0.7 } },
    { id: "quick-street", name: "Quick Street", tagline: "More shove, still easy to live with.", selections: { induction: "small-single-turbo", brakes: "stock-iron", tires: "summer-hp", suspension: "sport-springs", differential: "helical-lsd", cooling: "big-fmic-radiator", exhaust: "high-flow-exhaust", aero: "stock" }, tuning: { boostTarget: 3, rideHeightIn: -1.2, stiffness: 5, camberDeg: -1.2 } },
    { id: "corner-hunter", name: "Corner Hunter", tagline: "Little extra power, lots of extra grip.", selections: { induction: "small-single-turbo", brakes: "slotted-big-brake", tires: "semi-slick", suspension: "coilovers", differential: "helical-lsd", cooling: "big-fmic-radiator", exhaust: "stock", aero: "track-aero" }, tuning: { boostTarget: 0, rideHeightIn: -1.4, stiffness: 6.5, camberDeg: -2.5 } },
    { id: "big-turbo-hero", name: "Big Turbo Hero", tagline: "Wait for it, then hold on to the wheel.", selections: { induction: "big-single-turbo", brakes: "slotted-big-brake", tires: "semi-slick", suspension: "coilovers", differential: "clutch-2way-lsd", cooling: "big-fmic-radiator", exhaust: "high-flow-exhaust", aero: "stock" }, tuning: { boostTarget: 2, rideHeightIn: -1, stiffness: 7, camberDeg: -1.2 } },
  ],
  cameraPresets: [
    { id: "hero", label: "Whole car", position: [3.7, 1.85, 4.3], target: [0, 0.6, 0.1] },
    { id: "engine-bay", label: "Engine bay", position: [1.05, 1.95, 3.0], target: [0, 0.52, 1.5], openCover: true },
    { id: "front-wheel", label: "Front wheel", position: [2.45, 0.65, 1.95], target: [0.85, 0.34, 1.368] },
    { id: "front-low", label: "Underneath", position: [-0.53, 0.1, 0.89], target: [-0.24, 0.3, 1.24] },
    { id: "nose", label: "Nose", position: [0.75, 0.65, 4.1], target: [0, 0.42, 2] },
    { id: "rear", label: "Back end", position: [2.1, 1.45, -4.6], target: [0, 0.75, -1.95] },
  ],
  rig: {
    lengthM: 4.59, widthM: 1.89, heightM: 1.41, wheelbaseM: 2.736, trackM: 1.61, wheelRadiusM: 0.323, bodyColor: PAINT, accentColor: RED,
    engine: {
      layout: "i4-transverse", cylinders: 4, firingOrderDeg: [0, 540, 180, 360], center: crank, rotationY: Math.PI / 2, boreScale: 0.84, strokeAmp: 0.043, crankRadius: 0.043,
      hasBeltPulley: true, hasCoolingFan: true, coverHinge: [0, 0.95, 1.07], coverOpenAngleDeg: -58, coverAxis: "x",
    },
    parts,
  },
};

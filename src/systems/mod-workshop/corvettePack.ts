/**
 * Universal Modification Workshop — Corvette V8 pack (plain data, no Three.js, no Builder imports).
 * 6.2L V8 with the engine behind the front axle, a forward-tipping hood and five ways to feed it air.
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
const PAINT = "#f2b705";
const TRIM = "#15181e";
const BODY: BodyShape = {
  axleZ: 1.355, wheelR: 0.34, archR: 0.42, nose: 2.27, tail: -2.2, tuck: 0.07, lean: 0.62,
  half: [[-2.2, 0.82], [-2, 0.9], [-1.355, 0.96], [-0.75, 0.925], [0.3, 0.905], [0.95, 0.93], [1.355, 0.945], [1.85, 0.9], [2.12, 0.79], [2.27, 0.64]],
  sill: [[-2.2, 0.4], [-1.76, 0.26], [-1, 0.15], [1.8, 0.15], [2.27, 0.17]],
  crease: [[-2.2, 0.72], [-1.355, 0.76], [-0.5, 0.68], [0.8, 0.64], [1.355, 0.73], [1.9, 0.6], [2.27, 0.46]],
  belt: [[-2.2, 0.93], [-1.9, 0.955], [-1.355, 0.95], [-0.6, 0.89], [0.4, 0.86], [0.95, 0.86], [1.355, 0.845], [1.8, 0.74], [2.1, 0.62], [2.27, 0.52]],
  roof: [[-1.85, 0.965], [-1.3, 1.1], [-0.7, 1.205], [-0.35, 1.232], [0, 1.22], [0.18, 1.17], [0.86, 0.875]],
  screenZ: 0.1, rearGlassZ: -0.7, pillarsZ: [-0.62, -0.5],
};
const HOOD: Line = [[0.88, 0.9], [1.3, 0.895], [1.7, 0.815], [2.0, 0.71], [2.14, 0.635]];
buildBody(BODY, PAINT, TRIM);
buildDeck(BODY, "fender-top", PAINT, steps(0.86, 2.27, 7), 0.6);
buildDeck(BODY, "tail-deck", PAINT, [-2.2, -2, -1.84], 0);
buildDeck(BODY, "haunch", PAINT, steps(-1.84, -1.1, 3), 0.7);

// The long hood tips forward, hinged at the nose.
skin("hood", "cover", PAINT, [0.88, 1.1, 1.3, 1.5, 1.7, 1.85, 2, 2.14], HOOD, 0, () => 1.2, SHELL);
skin("hood-ridge", "cover", PAINT, [0.9, 1.3, 1.7, 1.95], HOOD.map(([z, y]) => [z, y + 0.022] as const), 0, (z) => 0.62 - (z - 0.9) * 0.22, SHELL);
for (let i = 0; i < 4; i++) box(`hood-vent-${i}`, "cover", "#0b0d11", [0, at(HOOD, 1.42 + i * 0.07) + 0.026, 1.42 + i * 0.07], [0.36, 0.012, 0.035], { ...SHELL, rotation: [0.22, 0, 0] });

box("nose-bar", "bodyShell", PAINT, [0, 0.47, 2.25], [1.3, 0.1, 0.07], SHELL);
box("nose-under-hood", "bodyShell", PAINT, [0, 0.565, 2.2], [1.24, 0.12, 0.1], { ...SHELL, rotation: [-0.5, 0, 0] });
box("nose-chin", "bodyShell", PAINT, [0, 0.2, 2.26], [1.28, 0.06, 0.08], SHELL);
for (let i = 0; i < 4; i++) box(`grille-bar-${i}`, "bodyShell", "#090b0f", [0, 0.26 + i * 0.05, 2.25], [0.86, 0.014, 0.04], SHELL);
box("grille-back", "bodyShell", "#050608", [0, 0.33, 2.13], [1.1, 0.02, 0.02], SHELL);
box("nose-badge", "bodyShell", "#dc2626", [0, 0.475, 2.29], [0.09, 0.045, 0.012], SHELL);
for (const [side, name] of SIDES) {
  box(`corner-intake-${name}`, "bodyShell", "#0a0c10", [side * 0.53, 0.31, 2.255], [0.18, 0.15, 0.04], SHELL);
  box(`headlight-${name}`, "bodyShell", "#0c1016", [side * 0.72, 0.64, 2.04], [0.17, 0.03, 0.34], { ...SHELL, rotation: [0.44, side * -0.36, side * -0.22] });
  for (let i = 0; i < 2; i++) box(`headlight-lamp-${name}-${i}`, "bodyShell", "#f8fafc", [side * (0.7 + i * 0.035), 0.625 + i * 0.045, 2.1 - i * 0.12], [0.07, 0.03, 0.07], { ...SHELL, rotation: [0.44, side * -0.36, 0] });
  box(`side-vent-${name}`, "bodyShell", "#090b0f", [side * 0.912, 0.55, 0.78], [0.03, 0.22, 0.17], { ...SHELL, rotation: [0.35, 0, 0] });
  box(`side-vent-blade-${name}`, "bodyShell", PAINT, [side * 0.925, 0.56, 0.75], [0.025, 0.03, 0.2], { ...SHELL, rotation: [0.35, 0, 0] });
  box(`door-seam-front-${name}`, "bodyShell", "#1b1e24", [side * 0.905, 0.5, 0.56], [0.012, 0.56, 0.01], SHELL);
  box(`door-seam-rear-${name}`, "bodyShell", "#1b1e24", [side * 0.913, 0.52, -0.6], [0.012, 0.58, 0.01], SHELL);
  box(`door-handle-${name}`, "bodyShell", TRIM, [side * 0.9, 0.76, -0.45], [0.02, 0.035, 0.15], SHELL);
  box(`mirror-${name}`, "bodyShell", PAINT, [side * 0.96, 0.95, 0.42], [0.18, 0.1, 0.12], SHELL);
  box(`mirror-arm-${name}`, "bodyShell", TRIM, [side * 0.87, 0.89, 0.42], [0.12, 0.03, 0.05], SHELL);
  box(`sill-${name}`, "bodyShell", TRIM, [side * 0.88, 0.14, 0], [0.08, 0.05, 1.86], SHELL);
  for (let i = 0; i < 2; i++) {
    box(`tail-light-${name}-${i}`, "bodyShell", "#e11d2e", [side * (0.4 + i * 0.22), 0.775, -2.215], [0.17, 0.085, 0.03], SHELL);
    box(`tail-light-core-${name}-${i}`, "bodyShell", "#ff7a7a", [side * (0.4 + i * 0.22), 0.775, -2.233], [0.1, 0.03, 0.01], SHELL);
  }
}
box("tail-face", "bodyShell", PAINT, [0, 0.79, -2.18], [1.56, 0.24, 0.05], SHELL);
box("tail-bumper", "bodyShell", PAINT, [0, 0.57, -2.2], [1.56, 0.22, 0.08], SHELL);
box("tail-lower", "bodyShell", TRIM, [0, 0.38, -2.17], [1.44, 0.18, 0.07], SHELL);
box("plate", "bodyShell", "#e5e7eb", [0, 0.58, -2.245], [0.32, 0.13, 0.012], SHELL);

/* ---- Under the skin ---- */
const crank: V3 = [0, 0.34, 1.02];
box("floor", "chassis", "#2a2f37", [0, 0.17, -0.25], [1.5, 0.03, 2.1], { metalness: 0.4 });
for (const [side, name] of SIDES) {
  box(`frame-rail-${name}`, "chassis", "#59616d", [side * 0.5, 0.24, 1.25], [0.08, 0.1, 1.5], { metalness: 0.5 });
  box(`rear-rail-${name}`, "chassis", "#59616d", [side * 0.5, 0.3, -1.5], [0.08, 0.1, 1.1], { metalness: 0.5 });
  box(`seat-${name}`, "chassis", "#7f1d1d", [side * 0.38, 0.36, -0.3], [0.46, 0.16, 0.5], { roughness: 0.9 });
  box(`seat-back-${name}`, "chassis", "#7f1d1d", [side * 0.38, 0.66, -0.58], [0.44, 0.6, 0.13], { rotation: [-0.28, 0, 0], roughness: 0.9 });
  cyl(`half-shaft-${name}`, "chassis", "#9ca3af", [side * 0.42, 0.34, -1.355], [0.04, 0.5, 0.04], { rotation: [0, 0, Math.PI / 2], metalness: 0.7 });
}
box("dash", "chassis", "#1c2027", [0, 0.78, 0.4], [1.4, 0.16, 0.3]);
cyl("steering-wheel", "chassis", "#0f1217", [0.38, 0.8, 0.12], [0.34, 0.03, 0.34], { rotation: [1.25, 0, 0] });
box("front-crossmember", "chassis", "#59616d", [0, 0.2, 1.4], [1.0, 0.07, 0.14], { metalness: 0.5 });
box("firewall", "chassis", "#2a2f37", [0, 0.5, 0.62], [1.3, 0.62, 0.03]);
cyl("torque-tube", "chassis", "#7b8592", [0, 0.31, -0.35], [0.13, 1.75, 0.13], { rotation: [Math.PI / 2, 0, 0], metalness: 0.6, label: "Drive shaft tube to the rear gearbox" });
box("rear-gearbox", "chassis", "#8b95a3", [0, 0.33, -1.02], [0.34, 0.3, 0.42], { metalness: 0.6 });

/* ---- V8: sides left open so the moving pistons stay visible ---- */
const METAL: Look = { slotId: "induction", metalness: 0.7, roughness: 0.4 };
box("oil-pan", "engineBlock", "#6b7280", [0, 0.22, 1.02], [0.3, 0.1, 0.5], METAL);
box("engine-rear-plate", "engineBlock", "#7b8592", [0, 0.42, 0.74], [0.44, 0.34, 0.04], METAL);
box("timing-cover", "engineBlock", "#8b95a3", [0, 0.42, 1.3], [0.3, 0.32, 0.04], METAL);
box("engine-valley", "engineBlock", "#59616d", [0, 0.5, 1.02], [0.14, 0.05, 0.52], METAL);
for (const [side, name] of SIDES) {
  const tilt = -side * (Math.PI / 4);
  const out = (d: number, z: number, across = 0): V3 => [side * (d + across) * Math.SQRT1_2, crank[1] + (d - across) * Math.SQRT1_2, z];
  box(`cylinder-head-${name}`, "engineBlock", "#9aa4b2", out(0.31, 1.02), [0.17, 0.05, 0.54], { ...METAL, rotation: [0, 0, tilt] });
  box(`valve-cover-${name}`, "engineBlock", "#b91c1c", out(0.37, 1.02), [0.15, 0.07, 0.54], { ...METAL, rotation: [0, 0, tilt], metalness: 0.3, label: "6.2L V8" });
  for (let i = 0; i < 4; i++) {
    const z = 0.83 + i * 0.127;
    box(`coil-pack-${name}-${i}`, "engineBlock", "#14171c", out(0.415, z), [0.06, 0.025, 0.07], { ...METAL, rotation: [0, 0, tilt] });
    pipe(`header-${name}-${i}`, "intakeExhaust", "#a1866f", 0.036, [out(0.29, z, 0.09), [side * 0.4, 0.42, z], [side * 0.42, 0.29, 0.86 + i * 0.03]], { slotId: "exhaust", metalness: 0.6 });
  }
}
for (const [id, x, y, d] of [["crank", 0, 0.34, 0.17], ["alternator", 0.24, 0.52, 0.11], ["pump", 0, 0.52, 0.12], ["idler", -0.22, 0.46, 0.08]] as const) {
  cyl(`pulley-${id}`, "engineBlock", "#1f242c", [x, y, 1.34], [d, 0.035, d], { ...METAL, rotation: [Math.PI / 2, 0, 0] });
}
box("alternator-body", "engineBlock", "#a8b0bb", [0.24, 0.52, 1.27], [0.12, 0.12, 0.1], METAL);

/* ---- Five ways to feed it ---- */
const induct = (variant: string, label: string): Look => ({ slotId: "induction", onlyVariants: [variant], label, metalness: 0.5, roughness: 0.4 });
const FILTER = "#dc2626";
{
  const look = induct("na", "Factory intake");
  box("na-plenum", "engineSwap", "#252a33", [0, 0.67, 1.0], [0.24, 0.11, 0.5], look);
  for (const [side, name] of SIDES) for (let i = 0; i < 4; i++) box(`na-runner-${name}-${i}`, "engineSwap", "#343b47", [side * 0.15, 0.625, 0.83 + i * 0.127], [0.15, 0.06, 0.07], { ...look, rotation: [0, 0, -side * 0.6] });
  cyl("na-throttle", "engineSwap", "#cbd5e1", [0, 0.67, 1.3], [0.12, 0.1, 0.12], { ...look, rotation: [Math.PI / 2, 0, 0], metalness: 0.8 });
  pipe("na-duct", "engineSwap", "#1b1f26", 0.12, [[0, 0.67, 1.36], [0, 0.6, 1.6]], look);
  box("na-airbox", "engineSwap", "#1b1f26", [0, 0.56, 1.72], [0.62, 0.13, 0.24], look);
}
for (const variant of ["small-single-turbo", "big-single-turbo", "twin-turbo"]) {
  const look = induct(variant, "Boost-ready intake");
  box(`${variant}-plenum`, "engineSwap", "#aeb7c4", [0, 0.655, 1.0], [0.26, 0.1, 0.5], look);
  for (let i = 0; i < 4; i++) box(`${variant}-rib-${i}`, "engineSwap", "#8791a0", [0, 0.71, 0.83 + i * 0.12], [0.24, 0.014, 0.03], look);
  cyl(`${variant}-throttle`, "engineSwap", "#e2e8f0", [0, 0.655, 1.29], [0.11, 0.09, 0.11], { ...look, rotation: [Math.PI / 2, 0, 0], metalness: 0.85 });
}
{
  const v = "small-single-turbo";
  turbo("small-turbo", v, [-0.42, 0.56, 1.42], 0.15, "z", 1, "Small turbo: quick to wake up");
  pipe("small-feed", "engineSwap", "#8a5a3c", 0.05, [[-0.42, 0.29, 0.98], [-0.42, 0.42, 1.24], [-0.42, 0.56, 1.32]], { ...induct(v, "Exhaust feed"), glowRole: "turbo" });
  pipe("small-charge", "engineSwap", "#cbd5e1", 0.06, [[-0.34, 0.58, 1.48], [-0.14, 0.655, 1.5], [0, 0.655, 1.34]], induct(v, "Boost pipe"));
  cone("small-filter", "engineSwap", FILTER, [-0.42, 0.56, 1.63], [0.13, 0.14, 0.13], { ...induct(v, "Air filter"), rotation: [Math.PI / 2, 0, 0], roughness: 0.9 });
}
{
  const v = "big-single-turbo";
  turbo("big-turbo", v, [0.02, 0.6, 1.62], 0.25, "x", 1, "Big turbo: waits, then hits hard");
  pipe("big-feed", "engineSwap", "#8a5a3c", 0.075, [[-0.42, 0.29, 0.98], [-0.44, 0.34, 1.45], [-0.26, 0.56, 1.62], [-0.13, 0.6, 1.62]], { ...induct(v, "Exhaust feed"), glowRole: "turbo" });
  pipe("big-charge", "engineSwap", "#e2e8f0", 0.085, [[0.12, 0.69, 1.55], [0.06, 0.7, 1.42], [0, 0.655, 1.33]], induct(v, "Boost pipe"));
  cone("big-filter", "engineSwap", FILTER, [0.34, 0.6, 1.62], [0.2, 0.19, 0.2], { ...induct(v, "Air filter"), rotation: [0, 0, -Math.PI / 2], roughness: 0.9 });
}
{
  const v = "twin-turbo";
  for (const [side, name] of SIDES) {
    turbo(`twin-turbo-${name}`, v, [side * 0.45, 0.52, 1.4], 0.17, "z", 1, "One of two medium turbos");
    pipe(`twin-feed-${name}`, "engineSwap", "#8a5a3c", 0.05, [[side * 0.42, 0.29, 0.98], [side * 0.46, 0.38, 1.2], [side * 0.45, 0.52, 1.29]], { ...induct(v, "Exhaust feed"), glowRole: "turbo" });
    pipe(`twin-charge-${name}`, "engineSwap", "#cbd5e1", 0.06, [[side * 0.37, 0.55, 1.47], [side * 0.18, 0.66, 1.52], [0, 0.66, 1.36]], induct(v, "Boost pipe"));
    cone(`twin-filter-${name}`, "engineSwap", FILTER, [side * 0.45, 0.52, 1.63], [0.14, 0.14, 0.14], { ...induct(v, "Air filter"), rotation: [Math.PI / 2, 0, 0], roughness: 0.9 });
  }
}
{
  const look = induct("supercharger", "Supercharger: instant push, driven by a belt");
  box("blower-base", "engineSwap", "#6b7686", [0, 0.625, 1.0], [0.3, 0.05, 0.52], look);
  box("blower-case", "engineSwap", "#d5dbe3", [0, 0.71, 1.0], [0.28, 0.13, 0.46], { ...look, metalness: 0.85, roughness: 0.25 });
  for (let i = 0; i < 7; i++) box(`blower-fin-${i}`, "engineSwap", "#9aa5b4", [0, 0.783, 0.82 + i * 0.06], [0.27, 0.02, 0.022], { ...look, metalness: 0.8 });
  cyl("blower-snout", "engineSwap", "#aeb7c4", [0, 0.7, 1.28], [0.11, 0.12, 0.11], { ...look, rotation: [Math.PI / 2, 0, 0] });
  cyl("blower-pulley", "engineSwap", "#1f242c", [0, 0.7, 1.35], [0.12, 0.04, 0.12], { ...look, rotation: [Math.PI / 2, 0, 0] });
  for (const [side, name] of SIDES) box(`blower-belt-${name}`, "engineSwap", "#0b0d11", [side * 0.07, 0.52, 1.35], [0.008, 0.36, 0.03], { ...look, rotation: [0, 0, side * 0.06] });
  pipe("blower-duct", "engineSwap", "#1b1f26", 0.1, [[0.16, 0.69, 0.86], [0.34, 0.68, 1.1], [0.36, 0.56, 1.6]], look);
  cone("blower-filter", "engineSwap", FILTER, [0.36, 0.52, 1.72], [0.16, 0.18, 0.16], { ...look, rotation: [Math.PI / 2 + 0.3, 0, 0], roughness: 0.9 });
}

/* ---- Cooling, exhaust, diff, aero ---- */
const cool = (variant: string, label: string): Look => ({ slotId: "cooling", onlyVariants: [variant], label, metalness: 0.6, roughness: 0.45 });
box("radiator-stock", "cooling", "#3b424d", [0, 0.4, 1.98], [0.66, 0.3, 0.05], cool("stock", "Factory radiator"));
box("radiator-big", "cooling", "#aab4c2", [0, 0.39, 1.93], [1.02, 0.34, 0.09], cool("big-fmic-radiator", "Big radiator"));
box("front-cooler", "cooling", "#d7dee8", [0, 0.31, 2.1], [0.84, 0.2, 0.08], { ...cool("big-fmic-radiator", "Boost cooler: chills squeezed air"), glowRole: "intercooler" });
for (let i = 0; i < 7; i++) box(`front-cooler-fin-${i}`, "cooling", "#7d8896", [0, 0.23 + i * 0.027, 2.143], [0.8, 0.008, 0.01], cool("big-fmic-radiator", "Boost cooler"));
for (const [side, name] of SIDES) {
  box(`front-cooler-tank-${name}`, "cooling", "#eef2f7", [side * 0.45, 0.31, 2.1], [0.08, 0.22, 0.1], cool("big-fmic-radiator", "Boost cooler"));
  const dull: Look = { slotId: "exhaust", onlyVariants: ["stock"], label: "Factory exhaust", metalness: 0.5, roughness: 0.6 };
  const free: Look = { slotId: "exhaust", onlyVariants: ["high-flow-exhaust"], label: "Free-flowing exhaust", metalness: 0.85, roughness: 0.22 };
  pipe(`exhaust-stock-${name}`, "intakeExhaust", "#6b7280", 0.055, [[side * 0.42, 0.27, 0.9], [side * 0.2, 0.15, 0.4], [side * 0.2, 0.15, -0.9], [side * 0.4, 0.24, -1.75]], dull);
  box(`muffler-stock-${name}`, "intakeExhaust", "#59616d", [side * 0.4, 0.3, -1.93], [0.4, 0.17, 0.3], dull);
  pipe(`exhaust-free-${name}`, "intakeExhaust", "#d5dbe3", 0.078, [[side * 0.42, 0.27, 0.9], [side * 0.2, 0.15, 0.4], [side * 0.2, 0.15, -0.9], [side * 0.25, 0.27, -1.9]], free);
  cyl(`muffler-free-${name}`, "intakeExhaust", "#e2e8f0", [side * 0.26, 0.29, -1.95], [0.14, 0.26, 0.14], { ...free, rotation: [Math.PI / 2, 0, 0] });
  for (const [i, x] of [0.08, 0.2].entries()) {
    for (const [variant, dia, color, look] of [["stock", 0.085, "#8b95a3", dull], ["free", 0.115, "#5b7fd1", free]] as const) {
      cyl(`tip-${variant}-${name}-${i}`, "intakeExhaust", color, [side * x, 0.33, -2.2], [dia, 0.16, dia], { ...look, rotation: [Math.PI / 2, 0, 0] });
      cyl(`tip-hole-${variant}-${name}-${i}`, "intakeExhaust", "#07090c", [side * x, 0.33, -2.281], [dia * 0.8, 0.006, dia * 0.8], { ...look, rotation: [Math.PI / 2, 0, 0] });
    }
  }
}
for (const [variant, color, label] of [["open", "#6b7280", "Open differential"], ["helical-lsd", "#2563eb", "Factory geared limited-slip differential"], ["clutch-2way-lsd", "#dc2626", "Clutch limited-slip differential"]] as const) {
  const look: Look = { slotId: "differential", onlyVariants: [variant], label, metalness: 0.6, roughness: 0.4 };
  ball(`diff-${variant}`, "chassis", color, [0, 0.34, -1.355], [0.32, 0.29, 0.28], look);
  for (let i = 0; i < (variant === "open" ? 2 : 5); i++) box(`diff-fin-${variant}-${i}`, "chassis", "#cbd5e1", [0, 0.27 + i * 0.035, -1.49], [0.2, 0.01, 0.06], look);
}
{
  const plain: Look = { slotId: "aero", onlyVariants: ["stock"], label: "Factory lip", roughness: 0.4 };
  const track: Look = { slotId: "aero", onlyVariants: ["track-aero"], label: "Track wing and splitter", metalness: 0.3, roughness: 0.35 };
  box("lip-stock", "aero", PAINT, [0, 0.965, -2.17], [1.42, 0.035, 0.1], plain);
  box("wing", "aero", "#16191f", [0, 1.27, -2.12], [1.66, 0.028, 0.3], { ...track, rotation: [0.16, 0, 0] });
  box("wing-flap", "aero", PAINT, [0, 1.312, -2.27], [1.64, 0.018, 0.09], { ...track, rotation: [0.5, 0, 0] });
  box("splitter", "aero", "#16191f", [0, 0.135, 2.2], [1.6, 0.022, 0.36], track);
  for (const [side, name] of SIDES) {
    box(`wing-post-${name}`, "aero", "#2b3038", [side * 0.5, 1.1, -2.08], [0.022, 0.33, 0.12], { ...track, rotation: [0.12, 0, 0] });
    box(`wing-end-${name}`, "aero", "#16191f", [side * 0.84, 1.26, -2.14], [0.018, 0.17, 0.36], track);
    box(`skirt-${name}`, "aero", "#16191f", [side * 0.95, 0.12, 0], [0.12, 0.02, 1.86], track);
    for (let i = 0; i < 2; i++) box(`dive-plane-${name}-${i}`, "aero", "#16191f", [side * 0.88, 0.32 + i * 0.13, 2.02], [0.13, 0.014, 0.24], { ...track, rotation: [0.32, side * -0.5, 0] });
    pipe(`splitter-rod-${name}`, "aero", "#cbd5e1", 0.012, [[side * 0.46, 0.14, 2.33], [side * 0.46, 0.25, 2.28]], track);
  }
}
buildCorners({ axleZ: 1.355, halfTrack: 0.8, wheelR: 0.34, rimR: 0.25, rim: "#2f343d", spokes: 10, spokeWidth: 0.026, calipers: ["#8b95a3", "#dc2626", "#f2b705"], springs: ["#1f242c", "#2563eb", "#dc2626"] });

/* ---- What you can change ---- */
const SLOTS: readonly ModSlot[] = [
  {
    id: "induction", group: "Engine", label: "Air feed", cameraPresetId: "engine-bay", needsCoverOpen: true, defaultOptionId: "na", knobs: [BOOST_KNOB],
    plainWhatItDoes: "Decides how air gets into the V8. More air means more fuel can burn, and that is where power comes from.",
    options: [
      option("induction", "na", "Factory intake", "Factory", { whatYouFeel: "Smooth, instant and predictable. Press the pedal and the V8 answers right away, pulling harder as the revs climb.", theCatch: "There is no pump pushing extra air in, so this is all the power it has.", lb: 0, usd: 0 }),
      option("induction", "small-single-turbo", "Small single turbo", "Small turbo", { whatYouFeel: "A strong shove arrives early, so passing someone takes a tap of the pedal instead of a downshift.", theCatch: "The little fan runs out of breath near the top of the revs, just when the engine wants the most air.", lb: 28, usd: 5200 }),
      option("induction", "big-single-turbo", "Big single turbo", "Big turbo", { whatYouFeel: "Nothing much, then everything at once. Past the middle of the rev range it is the hardest pull here.", theCatch: "You wait about a second for the big fan to spin up, and far more power arrives than the rear tyres can hold in first gear.", lb: 46, usd: 8800 }),
      option("induction", "twin-turbo", "Twin turbo", "Twin turbo", { whatYouFeel: "Two medium fans split the job, one per side of the V8. You get a long, wide push with a much shorter wait than one big turbo.", theCatch: "Twice the plumbing in front of the engine, so there is more heat and more weight over the nose.", lb: 42, usd: 11500 }),
      option("induction", "supercharger", "Supercharger", "Supercharger", { whatYouFeel: "Instant extra push from idle. It feels like someone swapped in a bigger V8.", theCatch: "A belt from the engine has to turn it, so it eats some of the power it makes. It is also the heaviest choice and sits up high.", lb: 68, usd: 7900 }),
    ],
  },
  {
    id: "brakes", group: "Wheels", label: "Brakes", cameraPresetId: "front-wheel", defaultOptionId: "stock-iron",
    plainWhatItDoes: "Turns speed into heat. Bigger or tougher discs can take more heat before they stop gripping.",
    options: [
      option("brakes", "stock-iron", "Factory iron discs", "Factory", { whatYouFeel: "Good, familiar bite from the very first press, even on a cold morning.", theCatch: "Stop hard again and again and they overheat. The pedal still works, but the car takes longer to stop.", lb: 0, wheelLb: 0, usd: 0 }),
      option("brakes", "slotted-big-brake", "Big slotted brakes", "Big brakes", { whatYouFeel: "The eighth hard stop feels nearly like the first. Larger discs spread the heat out and the slots wipe the pads clean.", theCatch: "Each wheel gets heavier, so the car takes slightly longer to settle after a bump.", lb: 16, wheelLb: 4, usd: 3400 }),
      option("brakes", "carbon-ceramic", "Carbon-ceramic brakes", "Carbon", { whatYouFeel: "Much lighter wheels, so bumps feel smaller. They keep biting when iron discs would have given up.", theCatch: "They barely grab until they are warm, so the first cold stop is clearly longer. Very expensive.", lb: -48, wheelLb: -12, usd: 9800 }),
    ],
  },
  {
    id: "tires", group: "Wheels", label: "Tyres", cameraPresetId: "front-wheel", defaultOptionId: "summer-hp",
    plainWhatItDoes: "The only part that touches the road. Turning, stopping and launching all go through here.",
    options: [
      option("tires", "street-all-season", "All-season tyres", "All-season", { whatYouFeel: "Calm and easy in rain or cold. The deep grooves give water somewhere to go.", theCatch: "Less grip on a dry road, so the V8 spins them easily and stops get longer.", lb: 0, wheelLb: 0, usd: 900 }),
      option("tires", "summer-hp", "Factory summer tyres", "Summer", { whatYouFeel: "Sharp steering and strong grip on a warm road. A good match for the factory car.", theCatch: "Only an average choice in heavy rain, and they turn hard and slippery near freezing.", lb: 0, wheelLb: 0, usd: 0 }),
      option("tires", "semi-slick", "Track tyres", "Track", { whatYouFeel: "The car feels glued down. This is the biggest single change you can make to turning and first-stop braking.", theCatch: "Hardly any grooves, so on a wet road they float and grip worse than normal tyres. They wear out quickly.", lb: -4, wheelLb: -1, usd: 1700 }),
    ],
  },
  {
    id: "suspension", group: "Chassis", label: "Springs and shocks", cameraPresetId: "front-wheel", defaultOptionId: "stock", knobs: SUSPENSION_KNOBS,
    plainWhatItDoes: "Holds the car up and keeps the tyres pressed on the road over bumps and through corners.",
    options: [
      option("suspension", "stock", "Factory suspension", "Factory", { whatYouFeel: "A comfortable ride that shrugs off rough roads.", theCatch: "The body leans more in a hard corner, which rolls the tyres onto their edges.", lb: 0, usd: 0 }),
      option("suspension", "sport-springs", "Lowering springs", "Lowered", { whatYouFeel: "Sits an inch lower and leans less, so it turns in with less delay.", theCatch: "You cannot adjust anything, and the ride gets a bit firmer.", lb: -3, usd: 420 }),
      option("suspension", "coilovers", "Adjustable coilovers", "Coilovers", { whatYouFeel: "Flat and quick to settle. You choose the height, stiffness and wheel lean with the sliders.", theCatch: "Easy to overdo. Too low and the wheels run out of room, so the car skips across bumps.", lb: -12, wheelLb: -2, usd: 2600 }),
    ],
  },
  {
    id: "differential", group: "Drivetrain", label: "Rear differential", cameraPresetId: "underside", defaultOptionId: "helical-lsd",
    plainWhatItDoes: "Splits the engine's push between the two rear wheels.",
    options: [
      option("differential", "open", "Budget open differential", "Open", { whatYouFeel: "A cheap, slightly lighter swap that stays smooth and quiet around town.", theCatch: "A step down from factory: push goes to whichever wheel slips first, so one tyre smokes while the other does very little.", lb: -6, usd: 300 }),
      option("differential", "helical-lsd", "Factory geared limited-slip", "Geared", { whatYouFeel: "Gears inside send more push to the tyre that still has grip. You just go forward more and spin less.", theCatch: "If one wheel lifts right off the ground, it cannot help much.", lb: 0, usd: 0 }),
      option("differential", "clutch-2way-lsd", "Clutch limited-slip", "Clutch", { whatYouFeel: "Both rear tyres push almost as one, so launches are strong and slides are easy to hold.", theCatch: "It resists tight turns at parking speed and can chatter. The clutches wear out in time.", lb: 5, usd: 1900 }),
    ],
  },
  {
    id: "cooling", group: "Engine", label: "Cooling", cameraPresetId: "nose", defaultOptionId: "stock",
    plainWhatItDoes: "Keeps the air going into the engine cool. Cool air is packed tighter, so it makes more power.",
    options: [
      option("cooling", "stock", "Factory radiator", "Factory", { whatYouFeel: "Perfectly fine for normal driving with the factory engine.", theCatch: "Add a turbo or supercharger and power sags after a few hard runs in a row.", lb: 0, usd: 0 }),
      option("cooling", "big-fmic-radiator", "Big radiator and boost cooler", "Big cooler", { whatYouFeel: "Run six pulls almost as hard as run one. You can see the silver cooler through the grille.", theCatch: "Extra weight right at the nose, and turbo boost takes a hair longer to fill the bigger cooler.", lb: 24, usd: 1500 }),
    ],
  },
  {
    id: "exhaust", group: "Engine", label: "Exhaust", cameraPresetId: "rear", defaultOptionId: "stock",
    plainWhatItDoes: "Lets burnt gas out. The easier it leaves, the less work the engine wastes pushing it.",
    options: [
      option("exhaust", "stock", "Factory exhaust", "Factory", { whatYouFeel: "Quiet enough for early mornings and long drives.", theCatch: "Its narrow path holds the engine back a little at high revs.", lb: 0, usd: 0 }),
      option("exhaust", "high-flow-exhaust", "Free-flowing exhaust", "Free-flow", { whatYouFeel: "Stronger pull near the top of the revs, and any turbo wakes up sooner. Lighter too.", theCatch: "Loud all the time, including when you do not want it to be.", lb: -28, usd: 1900 }),
    ],
  },
  {
    id: "aero", group: "Body", label: "Wing and splitter", cameraPresetId: "rear", defaultOptionId: "stock",
    plainWhatItDoes: "Uses rushing air to press the car onto the road.",
    options: [
      option("aero", "stock", "Factory lip", "Factory", { whatYouFeel: "Clean look, and it slips through the air easily on a long straight.", theCatch: "The car feels lighter on its tyres in very fast corners.", lb: 0, usd: 0 }),
      option("aero", "track-aero", "Track wing kit", "Track wing", { whatYouFeel: "Fast corners feel planted because the air is pushing down on both ends.", theCatch: "The wing drags through the air, so it costs speed on long straights. It does very little in slow corners.", lb: 22, usd: 2800 }),
    ],
  },
];

export const CORVETTE_PACK: ModdableItemPack = {
  id: "corvette-v8", category: "cars", name: "Corvette V8", subtitle: "6.2L V8, rear-wheel drive", yearLabel: "2014–2019 style", accent: PAINT,
  plainPitch: "A long hood, a big V8 and drive to the back wheels. It already has plenty of power, so the fun is in choosing how it arrives and helping the rear tyres hold it.",
  specs: {
    kind: "car", drivetrain: "RWD",
    curbWeightLb: reference(3298, "lb"), frontWeightPct: estimated(50, "%", "Close to an even split; varies with equipment."), wheelbaseIn: reference(106.7, "in"), cgHeightIn: estimated(17.5, "in"),
    baseHp: reference(455, "hp"), baseHpRpm: 6000, baseTorqueLbFt: reference(460, "lb-ft"), baseTorqueRpm: 4600, redlineRpm: 6600, idleRpm: 650,
    stockInduction: "na", stockBrakes: "stock-iron", stockTires: "summer-hp", stockDiff: "helical-lsd", stockSuspension: "stock", stockCooling: "stock", stockExhaust: "stock", stockAero: "stock",
    cornerUnsprungLb: 95, dragCdA: 0.62, gearRatios: [2.97, 2.07, 1.43, 1, 0.71, 0.57], finalDrive: 3.42,
  },
  slots: SLOTS,
  presets: [
    { id: "factory", name: "Factory", tagline: "Exactly how it left the showroom.", selections: { induction: "na", brakes: "stock-iron", tires: "summer-hp", suspension: "stock", differential: "helical-lsd", cooling: "stock", exhaust: "stock", aero: "stock" }, tuning: { boostTarget: 0, rideHeightIn: -1.2, stiffness: 5, camberDeg: -0.7 } },
    { id: "street-blower", name: "Street Blower", tagline: "Instant push you can use every day.", selections: { induction: "supercharger", brakes: "slotted-big-brake", tires: "summer-hp", suspension: "sport-springs", differential: "helical-lsd", cooling: "big-fmic-radiator", exhaust: "high-flow-exhaust", aero: "stock" }, tuning: { boostTarget: -1, rideHeightIn: -1.2, stiffness: 5, camberDeg: -1 } },
    { id: "track-day", name: "Track Day", tagline: "Skip the boost; fix the corners and the brakes.", selections: { induction: "na", brakes: "carbon-ceramic", tires: "semi-slick", suspension: "coilovers", differential: "helical-lsd", cooling: "big-fmic-radiator", exhaust: "high-flow-exhaust", aero: "track-aero" }, tuning: { boostTarget: 0, rideHeightIn: -1.4, stiffness: 6, camberDeg: -2.4 } },
    { id: "twin-turbo-monster", name: "Twin-Turbo Monster", tagline: "Huge, wide power with the tyres to match.", selections: { induction: "twin-turbo", brakes: "slotted-big-brake", tires: "semi-slick", suspension: "coilovers", differential: "clutch-2way-lsd", cooling: "big-fmic-radiator", exhaust: "high-flow-exhaust", aero: "stock" }, tuning: { boostTarget: 2, rideHeightIn: -1, stiffness: 4, camberDeg: -1 } },
  ],
  cameraPresets: [
    { id: "hero", label: "Whole car", position: [3.7, 1.75, 4.3], target: [0, 0.5, 0.1] },
    { id: "engine-bay", label: "Engine bay", position: [1.5, 2.05, 1.3], target: [0, 0.48, 1.24], openCover: true },
    { id: "front-wheel", label: "Front wheel", position: [2.45, 0.65, 1.95], target: [0.85, 0.36, 1.355] },
    { id: "nose", label: "Nose", position: [0.75, 0.6, 4.1], target: [0, 0.38, 2] },
    { id: "rear", label: "Back end", position: [2.1, 1.35, -4.5], target: [0, 0.6, -1.9] },
    { id: "underside", label: "Underneath", position: [0.06, 0.07, -3], target: [0, 0.32, -1.36] },
  ],
  rig: {
    lengthM: 4.49, widthM: 1.88, heightM: 1.23, wheelbaseM: 2.71, trackM: 1.6, wheelRadiusM: 0.34, bodyColor: PAINT, accentColor: TRIM,
    engine: {
      layout: "v8-90", cylinders: 8, firingOrderDeg: [0, 270, 630, 540, 450, 360, 180, 90], center: crank, boreScale: 1, strokeAmp: 0.046, crankRadius: 0.046,
      hasBeltPulley: true, hasCoolingFan: true, coverHinge: [0, 0.62, 2.14], coverOpenAngleDeg: 55, coverAxis: "x",
    },
    parts,
  },
};

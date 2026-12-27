/**
 * Universal Modification Workshop — 2011 BMW 335i pack (plain data, no Three.js, no Builder imports).
 * red coupe with a turbocharged straight-six, rear-wheel drive and a rear-hinged hood.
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
const PAINT = "#b91c1c";
const TRIM = "#14171c";
const CHROME = "#d5dbe3";
const BODY: BodyShape = {
  axleZ: 1.38, wheelR: 0.327, archR: 0.405, nose: 2.18, tail: -2.42, tuck: 0.055, lean: 0.46,
  half: [[-2.42, 0.76], [-2.2, 0.84], [-1.38, 0.9], [-0.8, 0.875], [0.8, 0.875], [1.38, 0.895], [1.8, 0.865], [2.05, 0.78], [2.18, 0.67]],
  sill: [[-2.42, 0.38], [-1.78, 0.25], [-1, 0.18], [1.8, 0.18], [2.18, 0.2]],
  crease: [[-2.42, 0.78], [-1.38, 0.8], [0, 0.765], [1.38, 0.745], [1.85, 0.65], [2.18, 0.58]],
  belt: [[-2.42, 0.96], [-2.2, 0.995], [-1.6, 1.0], [-1.2, 0.975], [0, 0.935], [1, 0.91], [1.38, 0.89], [1.8, 0.815], [2.05, 0.755], [2.18, 0.7]],
  roof: [[-1.72, 1.015], [-1.05, 1.26], [-0.7, 1.335], [-0.2, 1.375], [0.1, 1.365], [0.32, 1.315], [1.0, 0.955]],
  screenZ: 0.25, rearGlassZ: -1, pillarsZ: [-1.2, -1.1, -0.42],
};
const HOOD: Line = [[1.0, 0.955], [1.4, 0.935], [1.8, 0.865], [2.12, 0.765]];
buildBody(BODY, PAINT, TRIM);
buildDeck(BODY, "fender-top", PAINT, steps(0.95, 2.02, 6), 0.6);
buildDeck(BODY, "trunk", PAINT, steps(-2.42, -1.66, 4), 0);
buildDeck(BODY, "haunch", PAINT, steps(-1.66, -0.95, 3), 0.68);
box("trunk-lip", "bodyShell", PAINT, [0, 1.0, -2.36], [1.4, 0.03, 0.08], { ...SHELL, rotation: [0.25, 0, 0] });
box("cowl", "bodyShell", TRIM, [0, 0.925, 0.97], [1.3, 0.03, 0.12], SHELL);

skin("hood", "cover", PAINT, [1.01, 1.2, 1.4, 1.6, 1.8, 1.97, 2.12], HOOD, 0, () => 1.2, SHELL);
// Two raised lines run from the windscreen to the kidneys.
for (const [side, name] of SIDES) {
  for (const { a, b, i } of spans([1.03, 1.4, 1.8, 2.1])) {
    const [ya, yb] = [at(HOOD, a), at(HOOD, b)];
    box(`hood-line-${name}-${i}`, "cover", PAINT, [side * (0.44 - (a - 1) * 0.17), (ya + yb) / 2 + 0.003, (a + b) / 2], [0.05, 0.022, Math.hypot(b - a, yb - ya) + 0.012], { ...SHELL, rotation: [-Math.atan2(yb - ya, b - a), side * -0.17, 0] });
  }
}

box("nose-bar", "bodyShell", PAINT, [0, 0.715, 2.14], [1.3, 0.06, 0.07], SHELL);
box("nose-bumper", "bodyShell", PAINT, [0, 0.485, 2.17], [1.32, 0.09, 0.08], SHELL);
box("nose-behind-kidneys", "bodyShell", PAINT, [0, 0.61, 2.13], [1.28, 0.18, 0.05], SHELL);
box("nose-chin", "bodyShell", PAINT, [0, 0.215, 2.17], [1.34, 0.06, 0.08], SHELL);
box("nose-badge-ring", "bodyShell", CHROME, [0, 0.765, 2.135], [0.075, 0.012, 0.075], { ...SHELL, rotation: [0.35, 0, 0] });
box("nose-badge", "bodyShell", "#2563eb", [0, 0.77, 2.137], [0.052, 0.012, 0.052], { ...SHELL, rotation: [0.35, 0, 0] });
for (let i = 0; i < 4; i++) box(`grille-bar-${i}`, "bodyShell", "#1a1e25", [0, 0.27 + i * 0.05, 2.16], [0.8, 0.012, 0.04], SHELL);
for (const [side, name] of SIDES) {
  // Kidney grille: chrome frame, dark middle, upright slats.
  box(`kidney-frame-${name}`, "bodyShell", CHROME, [side * 0.135, 0.625, 2.185], [0.235, 0.165, 0.05], { ...SHELL, metalness: 0.9, roughness: 0.15 });
  box(`kidney-dark-${name}`, "bodyShell", "#07090c", [side * 0.135, 0.625, 2.193], [0.2, 0.13, 0.05], SHELL);
  for (let i = 0; i < 6; i++) box(`kidney-slat-${name}-${i}`, "bodyShell", "#3b424d", [side * (0.055 + i * 0.032), 0.625, 2.219], [0.01, 0.125, 0.012], SHELL);
  box(`headlight-${name}`, "bodyShell", "#10151d", [side * 0.545, 0.645, 2.15], [0.42, 0.13, 0.08], { ...SHELL, rotation: [0, side * 0.3, 0] });
  for (const [i, x] of [0.45, 0.62].entries()) {
    const z = 2.217 - i * 0.052;
    cyl(`headlight-ring-${name}-${i}`, "bodyShell", "#fde9c4", [side * x, 0.64, z], [0.105, 0.02, 0.105], { ...SHELL, rotation: [Math.PI / 2, 0, side * -0.3] });
    cyl(`headlight-lens-${name}-${i}`, "bodyShell", "#1e293b", [side * x, 0.64, z + 0.006], [0.082, 0.02, 0.082], { ...SHELL, rotation: [Math.PI / 2, 0, side * -0.3] });
    ball(`headlight-lamp-${name}-${i}`, "bodyShell", "#f8fafc", [side * x, 0.64, z + 0.01], [0.045, 0.045, 0.03], SHELL);
  }
  box(`headlight-brow-${name}`, "bodyShell", PAINT, [side * 0.545, 0.705, 2.17], [0.42, 0.024, 0.09], { ...SHELL, rotation: [0, side * 0.3, side * 0.05] });
  box(`corner-intake-${name}`, "bodyShell", "#090b0f", [side * 0.53, 0.34, 2.17], [0.22, 0.13, 0.05], SHELL);
  cyl(`fog-light-${name}`, "bodyShell", "#e2e8f0", [side * 0.55, 0.34, 2.2], [0.08, 0.02, 0.08], { ...SHELL, rotation: [Math.PI / 2, 0, 0] });
  for (const [id, z] of [["front", 0.7], ["rear", -0.55]] as const) box(`door-seam-${id}-${name}`, "bodyShell", "#4c0b0b", [side * 0.872, 0.57, z], [0.012, 0.7, 0.01], SHELL);
  box(`door-handle-${name}`, "bodyShell", PAINT, [side * 0.876, 0.8, -0.38], [0.03, 0.03, 0.17], SHELL);
  box(`window-trim-${name}`, "bodyShell", TRIM, [side * 0.822, 0.955, -0.15], [0.02, 0.018, 1.6], { ...SHELL, rotation: [0.03, 0, 0] });
  box(`mirror-${name}`, "bodyShell", PAINT, [side * 0.94, 1.02, 0.55], [0.18, 0.11, 0.12], SHELL);
  box(`mirror-arm-${name}`, "bodyShell", TRIM, [side * 0.85, 0.95, 0.55], [0.12, 0.03, 0.05], SHELL);
  box(`sill-${name}`, "bodyShell", PAINT, [side * 0.862, 0.18, 0], [0.08, 0.05, 1.94], SHELL);
  box(`tail-light-${name}`, "bodyShell", "#ef4444", [side * 0.57, 0.83, -2.43], [0.36, 0.12, 0.04], SHELL);
  box(`tail-light-wrap-${name}`, "bodyShell", "#ef4444", [side * 0.775, 0.83, -2.37], [0.05, 0.12, 0.15], { ...SHELL, rotation: [0, side * 0.35, 0] });
  for (let i = 0; i < 2; i++) box(`tail-light-strip-${name}-${i}`, "bodyShell", "#ffd0c8", [side * 0.57, 0.81 + i * 0.045, -2.453], [0.32, 0.012, 0.01], SHELL);
}
box("tail-face", "bodyShell", PAINT, [0, 0.83, -2.39], [1.5, 0.27, 0.05], SHELL);
box("tail-bumper", "bodyShell", PAINT, [0, 0.58, -2.42], [1.52, 0.24, 0.08], SHELL);
box("tail-lower", "bodyShell", TRIM, [0, 0.4, -2.38], [1.36, 0.14, 0.07], SHELL);
box("tail-badge", "bodyShell", "#2563eb", [0, 0.92, -2.42], [0.06, 0.06, 0.012], SHELL);
box("plate", "bodyShell", "#e5e7eb", [0, 0.77, -2.422], [0.34, 0.13, 0.012], SHELL);

/* ---- Under the skin ---- */
const crank: V3 = [0, 0.33, 1.32];
box("floor", "chassis", "#2a2f37", [0, 0.2, -0.3], [1.4, 0.03, 2.2], { metalness: 0.4 });
box("dash", "chassis", "#1c2027", [0, 0.86, 0.52], [1.36, 0.17, 0.3]);
cyl("steering-wheel", "chassis", "#0f1217", [0.37, 0.88, 0.22], [0.34, 0.03, 0.34], { rotation: [1.25, 0, 0] });
box("firewall", "chassis", "#2a2f37", [0, 0.56, 0.9], [1.26, 0.64, 0.03]);
box("rear-bench", "chassis", "#c8b08a", [0, 0.48, -1.0], [1.12, 0.18, 0.44], { roughness: 0.9 });
box("front-crossmember", "chassis", "#59616d", [0, 0.21, 1.38], [1.0, 0.06, 0.16], { metalness: 0.5 });
// Arches over the differential, so the view from underneath stays clear.
box("rear-subframe", "chassis", "#59616d", [0, 0.5, -1.6], [0.9, 0.07, 0.1], { metalness: 0.5 });
box("gearbox", "chassis", "#8b95a3", [0, 0.33, 0.68], [0.26, 0.26, 0.44], { metalness: 0.6, label: "Gearbox" });
pipe("drive-shaft", "chassis", "#9ca3af", 0.07, [[0, 0.3, 0.46], [0, 0.29, -0.5], [0, 0.32, -1.24]], { metalness: 0.7, label: "Drive shaft to the rear wheels" });
for (const [side, name] of SIDES) {
  box(`frame-rail-${name}`, "chassis", "#59616d", [side * 0.5, 0.42, 1.5], [0.07, 0.1, 1.15], { metalness: 0.5 });
  box(`seat-${name}`, "chassis", "#c8b08a", [side * 0.37, 0.46, -0.15], [0.46, 0.16, 0.5], { roughness: 0.9 });
  box(`seat-back-${name}`, "chassis", "#c8b08a", [side * 0.37, 0.8, -0.43], [0.44, 0.62, 0.13], { rotation: [-0.24, 0, 0], roughness: 0.9 });
  cyl(`half-shaft-${name}`, "chassis", "#9ca3af", [side * 0.4, 0.327, -1.38], [0.045, 0.5, 0.045], { rotation: [0, 0, Math.PI / 2], metalness: 0.7 });
}

/* ---- Straight-six: left side open so all six moving pistons stay visible ---- */
const METAL: Look = { slotId: "induction", metalness: 0.7, roughness: 0.4 };
const CYL_Z = steps(1.04, 1.6, 5);
box("oil-pan", "engineBlock", "#6b7280", [0, 0.23, 1.32], [0.26, 0.08, 0.68], METAL);
box("engine-right-wall", "engineBlock", "#7b8592", [-0.13, 0.45, 1.32], [0.03, 0.34, 0.68], METAL);
box("engine-rear-plate", "engineBlock", "#7b8592", [0, 0.44, 0.975], [0.28, 0.36, 0.03], METAL);
box("timing-cover", "engineBlock", "#8b95a3", [0, 0.44, 1.665], [0.26, 0.36, 0.03], METAL);
box("cylinder-head", "engineBlock", "#9aa4b2", [0, 0.65, 1.32], [0.27, 0.07, 0.7], METAL);
box("valve-cover", "engineBlock", "#1b1f26", [0, 0.72, 1.32], [0.25, 0.07, 0.7], { ...METAL, metalness: 0.2, label: "3.0L turbo straight-six" });
box("valve-cover-stripe", "engineBlock", CHROME, [0.085, 0.76, 1.32], [0.03, 0.012, 0.62], METAL);
for (const [i, z] of CYL_Z.entries()) {
  box(`coil-pack-${i}`, "engineBlock", "#3b424d", [-0.02, 0.768, z], [0.09, 0.028, 0.055], METAL);
  pipe(`intake-runner-${i}`, "intakeExhaust", "#343b47", 0.048, [[0.13, 0.65, z], [0.23, 0.68, z]], METAL);
  pipe(`manifold-${i}`, "intakeExhaust", "#8a6a50", 0.036, [[-0.13, 0.64, z], [-0.22, 0.58, 1.32 + (z - 1.32) * 0.55]], { slotId: "exhaust", metalness: 0.5 });
}
cyl("oil-cap", "engineBlock", "#eab308", [0.03, 0.775, 1.63], [0.055, 0.035, 0.055], METAL);
box("intake-plenum", "intakeExhaust", "#252a33", [0.28, 0.68, 1.32], [0.12, 0.13, 0.66], METAL);
cyl("throttle", "intakeExhaust", CHROME, [0.28, 0.66, 1.69], [0.09, 0.09, 0.09], { ...METAL, rotation: [Math.PI / 2, 0, 0], metalness: 0.85 });
for (const [id, x, y, d] of [["crank", 0, 0.33, 0.16], ["alternator", 0.16, 0.5, 0.1], ["pump", -0.02, 0.53, 0.1]] as const) {
  cyl(`pulley-${id}`, "engineBlock", "#1f242c", [x, y, 1.7], [d, 0.03, d], { ...METAL, rotation: [Math.PI / 2, 0, 0] });
}
box("fuse-box", "chassis", "#111418", [-0.5, 0.74, 1.05], [0.18, 0.12, 0.2]);
for (const [side, name] of SIDES) pipe(`tower-brace-${name}`, "chassis", "#59616d", 0.028, [[side * 0.56, 0.8, 1.38], [side * 0.3, 0.84, 1.02]], { metalness: 0.5 });

/* ---- Five ways to feed it ---- */
const induct = (variant: string, label: string): Look => ({ slotId: "induction", onlyVariants: [variant], label, metalness: 0.5, roughness: 0.4 });
const FILTER = "#2563eb";
{
  const look = induct("na", "Turbo removed");
  box("na-collector", "engineSwap", "#8a6a50", [-0.24, 0.55, 1.32], [0.07, 0.07, 0.46], look);
  pipe("na-duct", "engineSwap", "#1b1f26", 0.09, [[0.28, 0.66, 1.72], [0.3, 0.68, 1.84], [0.44, 0.68, 1.84]], look);
  box("na-airbox", "engineSwap", "#1b1f26", [0.5, 0.68, 1.7], [0.2, 0.15, 0.32], look);
}
{
  const v = "small-single-turbo";
  turbo("twin-scroll", v, [-0.33, 0.52, 1.4], 0.16, "z", 1, "Factory twin-scroll turbo: quick to wake up");
  // Twin-scroll = two separate exhaust lanes into one turbo.
  for (const [i, y] of [0.55, 0.49].entries()) pipe(`twin-scroll-lane-${i}`, "engineSwap", "#8a5a3c", 0.045, [[-0.22, 0.58, 1.2 + i * 0.22], [-0.33, y, 1.33]], { ...induct(v, "Two exhaust lanes feed one turbo"), glowRole: "turbo" });
  pipe("small-intake", "engineSwap", "#1b1f26", 0.08, [[-0.33, 0.52, 1.53], [-0.33, 0.66, 1.78], [0.0, 0.7, 1.84]], induct(v, "Air pipe"));
  box("small-airbox", "engineSwap", "#1b1f26", [0.14, 0.69, 1.83], [0.34, 0.12, 0.2], induct(v, "Factory airbox"));
}
{
  const v = "big-single-turbo";
  turbo("big-turbo", v, [-0.37, 0.62, 1.5], 0.25, "z", 1, "Big turbo: waits, then hits hard");
  pipe("big-riser", "engineSwap", "#8a5a3c", 0.07, [[-0.22, 0.57, 1.3], [-0.36, 0.56, 1.4]], { ...induct(v, "Exhaust feed"), glowRole: "turbo" });
  cone("big-filter", "engineSwap", FILTER, [-0.37, 0.62, 1.8], [0.2, 0.18, 0.2], { ...induct(v, "Air filter"), rotation: [Math.PI / 2, 0, 0], roughness: 0.9 });
}
{
  const v = "twin-turbo";
  for (const [i, z] of [1.16, 1.56].entries()) {
    turbo(`twin-turbo-${i}`, v, [-0.34, 0.53, z], 0.14, "z", 1, "One of two medium turbos");
    pipe(`twin-feed-${i}`, "engineSwap", "#8a5a3c", 0.045, [[-0.22, 0.58, z - 0.02], [-0.33, 0.55, z - 0.05]], { ...induct(v, "Three cylinders feed each turbo"), glowRole: "turbo" });
    pipe(`twin-breather-${i}`, "engineSwap", "#1b1f26", 0.06, [[-0.34, 0.53, z + 0.12], [-0.46, 0.66, z + 0.16], [-0.46, 0.7, 1.82]], induct(v, "Air pipe"));
  }
  cone("twin-filter", "engineSwap", FILTER, [-0.46, 0.7, 1.86], [0.17, 0.16, 0.17], { ...induct(v, "Air filter"), rotation: [Math.PI / 2, 0, 0], roughness: 0.9 });
}
{
  const look = induct("supercharger", "Supercharger: instant push, driven by a belt");
  box("blower-case", "engineSwap", CHROME, [-0.33, 0.58, 1.4], [0.2, 0.2, 0.42], { ...look, metalness: 0.85, roughness: 0.25 });
  for (let i = 0; i < 6; i++) box(`blower-fin-${i}`, "engineSwap", "#9aa5b4", [-0.33, 0.69, 1.24 + i * 0.064], [0.19, 0.022, 0.022], { ...look, metalness: 0.8 });
  cyl("blower-pulley", "engineSwap", "#1f242c", [-0.33, 0.58, 1.7], [0.13, 0.04, 0.13], { ...look, rotation: [Math.PI / 2, 0, 0] });
  cyl("blower-shaft", "engineSwap", "#64748b", [-0.33, 0.58, 1.65], [0.05, 0.1, 0.05], { ...look, rotation: [Math.PI / 2, 0, 0] });
  for (const [i, lift] of [0.055, -0.055].entries()) box(`blower-belt-${i}`, "engineSwap", "#0b0d11", [-0.165, 0.455 + lift, 1.7], [0.42, 0.008, 0.028], { ...look, rotation: [0, 0, -0.65] });
  cone("blower-filter", "engineSwap", FILTER, [-0.42, 0.72, 1.8], [0.16, 0.18, 0.16], { ...look, rotation: [Math.PI / 2, 0, 0], roughness: 0.9 });
}
for (const variant of ["small-single-turbo", "big-single-turbo", "twin-turbo", "supercharger"]) {
  const stock = variant === "small-single-turbo";
  const metal = stock ? "#2b3038" : "#e2e8f0";
  const start: V3 = variant === "big-single-turbo" ? [-0.46, 0.52, 1.6] : [-0.4, 0.46, 1.5];
  pipe(`to-cooler-${variant}`, "engineSwap", metal, 0.058, [start, [-0.46, 0.36, 1.82], [-0.42, 0.33, 1.98]], induct(variant, "Hot boost pipe"));
  pipe(`charge-pipe-${variant}`, "engineSwap", metal, stock ? 0.055 : 0.07, [[0.42, 0.33, 1.98], [0.46, 0.42, 1.86], [0.42, 0.62, 1.84], [0.28, 0.66, 1.72]], { ...induct(variant, stock ? "Factory plastic charge pipe" : "Aluminium charge pipe: cannot crack like the plastic one"), metalness: stock ? 0.05 : 0.9, roughness: stock ? 0.8 : 0.2 });
}

/* ---- Cooling, exhaust, diff, aero ---- */
const cool = (variant: string, label: string): Look => ({ slotId: "cooling", onlyVariants: [variant], label, metalness: 0.6, roughness: 0.45 });
box("radiator-stock", "cooling", "#3b424d", [0, 0.5, 1.95], [0.66, 0.34, 0.04], cool("stock", "Factory radiator"));
box("cooler-stock", "cooling", "#8f99a7", [0, 0.32, 2.02], [0.7, 0.12, 0.08], { ...cool("stock", "Factory boost cooler"), glowRole: "intercooler" });
box("radiator-big", "cooling", "#aab4c2", [0, 0.52, 1.95], [0.9, 0.34, 0.06], cool("big-fmic-radiator", "Big radiator"));
// Stepped cooler: a second, deeper layer tucked behind the bumper beam.
box("cooler-big", "cooling", "#d7dee8", [0, 0.31, 2.07], [0.8, 0.2, 0.1], { ...cool("big-fmic-radiator", "Stepped boost cooler: chills squeezed air"), glowRole: "intercooler" });
box("cooler-big-step", "cooling", "#c3ccd8", [0, 0.27, 1.97], [0.8, 0.12, 0.12], { ...cool("big-fmic-radiator", "Stepped boost cooler: chills squeezed air"), glowRole: "intercooler" });
for (let i = 0; i < 6; i++) box(`cooler-fin-${i}`, "cooling", "#7d8896", [0, 0.235 + i * 0.03, 2.123], [0.76, 0.008, 0.01], cool("big-fmic-radiator", "Stepped boost cooler"));
for (const [side, name] of SIDES) box(`cooler-tank-${name}`, "cooling", "#eef2f7", [side * 0.43, 0.31, 2.05], [0.08, 0.22, 0.13], cool("big-fmic-radiator", "Stepped boost cooler"));
{
  const dull: Look = { slotId: "exhaust", onlyVariants: ["stock"], label: "Factory exhaust", metalness: 0.5, roughness: 0.6 };
  const free: Look = { slotId: "exhaust", onlyVariants: ["high-flow-exhaust"], label: "Free-flowing downpipe and exhaust", metalness: 0.85, roughness: 0.22 };
  pipe("exhaust-stock", "intakeExhaust", "#6b7280", 0.055, [[-0.33, 0.48, 1.22], [-0.3, 0.2, 1.0], [-0.12, 0.15, 0.5], [-0.12, 0.15, -1.0], [-0.3, 0.24, -1.85]], dull);
  cyl("catalyst-stock", "intakeExhaust", "#8b7a6a", [-0.32, 0.33, 1.1], [0.13, 0.2, 0.13], { ...dull, rotation: [0.62, 0, 0] });
  box("muffler-stock", "intakeExhaust", "#59616d", [0, 0.3, -2.05], [1.0, 0.17, 0.3], dull);
  pipe("exhaust-free", "intakeExhaust", CHROME, 0.078, [[-0.33, 0.48, 1.22], [-0.3, 0.2, 1.0], [-0.12, 0.15, 0.5], [-0.12, 0.15, -1.0], [0, 0.24, -1.72]], free);
  for (const [side, name] of SIDES) {
    pipe(`exhaust-free-split-${name}`, "intakeExhaust", CHROME, 0.065, [[0, 0.24, -1.72], [side * 0.4, 0.3, -1.95]], free);
    cyl(`muffler-free-${name}`, "intakeExhaust", "#e2e8f0", [side * 0.45, 0.32, -2.1], [0.15, 0.26, 0.15], { ...free, rotation: [Math.PI / 2, 0, 0] });
    for (const [variant, dia, color, look] of [["stock", 0.085, "#aeb7c4", dull], ["free", 0.118, "#5b7fd1", free]] as const) {
      cyl(`tip-${variant}-${name}`, "intakeExhaust", color, [side * 0.46, 0.36, -2.4], [dia, 0.17, dia], { ...look, rotation: [Math.PI / 2, 0, 0] });
      cyl(`tip-hole-${variant}-${name}`, "intakeExhaust", "#07090c", [side * 0.46, 0.36, -2.487], [dia * 0.8, 0.006, dia * 0.8], { ...look, rotation: [Math.PI / 2, 0, 0] });
    }
  }
}
for (const [variant, color, label] of [["open", "#6b7280", "Open differential"], ["helical-lsd", "#2563eb", "Geared limited-slip differential"], ["clutch-2way-lsd", "#dc2626", "Clutch limited-slip differential"]] as const) {
  const look: Look = { slotId: "differential", onlyVariants: [variant], label, metalness: 0.6, roughness: 0.4 };
  ball(`diff-${variant}`, "chassis", color, [0, 0.327, -1.38], [0.3, 0.28, 0.28], look);
  for (let i = 0; i < (variant === "open" ? 2 : 5); i++) box(`diff-fin-${variant}-${i}`, "chassis", CHROME, [0, 0.26 + i * 0.035, -1.51], [0.19, 0.01, 0.06], look);
}
{
  const plain: Look = { slotId: "aero", onlyVariants: ["stock"], label: "Factory lip", roughness: 0.4 };
  const track: Look = { slotId: "aero", onlyVariants: ["track-aero"], label: "Track wing and splitter", metalness: 0.3, roughness: 0.35 };
  box("lip-stock", "aero", TRIM, [0, 0.185, 2.18], [1.3, 0.02, 0.08], plain);
  box("wing", "aero", "#16191f", [0, 1.33, -2.24], [1.56, 0.028, 0.28], { ...track, rotation: [0.16, 0, 0] });
  box("wing-flap", "aero", PAINT, [0, 1.37, -2.38], [1.54, 0.018, 0.08], { ...track, rotation: [0.5, 0, 0] });
  box("splitter", "aero", "#16191f", [0, 0.175, 2.11], [1.56, 0.022, 0.34], track);
  for (const [side, name] of SIDES) {
    box(`wing-post-${name}`, "aero", "#2b3038", [side * 0.46, 1.16, -2.18], [0.022, 0.36, 0.12], { ...track, rotation: [0.12, 0, 0] });
    box(`wing-end-${name}`, "aero", "#16191f", [side * 0.79, 1.32, -2.26], [0.018, 0.16, 0.34], track);
    box(`skirt-${name}`, "aero", "#16191f", [side * 0.9, 0.15, 0], [0.12, 0.02, 1.94], track);
    for (let i = 0; i < 2; i++) box(`dive-plane-${name}-${i}`, "aero", "#16191f", [side * 0.85, 0.36 + i * 0.13, 1.96], [0.13, 0.014, 0.22], { ...track, rotation: [0.32, side * -0.5, 0] });
  }
}
buildCorners({ axleZ: 1.38, halfTrack: 0.765, wheelR: 0.327, rimR: 0.238, rim: "#c3ccd8", spokes: 10, spokeWidth: 0.026, calipers: ["#7b8592", "#1d4ed8", "#eab308"], springs: ["#1f242c", "#2563eb", "#eab308"] });

/* ---- What you can change ---- */
const SLOTS: readonly ModSlot[] = [
  {
    id: "induction", group: "Engine", label: "Air feed", cameraPresetId: "engine-bay", needsCoverOpen: true, defaultOptionId: "small-single-turbo", knobs: [BOOST_KNOB],
    plainWhatItDoes: "Decides how air gets into the straight-six. Swapping the turbo changes when the push arrives, not just how big it is.",
    options: [
      option("induction", "na", "No turbo", "No turbo", { whatYouFeel: "Silky and perfectly predictable. The engine simply follows your foot.", theCatch: "Much less power than factory. You are carrying a turbo car around without its turbo.", lb: -28, usd: 1200 }),
      option("induction", "small-single-turbo", "Factory twin-scroll turbo", "Factory", { whatYouFeel: "Pushes from very low revs, so it feels effortless in traffic. Two separate exhaust lanes keep this one turbo awake.", theCatch: "It is a small turbo, so it cannot move enough air for really big power up top.", lb: 0, usd: 0 }),
      option("induction", "big-single-turbo", "Big single turbo", "Big turbo", { whatYouFeel: "Soft at first, then a long, hard pull all the way up. This engine loves it.", theCatch: "About a second of waiting, and the low-down shove that makes the factory car so easy is gone.", lb: 18, usd: 5600 }),
      option("induction", "twin-turbo", "Twin turbo", "Twin turbo", { whatYouFeel: "Three cylinders feed each turbo. You get a big step up in power with only a short wait.", theCatch: "Two turbos on one side of the engine make a crowded, hot space that is slow to work on.", lb: 14, usd: 6900 }),
      option("induction", "supercharger", "Supercharger", "Supercharger", { whatYouFeel: "Push that starts the moment you touch the pedal and builds evenly.", theCatch: "It replaces the turbo and makes less power than the factory setup, because the engine has to turn it with a belt. It is also the heaviest choice.", lb: 40, usd: 6200 }),
    ],
  },
  {
    id: "brakes", group: "Wheels", label: "Brakes", cameraPresetId: "front-wheel", defaultOptionId: "stock-iron",
    plainWhatItDoes: "Turns speed into heat. This is a fairly heavy car, so it makes a lot of heat each time you stop.",
    options: [
      option("brakes", "stock-iron", "Factory iron discs", "Factory", { whatYouFeel: "Smooth and strong for normal driving, with a friendly pedal.", theCatch: "A few hard stops back to back and they run out of patience. Each stop gets longer.", lb: 0, wheelLb: 0, usd: 0 }),
      option("brakes", "slotted-big-brake", "Big six-piston brakes", "Big brakes", { whatYouFeel: "Six pistons squeeze a bigger, slotted disc, so late hard stops feel almost the same as early ones.", theCatch: "Slightly heavier wheels, so the car takes a touch longer to calm down after a bump.", lb: 16, wheelLb: 4, usd: 3200 }),
      option("brakes", "carbon-ceramic", "Carbon-ceramic brakes", "Carbon", { whatYouFeel: "The wheels lose a lot of weight, so rough roads feel smoother, and heat hardly bothers them.", theCatch: "The first stop on a cold morning is longer. They could cost as much as the car.", lb: -48, wheelLb: -12, usd: 9500 }),
    ],
  },
  {
    id: "tires", group: "Wheels", label: "Tyres", cameraPresetId: "front-wheel", defaultOptionId: "street-all-season",
    plainWhatItDoes: "The only part that touches the road. This car left the factory with calm tyres, so there is a lot to gain here.",
    options: [
      option("tires", "street-all-season", "Factory all-season tyres", "Factory", { whatYouFeel: "Easygoing in rain and cold, and they last a long time.", theCatch: "They let go early. The engine can easily spin the rear pair in first gear.", lb: 0, wheelLb: 0, usd: 0 }),
      option("tires", "summer-hp", "Summer tyres", "Summer", { whatYouFeel: "The whole car wakes up: shorter stops, sharper turning and a cleaner launch.", theCatch: "Put them away for winter. They go hard and slippery near freezing.", lb: 0, wheelLb: 0, usd: 950 }),
      option("tires", "semi-slick", "Track tyres", "Track", { whatYouFeel: "Huge grip on a dry road. Bigger than any other single change you can make to the handling.", theCatch: "On a wet road they float and grip worse than the factory tyres. They wear out quickly.", lb: -4, wheelLb: -1, usd: 1500 }),
    ],
  },
  {
    id: "suspension", group: "Chassis", label: "Springs and shocks", cameraPresetId: "front-wheel", defaultOptionId: "stock", knobs: SUSPENSION_KNOBS,
    plainWhatItDoes: "Holds the car up and keeps the tyres pressed on the road over bumps and through corners.",
    options: [
      option("suspension", "stock", "Factory suspension", "Factory", { whatYouFeel: "A relaxed, comfortable long-distance ride.", theCatch: "It leans noticeably when you turn hard, and sits back when you floor it.", lb: 0, usd: 0 }),
      option("suspension", "sport-springs", "Lowering springs", "Lowered", { whatYouFeel: "Closes the gap above the wheels and leans less in corners.", theCatch: "A firmer ride, and the height is fixed.", lb: -3, usd: 380 }),
      option("suspension", "coilovers", "Adjustable coilovers", "Coilovers", { whatYouFeel: "Tidy, level and quick to settle. You choose the height, stiffness and wheel lean with the sliders.", theCatch: "Slam it too low and it hits its rubber stops, so it bounces instead of gliding.", lb: -12, wheelLb: -2, usd: 2200 }),
    ],
  },
  {
    id: "differential", group: "Drivetrain", label: "Rear differential", cameraPresetId: "underside", defaultOptionId: "open",
    plainWhatItDoes: "Splits the engine's push between the two rear wheels.",
    options: [
      option("differential", "open", "Factory open differential", "Factory", { whatYouFeel: "Quiet and smooth everywhere.", theCatch: "One rear tyre spins and the other just watches. This holds the factory car back the most.", lb: 0, usd: 0 }),
      option("differential", "helical-lsd", "Geared limited-slip", "Geared", { whatYouFeel: "Both rear tyres help you out of a corner, and it stays as quiet as factory.", theCatch: "It cannot do much if one wheel is completely off the ground.", lb: 6, usd: 1400 }),
      option("differential", "clutch-2way-lsd", "Clutch limited-slip", "Clutch", { whatYouFeel: "The rear tyres work as a pair, so it launches hard and slides in a controlled way.", theCatch: "Tight parking turns feel jerky, and the clutches need replacing now and then.", lb: 11, usd: 1800 }),
    ],
  },
  {
    id: "cooling", group: "Engine", label: "Boost cooler", cameraPresetId: "nose", defaultOptionId: "stock",
    plainWhatItDoes: "The turbo heats the air it squeezes. The cooler in the front bumper chills that air again before it is burned.",
    options: [
      option("cooling", "stock", "Factory cooler", "Factory", { whatYouFeel: "Boost arrives quickly and daily driving is no problem.", theCatch: "It is small for this engine. A few hard runs and it is soaked with heat, so power drops.", lb: 0, usd: 0 }),
      option("cooling", "big-fmic-radiator", "Stepped front cooler", "Big cooler", { whatYouFeel: "Keeps pulling hard run after run. The step at the back fits extra cooler into space the bumper was wasting.", theCatch: "Adds weight at the very front, and the extra space inside takes a hair longer to fill with boost.", lb: 24, usd: 900 }),
    ],
  },
  {
    id: "exhaust", group: "Engine", label: "Exhaust", cameraPresetId: "rear", defaultOptionId: "stock",
    plainWhatItDoes: "Lets burnt gas out. The first section, right behind the turbo, matters most because that gas is what spins it.",
    options: [
      option("exhaust", "stock", "Factory exhaust", "Factory", { whatYouFeel: "Refined and quiet, the way the car was meant to cruise.", theCatch: "Gas backs up behind the turbo, which slows it down and costs power at high revs.", lb: 0, usd: 0 }),
      option("exhaust", "high-flow-exhaust", "Free-flowing downpipe and dual exhaust", "Free-flow", { whatYouFeel: "The turbo wakes up sooner and the top end feels unblocked. The straight-six finally sings.", theCatch: "Louder on every drive, and there is a stronger smell from the back.", lb: -28, usd: 1600 }),
    ],
  },
  {
    id: "aero", group: "Body", label: "Wing and splitter", cameraPresetId: "rear", defaultOptionId: "stock",
    plainWhatItDoes: "Uses rushing air to press the car onto the road.",
    options: [
      option("aero", "stock", "Factory body", "Factory", { whatYouFeel: "Smooth, quiet and clean-looking.", theCatch: "No extra help from the air in fast corners.", lb: 0, usd: 0 }),
      option("aero", "track-aero", "Track wing kit", "Track wing", { whatYouFeel: "Fast corners feel steady because air is pushing both ends down.", theCatch: "It drags on long straights, does little at low speed and is hard to miss in a car park.", lb: 22, usd: 2100 }),
    ],
  },
];

export const BMW_335I_PACK: ModdableItemPack = {
  id: "bmw-335i-2011", category: "cars", name: "BMW 335i", subtitle: "3.0L turbo straight-six, rear-wheel drive", yearLabel: "2011", accent: PAINT,
  plainPitch: "A red everyday coupe hiding a very willing engine. A few well-chosen parts change its whole character.",
  specs: {
    kind: "car", drivetrain: "RWD",
    curbWeightLb: estimated(3571, "lb", "Manual coupe; varies with equipment."), frontWeightPct: estimated(51.3, "%"), wheelbaseIn: reference(108.7, "in"), cgHeightIn: estimated(20, "in"),
    baseHp: reference(300, "hp"), baseHpRpm: 5800, baseTorqueLbFt: reference(300, "lb-ft"), baseTorqueRpm: 1300, redlineRpm: 7000, idleRpm: 700,
    stockInduction: "small-single-turbo", stockBrakes: "stock-iron", stockTires: "street-all-season", stockDiff: "open", stockSuspension: "stock", stockCooling: "stock", stockExhaust: "stock", stockAero: "stock",
    cornerUnsprungLb: 98, dragCdA: 0.63, gearRatios: [4.06, 2.4, 1.58, 1.19, 1, 0.87], finalDrive: 3.08,
  },
  slots: SLOTS,
  presets: [
    { id: "factory", name: "Factory", tagline: "Quick, quiet and comfortable.", selections: { induction: "small-single-turbo", brakes: "stock-iron", tires: "street-all-season", suspension: "stock", differential: "open", cooling: "stock", exhaust: "stock", aero: "stock" }, tuning: { boostTarget: 0, rideHeightIn: -1.2, stiffness: 5, camberDeg: -0.7 } },
    { id: "smart-first-mods", name: "Smart First Mods", tagline: "The parts this car asks for first.", selections: { induction: "small-single-turbo", brakes: "stock-iron", tires: "summer-hp", suspension: "sport-springs", differential: "helical-lsd", cooling: "big-fmic-radiator", exhaust: "high-flow-exhaust", aero: "stock" }, tuning: { boostTarget: 3, rideHeightIn: -1.2, stiffness: 5, camberDeg: -1 } },
    { id: "twin-turbo-street", name: "Twin-Turbo Street", tagline: "Big power without a long wait.", selections: { induction: "twin-turbo", brakes: "slotted-big-brake", tires: "summer-hp", suspension: "coilovers", differential: "clutch-2way-lsd", cooling: "big-fmic-radiator", exhaust: "high-flow-exhaust", aero: "stock" }, tuning: { boostTarget: 1, rideHeightIn: -1.3, stiffness: 5, camberDeg: -1.4 } },
    { id: "big-single-track", name: "Big Single Track Car", tagline: "Patience, then a very long pull.", selections: { induction: "big-single-turbo", brakes: "carbon-ceramic", tires: "semi-slick", suspension: "coilovers", differential: "clutch-2way-lsd", cooling: "big-fmic-radiator", exhaust: "high-flow-exhaust", aero: "track-aero" }, tuning: { boostTarget: 0, rideHeightIn: -1.4, stiffness: 6.5, camberDeg: -2.4 } },
  ],
  cameraPresets: [
    { id: "hero", label: "Whole car", position: [3.6, 1.8, 4.2], target: [0, 0.58, 0] },
    { id: "engine-bay", label: "Engine bay", position: [-1.15, 2.0, 2.8], target: [-0.04, 0.5, 1.42], openCover: true },
    { id: "front-wheel", label: "Front wheel", position: [2.4, 0.65, 1.95], target: [0.8, 0.34, 1.38] },
    { id: "nose", label: "Nose", position: [0.75, 0.65, 4], target: [0, 0.44, 1.95] },
    { id: "rear", label: "Back end", position: [2.1, 1.4, -4.7], target: [0, 0.68, -2.05] },
    { id: "underside", label: "Underneath", position: [0.36, 0.12, -1.8], target: [0, 0.327, -1.38] },
  ],
  rig: {
    lengthM: 4.61, widthM: 1.78, heightM: 1.38, wheelbaseM: 2.76, trackM: 1.53, wheelRadiusM: 0.327, bodyColor: PAINT, accentColor: CHROME,
    engine: {
      layout: "i6-longitudinal", cylinders: 6, firingOrderDeg: [0, 480, 240, 600, 120, 360], center: crank, boreScale: 0.82, strokeAmp: 0.045, crankRadius: 0.045,
      hasBeltPulley: true, hasCoolingFan: true, coverHinge: [0, 0.95, 1.01], coverOpenAngleDeg: -58, coverAxis: "x",
    },
    parts,
  },
};

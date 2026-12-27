/**
 * The 3D cutaways for /vehicles: six cars built from the same boxes and low-sided cylinders.
 *
 * `createVehicleRig()` builds and animates everything with no browser, so Node tests run it.
 * `VehiclesStage` adds the renderer, camera and picking.
 *
 * One unit is one metre. The front of the car is +x, its left side is +z, and the road is y = 0.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { POWER_SPLIT, VEHICLES } from "./data/vehicles.ts";
import { bumpTilt } from "./data/engineering.ts";
import { carSteer } from "./data/steering.ts";
import { BELT, EPI, autoShapes, beltRadii, beltShape, coneShape, coneShift, gearShape, joined, layBelt, manualLayout, manualShapes, openCase, rodShape } from "./gearboxModels.ts";
import { ENGINES } from "./data/engines.ts";
import { CRANK_Y, bankShape, blockShape, boreShape, crankShape, engineLayout, motorShapes, pistonShape, poseEngine, rodLinkShape, type EngineRig } from "./engineModels.ts";
import { applyFrame, frameView, isShownInScene } from "../ocmap/stageKit.ts";
import type { End, LayerId, SceneGrip, SceneState, SecondCar, VehicleData, VehicleId, WheelId } from "./types.ts";

const IN = 0.0254;
/** Real engine speeds would blur into a flicker, so everything turns this many times slower than life. */
export const SLOW_MOTION = 40;
export const SUSPENSION_TRAVEL_IN = 8;
/** Real lean is only a few degrees, so the view draws a small one this many times larger. */
export const LEAN_DRAWN = 3;
/** The drawn lean eases off toward this and never passes it. */
export const LEAN_MOST_DEG = 24;

/** Degrees to draw for a real lean. More roll always draws more lean, so the sway bar shows even in a hard turn. */
export function leanDrawn(rollDeg: number): number {
  return LEAN_MOST_DEG * Math.tanh((rollDeg * LEAN_DRAWN) / LEAN_MOST_DEG);
}
const ARROW_GAP = 0.42;
const ARROW_SPEED = 0.9;

export const LAYERS: readonly { id: LayerId; label: string }[] = [
  { id: "body", label: "Body shell" },
  { id: "frame", label: "Frame" },
  { id: "power", label: "Power" },
  { id: "driveline", label: "Driveline" },
  { id: "suspension", label: "Suspension" },
  { id: "brakes", label: "Brakes and battery" },
];

export type PartKind =
  | "body" | "ladder-frame" | "unibody" | "engine" | "turbo" | "exhaust" | "fuel-tank" | "motor" | "gearbox" | "cvt"
  | "planetary" | "transfer-case" | "shaft" | "differential" | "half-shaft" | "solid-axle" | "leaf-spring" | "coil"
  | "strut" | "link" | "sway-bar" | "brake" | "battery-pack" | "battery-floor" | "heat-pump" | "wheel" | "radiator" | "steering";

export interface PartInfo {
  id: string;
  kind: PartKind;
  layer: LayerId;
  name: string;
  job: string;
}

type SpinKey = "engineRpm" | "shaftRpm" | "wheelRpm" | "sunRpm" | "carrierRpm" | "ringRpm" | "motorRpm";
interface Spinner { node: THREE.Object3D; axis: "x" | "y" | "z"; key: SpinKey; sign: number; /** A gear that answers to two shafts at once: this much of another speed on top. */ plus?: { key: SpinKey; sign: number }; end?: End; side?: "left" | "right" }
/** A spring or link between a wheel (`a`, stays put) and the body (`b`, leans). Its resting place is kept so 0 g is exact. */
interface Tie { node: THREE.Object3D; along: "x" | "y"; a: THREE.Vector3; b: THREE.Vector3; at: THREE.Vector3; turn: THREE.Quaternion; /** Where the wheel end is now: a bump carries it up. */ foot: THREE.Vector3 }
/** A rod between two points, each fixed to its own moving piece. Its mesh lies along x and is `length` long at rest. */
interface Rod { mesh: THREE.Object3D; from: RodEnd; to: RodEnd; length: number }
interface RodEnd { on: THREE.Object3D; at: THREE.Vector3 }
/** Everything the hand wheel moves. */
interface SteerRig {
  /** Each front wheel with its brake, turning about an upright line through the middle of the tyre. */
  left: THREE.Group; right: THREE.Group;
  /** Front half shafts: the inner end stays, the outer end follows the wheel. */
  halves: { holder: THREE.Object3D; joint: THREE.Object3D; inner: THREE.Vector3; outer: THREE.Vector3; corner: THREE.Group; length: number }[];
  /** Rack cars: the bar that slides across. */
  rack: THREE.Group | null;
  /** The Jeep: the short arm under the steering box. */
  arm: THREE.Group | null;
  rods: Rod[];
}
/** The belt box: both pulleys, the four cone halves and the belt between them. */
interface BeltRig {
  first: { x: number; y: number }; second: { x: number; y: number };
  apart: number; range: readonly [number, number]; axle: number;
  cones: { node: THREE.Object3D; side: 1 | -1; on: "first" | "second" }[];
  belt: THREE.BufferGeometry; drive: Spinner; ratio: number; gone: number; laid: number | null;
}
interface ArrowRun { mesh: THREE.InstancedMesh; curve: THREE.CurvePath<THREE.Vector3>; length: number; flow: "engine" | "drive" | "battery"; phase: number }

export interface CarRig {
  group: THREE.Group;
  parts: Map<string, PartInfo>;
  /** One group per part, wherever it hangs, for the layer switches. */
  layered: THREE.Group[];
  spinners: Spinner[];
  arrows: ArrowRun[];
  /** Rear wheels, moved by the bump. `axle` is null when each side moves on its own. */
  rear: { axle: THREE.Group | null; left: THREE.Group | null; restY: number };
  /** The box around the whole car: its middle, and half its length, height and width. */
  fit: { center: THREE.Vector3; half: THREE.Vector3 };
  /** The outer sides of the shell alone. Some tyres stand a little proud of it. */
  shellZ: { min: number; max: number };
  /** The body and everything bolted to it. It leans about a line along the car at `pivotY`. */
  sprung: THREE.Group;
  pivotY: number;
  /** The lowest outer edge of the shell: its height, and how far out it is. */
  sill: Point;
  ties: Tie[];
  steer: SteerRig;
  /** The works of each stepped gearbox this car is sold with. Only the chosen one is on show. */
  works: { gearboxId: string; node: THREE.Group }[];
  belt: BeltRig | null;
  /** Null in the car with no engine. */
  engine: EngineRig | null;
  /** The side view the shell was cut from, metres. */
  outline: { lower: Point[]; cabin: Point[] };
  /** The brake discs have their own colour at each end, so they can glow. */
  discs: { front: THREE.MeshStandardMaterial; rear: THREE.MeshStandardMaterial };
  /** The radiator has its own colour too, so it can warm up. `heatKw` is the heat drawn now, easing toward the real one. */
  radiator: { paint: THREE.MeshStandardMaterial; heatKw: number | null };
}

/** A part, and the car it is on: several cars share part ids such as "engine". */
export interface Picked { vehicleId: VehicleId; id: string }

/** Clear space between two cars standing side by side, metres. */
export const CAR_GAP = 0.8;

export interface VehicleRig {
  scene: THREE.Scene;
  cars: Record<VehicleId, CarRig>;
  apply: (state: SceneState, dt: number) => void;
  /** Pale patches under tyres on ice: a set for each car that can be on show. */
  ice: Record<WheelId, THREE.Mesh>[];
  /** Turning circles on the road: outer front and inner rear wheel, a pair for each car that can be on show. */
  rings: { outer: THREE.Mesh; inner: THREE.Mesh }[];
  /** The box round every car on show, for the camera. */
  fit: { center: THREE.Vector3; half: THREE.Vector3 };
  /** The same with the turning circles, for the Top view. */
  wideFit: { center: THREE.Vector3; half: THREE.Vector3 };
  pick: (ray: THREE.Raycaster) => Picked | null;
  dispose: () => void;
}

/**
 * How far from the middle of a box to stand, looking along `dir`, so all eight corners fit both the height and the
 * width of the view. `half` is half the box's size and `margin` leaves a little space round it.
 */
export function fitDistance(half: THREE.Vector3, dir: readonly [number, number, number], fovDeg: number, aspect: number, margin = 1.08): number {
  const back = new THREE.Vector3(...dir).normalize();
  const side = new THREE.Vector3(0, 1, 0).cross(back).normalize();
  const up = new THREE.Vector3().crossVectors(back, side);
  const tall = Math.tan((fovDeg * Math.PI) / 360) / margin;
  const wide = tall * aspect;
  const corner = new THREE.Vector3();
  let distance = 0;
  for (let i = 0; i < 8; i++) {
    corner.set(i & 1 ? half.x : -half.x, i & 2 ? half.y : -half.y, i & 4 ? half.z : -half.z);
    distance = Math.max(distance, Math.max(Math.abs(corner.dot(side)) / wide, Math.abs(corner.dot(up)) / tall) + corner.dot(back));
  }
  return distance;
}

const COLORS = {
  steel: "#8494ab", dark: "#334155", engine: "#f97316", head: "#fdba74", exhaust: "#a8a29e", turbo: "#fbbf24", fuel: "#78716c",
  gear: "#22d3ee", shaft: "#67e8f9", axle: "#0ea5e9", spring: "#facc15", link: "#a3e635", bar: "#e879f9", brake: "#cbd5e1",
  battery: "#22c55e", motor: "#a78bfa", copper: "#d9773a", sun: "#fde047", ring: "#38bdf8", planet: "#fb7185", tyre: "#1f2937", rim: "#94a3b8", pump: "#2dd4bf", steer: "#fda4af", mark: "#f8fafc",
} as const;
type ColorId = keyof typeof COLORS;

/** A box whose top is smaller than its bottom: hoods, cabins and screens without any curved panels. */
function taperedBox(l: number, h: number, w: number, front: number, rear: number, side: number): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(l, h, w);
  const p = geo.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) <= 0) continue;
    p.setX(i, p.getX(i) > 0 ? p.getX(i) - front : p.getX(i) + rear);
    p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * side);
  }
  geo.computeVertexNormals();
  return geo;
}

const GLOW_STEPS: readonly (readonly [number, number, number, number])[] = [[900, 0, 0, 0], [1150, 0.45, 0.03, 0.01], [1600, 1, 0.32, 0.02]];

/** The light a hot disc gives off, red green blue from 0 to 1: none under 900 F, then dull red, then orange. */
export function discGlow(tempF: number): [number, number, number] {
  const first = GLOW_STEPS[0]!, last = GLOW_STEPS[GLOW_STEPS.length - 1]!;
  if (!(tempF > first[0])) return [0, 0, 0];
  if (tempF >= last[0]) return [last[1], last[2], last[3]];
  const i = GLOW_STEPS.findIndex((s) => s[0] > tempF);
  const a = GLOW_STEPS[i - 1]!, b = GLOW_STEPS[i]!;
  const k = (tempF - a[0]) / (b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
}

const COOL = new THREE.Color("#5b8fc9"), WARM = new THREE.Color("#fbbf24"), HOT = new THREE.Color("#ef4444");

/** Radiator colour for the heat it carries away: blue when idle, yellow at about 40 kW, toward red above. One scale for every car. */
export function radiatorColor(heatKw: number, to = new THREE.Color()): THREE.Color {
  const k = heatKw > 0 ? heatKw / (heatKw + 40) : 0;
  return k < 0.5 ? to.lerpColors(COOL, WARM, k * 2) : to.lerpColors(WARM, HOT, k * 2 - 1);
}
/** How quickly the drawn heat follows the real one, per second. */
const HEAT_EASE = 3;

/** How fast one turning piece goes. On ice each wheel has its own speed and the gears behind it follow. */
function turnRate(s: Spinner, solved: number, grip: SceneGrip | null | undefined): number {
  if (!grip) return solved;
  if (s.key === "wheelRpm") return s.end && s.side ? grip.wheels[`${s.end}-${s.side}`] : solved;
  if (s.key === "motorRpm") return solved + grip.motor[s.end ?? "front"];
  return solved + (s.key === "carrierRpm" ? 0 : grip.add[s.key]);
}

type V3 = [number, number, number];
type Point = readonly [number, number];

/** A round tyre lying along z: flat tread, rounded shoulders, and open in the middle so the brake shows. */
function tyreShape(r: number, width: number): THREE.BufferGeometry {
  const w = width / 2;
  const cut = [[r - 0.13, -w + 0.02], [r - 0.045, -w], [r - 0.013, -w + 0.013], [r, -w + 0.045], [r, w - 0.045], [r - 0.013, w - 0.013], [r - 0.045, w], [r - 0.13, w - 0.02], [r - 0.13, -w + 0.02]];
  const geo = new THREE.LatheGeometry(cut.map(([x, y]) => new THREE.Vector2(x, y)), TYRE_SIDES);
  geo.rotateX(Math.PI / 2);
  return geo;
}
export const TYRE_SIDES = 32;

/** One spring wire wound from y = 0 up to `height`. */
class Helix extends THREE.Curve<THREE.Vector3> {
  private readonly radius: number;
  private readonly height: number;
  private readonly wire: number;
  constructor(radius: number, height: number, wire: number) {
    super();
    this.radius = radius;
    this.height = height;
    this.wire = wire;
  }
  override getPoint(t: number, to = new THREE.Vector3()): THREE.Vector3 {
    const a = t * COIL_TURNS * Math.PI * 2, r = this.radius - this.wire;
    return to.set(Math.cos(a) * r, this.wire + t * (this.height - 2 * this.wire), Math.sin(a) * r);
  }
}
const COIL_TURNS = 5;

/** Where a rod end is now, in the space of `top`. */
function endAt(end: RodEnd, top: THREE.Object3D, to: THREE.Vector3): THREE.Vector3 {
  to.copy(end.at);
  for (let o: THREE.Object3D | null = end.on; o && o !== top; o = o.parent) {
    o.updateMatrix();
    to.applyMatrix4(o.matrix);
  }
  return to;
}

/** A square bar between two points, as a shape on its own so several can be joined into one. */
function barShape(a: V3, b: V3, thick: number): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from), length = way.length();
  return new THREE.BoxGeometry(length, thick, thick)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), way.clone().divideScalar(length)))
    .translate(from.x + way.x / 2, from.y + way.y / 2, from.z + way.z / 2);
}

/** Collects one car. Every mesh it makes is tagged with the part it belongs to. */
class CarBuilder {
  readonly rig: CarRig;
  private readonly layers = {} as Record<LayerId, THREE.Group>;
  private readonly mats: Record<ColorId, THREE.MeshStandardMaterial>;

  private readonly shapes: Map<string, THREE.BufferGeometry>;

  constructor(mats: Record<ColorId, THREE.MeshStandardMaterial>, shapes: Map<string, THREE.BufferGeometry>) {
    this.mats = mats;
    this.shapes = shapes;
    const group = new THREE.Group(), sprung = new THREE.Group();
    for (const { id } of LAYERS) {
      const g = new THREE.Group();
      g.name = id;
      this.layers[id] = g;
      /* Springs, links and sway bar belong to the wheels; everything else is bolted to the body. */
      (id === "suspension" ? group : sprung).add(g);
    }
    group.add(sprung);
    this.rig = {
      group, sprung, pivotY: 0, sill: [0, 0], ties: [], steer: { left: new THREE.Group(), right: new THREE.Group(), halves: [], rack: null, arm: null, rods: [] }, works: [], belt: null, engine: null, outline: { lower: [], cabin: [] }, parts: new Map(), layered: [], spinners: [], arrows: [],
      rear: { axle: null, left: null, restY: 0 }, fit: { center: new THREE.Vector3(), half: new THREE.Vector3(1, 1, 1) }, shellZ: { min: Infinity, max: -Infinity },
      discs: { front: mats.brake.clone(), rear: mats.brake.clone() }, radiator: { paint: mats.steel.clone(), heatKw: null },
    };
  }

  part(id: string, kind: PartKind, layer: LayerId, name: string, job: string, parent?: THREE.Object3D): THREE.Group {
    const g = new THREE.Group();
    g.userData = { partId: id, layer };
    this.rig.layered.push(g);
    this.rig.parts.set(id, { id, kind, layer, name, job });
    (parent ?? this.layers[layer]).add(g);
    return g;
  }

  mesh(to: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material | ColorId, at: V3): THREE.Mesh {
    const m = new THREE.Mesh(geo, typeof mat === "string" ? this.mats[mat] : mat);
    m.position.set(...at);
    to.add(m);
    return m;
  }

  /** A shape used more than once: made the first time, shared after that. */
  shared(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
    const geo = this.shapes.get(key) ?? make();
    this.shapes.set(key, geo);
    return geo;
  }

  box(to: THREE.Object3D, size: V3, color: ColorId, at: V3): THREE.Mesh {
    return this.mesh(to, new THREE.BoxGeometry(...size), color, at);
  }

  /** A low-sided cylinder lying along one axis. */
  tube(to: THREE.Object3D, radius: number, length: number, axis: "x" | "y" | "z", color: ColorId, at: V3, sides = 10): THREE.Mesh {
    const geo = new THREE.CylinderGeometry(radius, radius, length, sides);
    if (axis === "x") geo.rotateZ(Math.PI / 2);
    if (axis === "z") geo.rotateX(Math.PI / 2);
    return this.mesh(to, geo, color, at);
  }

  /** A box bar between two points. */
  bar(to: THREE.Object3D, a: V3, b: V3, thick: number, color: ColorId): THREE.Mesh {
    const from = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const m = this.mesh(to, new THREE.BoxGeometry(from.distanceTo(end), thick, thick), color, [0, 0, 0]);
    m.position.copy(from).lerp(end, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), end.sub(from).normalize());
    return m;
  }

  /** Keep `node` stretched between the wheel end `a` and the body end `b` while the body leans. */
  tie<T extends THREE.Object3D>(node: T, a: V3, b: V3, along: "x" | "y" = "x"): T {
    this.rig.ties.push({ node, along, a: new THREE.Vector3(...a), b: new THREE.Vector3(...b), at: node.position.clone(), turn: node.quaternion.clone(), foot: new THREE.Vector3(...a) });
    return node;
  }

  /** A link from a wheel to the body. */
  link(to: THREE.Object3D, a: V3, b: V3, thick: number, color: ColorId): void {
    this.tie(this.bar(to, a, b, thick, color), a, b);
  }

  /** A turning rod. The pale strip along it is what lets you see it turn. */
  shaft(to: THREE.Object3D, a: V3, b: V3, radius: number, key: SpinKey, sign = 1, on: Pick<Spinner, "end" | "side"> = {}): THREE.Group {
    const from = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const length = from.distanceTo(end);
    const holder = new THREE.Group();
    holder.position.copy(from).lerp(end, 0.5);
    holder.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), end.sub(from).normalize());
    const spin = new THREE.Group();
    holder.add(spin);
    this.tube(spin, radius, length, "x", "shaft", [0, 0, 0], 8);
    this.box(spin, [length * 0.94, radius * 0.5, radius * 0.5], "mark", [0, radius, 0]);
    to.add(holder);
    this.rig.spinners.push({ node: spin, axis: "x", key, sign, ...on });
    return holder;
  }

  /** A rod that always meets a point on each of two pieces, however they move. */
  rod(to: THREE.Object3D, from: RodEnd, end: RodEnd, radius: number): void {
    const holder = new THREE.Group();
    to.add(holder);
    const length = endAt(from, this.rig.group, new THREE.Vector3()).distanceTo(endAt(end, this.rig.group, new THREE.Vector3()));
    this.tube(holder, radius, length, "x", "steer", [0, 0, 0], 8);
    this.rig.steer.rods.push({ mesh: holder, from, to: end, length });
  }

  coil(parent: THREE.Object3D, at: V3, height: number, radius = 0.06): void {
    /* Its origin is the wheel end, so squashing it never slides it sideways. */
    const to = new THREE.Group(), foot = -height / 2;
    to.position.set(at[0], at[1] + foot, at[2]);
    parent.add(to);
    this.tie(to, [at[0], at[1] - height / 2, at[2]], [at[0], at[1] + height / 2, at[2]], "y");
    const wire = radius * 0.17;
    this.mesh(to, this.shared(`coil ${height} ${radius}`, () => new THREE.TubeGeometry(new Helix(radius, height, wire), COIL_TURNS * 12, wire, 5)), "spring", [0, 0, 0]);
    this.tube(to, radius * 0.35, height * 1.15, "y", "steel", [0, -foot, 0], 6);
  }

  /** A motor cut open round `at`. `spin` is its turning piece, which holds the drum. */
  motor(to: THREE.Object3D, spin: THREE.Object3D, radius: number, long: number, at: V3): void {
    const s = motorShapes(radius, long);
    this.mesh(to, s.case, "motor", at).userData.motorCase = true;
    this.mesh(to, s.windings, "copper", at).userData.windings = true;
    this.mesh(spin, s.drum, "steel", [0, 0, at[2] - spin.position.z]).userData.drum = true;
  }

  arrows(points: V3[], flow: ArrowRun["flow"], geo: THREE.BufferGeometry, mat: THREE.Material, bolted = true): void {
    const curve = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 0; i + 1 < points.length; i++) curve.add(new THREE.LineCurve3(new THREE.Vector3(...points[i]!), new THREE.Vector3(...points[i + 1]!)));
    const length = curve.getLength();
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(2, Math.round(length / ARROW_GAP)));
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    mesh.userData.arrow = true;
    (bolted ? this.rig.sprung : this.rig.group).add(mesh);
    this.rig.arrows.push({ mesh, curve, length, flow, phase: 0 });
  }
}

/** How far out from the middle of the car the front sway bar's arms run, metres, by eye: just inboard of a fully turned tyre. */
const SWAY_IN: Record<VehicleId, number> = { f150: 0.477, wrangler: 0.4, civic: 0.42, camry: 0.42, "model-y": 0.42, mustang: 0.42 };

/* ---- see-through shells ---- */

/** How far the car reaches past its front and rear axles, metres. Estimates, to give each its own shape. */
const OVERHANG: Record<VehicleId, readonly [number, number]> = {
  f150: [0.92, 1.2], wrangler: [0.6, 0.62], civic: [0.88, 0.92], camry: [0.9, 1.14], "model-y": [0.85, 0.86], mustang: [0.92, 0.98],
};

interface ShellPaint { shell: THREE.Material; pillar: THREE.Material; glass: THREE.Material; trim: THREE.Material; lamp: THREE.Material; tailLamp: THREE.Material }

interface ShellCut {
  /** Top edge of the lower body, tail to nose. The sill and wheel openings are added under it. */
  lower: Point[];
  /** Cabin, front to back: foot of the windscreen, top of it, (roof), top of the rear screen, foot of it. */
  cabin: Point[];
  /** How much the roof is narrower than the body, each side. */
  tuck: number;
  /** Where the side windows are split, from the front. */
  splits: number[];
}

/** Side outlines in metres, drawn by eye from each car's known shape. */
const SHELLS: Record<VehicleId, (half: number, nose: number, tail: number) => ShellCut> = {
  f150: (h, n, t) => ({
    lower: [[t, 1.24], [-h + 0.78, 1.24], [-h + 0.8, 1.3], [h - 0.55, 1.28], [h - 0.35, 1.25], [n - 0.12, 1.2], [n, 1.12]],
    cabin: [[h - 0.5, 1.27], [h - 1.02, 1.86], [h - 1.32, 1.93], [-h + 0.98, 1.92], [-h + 0.84, 1.3]], tuck: 0.12, splits: [0.52],
  }),
  wrangler: (h, n, t) => ({
    lower: [[t, 1.24], [h - 0.62, 1.24], [h - 0.6, 1.2], [n - 0.05, 1.15], [n, 1.1]],
    cabin: [[h - 0.66, 1.23], [h - 0.86, 1.8], [h - 0.95, 1.84], [t + 0.05, 1.84], [t + 0.01, 1.24]], tuck: 0.05, splits: [0.36, 0.68],
  }),
  civic: (h, n, t) => ({
    lower: [[t, 0.72], [t + 0.04, 0.98], [-h - 0.5, 1.0], [h - 0.4, 0.93], [h + 0.2, 0.84], [n - 0.22, 0.72], [n - 0.03, 0.58], [n, 0.42]],
    cabin: [[h - 0.36, 0.92], [h - 1.18, 1.35], [h - 1.62, 1.41], [-h + 0.3, 1.36], [-h - 0.52, 1.0]], tuck: 0.17, splits: [0.52],
  }),
  camry: (h, n, t) => ({
    lower: [[t, 0.7], [t + 0.05, 1.0], [-h - 0.45, 1.02], [h - 0.45, 0.96], [h + 0.2, 0.88], [n - 0.18, 0.78], [n - 0.02, 0.6], [n, 0.42]],
    cabin: [[h - 0.42, 0.95], [h - 1.2, 1.38], [h - 1.65, 1.44], [-h + 0.32, 1.39], [-h - 0.46, 1.02]], tuck: 0.17, splits: [0.5],
  }),
  "model-y": (h, n, t) => ({
    lower: [[t, 0.75], [t + 0.05, 1.08], [-h - 0.6, 1.13], [h - 0.2, 1.0], [h + 0.25, 0.92], [n - 0.25, 0.8], [n - 0.04, 0.62], [n, 0.42]],
    cabin: [[h - 0.15, 0.99], [h - 1.0, 1.5], [h - 1.35, 1.6], [h - 1.75, 1.625], [-h + 0.55, 1.58], [-h - 0.05, 1.44], [-h - 0.68, 1.13]], tuck: 0.19, splits: [0.48],
  }),
  mustang: (h, n, t) => ({
    lower: [[t, 0.7], [t + 0.03, 1.02], [-h - 0.52, 1.04], [-h + 0.2, 1.03], [h - 0.75, 1.0], [h + 0.35, 0.93], [n - 0.12, 0.84], [n, 0.72], [n - 0.03, 0.42]],
    cabin: [[h - 0.72, 0.99], [h - 1.36, 1.33], [h - 1.7, 1.375], [-h + 0.55, 1.33], [-h - 0.48, 1.04]], tuck: 0.2, splits: [0.72],
  }),
};

/** The closed side outline of the lower body: along the sill with a real opening over each wheel, then back over the top. */
function sideOutline(top: readonly Point[], floor: number, half: number, r: number, from = -Infinity, to = Infinity): Point[] {
  const gap = r + 0.05, start = Math.asin((floor - r) / gap), reach = gap * Math.cos(start);
  const over = top.filter((p) => p[0] >= from && p[0] <= to);
  const out: Point[] = [[over[0]![0] + 0.02, floor]];
  for (const x of [-half, half]) {
    if (x < from || x > to) continue;
    out.push([x - reach, floor]);
    for (let i = 1; i < 12; i++) {
      const a = Math.PI - start - ((Math.PI - 2 * start) * i) / 12;
      out.push([x + Math.cos(a) * gap, r + Math.sin(a) * gap]);
    }
    out.push([x + reach, floor]);
  }
  out.push([over[over.length - 1]![0] - 0.02, floor], ...[...over].reverse());
  return out;
}

/** Push a side outline out to `width`, then let `half(x, y)` say how wide the car really is at each point. */
function pushedOut(outline: readonly Point[], width: number, wide?: (x: number, y: number) => number): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), { depth: width, bevelEnabled: false, steps: 1 });
  geo.translate(0, 0, -width / 2);
  if (wide) {
    const p = geo.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sign(p.getZ(i)) * wide(p.getX(i), p.getY(i)));
    geo.computeVertexNormals();
  }
  return geo;
}

/** A flat pane from its corners in order. */
function pane(corners: readonly V3[]): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const at: number[] = [];
  for (let i = 1; i + 1 < corners.length; i++) at.push(...corners[0]!, ...corners[i]!, ...corners[i + 1]!);
  geo.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildShell(b: CarBuilder, body: THREE.Group, v: VehicleData, cut: ShellCut,
  d: { half: number; nose: number; tail: number; r: number; floor: number; side: number; width: number }, paint: ShellPaint): void {
  const { half, nose, tail, r, floor, side, width } = d;
  const w2 = width / 2;
  const zero: V3 = [0, 0, 0];
  const pickup = v.body === "pickup", jeep = v.body === "boxy";

  /* ---- lower body ---- */
  if (pickup) {
    const cabBack = -half + 0.78;
    b.mesh(body, pushedOut(sideOutline(cut.lower, floor, half, r, cabBack), width), paint.shell, zero);
    /* An open bed: two sides with their own wheel openings, a floor and a tailgate. */
    const bedLen = cabBack - 0.03 - tail, bedMid = tail + bedLen / 2;
    const bedSide = sideOutline([[tail, 1.24], [cabBack - 0.03, 1.24]], floor, half, r, -Infinity, 0);
    for (const z of [1, -1]) b.mesh(body, pushedOut(bedSide, 0.07), paint.shell, [0, 0, z * (w2 - 0.035)]);
    b.mesh(body, new THREE.BoxGeometry(bedLen, 0.04, width - 0.14), paint.shell, [bedMid, r * 2 + 0.09, 0]);
    b.mesh(body, new THREE.BoxGeometry(0.06, 1.24 - floor, width - 0.14), paint.shell, [tail + 0.03, (1.24 + floor) / 2, 0]);
  } else if (jeep) {
    const cowl = half - 0.62;
    b.mesh(body, pushedOut(sideOutline(cut.lower, floor, half, r, -Infinity, cowl), width), paint.shell, zero);
    /* A narrow nose, with the flat wings standing clear on each side of it. */
    b.mesh(body, pushedOut(sideOutline(cut.lower, floor, half, r, cowl + 0.01), 1.16), paint.shell, zero);
    for (const z of [1, -1]) {
      b.mesh(body, new THREE.BoxGeometry(1.0, 0.045, 0.34), paint.pillar, [half + 0.02, r * 2 + 0.09, z * (side - 0.03)]);
      b.mesh(body, new THREE.BoxGeometry(0.92, 0.045, 0.14), paint.pillar, [-half, r * 2 + 0.09, z * (side + 0.07)]);
    }
    const spare = new THREE.CylinderGeometry(r, r, 0.22, 18);
    spare.rotateZ(Math.PI / 2);
    b.mesh(body, spare, "tyre", [tail - 0.13, 1.04, 0.05]);
    b.tube(body, r * 0.55, 0.03, "x", "rim", [tail - 0.25, 1.04, 0.05], 14);
  } else {
    /* Rounded in plan: the corners draw in toward the nose and tail. */
    b.mesh(body, pushedOut(sideOutline(cut.lower, floor, half, r), width, (x) => (x > nose - 0.3 || x < tail + 0.1 ? w2 - 0.1 : w2)), paint.shell, zero);
  }

  /* ---- cabin ---- */
  const cabin = cut.cabin, last = cabin.length - 1;
  const foot = Math.min(cabin[0]![1], cabin[last]![1]), top = Math.max(...cabin.map((p) => p[1]));
  const base = w2 - 0.03;
  const wide = (_x: number, y: number) => base - (cut.tuck * (y - foot)) / (top - foot);
  b.mesh(body, pushedOut(cabin, width, wide), paint.shell, zero);

  /** A point part of the way along an edge of the cabin. */
  const on = (a: Point, c: Point, k: number): Point => [a[0] + (c[0] - a[0]) * k, a[1] + (c[1] - a[1]) * k];
  const screen = (low: Point, high: Point, out: number) => {
    const a = on(low, high, 0.08), c = on(low, high, 0.94);
    const za = wide(0, a[1]) - 0.07, zc = wide(0, c[1]) - 0.07;
    b.mesh(body, pane([[a[0] + out, a[1], za], [a[0] + out, a[1], -za], [c[0] + out, c[1], -zc], [c[0] + out, c[1], zc]]), paint.glass, zero);
  };
  const rearTop = cabin[last - 1]!;
  screen(cabin[0]!, cabin[1]!, 0.01);
  screen(cabin[last]!, rearTop, -0.01);

  /* Side windows: the cabin outline drawn in a little, then split at the pillars. */
  const roofAt = (x: number) => {
    for (let i = 0; i < last; i++) {
      const p = cabin[i]!, q = cabin[i + 1]!;
      if (x <= p[0] && x >= q[0]) return on(p, q, p[0] === q[0] ? 0 : (p[0] - x) / (p[0] - q[0]))[1];
    }
    return foot;
  };
  const beltAt = (x: number) => cabin[last]![1] + ((cabin[0]![1] - cabin[last]![1]) * (x - cabin[last]![0])) / (cabin[0]![0] - cabin[last]![0]);
  const from = cabin[0]![0] - 0.17, to = cabin[last]![0] + 0.15;
  const edges = [0, ...cut.splits, 1].map((k) => from + (to - from) * k);
  for (let n = 0; n + 1 < edges.length; n++) {
    const x0 = edges[n]! - (n ? 0.035 : 0), x1 = edges[n + 1]! + (n + 2 < edges.length ? 0.035 : 0);
    const xs = [x0, ...cabin.map((p) => p[0]).filter((x) => x < x0 && x > x1), x1];
    for (const z of [1, -1]) {
      const at = (x: number, y: number): V3 => [x, y, z * (wide(x, y) + 0.006)];
      /* A strip of glass, one piece for each bend in the roof above it. */
      for (let i = 0; i + 1 < xs.length; i++) {
        const p = xs[i]!, q = xs[i + 1]!;
        const low = (x: number) => beltAt(x) + 0.035, high = (x: number) => Math.max(low(x), roofAt(x) - 0.06);
        b.mesh(body, pane([at(p, low(p)), at(q, low(q)), at(q, high(q)), at(p, high(p))]), paint.glass, zero);
      }
    }
  }

  /* Pillars and roof rails follow the outline; the ones between the doors stand at the splits. */
  const post = (a: V3, c: V3, thick: number) => { b.bar(body, a, c, thick, "steel").material = paint.pillar; };
  for (const z of [1, -1]) {
    const at = ([x, y]: Point): V3 => [x, y, z * (wide(x, y) - 0.015)];
    for (let i = 0; i < last; i++) post(at(cabin[i]!), at(cabin[i + 1]!), 0.045);
    for (const k of cut.splits) { const x = from + (to - from) * k; post(at([x, beltAt(x)]), at([x, roofAt(x)]), 0.05); }
  }

  /* ---- lamps and grille ---- */
  const tailTop = cut.lower[0]![1];
  if (jeep) {
    for (const z of [1, -1]) {
      const round = new THREE.CylinderGeometry(0.1, 0.1, 0.05, 16);
      round.rotateZ(Math.PI / 2);
      b.mesh(body, round, paint.lamp, [nose + 0.01, 0.98, z * 0.43]);
      b.mesh(body, new THREE.BoxGeometry(0.05, 0.2, 0.12), paint.tailLamp, [tail - 0.01, 1.02, z * (w2 - 0.08)]);
    }
    for (let i = 0; i < 7; i++) {
      const slot = b.mesh(body, new THREE.BoxGeometry(0.03, 0.3, 0.05), paint.trim, [nose + 0.005, 0.94, (i - 3) * 0.088]);
      slot.userData.grilleSlot = true;
    }
    return;
  }
  /* Front lamps are thin panes lying on the nose, with a short piece round the corner, so nothing sticks out. */
  const nosePoints: Point[] = [...cut.lower, [nose - 0.02, floor]];
  const noseAt = (y: number) => {
    for (let i = nosePoints.length - 1; i > 0; i--) {
      const p = nosePoints[i]!, q = nosePoints[i - 1]!;
      if (y >= p[1] && y <= q[1]) return on(p, q, (y - p[1]) / (q[1] - p[1]))[0];
    }
    return nose;
  };
  const lampTop = pickup ? 1.1 : cut.lower[cut.lower.length - 3]![1] - 0.02, lampLow = lampTop - (pickup ? 0.24 : 0.08);
  const lampW = pickup ? 0.24 : 0.36, skin = 0.004;
  for (const z of [1, -1]) {
    const edge = pickup ? w2 : w2 - 0.1, out = z * (edge + skin), inner = z * (edge - lampW);
    const xt = noseAt(lampTop) + skin, xl = noseAt(lampLow) + skin;
    b.mesh(body, pane([[xl, lampLow, inner], [xl, lampLow, out], [xt, lampTop, out], [xt, lampTop, inner]]), paint.lamp, zero).userData.headlamp = true;
    b.mesh(body, pane([[xl, lampLow, out], [xl - 0.1, lampLow, out], [xt - (pickup ? 0.1 : 0.02), lampTop, out], [xt, lampTop, out]]), paint.lamp, zero).userData.headlamp = true;
    const tl: V3 = pickup ? [0.05, 0.34, 0.12] : [0.06, 0.1, v.body === "coupe" ? 0.5 : 0.36];
    b.mesh(body, new THREE.BoxGeometry(...tl), paint.tailLamp, [tail + (pickup ? 0.02 : 0.04), pickup ? 1.02 : tailTop + 0.13, z * (w2 - (pickup ? 0.03 : 0.12) - tl[2] / 2)]);
  }
  /* The electric car needs only a small cooler low down, so its nose has no grille. */
  if (v.kind !== "electric") b.mesh(body, new THREE.BoxGeometry(0.03, pickup ? 0.34 : 0.14, pickup ? 1.15 : 1.0), paint.trim, [nose + 0.005, pickup ? 0.98 : 0.5, 0]).userData.grille = true;
}

/** The works of a stepped gearbox, round the middle of its case. */
function buildWorks(b: CarBuilder, kind: "auto" | "manual", gearboxId: string, ratios: readonly number[], at: V3): void {
  const node = kind === "auto"
    ? b.part("auto-gears", "gearbox", "driveline", "Torque converter and planetary gear sets", `The drum lets the engine turn while the car stands. Behind it, sun, planet and ring gears share the drive. ${EPI.sets} sets is general knowledge (est.), and gear sizes are drawn by eye.`)
    : b.part("manual-gears", "gearbox", "driveline", "Two shafts and their gear pairs", "All the pairs turn together. The lever locks one upper gear to its shaft, and that pair then carries the drive. Gear sizes follow the car's ratios.");
  node.position.set(...at);
  b.rig.works.push({ gearboxId, node });
  const spin = (to: THREE.Object3D, geo: THREE.BufferGeometry, color: ColorId, place: V3, key: SpinKey, sign: number, plus?: Spinner["plus"]) => {
    const g = new THREE.Group();
    g.position.set(...place);
    to.add(g);
    b.mesh(g, geo, color, [0, 0, 0]);
    b.rig.spinners.push({ node: g, axis: "x", key, sign, plus });
    return g;
  };
  if (kind === "auto") {
    const s = autoShapes(), onRing = EPI.sun / EPI.ring, onPlanet = EPI.sun / EPI.planet;
    spin(node, s.sun, "sun", [0, 0, 0], "engineRpm", 1);
    const carrier = spin(node, s.carrier, "shaft", [0, 0, 0], "shaftRpm", 1);
    /* Planets ride on the carrier, so theirs is the speed on top of its own. The ring then has only one speed that fits. */
    for (let n = 0; n < EPI.planets; n++) spin(carrier, s.planet, "planet", s.planetAt(n), "engineRpm", -onPlanet, { key: "shaftRpm", sign: onPlanet });
    spin(node, s.ring, "ring", [0, 0, 0], "engineRpm", -onRing, { key: "shaftRpm", sign: 1 + onRing });
    return;
  }
  const m = manualLayout(ratios), s = manualShapes(m);
  spin(node, s.input, "sun", [0, m.upperY, 0], "engineRpm", 1);
  spin(node, s.lay, "ring", [0, m.lowerY, 0], "engineRpm", -m.input / m.lay);
  spin(node, s.output, "shaft", [0, m.upperY, 0], "shaftRpm", 1);
  m.pairs.forEach((p, n) => spin(node, s.uppers[n]!, "planet", [p.x, m.upperY, 0], "engineRpm", ((m.input / m.lay) * p.lower) / p.upper));
}

/** Slide the cones and lay the belt for a ratio. Outside the belt's band it stays at the nearer end. */
function poseBelt(rig: BeltRig, wanted: number): void {
  const ratio = Math.min(rig.range[0], Math.max(rig.range[1], wanted)), at = beltRadii(ratio, rig.apart, rig.range[0]);
  rig.ratio = ratio;
  /* The first pulley is behind the converter, so it turns at the belt's speed even while the engine runs ahead of it. */
  rig.drive.sign = -ratio;
  for (const c of rig.cones) c.node.position.z = c.side * coneShift(at[c.on]);
  layBelt(rig.belt, { ...rig.first, r: at.first }, { ...rig.second, r: at.second }, rig.gone);
}

function buildCar(v: VehicleData, mats: Record<ColorId, THREE.MeshStandardMaterial>, paint: ShellPaint, arrowGeo: THREE.BufferGeometry, arrowMat: THREE.Material, shapes: Map<string, THREE.BufferGeometry>): CarRig {
  const b = new CarBuilder(mats, shapes);
  const half = (v.wheelbaseIn.value * IN) / 2;
  const r = (v.tyreDiameterIn.value * IN) / 2;
  const side = (v.trackIn.value * IN) / 2;
  const ladder = v.frame === "ladder";
  const floor = ladder ? r + 0.2 : r - 0.06;
  const tyreW = ladder ? 0.27 : 0.22;
  const hub = side - tyreW / 2 - 0.05;
  const [ahead, behind] = OVERHANG[v.id];
  const nose = half + ahead, tail = -half - behind;
  const width = side * 2 + 0.12;

  /* ---- body shell ---- */
  const body = b.part("body", "body", "body", "Body shell", v.frame === "ladder"
    ? "Holds the people and keeps the weather out. The frame below takes the big loads."
    : "Pressed steel panels welded into one box. The body itself is the frame.");
  const cut = SHELLS[v.id](half, nose, tail);
  b.rig.outline = { lower: sideOutline(cut.lower, floor, half, r), cabin: cut.cabin };
  b.rig.sill = [floor, width / 2];
  buildShell(b, body, v, cut, { half, nose, tail, r, floor, side, width }, paint);

  /* ---- frame ---- */
  if (ladder) {
    const f = b.part("frame", "ladder-frame", "frame", "Ladder frame", "Two long steel rails with rungs between them. It carries the engine, the axles and whatever is being towed.");
    const y = r + 0.1;
    /* The Jeep's wheels turn further, so its rails are slimmer on the outside beside them. */
    const slim = v.id === "wrangler" ? half - r - 0.15 : null, end = slim ?? nose - 0.05;
    for (const z of [1, -1]) {
      b.box(f, [end - tail - 0.05, 0.14, 0.09], "steel", [(end + tail + 0.05) / 2, y, z * 0.42]);
      if (slim !== null) b.box(f, [nose - 0.05 - slim, 0.14, 0.06], "steel", [(nose - 0.05 + slim) / 2, y, z * 0.405]);
    }
    for (let i = 0; i < 6; i++) b.box(f, [0.09, 0.09, 0.78], "steel", [tail + 0.15 + ((nose - tail - 0.35) * i) / 5, y, 0]);
  } else {
    const f = b.part("frame", "unibody", "frame", "One-piece body structure", "Floor, sills, rails and strut towers welded together, so there is no separate frame to carry around.");
    /* The electric car's floor is left out, because the battery under it is the part to see. */
    if (v.kind !== "electric") b.box(f, [half * 2 - r * 2 - 0.1, 0.03, side * 2 - 0.2], "dark", [0, floor + 0.02, 0]);
    const railY = floor + 0.2, sillEnd = half - r - 0.05;
    for (const z of [1, -1]) {
      b.box(f, [half * 2 - r * 2 - 0.1, 0.12, 0.1], "steel", [0, floor + 0.05, z * (side - 0.05)]);
      /* A rail at each end runs from behind the wheel right out to the bumper beam. */
      for (const [inner, outer] of [[half - 0.33, nose - 0.12], [-half + 0.29, tail + 0.12]] as const) {
        b.box(f, [Math.abs(outer - inner), 0.1, 0.07], "steel", [(inner + outer) / 2, railY, z * 0.46]);
        /* A brace takes its load out to the sill, clear of the tyre. */
        const way = Math.sign(outer);
        b.bar(f, [inner + way * 0.01, floor + 0.12, z * 0.46], [way * (sillEnd - 0.03), floor + 0.12, z * (side - 0.06)], 0.1, "steel");
      }
      /* The strut top stands on an upright from the rail, just behind the spring. */
      b.box(f, [0.2, 0.08, 0.2], "steel", [half - 0.06, floor + 0.55, z * (hub - 0.16)]);
      b.box(f, [0.05, 0.36, 0.07], "steel", [half - 0.155, floor + 0.37, z * 0.46]);
    }
    b.box(f, [0.08, 0.1, 1], "steel", [nose - 0.12, floor + 0.2, 0]);
    b.box(f, [0.08, 0.1, 1], "steel", [tail + 0.12, floor + 0.2, 0]);
  }

  /* ---- power ---- */
  const lengthways = v.engineDirection === "lengthways";
  const engineAt: V3 = lengthways ? [half - (v.body === "coupe" ? 0.02 : 0.05), r + (ladder ? 0.34 : 0.22), 0] : [half + 0.16, r + 0.18, 0.24];
  if (v.engine) {
    const eng = b.part("engine", "engine", "power", v.engine.name, lengthways
      ? "Burns fuel to turn the crankshaft. It points along the car, in line with the shaft to the back."
      : "Burns fuel to turn the crankshaft. It sits across the car, in line with the front axle, to save room.");
    eng.userData.direction = v.engineDirection;
    eng.position.set(...engineAt);
    if (!lengthways) eng.rotation.y = Math.PI / 2;
    const shape = ENGINES[v.id]!, l = engineLayout(shape, v.cylinders as 4 | 6 | 8), len = l.long;
    const works = new THREE.Group();
    works.position.y = CRANK_Y;
    eng.add(works);
    b.mesh(works, blockShape(l), "engine", [0, 0, 0]);
    b.box(eng, [len * 0.9, 0.1, 0.22], "dark", [0, -0.22, 0]);
    l.banks.forEach((lean, k) => {
      const bank = new THREE.Group();
      bank.rotation.x = lean;
      bank.userData.bank = k;
      works.add(bank);
      if (k === l.open) b.mesh(bank, bankShape(l), "engine", [0, 0, 0]);
      else b.box(bank, [len, 0.2, 0.17], "engine", [0, 0.25, 0]);
      b.box(bank, [len * 0.96, 0.07, 0.19], "head", [0, 0.38, 0]);
      b.mesh(bank, joined(Array.from({ length: l.perBank }, (_, c) => new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8).translate(l.middle + (c - (l.perBank - 1) / 2) * l.pitch, 0.44, 0))), "dark", [0, 0, 0]);
    });
    b.mesh(works, boreShape(l), "dark", [0, 0, 0]);
    /* The pulley and the crankshaft are one turning piece. */
    const pulley = new THREE.Group();
    works.add(pulley);
    b.tube(pulley, 0.09, 0.05, "x", "steel", [len / 2 + 0.04, 0, 0], 10);
    b.box(pulley, [0.06, 0.15, 0.03], "mark", [len / 2 + 0.04, 0, 0]);
    b.mesh(pulley, crankShape(l), "shaft", [0, 0, 0]);
    b.rig.spinners.push({ node: pulley, axis: "x", key: "engineRpm", sign: 1 });
    const many = (geo: THREE.BufferGeometry, color: ColorId) => {
      const mesh = new THREE.InstancedMesh(geo, mats[color], l.cylinders.length);
      /* They never leave the engine, so one fixed ball round it does for every crank angle. */
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.7);
      works.add(mesh);
      return mesh;
    };
    b.rig.engine = { layout: l, shaft: pulley, pistons: many(pistonShape(l), "mark"), rods: many(rodLinkShape(l), "steel"), laid: null };
    poseEngine(b.rig.engine);
    if (v.id === "f150") {
      const t = b.part("turbos", "turbo", "power", "Twin turbochargers", "Exhaust gas spins them, and they push extra air into the engine for strong pull at low engine speed.");
      for (const z of [1, -1]) {
        b.tube(t, 0.09, 0.09, "x", "turbo", [engineAt[0] - 0.05, engineAt[1] - 0.06, z * 0.32], 10);
        b.tube(t, 0.07, 0.08, "x", "exhaust", [engineAt[0] - 0.15, engineAt[1] - 0.06, z * 0.32], 10);
      }
    }
    const ex = b.part("exhaust", "exhaust", "power", "Exhaust and muffler", "Carries burnt gas to the back of the car, cleans it and quiets it.");
    const ey = ladder ? r - 0.08 : floor - 0.06;
    const pipes = v.cylinders === 8 ? [0.34, -0.34] : [-0.3];
    for (const z of pipes) {
      b.bar(ex, [engineAt[0] - 0.2, engineAt[1] - 0.2, z * 0.8], [half - 0.85, ey, z], 0.06, "exhaust");
      b.bar(ex, [half - 0.85, ey, z], [-half + 0.55, ey, z], 0.06, "exhaust");
      b.box(ex, [0.36, 0.1, 0.17], "exhaust", [half - 1.15, ey, z]);
      /* Up and over the rear axle, then down to the tail. */
      b.bar(ex, [-half + 0.55, ey, z], [-half + 0.05, ey + 0.2, z * 1.25], 0.06, "exhaust");
      b.bar(ex, [-half + 0.05, ey + 0.2, z * 1.25], [-half - 0.45, ey + 0.08, z * 1.25], 0.06, "exhaust");
      b.box(ex, [0.4, 0.14, 0.24], "exhaust", [-half - 0.55, ey + 0.08, z * 1.25]);
      b.bar(ex, [-half - 0.75, ey + 0.08, z * 1.25], [tail - 0.02, ey + 0.08, z * 1.25], 0.05, "exhaust");
    }
    const tank = b.part("fuel-tank", "fuel-tank", "power", "Fuel tank", "Stores the gasoline.");
    /* On a ladder frame it hangs between the left rail and the driveshaft, clear of both. */
    b.box(tank, [0.55, 0.18, ladder ? 0.26 : 0.7], "fuel", ladder ? [-0.4, r + 0.05, 0.235] : [-half + 0.62, floor + 0.14, v.driven === "rear" ? 0.02 : 0.18]);
  }

  /* ---- cooling ---- */
  {
    const electric = v.kind === "electric", tall = electric ? 0.16 : ladder ? 0.4 : 0.36, wide = electric ? 0.6 : 0.7;
    const x = v.body === "boxy" ? half + 0.49 : electric ? half + 0.58 : half + 0.55, thick = 0.045;
    /* Above the frame rails on a truck; between them, behind the bumper beam, on the others. */
    const y = electric ? floor + 0.12 : ladder ? r + 0.47 : floor + 0.24;
    const cool = b.part("radiator", "radiator", "power", electric ? "Front cooler and fan" : "Radiator and fan", electric
      ? "Air through the nose cools the liquid from the motors and battery. Motors waste little, so it is small."
      : "Hot liquid from the engine runs through it, and air through the grille carries the heat away. The fan helps when the car is slow.");
    b.box(cool, [thick, tall, wide], "steel", [x, y, 0]).material = b.rig.radiator.paint;
    const fanR = tall / 2 - 0.05, blades: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(fanR * 0.28, fanR * 0.28, 0.03, 8).rotateZ(Math.PI / 2)];
    for (let i = 0; i < 5; i++) blades.push(new THREE.BoxGeometry(0.012, fanR * 0.8, fanR * 0.45).rotateY(0.5).translate(0, fanR * 0.6, 0).rotateX((i * Math.PI * 2) / 5));
    const fan = mergeGeometries(blades);
    for (const g of blades) g.dispose();
    b.mesh(cool, fan, "dark", [x - thick / 2 - 0.016, y, 0]).userData.fan = true;
    /* Hot out at the top, cooled back in at the bottom. */
    const back = x - thick / 2 + 0.005, high = y + tall / 2 - 0.03, low = y - tall / 2 + 0.03;
    const [ex, ey] = engineAt, front = lengthways ? ex + (v.cylinders / 2) * 0.075 + 0.045 : ex + 0.115;
    const hoses: [V3, V3][] = electric
      ? [[[back, high, 0.24], [half + 0.35, r + 0.09, 0.2]], [[back, low, 0.12], [half + 0.35, r + 0.03, 0.08]]]
      : lengthways
        ? [[[back, high, 0.26], [front, ey + 0.03, 0.14]], [[back, low, -0.26], [front, ey - 0.12, -0.14]]]
        : [[[back, high, 0.27], [front, ey + 0.03, 0.2]], [[back, low, 0.22], [front, ey - 0.12, 0.12]]];
    for (const [from, to] of hoses) b.bar(cool, from, to, 0.035, "dark").userData.hose = true;
  }

  /* ---- driveline ---- */
  const axleY = r;
  const ends: [number, "front" | "rear"][] = [[half, "front"], [-half, "rear"]];
  /* A solid axle and everything on it hangs from one group, so a bump on one wheel tilts all of it. */
  const carriers = {} as Record<"front" | "rear", THREE.Group>;
  for (const [x, end] of ends) {
    const g = new THREE.Group();
    g.position.set(x, axleY, 0);
    b.rig.group.add(g);
    carriers[end] = g;
  }
  b.rig.pivotY = axleY;
  const solidRear = v.rearAxle === "solid";
  b.rig.rear.restY = axleY;
  if (solidRear) b.rig.rear.axle = carriers.rear;

  for (const [, end] of ends) {
    const kind = end === "front" ? v.frontAxle : v.rearAxle;
    const driven = v.driven === "all" || v.driven === end;
    const label = end === "front" ? "Front" : "Rear";
    if (kind === "solid") {
      const ax = b.part(`${end}-solid-axle`, "solid-axle", "suspension", `${label} solid axle`, "One rigid beam joins both wheels. Tough and simple, but a bump on one side tilts the other.", carriers[end]);
      b.tube(ax, 0.055, hub * 2, "z", "axle", [0, 0, 0], 8);
      const d = b.part(`${end}-diff`, "differential", "driveline", v.id === "wrangler" ? `${label} differential with locker` : `${label} differential`,
        v.id === "wrangler" ? "Turns the drive toward the wheels. The locker makes both wheels turn together when one has no grip." : "Turns the drive toward the wheels and lets the outside wheel go faster in a corner.", carriers[end]);
      const off = end === "front" ? 0.18 : 0;
      b.tube(d, 0.16, 0.2, "z", "axle", [0, 0, off], 10);
      b.box(d, [0.16, 0.1, 0.1], "axle", [end === "front" ? -0.18 : 0.18, 0, off]);
      if (v.id === "wrangler") b.tube(d, 0.1, 0.1, "z", "mark", [0, 0, off + 0.14], 10);
    } else if (driven) {
      const electric = v.kind === "electric";
      if (!electric && v.engineDirection === "lengthways") {
        const d = b.part(`${end}-diff`, "differential", "driveline", end === "rear" && v.id === "mustang" ? "Limited-slip rear differential" : `${label} differential`,
          "Turns the drive toward the wheels. It is fixed to the car, so only the light shafts move with the wheels.");
        d.position.set(carriers[end].position.x, axleY, 0);
        b.tube(d, 0.15, 0.2, "z", "axle", [0, 0, 0], 10);
        b.box(d, [0.16, 0.1, 0.1], "axle", [end === "front" ? -0.18 : 0.18, 0, 0]);
      }
      const hs = b.part(`${end}-half-shafts`, "half-shaft", "driveline", `${label} half shafts`, "Short jointed shafts that keep driving while each wheel moves up and down.", carriers[end]);
      for (const z of [1, -1]) {
        const holder = b.shaft(hs, [0, 0, z * 0.13], [0, 0, z * hub], 0.03, "wheelRpm", -z, { end, side: z > 0 ? "left" : "right" });
        const joint = b.tube(hs, 0.055, 0.08, "z", "dark", [0, 0, z * (hub - 0.05)], 8);
        if (end === "front") b.rig.steer.halves.push({ holder, joint, inner: new THREE.Vector3(0, 0, z * 0.13), outer: new THREE.Vector3(0, 0, z * (hub - side)), corner: b.rig.steer[z > 0 ? "left" : "right"], length: hub - 0.13 });
      }
    }
  }

  const gearboxName = v.gearboxes.map((g) => g.name).join(" or ");
  if (lengthways) {
    const gx = engineAt[0] - 0.62, gy = engineAt[1] - 0.12;
    const box = b.part("gearbox", "gearbox", "driveline", v.gearboxes.length > 1 ? gearboxName : v.gearboxes[0]!.name, "Swaps engine speed for pull. Low gears multiply torque; high gears let the engine turn slowly.");
    /* The case is cut open on the car's left. The narrow tail stays shut. */
    b.mesh(box, joined([openCase([0.62, 0.3, 0.32], [0, 0, 0], ["+z"], 0.012, { rear: 0.08, side: 0.04 }), new THREE.BoxGeometry(0.265, 0.2, 0.22).translate(-0.4375, -0.02, 0)]), "gear", [gx, gy, 0]).userData.case = true;
    for (const g of v.gearboxes) buildWorks(b, g.id === "manual" ? "manual" : "auto", g.id, g.ratios.map((x) => x.value), [gx, gy, 0]);
    const four = v.driven === "all";
    const outX = four ? gx - 0.85 : gx - 0.58;
    if (four) {
      const t = b.part("transfer-case", "transfer-case", "driveline", v.lowRange ? "Rock-Trac transfer case" : "Transfer case",
        v.lowRange ? "Sends drive to both axles. Its 4:1 low range makes every gear four times stronger and four times slower." : "Splits the drive between the back axle and a second shaft to the front.");
      b.box(t, [0.24, 0.26, 0.5], "gear", [gx - 0.7, gy - 0.05, 0.1]);
      const front = b.part("front-shaft", "shaft", "driveline", "Front driveshaft", "Runs forward from the transfer case beside the engine to the front axle.");
      const off = v.frontAxle === "solid" ? 0.18 : 0;
      b.shaft(front, [gx - 0.56, gy - 0.12, 0.28], [half - 0.27, axleY, off], 0.035, "shaftRpm");
    }
    const shaft = b.part("rear-shaft", "shaft", "driveline", "Rear driveshaft", "Carries the drive from the gearbox to the back axle.");
    b.shaft(shaft, [outX, gy - 0.05, 0], [-half + 0.27, axleY, 0], 0.045, "shaftRpm");
    b.arrows([engineAt, [outX, gy, 0]], "engine", arrowGeo, arrowMat);
    b.arrows([[outX, gy, 0], [-half, axleY, 0]], "drive", arrowGeo, arrowMat);
    if (four) b.arrows([[outX + 0.2, gy - 0.1, 0.28], [half, axleY, v.frontAxle === "solid" ? 0.18 : 0]], "drive", arrowGeo, arrowMat);
  } else if (v.kind === "cvt") {
    const c = b.part("gearbox", "cvt", "driveline", v.gearboxes[0]!.name, "A steel belt runs between two pulleys that open and close, so the ratio slides instead of stepping.");
    const z = -0.3;
    /* The case is cut open on the side that faces the pulleys. */
    b.mesh(c, openCase([0.5, 0.36, 0.12], [0, 0, 0], ["-z"]), "gear", [half + 0.08, r + 0.12, z + 0.16]).userData.case = true;
    /* The second pulley stands just clear of the half shaft below it. */
    const first = { x: half + 0.2, y: r + 0.2 }, second = { x: half - 0.06, y: r + 0.135 };
    const pulleys = b.part("belt-gears", "gearbox", "driveline", "Cone pulleys and steel belt", "Each pulley is two cones. Squeezed together they push the belt outward; opened, they let it sink. One grows as the other shrinks, so the ratio slides.");
    const cones: BeltRig["cones"] = [];
    const turning = ([["second", second, BELT.cones[1]], ["first", first, BELT.cones[0]]] as const).map(([on, at, rad]) => {
      const p = new THREE.Group();
      p.position.set(at.x, at.y, z);
      pulleys.add(p);
      for (const side of [1, -1] as const) {
        const node = b.mesh(p, side > 0 ? joined([coneShape(rad, side), rodShape(0.016, 0.1, "z", [0, 0, 0.05], 8)]) : coneShape(rad, side), "steel", [0, 0, 0]);
        cones.push({ node, side, on });
      }
      const spinner: Spinner = { node: p, axis: "z", key: "shaftRpm", sign: -1 };
      b.rig.spinners.push(spinner);
      return spinner;
    });
    const belt = b.mesh(pulleys, beltShape(), "sun", [0, 0, z]);
    belt.frustumCulled = false;
    const box = v.gearboxes[0]!;
    b.rig.belt = { first, second, apart: Math.hypot(first.x - second.x, first.y - second.y), range: [box.ratios[0]!.value, box.ratios[1]!.value], axle: box.axle.value, cones, belt: belt.geometry, drive: turning[1]!, ratio: 1, gone: 0, laid: null };
    poseBelt(b.rig.belt, box.ratios[0]!.value);
    b.arrows([engineAt, [half + 0.1, r + 0.12, z], [half, axleY, 0]], "engine", arrowGeo, arrowMat);
  } else if (v.kind === "hybrid") {
    const z = -0.16;
    const at: V3 = [half + 0.16, r + 0.18, z];
    const p = b.part("planetary", "planetary", "driveline", "Planetary power split", "Sun, planets and ring. The engine turns the planets, the generator holds the sun, and the ring drives the wheels.");
    p.position.set(...at);
    const scale = 0.17 / POWER_SPLIT.ringTeeth.value;
    const sunR = POWER_SPLIT.sunTeeth.value * scale, planetR = POWER_SPLIT.planetTeeth.value * scale;
    const spin = (key: SpinKey) => {
      const g = new THREE.Group();
      p.add(g);
      b.rig.spinners.push({ node: g, axis: "z", key, sign: -1 });
      return g;
    };
    const sun = spin("sunRpm");
    b.tube(sun, sunR, 0.07, "z", "sun", [0, 0, 0], 10);
    b.box(sun, [sunR * 1.6, 0.012, 0.08], "dark", [0, 0, 0]);
    const carrier = spin("carrierRpm");
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      b.tube(carrier, planetR, 0.06, "z", "planet", [Math.cos(a) * (sunR + planetR), Math.sin(a) * (sunR + planetR), 0], 10);
    }
    const ring = spin("ringRpm");
    /* The ring gear is a hoop of boxes, so the gears inside it stay in view. */
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const m = b.box(ring, [0.03, 0.078, 0.08], i % 4 ? "ring" : "mark", [Math.cos(a) * 0.187, Math.sin(a) * 0.187, 0]);
      m.rotation.z = a;
    }
    for (const [id, name, job, mz, rad, key] of [
      ["generator", "Generator (MG1)", "Turns spare engine power into electricity, and sets the engine's speed by how fast it lets the sun gear turn.", z - 0.15, 0.13, "sunRpm"],
      ["drive-motor", "Drive motor (MG2)", "Adds its pull to the ring gear. When you slow down it runs backwards as a generator.", z - 0.28, 0.16, "motorRpm"],
    ] as const) {
      const m = b.part(id, "motor", "driveline", name, job);
      const face = new THREE.Group();
      face.position.set(at[0], at[1], mz - 0.06);
      m.add(face);
      b.motor(m, face, rad, 0.1, [at[0], at[1], mz]);
      b.box(face, [rad * 1.6, 0.03, 0.03], "mark", [0, 0, 0]);
      b.rig.spinners.push({ node: face, axis: "z", key, sign: -1 });
    }
    b.arrows([engineAt, at], "engine", arrowGeo, arrowMat);
    b.arrows([[-half + 0.45, floor + 0.2, -0.1], [0, floor + 0.12, -0.3], [half - 0.3, r + 0.1, -0.45], [at[0], at[1], z - 0.28]], "battery", arrowGeo, arrowMat);
    b.arrows([at, [half, axleY, 0]], "drive", arrowGeo, arrowMat);
  } else if (v.motors) {
    const label = (end: End) => (end === "front" ? "Front" : "Rear");
    for (const [x, end] of ends) {
      const m = v.motors[end];
      if (!m) continue;
      const dir = end === "front" ? 1 : -1;
      const g = b.part(`${end}-motor`, "motor", "driveline", m.name, "Pulls at once from a standstill, and runs backwards as a generator when you slow down.");
      const rad = end === "rear" ? 0.16 : 0.13;
      const face = new THREE.Group();
      face.position.set(x + dir * 0.24, r + 0.06, 0.3);
      g.add(face);
      b.motor(g, face, rad, 0.34, [x + dir * 0.24, r + 0.06, 0.12]);
      b.box(face, [rad * 1.6, 0.035, 0.03], "mark", [0, 0, 0]);
      b.rig.spinners.push({ node: face, axis: "z", key: "motorRpm", sign: -1, end });
      const red = b.part(`${end}-reduction`, "gearbox", "driveline", `${end === "front" ? "Front" : "Rear"} single gear, 9:1`, "One fixed gear set. The motor turns nine times for each turn of the wheels.");
      b.mesh(red, openCase([0.42, 0.26, 0.12], [0, 0, 0], ["-z", "+y"], 0.008), "gear", [x + dir * 0.11, r + 0.03, -0.12]).userData.case = true;
      /* Two steps down, each from a small gear to a large one three times its size: 3 x 3 = 9. */
      const step = Math.sqrt(m.ratio.value), motorAt = new THREE.Vector2(dir * 0.24, 0.06), big = 0.087, small = big / step;
      const middle = motorAt.clone().setLength(big + small), pinion = (motorAt.length() - big - small) / (1 + step);
      const works = b.part(`${end}-gears`, "gearbox", "driveline", `${label(end)} motor gears, small to large`, "A small gear on the motor turns a large one, and a second pair slows it again. Two steps of 3 to 1 make 9 to 1. The split between the steps is our guess (est.).");
      const wheel = (at: THREE.Vector2, geo: THREE.BufferGeometry, color: ColorId, sign: number) => {
        const node = new THREE.Group();
        node.position.set(x + at.x, r + at.y, -0.12);
        works.add(node);
        b.mesh(node, geo, color, [0, 0, 0]);
        b.rig.spinners.push({ node, axis: "z", key: "motorRpm", sign, end });
      };
      wheel(motorAt, joined([gearShape(pinion, 0.034, "z", [0, 0, 0.03]), rodShape(0.012, 0.05, "z", [0, 0, 0.035], 8)]), "sun", -1);
      wheel(middle, joined([gearShape(pinion * step, 0.03, "z", [0, 0, 0.03]), gearShape(small, 0.034, "z", [0, 0, -0.03]), rodShape(0.012, 0.09, "z", [0, 0, 0], 8)]), "planet", 1 / step);
      wheel(new THREE.Vector2(), gearShape(big, 0.03, "z", [0, 0, -0.03]), "ring", -1 / m.ratio.value);
      b.arrows([[0, floor + 0.05, 0.3], [x + dir * 0.24, r + 0.06, 0.12]], "battery", arrowGeo, arrowMat);
      b.arrows([[x + dir * 0.24, r + 0.2, -0.12], [x, axleY, -0.2]], "drive", arrowGeo, arrowMat);
    }
  }
  /* From the middle of each driven axle out to its wheels. */
  for (const [x, end] of ends) {
    if (v.driven !== "all" && v.driven !== end) continue;
    for (const z of [1, -1]) b.arrows([[x, axleY + 0.06, z * 0.1], [x, axleY + 0.06, z * (side + 0.1)]], "drive", arrowGeo, arrowMat, false);
  }

  /* ---- suspension, wheels and brakes ---- */
  for (const [x, end] of ends) {
    const kind = end === "front" ? v.frontAxle : v.rearAxle;
    const label = end === "front" ? "Front" : "Rear";
    const inward = end === "front" ? -1 : 1;
    const leaf = end === "rear" && v.rearSprings === "leaf";
    const strut = end === "front" && (v.id === "civic" || v.id === "camry" || v.id === "mustang");
    const springs = b.part(`${end}-springs`, leaf ? "leaf-spring" : strut ? "strut" : "coil", "suspension",
      leaf ? "Rear leaf springs" : strut ? "Front struts" : `${label} coil springs and dampers`,
      leaf ? "Stacked steel strips. They hold up heavy loads and also keep the axle in its place, so no links are needed."
        : strut ? "Spring, damper and upper steering pivot in one leg, which leaves room for a sideways engine."
          : "The coil holds the car up. The damper beside it stops the bouncing.");
    /* The strips are clamped to the axle, so they hang from it and rise with it. */
    const leaves = leaf ? new THREE.Group() : null;
    if (leaves) {
      leaves.userData = { ...springs.userData };
      b.rig.layered.push(leaves);
      carriers[end].add(leaves);
      for (const z of [0.5, -0.5]) {
        /* Three stacked strips, each shorter than the last, with ends that curve up to the frame. */
        for (let i = 0; i < 4; i++) b.box(leaves!, [0.95 - i * 0.2, 0.022, 0.07], "spring", [0, -0.07 - i * 0.026, z]);
        b.link(springs, [x + 0.46, r - 0.07, z], [x + 0.72, r + 0.06, z], 0.03, "spring");
        b.link(springs, [x - 0.46, r - 0.07, z], [x - 0.72, r + 0.06, z], 0.03, "spring");
        b.link(springs, [x + 0.1, r + 0.02, z * 0.8], [x + 0.28, r + 0.42, z * 0.7], 0.05, "steel");
      }
    } else {
      const z0 = kind === "solid" ? 0.5 : hub - 0.16;
      const h = strut ? 0.5 : 0.34;
      for (const z of [z0, -z0]) b.coil(springs, [x + (kind === "solid" ? 0 : inward * 0.04), r + h / 2 + (strut ? 0.02 : 0.06), z], h, strut ? 0.075 : 0.065);
    }
    if (!leaf) {
      const links = b.part(`${end}-links`, "link", "suspension", kind === "solid" ? `${label} links and track bar` : `${label} control arms`,
        kind === "solid" ? "Links stop the axle sliding forward or back. The track bar stops it sliding sideways." : "They let this wheel move up and down without moving the one across from it.");
      for (const z of [1, -1]) {
        if (kind === "solid") {
          /* In front they run a little closer together, clear of the turned tyres. */
          const at = end === "front" ? 0.4 : 0.46;
          b.link(links, [x, r - 0.06, z * at], [x + inward * 0.85, r + 0.06, z * (at - 0.06)], 0.05, "link");
          b.link(links, [x, r + 0.12, z * 0.25], [x + inward * 0.6, r + 0.16, z * 0.36], 0.04, "link");
        } else {
          b.link(links, [x, r - 0.12, z * hub], [x + 0.2, r - 0.1, z * 0.3], 0.04, "link");
          b.link(links, [x, r - 0.12, z * hub], [x - 0.2, r - 0.1, z * 0.3], 0.04, "link");
          if (!strut) b.link(links, [x, r + 0.17, z * (hub - 0.02)], [x + 0.12, r + 0.19, z * 0.38], 0.035, "link");
          if (end === "rear") b.link(links, [x, r - 0.02, z * hub], [x + 0.55, r - 0.02, z * (hub - 0.12)], 0.035, "link");
        }
      }
      if (kind === "solid") b.link(links, [x + inward * -0.14, r + 0.02, hub - 0.1], [x + inward * -0.14, r + 0.16, -0.42], 0.04, "link");
    }
    if (end === "front") {
      const bar = b.part("sway-bar", "sway-bar", "suspension", v.id === "wrangler" ? "Front sway bar with electric disconnect" : "Front sway bar",
        v.id === "wrangler" ? "Twists to hold the body level in corners. A switch unhooks it so the axle can follow rough ground." : "A bar that twists when one side rises, to hold the body level in corners.");
      const bx = x + (strut || kind !== "solid" ? -0.32 : 0.34);
      /* The arms run inboard of the turned tyres and swing out only beside the links, through the open middle of the wheel. */
      const inner = SWAY_IN[v.id], out = hub * 0.85, y = r + 0.02, part = (hub - out) / (hub - 0.3);
      /* Under the half shaft, on to the rear leg of the lower arm; the Jeep's meet its axle. */
      const [footX, footY] = kind === "solid" ? [x, r - 0.04] : [x - 0.2 * part, r - 0.12 + 0.02 * part], near = footX + Math.sign(bx - x) * 0.05;
      const pieces: THREE.BufferGeometry[] = [rodShape(0.022, inner * 2, "z", [bx, y, 0], 8)];
      for (const z of [1, -1]) for (const [from, to] of [[[bx, y, z * inner], [near, footY + 0.01, z * inner]], [[near, footY + 0.01, z * inner], [footX, footY, z * out]]] as [V3, V3][]) pieces.push(barShape(from, to, 0.022));
      b.mesh(bar, joined(pieces), "bar", [0, 0, 0]);
    }
    for (const [z, sideName] of [[1, "left"], [-1, "right"]] as const) {
      /* A front corner turns about the middle of its tyre, so its own zero is there. */
      const corner = end === "front" ? b.rig.steer[sideName] : new THREE.Group(), pivot = end === "front" ? z * side : 0;
      corner.position.z = pivot;
      carriers[end].add(corner);
      if (end === "rear" && z === 1 && !solidRear) b.rig.rear.left = corner;
      const spin = new THREE.Group();
      spin.position.set(0, 0, z * side - pivot);
      corner.add(spin);
      b.rig.spinners.push({ node: spin, axis: "z", key: "wheelRpm", sign: -1, end, side: sideName });
      const w = b.part(`${end}-${sideName}-wheel`, "wheel", "suspension", `${label} ${sideName} wheel`, "The only thing touching the road. Every pull, turn and stop goes through a patch about the size of a hand.", spin);
      /* An open tyre ring, so the brake behind the spokes can be seen. */
      b.mesh(w, b.shared(`tyre ${r} ${tyreW}`, () => tyreShape(r, tyreW)), "tyre", [0, 0, 0]);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const m = b.box(w, [r - 0.1, 0.05, 0.03], "rim", [Math.cos(a) * (r - 0.1) / 2, Math.sin(a) * (r - 0.1) / 2, z * (tyreW / 2 - 0.05)]);
        m.rotation.z = a;
      }
      b.tube(w, 0.06, 0.06, "z", "rim", [0, 0, z * (tyreW / 2 - 0.05)], 8);
      const brake = b.part(`${end}-${sideName}-brake`, "brake", "brakes", `${label} ${sideName} brake`, "Pads squeeze a spinning disc and turn motion into heat.", corner);
      const disc = new THREE.Group();
      disc.position.set(0, 0, z * hub - pivot);
      brake.add(disc);
      b.tube(disc, r * 0.5, 0.025, "z", "brake", [0, 0, 0], 14).material = b.rig.discs[end];
      b.box(brake, [0.08, 0.16, 0.09], "engine", [-inward * r * 0.42, 0.03, z * hub - pivot]);
    }
  }
  buildSteering(b, v, { half, r, side, hub }, carriers.front);

  /* ---- battery ---- */
  if (v.kind === "electric") {
    const pack = b.part("battery-floor", "battery-floor", "brakes", "Floor battery pack", "Stores all the energy. On this car it is a flat box bolted under a normal floor, not a part of the body's strength. The floor is left out here so you can see it.");
    const len = half * 2 - r * 2 - 0.18, w = side * 2 - 0.42;
    b.box(pack, [len, 0.05, w], "dark", [0, floor - 0.1, 0]);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) b.box(pack, [len / 6 - 0.03, 0.07, w / 4 - 0.03], "battery", [-len / 2 + (len * (k + 0.5)) / 6, floor - 0.045, -w / 2 + (w * (i + 0.5)) / 4]);
    const pump = b.part("heat-pump", "heat-pump", "brakes", "Heat pump and Octovalve", "Moves heat between the battery, motors and cabin. One eight-port valve decides where it goes.");
    b.box(pump, [0.24, 0.2, 0.3], "pump", [half + 0.52, floor + 0.34, 0.22]);
    for (let i = 0; i < 8; i++) b.tube(pump, 0.018, 0.08, "x", "mark", [half + 0.67, floor + 0.29 + (i >> 2) * 0.09, 0.12 + (i % 4) * 0.066], 6);
  } else if (v.kind === "hybrid") {
    const pack = b.part("battery-pack", "battery-pack", "brakes", "Hybrid battery", "A small store that catches braking energy and gives it back when you speed up. Its place under the back seat is a sketch.");
    b.box(pack, [0.42, 0.16, 0.8], "battery", [-half + 0.6, floor + 0.32, -0.05]);
  }


  const bounds = new THREE.Box3().setFromObject(b.rig.group);
  bounds.getCenter(b.rig.fit.center);
  bounds.getSize(b.rig.fit.half).multiplyScalar(0.5);
  b.rig.group.traverse((o) => {
    if (o.userData.partId !== "body") return;
    bounds.setFromObject(o);
    b.rig.shellZ.min = Math.min(b.rig.shellZ.min, bounds.min.z);
    b.rig.shellZ.max = Math.max(b.rig.shellZ.max, bounds.max.z);
  });
  return b.rig;
}

/**
 * The rack lies low and just ahead of the front axle, and the wheels' steering arms point back, so both rods pass under
 * the shafts and links. Forward and up from the middle of the wheel, metres, by eye.
 */
const RACK = { x: 0.24, y: -0.2, armX: -0.17, armY: -0.19 } as const;
const RACK_HALF = 0.25;
/** The Jeep's short arm under its steering box, pointing back from its own upright shaft. */
const BOX_ARM = 0.22;

function buildSteering(b: CarBuilder, v: VehicleData, d: { half: number; r: number; side: number; hub: number }, axle: THREE.Group): void {
  const { half, r, side, hub } = d, steer = b.rig.steer;
  const copy = (of: THREE.Group, to: THREE.Object3D) => {
    const g = new THREE.Group();
    g.userData = { ...of.userData };
    b.rig.layered.push(g);
    to.add(g);
    return g;
  };
  /** An arm on the wheel's own bracket, and the rod end at its tip. Tips closer in to the wheel keep the rods nearer their true length. */
  const arm = (of: THREE.Group, name: "left" | "right", x: number, y: number, inboard = side - hub + 0.045): RodEnd => {
    const z = name === "left" ? -1 : 1;
    b.bar(copy(of, steer[name]), [0, y * 0.5, z * (side - hub + 0.03)], [x, y, z * inboard], 0.03, "steer");
    return { on: steer[name], at: new THREE.Vector3(x, y, z * inboard) };
  };
  if (v.steering.layout === "rack") {
    const rack = b.part("steering-rack", "steering", "suspension", v.compare.steering.text.startsWith("Electric") ? "Electric steering rack" : "Steering rack", "A toothed bar that the hand wheel slides sideways. It pushes one front wheel and pulls the other.", b.rig.sprung);
    b.tube(rack, 0.028, 0.17, "z", "steel", [half + RACK.x, r + RACK.y, 0], 10);
    const bar = steer.rack = new THREE.Group();
    bar.position.set(half + RACK.x, r + RACK.y, 0);
    rack.add(bar);
    b.tube(bar, 0.014, RACK_HALF * 2, "z", "steer", [0, 0, 0], 8);
    const rods = b.part("tie-rods", "steering", "suspension", "Tie rods", "Two short rods that pass the push of the rack on to the wheels.");
    for (const [name, z] of [["left", 1], ["right", -1]] as const) b.rod(rods, { on: bar, at: new THREE.Vector3(0, 0, z * RACK_HALF) }, arm(rods, name, RACK.armX, RACK.armY, side - hub), 0.013);
    return;
  }
  const box = b.part("steering-box", "steering", "suspension", "Steering box", "Bolted to the frame. Gears inside turn the hand wheel's spin into a strong sideways swing of the arm below it.", b.rig.sprung);
  const at: V3 = [half + 0.44, r + 0.1, 0.33];
  b.box(box, [0.13, 0.15, 0.1], "steel", at);
  b.tube(box, 0.02, 0.18, "y", "steel", [at[0], r - 0.02, at[2]], 8);
  const swing = steer.arm = new THREE.Group();
  swing.position.set(at[0], r - 0.1, at[2]);
  box.add(swing);
  b.box(swing, [BOX_ARM, 0.025, 0.035], "steer", [-BOX_ARM / 2, 0, 0]);
  const long = b.part("drag-link", "steering", "suspension", "Drag link", "A long rod from the steering box across to the far wheel. It pushes that wheel round.");
  b.rod(long, { on: swing, at: new THREE.Vector3(-BOX_ARM, 0, 0) }, arm(long, "right", 0.2, -0.1), 0.016);
  /* The rod between the wheels hangs from the axle, so it follows every move of it. */
  const tie = b.part("tie-rod", "steering", "suspension", "Tie rod", "Joins the two front wheels, so they turn together.", axle);
  b.rod(tie, arm(tie, "left", -0.17, -0.19, 0.12), arm(tie, "right", -0.17, -0.19, 0.12), 0.016);
}

/**
 * How far round each car's wheels are drawn at most, as a share of full steering: all the way, because the tests find
 * every tyre clear of the parts beside it there. Lower a car's share only if a new part gets in its way, and say so on the page.
 */
export const STEER_DRAWN: Record<VehicleId, number> = { f150: 1, wrangler: 1, civic: 1, camry: 1, "model-y": 1, mustang: 1 };

const RING_SIDES = 160, RING_WIDE = 0.05;
/** The Top view backs off to fit turning circles up to this radius, metres. Wider ones run out of the picture. */
export const RING_FIT = 15;

function ringShape(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry(), index: number[] = [];
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array((RING_SIDES + 1) * 6), 3));
  for (let i = 0; i < RING_SIDES; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  geo.setIndex(index);
  return geo;
}

/** Redraw a ring round its own middle. One corner lies at angle `from`, so a very wide ring still passes through its wheel. */
function drawRing(mesh: THREE.Mesh, radius: number, from: number): void {
  const p = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i <= RING_SIDES; i++) {
    const a = from + (i / RING_SIDES) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    p.setXYZ(i * 2, c * (radius - RING_WIDE / 2), 0, s * (radius - RING_WIDE / 2));
    p.setXYZ(i * 2 + 1, c * (radius + RING_WIDE / 2), 0, s * (radius + RING_WIDE / 2));
  }
  p.needsUpdate = true;
}

export function createVehicleRig(): VehicleRig {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#07101f");
  scene.add(new THREE.HemisphereLight("#dbeafe", "#1e293b", 1.7));
  const key = new THREE.DirectionalLight("#ffffff", 2.1);
  key.position.set(4, 7, 5);
  const fill = new THREE.DirectionalLight("#93c5fd", 0.8);
  fill.position.set(-5, 3, -4);
  scene.add(key, fill);
  const grid = new THREE.GridHelper(14, 28, "#1e3a5f", "#13243d");
  scene.add(grid);

  const mats = {} as Record<ColorId, THREE.MeshStandardMaterial>;
  for (const [id, color] of Object.entries(COLORS)) mats[id as ColorId] = new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.15, flatShading: true });
  const glow = new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#38bdf8", emissiveIntensity: 0.7, roughness: 0.5, flatShading: true });
  const arrowMat = new THREE.MeshBasicMaterial({ color: "#fef08a", depthTest: false, transparent: true, opacity: 0.92 });
  const arrowGeo = new THREE.ConeGeometry(0.045, 0.13, 6);
  arrowGeo.rotateZ(-Math.PI / 2);
  const shells: THREE.Material[] = [];

  const see = { transparent: true, depthWrite: false, side: THREE.DoubleSide } as const;
  const glass = new THREE.MeshStandardMaterial({ ...see, color: "#0b1b33", opacity: 0.42, roughness: 0.15, metalness: 0.3, flatShading: true });
  const trim = new THREE.MeshStandardMaterial({ ...see, color: "#020617", opacity: 0.6, roughness: 0.8, flatShading: true });
  const lamp = new THREE.MeshStandardMaterial({ ...see, color: "#fefce8", emissive: "#fef9c3", emissiveIntensity: 0.5, opacity: 0.8 });
  const tailLamp = new THREE.MeshStandardMaterial({ ...see, color: "#ef4444", emissive: "#b91c1c", emissiveIntensity: 0.6, opacity: 0.8 });
  shells.push(glass, trim, lamp, tailLamp);

  const cars = {} as Record<VehicleId, CarRig>;
  const shapes = new Map<string, THREE.BufferGeometry>();
  const data = Object.fromEntries(VEHICLES.map((v) => [v.id, v])) as Record<VehicleId, VehicleData>;
  /* One bump for each car that can be on show. */
  const bumps = [0, 1].map(() => {
    const bump = new THREE.Group();
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1, 0.4), mats.fuel);
    mesh.position.y = 0.5;
    bump.add(mesh);
    bump.visible = false;
    scene.add(bump);
    return bump;
  });
  const iceMat = new THREE.MeshStandardMaterial({ color: "#d6f1ff", roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.85 });
  shells.push(iceMat);
  const iceGeo = new THREE.CircleGeometry(0.36, 9);
  iceGeo.rotateX(-Math.PI / 2);
  iceGeo.scale(1.25, 1, 0.75);
  const ice = [0, 1].map(() => {
    const set = {} as Record<WheelId, THREE.Mesh>;
    for (const id of ["front-left", "front-right", "rear-left", "rear-right"] as const) {
      const mesh = set[id] = new THREE.Mesh(iceGeo, iceMat);
      mesh.visible = false;
      scene.add(mesh);
    }
    return set;
  });
  const rings = [0, 1].map(() => {
    const paint = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide });
    shells.push(paint);
    const pair = { outer: new THREE.Mesh(ringShape(), paint), inner: new THREE.Mesh(ringShape(), paint) };
    for (const mesh of [pair.outer, pair.inner]) { mesh.visible = false; mesh.frustumCulled = false; scene.add(mesh); }
    return pair;
  });
  for (const v of VEHICLES) {
    const shell = new THREE.MeshStandardMaterial({ color: v.color, transparent: true, opacity: 0.17, depthWrite: false, side: THREE.DoubleSide, roughness: 0.4, flatShading: true });
    const pillar = new THREE.MeshStandardMaterial({ color: v.color, transparent: true, opacity: 0.5, depthWrite: false, roughness: 0.5, flatShading: true });
    shells.push(shell, pillar);
    const car = buildCar(v, mats, { shell, pillar, glass, trim, lamp, tailLamp }, arrowGeo, arrowMat, shapes);
    car.group.visible = false;
    scene.add(car.group);
    cars[v.id] = car;
  }

  /* Reused every frame, so nothing new is made while it runs. */
  const at = new THREE.Vector3(), way = new THREE.Vector3(), forward = new THREE.Vector3(1, 0, 0), size = new THREE.Vector3(1, 1, 1);
  const turn = new THREE.Quaternion(), matrix = new THREE.Matrix4();
  const rest = new THREE.Vector3(), now = new THREE.Vector3();
  const posed = new Map<CarRig, { lean: number; rise: number }>();
  const steered = new Map<CarRig, { lean: number; rise: number; s: number }>();
  const ringed = rings.map(() => ({ id: null as VehicleId | null, s: -1 }));
  const wideFit = { center: new THREE.Vector3(), half: new THREE.Vector3() }, wideBox = new THREE.Box3();
  const hits: THREE.Intersection[] = [];
  let lit: string | null = null;
  let first: VehicleId | null = null, second: VehicleId | null = null;
  const fit = { center: new THREE.Vector3(), half: new THREE.Vector3() };
  const plain = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();

  const light = (id: string | null) => {
    if (id === lit) return;
    plain.forEach((m, mesh) => { mesh.material = m; });
    plain.clear();
    lit = id;
    const [carId, partId] = id?.split("/") ?? [];
    if (!carId || !partId || partId === "body") return;
    cars[carId as VehicleId].group.traverse((o) => {
      if (o instanceof THREE.Mesh && !o.userData.arrow && partOf(o) === partId) {
        plain.set(o, o.material);
        o.material = glow;
      }
    });
  };

  /** Put the chosen cars on show: one in the middle, or two side by side with the first on the left (+z). */
  const arrange = (a: VehicleId, b: VehicleId | null) => {
    if (a === first && b === second) return;
    first = a;
    second = b;
    for (const id of Object.keys(cars) as VehicleId[]) {
      cars[id].group.visible = id === a || id === b;
      cars[id].group.position.z = 0;
    }
    const one = cars[a];
    fit.center.copy(one.fit.center);
    fit.half.copy(one.fit.half);
    if (!b) return;
    const two = cars[b];
    /* The gap is measured shell to shell, the middle of the pair from the outermost edges. */
    const proud = one.shellZ.min - (one.fit.center.z - one.fit.half.z) + (two.fit.center.z + two.fit.half.z - two.shellZ.max);
    const across = one.fit.half.z + two.fit.half.z + (CAR_GAP - proud) / 2;
    one.group.position.z = across - one.fit.half.z - one.fit.center.z;
    two.group.position.z = two.fit.half.z - across - two.fit.center.z;
    const front = Math.max(one.fit.center.x + one.fit.half.x, two.fit.center.x + two.fit.half.x);
    const back = Math.min(one.fit.center.x - one.fit.half.x, two.fit.center.x - two.fit.half.x);
    const top = Math.max(one.fit.center.y + one.fit.half.y, two.fit.center.y + two.fit.half.y);
    const low = Math.min(one.fit.center.y - one.fit.half.y, two.fit.center.y - two.fit.half.y);
    fit.center.set((front + back) / 2, (top + low) / 2, 0);
    fit.half.set((front - back) / 2, (top - low) / 2, across);
  };

  /** Turn both front wheels, then bring the shafts, the rack or box, and every rod to where they now are. */
  const poseSteer = (car: CarRig, v: VehicleData, s: number) => {
    const { left, right, halves, rack, arm, rods } = car.steer;
    const angles = carSteer(v, s), turned = angles.ok ? angles.value : null;
    /* A left turn: the left wheel is the inner one. */
    left.rotation.y = turned ? -THREE.MathUtils.degToRad(turned.innerDeg) : 0;
    right.rotation.y = turned ? -THREE.MathUtils.degToRad(turned.outerDeg) : 0;
    for (const h of halves) {
      h.corner.updateMatrix();
      at.copy(h.outer).applyMatrix4(h.corner.matrix);
      way.subVectors(at, h.inner);
      const length = way.length();
      way.divideScalar(length);
      h.holder.quaternion.setFromUnitVectors(forward, way);
      h.holder.position.lerpVectors(h.inner, at, 0.5);
      h.holder.scale.x = length / h.length;
      h.joint.position.copy(at).addScaledVector(way, -0.05);
      h.joint.rotation.y = Math.atan2(way.x, way.z);
    }
    const span = (rod: Rod) => endAt(rod.from, car.group, now).distanceTo(endAt(rod.to, car.group, rest)) - rod.length;
    if (rack) {
      /* The rack stops where both rods have the same length, as they had at rest. */
      let low = -0.3, high = 0.3;
      for (let i = 0; i < 40; i++) {
        rack.position.z = (low + high) / 2;
        if (span(rods[0]!) > span(rods[1]!)) low = rack.position.z; else high = rack.position.z;
      }
      if (!s) rack.position.z = 0;
    } else if (arm) {
      /* The arm swings until the long rod is its own length again. */
      let low = -1.2, high = 1.2;
      for (let i = 0; i < 40; i++) {
        arm.rotation.y = (low + high) / 2;
        if (span(rods[0]!) < 0) low = arm.rotation.y; else high = arm.rotation.y;
      }
      if (!s) arm.rotation.y = 0;
    }
    for (const rod of rods) {
      endAt(rod.from, car.group, now);
      endAt(rod.to, car.group, rest);
      /* Into the space of the piece the rod hangs from; only the axle is not at the car's own zero. */
      const home = rod.mesh.parent!;
      for (const p of [now, rest]) for (let o: THREE.Object3D | null = home; o && o !== car.group; o = o.parent) p.sub(o.position);
      rod.mesh.position.lerpVectors(now, rest, 0.5);
      way.subVectors(rest, now);
      rod.mesh.scale.x = way.length() / rod.length;
      rod.mesh.quaternion.setFromUnitVectors(forward, way.normalize());
    }
  };

  /** The two rings under one car, round the centre its wheels are turning about. The true angles, not the drawn ones. */
  const poseRings = (state: SceneState, id: VehicleId | null, place: 0 | 1) => {
    const { outer, inner } = rings[place]!, s = state.steer ?? 0;
    const v = id ? data[id] : null, solved = v && state.rings && s > 0 ? carSteer(v, s) : null;
    const path = solved?.ok ? solved.value.path : null;
    outer.visible = inner.visible = path !== null;
    if (!v || !path) return;
    const ft = 12 * IN, x = (-v.wheelbaseIn.value * IN) / 2, z = cars[v.id].group.position.z + path.centre * ft;
    for (const mesh of [outer, inner]) mesh.position.set(x, 0.012, z);
    const last = ringed[place]!;
    if (last.id !== v.id || last.s !== s) {
      last.id = v.id;
      last.s = s;
      (outer.material as THREE.MeshBasicMaterial).color.set(v.color);
      drawRing(outer, path.outerFront * ft, Math.atan2(-path.outerRear, v.wheelbaseIn.value / 12));
      drawRing(inner, path.innerRear * ft, -Math.PI / 2);
    }
    const reach = Math.min(RING_FIT, path.outerFront * ft);
    /* A wide ring is fitted as far as it goes on the car's side of the centre. */
    const near = z - path.outerFront * ft;
    wideBox.expandByPoint(at.set(x - reach, 0, near)).expandByPoint(at.set(x + reach, 0, near + reach * 2));
  };

  const apply = (state: SceneState, dt: number) => {
    const other = state.second && state.second.vehicleId !== state.vehicleId ? state.second : null;
    arrange(state.vehicleId, other?.vehicleId ?? null);
    applyCar(state, state, state.grip, 0, dt);
    if (other) applyCar(state, other, state.secondGrip, 1, dt);
    else {
      bumps[1]!.visible = false;
      for (const mesh of Object.values(ice[1]!)) mesh.visible = false;
    }
    wideBox.min.subVectors(fit.center, fit.half);
    wideBox.max.addVectors(fit.center, fit.half);
    poseRings(state, first, 0);
    poseRings(state, second, 1);
    wideBox.getCenter(wideFit.center);
    wideBox.getSize(wideFit.half).multiplyScalar(0.5);
    light(state.selectedId ? `${state.selectedCar ?? state.vehicleId}/${state.selectedId}` : null);
  };

  /** One car: the sliders are shared, the numbers in `own` are its own. */
  const applyCar = (state: SceneState, own: SecondCar, grip: SceneGrip | null | undefined, place: 0 | 1, dt: number) => {
    const bump = bumps[place]!;
    const car = cars[own.vehicleId];
    const v = data[own.vehicleId];
    for (const node of car.layered) node.visible = state.layers[node.userData.layer as LayerId];
    for (const s of car.spinners) {
      const rpm = s.sign * turnRate(s, own.solution[s.key], grip) + (s.plus ? s.plus.sign * turnRate({ ...s, key: s.plus.key }, own.solution[s.plus.key], grip) : 0);
      s.node.rotation[s.axis] = (s.node.rotation[s.axis] + (rpm * Math.PI * 2 * dt) / 60 / SLOW_MOTION) % (Math.PI * 2);
    }
    if (car.engine) poseEngine(car.engine);
    const gearboxId = v.gearboxes.some((g) => g.id === own.gearboxId) ? own.gearboxId : v.gearboxes[0]!.id;
    for (const w of car.works) w.node.visible &&= w.gearboxId === gearboxId;
    if (car.belt) {
      const { belt } = car, ratio = own.solution.ratio / belt.axle, run = (own.solution.shaftRpm + (grip?.add.shaftRpm ?? 0)) * Math.PI * 2 * dt / 60 / SLOW_MOTION;
      if (run || ratio !== belt.laid) {
        belt.gone = (belt.gone - run * beltRadii(belt.ratio, belt.apart, belt.range[0]).second) % 10;
        belt.laid = ratio;
        poseBelt(belt, ratio);
      }
    }

    const track = v.trackIn.value * IN;
    const tilt = bumpTilt(v.rearAxle, state.bumpIn, v.trackIn.value, SUSPENSION_TRAVEL_IN);
    const rise = tilt.ok ? tilt.value.usedIn * IN : 0;
    if (car.rear.axle) {
      /* The right wheel stays on the road, so the middle of the axle rises half as far as the left. */
      car.rear.axle.position.y = car.rear.restY + rise / 2;
      car.rear.axle.rotation.x = -Math.asin(Math.min(1, rise / track));
    } else if (car.rear.left) {
      car.rear.left.position.y = rise;
    }
    for (const end of ["front", "rear"] as const) {
      const [red, green, blue] = discGlow(own.discF[end]);
      const m = car.discs[end];
      m.emissive.setRGB(red, green, blue);
      /* The grey fades as the glow takes over, or the red would wash out to pink. */
      m.color.set(COLORS.brake).multiplyScalar(1 - Math.min(0.85, red * 1.8));
    }

    /* The heat eases to its new value while time runs, and is right at once when a car first comes on show. */
    const cooler = car.radiator, heat = own.heatKw ?? cooler.heatKw ?? 0;
    cooler.heatKw = cooler.heatKw === null || dt <= 0 ? heat : cooler.heatKw + (heat - cooler.heatKw) * (1 - Math.exp(-HEAT_EASE * dt));
    radiatorColor(cooler.heatKw, cooler.paint.color);

    bump.visible = rise > 0;
    bump.scale.y = Math.max(0.001, rise);
    bump.position.set((-v.wheelbaseIn.value * IN) / 2, 0, car.group.position.z + track / 2);

    for (const [id, mesh] of Object.entries(ice[place]!) as [WheelId, THREE.Mesh][]) {
      mesh.visible = grip?.icy.includes(id) ?? false;
      const [end, side] = id.split("-");
      /* Just clear of the road, and on top of the bump when there is one. */
      mesh.position.set(((end === "front" ? 1 : -1) * v.wheelbaseIn.value * IN) / 2, 0.006 + (id === "rear-left" ? rise : 0), car.group.position.z + ((side === "left" ? 1 : -1) * track) / 2);
    }

    for (const run of car.arrows) {
      const dir = own.solution.flow[run.flow];
      run.mesh.visible = dir !== 0;
      if (!dir) continue;
      const n = run.mesh.count;
      run.phase = (((run.phase + (dir * ARROW_SPEED * dt) / run.length) % 1) + 1) % 1;
      for (let i = 0; i < n; i++) {
        const u = (i / n + run.phase) % 1;
        pointOn(run, u, at, way);
        turn.setFromUnitVectors(forward, way.multiplyScalar(dir));
        run.mesh.setMatrixAt(i, matrix.compose(at, turn, size));
      }
      run.mesh.instanceMatrix.needsUpdate = true;
    }
    const lean = state.cornerG > 0 ? -THREE.MathUtils.degToRad(leanDrawn(own.rollDeg)) : 0;
    const pose = posed.get(car);
    if (lean !== pose?.lean || rise !== pose.rise) {
      posed.set(car, { lean, rise });
      const c = Math.cos(lean), s = Math.sin(lean), y0 = car.pivotY;
      car.sprung.rotation.x = lean;
      /* Drawn larger than life, a hard turn would push a low sill through the road, so the body rides up just enough. */
      const lift = lean ? Math.max(0, 0.02 - (y0 + (car.sill[0] - y0) * c - car.sill[1] * Math.abs(s))) : 0;
      car.sprung.position.set(0, y0 * (1 - c) + lift, -y0 * s);
      for (const tie of car.ties) {
        tie.node.scale.set(1, 1, 1);
        tie.node.position.copy(tie.at);
        tie.node.quaternion.copy(tie.turn);
        /* A bump lifts the wheel end: with the whole axle, or with the left wheel alone. */
        tie.foot.copy(tie.a);
        const axle = tie.a.x < 0 ? car.rear.axle : null;
        if (rise && axle) {
          tie.foot.sub(now.set(axle.position.x, car.rear.restY, 0)).applyQuaternion(axle.quaternion).add(axle.position);
        } else if (rise && tie.a.x < 0 && tie.a.z > 0) tie.foot.y += rise;
        if (!lean && !rise) continue;
        rest.subVectors(tie.b, tie.a);
        /* The body end, after the lean, measured from the wheel end that stays put. */
        const up = tie.b.y - y0;
        now.set(tie.b.x, y0 + lift + up * c - tie.b.z * s, up * s + tie.b.z * c).sub(tie.foot);
        const stretch = now.length() / rest.length();
        turn.setFromUnitVectors(rest.normalize(), now.normalize());
        tie.node.position.sub(tie.a).multiplyScalar(stretch).applyQuaternion(turn).add(tie.foot);
        tie.node.quaternion.premultiply(turn);
        tie.node.scale[tie.along] = stretch;
      }
    }
    const s = Math.min(state.steer ?? 0, STEER_DRAWN[v.id]), last = steered.get(car);
    if (s !== last?.s || lean !== last.lean || rise !== last.rise) {
      steered.set(car, { s, lean, rise });
      poseSteer(car, v, s);
    }
  };

  const pick = (ray: THREE.Raycaster): Picked | null => {
    hits.length = 0;
    for (const id of [first, second]) if (id) ray.intersectObject(cars[id].group, true, hits);
    /* The nearest car wins, even if only its shell is hit: a click on it must not land on the car behind. */
    let nearest: VehicleId | null = null;
    let shellHit: Picked | null = null;
    for (const h of hits) {
      if (h.object.userData.arrow || !isShownInScene(h.object)) continue;
      const id = partOf(h.object);
      /* The see-through shell only counts when nothing is behind it. */
      if (!id) continue;
      const vehicleId: VehicleId = second && isUnder(h.object, cars[second].group) ? second : first!;
      nearest ??= vehicleId;
      if (vehicleId !== nearest) continue;
      if (id === "body") shellHit = { vehicleId, id };
      else return { vehicleId, id };
    }
    return shellHit;
  };

  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    light(null);
    const made = new Set<THREE.BufferGeometry>();
    scene.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (o instanceof THREE.Mesh) made.add(o.geometry);
    });
    /* Some shapes are shared, so each is freed once. */
    for (const geo of made) geo.dispose();
    grid.dispose();
    for (const car of Object.values(cars)) { car.discs.front.dispose(); car.discs.rear.dispose(); car.radiator.paint.dispose(); }
    for (const m of [...Object.values(mats), ...shells, glow, arrowMat]) m.dispose();
    scene.clear();
  };

  return { scene, cars, ice, rings, fit, wideFit, apply, pick, dispose };
}

/** A point and direction on a run of straight pieces, written into the vectors given. */
function pointOn(run: ArrowRun, u: number, at: THREE.Vector3, way: THREE.Vector3): void {
  let left = u * run.length;
  const pieces = run.curve.curves as THREE.LineCurve3[];
  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    const len = p.v1.distanceTo(p.v2);
    if (left <= len || i === pieces.length - 1) {
      at.lerpVectors(p.v1, p.v2, len > 0 ? Math.min(1, left / len) : 0);
      way.subVectors(p.v2, p.v1).normalize();
      return;
    }
    left -= len;
  }
}

function isUnder(node: THREE.Object3D, top: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = node; o; o = o.parent) if (o === top) return true;
  return false;
}

/** A name tag: where it points in the view (pixels), and its own size. */
export interface NameTag { x: number; y: number; w: number; h: number; ahead: boolean }

/**
 * Where each name goes: centred just above its point. Two that would cover each other are stacked, the higher one
 * moving up. Null means it would leave the view, so it is hidden.
 */
export function placeNames(tags: readonly NameTag[], view: { w: number; h: number }, gap = 4): ({ left: number; top: number } | null)[] {
  const at = tags.map((t) => ({ left: t.x - t.w / 2, top: t.y - t.h }));
  const [a, b] = at, [ta, tb] = tags;
  if (a && b && ta!.ahead && tb!.ahead && a.left < b.left + tb!.w + gap && b.left < a.left + ta!.w + gap && a.top < b.top + tb!.h + gap && b.top < a.top + ta!.h + gap) {
    if (a.top < b.top) a.top = b.top - ta!.h - gap; else b.top = a.top - tb!.h - gap;
  }
  return at.map((p, i) => {
    const t = tags[i]!;
    return t.ahead && p.left >= 0 && p.top >= 0 && p.left + t.w <= view.w && p.top + t.h <= view.h ? p : null;
  });
}

/** The nearest named part this mesh belongs to. */
export function partOf(node: THREE.Object3D | null): string | null {
  for (let o = node; o; o = o.parent) if (typeof o.userData.partId === "string") return o.userData.partId;
  return null;
}

/* ------------------------------------------------------------------ */
/* Browser stage                                                       */
/* ------------------------------------------------------------------ */

export interface StageCallbacks {
  onSelect: (part: Picked | null) => void;
  onHover: (hover: (Picked & { x: number; y: number }) | null) => void;
  onContextLost: (lost: boolean) => void;
}

export type ViewId = "three-quarter" | "side" | "top" | "front";
export const VIEWS: Record<ViewId, [number, number, number]> = {
  "three-quarter": [1.1, 0.75, 1.35],
  side: [0, 0.18, 1],
  top: [0, 1, 0.12],
  front: [1, 0.25, 0.12],
};
const FLIGHT_SECONDS = 0.55;
export const FOV = 38;

const shownKey = (s: SceneState) => `${s.vehicleId}+${s.second?.vehicleId ?? ""}`;

export class VehiclesStage {
  private readonly container: HTMLElement;
  private readonly callbacks: StageCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly rig: VehicleRig;
  private readonly resizeObserver: ResizeObserver;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly flight = { on: false, t: 0, p0: new THREE.Vector3(), p1: new THREE.Vector3(), t0: new THREE.Vector3(), t1: new THREE.Vector3() };
  private view: ViewId = "three-quarter";
  /** The car or cars on show, so a change is noticed. */
  private shown: string;
  private readonly spot = new THREE.Vector3();
  /** Half the size of what the camera was last fitted to, so a change in the turning circles is noticed. */
  private readonly fitted = new THREE.Vector3();
  /** Page text the stage keeps above each car. Set by the page; empty when names are off. */
  public names: readonly { vehicleId: VehicleId; el: HTMLElement }[] = [];
  private down: { x: number; y: number } | null = null;
  private lastW = 0;
  private lastH = 0;
  private lastDpr = 0;
  private contextLost = false;
  private disposed = false;

  constructor(container: HTMLElement, callbacks: StageCallbacks, first: SceneState) {
    this.container = container;
    this.callbacks = callbacks;
    this.shown = shownKey(first);
    /* The renderer first: if the browser has no 3D to give, nothing else has been made yet. */
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    const dom = this.renderer.domElement;
    dom.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
    container.appendChild(dom);
    this.rig = createVehicleRig();
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 300);
    this.controls = new OrbitControls(this.camera, dom);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.1;
    this.controls.minDistance = 1.5;
    this.controls.maxDistance = 40;
    this.controls.maxPolarAngle = Math.PI * 0.62;
    this.controls.addEventListener("start", this.cancelFlight);

    dom.addEventListener("pointerdown", this.handleDown);
    dom.addEventListener("pointermove", this.handleMove);
    dom.addEventListener("pointerup", this.handleUp);
    dom.addEventListener("pointerleave", this.handleLeave);
    dom.addEventListener("pointercancel", this.handleLeave);
    dom.addEventListener("webglcontextlost", this.handleLost);
    dom.addEventListener("webglcontextrestored", this.handleRestored);

    this.rig.apply(first, 0);
    this.showView("three-quarter", true);
    this.resize();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
  }

  /** Fly to a view of the car on show. A drag or a wheel turn takes over at once. */
  public showView(view: ViewId, now = false): void {
    if (this.disposed) return;
    this.view = view;
    this.aimAtView();
    const f = this.flight;
    if (now) {
      f.on = false;
      this.landOnView();
      return;
    }
    f.p0.copy(this.camera.position);
    f.t0.copy(this.controls.target);
    f.t = 0;
    f.on = true;
  }

  /** True while the camera still stands where the page put it. */
  private untouched(): boolean {
    const f = this.flight;
    return f.on || (this.camera.position.distanceTo(f.p1) < 1e-3 && this.controls.target.distanceTo(f.t1) < 1e-3);
  }

  /** Fit the camera to the view. A camera the user has not moved also stands as far back as the new shape needs. */
  private frame(): void {
    const f = this.flight;
    const untouched = this.untouched();
    applyFrame(this.camera, frameView({ w: this.lastW, h: this.lastH }, null));
    if (!untouched) return;
    this.aimAtView();
    if (!f.on) this.landOnView();
  }

  /** Where the present view wants the camera, for the present shape. */
  private aimAtView(): void {
    const f = this.flight;
    const { center, half } = this.view === "top" ? this.rig.wideFit : this.rig.fit;
    const back = fitDistance(half, VIEWS[this.view], FOV, this.camera.aspect);
    this.fitted.copy(half);
    this.controls.maxDistance = Math.max(40, back * 1.2);
    f.t1.copy(center);
    f.p1.set(...VIEWS[this.view]).normalize().multiplyScalar(back).add(center);
  }

  private landOnView(): void {
    this.camera.position.copy(this.flight.p1);
    this.controls.target.copy(this.flight.t1);
    this.controls.update();
  }

  public partInfo(vehicleId: VehicleId, id: string): PartInfo | null {
    return this.rig.cars[vehicleId].parts.get(id) ?? null;
  }

  public renderFrame(state: SceneState, dt: number, moving = true): void {
    if (this.disposed || this.contextLost) return;
    if (shownKey(state) !== this.shown) {
      this.shown = shownKey(state);
      /* The cars take their places first, so the camera is fitted to where they now stand. */
      this.rig.apply(state, 0);
      this.showView(this.view);
    }
    const f = this.flight;
    if (f.on) {
      f.t = Math.min(1, f.t + Math.min(dt, 0.08) / FLIGHT_SECONDS);
      const k = f.t * f.t * (3 - 2 * f.t);
      this.camera.position.lerpVectors(f.p0, f.p1, k);
      this.controls.target.lerpVectors(f.t0, f.t1, k);
      if (f.t >= 1) f.on = false;
    }
    this.controls.update();
    this.rig.apply(state, moving ? dt : 0);
    if (this.view === "top" && !this.fitted.equals(this.rig.wideFit.half) && this.untouched()) {
      this.aimAtView();
      if (!f.on) this.landOnView();
    }
    this.renderer.render(this.rig.scene, this.camera);
    this.moveNames();
  }

  /** Straight onto the page elements, so nothing in React has to run. */
  private moveNames(): void {
    if (!this.names.length) return;
    const tags = this.names.map(({ vehicleId, el }) => {
      const { fit, group } = this.rig.cars[vehicleId];
      const p = this.spot.set(fit.center.x, fit.center.y + fit.half.y + 0.12, fit.center.z + group.position.z).project(this.camera);
      return { x: ((p.x + 1) / 2) * this.lastW, y: ((1 - p.y) / 2) * this.lastH, w: el.offsetWidth, h: el.offsetHeight, ahead: p.z < 1 && p.z > -1 };
    });
    placeNames(tags, { w: this.lastW, h: this.lastH }).forEach((at, i) => {
      const { style } = this.names[i]!.el;
      style.visibility = at ? "visible" : "hidden";
      if (at) style.transform = `translate(${at.left.toFixed(1)}px, ${at.top.toFixed(1)}px)`;
    });
  }

  /**
   * setSize clears the canvas, and this runs after the frame's own draw but before the
   * browser paints. So: do nothing when nothing changed, and draw again at once when it did.
   */
  private resize(): void {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w === this.lastW && h === this.lastH && dpr === this.lastDpr) return;
    this.lastW = w;
    this.lastH = h;
    this.lastDpr = dpr;
    this.frame();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    if (!this.contextLost) this.renderer.render(this.rig.scene, this.camera);
    this.moveNames();
  }

  private pickAt(e: PointerEvent): { part: Picked | null; x: number; y: number } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    if (rect.width <= 0 || rect.height <= 0) return { part: null, x, y };
    this.pointer.set((x / rect.width) * 2 - 1, 1 - (y / rect.height) * 2);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return { part: this.rig.pick(this.raycaster), x, y };
  }

  private readonly cancelFlight = (): void => { this.flight.on = false; };

  private readonly handleDown = (e: PointerEvent): void => {
    this.down = { x: e.clientX, y: e.clientY };
    this.callbacks.onHover(null);
  };

  private readonly handleUp = (e: PointerEvent): void => {
    const d = this.down;
    this.down = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return;
    this.callbacks.onSelect(this.pickAt(e).part);
  };

  private readonly handleMove = (e: PointerEvent): void => {
    if (this.down) return;
    const { part, x, y } = this.pickAt(e);
    this.callbacks.onHover(part ? { ...part, x, y } : null);
  };

  private readonly handleLeave = (): void => {
    this.down = null;
    this.callbacks.onHover(null);
  };

  private readonly handleLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.callbacks.onContextLost(true);
  };

  private readonly handleRestored = (): void => {
    this.contextLost = false;
    this.callbacks.onContextLost(false);
    if (!this.disposed) this.renderer.render(this.rig.scene, this.camera);
  };

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.resizeObserver.disconnect();
    this.controls.removeEventListener("start", this.cancelFlight);
    this.controls.dispose();
    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", this.handleDown);
    dom.removeEventListener("pointermove", this.handleMove);
    dom.removeEventListener("pointerup", this.handleUp);
    dom.removeEventListener("pointerleave", this.handleLeave);
    dom.removeEventListener("pointercancel", this.handleLeave);
    dom.removeEventListener("webglcontextlost", this.handleLost);
    dom.removeEventListener("webglcontextrestored", this.handleRestored);
    this.rig.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    dom.remove();
  }
}

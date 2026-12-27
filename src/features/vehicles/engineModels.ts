/**
 * The works inside each engine on /vehicles, for the 3D view. No browser needed.
 *
 * Everything is measured from the middle of the crankshaft: x runs along it, and a cylinder at angle `lean` stands
 * leaning that far from upright toward +z. Bore, stroke and rods are drawn to one scale for every car.
 */
import * as THREE from "three";
import { pistonRise, type EngineShape } from "./data/engines.ts";
import { joined, openCase, rodShape, type OpenSide } from "./gearboxModels.ts";

/** Metres drawn for each real millimetre. A little over life size, so the works fill the drawn block. */
export const ENGINE_SCALE = 0.00122;
/** Middle of the crankshaft below the middle of the engine, metres. */
export const CRANK_Y = -0.08;
/** Between one cylinder and the next in a row, metres. */
const PITCH = 0.15;
/** A sideways engine has the car's left frame rail against its far end, so that end stays solid and the four cylinders sit closer, past it. */
const SIDEWAYS = { pitch: 0.125, middle: 0.0795, solid: 0.172 } as const;
/** How far the piston reaches below and above its pin, metres. */
export const PISTON = { below: 0.013, above: 0.027, gap: 0.0012 } as const;
/** Two rods on one place of the crankshaft sit side by side, this far each way from its middle. */
const BESIDE = 0.014;
/** A row of cylinders: its block starts this far from the crankshaft. */
export const BANK = { from: 0.15, high: 0.2, wide: 0.17 } as const;
const WALL = 0.012, JOURNAL = 0.018, ROD_END = 0.017;

export interface Cylinder {
  bank: number;
  x: number;
  /** The row's lean from upright, radians. */
  lean: number;
  /** Where its crank pin stands on the crankshaft at rest, radians from upright. */
  pin: number;
}
export interface EngineLayout { cylinders: Cylinder[]; /** Lean of each row, radians. */ banks: number[]; perBank: number; /** Between cylinders, and the middle of the row along the engine. */ pitch: number; middle: number; long: number; /** How much of the back end is not hollow. */ solid: number; bore: number; throwLength: number; rod: number; /** The row whose side is cut away. */ open: number }

const rad = (deg: number) => (deg * Math.PI) / 180;
/** Crank pins of a four in a row, and of a V8 (each carries two rods), degrees. */
const FOUR = [0, 180, 180, 0], EIGHT = [0, 90, 270, 180];
/** When each cylinder of a V6 is at its top, degrees of crank turn. The rows are a third of a turn apart, which keeps their pistons clear of each other. */
const SIX = [[0, 120, 240], [240, 0, 120]] as const;

export function engineLayout(shape: EngineShape, count: 4 | 6 | 8): EngineLayout {
  const half = rad((shape.vAngleDeg?.value ?? 0) / 2), banks = count === 4 ? [0] : [half, -half], perBank = count / banks.length;
  const { pitch, middle, solid } = count === 4 ? SIDEWAYS : { pitch: PITCH, middle: 0, solid: 0 };
  const cylinders = banks.flatMap((lean, bank) => Array.from({ length: perBank }, (_, n): Cylinder => ({
    bank, lean, x: middle + (n - (perBank - 1) / 2) * pitch + (banks.length === 2 ? (bank ? -BESIDE : BESIDE) : 0),
    pin: count === 6 ? lean - rad(SIX[bank]![n]!) : rad((count === 4 ? FOUR : EIGHT)[n]!),
  })));
  return {
    cylinders, banks, perBank, pitch, middle, solid, long: perBank * PITCH + 0.1, bore: shape.boreMm.value * ENGINE_SCALE, throwLength: (shape.strokeMm.value * ENGINE_SCALE) / 2, rod: shape.rodMm.value * ENGINE_SCALE,
    /* In the wide V the far row's inner side faces up at the viewer; in the others the near row's outer side does. */
    open: count === 8 ? 1 : 0,
  };
}

/** A shape made for an upright cylinder, leaned over to its row. */
const leaned = (g: THREE.BufferGeometry, lean: number) => g.rotateX(lean);

/** A cut-open case as long as the engine, with its back end solid where the layout asks for it. */
function longCase(l: EngineLayout, high: number, wide: number, y: number, open: readonly OpenSide[]): THREE.BufferGeometry[] {
  const parts = [openCase([l.long - l.solid, high, wide], [l.solid / 2, y, 0], open, WALL)];
  if (l.solid) parts.push(new THREE.BoxGeometry(l.solid, high, wide).translate((l.solid - l.long) / 2, y, 0));
  return parts;
}

/** The block with its side and top cut away. The rows of cylinders cover the top. */
export function blockShape(l: EngineLayout): THREE.BufferGeometry {
  const wide = l.banks.length === 2 ? 0.36 : 0.24, parts = longCase(l, 0.26, wide, -0.05 - CRANK_Y, ["+z", "+y"]);
  /* A wide V leaves a gap between its rows, so a plate closes it. */
  if (l.banks[0]! > rad(40)) parts.push(new THREE.BoxGeometry(l.long, 0.014, 0.1).translate(0, 0.165, 0));
  return joined(parts);
}

export function bankShape(l: EngineLayout): THREE.BufferGeometry {
  return joined(longCase(l, BANK.high, BANK.wide, BANK.from + BANK.high / 2, ["+z", "-y"]));
}

/** The far half of each bore, and the roof the piston comes up to. */
export function boreShape(l: EngineLayout): THREE.BufferGeometry {
  const low = l.rod - l.throwLength - PISTON.below, high = l.rod + l.throwLength + PISTON.above + 0.003, r = l.bore / 2 + PISTON.gap, parts: THREE.BufferGeometry[] = [];
  for (const c of l.cylinders) {
    const g = new THREE.CylinderGeometry(r, r, high - low, 8, 1, true, Math.PI / 2, Math.PI), ix = g.index!;
    /* Turned inside out: it is seen from within. */
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); }
    g.computeVertexNormals();
    parts.push(leaned(g.translate(c.x, (low + high) / 2, 0), c.lean));
  }
  const top = BANK.from + BANK.high - WALL;
  for (const lean of l.banks) parts.push(leaned(new THREE.BoxGeometry(l.long - l.solid - WALL * 2, top - high, l.bore).translate(l.solid / 2, (top + high) / 2, 0), lean));
  return joined(parts);
}

/** The crankshaft: a line of journals, with a pin held out to the side by two arms at each place. */
export function crankShape(l: EngineLayout): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], six = l.cylinders.length === 6, two = l.banks.length === 2;
  const arm = (x: number, thick: number, pin: number) => {
    /* The short end past the middle is the counterweight. */
    const up = l.throwLength + 0.012, down = -0.034;
    parts.push(leaned(new THREE.BoxGeometry(thick, up - down, 0.034).translate(x, (up + down) / 2, 0), pin));
  };
  const reach = two ? 0.03 : 0.02;
  let from = l.solid - l.long / 2;
  for (let n = 0; n < l.perBank; n++) {
    const x = l.middle + (n - (l.perBank - 1) / 2) * l.pitch, here = l.cylinders.filter((c) => Math.abs(c.x - x) < l.pitch / 2);
    const pins = six ? here : here.slice(0, 1);
    for (const c of pins) {
      const wide = six ? BESIDE * 2 - 0.004 : reach * 2;
      const pin = rodShape(0.011, wide, "x", [six ? c.x : x, 0, 0], 6);
      parts.push(leaned(pin.translate(0, l.throwLength, 0), c.pin));
    }
    const left = here.reduce((a, c) => (c.x < a.x ? c : a)), right = here.reduce((a, c) => (c.x > a.x ? c : a));
    arm(x - reach - 0.004, 0.008, left.pin);
    arm(x + reach + 0.004, 0.008, right.pin);
    if (six) for (const c of here) arm(x, 0.004, c.pin);
    parts.push(rodShape(JOURNAL, x - reach - from, "x", [(from + x - reach) / 2, 0, 0], 8));
    from = x + reach;
  }
  const end = l.long / 2 + 0.03;
  parts.push(rodShape(JOURNAL, end - from, "x", [(from + end) / 2, 0, 0], 8));
  return joined(parts);
}

/** Its origin is its pin. */
export function pistonShape(l: EngineLayout): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(l.bore / 2, l.bore / 2, PISTON.above + PISTON.below, 10).translate(0, (PISTON.above - PISTON.below) / 2, 0);
}

/** Its origin is the crank pin, and it reaches up to the piston's pin. */
export function rodLinkShape(l: EngineLayout): THREE.BufferGeometry {
  const thick = 0.016;
  return joined([rodShape(ROD_END, thick, "x", [0, 0, 0], 8), new THREE.BoxGeometry(thick * 0.8, l.rod, 0.018).translate(0, l.rod / 2, 0)]);
}

/** One engine's moving works. The crankshaft turns with `shaft`; the pistons and rods follow it. */
export interface EngineRig { layout: EngineLayout; shaft: THREE.Object3D; pistons: THREE.InstancedMesh; rods: THREE.InstancedMesh; laid: number | null }

/** Where the two ends of one rod are for a crank angle, in the plane across the engine: [up, toward +z]. */
export function rodEnds(l: EngineLayout, c: Cylinder, turned: number): { pin: [number, number]; piston: [number, number] } {
  const a = c.pin + turned, h = pistonRise(a - c.lean, l.throwLength, l.rod);
  return { pin: [Math.cos(a) * l.throwLength, Math.sin(a) * l.throwLength], piston: [Math.cos(c.lean) * h, Math.sin(c.lean) * h] };
}

const X_AXIS = new THREE.Vector3(1, 0, 0), ONE = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3(), turn = new THREE.Quaternion(), matrix = new THREE.Matrix4();

/** Put every piston and rod where the crankshaft has them. Does nothing while it stands still. */
export function poseEngine(rig: EngineRig): void {
  const turned = rig.shaft.rotation.x, l = rig.layout;
  if (turned === rig.laid) return;
  rig.laid = turned;
  l.cylinders.forEach((c, n) => {
    const { pin, piston } = rodEnds(l, c, turned);
    rig.pistons.setMatrixAt(n, matrix.compose(at.set(c.x, piston[0], piston[1]), turn.setFromAxisAngle(X_AXIS, c.lean), ONE));
    rig.rods.setMatrixAt(n, matrix.compose(at.set(c.x, pin[0], pin[1]), turn.setFromAxisAngle(X_AXIS, Math.atan2(piston[1] - pin[1], piston[0] - pin[0])), ONE));
  });
  rig.pistons.instanceMatrix.needsUpdate = true;
  rig.rods.instanceMatrix.needsUpdate = true;
}

/* ---- motors: a still ring with copper windings, and a drum that turns inside it ---- */

/** The slice cut out of a motor: how wide, and which way it faces round z, radians. Up and forward, toward the viewer. */
const CUT = { wide: rad(120), toward: rad(34) } as const;
const BARS = 11;

/** A ring along z with a slice cut out of it and its cut ends closed. */
function cutRing(inner: number, outer: number, long: number, z = 0): THREE.BufferGeometry[] {
  const w = long / 2, ring = [[inner, -w], [outer, -w], [outer, w], [inner, w], [inner, -w]].map(([r, y]) => new THREE.Vector2(r, y));
  /* The lathe starts at -y once it lies along z. */
  const hoop = new THREE.LatheGeometry(ring, 12, 0, Math.PI * 2 - CUT.wide).rotateX(Math.PI / 2).rotateZ(CUT.toward + CUT.wide / 2 + Math.PI / 2);
  const ends = [1, -1].map((s) => new THREE.BoxGeometry(outer - inner, 0.001, long).translate((inner + outer) / 2, 0, 0).rotateZ(CUT.toward + (s * CUT.wide) / 2));
  return [hoop, ...ends].map((g) => g.translate(0, 0, z));
}

/** One motor round the middle of its own axle, which lies along z. Drawn sizes, by eye. */
export function motorShapes(radius: number, long: number): { case: THREE.BufferGeometry; windings: THREE.BufferGeometry; drum: THREE.BufferGeometry } {
  const copper = radius - 0.03, drum = radius - 0.05, bars = Array.from({ length: BARS }, (_, n) => {
    const a = CUT.toward + CUT.wide / 2 + ((n + 0.5) / BARS) * (Math.PI * 2 - CUT.wide);
    return new THREE.BoxGeometry(0.02, 0.022, long * 0.96).translate(copper, 0, 0).rotateZ(a);
  });
  return {
    case: joined(cutRing(radius - 0.014, radius, long)),
    /* Bars along the motor, joined by a loop of wire at each end. */
    windings: joined([...bars, ...[1, -1].flatMap((s) => cutRing(copper - 0.012, copper + 0.013, long * 0.12, s * long * 0.44))]),
    /* Three ribs along the drum show it turning. */
    drum: joined([rodShape(drum, long * 0.84, "z", [0, 0, 0], 12), rodShape(0.018, long, "z", [0, 0, 0], 8), ...[0, 1, 2].map((n) => new THREE.BoxGeometry(0.008, 0.016, long * 0.84).translate(drum, 0, 0).rotateZ((n * Math.PI * 2) / 3))]),
  };
}

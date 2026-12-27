/**
 * The works inside each engine on /vehicles, for the 3D view. No browser needed.
 *
 * Everything is measured from the middle of the crankshaft: x runs along it, and a cylinder at angle `lean` stands
 * leaning that far from upright toward +z. Bore, stroke and rods are drawn to one scale for every car.
 */
import * as THREE from "three";
import { pistonRise, type EngineShape } from "./data/engines.ts";
import { joined, openCase, rodShape } from "./gearboxModels.ts";

type V3 = [number, number, number];

/** Metres drawn for each real millimetre. A little over life size, so the works fill the drawn block. */
export const ENGINE_SCALE = 0.00122;
/** Middle of the crankshaft below the middle of the engine, metres. */
export const CRANK_Y = -0.08;
/** Between one cylinder and the next in a row, metres. */
export const PITCH = 0.15;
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
export interface EngineLayout { cylinders: Cylinder[]; /** Lean of each row, radians. */ banks: number[]; perBank: number; long: number; bore: number; throwLength: number; rod: number; /** The row whose side is cut away. */ open: number }

const rad = (deg: number) => (deg * Math.PI) / 180;
/** Crank pins of a four in a row, and of a V8 (each carries two rods), degrees. */
const FOUR = [0, 180, 180, 0], EIGHT = [0, 90, 270, 180];
/** When each cylinder of a V6 is at its top, degrees of crank turn. The rows are a third of a turn apart, which keeps their pistons clear of each other. */
const SIX = [[0, 120, 240], [240, 0, 120]] as const;

export function engineLayout(shape: EngineShape, count: 4 | 6 | 8): EngineLayout {
  const half = rad((shape.vAngleDeg?.value ?? 0) / 2), banks = count === 4 ? [0] : [half, -half], perBank = count / banks.length;
  const cylinders = banks.flatMap((lean, bank) => Array.from({ length: perBank }, (_, n): Cylinder => ({
    bank, lean, x: (n - (perBank - 1) / 2) * PITCH + (banks.length === 2 ? (bank ? -BESIDE : BESIDE) : 0),
    pin: count === 6 ? lean - rad(SIX[bank]![n]!) : rad((count === 4 ? FOUR : EIGHT)[n]!),
  })));
  return {
    cylinders, banks, perBank, long: perBank * PITCH + 0.1, bore: shape.boreMm.value * ENGINE_SCALE, throwLength: (shape.strokeMm.value * ENGINE_SCALE) / 2, rod: shape.rodMm.value * ENGINE_SCALE,
    /* In the wide V the far row's inner side faces up at the viewer; in the others the near row's outer side does. */
    open: count === 8 ? 1 : 0,
  };
}

/** A shape made for an upright cylinder, leaned over to its row. */
const leaned = (g: THREE.BufferGeometry, lean: number) => g.rotateX(lean);

/** The block with its side and top cut away. The rows of cylinders cover the top. */
export function blockShape(l: EngineLayout): THREE.BufferGeometry {
  const wide = l.banks.length === 2 ? 0.36 : 0.24, parts = [openCase([l.long, 0.26, wide], [0, -0.05 - CRANK_Y, 0], ["+z", "+y"], WALL)];
  /* A wide V leaves a gap between its rows, so a plate closes it. */
  if (l.banks[0]! > rad(40)) parts.push(new THREE.BoxGeometry(l.long, 0.014, 0.1).translate(0, 0.165, 0));
  return joined(parts);
}

export function bankShape(l: EngineLayout): THREE.BufferGeometry {
  return openCase([l.long, BANK.high, BANK.wide], [0, BANK.from + BANK.high / 2, 0], ["+z", "-y"], WALL);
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
  for (const lean of l.banks) parts.push(leaned(new THREE.BoxGeometry(l.long - WALL * 2, top - high, l.bore).translate(0, (top + high) / 2, 0), lean));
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
  let from = -l.long / 2;
  for (let n = 0; n < l.perBank; n++) {
    const x = (n - (l.perBank - 1) / 2) * PITCH, here = l.cylinders.filter((c) => Math.abs(c.x - x) < PITCH / 2);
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

/** A tube along z with a slice cut out of it, so the drum inside can be seen. `gap` is the slice, radians, facing `toward`. */
export function motorCase(radius: number, long: number, toward: number, gap: number, wall = 0.012): THREE.BufferGeometry {
  const w = long / 2, ring: V3[] = [[radius - wall, -w, 0], [radius, -w, 0], [radius, w, 0], [radius - wall, w, 0], [radius - wall, -w, 0]];
  const g = new THREE.LatheGeometry(ring.map(([r, y]) => new THREE.Vector2(r, y)), 12, 0, Math.PI * 2 - gap);
  /* The lathe starts at +z and turns toward +x; laid along z its start is at -y. */
  return g.rotateX(Math.PI / 2).rotateZ(toward + gap / 2 + Math.PI / 2);
}

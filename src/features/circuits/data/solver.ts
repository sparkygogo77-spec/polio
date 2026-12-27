/**
 * A small, exact circuit solver: modified nodal analysis (node voltages plus the
 * currents of the parts that fix a voltage) with trapezoidal time steps.
 *
 * Pure TypeScript with no imports, so plain Node tests run it directly.
 *
 * Sign rule used everywhere: a part's voltage is V(a) - V(b), and its current is
 * positive when conventional current flows INTO terminal a, through the part, and
 * out of terminal b. A battery that is delivering power therefore reads negative.
 */

export const GROUND = "0";

export type ComponentKind = "R" | "C" | "L" | "V";

export interface CircuitComponent {
  id: string;
  kind: ComponentKind;
  /** First terminal: the + side of a voltage source. */
  a: string;
  b: string;
  /** Ohms, farads, henries or volts. */
  value: number;
  /** Starting volts for a capacitor, starting amps for an inductor. Default 0. */
  initial?: number;
}

export type SolverErrorCode = "bad-input" | "floating" | "singular";
export interface SolverError {
  ok: false;
  code: SolverErrorCode;
  error: string;
}
export type Solved<T> = { ok: true; value: T } | SolverError;

export interface CircuitSolution {
  /** Volts at each node, ground included. */
  voltages: Record<string, number>;
  /** Amps through each part, a to b. */
  currents: Record<string, number>;
}

const fail = (code: SolverErrorCode, error: string): SolverError => ({ ok: false, code, error });

/* ------------------------------------------------------------------ */
/* Dense linear algebra                                                */
/* ------------------------------------------------------------------ */

/** Below this share of its row's largest entry, a pivot is rounding noise, not a number. */
const PIVOT_FLOOR = 1e-13;

interface Factored {
  n: number;
  lu: Float64Array;
  /** Original row held at each position after the swaps. */
  order: Int32Array;
  /** What each original row was multiplied by, so volts and amps rows compare fairly. */
  scale: Float64Array;
}

/** Gaussian elimination with partial pivoting, kept so later right-hand sides are cheap. Null when singular. */
function factor(source: Float64Array, n: number): Factored | null {
  const lu = Float64Array.from(source);
  const order = new Int32Array(n);
  const scale = new Float64Array(n);
  for (let r = 0; r < n; r++) {
    order[r] = r;
    let max = 0;
    for (let c = 0; c < n; c++) max = Math.max(max, Math.abs(lu[r * n + c]!));
    if (!(max > 0) || !Number.isFinite(max)) return null;
    scale[r] = 1 / max;
    for (let c = 0; c < n; c++) lu[r * n + c]! *= scale[r]!;
  }
  for (let k = 0; k < n; k++) {
    let best = k;
    for (let r = k + 1; r < n; r++) {
      if (Math.abs(lu[r * n + k]!) > Math.abs(lu[best * n + k]!)) best = r;
    }
    const pivot = lu[best * n + k]!;
    if (!(Math.abs(pivot) > PIVOT_FLOOR)) return null;
    if (best !== k) {
      for (let c = 0; c < n; c++) {
        const held = lu[k * n + c]!;
        lu[k * n + c] = lu[best * n + c]!;
        lu[best * n + c] = held;
      }
      const row = order[k]!;
      order[k] = order[best]!;
      order[best] = row;
    }
    for (let r = k + 1; r < n; r++) {
      const m = lu[r * n + k]! / pivot;
      lu[r * n + k] = m;
      if (m === 0) continue;
      for (let c = k + 1; c < n; c++) lu[r * n + c]! -= m * lu[k * n + c]!;
    }
  }
  return { n, lu, order, scale };
}

function backSolve(f: Factored, rhs: Float64Array, out: Float64Array): void {
  const { n, lu, order, scale } = f;
  for (let r = 0; r < n; r++) {
    const from = order[r]!;
    let sum = rhs[from]! * scale[from]!;
    for (let c = 0; c < r; c++) sum -= lu[r * n + c]! * out[c]!;
    out[r] = sum;
  }
  for (let r = n - 1; r >= 0; r--) {
    let sum = out[r]!;
    for (let c = r + 1; c < n; c++) sum -= lu[r * n + c]! * out[c]!;
    out[r] = sum / lu[r * n + r]!;
  }
}

/** Solve one dense system A x = b (A in rows). A singular or non-finite system is an error, never NaN. */
export function solveLinear(a: readonly (readonly number[])[], b: readonly number[]): Solved<number[]> {
  const n = b.length;
  if (n === 0 || a.length !== n || a.some((row) => row.length !== n)) return fail("bad-input", "The equations are not square.");
  if (![...a.flat(), ...b].every(Number.isFinite)) return fail("bad-input", "The equations hold a value that is not a number.");
  const f = factor(Float64Array.from(a.flat()), n);
  if (!f) return fail("singular", "These equations have no single answer.");
  const x = new Float64Array(n);
  backSolve(f, Float64Array.from(b), x);
  return x.every(Number.isFinite) ? { ok: true, value: [...x] } : fail("singular", "These equations have no single answer.");
}

/* ------------------------------------------------------------------ */
/* Checking a circuit                                                  */
/* ------------------------------------------------------------------ */

const PART_NAMES: Record<ComponentKind, string> = { R: "resistance", C: "capacitance", L: "inductance", V: "voltage" };

function checkParts(parts: readonly CircuitComponent[]): SolverError | null {
  if (parts.length === 0) return fail("bad-input", "The circuit has no parts.");
  const seen = new Set<string>();
  for (const p of parts) {
    if (!p.id || seen.has(p.id)) return fail("bad-input", `Two parts share the name "${p.id}".`);
    seen.add(p.id);
    if (!(p.kind in PART_NAMES)) return fail("bad-input", `${p.id} is not a kind of part this solver knows.`);
    if (!p.a || !p.b || p.a === p.b) return fail("bad-input", `${p.id} needs two different ends.`);
    if (!Number.isFinite(p.value)) return fail("bad-input", `${p.id}: the ${PART_NAMES[p.kind]} is not a number.`);
    if (p.kind !== "V" && p.value <= 0) return fail("bad-input", `${p.id}: the ${PART_NAMES[p.kind]} must be above zero.`);
    if (p.initial !== undefined && !Number.isFinite(p.initial)) return fail("bad-input", `${p.id}: the starting value is not a number.`);
  }
  if (!parts.some((p) => p.a === GROUND || p.b === GROUND)) return fail("floating", `Nothing connects to ground (node "${GROUND}").`);
  return null;
}

/** The first node with no path to ground through the given parts. */
function strandedNode(nodes: readonly string[], parts: readonly CircuitComponent[]): string | null {
  const reached = new Set([GROUND]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const p of parts) {
      if (reached.has(p.a) !== reached.has(p.b)) {
        reached.add(p.a);
        reached.add(p.b);
        grew = true;
      }
    }
  }
  return nodes.find((n) => !reached.has(n)) ?? null;
}

/**
 * How each part is stamped into the equations:
 *  - "g": a conductance with a parallel current source (resistor, capacitor over one step)
 *  - "v": a fixed voltage, possibly with a series resistance; its current is an unknown
 *  - "i": a fixed current; its current is written as an (easy) unknown too
 */
type Stamp = { how: "g"; g: number } | { how: "v"; r: number } | { how: "i" };

interface System {
  parts: readonly CircuitComponent[];
  nodes: string[];
  /** Matrix index of each part's ends; -1 is ground. */
  ia: Int32Array;
  ib: Int32Array;
  /** Matrix index of a part's own current unknown; -1 when it has none. */
  own: Int32Array;
  stamps: Stamp[];
  f: Factored;
  rhs: Float64Array;
  x: Float64Array;
}

function buildSystem(parts: readonly CircuitComponent[], stampOf: (p: CircuitComponent) => Stamp): Solved<System> {
  const nodes = [...new Set(parts.flatMap((p) => [p.a, p.b]))].filter((n) => n !== GROUND);
  const at = new Map(nodes.map((n, i) => [n, i]));
  const stamps = parts.map(stampOf);
  const own = new Int32Array(parts.length).fill(-1);
  let n = nodes.length;
  stamps.forEach((s, k) => { if (s.how !== "g") own[k] = n++; });
  const ia = Int32Array.from(parts, (p) => at.get(p.a) ?? -1);
  const ib = Int32Array.from(parts, (p) => at.get(p.b) ?? -1);
  const m = new Float64Array(n * n);
  const add = (r: number, c: number, v: number) => { if (r >= 0 && c >= 0) m[r * n + c]! += v; };
  stamps.forEach((s, k) => {
    const a = ia[k]!, b = ib[k]!, o = own[k]!;
    if (s.how === "g") {
      add(a, a, s.g); add(b, b, s.g); add(a, b, -s.g); add(b, a, -s.g);
      return;
    }
    add(a, o, 1);
    add(b, o, -1);
    if (s.how === "i") { add(o, o, 1); return; }
    add(o, a, 1);
    add(o, b, -1);
    add(o, o, -s.r);
  });
  const f = factor(m, n);
  if (!f) return fail("singular", "This circuit has no single answer: check for sources wired straight across each other or a part with no return path.");
  return { ok: true, value: { parts, nodes, ia, ib, own, stamps, f, rhs: new Float64Array(n), x: new Float64Array(n) } };
}

/**
 * Solve with each part's known term: for "g" the current source running a to b beside the
 * conductance, for "v" the voltage, for "i" the current. Writes voltages and currents.
 */
function runSystem(sys: System, known: Float64Array, out: CircuitSolution): boolean {
  const { rhs, x, stamps, ia, ib, own, parts, nodes } = sys;
  rhs.fill(0);
  for (let k = 0; k < parts.length; k++) {
    const o = own[k]!;
    if (o >= 0) { rhs[o] = known[k]!; continue; }
    if (ia[k]! >= 0) rhs[ia[k]!]! -= known[k]!;
    if (ib[k]! >= 0) rhs[ib[k]!]! += known[k]!;
  }
  backSolve(sys.f, rhs, x);
  for (let i = 0; i < x.length; i++) if (!Number.isFinite(x[i]!)) return false;
  out.voltages[GROUND] = 0;
  for (let i = 0; i < nodes.length; i++) out.voltages[nodes[i]!] = x[i]!;
  for (let k = 0; k < parts.length; k++) {
    const p = parts[k]!, s = stamps[k]!;
    out.currents[p.id] = s.how === "g" ? s.g * (out.voltages[p.a]! - out.voltages[p.b]!) + known[k]! : x[own[k]!]!;
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* Steady state                                                        */
/* ------------------------------------------------------------------ */

/** The settled DC answer: capacitors are gaps, inductors are plain wire. */
export function solveDC(parts: readonly CircuitComponent[]): Solved<CircuitSolution> {
  const bad = checkParts(parts);
  if (bad) return bad;
  const nodes = [...new Set(parts.flatMap((p) => [p.a, p.b]))];
  const live = parts.filter((p) => p.kind !== "C");
  const lost = strandedNode(nodes, live);
  if (lost !== null) return fail("floating", `Node "${lost}" has no path to ground, so its voltage could be anything.`);
  const sys = buildSystem(live, (p) => (p.kind === "R" ? { how: "g", g: 1 / p.value } : { how: "v", r: 0 }));
  if (!sys.ok) return sys;
  const out: CircuitSolution = { voltages: {}, currents: {} };
  const known = Float64Array.from(live, (p) => (p.kind === "V" ? p.value : 0));
  if (!runSystem(sys.value, known, out)) return fail("singular", "This circuit has no finite answer.");
  for (const p of parts) if (p.kind === "C") out.currents[p.id] = 0;
  return { ok: true, value: out };
}

/* ------------------------------------------------------------------ */
/* Time steps                                                          */
/* ------------------------------------------------------------------ */

export interface CircuitSim extends CircuitSolution {
  readonly parts: readonly CircuitComponent[];
  /** The one fixed sub-step, in seconds. */
  readonly step: number;
  time: number;
  /** Time asked for but not yet long enough for a whole sub-step. */
  pending: number;
  /** Each part's voltage from its OWN law (Ohm, the source, the capacitor or inductor rule), for the loop check. */
  own: Record<string, number>;
  /** Internal: time of the first sample, sub-steps since, the equations, and the loops to check. */
  readonly start: number;
  index: number;
  readonly sys: System;
  readonly known: Float64Array;
  readonly loops: readonly (readonly { id: string; sign: 1 | -1 }[])[];
}

/** One call may take at most this many sub-steps, so a wild request is refused, not hung on. */
export const MAX_SUBSTEPS = 2_000_000;

export function createSim(parts: readonly CircuitComponent[], step: number, start = 0): Solved<CircuitSim> {
  const bad = checkParts(parts);
  if (bad) return bad;
  if (!Number.isFinite(step) || step <= 0) return fail("bad-input", "The time step must be above zero.");
  if (!Number.isFinite(start)) return fail("bad-input", "The start time is not a number.");
  const copy = parts.map((p) => ({ ...p }));
  const nodes = [...new Set(copy.flatMap((p) => [p.a, p.b]))];
  const lost = strandedNode(nodes, copy);
  if (lost !== null) return fail("floating", `Node "${lost}" has no path to ground, so its voltage could be anything.`);

  /* The first instant: a capacitor holds its volts and an inductor holds its amps, whatever the rest does. */
  const first = buildSystem(copy, (p) => (p.kind === "R" ? { how: "g", g: 1 / p.value } : p.kind === "L" ? { how: "i" } : { how: "v", r: 0 }));
  if (!first.ok) return first;
  const sys = buildSystem(copy, (p) =>
    p.kind === "R" ? { how: "g", g: 1 / p.value }
    : p.kind === "C" ? { how: "g", g: (2 * p.value) / step }
    : { how: "v", r: p.kind === "L" ? (2 * p.value) / step : 0 });
  if (!sys.ok) return sys;

  const sim: CircuitSim = {
    parts: copy, step, time: start, start, index: 0, pending: 0, voltages: {}, currents: {}, own: {},
    sys: sys.value, known: new Float64Array(copy.length), loops: findLoops(copy),
  };
  const known = Float64Array.from(copy, (p) => (p.kind === "V" ? p.value : p.kind === "R" ? 0 : p.initial ?? 0));
  if (!runSystem(first.value, known, sim)) return fail("singular", "This circuit has no finite starting point.");
  for (const p of copy) {
    sim.own[p.id] = p.kind === "R" ? sim.currents[p.id]! * p.value
      : p.kind === "V" ? p.value
      : p.kind === "C" ? p.initial ?? 0
      : sim.voltages[p.a]! - sim.voltages[p.b]!;
  }
  return { ok: true, value: sim };
}

function subStep(sim: CircuitSim): boolean {
  const { parts, known, voltages, currents, own, step } = sim;
  /* Trapezoidal rule: the change over a step is the average of the slopes at its two ends. */
  for (let k = 0; k < parts.length; k++) {
    const p = parts[k]!;
    const v = voltages[p.a]! - voltages[p.b]!;
    const i = currents[p.id]!;
    known[k] = p.kind === "R" ? 0
      : p.kind === "V" ? p.value
      : p.kind === "C" ? -((2 * p.value) / step) * v - i
      : -((2 * p.value) / step) * i - v;
    /* Half of each part's own law; the other half needs the new current, below. */
    if (p.kind === "C") own[p.id] = v + (step / (2 * p.value)) * i;
    else if (p.kind === "L") own[p.id] = -((2 * p.value) / step) * i - v;
  }
  if (!runSystem(sim.sys, known, sim)) return false;
  for (let k = 0; k < parts.length; k++) {
    const p = parts[k]!;
    const i = currents[p.id]!;
    if (p.kind === "R") own[p.id] = i * p.value;
    else if (p.kind === "C") own[p.id]! += (step / (2 * p.value)) * i;
    else if (p.kind === "L") own[p.id]! += ((2 * p.value) / step) * i;
  }
  sim.index++;
  sim.time = sim.start + sim.index * step;
  return true;
}

/**
 * Move on by `dt` seconds in whole fixed sub-steps. What is left over waits for the next
 * call, so one slow frame and many fast ones land on the same answer.
 */
export function advanceSim(sim: CircuitSim, dt: number): Solved<number> {
  if (!Number.isFinite(dt) || dt < 0) return fail("bad-input", "Time can only move on by a real, positive amount.");
  const total = sim.pending + dt;
  const steps = Math.floor(total / sim.step + 1e-6);
  if (steps > MAX_SUBSTEPS) return fail("bad-input", "That is too much time for one call.");
  for (let s = 0; s < steps; s++) {
    if (!subStep(sim)) return fail("singular", "The circuit ran away to a value that is not finite.");
  }
  sim.pending = total - steps * sim.step;
  return { ok: true, value: steps };
}

/**
 * The same circuit with changed values, from this moment on. A changed capacitor or inductor is
 * treated as a swapped-in part already at the old one's volts or amps, so nothing jumps; the
 * rest is worked out afresh.
 */
export function retuneSim(sim: CircuitSim, parts: readonly CircuitComponent[], step: number): Solved<CircuitSim> {
  const kept = parts.map((p) => {
    const had = sim.parts.find((q) => q.id === p.id && q.kind === p.kind);
    if (!had || (p.kind !== "C" && p.kind !== "L")) return p;
    return { ...p, initial: p.kind === "C" ? sim.voltages[had.a]! - sim.voltages[had.b]! : sim.currents[p.id]! };
  });
  return createSim(kept, step, sim.time);
}

/* ------------------------------------------------------------------ */
/* Kirchhoff checks                                                    */
/* ------------------------------------------------------------------ */

/** One loop for each part that is not on a spanning tree: together they cover every loop there is. */
function findLoops(parts: readonly CircuitComponent[]): { id: string; sign: 1 | -1 }[][] {
  type Edge = { to: string; id: string; sign: 1 | -1 };
  const tree = new Map<string, Edge[]>();
  const link = (from: string, e: Edge) => tree.set(from, [...(tree.get(from) ?? []), e]);
  const route = (from: string, to: string, seen: Set<string>): { id: string; sign: 1 | -1 }[] | null => {
    if (from === to) return [];
    seen.add(from);
    for (const e of tree.get(from) ?? []) {
      if (seen.has(e.to)) continue;
      const rest = route(e.to, to, seen);
      if (rest) return [{ id: e.id, sign: e.sign }, ...rest];
    }
    return null;
  };
  const loops: { id: string; sign: 1 | -1 }[][] = [];
  for (const p of parts) {
    const back = route(p.b, p.a, new Set());
    if (back) loops.push([{ id: p.id, sign: 1 }, ...back]);
    else {
      link(p.a, { to: p.b, id: p.id, sign: 1 });
      link(p.b, { to: p.a, id: p.id, sign: -1 });
    }
  }
  return loops;
}

/** Kirchhoff's current rule: the worst leftover current at any node, in amps. */
export function kclResidual(parts: readonly CircuitComponent[], currents: Readonly<Record<string, number>>): number {
  const sum: Record<string, number> = {};
  for (const p of parts) {
    const i = currents[p.id] ?? 0;
    sum[p.a] = (sum[p.a] ?? 0) + i;
    sum[p.b] = (sum[p.b] ?? 0) - i;
  }
  return Math.max(0, ...Object.values(sum).map(Math.abs));
}

/** Kirchhoff's voltage rule: the worst leftover voltage round any loop, using each part's own law. */
export function kvlResidual(sim: Pick<CircuitSim, "loops" | "own">): number {
  let worst = 0;
  for (const loop of sim.loops) {
    let sum = 0;
    for (const hop of loop) sum += hop.sign * sim.own[hop.id]!;
    worst = Math.max(worst, Math.abs(sum));
  }
  return worst;
}

/* ------------------------------------------------------------------ */
/* Everyday formulas                                                   */
/* ------------------------------------------------------------------ */

/** Speed of light in vacuum, m/s (exact, NIST CODATA). */
export const SPEED_OF_LIGHT = 299_792_458;
/** Elementary charge, C (exact, NIST CODATA). */
export const ELEMENTARY_CHARGE = 1.602176634e-19;
/** Free electrons in copper, one per atom, per cubic metre (OpenStax University Physics 2, example 9.3). */
export const COPPER_ELECTRON_DENSITY = 8.34e28;

/** A formula over positive inputs; anything else gives null, never NaN. */
const positive = (inputs: readonly number[], f: () => number): number | null => {
  if (!inputs.every((v) => Number.isFinite(v) && v > 0)) return null;
  const v = f();
  return Number.isFinite(v) ? v : null;
};

export const dividerOutput = (volts: number, r1: number, r2: number): number | null =>
  Number.isFinite(volts) ? positive([r1, r2], () => (volts * r2) / (r1 + r2)) : null;
export const rcTimeConstant = (r: number, c: number): number | null => positive([r, c], () => r * c);
export const resonantFrequency = (l: number, c: number): number | null => positive([l, c], () => 1 / (2 * Math.PI * Math.sqrt(l * c)));
export const wavelength = (hz: number): number | null => positive([hz], () => SPEED_OF_LIGHT / hz);
export const halfWaveLength = (hz: number): number | null => positive([hz], () => SPEED_OF_LIGHT / hz / 2);
export const capacitorEnergy = (c: number, volts: number): number => 0.5 * c * volts * volts;
export const inductorEnergy = (l: number, amps: number): number => 0.5 * l * amps * amps;

/** Average electron speed in copper, I / (n q A), in m/s. */
export const copperDriftSpeed = (amps: number, areaM2: number): number | null =>
  Number.isFinite(amps) ? positive([areaM2], () => Math.abs(amps) / (COPPER_ELECTRON_DENSITY * ELEMENTARY_CHARGE * areaM2)) : null;

/** Energy held by one part right now, in joules. Resistors and sources store none. */
export function storedEnergy(p: CircuitComponent, s: CircuitSolution): number {
  if (p.kind === "C") return capacitorEnergy(p.value, (s.voltages[p.a] ?? 0) - (s.voltages[p.b] ?? 0));
  if (p.kind === "L") return inductorEnergy(p.value, s.currents[p.id] ?? 0);
  return 0;
}

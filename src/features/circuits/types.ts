import type { CircuitComponent } from "./data/solver.ts";

export type CircuitPresetId = "divider" | "rc" | "lc" | "dipole";

/** One slider. `log` sliders move in equal ratios, which suits values that span many sizes. */
export interface ParamSpec {
  id: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  /** Slider notches between min and max. */
  notches: number;
  log: boolean;
  initial: number;
  /** A starting condition: changing it starts the experiment again. */
  restarts?: boolean;
}

export type ParamValues = Readonly<Record<string, number>>;

/** Where a part sits on the bench. The circuit is one ring: left side, top side, right side, plain wire back. */
export type RingSlot = "left" | "top" | "right";

export interface PartPlace {
  id: string;
  slot: RingSlot;
  name: string;
}

export interface TraceSpec {
  id: string;
  label: string;
  unit: string;
  color: string;
}

export interface CircuitPreset {
  id: CircuitPresetId;
  name: string;
  short: string;
  lesson: string;
  lookAt: string;
  /** Section of the paper this preset belongs to. */
  paperSection: string;
  params: readonly ParamSpec[];
  /** The parts for these slider values. Empty for the antenna, which is a field and not a circuit. */
  build: (p: ParamValues, charging: boolean) => CircuitComponent[];
  places: readonly PartPlace[];
  /** Plain names for the nodes, ground included. */
  nodeNames: Readonly<Record<string, string>>;
  /** Fixed sub-step in seconds for these values. */
  step: (p: ParamValues) => number;
  /** Simulated seconds shown per real second. 1 is real time. */
  timeScale: (p: ParamValues) => number;
  traces: readonly TraceSpec[];
}

/** What the 3D bench draws this frame. One object, changed in place, so a frame allocates nothing. */
export interface BenchState {
  presetId: CircuitPresetId;
  voltages: Record<string, number>;
  currents: Record<string, number>;
  /** Joules held by each capacitor and inductor. */
  energies: Record<string, number>;
  /** Full scale for colour, bead speed and energy bars. */
  voltsFull: number;
  ampsFull: number;
  joulesFull: number;
  /** Beads show electrons (against the conventional current) instead of conventional current. */
  electrons: boolean;
  frequencyHz: number;
  antennaAmps: number;
  time: number;
  selectedId: string | null;
}

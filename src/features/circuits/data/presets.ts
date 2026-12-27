/** The four experiments. Pure data and small formulas: no React, no Three.js, no browser. */
import type { CircuitPreset, CircuitPresetId, ParamSpec } from "../types.ts";
import { rcTimeConstant, resonantFrequency } from "./solver.ts";

export const CIRCUITS_REPORT_ID = "electronic-circuits-rf";

/** Real seconds one turn of a fast wave takes on screen. */
export const SHOWN_PERIOD = 2.5;

/** Radio bands people know, for the antenna's quick buttons. */
export const RADIO_BANDS: readonly { id: string; label: string; hz: number }[] = [
  { id: "am", label: "AM 1 MHz", hz: 1e6 },
  { id: "fm", label: "FM 100 MHz", hz: 100e6 },
  { id: "wifi", label: "Wi-Fi 2.437 GHz", hz: 2.437e9 },
];

const ohms = (id: string, label: string, initial: number): ParamSpec =>
  ({ id, label, unit: "Ω", min: 100, max: 100_000, notches: 300, log: true, initial });

const presetsById: Record<CircuitPresetId, CircuitPreset> = {
  divider: {
    id: "divider",
    name: "Voltage divider",
    short: "Divider",
    lesson: "Two resistors in a row share the battery's volts in proportion to their ohms.",
    lookAt: "The wire between the resistors: at 9 V with 1 kΩ and 2 kΩ it sits at 6 V. The current is the same all the way round.",
    paperSection: "ohm-kirchhoff",
    params: [
      { id: "volts", label: "Battery", unit: "V", min: 1, max: 24, notches: 230, log: false, initial: 9 },
      ohms("r1", "R1 (top)", 1000),
      ohms("r2", "R2 (right)", 2000),
    ],
    build: (p) => [
      { id: "V1", kind: "V", a: "in", b: "0", value: p.volts! },
      { id: "R1", kind: "R", a: "in", b: "mid", value: p.r1! },
      { id: "R2", kind: "R", a: "mid", b: "0", value: p.r2! },
    ],
    places: [
      { id: "V1", slot: "left", name: "Battery" },
      { id: "R1", slot: "top", name: "Resistor R1" },
      { id: "R2", slot: "right", name: "Resistor R2" },
    ],
    nodeNames: { in: "Battery +", mid: "Between R1 and R2", "0": "Ground" },
    step: () => 0.01,
    timeScale: () => 1,
    traces: [
      { id: "in", label: "Battery", unit: "V", color: "#fb923c" },
      { id: "mid", label: "Middle", unit: "V", color: "#38bdf8" },
    ],
  },
  rc: {
    id: "rc",
    name: "RC charge and discharge",
    short: "RC",
    lesson: "A capacitor fills through a resistor quickly at first, then ever more slowly.",
    lookAt: "After one time constant (R × C) the capacitor is 63.2% full. Press Discharge and it empties along the same curve.",
    paperSection: "rc-timing",
    params: [
      { id: "volts", label: "Source", unit: "V", min: 1, max: 24, notches: 230, log: false, initial: 9 },
      { ...ohms("r", "Resistor", 10_000), min: 1000 },
      { id: "c", label: "Capacitor", unit: "F", min: 10e-6, max: 470e-6, notches: 200, log: true, initial: 100e-6 },
    ],
    build: (p, charging) => [
      { id: "V1", kind: "V", a: "in", b: "0", value: charging ? p.volts! : 0 },
      { id: "R1", kind: "R", a: "in", b: "cap", value: p.r! },
      { id: "C1", kind: "C", a: "cap", b: "0", value: p.c!, initial: 0 },
    ],
    places: [
      { id: "V1", slot: "left", name: "Source" },
      { id: "R1", slot: "top", name: "Resistor" },
      { id: "C1", slot: "right", name: "Capacitor" },
    ],
    nodeNames: { in: "Source +", cap: "Capacitor +", "0": "Ground" },
    step: (p) => (rcTimeConstant(p.r!, p.c!) ?? 1) / 200,
    timeScale: () => 1,
    traces: [
      { id: "cap", label: "Capacitor volts", unit: "V", color: "#38bdf8" },
      { id: "R1", label: "Current", unit: "A", color: "#facc15" },
    ],
  },
  lc: {
    id: "lc",
    name: "LC tank (radio tuner)",
    short: "LC tank",
    lesson: "Energy swings between the capacitor and the coil at one natural frequency: that is how a radio picks a station.",
    lookAt: "The two energy bars trade places twice every cycle while their total stays the same. More L or C means a slower swing.",
    paperSection: "lc-resonance",
    params: [
      { id: "l", label: "Coil", unit: "H", min: 50e-6, max: 1e-3, notches: 200, log: true, initial: 250e-6 },
      { id: "c", label: "Capacitor", unit: "F", min: 30e-12, max: 400e-12, notches: 200, log: true, initial: 100e-12 },
      { id: "volts", label: "Starting charge", unit: "V", min: 0.5, max: 10, notches: 95, log: false, initial: 5, restarts: true },
    ],
    build: (p) => [
      { id: "C1", kind: "C", a: "tank", b: "0", value: p.c!, initial: p.volts! },
      { id: "L1", kind: "L", a: "tank", b: "0", value: p.l!, initial: 0 },
    ],
    places: [
      { id: "C1", slot: "left", name: "Capacitor" },
      { id: "L1", slot: "right", name: "Coil (inductor)" },
    ],
    nodeNames: { tank: "Top of the tank", "0": "Ground" },
    step: (p) => 1 / (resonantFrequency(p.l!, p.c!) ?? 1) / 400,
    /* From the starting values, so tuning visibly speeds the swing up or slows it down. */
    timeScale: () => 1 / resonantFrequency(250e-6, 100e-12)! / SHOWN_PERIOD,
    traces: [
      { id: "tank", label: "Volts", unit: "V", color: "#38bdf8" },
      { id: "L1", label: "Coil current", unit: "A", color: "#facc15" },
    ],
  },
  dipole: {
    id: "dipole",
    name: "Half-wave antenna",
    short: "Antenna",
    lesson: "Current sloshing in a rod half a wavelength long throws off waves: electric and magnetic fields at right angles, in step.",
    lookAt: "Orange E arrows and blue B arrows peak together and shrink with distance. Nothing goes out along the rods.",
    paperSection: "half-wave-antennas",
    params: [
      { id: "hz", label: "Frequency", unit: "Hz", min: 500e3, max: 6e9, notches: 400, log: true, initial: 100e6 },
      { id: "amps", label: "Antenna current", unit: "A", min: 0.1, max: 5, notches: 49, log: false, initial: 1 },
    ],
    build: () => [],
    places: [],
    nodeNames: {},
    step: (p) => 1 / p.hz! / 100,
    timeScale: (p) => 1 / p.hz! / SHOWN_PERIOD,
    traces: [
      { id: "e", label: "E, one wavelength out", unit: "V/m", color: "#fb923c" },
      { id: "b", label: "B, same spot", unit: "T", color: "#38bdf8" },
    ],
  },
};

export const CIRCUIT_PRESETS: readonly CircuitPreset[] = Object.values(presetsById);

export const getPreset = (id: string): CircuitPreset =>
  Object.hasOwn(presetsById, id) ? presetsById[id as CircuitPresetId] : presetsById.divider;

/** A slider value made safe: junk falls back to the starting value, the rest stays inside the slider. */
export const clampParam = (spec: ParamSpec, value: number): number =>
  Number.isFinite(value) ? Math.min(spec.max, Math.max(spec.min, value)) : spec.initial;

/** Slider notch for a value, and back. */
export function toNotch(spec: ParamSpec, value: number): number {
  const v = clampParam(spec, value);
  const share = spec.log ? Math.log(v / spec.min) / Math.log(spec.max / spec.min) : (v - spec.min) / (spec.max - spec.min);
  return Math.round(share * spec.notches);
}
export function fromNotch(spec: ParamSpec, notch: number): number {
  const share = Math.min(1, Math.max(0, notch / spec.notches));
  const v = spec.log ? spec.min * (spec.max / spec.min) ** share : spec.min + share * (spec.max - spec.min);
  return clampParam(spec, Number(v.toPrecision(3)));
}

export const defaultParams = (preset: CircuitPreset): Record<string, number> =>
  Object.fromEntries(preset.params.map((s) => [s.id, s.initial]));

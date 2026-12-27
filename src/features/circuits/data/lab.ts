/**
 * The running experiment: one preset, its slider values, its clock and its recent trace.
 * The page keeps one of these in a ref and moves it on each frame. No React, no browser.
 */
import type { BenchState, CircuitPreset } from "../types.ts";
import { createFieldSample, peakFieldAt, sampleDipoleField } from "./fields.ts";
import { clampParam, defaultParams, getPreset } from "./presets.ts";
import {
  advanceSim, capacitorEnergy, createSim, kclResidual, kvlResidual, retuneSim, storedEnergy, wavelength,
  SPEED_OF_LIGHT, type CircuitSim,
} from "./solver.ts";

/** A tab that was asleep catches up by at most this much, in real seconds. */
export const MAX_FRAME = 0.25;
/** Real seconds across the scope, and how many samples it holds. */
export const SCOPE_SECONDS = 8;
const SCOPE_CAP = 2048;

export interface Lab {
  preset: CircuitPreset;
  params: Record<string, number>;
  charging: boolean;
  sim: CircuitSim | null;
  /** Why the circuit could not be solved, in plain words. */
  error: string | null;
  bench: BenchState;
  /** Ring of samples: real clock seconds and one value per trace. */
  scope: { at: Float64Array; y: [Float64Array, Float64Array]; count: number; head: number; clock: number };
}

const field = createFieldSample();

export function createLab(presetId: string): Lab {
  const preset = getPreset(presetId);
  const lab: Lab = {
    preset,
    params: defaultParams(preset),
    charging: true,
    sim: null,
    error: null,
    bench: {
      presetId: preset.id, voltages: {}, currents: {}, energies: {}, voltsFull: 1, ampsFull: 1, joulesFull: 1,
      electrons: false, frequencyHz: 100e6, antennaAmps: 1, time: 0, selectedId: null,
    },
    scope: { at: new Float64Array(SCOPE_CAP), y: [new Float64Array(SCOPE_CAP), new Float64Array(SCOPE_CAP)], count: 0, head: 0, clock: 0 },
  };
  resetLab(lab);
  return lab;
}

/** Back to the first instant with the present slider values. */
export function resetLab(lab: Lab): void {
  lab.charging = true;
  lab.bench.time = 0;
  lab.scope.count = lab.scope.head = lab.scope.clock = 0;
  lab.sim = null;
  lab.error = null;
  const parts = lab.preset.build(lab.params, lab.charging);
  if (parts.length > 0) {
    const made = createSim(parts, lab.preset.step(lab.params));
    if (made.ok) lab.sim = made.value;
    else lab.error = made.error;
  }
  fullScales(lab);
  readOut(lab);
  record(lab);
}

/** New values from this moment on; capacitors keep their volts and coils their amps. */
function retune(lab: Lab): void {
  if (!lab.sim) { resetLab(lab); return; }
  const next = retuneSim(lab.sim, lab.preset.build(lab.params, lab.charging), lab.preset.step(lab.params));
  if (next.ok) { lab.sim = next.value; lab.error = null; }
  else lab.error = next.error;
  fullScales(lab);
  readOut(lab);
}

export function setLabParam(lab: Lab, id: string, value: number): void {
  const spec = lab.preset.params.find((s) => s.id === id);
  if (!spec) return;
  lab.params[id] = clampParam(spec, value);
  if (spec.restarts) resetLab(lab);
  else if (lab.sim) retune(lab);
  else { fullScales(lab); readOut(lab); }
}

/** The RC switch: source on, or source replaced by a plain wire. */
export function setLabCharging(lab: Lab, charging: boolean): void {
  if (lab.charging === charging) return;
  lab.charging = charging;
  retune(lab);
}

/** Move on by real seconds; the preset's own clock scale turns them into circuit seconds. */
export function advanceLab(lab: Lab, realSeconds: number): void {
  if (!Number.isFinite(realSeconds) || realSeconds <= 0 || lab.error) return;
  const real = Math.min(realSeconds, MAX_FRAME);
  const dt = real * lab.preset.timeScale(lab.params);
  if (lab.sim) {
    const moved = advanceSim(lab.sim, dt);
    if (!moved.ok) { lab.error = moved.error; return; }
    lab.bench.time = lab.sim.time;
  } else {
    lab.bench.time += dt;
  }
  lab.scope.clock += real;
  readOut(lab);
  record(lab);
}

function fullScales(lab: Lab): void {
  const { bench: b, preset, params } = lab;
  const start = defaultParams(preset);
  if (preset.id === "divider") {
    b.voltsFull = params.volts!;
    /* Bead speed is judged against the starting circuit, so turning a resistor up visibly slows them. */
    b.ampsFull = start.volts! / (start.r1! + start.r2!);
    b.joulesFull = 1;
  } else if (preset.id === "rc") {
    b.voltsFull = Math.max(params.volts!, Math.abs(lab.sim?.voltages.cap ?? 0));
    b.ampsFull = b.voltsFull / params.r!;
    b.joulesFull = capacitorEnergy(params.c!, b.voltsFull);
  } else if (preset.id === "lc") {
    const energy = lab.sim ? lab.sim.parts.reduce((t, p) => t + storedEnergy(p, lab.sim!), 0) : 0;
    b.joulesFull = energy || capacitorEnergy(params.c!, params.volts!);
    b.voltsFull = Math.sqrt((2 * b.joulesFull) / params.c!);
    b.ampsFull = Math.sqrt((2 * b.joulesFull) / params.l!);
  } else {
    b.frequencyHz = params.hz!;
    b.antennaAmps = params.amps!;
  }
}

function readOut(lab: Lab): void {
  const { sim, bench } = lab;
  if (!sim) return;
  bench.voltages = sim.voltages;
  bench.currents = sim.currents;
  for (const p of sim.parts) if (p.kind === "C" || p.kind === "L") bench.energies[p.id] = storedEnergy(p, sim);
}

function traceValue(lab: Lab, which: 0 | 1): number {
  const id = lab.preset.traces[which]!.id;
  if (lab.sim) return lab.sim.voltages[id] ?? lab.sim.currents[id] ?? 0;
  const { frequencyHz, antennaAmps, time } = lab.bench;
  const src = { frequencyHz, currentA: antennaAmps };
  sampleDipoleField(src, wavelength(frequencyHz) ?? 1, 0, 0, time, field);
  /* B from its own vector, so the scope shows what the arrows show. */
  return which === 0 ? field.eSigned : Math.sign(field.eSigned) * Math.hypot(...field.b);
}

/** Full scale of each trace, for drawing it and for its label. */
export function traceFull(lab: Lab, which: 0 | 1): number {
  const { bench: b, preset } = lab;
  if (preset.id === "dipole") {
    const e = peakFieldAt({ frequencyHz: b.frequencyHz, currentA: b.antennaAmps }, wavelength(b.frequencyHz) ?? 1, Math.PI / 2);
    return which === 0 ? e : e / SPEED_OF_LIGHT;
  }
  return preset.traces[which]!.unit === "A" ? b.ampsFull : b.voltsFull;
}

function record(lab: Lab): void {
  const s = lab.scope;
  s.at[s.head] = s.clock;
  s.y[0][s.head] = traceValue(lab, 0);
  s.y[1][s.head] = traceValue(lab, 1);
  s.head = (s.head + 1) % SCOPE_CAP;
  s.count = Math.min(s.count + 1, SCOPE_CAP);
}

/** One trace as SVG points in a w by h box: newest at the right edge, zero on the middle line. */
export function scopePoints(lab: Lab, which: 0 | 1, w: number, h: number): string {
  const s = lab.scope;
  const full = traceFull(lab, which) || 1;
  const from = Math.max(0, s.clock - SCOPE_SECONDS);
  const every = Math.max(1, Math.ceil(s.count / 400));
  const out: string[] = [];
  for (let k = 0; k < s.count; k++) {
    const back = s.count - 1 - k;
    if (back % every !== 0) continue;
    const i = (s.head - 1 - back + 2 * SCOPE_CAP) % SCOPE_CAP;
    if (s.at[i]! < from) continue;
    const x = ((s.at[i]! - from) / SCOPE_SECONDS) * w;
    const y = h / 2 - Math.max(-1.05, Math.min(1.05, s.y[which][i]! / full)) * (h / 2 - 4);
    out.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return out.join(" ");
}

/** A plain copy of the numbers for React, taken about ten times a second. */
export interface LabReading {
  time: number;
  voltages: { id: string; name: string; value: number }[];
  currents: { id: string; name: string; value: number }[];
  energies: { id: string; name: string; value: number }[];
  energyTotal: number;
  kcl: number;
  kvl: number;
  error: string | null;
  charging: boolean;
  trace: [string, string];
  /** Largest current in the ring now, for the real electron speed. */
  amps: number;
}

export function readLab(lab: Lab, w: number, h: number): LabReading {
  const { sim, preset } = lab;
  const name = (id: string) => preset.places.find((p) => p.id === id)?.name ?? id;
  const energies = (sim?.parts ?? []).filter((p) => p.kind === "C" || p.kind === "L").map((p) => ({ id: p.id, name: name(p.id), value: storedEnergy(p, sim!) }));
  return {
    time: lab.bench.time,
    voltages: sim ? Object.keys(preset.nodeNames).map((id) => ({ id, name: preset.nodeNames[id]!, value: sim.voltages[id] ?? 0 })) : [],
    currents: sim ? sim.parts.map((p) => ({ id: p.id, name: name(p.id), value: sim.currents[p.id] ?? 0 })) : [],
    energies,
    energyTotal: energies.reduce((t, e) => t + e.value, 0),
    kcl: sim ? kclResidual(sim.parts, sim.currents) : 0,
    kvl: sim ? kvlResidual(sim) : 0,
    error: lab.error,
    charging: lab.charging,
    trace: [scopePoints(lab, 0, w, h), scopePoints(lab, 1, w, h)],
    amps: sim ? Math.max(0, ...sim.parts.map((p) => Math.abs(sim.currents[p.id] ?? 0))) : 0,
  };
}


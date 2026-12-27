/**
 * What the engines do on /vehicles: swept size, piston speed, how hard each litre works, and where a piston is.
 * Pure functions, no browser. Each returns a value or a plain error, never NaN or a made-up number.
 */
import type { EngineSpec, Result, Spec, VehicleData, VehicleId } from "../types.ts";
import { NM_PER_LBFT, engineTorque, type SameTestRow } from "./engineering.ts";

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const no = (error: string): { ok: false; error: string } => ({ ok: false, error });

function bad(values: Record<string, number>): { ok: false; error: string } | null {
  for (const [name, v] of Object.entries(values)) {
    if (typeof v !== "number" || !Number.isFinite(v)) return no(`${name} must be a normal number.`);
    if (v <= 0) return no(`${name} must be more than zero.`);
  }
  return null;
}

const PA_PER_PSI = 6894.757293;
const MM_PER_FT = 304.8;
/** Rod length over stroke, the same for every engine here. */
export const ROD_PER_STROKE = 1.65;

export interface EngineShape {
  boreMm: Spec;
  strokeMm: Spec;
  rodMm: Spec;
  /** Between the two rows of cylinders. Null when they stand in one row. */
  vAngleDeg: Spec | null;
}

const KNOWN = "Estimate: general knowledge, not looked up on a maker's page.";
const e = (value: number, unit: string, source = KNOWN): Spec => ({ value, unit, source, status: "estimated" });
const shape = (bore: number, stroke: number, vAngle: number | null): EngineShape => ({
  boreMm: e(bore, "mm"), strokeMm: e(stroke, "mm"), vAngleDeg: vAngle === null ? null : e(vAngle, "°"),
  rodMm: e(ROD_PER_STROKE * stroke, "mm", `Estimate: ${ROD_PER_STROKE} times the stroke, the same guess for every engine.`),
});

/** The Model Y is not here: it has no engine. */
export const ENGINES: Partial<Record<VehicleId, EngineShape>> = {
  f150: shape(92.5, 86.7, 60),
  wrangler: shape(96, 83, 60),
  civic: shape(86, 85.9, null),
  camry: shape(87.5, 103.4, null),
  mustang: shape(93, 92.7, 90),
};

/** The engine and its shape, or a plain sentence when the car has none. */
export function engineOf(v: VehicleData): Result<{ engine: EngineSpec; shape: EngineShape }> {
  const found = ENGINES[v.id];
  return v.engine && found ? ok({ engine: v.engine, shape: found }) : no(`The ${v.name} has no engine.`);
}

/** The space the pistons sweep in one stroke each, litres. */
export function sweptLitres(boreMm: number, strokeMm: number, cylinders: number): Result<number> {
  return bad({ Bore: boreMm, Stroke: strokeMm, "Number of cylinders": cylinders }) ?? ok(((Math.PI / 4) * boreMm ** 2 * strokeMm * cylinders) / 1e6);
}

/** A piston goes up and down once each turn: two strokes. Feet a second. */
export function pistonSpeed(strokeMm: number, rpm: number): Result<number> {
  return bad({ Stroke: strokeMm, "Engine speed": rpm }) ?? ok((2 * strokeMm * rpm) / 60 / MM_PER_FT);
}

/** Mean effective pressure of a four-stroke engine, psi, from torque at the crankshaft. Not the peak in a cylinder. */
export function pistonPush(torqueLbFt: number, litres: number): Result<number> {
  return bad({ Torque: torqueLbFt, "Engine size": litres }) ?? ok((4 * Math.PI * torqueLbFt * NM_PER_LBFT) / (litres / 1000) / PA_PER_PSI);
}

/** The same at one engine speed, full throttle. */
export function pushAt(engine: EngineSpec, rpm: number): Result<number> {
  const torque = engineTorque(engine, rpm);
  return torque.ok ? pistonPush(torque.value, engine.litres.value) : torque;
}

/** Each cylinder fires once in two turns. */
export function powerStrokes(cylinders: number, rpm: number): Result<{ degreesApart: number; perSecond: number }> {
  return bad({ "Number of cylinders": cylinders, "Engine speed": rpm }) ?? ok({ degreesApart: 720 / cylinders, perSecond: (rpm / 60) * (cylinders / 2) });
}

/** Bare crank and rod sum for the 3D view, which runs it every frame. `angle` is in radians from the top. */
export function pistonRise(angle: number, throwLength: number, rod: number): number {
  return throwLength * Math.cos(angle) + Math.sqrt(rod ** 2 - (throwLength * Math.sin(angle)) ** 2);
}

/** Height of the piston's pin above the middle of the crankshaft, mm. The top is at 0 degrees. */
export function pistonHeight(crankDeg: number, strokeMm: number, rodMm: number): Result<number> {
  if (typeof crankDeg !== "number" || !Number.isFinite(crankDeg)) return no("Crank angle must be a normal number.");
  const err = bad({ Stroke: strokeMm, "Rod length": rodMm });
  if (err) return err;
  if (rodMm <= strokeMm / 2) return no("The rod must be longer than half the stroke.");
  return ok(pistonRise((crankDeg * Math.PI) / 180, strokeMm / 2, rodMm));
}

/** Push against engine speed, idle to redline. */
export function pushLine(v: VehicleData): Result<(readonly [number, number])[]> {
  const found = engineOf(v);
  if (!found.ok) return found;
  const { engine } = found.value, idle = engine.idleRpm.value, redline = engine.redlineRpm.value;
  /* The published points are in the list, so the line really touches its peak. */
  const at = new Set([engine.torqueRpm.value, engine.torqueRpmEnd?.value ?? idle, engine.hpRpm.value]);
  for (let n = 0; n <= 60; n++) at.add(idle + ((redline - idle) * n) / 60);
  const points: (readonly [number, number])[] = [];
  for (const rpm of [...at].sort((a, b) => a - b)) {
    const push = pushAt(engine, rpm);
    if (!push.ok) return push;
    points.push([rpm, push.value]);
  }
  return ok(points);
}

/** One plain sentence on what is different about this car's engine. */
export function engineStory(v: VehicleData): string {
  switch (v.id) {
    case "f150": return "Two turbochargers push extra air into this V6, so each litre works harder than in any other engine here, and it does so from low engine speed.";
    case "wrangler": return "This V6 has no turbo and a wide bore over a short stroke, and its strongest pull comes high up, at 4,800 rpm.";
    case "civic": return "Four cylinders stand in one row across the car, the bore and stroke are almost equal, and the pull stays flat from 4,000 to 5,000 rpm.";
    case "camry": return "The stroke is longer than the bore, and the engine and the motors share the work, so the engine can stop while the car keeps moving.";
    case "mustang": return "Eight cylinders in a wide V give a power stroke every quarter turn, and this engine has the highest redline here.";
    case "model-y": {
      const { front, rear } = v.motors ?? {};
      return `There are no pistons, no gears to change and no idle: a motor makes its full pull from a standstill. The front motor gives ${front?.torqueNm.value} N·m and ${front?.powerKw.value} kW, and the rear ${rear?.torqueNm.value} N·m and ${rear?.powerKw.value} kW.`;
    }
  }
}

/** Two more lines for the side-by-side table. */
export function enginesTest(v: VehicleData): SameTestRow[] {
  const found = engineOf(v);
  const rows = [
    { key: "push", label: "Average push on the pistons, at the torque peak", unit: "psi", digits: 0 },
    { key: "piston", label: "Average piston speed at the redline", unit: "ft/s", digits: 1 },
  ] as const;
  if (!found.ok) return rows.map((r) => ({ ...r, est: false, value: null, says: "does not apply: no engine" }));
  const { engine, shape: s } = found.value;
  const push = pistonPush(engine.torqueLbFt.value, engine.litres.value), speed = pistonSpeed(s.strokeMm.value, engine.redlineRpm.value);
  /* The push uses only the torque and the size, so it is as good as those two figures. */
  const pushEst = engine.torqueLbFt.status === "estimated" || engine.litres.status === "estimated";
  return [
    { ...rows[0], est: pushEst, note: `${engine.torqueRpm.value.toLocaleString("en-US")} rpm`, ...(push.ok ? { value: push.value } : { value: null, error: push.error }) },
    { ...rows[1], est: true, note: `${engine.redlineRpm.value.toLocaleString("en-US")} rpm`, ...(speed.ok ? { value: speed.value } : { value: null, error: speed.error }) },
  ];
}

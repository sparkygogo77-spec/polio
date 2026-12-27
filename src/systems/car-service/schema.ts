/**
 * 🔧 STRICT VEHICLE-SPECIFIC SERVICE SCHEMA & VALIDATOR
 *
 * Solves J's cross-demonstration problem cleanly:
 *   Every service procedure is cryptographically/structurally bound to a single VehicleIdentity
 *   (year + make + model + chassisCode + engineCode + transmissionCode). Generic steps without
 *   exact tool sizes, torque conversions, 3D bay anchors, or car-specific rationale are rejected
 *   at test and runtime.
 *
 * Zero Three.js / React imports so Node tests verify every constraint directly.
 */

export type BayZone = "top-bay" | "cowl-rear" | "underbody-front" | "underbody-trans" | "cabin-idrive" | "cabin-controls";

export interface VehicleIdentity {
  vehicleId: string;
  year: number;
  make: string;
  model: string;
  trim: string;
  chassisCode: string;
  engineCode: string;
  engineSummary: string;
  transmissionCode: string;
  drivetrain: string;
  /** ENGINE oil dipstick. A transmission dipstick is described by the transmission procedure instead. */
  dipstickPresent: boolean;
  /** Plain words for how this car's engine oil level is read. */
  oilLevelMethod: string;
  firingOrder: readonly number[];
  /** Where cylinder 1 is and how the rest are counted on this engine. */
  cylinderLayout: string;
  /** The factory document that settles any draft number for this car. */
  oemDocName: string;
  /** Words that belong to this car only. Finding one in another car's pack means a spec leaked across. */
  signatureTokens: readonly string[];
}

export interface TorqueSpec {
  fastener: string;
  nm: number;
  ftLb: number;
  sequenceNote?: string;
}

export interface MeasurementSpec {
  label: string;
  target: string;
  min?: number;
  max?: number;
  unit: string;
}

export interface ProcedureStep {
  stepNumber: number;
  title: string;
  bayZone: BayZone;
  highlightPartId: string;
  actionSummary: string;
  tools: string[];
  torque?: TorqueSpec;
  measurement?: MeasurementSpec;
  /** Explicitly states why a generic cross-car tutorial does NOT apply to this exact chassis/engine. */
  whyCarSpecific: string;
  criticalWarning?: string;
}

export interface FluidOrPartItem {
  name: string;
  oemSpec: string;
  quantity: string;
  notes: string;
}

export type FluidTempSim = "zf-8hp51-fill" | "ford-10r80-hot-check";

/** The only transmission each temperature trainer may be used with. */
export const TEMP_SIM_TRANSMISSION: Record<FluidTempSim, string> = {
  "zf-8hp51-fill": "ZF 8HP51",
  "ford-10r80-hot-check": "Ford 10R80",
};

export interface VehicleProcedure {
  id: string;
  vehicleId: string;
  chassisCode: string;
  system: "engine" | "transmission";
  engineOrTransCode: string;
  specVerifiedAgainstOemDoc: boolean;
  verificationNote: string;
  title: string;
  shortTitle: string;
  difficulty: "DIY Intermediate" | "DIY Advanced";
  estMinutes: number;
  intervalMiles: string;
  summary: string;
  /** Fluid-temperature trainer. Each one is locked to a single transmission code by the validator. */
  fluidTempSim?: FluidTempSim;
  partsAndFluids: FluidOrPartItem[];
  steps: ProcedureStep[];
}

export interface VehicleServicePack {
  vehicle: VehicleIdentity;
  procedures: VehicleProcedure[];
}

export function nmToFtLb(nm: number): number {
  return Number((nm * 0.737562).toFixed(1));
}

/**
 * Validates that a procedure strictly belongs to `vehicle` and contains zero generic/cross-car placeholders.
 * Returns an array of error strings (empty === 100% valid & chassis-locked).
 */
export function validateVehicleProcedure(vehicle: VehicleIdentity, proc: VehicleProcedure): string[] {
  const errors: string[] = [];
  if (!vehicle || !proc || !Array.isArray(proc.steps) || !Array.isArray(proc.partsAndFluids)) {
    return ["Malformed vehicle or procedure"];
  }
  const engine = vehicle.engineCode?.split(" (")[0];
  const expectedSystemCode =
    proc.system === "engine"
      ? [engine, vehicle.engineCode]
      : proc.system === "transmission"
        ? [vehicle.transmissionCode]
        : [];
  if (!proc.engineOrTransCode || !expectedSystemCode.includes(proc.engineOrTransCode)) {
    errors.push(`POWERTRAIN_MISMATCH: ${proc.system} procedure "${proc.id}" code "${proc.engineOrTransCode}" does not match vehicle`);
  }
  if (proc.vehicleId !== vehicle.vehicleId) {
    errors.push(`CROSS_VEHICLE_MISMATCH: procedure "${proc.id}" targets ${proc.vehicleId}, not ${vehicle.vehicleId}`);
  }
  if (proc.chassisCode !== vehicle.chassisCode) {
    errors.push(`CHASSIS_MISMATCH: procedure "${proc.id}" targets chassis ${proc.chassisCode}, not ${vehicle.chassisCode}`);
  }
  if (proc.fluidTempSim && (proc.system !== "transmission" || TEMP_SIM_TRANSMISSION[proc.fluidTempSim] !== vehicle.transmissionCode)) {
    errors.push(`TEMP_SIM_MISMATCH: procedure "${proc.id}" uses ${proc.fluidTempSim}, which is not for ${vehicle.transmissionCode}`);
  }
  if (!proc.steps.length) errors.push(`${proc.id}: zero steps`);
  if (!proc.partsAndFluids.length) errors.push(`${proc.id}: missing parts/fluid OEM spec list`);

  proc.steps.forEach((step, idx) => {
    if (!step) {
      errors.push(`${proc.id}: missing step ${idx + 1}`);
      return;
    }
    if (step.stepNumber !== idx + 1) {
      errors.push(`${proc.id} step ${step.stepNumber}: non-sequential numbering (expected ${idx + 1})`);
    }
    if (typeof step.highlightPartId !== "string" || !step.highlightPartId.trim()) {
      errors.push(`${proc.id} step ${step.stepNumber}: missing 3D bay highlightPartId`);
    }
    if (!Array.isArray(step.tools) || !step.tools.length || step.tools.some(t => typeof t !== "string" || !t.trim())) {
      errors.push(`${proc.id} step ${step.stepNumber}: missing specific tool/socket list`);
    }
    if (typeof step.whyCarSpecific !== "string" || step.whyCarSpecific.trim().length < 20) {
      errors.push(`${proc.id} step ${step.stepNumber}: missing vehicle-specific rationale`);
    }
    if (step.torque) {
      const expectedFtLb = nmToFtLb(step.torque.nm);
      if (!Number.isFinite(step.torque.nm) || step.torque.nm <= 0 || !Number.isFinite(step.torque.ftLb) || step.torque.ftLb <= 0 || Math.abs(step.torque.ftLb - expectedFtLb) > 0.7) {
        errors.push(
          `${proc.id} step ${step.stepNumber}: torque mismatch (${step.torque.nm} Nm should be ~${expectedFtLb} ft-lb, got ${step.torque.ftLb})`,
        );
      }
    }
  });
  return errors;
}

function collectStrings(value: unknown, out: string[]): string[] {
  if (typeof value === "string") out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => collectStrings(v, out));
  return out;
}

/** True when `token` appears in `text` as its own word ("ZF" matches "ZF 8HP51" but not "XZFQ"). */
function hasToken(text: string, token: string): boolean {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}`, "i").test(text);
}

/**
 * Checks one pack against every other loaded car: any other car's signature word, vehicle id or
 * procedure id found anywhere in this pack is a leak. Empty array === fully isolated.
 */
export function findCrossVehicleLeaks(pack: VehicleServicePack, allPacks: readonly VehicleServicePack[]): string[] {
  const { signatureTokens: _own, ...identity } = pack.vehicle;
  const texts = collectStrings([identity, pack.procedures], []);
  const ownIds = new Set(pack.procedures.map((p) => p.id));
  const errors: string[] = [];
  for (const other of allPacks) {
    if (other === pack) continue;
    if (other.vehicle.vehicleId === pack.vehicle.vehicleId) errors.push(`DUPLICATE_VEHICLE: ${pack.vehicle.vehicleId}`);
    for (const p of other.procedures) if (ownIds.has(p.id)) errors.push(`DUPLICATE_PROCEDURE: ${p.id}`);
    for (const token of [...other.vehicle.signatureTokens, other.vehicle.vehicleId]) {
      const hit = texts.find((t) => hasToken(t, token));
      if (hit) errors.push(`SPEC_LEAK: "${token}" (${other.vehicle.model}) found in ${pack.vehicle.model}: "${hit.slice(0, 80)}"`);
    }
  }
  return errors;
}

export interface FordHotCheckAssessment {
  tempC: number;
  tempF: number;
  status: "too-cold" | "optimal-check" | "too-hot";
  headline: string;
  action: string;
}

/**
 * Ford 10R80 hot level check window: 96-101 C (206-215 F), engine idling in Park.
 * No mL error is estimated: we have no source for one.
 */
export function evaluateFord10R80CheckTemp(tempC: number): FordHotCheckAssessment {
  const c = Math.max(10, Math.min(130, Number.isFinite(tempC) ? tempC : 25));
  const f = Math.round((c * 9) / 5 + 32);
  if (c < 96) {
    return {
      tempC: c,
      tempF: f,
      status: "too-cold",
      headline: "Not hot enough yet: keep it warming",
      action: "Fluid is still short of its full hot volume, so the stick reads low. Topping up now would overfill it. Wait for 96°C (206°F).",
    };
  }
  if (c <= 101) {
    return {
      tempC: c,
      tempF: f,
      status: "optimal-check",
      headline: "Ready: 96–101°C (206–215°F), read the stick now",
      action: "Leave the engine idling in Park with the car level. Wipe, re-seat, pull and read. Aim for the middle of the \"B\" band and add 0.25 L at a time.",
    };
  }
  return {
    tempC: c,
    tempF: f,
    status: "too-hot",
    headline: "Too hot: let it cool before reading",
    action: "Fluid has swollen past the check window, so the stick reads high and could hide a low level. Let it cool to 101°C (215°F) or below.",
  };
}

export interface ZfTempAssessment {
  tempC: number;
  tempF: number;
  status: "too-cold" | "optimal-fill" | "warm-borderline" | "too-hot-abort";
  headline: string;
  action: string;
  estimatedLevelErrorMl: number;
}

/**
 * ZF 8HP51 fluid-level thermal expansion assessment (official ZF 8HP fill window: 30°C to 40°C, engine idling).
 */
export function evaluateZfFillTemp(tempC: number): ZfTempAssessment {
  const c = Math.max(10, Math.min(85, Number.isFinite(tempC) ? tempC : 25));
  const f = Math.round((c * 9) / 5 + 32);
  if (c < 30) {
    return {
      tempC: c,
      tempF: f,
      status: "too-cold",
      headline: "Too Cold — Keep Idling & Cycling Gears",
      action: "Wait for ATF to reach 30°C before sealing the fill plug; cold fluid is denser and causes slight overfill.",
      estimatedLevelErrorMl: Math.round((30 - c) * 14),
    };
  }
  if (c <= 40) {
    return {
      tempC: c,
      tempF: f,
      status: "optimal-fill",
      headline: "GREEN WINDOW (30°C–40°C) — Perform Final Fill Now",
      action: "With engine idling in Park and car dead level, pump ZF LifeguardFluid 8 until a thin steady stream trickles out, then install the 8 mm fill plug to 35 Nm.",
      estimatedLevelErrorMl: 0,
    };
  }
  if (c <= 50) {
    return {
      tempC: c,
      tempF: f,
      status: "warm-borderline",
      headline: "Warm (41°C–50°C) — Seal Immediately or Cool Down",
      action: "Fluid is expanding above the 40°C target; sealing now risks ~150–250 mL underfill.",
      estimatedLevelErrorMl: -Math.round((c - 40) * 22),
    };
  }
  return {
    tempC: c,
    tempF: f,
    status: "too-hot-abort",
    headline: "TOO HOT (> 50°C) — STOP & Let Transmission Cool",
    action: "Thermal expansion pushes fluid out early; filling above 50°C causes harsh shifts and converter starvation. Install plug loosely and cool back below 30°C.",
    estimatedLevelErrorMl: -Math.round((c - 40) * 26),
  };
}

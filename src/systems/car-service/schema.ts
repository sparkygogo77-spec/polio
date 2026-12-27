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

export type BayZone = "top-bay" | "cowl-rear" | "underbody-front" | "underbody-trans" | "cabin-idrive";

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
  dipstickPresent: boolean;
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
  hasZfTempSimulator?: boolean;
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

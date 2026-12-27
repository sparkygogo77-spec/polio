import { bayLayoutFor, type BayPiece, type Vec3 } from "./bayLayouts";
import type { VehicleServicePack } from "./schema";

/**
 * Where the camera stands for each step (no Three.js, so tests can check every one).
 * azimuth: 0 = in front of the car, 90 = driver side, -90 = passenger side, 180 = behind.
 * elevation: positive looks down from above, negative looks up from below.
 */
export interface CameraPreset {
  azimuth: number;
  elevation: number;
  distance: number;
  ringRadius: number;
  /** Covers that this step has already taken off. */
  hide?: readonly string[];
  /** Ring only these callouts (one bank, or the hard-to-reach cylinders). Default: all of the part's callouts. */
  only?: readonly string[];
}

export interface StepFocus {
  preset: CameraPreset;
  look: Vec3;
  callouts: readonly { label: string; at: Vec3 }[];
}

export const CAMERA_FOV_DEG = 40;

const BMW_WELLS_OPEN = ["ignition-coils", "cowl-brace", "b58-valve-cover"];
const FORD_WELLS_OPEN = ["coyote-coil-covers", "coyote-coils", "coyote-valve-covers", "coyote-oil-filler", "coyote-dipstick-tube", "coyote-oil-dipstick"];

const PART_PRESETS: Readonly<Record<string, Readonly<Record<string, CameraPreset>>>> = {
  "bmw-2023-m340i-g20-rwd": {
    "undertray-hatch": { azimuth: 50, elevation: -40, distance: 6, ringRadius: 0.7 },
    "oil-drain-plug": { azimuth: 45, elevation: -48, distance: 3.8, ringRadius: 0.34, hide: ["undertray-hatch"] },
    "b58-oil-filter": { azimuth: 75, elevation: 38, distance: 4, ringRadius: 0.4 },
    "oil-filler-cap": { azimuth: 35, elevation: 48, distance: 4, ringRadius: 0.42 },
    "b58-valve-cover": { azimuth: 50, elevation: 48, distance: 6.5, ringRadius: 0.8, hide: ["ignition-coils"] },
    "cowl-brace": { azimuth: 40, elevation: 50, distance: 7, ringRadius: 0.4 },
    "ignition-coils": { azimuth: -55, elevation: 52, distance: 6, ringRadius: 0.27, hide: ["cowl-brace"] },
    "spark-plug-wells": { azimuth: -55, elevation: 52, distance: 5.6, ringRadius: 0.25, hide: BMW_WELLS_OPEN },
    "zf-pan": { azimuth: -130, elevation: -42, distance: 5.8, ringRadius: 0.75 },
    "zf-drain-plug": { azimuth: -140, elevation: -50, distance: 3.8, ringRadius: 0.32 },
    "zf-fill-plug": { azimuth: -115, elevation: -18, distance: 3.6, ringRadius: 0.32 },
    "idrive-console": { azimuth: 165, elevation: 14, distance: 4.6, ringRadius: 0.62 },
  },
  "ford-2023-mustang-gt-s550-10r80": {
    "underbody-shield": { azimuth: 50, elevation: -40, distance: 6, ringRadius: 0.75 },
    "coyote-drain-plug": { azimuth: 60, elevation: -50, distance: 3.6, ringRadius: 0.36, hide: ["underbody-shield"] },
    "coyote-oil-filter": { azimuth: 55, elevation: -28, distance: 3.8, ringRadius: 0.48, hide: ["underbody-shield"] },
    "coyote-oil-filler": { azimuth: -25, elevation: 42, distance: 3.8, ringRadius: 0.32 },
    "coyote-oil-dipstick": { azimuth: 20, elevation: 28, distance: 4, ringRadius: 0.32 },
    "coyote-coil-covers": { azimuth: 0, elevation: 55, distance: 6.8, ringRadius: 0.45 },
    "coyote-coils": { azimuth: 0, elevation: 62, distance: 6.4, ringRadius: 0.27, hide: ["coyote-coil-covers"] },
    "coyote-plug-wells": { azimuth: 0, elevation: 64, distance: 6.4, ringRadius: 0.27, hide: FORD_WELLS_OPEN },
    "tenr80-pan": { azimuth: -130, elevation: -45, distance: 5.8, ringRadius: 0.7 },
    "tenr80-dipstick-plug": { azimuth: -110, elevation: -5, distance: 3.6, ringRadius: 0.32 },
    "tenr80-dipstick-stub": { azimuth: -150, elevation: 12, distance: 3.2, ringRadius: 0.24, hide: ["tenr80-dipstick-plug"] },
    "mustang-scan-tool": { azimuth: 160, elevation: 14, distance: 3.8, ringRadius: 0.55 },
    "mustang-shifter": { azimuth: 155, elevation: 30, distance: 3.8, ringRadius: 0.36 },
  },
};

/** Steps that need a different view of the same part. Key: "procedureId:stepNumber". */
const STEP_OVERRIDES: Readonly<Record<string, Partial<CameraPreset>>> = {
  "m340i-spark-plugs:4": { azimuth: -70, elevation: 42, distance: 4.2, only: ["Cyl 5", "Cyl 6"] },
  "m340i-spark-plugs:5": { azimuth: -40, elevation: 45, distance: 3.6, only: ["Cyl 1"] },
  "mustang-gt-spark-plugs:2": { azimuth: -70, elevation: 45, distance: 5, only: ["Cyl 1", "Cyl 2", "Cyl 3", "Cyl 4"] },
  "mustang-gt-spark-plugs:3": { azimuth: 70, elevation: 45, distance: 5, only: ["Cyl 5", "Cyl 6", "Cyl 7", "Cyl 8"] },
  "mustang-gt-spark-plugs:5": { azimuth: -55, elevation: 45, distance: 3.4, only: ["Cyl 1"] },
};

const own = <T,>(map: Readonly<Record<string, T>>, key: string): T | undefined => (Object.hasOwn(map, key) ? map[key] : undefined);

export function isPieceVisible(piece: BayPiece, activePartId: string, preset: CameraPreset | null): boolean {
  if (piece.onlyWhenActive && piece.id !== activePartId) return false;
  return !preset?.hide?.includes(piece.id);
}

/** The camera, target and rings for one step, or null when this car has no such part. Never borrows from another car. */
export function resolveStepFocus(vehicleId: string, procedureId: string, stepNumber: number, partId: string): StepFocus | null {
  const base = own(own(PART_PRESETS, vehicleId) ?? {}, partId);
  if (!base) return null;
  const preset: CameraPreset = { ...base, ...own(STEP_OVERRIDES, `${procedureId}:${stepNumber}`) };
  const callouts = bayLayoutFor(vehicleId)
    .filter((p) => p.id === partId && p.callout && (!preset.only || preset.only.includes(p.callout)))
    .map((p) => ({ label: p.callout!, at: p.pos }));
  if (!callouts.length) return null;
  const mean = (axis: 0 | 1 | 2) => callouts.reduce((sum, c) => sum + c.at[axis], 0) / callouts.length;
  return { preset, look: [mean(0), mean(1), mean(2)], callouts };
}

/** Every step of a pack must have a usable camera. Empty array === all good. */
export function validateCameraPresets(pack: VehicleServicePack): string[] {
  const errors: string[] = [];
  for (const proc of pack.procedures) {
    for (const step of proc.steps) {
      const where = `${proc.id} step ${step.stepNumber}`;
      const focus = resolveStepFocus(pack.vehicle.vehicleId, proc.id, step.stepNumber, step.highlightPartId);
      if (!focus) {
        errors.push(`${where}: no camera or callout for "${step.highlightPartId}"`);
        continue;
      }
      const { azimuth, elevation, distance, ringRadius, hide, only } = focus.preset;
      if (![azimuth, elevation, distance, ringRadius].every(Number.isFinite)) errors.push(`${where}: camera has a non-number`);
      if (Math.abs(elevation) > 80) errors.push(`${where}: camera too close to straight up/down`);
      if (distance < 2 || distance > 12) errors.push(`${where}: camera distance ${distance} out of range`);
      if (ringRadius <= 0 || ringRadius > 1) errors.push(`${where}: ring radius ${ringRadius} out of range`);
      if (hide?.includes(step.highlightPartId)) errors.push(`${where}: hides its own part`);
      if (only && only.length !== focus.callouts.length) errors.push(`${where}: names a callout that does not exist`);
      if (step.bayZone.startsWith("underbody") && elevation >= 0 && step.highlightPartId !== "tenr80-dipstick-stub") errors.push(`${where}: underbody step viewed from above`);
      if (step.bayZone === "top-bay" && elevation <= 0) errors.push(`${where}: top-bay step viewed from below`);
    }
  }
  return errors;
}

/** Camera as an orbit around a point. Easing this (not x/y/z) swings around the car instead of through the engine. */
export interface OrbitPose {
  look: [number, number, number];
  azimuth: number;
  elevation: number;
  distance: number;
}

export function orbitPosition(pose: OrbitPose): [number, number, number] {
  const az = (pose.azimuth * Math.PI) / 180;
  const el = (pose.elevation * Math.PI) / 180;
  return [
    pose.look[0] + Math.sin(az) * Math.cos(el) * pose.distance,
    pose.look[1] + Math.sin(el) * pose.distance,
    pose.look[2] + Math.cos(az) * Math.cos(el) * pose.distance,
  ];
}

/** Eases toward the target at the same speed on any refresh rate, turning the short way round. */
export function easePose(from: OrbitPose, to: OrbitPose, dtSeconds: number, speed = 4.5): OrbitPose {
  const dt = Number.isFinite(dtSeconds) ? Math.min(0.1, Math.max(0, dtSeconds)) : 0;
  const k = 1 - Math.exp(-speed * dt);
  const mix = (a: number, b: number) => a + (b - a) * k;
  const turn = ((((to.azimuth - from.azimuth + 180) % 360) + 360) % 360) - 180;
  return {
    look: [mix(from.look[0], to.look[0]), mix(from.look[1], to.look[1]), mix(from.look[2], to.look[2])],
    azimuth: from.azimuth + turn * k,
    elevation: mix(from.elevation, to.elevation),
    distance: mix(from.distance, to.distance),
  };
}

/**
 * 🌬️ AERODYNAMICS & WIND TUNNEL SOLVER
 *
 * Pure aerodynamic engineering math (zero DOM/Canvas imports so Node tests verify real physics):
 *   - Exact NACA 4-digit airfoil geometry generator (symmetric, cambered, high-lift, inverted GT3 wing, ground-effect car diffuser)
 *   - Reynolds number Re, dynamic pressure q = 0.5 * rho * V^2
 *   - Finite-wing lift slope + camber zero-lift shift + realistic post-stall separation drop
 *   - Ground-effect Venturi downforce boost (h/c clearance)
 *   - Induced drag + viscous skin-friction + separated wake drag
 *   - Surface pressure coefficient Cp(x/c) & 2D wind-tunnel velocity streamline field
 */

export type AeroProfileId = "naca-0012" | "naca-2412" | "naca-4415" | "gt3-rear-wing" | "ground-diffuser";

export interface AeroProfileSpec {
  id: AeroProfileId;
  name: string;
  category: "aircraft" | "automotive";
  /** NACA 4-digit parameters: max camber m, camber pos p, thickness t */
  m: number;
  p: number;
  t: number;
  inverted: boolean;
  stallDeg: number;
  defaultChordM: number;
  defaultSpanM: number;
  summary: string;
}

export interface AeroInputs {
  profileId: AeroProfileId;
  speedMs: number;          // 5 .. 90 m/s
  aoaDeg: number;           // -18 .. +28 deg
  airDensityKgM3: number;   // default 1.225 (sea level ISA)
  aspectRatio: number;      // 2.5 .. 12
  groundClearanceMm: number; // 30 .. 400 mm (automotive ground-effect mode)
}

export interface AeroOutputs {
  reynolds: number;
  dynamicPressurePa: number;
  cl: number;
  cd: number;
  ldRatio: number;
  liftN: number;            // Positive = Upward lift; Negative = Downforce!
  downforceLbf: number;
  dragN: number;
  dragLbf: number;
  stalled: boolean;
  stallSeverity: number;    // 0..1
  groundEffectGain: number; // 1.0 = free air, >1 = ground-effect Venturi boost
  cpUpper: number[];        // 20 chordwise pressure coefficients (upper surface)
  cpLower: number[];        // 20 chordwise pressure coefficients (lower surface)
}

export const AERO_PROFILES: Record<AeroProfileId, AeroProfileSpec> = {
  "naca-0012": {
    id: "naca-0012",
    name: "NACA 0012 (Symmetric)",
    category: "aircraft",
    m: 0.0,
    p: 0.4,
    t: 0.12,
    inverted: false,
    stallDeg: 15,
    defaultChordM: 1.2,
    defaultSpanM: 7.2,
    summary: "Classic symmetric aerospace benchmark: produces 0.00 lift at 0° angle of attack; clean symmetric stall at ~15°.",
  },
  "naca-2412": {
    id: "naca-2412",
    name: "NACA 2412 (Cessna 172 Wing)",
    category: "aircraft",
    m: 0.02,
    p: 0.4,
    t: 0.12,
    inverted: false,
    stallDeg: 16,
    defaultChordM: 1.45,
    defaultSpanM: 10.9,
    summary: "2% cambered general-aviation airfoil: generates positive lift even at 0° AoA with gentle predictable stall.",
  },
  "naca-4415": {
    id: "naca-4415",
    name: "NACA 4415 (High-Lift Camber)",
    category: "aircraft",
    m: 0.04,
    p: 0.4,
    t: 0.15,
    inverted: false,
    stallDeg: 16.5,
    defaultChordM: 1.4,
    defaultSpanM: 9.8,
    summary: "Deep 4% camber thick airfoil maximizing low-speed CL for STOL / heavy-lift wings.",
  },
  "gt3-rear-wing": {
    id: "gt3-rear-wing",
    name: "Inverted GT3 Rear Wing (Downforce)",
    category: "automotive",
    m: 0.055,
    p: 0.35,
    t: 0.13,
    inverted: true,
    stallDeg: 17,
    defaultChordM: 0.34,
    defaultSpanM: 1.85,
    summary: "Upside-down high-camber motorsport wing pulling low pressure underneath to generate hundreds of lbs of rear axle downforce.",
  },
  "ground-diffuser": {
    id: "ground-diffuser",
    name: "Ground-Effect Car Underbody & Diffuser",
    category: "automotive",
    m: 0.045,
    p: 0.55,
    t: 0.11,
    inverted: true,
    stallDeg: 14,
    defaultChordM: 1.8,
    defaultSpanM: 1.65,
    summary: "Venturi tunnel close to the road: lowering ride height accelerates underbody air for huge low-drag downforce until throat chokes.",
  },
};

export const DEFAULT_AERO_INPUTS: AeroInputs = {
  profileId: "naca-2412",
  speedMs: 42,
  aoaDeg: 6,
  airDensityKgM3: 1.225,
  aspectRatio: 7.2,
  groundClearanceMm: 95,
};

/** Exact NACA 4-digit closed-trailing-edge contour points normalized to x in [0, 1]. */
export function generateNacaContour(spec: AeroProfileSpec, steps = 36): { upper: [number, number][]; lower: [number, number][] } {
  steps = Number.isFinite(steps) && steps >= 1 ? Math.floor(steps) : 36;
  const upper: [number, number][] = [];
  const lower: [number, number][] = [];
  const { m, p, t, inverted } = spec;

  for (let i = 0; i <= steps; i++) {
    // Cosine spacing gives higher resolution at leading edge
    const beta = (Math.PI * i) / steps;
    const x = 0.5 * (1 - Math.cos(beta));
    const yt =
      5 *
      t *
      (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    let yc = 0;
    let dyc = 0;
    if (m > 0 && p > 0) {
      if (x < p) {
        yc = (m / (p * p)) * (2 * p * x - x * x);
        dyc = ((2 * m) / (p * p)) * (p - x);
      } else {
        yc = (m / ((1 - p) * (1 - p))) * (1 - 2 * p + 2 * p * x - x * x);
        dyc = ((2 * m) / ((1 - p) * (1 - p))) * (p - x);
      }
    }
    const theta = Math.atan(dyc);
    let xu = x - yt * Math.sin(theta);
    let yu = yc + yt * Math.cos(theta);
    let xl = x + yt * Math.sin(theta);
    let yl = yc - yt * Math.cos(theta);
    if (inverted) {
      yu = -yu;
      yl = -yl;
      upper.push([xl, yl]);
      lower.push([xu, yu]);
    } else {
      upper.push([xu, yu]);
      lower.push([xl, yl]);
    }
  }
  return { upper, lower };
}

/** Real thin-airfoil + finite-wing + stall + Venturi ground-effect aerodynamic solver. */
export function solveAero(inputs: AeroInputs): AeroOutputs {
  inputs ??= DEFAULT_AERO_INPUTS;
  const spec = Object.hasOwn(AERO_PROFILES, inputs.profileId)
    ? AERO_PROFILES[inputs.profileId] : AERO_PROFILES[DEFAULT_AERO_INPUTS.profileId];
  const V = Math.max(1, Number.isFinite(inputs.speedMs) ? inputs.speedMs : 30);
  const rho = Math.max(0.2, Number.isFinite(inputs.airDensityKgM3) ? inputs.airDensityKgM3 : 1.225);
  const AR = Math.max(1.5, Math.min(20, Number.isFinite(inputs.aspectRatio) ? inputs.aspectRatio : 6));
  const chord = spec.defaultChordM;
  const area = chord * spec.defaultSpanM;

  // Dynamic viscosity of air at 15°C ~ 1.81e-5 Pa·s
  const reynolds = (rho * V * chord) / 1.81e-5;
  const q = 0.5 * rho * V * V;

  // For inverted automotive wings, positive pitch AoA increases downforce magnitude!
  const effectiveAlphaDeg = Number.isFinite(inputs.aoaDeg) ? inputs.aoaDeg : DEFAULT_AERO_INPUTS.aoaDeg;
  const zeroLiftDeg = spec.m * 105; // ~ -2.1° for NACA 2412 (positive camber shifts CL0 up)
  const alphaEffRad = ((effectiveAlphaDeg + zeroLiftDeg) * Math.PI) / 180;

  // Finite-wing Prandtl lifting-line slope: a = 2*pi / (1 + 2/AR)
  const liftSlope = (2 * Math.PI) / (1 + 2 / AR);
  let clMag = liftSlope * alphaEffRad;

  // Ground-effect Venturi suction boost applies strictly to the underbody ground-diffuser (not a raised rear wing!)
  let groundEffectGain = 1.0;
  if (spec.id === "ground-diffuser") {
    const hMm = Math.max(25, Number.isFinite(inputs.groundClearanceMm) ? inputs.groundClearanceMm : DEFAULT_AERO_INPUTS.groundClearanceMm);
    // Smooth Venturi choke blend across 35..50 mm (zero discontinuous jump at 41->42 mm!)
    const chokeBlend = Math.max(0, Math.min(1, (hMm - 35) / 15));
    const choke = 0.80 + 0.20 * chokeBlend;
    const venturi = Math.min(0.75, 42 / Math.max(48, hMm));
    groundEffectGain = (1 + venturi) * choke;
    clMag *= groundEffectGain;
  }

  // Realistic post-stall boundary-layer separation
  const absAlpha = Math.abs(effectiveAlphaDeg);
  const stalled = absAlpha > spec.stallDeg;
  const stallExcess = Math.max(0, absAlpha - spec.stallDeg);
  const stallSeverity = Math.min(1, stallExcess / 12);

  if (stalled) {
    // Once flow separates past alpha_stall, attached peak lift cannot keep growing linearly —
    // it peaks at alpha_stall and drops cleanly into the separated post-stall wake regime.
    const sign = Math.sign(effectiveAlphaDeg) || 1;
    const stallRad = ((sign * spec.stallDeg + zeroLiftDeg) * Math.PI) / 180;
    const clPeak = liftSlope * stallRad * groundEffectGain;
    const separatedCl = 0.88 * Math.sin((2 * Math.abs(effectiveAlphaDeg) * Math.PI) / 180) * Math.sign(clPeak || 1);
    const blend = Math.min(1, Math.pow(stallSeverity, 0.75));
    clMag = clPeak * (1 - 0.62 * blend) + separatedCl * (0.42 * blend);
  }

  // Sign convention: aircraft lift is +CL, inverted car wing produces negative CL (downforce!)
  const cl = spec.inverted ? -clMag : clMag;

  // Drag: skin friction Cd0(Re) + Prandtl induced drag CL^2/(pi*e*AR) + separated wake drag
  const eOswald = spec.category === "automotive" ? 0.78 : 0.85;
  const cd0 = 0.008 + 0.075 / Math.pow(Math.max(1e4, reynolds), 0.2) + spec.t * 0.04;
  const cdInduced = (cl * cl) / (Math.PI * eOswald * AR);
  const alphaRadAbs = (absAlpha * Math.PI) / 180;
  const cdSep = stalled
    ? 1.55 * Math.sin(alphaRadAbs) * Math.sin(alphaRadAbs) * (0.45 + 0.55 * stallSeverity) + 0.16 * stallSeverity
    : 0.00018 * absAlpha * absAlpha;
  const cd = cd0 + cdInduced + cdSep;

  const liftN = q * area * cl;
  const dragN = q * area * cd;
  const ldRatio = Math.abs(cl) / Math.max(0.001, cd);

  // Chordwise Cp pressure distribution (20 stations) normalized so integrated (Cp_lower - Cp_upper) matches CL!
  const cpUpper: number[] = [];
  const cpLower: number[] = [];
  const stations = 20;
  const shapes: number[] = [];
  let shapeSum = 0;
  for (let i = 0; i < stations; i++) {
    const xc = (i + 0.5) / stations;
    const env = Math.exp(-2.8 * xc) * Math.sin(Math.PI * Math.pow(xc, 0.72));
    shapes.push(env);
    shapeSum += env;
  }
  const avgShape = shapeSum / stations;
  for (let i = 0; i < stations; i++) {
    const xc = (i + 0.5) / stations;
    const baseThick = (xc < 0.12 ? 0.45 : -0.14 * (1 - xc));
    const deltaCp = (cl * shapes[i]!) / Math.max(1e-6, avgShape);
    // Symmetric thin-airfoil linear superposition: Cp_lower - Cp_upper === deltaCp exactly,
    // and reversing AoA cleanly mirrors cpUpper <-> cpLower!
    const upperVal = baseThick - 0.5 * deltaCp;
    const lowerVal = baseThick + 0.5 * deltaCp;
    cpUpper.push(Number(upperVal.toFixed(3)));
    cpLower.push(Number(lowerVal.toFixed(3)));
  }

  return {
    reynolds: Math.round(reynolds),
    dynamicPressurePa: Math.round(q),
    cl: Number(cl.toFixed(3)),
    cd: Number(cd.toFixed(4)),
    ldRatio: Number(ldRatio.toFixed(2)),
    liftN: Math.round(liftN),
    downforceLbf: Math.round((-liftN) * 0.224809),
    dragN: Math.round(dragN),
    dragLbf: Math.round(dragN * 0.224809),
    stalled,
    stallSeverity: Number(stallSeverity.toFixed(2)),
    groundEffectGain: Number(groundEffectGain.toFixed(2)),
    cpUpper,
    cpLower,
  };
}

/** 2D airflow streamline velocity vector around the body in normalized tunnel coords (-1..1). */
export function tunnelVelocityAt(
  nx: number,
  ny: number,
  inputs: AeroInputs,
  aero: AeroOutputs,
  timeSec: number,
): [number, number] {
  const dx = nx;
  const dy = ny;
  const r2 = Math.max(0.025, dx * dx + dy * dy);
  const r = Math.sqrt(r2);

  // Potential-flow doublet (thickness deflection) + bound circulation vortex (proportional to CL)
  const doublet = 0.022 / (r2 * r2);
  let u = 1.0 - doublet * (dx * dx - dy * dy);
  let v = -doublet * (2 * dx * dy);

  const gamma = aero.cl * 0.085;
  u += (gamma * dy) / r2;
  v -= (gamma * dx) / r2;

  // Post-stall Von Karman vortex street in wake (nx > 0.18)
  if (aero.stalled && nx > 0.12 && Math.abs(ny) < 0.35) {
    const wakeFade = Math.exp(-((ny * 4.5) ** 2)) * aero.stallSeverity;
    v += Math.sin(nx * 14 - timeSec * 12) * 0.48 * wakeFade;
    u *= 1 - 0.35 * wakeFade;
  }

  // Clamp extreme speeds right at surface singularity
  const speedScale = Math.max(0.4, Math.min(2.6, (Number.isFinite(inputs?.speedMs) ? inputs.speedMs : 30) / 35));
  return [Math.max(0.25, Math.min(2.4, u)) * speedScale, Math.max(-1.4, Math.min(1.4, v)) * speedScale];
}

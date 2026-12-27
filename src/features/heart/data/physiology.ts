/**
 * Pure Node-testable 7-phase cardiac cycle & Wiggers hemodynamic simulation math.
 * Zero DOM, React, or Three.js imports.
 *
 * Units:
 *   Pressures: mmHg
 *   Volumes:   mL
 *   ECG trace: mV
 *   Phase:     normalized [0, 1) representing one complete heartbeat
 */
import type {
  CardiacSample,
  HeartHemodynamicsSummary,
  HeartPhaseId,
  HeartPhaseMeta,
  HeartPresetId,
  HeartPresetSpec,
  HeartSoundMarker,
  HeartValveState,
  WiggersSeriesPoint,
} from "../types.ts";

export const HEART_RESEARCH_REPORT_ID = "human-heart-hemodynamics";

export const HEART_PHASES: readonly HeartPhaseMeta[] = [
  {
    id: "atrial_systole",
    order: 1,
    label: "Atrial Systole",
    shortLabel: "Atrial Kick",
    start: 0.0,
    end: 0.11,
    summary:
      "Depolarization from the SA node spreads across both atria, topping off the final ~20% of ventricular filling (the atrial kick) just before ventricular contraction.",
    ecgEvent: "P wave → PR segment",
    heartSound: "Usually silent (S4 if stiff)",
    color: "#38bdf8",
  },
  {
    id: "isovolumetric_contraction",
    order: 2,
    label: "Isovolumetric Contraction",
    shortLabel: "Iso. Contraction",
    start: 0.11,
    end: 0.18,
    summary:
      "Mitral and tricuspid valves snap shut (S1). With all four valves closed, LV and RV pressures rocket upward while ventricular volume holds steady at EDV.",
    ecgEvent: "QRS complex",
    heartSound: "S1 (“lub”)",
    color: "#f59e0b",
  },
  {
    id: "rapid_ejection",
    order: 3,
    label: "Rapid Ejection",
    shortLabel: "Rapid Ejection",
    start: 0.18,
    end: 0.32,
    summary:
      "LV pressure surpasses aortic diastolic pressure and RV surpasses pulmonary diastolic pressure; semilunar valves fly open and most stroke volume surges outward.",
    ecgEvent: "ST segment",
    heartSound: "Silent (normal flow)",
    color: "#ef4444",
  },
  {
    id: "reduced_ejection",
    order: 4,
    label: "Reduced Ejection",
    shortLabel: "Reduced Eject.",
    start: 0.32,
    end: 0.45,
    summary:
      "Ventricular repolarization begins; ejection slows as pressure peaks and starts easing back toward arterial pressure while ventricular volume reaches ESV.",
    ecgEvent: "T wave",
    heartSound: "Silent",
    color: "#f97316",
  },
  {
    id: "isovolumetric_relaxation",
    order: 5,
    label: "Isovolumetric Relaxation",
    shortLabel: "Iso. Relaxation",
    start: 0.45,
    end: 0.53,
    summary:
      "Aortic and pulmonary valves snap shut (S2) carving the dicrotic notch in the aortic trace. All four valves remain sealed while ventricular pressure plunges.",
    ecgEvent: "End of T wave",
    heartSound: "S2 (“dub”)",
    color: "#a855f7",
  },
  {
    id: "rapid_inflow",
    order: 6,
    label: "Rapid Inflow",
    shortLabel: "Rapid Inflow",
    start: 0.53,
    end: 0.7,
    summary:
      "Ventricular pressure falls beneath atrial pressure, pushing mitral and tricuspid valves wide open for fast passive filling (~75% of ventricular volume recovery).",
    ecgEvent: "TP baseline",
    heartSound: "Silent (S3 in high flow)",
    color: "#06b6d4",
  },
  {
    id: "diastasis",
    order: 7,
    label: "Diastasis",
    shortLabel: "Diastasis",
    start: 0.7,
    end: 1.0,
    summary:
      "Pressures between atria and ventricles equilibrate as slow passive filling continues and the elastic aorta steadily recoils (Windkessel diastolic runoff).",
    ecgEvent: "TP isoelectric rest",
    heartSound: "Silent",
    color: "#10b981",
  },
];

export const HEART_SOUND_MARKERS: readonly HeartSoundMarker[] = [
  {
    id: "S1",
    phase: 0.115,
    label: "S1 — Mitral & Tricuspid Closure",
    shortLabel: "S1",
    detail:
      "First heart sound (“lub”) marks the start of ventricular systole as rising LV/RV pressure slams the AV valves closed.",
  },
  {
    id: "S2",
    phase: 0.455,
    label: "S2 — Aortic & Pulmonary Closure",
    shortLabel: "S2",
    detail:
      "Second heart sound (“dub”) marks the end of ejection and start of diastole, aligned with the aortic dicrotic notch.",
  },
];

export const HEART_PRESETS: readonly HeartPresetSpec[] = [
  {
    id: "normal_sinus",
    label: "Normal Sinus (72 BPM)",
    shortLabel: "Normal Sinus",
    defaultBpm: 72,
    minBpm: 40,
    maxBpm: 185,
    edvMl: 120,
    esvMl: 50,
    lvPeakMmHg: 120,
    lvEndDiastolicMmHg: 8,
    aorticSystolicMmHg: 120,
    aorticDiastolicMmHg: 80,
    rvPeakMmHg: 25,
    rvDiastolicMmHg: 4,
    laBaselineMmHg: 7,
    laAWaveMmHg: 12,
    laVWaveMmHg: 13,
    aorticValveMaxOpen: 0.96,
    mitralSystolicLeak: 0,
    hasAtrialKick: true,
    isAFib: false,
    clinicalSummary:
      "Healthy resting adult rhythm driven by the SA node at 72 BPM with crisp AV/semilunar valve closure and 120/80 mmHg arterial pressure.",
    keyFinding: "SV 70 mL · CO 5.04 L/min · EF 58.3%",
    badgeColor: "#38bdf8",
  },
  {
    id: "athletic_resting",
    label: "Athletic Resting (52 BPM)",
    shortLabel: "Athletic",
    defaultBpm: 52,
    minBpm: 36,
    maxBpm: 185,
    edvMl: 155,
    esvMl: 55,
    lvPeakMmHg: 114,
    lvEndDiastolicMmHg: 7,
    aorticSystolicMmHg: 114,
    aorticDiastolicMmHg: 68,
    rvPeakMmHg: 23,
    rvDiastolicMmHg: 3,
    laBaselineMmHg: 6,
    laAWaveMmHg: 10,
    laVWaveMmHg: 11,
    aorticValveMaxOpen: 0.98,
    mitralSystolicLeak: 0,
    hasAtrialKick: true,
    isAFib: false,
    clinicalSummary:
      "High vagal tone lowers resting heart rate while longer diastole and eccentric remodeling raise end-diastolic volume and stroke volume.",
    keyFinding: "SV 100 mL · Higher EDV & Efficiency",
    badgeColor: "#10b981",
  },
  {
    id: "exercise",
    label: "Exercise (145 BPM)",
    shortLabel: "Exercise",
    defaultBpm: 145,
    minBpm: 90,
    maxBpm: 205,
    edvMl: 136,
    esvMl: 34,
    lvPeakMmHg: 162,
    lvEndDiastolicMmHg: 11,
    aorticSystolicMmHg: 162,
    aorticDiastolicMmHg: 82,
    rvPeakMmHg: 38,
    rvDiastolicMmHg: 6,
    laBaselineMmHg: 10,
    laAWaveMmHg: 16,
    laVWaveMmHg: 18,
    aorticValveMaxOpen: 1.0,
    mitralSystolicLeak: 0,
    hasAtrialKick: true,
    isAFib: false,
    clinicalSummary:
      "Sympathetic surge lifts heart rate, contractility, and venous return simultaneously, driving vigorous ejection and nearly tripling cardiac output.",
    keyFinding: "CO ~14.8 L/min · EF 75.0%",
    badgeColor: "#f97316",
  },
  {
    id: "aortic_stenosis",
    label: "Aortic Stenosis",
    shortLabel: "Aortic Stenosis",
    defaultBpm: 78,
    minBpm: 45,
    maxBpm: 170,
    edvMl: 126,
    esvMl: 54,
    lvPeakMmHg: 178,
    lvEndDiastolicMmHg: 14,
    aorticSystolicMmHg: 118,
    aorticDiastolicMmHg: 72,
    rvPeakMmHg: 29,
    rvDiastolicMmHg: 5,
    laBaselineMmHg: 12,
    laAWaveMmHg: 19,
    laVWaveMmHg: 17,
    aorticValveMaxOpen: 0.36,
    mitralSystolicLeak: 0,
    hasAtrialKick: true,
    isAFib: false,
    clinicalSummary:
      "Calcified stiff aortic cusps restrict opening area, forcing the LV to generate 178 mmHg while downstream aortic pressure rises slowly to only 118 mmHg.",
    keyFinding: "60 mmHg LV→Ao Systolic Gradient",
    badgeColor: "#ef4444",
  },
  {
    id: "mitral_regurgitation",
    label: "Mitral Regurgitation",
    shortLabel: "Mitral Regurg.",
    defaultBpm: 88,
    minBpm: 45,
    maxBpm: 180,
    edvMl: 152,
    esvMl: 52,
    lvPeakMmHg: 116,
    lvEndDiastolicMmHg: 12,
    aorticSystolicMmHg: 112,
    aorticDiastolicMmHg: 68,
    rvPeakMmHg: 34,
    rvDiastolicMmHg: 6,
    laBaselineMmHg: 13,
    laAWaveMmHg: 16,
    laVWaveMmHg: 34,
    aorticValveMaxOpen: 0.9,
    mitralSystolicLeak: 0.28,
    hasAtrialKick: true,
    isAFib: false,
    clinicalSummary:
      "Incomplete mitral leaflet closure lets part of each systolic contraction leak backward into the left atrium, creating a tall LA systolic v-wave and volume overload.",
    keyFinding: "Elevated LA v-Wave (34 mmHg)",
    badgeColor: "#a855f7",
  },
  {
    id: "atrial_fibrillation",
    label: "Atrial Fibrillation",
    shortLabel: "Atrial Fib.",
    defaultBpm: 112,
    minBpm: 50,
    maxBpm: 195,
    edvMl: 104,
    esvMl: 48,
    lvPeakMmHg: 112,
    lvEndDiastolicMmHg: 9,
    aorticSystolicMmHg: 112,
    aorticDiastolicMmHg: 74,
    rvPeakMmHg: 26,
    rvDiastolicMmHg: 5,
    laBaselineMmHg: 11,
    laAWaveMmHg: 11.5,
    laVWaveMmHg: 15,
    aorticValveMaxOpen: 0.88,
    mitralSystolicLeak: 0,
    hasAtrialKick: false,
    isAFib: true,
    clinicalSummary:
      "Chaotic atrial wavelets replace organized P waves with an irregular fibrillatory baseline, abolishing the atrial kick and trimming end-diastolic preload.",
    keyFinding: "No P Wave · Lost Atrial Kick",
    badgeColor: "#eab308",
  },
];

const PRESET_MAP = new Map<HeartPresetId, HeartPresetSpec>(
  HEART_PRESETS.map((p) => [p.id, p])
);

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 === edge0) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function gauss(x: number, center: number, width: number): number {
  if (width <= 0) return 0;
  const z = (x - center) / width;
  return Math.exp(-z * z);
}

function safeFinite(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

export function normalizePhase(phase: number): number {
  if (!Number.isFinite(phase)) return 0;
  const mod = phase % 1;
  return mod < 0 ? mod + 1 : mod;
}

export function clampBpm(bpm: number, fallback = 72): number {
  const safe = Number.isFinite(bpm) ? bpm : fallback;
  return clamp(safe, 30, 220);
}

export function getHeartPresetById(id: HeartPresetId | string): HeartPresetSpec {
  return PRESET_MAP.get(id as HeartPresetId) ?? HEART_PRESETS[0]!;
}

export function getPhaseAt(phase: number): HeartPhaseMeta {
  const p = normalizePhase(phase);
  for (let i = 0; i < HEART_PHASES.length; i++) {
    const meta = HEART_PHASES[i]!;
    if (p >= meta.start && p < meta.end) return meta;
  }
  return HEART_PHASES[HEART_PHASES.length - 1]!;
}

export function computeHemodynamics(
  presetId: HeartPresetId,
  bpmOverride?: number
): HeartHemodynamicsSummary {
  const preset = getHeartPresetById(presetId);
  const bpm = clampBpm(
    typeof bpmOverride === "number" ? bpmOverride : preset.defaultBpm,
    preset.defaultBpm
  );
  const cycleDurationSec = 60 / bpm;
  const edvMl = Math.max(40, preset.edvMl);
  const esvMl = clamp(preset.esvMl, 15, edvMl - 5);
  const strokeVolumeMl = edvMl - esvMl;
  const cardiacOutputLpm = (strokeVolumeMl * bpm) / 1000;
  const ejectionFractionPct = (strokeVolumeMl / edvMl) * 100;
  const systolicMmHg = preset.aorticSystolicMmHg;
  const diastolicMmHg = preset.aorticDiastolicMmHg;
  const pulsePressureMmHg = Math.max(0, systolicMmHg - diastolicMmHg);
  const meanArterialPressureMmHg = diastolicMmHg + pulsePressureMmHg / 3;
  const lvAorticGradientMmHg = Math.max(0, preset.lvPeakMmHg - preset.aorticSystolicMmHg);

  return {
    bpm: round1(bpm),
    cycleDurationSec: round3(cycleDurationSec),
    edvMl: round1(edvMl),
    esvMl: round1(esvMl),
    strokeVolumeMl: round1(strokeVolumeMl),
    cardiacOutputLpm: round2(cardiacOutputLpm),
    ejectionFractionPct: round1(ejectionFractionPct),
    systolicMmHg: round1(systolicMmHg),
    diastolicMmHg: round1(diastolicMmHg),
    pulsePressureMmHg: round1(pulsePressureMmHg),
    meanArterialPressureMmHg: round1(meanArterialPressureMmHg),
    lvAorticGradientMmHg: round1(lvAorticGradientMmHg),
    peakLaMmHg: round1(Math.max(preset.laAWaveMmHg, preset.laVWaveMmHg)),
  };
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}
function round2(v: number): number {
  return Math.round(v * 100) / 100;
}
function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

/**
 * Compute smooth left ventricular volume across all 7 cardiac phases (mL).
 * Atrial kick contributes final ~18% in sinus rhythm; absent in atrial fibrillation.
 */
function evalLvVolume(p: number, preset: HeartPresetSpec): number {
  const edv = preset.edvMl;
  const esv = preset.esvMl;
  const sv = Math.max(1, edv - esv);
  const atrialFrac = preset.hasAtrialKick ? 0.18 : 0.02;
  const preKickVol = edv - sv * atrialFrac;
  const rapidFillTarget = esv + sv * (preset.hasAtrialKick ? 0.68 : 0.8);

  if (p < 0.11) {
    // Atrial systole: final filling kick
    const u = smoothstep(0.015, 0.105, p);
    return lerp(preKickVol, edv, u);
  }
  if (p < 0.18) {
    // Isovolumetric contraction: sealed chamber at EDV
    return edv;
  }
  if (p < 0.32) {
    // Rapid ejection (~72% of SV leaves quickly)
    const u = (p - 0.18) / (0.32 - 0.18);
    const eased = 1 - Math.pow(1 - clamp(u, 0, 1), 2.1);
    return lerp(edv, edv - sv * 0.72, eased);
  }
  if (p < 0.45) {
    // Reduced ejection (remaining ~28% of SV)
    const u = smoothstep(0.32, 0.45, p);
    return lerp(edv - sv * 0.72, esv, u);
  }
  if (p < 0.53) {
    // Isovolumetric relaxation: sealed chamber at ESV
    return esv;
  }
  if (p < 0.7) {
    // Rapid passive inflow
    const u = (p - 0.53) / (0.7 - 0.53);
    const eased = 1 - Math.pow(1 - clamp(u, 0, 1), 2.2);
    return lerp(esv, rapidFillTarget, eased);
  }
  // Diastasis: slow equilibrium filling toward preKickVol
  const u = smoothstep(0.7, 1.0, p);
  return lerp(rapidFillTarget, preKickVol, u);
}

/**
 * Compute smooth LV pressure (mmHg) across the 7 phases.
 */
function evalLvPressure(p: number, preset: HeartPresetSpec): number {
  const edp = preset.lvEndDiastolicMmHg;
  const aoDia = preset.aorticDiastolicMmHg;
  const lvPeak = preset.lvPeakMmHg;
  const aoDicrotic = aoDia + (preset.aorticSystolicMmHg - aoDia) * 0.46;
  const minDiastole = Math.max(2, preset.laBaselineMmHg - 3.5);

  if (p < 0.11) {
    const kickBoost = preset.hasAtrialKick
      ? (preset.laAWaveMmHg - preset.laBaselineMmHg) * 0.55 * gauss(p, 0.068, 0.032)
      : 0;
    return clamp(edp - 1.2 + kickBoost, 1, 30);
  }
  if (p < 0.18) {
    // Isovolumetric contraction: steep rise from EDP to just over aortic diastolic opening pressure
    const u = smoothstep(0.11, 0.18, p);
    return lerp(edp, aoDia + 2.5, Math.pow(u, 1.15));
  }
  if (p < 0.45) {
    // Ejection dome peaking around phase 0.305
    const u = clamp((p - 0.18) / (0.45 - 0.18), 0, 1);
    const openP = aoDia + 2.5;
    const closeP = Math.max(aoDia + 4, aoDicrotic - 1.5);
    const baseline = lerp(openP, closeP, u);
    const dome = Math.sin(Math.pow(u, 0.9) * Math.PI);
    const peakGain = Math.max(0, lvPeak - lerp(openP, closeP, 0.46));
    return baseline + peakGain * dome;
  }
  if (p < 0.53) {
    // Isovolumetric relaxation: steep plunge to near-zero/low filling pressure
    const u = smoothstep(0.45, 0.53, p);
    const startP = Math.max(aoDia + 4, aoDicrotic - 1.5);
    return lerp(startP, minDiastole, Math.pow(u, 0.72));
  }
  if (p < 0.7) {
    const u = smoothstep(0.53, 0.7, p);
    return lerp(minDiastole, edp - 2.0, u);
  }
  const u = smoothstep(0.7, 1.0, p);
  return lerp(edp - 2.0, edp - 1.2, u);
}

/**
 * Compute aortic pressure (mmHg) including ejection rise, dicrotic notch at S2,
 * and Windkessel exponential diastolic runoff.
 */
function evalAorticPressure(
  p: number,
  preset: HeartPresetSpec,
  lvP: number
): number {
  const aoDia = preset.aorticDiastolicMmHg;
  const aoSys = preset.aorticSystolicMmHg;
  const notchBase = aoDia + (aoSys - aoDia) * 0.42;
  const dicroticPeak = notchBase + 4.8;

  if (p >= 0.18 && p < 0.45) {
    if (preset.aorticValveMaxOpen < 0.55) {
      // Aortic stenosis: blunted pulsus parvus et tardus rise lagging LV pressure
      const u = clamp((p - 0.18) / (0.45 - 0.18), 0, 1);
      const dome = Math.sin(Math.pow(u, 1.22) * Math.PI);
      const base = lerp(aoDia, notchBase, u);
      return base + Math.max(0, aoSys - lerp(aoDia, notchBase, 0.58)) * dome;
    }
    // Normal / exercise: tracks LV pressure tightly minus tiny ~1.5 mmHg ejection drop
    const u = clamp((p - 0.18) / (0.45 - 0.18), 0, 1);
    const drop = lerp(2.0, 0.4, u);
    return Math.max(aoDia, lvP - drop);
  }

  // Diastolic runoff wrapped smoothly from phase 0.45 through 1.0 -> 0.18
  const dist = p >= 0.45 ? p - 0.45 : p + (1.0 - 0.45); // [0, 0.73)
  const runoffFrac = clamp(dist / 0.73, 0, 1);
  // Exponential Windkessel decay
  const decay = lerp(dicroticPeak, aoDia, 1 - Math.exp(-runoffFrac * 2.15) / (1 - Math.exp(-2.15)));
  // Crisp dicrotic incisura dip right at S2 closure (p ≈ 0.455)
  const notchDip = 5.5 * gauss(dist, 0.012, 0.011);
  const rebound = 2.6 * gauss(dist, 0.036, 0.016);
  return clamp(decay - notchDip + rebound, aoDia - 4, aoSys + 8);
}

/**
 * Compute left atrial pressure (mmHg) with canonical a, c, and v waves
 * (plus amplified systolic v-wave during mitral regurgitation).
 */
function evalLaPressure(p: number, preset: HeartPresetSpec): number {
  const base = preset.laBaselineMmHg;
  const aWave = preset.hasAtrialKick
    ? (preset.laAWaveMmHg - base) * gauss(p, 0.062, 0.034)
    : 0.45 * Math.sin(p * Math.PI * 38) * Math.sin(p * Math.PI * 16);
  // c wave: brief bulging of closed mitral valve early in isovolumetric contraction
  const cWave = 2.4 * gauss(p, 0.145, 0.022);
  // v wave: passive venous filling against closed mitral valve (huge in MR!)
  const vCenter = preset.mitralSystolicLeak > 0 ? 0.37 : 0.49;
  const vWidth = preset.mitralSystolicLeak > 0 ? 0.13 : 0.065;
  const vWave = (preset.laVWaveMmHg - base) * gauss(p, vCenter, vWidth);
  // x descent during ventricular ejection pulling AV ring downward
  const xDescent = preset.mitralSystolicLeak > 0 ? 0 : 2.1 * gauss(p, 0.27, 0.055);
  // y descent as mitral valve opens during rapid inflow
  const yDescent = 2.6 * gauss(p, 0.59, 0.048);

  return clamp(base + aWave + cWave + vWave - xDescent - yDescent, 1.5, 45);
}

/**
 * Compute right ventricular pressure (mmHg) — low-pressure pulmonary mirror of LV.
 */
function evalRvPressure(p: number, preset: HeartPresetSpec): number {
  const edp = preset.rvDiastolicMmHg;
  const peak = preset.rvPeakMmHg;

  if (p < 0.11) {
    const kick = preset.hasAtrialKick ? 1.8 * gauss(p, 0.068, 0.032) : 0;
    return edp + kick;
  }
  if (p < 0.18) {
    return lerp(edp, Math.max(edp + 4, peak * 0.42), smoothstep(0.11, 0.18, p));
  }
  if (p < 0.45) {
    const u = clamp((p - 0.18) / (0.45 - 0.18), 0, 1);
    const edge = Math.max(edp + 4, peak * 0.42);
    return edge + (peak - edge) * Math.sin(Math.pow(u, 0.88) * Math.PI);
  }
  if (p < 0.53) {
    return lerp(Math.max(edp + 4, peak * 0.42), Math.max(1.5, edp - 1.5), smoothstep(0.45, 0.53, p));
  }
  return lerp(Math.max(1.5, edp - 1.5), edp, smoothstep(0.53, 1.0, p));
}

/**
 * Compute synchronized single-lead Lead II ECG trace (mV).
 * Includes P wave (or irregular fibrillatory baseline in AFib), Q dip, sharp R peak,
 * S trough, flat ST segment, and rounded positive T wave.
 */
function evalEcgMv(p: number, preset: HeartPresetSpec): number {
  let v = 0;

  if (preset.isAFib) {
    // Irregular low-amplitude atrial fibrillatory f-waves replacing organized P wave
    v +=
      0.045 * Math.sin(p * Math.PI * 34 + 0.4) +
      0.032 * Math.sin(p * Math.PI * 52 + 1.9) +
      0.02 * Math.sin(p * Math.PI * 76 + 0.7);
  } else {
    // P wave precedes mechanical atrial systole
    v += 0.17 * gauss(p, 0.042, 0.024);
  }

  // QRS complex triggers isovolumetric contraction
  v -= 0.16 * gauss(p, 0.104, 0.0085); // Q
  v += 1.24 * gauss(p, 0.122, 0.0115); // R
  v -= 0.28 * gauss(p, 0.141, 0.0095); // S

  // ST segment slight depression if severe aortic stenosis strain
  if (preset.aorticValveMaxOpen < 0.55) {
    v -= 0.08 * gauss(p, 0.22, 0.055);
  }

  // T wave (ventricular repolarization) during reduced ejection
  v += 0.34 * gauss(p, 0.365, 0.042);

  return clamp(v, -0.5, 1.5);
}

/**
 * Compute opening fraction [0, 1] for all 4 cardiac valves.
 */
function evalValves(p: number, preset: HeartPresetSpec): HeartValveState {
  // AV valves (tricuspid & mitral): open during filling (0.53..1.0 and 0.0..0.11), shut during systole
  let avOpen = 0;
  if (p < 0.11) {
    // Active atrial kick lifts leaflets wide open then snaps shut by 0.118
    avOpen = 0.62 + 0.32 * gauss(p, 0.052, 0.038);
    avOpen *= 1 - smoothstep(0.095, 0.118, p);
  } else if (p < 0.525) {
    avOpen = 0;
  } else if (p < 0.7) {
    // Rapid passive inflow pushes leaflets wide open
    const openIn = smoothstep(0.525, 0.558, p);
    const settle = lerp(0.98, 0.66, smoothstep(0.61, 0.7, p));
    avOpen = openIn * settle;
  } else {
    // Diastasis: gently open equilibrium
    avOpen = lerp(0.66, 0.56, smoothstep(0.7, 1.0, p));
  }

  // Semilunar valves (aortic & pulmonary): open during ejection (0.18..0.45), closed otherwise
  let slOpen = 0;
  if (p >= 0.175 && p < 0.46) {
    const openIn = smoothstep(0.175, 0.205, p);
    const closeOut = 1 - smoothstep(0.42, 0.458, p);
    slOpen = openIn * closeOut;
  }

  const mitralLeak =
    preset.mitralSystolicLeak > 0 && p >= 0.14 && p < 0.47
      ? preset.mitralSystolicLeak * Math.sin(clamp((p - 0.14) / 0.33, 0, 1) * Math.PI)
      : 0;

  return {
    tricuspid: clamp(avOpen, 0, 1),
    mitral: clamp(Math.max(avOpen, mitralLeak), 0, 1),
    pulmonary: clamp(slOpen * 0.96, 0, 1),
    aortic: clamp(slOpen * preset.aorticValveMaxOpen, 0, 1),
  };
}

/**
 * Sample every synchronized physiological metric at a single phase in [0, 1).
 */
export function sampleCardiacCycle(
  phase: number,
  presetId: HeartPresetId = "normal_sinus",
  bpmOverride?: number
): CardiacSample {
  const p = normalizePhase(phase);
  const preset = getHeartPresetById(presetId);
  const bpm = clampBpm(
    typeof bpmOverride === "number" ? bpmOverride : preset.defaultBpm,
    preset.defaultBpm
  );
  const cycleDurationSec = 60 / bpm;
  const phaseMeta = getPhaseAt(p);

  const lvVolumeMl = safeFinite(evalLvVolume(p, preset), preset.edvMl);
  const lvPressureMmHg = safeFinite(evalLvPressure(p, preset), preset.lvEndDiastolicMmHg);
  const aorticPressureMmHg = safeFinite(
    evalAorticPressure(p, preset, lvPressureMmHg),
    preset.aorticDiastolicMmHg
  );
  const laPressureMmHg = safeFinite(evalLaPressure(p, preset), preset.laBaselineMmHg);
  const rvPressureMmHg = safeFinite(evalRvPressure(p, preset), preset.rvDiastolicMmHg);
  const ecgMv = safeFinite(evalEcgMv(p, preset), 0);
  const valves = evalValves(p, preset);

  // Normalized myocardium systolic tension [0, 1] directly linked to LV volume contraction
  const sv = Math.max(1, preset.edvMl - preset.esvMl);
  const myocardiumTension = clamp((preset.edvMl - lvVolumeMl) / sv, 0, 1);

  // Atrial contraction pulse (disabled visually when AFib replaces organized wave)
  const atrialTension = preset.hasAtrialKick ? clamp(gauss(p, 0.068, 0.036), 0, 1) : 0.12 * Math.abs(Math.sin(p * Math.PI * 24));

  // Electrical impulse traveling SA (0.0) -> AV (0.32) -> His/Bundle (0.58) -> Purkinje (1.0)
  const conductionProgress =
    p < 0.22
      ? clamp(p / 0.22, 0, 1)
      : p < 0.42
        ? 1
        : 0;

  // Heart sound acoustic envelopes
  const s1Intensity = clamp(gauss(p, 0.115, 0.022), 0, 1);
  const s2Intensity = clamp(gauss(p, 0.455, 0.02), 0, 1);

  // Flow speed factor drives animated blood particle velocity in Three.js
  const ejectBoost = p >= 0.18 && p < 0.45 ? 1.05 * Math.sin(((p - 0.18) / 0.27) * Math.PI) : 0;
  const fillBoost = p >= 0.53 && p < 0.7 ? 0.65 * Math.sin(((p - 0.53) / 0.17) * Math.PI) : 0;
  const kickBoost = preset.hasAtrialKick && p < 0.11 ? 0.42 * Math.sin((p / 0.11) * Math.PI) : 0;
  const flowSpeedFactor = clamp(0.45 + ejectBoost + fillBoost + kickBoost, 0.25, 2.0) * (bpm / 72);

  return {
    phase: p,
    phaseId: phaseMeta.id,
    phaseMeta,
    timeSec: p * cycleDurationSec,
    cycleDurationSec,
    bpm,
    lvPressureMmHg,
    laPressureMmHg,
    aorticPressureMmHg,
    rvPressureMmHg,
    lvVolumeMl,
    ecgMv,
    valves,
    conductionProgress,
    myocardiumTension,
    atrialTension,
    s1Intensity,
    s2Intensity,
    flowSpeedFactor: clamp(flowSpeedFactor, 0.25, 2.6),
  };
}

/**
 * Generate a dense array of Wiggers diagram curve points across [0, 1].
 */
export function buildWiggersSeries(
  presetId: HeartPresetId = "normal_sinus",
  sampleCount = 160,
  bpmOverride?: number
): WiggersSeriesPoint[] {
  const n = Math.max(24, Math.min(480, Math.round(Number.isFinite(sampleCount) ? sampleCount : 160)));
  const out: WiggersSeriesPoint[] = [];
  for (let i = 0; i <= n; i++) {
    const phase = i === n ? 0.9999 : i / n;
    const s = sampleCardiacCycle(phase, presetId, bpmOverride);
    out.push({
      phase: i / n,
      phaseId: s.phaseId,
      lvPressureMmHg: s.lvPressureMmHg,
      laPressureMmHg: s.laPressureMmHg,
      aorticPressureMmHg: s.aorticPressureMmHg,
      rvPressureMmHg: s.rvPressureMmHg,
      lvVolumeMl: s.lvVolumeMl,
      ecgMv: s.ecgMv,
      valves: s.valves,
    });
  }
  return out;
}

export function getPhaseById(id: HeartPhaseId): HeartPhaseMeta {
  return HEART_PHASES.find((p) => p.id === id) ?? HEART_PHASES[0]!;
}

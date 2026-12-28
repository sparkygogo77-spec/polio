export type HeartPhaseId =
  | "atrial_systole"
  | "isovolumetric_contraction"
  | "rapid_ejection"
  | "reduced_ejection"
  | "isovolumetric_relaxation"
  | "rapid_inflow"
  | "diastasis";

export type HeartPresetId =
  | "normal_sinus"
  | "athletic_resting"
  | "exercise"
  | "aortic_stenosis"
  | "mitral_regurgitation"
  | "atrial_fibrillation";

export type HeartCameraPresetId =
  | "anterior_cutaway"
  | "valves_top"
  | "left_heart"
  | "conduction_view"
  | "posterior_vessels";

export type HeartStructureCategory =
  | "chamber"
  | "valve"
  | "vessel"
  | "septum_wall"
  | "coronary"
  | "conduction";

export type HeartLayerKey =
  | "cutawayWall"
  | "bloodFlow"
  | "conduction"
  | "valves";

export type HeartLayerVisibility = Record<HeartLayerKey, boolean>;

export type HeartValveState = {
  tricuspid: number; // 0 = closed, 1 = fully open
  pulmonary: number;
  mitral: number;
  aortic: number;
};

export interface HeartSourceCitation {
  title: string;
  publisher: string;
  url: string;
  note?: string;
}

export interface HeartPhaseMeta {
  id: HeartPhaseId;
  order: number;
  label: string;
  shortLabel: string;
  start: number; // normalized [0, 1)
  end: number; // normalized (0, 1]
  summary: string;
  ecgEvent: string;
  heartSound: string;
  color: string;
}

export interface HeartPresetSpec {
  id: HeartPresetId;
  label: string;
  shortLabel: string;
  defaultBpm: number;
  minBpm: number;
  maxBpm: number;
  edvMl: number;
  esvMl: number;
  lvPeakMmHg: number;
  lvEndDiastolicMmHg: number;
  aorticSystolicMmHg: number;
  aorticDiastolicMmHg: number;
  rvPeakMmHg: number;
  rvDiastolicMmHg: number;
  laBaselineMmHg: number;
  laAWaveMmHg: number;
  laVWaveMmHg: number;
  aorticValveMaxOpen: number;
  mitralSystolicLeak: number;
  hasAtrialKick: boolean;
  isAFib: boolean;
  clinicalSummary: string;
  keyFinding: string;
  badgeColor: string;
}

export interface HeartSoundMarker {
  id: "S1" | "S2";
  phase: number;
  label: string;
  shortLabel: string;
  detail: string;
}

export interface CardiacSample {
  phase: number; // normalized [0, 1)
  phaseId: HeartPhaseId;
  phaseMeta: HeartPhaseMeta;
  timeSec: number;
  cycleDurationSec: number;
  bpm: number;
  lvPressureMmHg: number;
  laPressureMmHg: number;
  aorticPressureMmHg: number;
  rvPressureMmHg: number;
  lvVolumeMl: number;
  ecgMv: number;
  valves: HeartValveState;
  conductionProgress: number; // 0..1 wave along SA -> AV -> His -> Purkinje
  myocardiumTension: number; // 0..1 systolic wall thickening/squeeze
  atrialTension: number; // 0..1 atrial contraction
  s1Intensity: number; // 0..1 pulse envelope around S1
  s2Intensity: number; // 0..1 pulse envelope around S2
  flowSpeedFactor: number; // 0..2 relative particle flow rate
}

export interface HeartHemodynamicsSummary {
  bpm: number;
  cycleDurationSec: number;
  edvMl: number;
  esvMl: number;
  strokeVolumeMl: number;
  cardiacOutputLpm: number;
  ejectionFractionPct: number;
  systolicMmHg: number;
  diastolicMmHg: number;
  pulsePressureMmHg: number;
  meanArterialPressureMmHg: number;
  lvAorticGradientMmHg: number;
  peakLaMmHg: number;
}

export interface WiggersSeriesPoint {
  phase: number;
  phaseId: HeartPhaseId;
  lvPressureMmHg: number;
  laPressureMmHg: number;
  aorticPressureMmHg: number;
  rvPressureMmHg: number;
  lvVolumeMl: number;
  ecgMv: number;
  valves: HeartValveState;
}

export interface HeartStructure {
  id: string;
  name: string;
  latinName?: string;
  category: HeartStructureCategory;
  shortLabel: string;
  oxygenation: "oxygenated" | "deoxygenated" | "mixed" | "electrical" | "wall";
  color: string;
  description: string;
  hemodynamicRole: string;
  pressureRange: string;
  wallNote?: string;
  clinicalNote: string;
  researchSectionId: string;
  relatedIds: string[];
  focusPosition: [number, number, number];
  sources: HeartSourceCitation[];
}

export interface HeartCameraPreset {
  id: HeartCameraPresetId;
  label: string;
  shortLabel: string;
  position: [number, number, number];
  target: [number, number, number];
  description: string;
}

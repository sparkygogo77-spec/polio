/**
 * Universal Modification Workshop — Pure TypeScript Contract (ZERO Three.js / Builder imports).
 *
 * Designed around plain-English cause-and-effect modification for any modifiable item
 * ("cars" | "boats" | "guns" | "gear") so anyone can swap parts by clicking directly on the 3D
 * model and see real visual + physical behavior changes beyond abstract stat bars.
 */

export type ModCategory = "cars" | "boats" | "guns" | "gear";
export type SpecStatus = "reference" | "estimated";

export interface SourcedNumber {
  value: number;
  unit: string;
  status: SpecStatus;
  note?: string;
}

export type CarInductionKind =
  | "na"
  | "small-single-turbo"
  | "big-single-turbo"
  | "twin-turbo"
  | "supercharger";

export type BrakeKind = "stock-iron" | "slotted-big-brake" | "carbon-ceramic";
export type TireKind = "street-all-season" | "summer-hp" | "semi-slick";
export type DiffKind = "open" | "helical-lsd" | "clutch-2way-lsd";
export type SuspensionKind = "stock" | "sport-springs" | "coilovers";
export type CoolingKind = "stock" | "big-fmic-radiator";
export type ExhaustKind = "stock" | "high-flow-exhaust";
export type AeroKind = "stock" | "track-aero";

export type BoatPropKind = "pitch-17-holeshot" | "pitch-19-balanced" | "pitch-23-topspeed";
export type BoatBoostKind = "na" | "marine-supercharger" | "marine-turbo";
export type BoatTrimKind = "fixed-hull" | "hydraulic-trim-tabs";
export type BoatExhaustKind = "wet-stock" | "thru-hull-cooled";

/** Every part the physics knows, across cars and boats. */
export type PartKind =
  | CarInductionKind
  | BrakeKind
  | TireKind
  | DiffKind
  | SuspensionKind
  | CoolingKind
  | ExhaustKind
  | AeroKind
  | BoatPropKind
  | BoatBoostKind
  | BoatTrimKind
  | BoatExhaustKind;

export type CarSlotId =
  | "induction"
  | "brakes"
  | "tires"
  | "suspension"
  | "differential"
  | "cooling"
  | "exhaust"
  | "aero";

export type BoatSlotId = "prop" | "boost" | "trim" | "exhaust";
export type ModSlotId = CarSlotId | BoatSlotId | string;

export interface TuningKnobSpec {
  id: string;
  label: string;
  lowLabel: string;
  highLabel: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  plainTip: string;
}

export interface ModOption {
  id: string;
  slotId: ModSlotId;
  /**
   * Which part the physics should treat this as, e.g. "carbon-ceramic". Only needed when neither `id` nor
   * `visualVariant` is exactly that word. Several options may share one kind; each keeps its own weight.
   */
  kind?: PartKind;
  name: string;
  shortName: string;
  plainSummary: string;
  tradeoff: string;
  visualVariant: string;
  massDeltaLb: number;
  unsprungDeltaLb?: number;
  frontMassShare?: number;
  costEstimateUsd?: number;
}

export interface ModSlot {
  id: ModSlotId;
  group: string;
  label: string;
  plainWhatItDoes: string;
  needsCoverOpen?: boolean;
  cameraPresetId: string;
  defaultOptionId: string;
  options: readonly ModOption[];
  knobs?: readonly TuningKnobSpec[];
}

export interface BuildPreset {
  id: string;
  name: string;
  tagline: string;
  selections: Readonly<Record<string, string>>;
  tuning: Readonly<Record<string, number>>;
}

export interface CameraPreset {
  id: string;
  label: string;
  position: readonly [number, number, number];
  target: readonly [number, number, number];
  openCover?: boolean;
}

export type MeshPrimitive = "box" | "cylinder" | "sphere" | "torus" | "cone";

export interface PartMeshDesc {
  id: string;
  primitive: MeshPrimitive;
  slotId?: ModSlotId;
  /** Render only when the active option's visualVariant matches one of these (empty = always visible). */
  onlyVariants?: readonly string[];
  /** Part moves with a named animated rig group (hood, body, engine, wheels, frontCalipers, etc.). */
  rigGroup:
    | "bodyShell"
    | "cover"
    | "chassis"
    | "engineBlock"
    | "engineSwap"
    | "intakeExhaust"
    | "cooling"
    | "frontWheels"
    | "rearWheels"
    | "brakesFront"
    | "brakesRear"
    | "suspension"
    | "aero"
    | "waterHull"
    | "propeller"
    | "trimTabs";
  position: readonly [number, number, number];
  size: readonly [number, number, number];
  rotation?: readonly [number, number, number];
  color: string;
  metalness?: number;
  roughness?: number;
  transparentShell?: boolean;
  glowRole?: "turbo" | "brakeFront" | "brakeRear" | "intercooler" | "none";
  label?: string;
}

export interface EngineCutawaySpec {
  layout: "v8-90" | "i4-transverse" | "i6-longitudinal" | "marine-v8";
  cylinders: number;
  firingOrderDeg: readonly number[];
  center: readonly [number, number, number];
  rotationY?: number;
  boreScale: number;
  strokeAmp: number;
  crankRadius: number;
  hasBeltPulley: boolean;
  hasCoolingFan: boolean;
  coverHinge: readonly [number, number, number];
  coverOpenAngleDeg: number;
  coverAxis: "x" | "z";
}

export interface RigBlueprint {
  lengthM: number;
  widthM: number;
  heightM: number;
  wheelbaseM: number;
  trackM: number;
  wheelRadiusM: number;
  bodyColor: string;
  accentColor: string;
  engine: EngineCutawaySpec;
  parts: readonly PartMeshDesc[];
}

export interface CarBaseSpecs {
  kind: "car";
  drivetrain: "RWD" | "FWD" | "AWD";
  curbWeightLb: SourcedNumber;
  frontWeightPct: SourcedNumber;
  wheelbaseIn: SourcedNumber;
  cgHeightIn: SourcedNumber;
  baseHp: SourcedNumber;
  baseHpRpm: number;
  baseTorqueLbFt: SourcedNumber;
  baseTorqueRpm: number;
  redlineRpm: number;
  idleRpm: number;
  stockInduction: CarInductionKind;
  stockBrakes: BrakeKind;
  stockTires: TireKind;
  stockDiff: DiffKind;
  stockSuspension: SuspensionKind;
  stockCooling: CoolingKind;
  stockExhaust: ExhaustKind;
  stockAero: AeroKind;
  /** The factory turbo or supercharger's real peak boost. Left out: the boost slider's default, else a typical value. */
  stockBoostPsi?: number;
  /** Electronic top-speed limit, when the maker fits one. */
  speedLimiterMph?: number;
  cornerUnsprungLb: number;
  dragCdA: number;
  gearRatios: readonly number[];
  finalDrive: number;
}

export interface BoatBaseSpecs {
  kind: "boat";
  lengthFt: SourcedNumber;
  dryWeightLb: SourcedNumber;
  baseHp: SourcedNumber;
  redlineRpm: number;
  idleRpm: number;
  hullDeadriseDeg: number;
  stockProp: BoatPropKind;
  stockBoost: BoatBoostKind;
  stockTrim: BoatTrimKind;
  stockExhaust: BoatExhaustKind;
  /** Engine turns per propeller turn (typically 1.36 to 2.2). Left out: the closest real gear to suit the hull and redline. */
  driveGearRatio?: number;
  /** Share of each propeller turn lost to slip at speed, 0 to 0.5. Left out: a typical value. */
  propSlip?: number;
}

export interface ModdableItemPack {
  id: string;
  category: ModCategory;
  name: string;
  subtitle: string;
  yearLabel: string;
  plainPitch: string;
  accent: string;
  specs: CarBaseSpecs | BoatBaseSpecs;
  slots: readonly ModSlot[];
  presets: readonly BuildPreset[];
  cameraPresets: readonly CameraPreset[];
  rig: RigBlueprint;
}

export interface BuildSelections {
  slots: Record<string, string>;
  tuning: Record<string, number>;
}

export interface CauseEffectNote {
  id: string;
  slotId: ModSlotId;
  headline: string;
  plainWhy: string;
  sentiment: "gain" | "tradeoff" | "warning" | "neutral";
}

export interface DynoPoint {
  rpm: number;
  hp: number;
  torqueLbFt: number;
  boostPsi: number;
}

export interface HeatPullPoint {
  pull: number;
  iatF: number;
  whp: number;
  retainedPct: number;
}

export interface BrakeStopPoint {
  stop: number;
  rotorTempF: number;
  distanceFt: number;
  biteFactor: number;
}

export interface BumpSamplePoint {
  ms: number;
  displacementIn: number;
}

/** A selected part the physics does not recognise. The build is solved with the original part in its place. */
export interface UnknownPart {
  slotId: ModSlotId;
  partId: string;
}

export type TopSpeedLimit = "air-drag" | "gearing" | "speed-limiter";

export interface CarPhysicsReport {
  kind: "car";
  peakHp: number;
  peakHpRpm: number;
  peakTorqueLbFt: number;
  peakTorqueRpm: number;
  totalWeightLb: number;
  frontWeightPct: number;
  unsprungCornerLb: number;
  spoolLagSec: number;
  boostThresholdRpm: number;
  peakBoostPsi: number;
  parasiticLossHp: number;
  zeroToSixtySec: number;
  sixtyToZeroColdFt: number;
  sixtyToZeroHotFt: number;
  bumpSettleMs: number;
  rollDegPerG: number;
  peakCornerG: number;
  rideHeightDeltaIn: number;
  camberDeg: number;
  launchSquatDeg: number;
  frontAxleLoadShiftPct: number;
  heatPullRetentionPct: number;
  turboGlowTempF: number;
  brakePeakTempF: number;
  /** The five fields below are always filled in by evaluateCarBuild. */
  quarterMileSec?: number;
  /** Speed at the end of the quarter mile. */
  quarterMileMph?: number;
  topSpeedMph?: number;
  topSpeedLimitedBy?: TopSpeedLimit;
  unknownParts?: readonly UnknownPart[];
  dynoCurve: readonly DynoPoint[];
  heatPulls: readonly HeatPullPoint[];
  brakeStops: readonly BrakeStopPoint[];
  bumpResponse: readonly BumpSamplePoint[];
  causeNotes: readonly CauseEffectNote[];
}

export interface PlaningPoint {
  mph: number;
  dragLb: number;
  bowAngleDeg: number;
  onPlane: boolean;
}

export interface BoatPhysicsReport {
  kind: "boat";
  peakHp: number;
  totalWeightLb: number;
  holeShotZeroTo30Sec: number;
  topSpeedMph: number;
  topSpeedKnots: number;
  planingThresholdMph: number;
  peakBowRiseDeg: number;
  porpoiseAmplitudeDeg: number;
  thermalRetentionPct: number;
  propPitchIn: number;
  /** Speed at which this propeller has the engine at redline. Always filled in by evaluateBoatBuild. */
  redlineSpeedMph?: number;
  /** Always filled in by evaluateBoatBuild. */
  unknownParts?: readonly UnknownPart[];
  planingCurve: readonly PlaningPoint[];
  heatPulls: readonly HeatPullPoint[];
  causeNotes: readonly CauseEffectNote[];
}

export type WorkshopPhysicsReport = CarPhysicsReport | BoatPhysicsReport;

export interface TestBenchState {
  coverOpen: boolean;
  xrayShell: boolean;
  wetSurface: boolean;
  activeTest: "idle" | "pulls" | "stops" | "launch-bump" | "plane-run";
  throttle: number; // 0..1
  activePullIndex: number; // 1..6
  activeStopIndex: number; // 1..8
  compareStock: boolean;
}

export interface Workshop3DCanvasProps {
  pack: ModdableItemPack;
  selections: BuildSelections;
  report: WorkshopPhysicsReport;
  bench: TestBenchState;
  activeSlotId: ModSlotId | null;
  cameraPresetId: string;
  onSelectSlot: (slotId: ModSlotId) => void;
}


/** Shared shapes for /vehicles. Types only, so every file here can import them without pulling anything in. */

export type VehicleId = "f150" | "wrangler" | "civic" | "camry" | "model-y" | "mustang";
export type SpecStatus = "sourced" | "estimated";

/** One number, where it came from, and whether it was read there or is our own estimate. */
export interface Spec {
  value: number;
  unit: string;
  /** The page it was read on, or a plain sentence saying why it is an estimate. */
  source: string;
  status: SpecStatus;
  /** Where on that page: the exact row, for a big table. */
  note?: string;
}

/**
 * Drag from an official coast-down test: pounds = a + b x mph + c x mph^2.
 * It covers air and rolling drag together. `b` can be below zero: the three numbers are only a curve fit.
 */
export interface RoadLoad { a: Spec; b: Spec; c: Spec; testLb: Spec }

/** One described fact (a layout, a suspension type), marked the same way as a number. */
export interface Fact {
  text: string;
  source: string;
  status: SpecStatus;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export type DriveKind = "stepped" | "cvt" | "hybrid" | "electric";
export type DrivenWheels = "front" | "rear" | "all";
export type EngineDirection = "lengthways" | "sideways" | "none";
export type RearAxle = "solid" | "independent";

export interface Gearbox {
  id: string;
  name: string;
  /** Stepped ratios, first gear first. For a CVT: the lowest and highest ratio only. */
  ratios: readonly Spec[];
  axle: Spec;
  curbLb?: Spec;
  frontLb?: Spec;
  gcwrLb?: Spec;
  /** Trailer limit with this gearbox, where it differs from the car's. */
  towingLb?: Spec;
  roadLoad: RoadLoad;
}

export interface EngineSpec {
  name: string;
  /** Engine size. */
  litres: Spec;
  hp: Spec;
  hpRpm: Spec;
  torqueLbFt: Spec;
  /** Where the torque peak starts, and where it ends if it is a flat top. */
  torqueRpm: Spec;
  torqueRpmEnd?: Spec;
  idleRpm: Spec;
  redlineRpm: Spec;
}

export interface MotorSpec {
  name: string;
  torqueNm: Spec;
  powerKw: Spec;
  ratio: Spec;
}

export type CompareKey =
  | "chassis" | "engineDirection" | "driven" | "gearbox" | "front" | "rear" | "brakes" | "weight" | "path" | "steering";

/** Null means the figure was not confirmed: the page says so, and nothing is filled in. */
export interface SteeringSpec {
  /** Turning circle, kerb to kerb. */
  circleFt: Spec;
  /** Hand-wheel degrees for each degree of the road wheels. */
  ratio: Spec | null;
  /** Hand-wheel turns from full right to full left. */
  turns: Spec | null;
  layout: "rack" | "box";
}

export interface VehicleData {
  id: VehicleId;
  name: string;
  /** Exactly which car the numbers belong to. */
  exact: string;
  oneLine: string;
  color: string;
  kind: DriveKind;
  frame: "ladder" | "unibody";
  body: "pickup" | "boxy" | "sedan" | "crossover" | "coupe";
  engineDirection: EngineDirection;
  cylinders: 0 | 4 | 6 | 8;
  driven: DrivenWheels;
  frontAxle: RearAxle;
  rearAxle: RearAxle;
  rearSprings: "leaf" | "coil";
  engine: EngineSpec | null;
  motors: { front?: MotorSpec; rear?: MotorSpec } | null;
  /** Most the battery may take in while slowing, or null when the car cannot recover energy. */
  batteryChargeKw: Spec | null;
  gearboxes: readonly Gearbox[];
  lowRange: Spec | null;
  curbLb: Spec;
  frontShare: Spec;
  wheelbaseIn: Spec;
  trackIn: Spec;
  cgHeightIn: Spec;
  tyreDiameterIn: Spec;
  efficiency: Spec;
  rollStiffness: Spec;
  barStiffness: Spec;
  /** Weight of one brake disc at each end. */
  discLb: { front: Spec; rear: Spec };
  towingLb: Spec | null;
  gcwrLb: Spec | null;
  steering: SteeringSpec;
  compare: Record<CompareKey, Fact>;
  notes: readonly string[];
}

export interface DriveInput {
  /** 0 to 1. */
  throttle: number;
  /** 0 to 1; any braking lifts the throttle. */
  brake: number;
  /** Stepped gearboxes read the engine speed; the others read the road speed. */
  rpm: number;
  mph: number;
  gear: number;
  gearboxId: string;
  lowRange: boolean;
  /** People and cargo, lb. */
  loadLb: number;
  /** Overrides the axle ratio; only offered where the real one was not confirmed. */
  axleRatio?: number;
  /** Stepped gearboxes only: the real road speed while the clutch or converter slips, so a car can be parked with its engine running. */
  slipMph?: number;
  /** Uphill, as a road sign gives it: feet up for each 100 along. */
  gradePct?: number;
}

export interface DriveSolution {
  mph: number;
  engineRpm: number;
  engineTorqueLbFt: number;
  engineHp: number;
  ratio: number;
  wheelTorqueLbFt: number;
  /** Pull at the road after the grip limit, lbf. */
  forceLbf: number;
  gripLimitLbf: number;
  slipping: boolean;
  /** From pull or brakes alone, before drag. */
  accelG: number;
  /** Air and rolling drag at this speed, and the power it takes. */
  dragLbf: number;
  dragHp: number;
  /** The part of the car's weight that pulls it back down the hill, lbf. */
  gradeLbf: number;
  /** Power to hold this speed against drag and the hill together. */
  holdHp: number;
  /** What is left once drag and the hill have taken their share. */
  netG: number;
  frontLb: number;
  rearLb: number;
  wheelRpm: number;
  shaftRpm: number;
  sunRpm: number;
  carrierRpm: number;
  ringRpm: number;
  motorRpm: number;
  generatorKw: number;
  motorKw: number;
  /** Positive when the battery is giving power, negative when it is filling. */
  batteryKw: number;
  wheelKw: number;
  regenLbf: number;
  frictionLbf: number;
  /** Which way each arrow set runs: 1 toward the wheels, -1 back from them, 0 hidden. */
  flow: { engine: number; drive: number; battery: number };
}

export type End = "front" | "rear";
export type WheelId = "front-left" | "front-right" | "rear-left" | "rear-right";

/** What a car can do on a road where its tyres do not all grip the same. Pounds of pull at the road. */
export interface CarGrip {
  /** The most the tyres on each side can use, and both together. */
  leftLbf: number;
  rightLbf: number;
  holdLbf: number;
  /** Full throttle in the best gear, before any grip limit. */
  engineLbf: number;
  /** What really reaches the road. */
  usableLbf: number;
  hillPct: number;
  /** The wheels that let go at full throttle. */
  spinning: WheelId[];
}

/** How the 3D view turns one car's wheels while some of its tyres are on ice. */
export interface SceneGrip {
  icy: readonly WheelId[];
  spinning: WheelId[];
  wheels: Record<WheelId, number>;
  /** Speed of each differential: always the average of its two wheels. */
  ring: Record<End, number>;
  /** Added to the solved speeds, so every gear still meshes with the wheels. */
  motor: Record<End, number>;
  add: { shaftRpm: number; ringRpm: number; sunRpm: number; engineRpm: number };
}

/** Fuel or charge at one steady speed, and where it goes. Power in kW; the five parts add up to `totalKw`. */
export interface FuelUse {
  mph: number;
  /** What the engine or battery must give. */
  needKw: number;
  /** What is burnt, or drawn from the battery. */
  totalKw: number;
  rpm: number;
  gear?: number;
  /** Null for an electric car. */
  gallonsPerHour: number | null;
  /** Null for an electric car, and for any car standing still. */
  mpg: number | null;
  kwhPer100: number | null;
  /** The hybrid's engine runs only some of the time. */
  partTime: boolean;
  parts: { moving: number; climbing: number; gears: number; other: number; engine: number };
  heatKw: number;
}

/** Label figures. With no `combined` none was confirmed, and `about` says so. */
export interface OfficialUse { about: string; /** The one gearbox it was measured with, where that matters. */ gearboxId?: string; city?: Spec; highway?: Spec; combined?: Spec }

/** Half a mile with one stop, kJ at the wheels. */
export interface TownStop { motionKj: number; dragKj: number; brakesKj: number; batteryKj: number; lostKj: number; wheelsKj: number }

export type LayerId = "body" | "frame" | "power" | "driveline" | "suspension" | "brakes";

export interface SceneState {
  vehicleId: VehicleId;
  /** Which gearbox's works to show, on cars sold with two. The first one when left out. */
  gearboxId?: string;
  layers: Record<LayerId, boolean>;
  solution: DriveSolution;
  /** Height of the bump under the left rear wheel, inches. */
  bumpIn: number;
  /** A left turn, in g, and the real lean it causes in degrees. The view draws the lean larger. */
  cornerG: number;
  rollDeg: number;
  /** Brake disc temperatures, degrees F, for the tint. */
  discF: { front: number; rear: number };
  /** Heat the car must get rid of at its present steady speed, kW. Left out when it cannot hold that speed. */
  heatKw?: number;
  /** The hand wheel, from 0 (straight) to 1 (full left). Left out when straight. */
  steer?: number;
  /** Draw each car's turning circle on the road. */
  rings?: boolean;
  selectedId: string | null;
  /** Which car the selected part is on; the first car when left out. */
  selectedCar?: VehicleId;
  /** The other car while comparing, standing beside the first. */
  second?: SecondCar | null;
  /** Tyres on ice. Left out on a dry road. */
  grip?: SceneGrip | null;
  secondGrip?: SceneGrip | null;
}

export interface SecondCar {
  vehicleId: VehicleId;
  gearboxId?: string;
  solution: DriveSolution;
  rollDeg: number;
  discF: { front: number; rear: number };
  heatKw?: number;
}

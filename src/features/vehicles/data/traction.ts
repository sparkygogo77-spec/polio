/**
 * Grip on each side of the car: what is left when one tyre, or one whole side, is on ice.
 * Pure sums. Each axle is worked out from the grip of its two tyres and the differential between them.
 *
 * Traction control is not counted. The centre of a four-wheel-drive gearbox is taken as locked.
 */
import type { CarGrip, DrivenWheels, DriveSolution, End, Fact, Result, SceneGrip, VehicleData, WheelId } from "../types.ts";
import { DRY_GRIP, TEST_HILL_MPH, drivePull, emptyWeight, getGearbox, motorShare, roadLoad, type SameTestRow } from "./engineering.ts";
import { POWER_SPLIT, SOURCES } from "./vehicles.ts";

/** Tyre grip on ice. An estimate, the same for every car. */
export const ICE_GRIP = 0.1;
/** How many times more pull a limited-slip lets the gripping wheel have. An estimate. */
export const SLIP_BIAS = 2.5;
/** The most a slipping axle is drawn over road speed, wheel rpm. Only for the 3D view: an estimate. */
export const SPIN_DRAWN_RPM = 400;

export type SurfaceId = "dry" | "left" | "front-one" | "rear-one";
export const SURFACES: readonly { id: SurfaceId; label: string; icy: readonly WheelId[] }[] = [
  { id: "dry", label: "All dry", icy: [] },
  { id: "left", label: "Left side on ice", icy: ["front-left", "rear-left"] },
  { id: "front-one", label: "One front wheel", icy: ["front-left"] },
  { id: "rear-one", label: "One rear wheel", icy: ["rear-left"] },
];
export const WHEELS: readonly WheelId[] = ["front-left", "front-right", "rear-left", "rear-right"];

export type Differential = { kind: "open" } | { kind: "limited"; bias: number } | { kind: "locked" };
export interface Lockers { front: boolean; rear: boolean }
export const LOCKERS_OFF: Lockers = { front: false, rear: false };

const OPEN: Differential = { kind: "open" };
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const no = (error: string): { ok: false; error: string } => ({ ok: false, error });
const drives = (driven: DrivenWheels, end: End) => driven === "all" || driven === end;

/** What sits between the two wheels at each end. Only the Jeep has lockers to switch. */
export function differentials(v: VehicleData, lockers: Lockers): Record<End, Differential> {
  if (v.id === "wrangler") return { front: lockers.front ? { kind: "locked" } : OPEN, rear: lockers.rear ? { kind: "locked" } : OPEN };
  if (v.id === "mustang") return { front: OPEN, rear: { kind: "limited", bias: SLIP_BIAS } };
  return { front: OPEN, rear: OPEN };
}

export function differentialFact(v: VehicleData): Fact {
  if (v.id === "wrangler") return { text: "A locker at each end, open until you switch it on", source: SOURCES.jeep, status: "sourced" };
  if (v.id === "mustang") return { text: "Limited-slip rear", source: SOURCES.mustangSpecs, status: "sourced" };
  return { text: v.driven === "all" ? "Open at both ends" : "Open", source: "Estimate: the type of differential was not confirmed on a maker's page.", status: "estimated" };
}

export interface AxleGrip { share: number; left: number; right: number; spins: { left: boolean; right: boolean } }

/** One axle. `left` and `right` are what each tyre can use; `share` is their average, the axle's own grip. */
export function axleGrip(diff: Differential, left: number, right: number): Result<AxleGrip> {
  for (const g of [left, right]) if (!Number.isFinite(g) || g < 0) return no("Tyre grip must be zero or more.");
  if (diff.kind === "limited" && !(Number.isFinite(diff.bias) && diff.bias >= 1)) return no("The limited-slip bias must be 1 or more.");
  const low = Math.min(left, right), high = Math.max(left, right);
  const best = diff.kind === "locked" ? high : diff.kind === "open" ? low : Math.min(high, diff.bias * low);
  /* The better tyre holds on only when it has grip to spare. */
  const holds = diff.kind !== "locked" && high > best;
  return ok({
    share: (low + best) / 2, left: left <= right ? low : best, right: left <= right ? best : low,
    spins: { left: !holds || left < right, right: !holds || right < left },
  });
}

export interface PullInput {
  weightLb: number;
  frontShare: number;
  cgIn: number;
  wheelbaseIn: number;
  /** Grip of each axle; 0 when it is not driven. */
  front: number;
  rear: number;
  /** The most each end's own motor can give, lbf. Left out when one engine feeds the whole car. */
  cap?: Record<End, number>;
}
export interface AxlePull { lbf: number; loadLb: Record<End, number>; pull: Record<End, number> }

/** The whole car, with weight moving back as it pulls. An axle never carries less than nothing, or more than the car. */
export function tractionPull(i: PullInput): Result<AxlePull> {
  for (const [name, n] of [["Weight", i.weightLb], ["Height of the balance point", i.cgIn], ["Wheelbase", i.wheelbaseIn]] as const) {
    if (!Number.isFinite(n) || n <= 0) return no(`${name} must be more than zero.`);
  }
  if (!(i.frontShare > 0 && i.frontShare < 1)) return no("Front share must be between 0 and 1.");
  if (![i.front, i.rear].every((g) => Number.isFinite(g) && g >= 0)) return no("Tyre grip must be zero or more.");
  if (i.cap && ![i.cap.front, i.cap.rear].every((n) => Number.isFinite(n) && n >= 0)) return no("Motor pull must be zero or more.");
  const w = i.weightLb, k = i.cgIn / i.wheelbaseIn;
  const at = (lbf: number): AxlePull => {
    const front = Math.min(w, Math.max(0, w * i.frontShare - lbf * k)), rear = w - front;
    return { lbf, loadLb: { front, rear }, pull: { front: Math.min(i.cap?.front ?? Infinity, i.front * front), rear: Math.min(i.cap?.rear ?? Infinity, i.rear * rear) } };
  };
  const slope = 1 + k * (i.front - i.rear);
  let lbf = slope > 0 ? (w * (i.front * i.frontShare + i.rear * (1 - i.frontShare))) / slope : Infinity;
  /* The front has lifted: all the weight is on the back. */
  if (lbf * k > w * i.frontShare) lbf = i.rear * w;
  if (i.cap) {
    /* Each motor has its own limit, so close in on the pull that agrees with the weight it moves. */
    let low = 0, high = lbf;
    for (let n = 0; n < 60; n++) {
      const mid = (low + high) / 2, p = at(mid).pull;
      if (p.front + p.rear >= mid) low = mid; else high = mid;
    }
    lbf = low;
  }
  return ok(at(lbf));
}

interface Setup { axles: Record<End, AxleGrip>; icy: readonly WheelId[]; input: PullInput }

function setup(v: VehicleData, gearboxId: string, surface: SurfaceId, lockers: Lockers, loadLb: number): Result<Setup> {
  if (!Number.isFinite(loadLb) || loadLb < 0) return no("Load cannot be negative.");
  const icy = SURFACES.find((s) => s.id === surface)?.icy;
  if (!icy) return no("That road surface is not on the list.");
  const diffs = differentials(v, lockers);
  const grip = (id: WheelId) => (icy.includes(id) ? ICE_GRIP : DRY_GRIP);
  const front = axleGrip(diffs.front, grip("front-left"), grip("front-right"));
  if (!front.ok) return front;
  const rear = axleGrip(diffs.rear, grip("rear-left"), grip("rear-right"));
  if (!rear.ok) return rear;
  const empty = emptyWeight(v, getGearbox(v, gearboxId));
  return ok({
    icy, axles: { front: front.value, rear: rear.value },
    input: {
      weightLb: empty.lb + loadLb, frontShare: empty.frontShare, cgIn: v.cgHeightIn.value, wheelbaseIn: v.wheelbaseIn.value,
      front: drives(v.driven, "front") ? front.value.share : 0, rear: drives(v.driven, "rear") ? rear.value.share : 0,
    },
  });
}

/** Which wheels let go when each end is asked for this much. A locked centre makes both ends go together. */
function spinning(v: VehicleData, s: Setup, asked: number, share: Record<End, number> | null): Result<Record<End, boolean>> {
  if (!share) {
    const most = tractionPull(s.input);
    if (!most.ok) return most;
    const over = asked > most.value.lbf + 1e-6;
    return ok({ front: over && drives(v.driven, "front"), rear: over && drives(v.driven, "rear") });
  }
  const cap = { front: asked * share.front, rear: asked * share.rear };
  const used = tractionPull({ ...s.input, cap });
  if (!used.ok) return used;
  const over = (end: End) => cap[end] > s.input[end] * used.value.loadLb[end] + 1e-6;
  return ok({ front: over("front"), rear: over("rear") });
}

const wheelsOf = (s: Setup, ends: Record<End, boolean>): WheelId[] => WHEELS.filter((id) => {
  const [end, side] = id.split("-") as [End, "left" | "right"];
  return ends[end] && s.axles[end].spins[side];
});

export interface TractionInput { loadLb: number; mph: number; lowRange?: boolean; axleRatio?: number }

/** Everything the Grip section shows for one car, full throttle in its best gear on flat ground. */
export function carTraction(v: VehicleData, gearboxId: string, surface: SurfaceId, lockers: Lockers, i: TractionInput): Result<CarGrip> {
  if (!Number.isFinite(i.mph) || i.mph < 0) return no("Road speed cannot be negative.");
  const s = setup(v, gearboxId, surface, lockers, i.loadLb);
  if (!s.ok) return s;
  const { input, axles } = s.value;
  const hold = tractionPull(input);
  if (!hold.ok) return hold;
  const box = getGearbox(v, gearboxId);
  const drag = roadLoad(box.roadLoad, i.mph);
  if (!drag.ok) return drag;
  const engineLbf = drivePull(v, box, i.axleRatio ?? box.axle.value, i.mph, i.loadLb, i.lowRange && v.lowRange ? v.lowRange.value : 1);
  const share = motorShare(v, i.mph);
  const used = share ? tractionPull({ ...input, cap: { front: engineLbf * share.front, rear: engineLbf * share.rear } }) : hold;
  if (!used.ok) return used;
  const usableLbf = Math.min(engineLbf, used.value.lbf);
  const spins = spinning(v, s.value, engineLbf, share);
  if (!spins.ok) return spins;

  const each = (side: "left" | "right") => (["front", "rear"] as const).reduce((sum, end) => sum + (drives(v.driven, end) ? (axles[end][side] * hold.value.loadLb[end]) / 2 : 0), 0);
  /* The same sum as steepestHill: pull left after drag, and never steeper than the tyres allow. */
  const sine = Math.max(0, (usableLbf - drag.value.lbf) / input.weightLb);
  const byPull = sine >= 1 ? Infinity : Math.tan(Math.asin(sine));
  return ok({
    leftLbf: each("left"), rightLbf: each("right"), holdLbf: hold.value.lbf, engineLbf, usableLbf,
    hillPct: Math.min(byPull, hold.value.lbf / input.weightLb) * 100, spinning: wheelsOf(s.value, spins.value),
  });
}

/**
 * What the 3D view needs: which tyres are on ice, and how fast each wheel turns at the throttle in `now`.
 * Null on a dry road, so nothing there changes. The extra speed is drawn, not worked out.
 */
export function sceneGrip(v: VehicleData, gearboxId: string, surface: SurfaceId, lockers: Lockers, now: DriveSolution, loadLb: number, gradePct = 0, axleRatio?: number): Result<SceneGrip | null> {
  if (surface === "dry") return ok(null);
  if (!Number.isFinite(gradePct) || gradePct < 0) return no("Hill cannot be negative.");
  const s = setup(v, gearboxId, surface, lockers, loadLb);
  if (!s.ok) return s;
  s.value.input.weightLb *= Math.cos(Math.atan(gradePct / 100));
  const asked = now.wheelTorqueLbFt / (v.tyreDiameterIn.value / 24);
  const share = motorShare(v, now.mph);
  const spins = spinning(v, s.value, asked, share);
  if (!spins.ok) return spins;
  const hold = tractionPull(s.value.input);
  if (!hold.ok) return hold;
  const over = (end: End): number => {
    if (!spins.value[end]) return 0;
    const [want, have] = share ? [asked * share[end], s.value.input[end] * hold.value.loadLb[end]] : [asked, hold.value.lbf];
    return SPIN_DRAWN_RPM * Math.min(1, Math.max(0.1, have > 0 ? want / have - 1 : 1));
  };
  const extra = { front: over("front"), rear: over("rear") };
  const wheels = {} as Record<WheelId, number>;
  for (const end of ["front", "rear"] as const) {
    const { left, right } = s.value.axles[end].spins;
    /* The ring turns at the average of its wheels: one slipping alone has to make up all of it. */
    const each = left && right ? 1 : 2;
    wheels[`${end}-left`] = now.wheelRpm + (left ? extra[end] * each : 0);
    wheels[`${end}-right`] = now.wheelRpm + (right ? extra[end] * each : 0);
  }
  const box = getGearbox(v, gearboxId);
  const more = Math.max(extra.front, extra.rear), shaft = more * (axleRatio ?? box.axle.value);
  return ok({
    icy: s.value.icy, wheels, spinning: wheelsOf(s.value, spins.value),
    ring: { front: now.wheelRpm + extra.front, rear: now.wheelRpm + extra.rear },
    motor: { front: extra.front * (v.motors?.front?.ratio.value ?? 0), rear: extra.rear * (v.motors?.rear?.ratio.value ?? 0) },
    add: {
      shaftRpm: shaft, ringRpm: shaft, sunRpm: (-shaft * POWER_SPLIT.ringTeeth.value) / POWER_SPLIT.sunTeeth.value,
      engineRpm: v.kind === "stepped" && v.engine ? Math.max(0, Math.min(more * now.ratio, v.engine.redlineRpm.value - now.engineRpm)) : 0,
    },
  });
}

/** Two more lines for the same-test table: setting off, and the steepest hill, with the left side on ice. */
export function iceTest(v: VehicleData, gearboxId: string, lockers: Lockers, axleRatio?: number): SameTestRow[] {
  const run = (mph: number, lowRange: boolean) => carTraction(v, gearboxId, "left", lockers, { loadLb: 0, mph, lowRange, axleRatio });
  const locked = v.id !== "wrangler" ? undefined : lockers.front && lockers.rear ? "both lockers on" : lockers.front ? "front locker on" : lockers.rear ? "rear locker on" : "lockers off";
  const row = (key: "ice-pull" | "ice-hill", label: string, unit: string, digits: number, r: Result<CarGrip>, of: (g: CarGrip) => number, note?: string): SameTestRow =>
    ({ key, label, unit, digits, est: true, note, ...(r.ok ? { value: of(r.value) } : { value: null, error: r.error }) });
  return [
    row("ice-pull", "Pull with the left side on ice", "lbf", 0, run(0, false), (g) => g.usableLbf, locked),
    row("ice-hill", `Steepest hill at ${TEST_HILL_MPH} mph, left side on ice`, "%", 1, run(TEST_HILL_MPH, v.lowRange !== null), (g) => g.hillPct, locked && `low range, ${locked}`),
  ];
}

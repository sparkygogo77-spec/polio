"use client";

import * as React from "react";
import { BookOpen, CarFront, ChevronLeft, ChevronRight, GraduationCap, RotateCcw, ShieldAlert, Table2 } from "lucide-react";
import { openPage, useWorkspaceOwner } from "@/core/shell/workspacePages";
import type { RouteProps } from "@/core/types";
import { usePageDrawers } from "@/features/ocmap/pageDrawers";
import { placeTooltip } from "@/features/ocmap/stageKit";
import { openFloatPaper } from "@/features/research/float";
import {
  accelerationRun, balanceSpeed, bodyRoll, brakeStop, bumpTilt, crawlRatio, downhillHeat, driveAt, emptyWeight, enginePowerCurve, forceCurve, getGearbox, motorPowerCurve, roadLoad, sameTest, shiftPoints, solveDrive, steepestHill, towing, AIR_F, DRIVER_LB, DRY_GRIP, FIRM_STOP, KW_PER_HP,
  type SameTestRow,
} from "./data/engineering";
import { energyTest, steadyUse } from "./data/energy";
import { LineChart } from "./charts";
import { EnergySection } from "./EnergySection";
import { GearsSection } from "./GearsSection";
import { gearsTest } from "./data/gears";
import { EngineSection } from "./EngineSection";
import { enginesTest } from "./data/engines";
import { BEND_START_FT, SteeringSection } from "./SteeringSection";
import { steeringTest } from "./data/steering";
import { Est, EstMark, Row, Section } from "./ui";
import { LOCKERS_OFF, SLIP_BIAS, SURFACES, carTraction, differentialFact, iceTest, sceneGrip, type Lockers, type SurfaceId } from "./data/traction";
import { COMPARE_ROWS, POWER_SPLIT, VEHICLES, getVehicle } from "./data/vehicles";
import { LAYERS, SLOW_MOTION, SUSPENSION_TRAVEL_IN, VehiclesStage, leanDrawn, type Picked, type ViewId } from "./scene";
import type { CarGrip, DriveSolution, Fact, LayerId, SceneState, Spec, Result, SceneGrip, VehicleData, VehicleId, WheelId } from "./types";

const REPORT = "/research/us-vehicle-engineering";
/** From the rear axle back to the hitch. An estimate. */
const HITCH_BEHIND_AXLE_IN = 48;

const BUTTON = "inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/6 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/12 active:translate-y-px";
const BUTTON_ON = "inline-flex items-center gap-1.5 rounded-lg border border-sky-400/55 bg-sky-500/25 px-2.5 py-1.5 text-xs font-medium text-sky-50 transition active:translate-y-px";
const VIEW_BUTTONS: readonly { id: ViewId; label: string }[] = [
  { id: "three-quarter", label: "Corner" }, { id: "side", label: "Side" }, { id: "top", label: "Top" }, { id: "front", label: "Front" },
];

const stopWheel = (e: React.WheelEvent) => e.stopPropagation();
const whole = (n: number) => Math.round(n).toLocaleString("en-US");

function Slider({ label, value, shown, min, max, step, onChange }: { label: string; value: number; shown: string; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <label className="block py-1">
      <span className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-slate-300">{label}</span>
        <span className="font-medium tabular-nums text-sky-100">{shown}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} aria-valuetext={shown}
        onChange={(e) => onChange(Number(e.target.value))} className="mt-1 h-1.5 w-full cursor-pointer accent-sky-400" />
    </label>
  );
}

/** How far the pull chart runs: far enough to see pull and drag meet. */
const CHART_MPH = 200;

function ForceChart({ v, other, gearboxId, axleRatio, mph }: { v: VehicleData; other: VehicleData; gearboxId: string; axleRatio: number; mph: number }) {
  const [cursor, setCursor] = React.useState<number | null>(null);
  const { lines, meet } = React.useMemo(() => {
    const pull = (c: VehicleData, box: string, axle?: number) => forceCurve(c, box, axle, CHART_MPH).map((p) => [p.mph, p.lbf] as const);
    const load = getGearbox(v, gearboxId).roadLoad;
    const drag = Array.from({ length: CHART_MPH / 4 }, (_, i) => (i + 1) * 4).flatMap((at) => {
      const d = roadLoad(load, at);
      return d.ok ? [[at, d.value.lbf] as const] : [];
    });
    const balance = balanceSpeed(v, gearboxId, axleRatio);
    return {
      lines: [
        { name: v.name, color: v.color, points: pull(v, gearboxId, axleRatio) },
        { name: other.name, color: other.color, dash: true, points: pull(other, other.gearboxes[0]!.id) },
        { name: `Drag on the ${v.name}`, color: "#f8fafc", points: drag },
      ],
      meet: balance.ok ? balance.value : null,
    };
  }, [v, other, gearboxId, axleRatio]);
  return (
    <LineChart label={`Most pull at the wheels, and drag, against road speed for ${v.name} and ${other.name}`} lines={lines} xMax={CHART_MPH} xTicks={[0, 50, 100, 150, 200]}
      dots={meet ? [{ x: meet.mph, y: meet.lbf, color: "#fde047", label: "Where pull and drag meet" }] : []}
      xLabel="Road speed, mph" xUnit="mph" yLabel="Pull or drag at the road, lbf" yUnit="lbf" now={mph} cursor={cursor} onCursor={setCursor} />
  );
}

/** Speed against time, from the same steps as the "0 to 60, worked out" number. */
function SprintChart({ cars }: { cars: readonly { v: VehicleData; gearboxId: string; axleRatio?: number }[] }) {
  const [cursor, setCursor] = React.useState<number | null>(null);
  const runs = cars.map((c) => ({ v: c.v, run: accelerationRun(c.v, c.gearboxId, c.axleRatio) }));
  const good = runs.flatMap(({ v, run }) => (run.ok ? [{ v, ...run.value }] : []));
  if (!good.length) return <p className="text-xs text-amber-200">No answer for this car.</p>;
  const end = Math.ceil(Math.max(...good.map((g) => g.seconds)));
  const step = end > 8 ? 2 : 1;
  return (
    <LineChart label={`Speed against time, 0 to 60 mph, for ${good.map((g) => g.v.name).join(" and ")}`} xMax={end} xTicks={Array.from({ length: Math.floor(end / step) + 1 }, (_, i) => i * step)}
      lines={good.map((g, i) => ({ name: g.v.name, color: g.v.color, dash: i > 0, points: g.steps.map((p) => [p.seconds, p.mph] as const) }))}
      dots={good.map((g) => ({ x: g.seconds, y: 60, color: g.v.color, label: `${g.v.name}: ${g.seconds.toFixed(1)} s` }))}
      xLabel="Time, seconds" xUnit="s" yLabel="Road speed, mph" yUnit="mph" cursor={cursor} onCursor={setCursor} />
  );
}

/** Torque and power, one above the other because they need different scales. */
function DynoChart({ v, rpm, mph }: { v: VehicleData; rpm: number; mph: number }) {
  const [cursor, setCursor] = React.useState<number | null>(null);
  const e = v.engine;
  const points = React.useMemo(() => (v.engine ? enginePowerCurve(v.engine) : motorPowerCurve(v)), [v]);
  const shared = {
    xMin: e ? e.idleRpm.value : 0, xMax: e ? e.redlineRpm.value : 120,
    xTicks: e ? Array.from({ length: Math.floor(e.redlineRpm.value / 2000) }, (_, i) => (i + 1) * 2000) : [0, 30, 60, 90, 120],
    xLabel: e ? "Engine speed, rpm" : "Road speed, mph", xUnit: e ? "rpm" : "mph",
    /* An engine that is off has no place on its own chart. */
    now: e ? (rpm > 0 ? rpm : undefined) : mph, height: 138, cursor, onCursor: setCursor,
  };
  const who = e ? "Engine" : "Motors";
  return (
    <div className="space-y-2">
      <LineChart {...shared} label={`${who} torque, ${v.name}`} yLabel="Torque, lb-ft" yUnit="lb-ft"
        lines={[{ name: `${who} torque`, color: "#fdba74", points: points.map((p) => [p.at, p.lbft] as const) }]}
        dots={e ? [{ x: e.torqueRpm.value, y: e.torqueLbFt.value, color: "#fdba74", label: `Published: ${e.torqueLbFt.value} lb-ft at ${e.torqueRpm.value} rpm` }] : []} />
      <LineChart {...shared} label={`${who} power, ${v.name}`} yLabel="Power, hp" yUnit="hp"
        lines={[{ name: `${who} power`, color: "#7dd3fc", points: points.map((p) => [p.at, p.hp] as const) }]}
        dots={e ? [{ x: e.hpRpm.value, y: e.hp.value, color: "#7dd3fc", label: `Published: ${e.hp.value} hp at ${e.hpRpm.value} rpm` }] : []} />
      <p className="text-[11px] text-slate-400">
        {e ? <>Dots are published figures (<a href={e.hp.source} target="_blank" rel="noreferrer" className="underline underline-offset-2">source</a>). The line between them is our model<EstMark />. Dotted line: engine speed now.</>
          : <>The EPA rates both motors at 390 hp together. The torque and the shape of the line are our model<EstMark />. Dotted line: your speed now.</>}
        {v.kind === "hybrid" && " This is the engine alone. The motors add to it, up to 225 hp in all."}
      </p>
    </div>
  );
}

/** One line of the side-by-side table as it reads on the page. */
function testText(row: SameTestRow): string {
  if (row.value === null) return row.says ?? "no answer";
  if (row.key === "share") return `${Math.round(row.value)} / ${100 - Math.round(row.value)}`;
  if (row.key === "recovered" && row.value === 0) return "none";
  const n = row.value.toLocaleString("en-US", { minimumFractionDigits: row.digits, maximumFractionDigits: row.digits });
  return row.unit === "°" || row.unit === "%" ? `${n}${row.unit}` : `${n} ${row.unit}`;
}

const wheelNames = (ids: readonly WheelId[]) => (ids.length ? ids.map((id) => id.replace("-", " ")).join(", ") : "none");

interface GripCar { v: VehicleData; grip: Result<CarGrip>; now: Result<SceneGrip | null> }

/** Grip on each side: the road under each tyre, the Jeep's lockers, and what is left to pull with. */
function GripSection({ cars, surface, onSurface, lockers, onLockers, mph }: {
  cars: readonly GripCar[]; surface: SurfaceId; onSurface: (id: SurfaceId) => void; lockers: Lockers; onLockers: (l: Lockers) => void; mph: number;
}) {
  const icy = surface !== "dry";
  return (
    <Section title="Grip">
      <div className="mb-1.5 flex flex-wrap gap-1.5">
        {SURFACES.map((x) => <button key={x.id} type="button" aria-pressed={x.id === surface} onClick={() => onSurface(x.id)} className={x.id === surface ? BUTTON_ON : BUTTON}>{x.label}</button>)}
      </div>
      {cars.some((c) => c.v.id === "wrangler") && (
        <div className="mb-1.5 flex flex-wrap gap-1.5">
          {(["front", "rear"] as const).map((end) => (
            <button key={end} type="button" aria-pressed={lockers[end]} onClick={() => onLockers({ ...lockers, [end]: !lockers[end] })} className={lockers[end] ? BUTTON_ON : BUTTON}>Jeep {end} locker {lockers[end] ? "on" : "off"}</button>
          ))}
        </div>
      )}
      {cars.map(({ v, grip, now }) => {
        const diff = differentialFact(v);
        return (
          <div key={v.id} className="mt-2">
            <p className="text-xs font-semibold text-slate-200">{v.name}<span className="ml-1.5 font-normal text-slate-400">{diff.text}</span><Est of={diff} /></p>
            {grip.ok ? (
              <>
                <Row label="Left tyres can pull" value={`${whole(grip.value.leftLbf)} lbf`} est />
                <Row label="Right tyres can pull" value={`${whole(grip.value.rightLbf)} lbf`} est />
                <Row label="Both sides together" value={`${whole(grip.value.holdLbf)} lbf`} est />
                <Row label={`Used at ${mph.toFixed(0)} mph, full throttle`} value={`${whole(grip.value.usableLbf)} lbf`} est />
                <Row label="Steepest hill at this speed" value={`${grip.value.hillPct.toFixed(icy ? 1 : 0)}%`} est />
                <Row label="Wheels that spin at full throttle" value={wheelNames(grip.value.spinning)} est />
                {now.ok && now.value && <Row label="Wheels spinning at your throttle" value={wheelNames(now.value.spinning)} est />}
              </>
            ) : <p className="text-xs text-amber-200">{grip.error}</p>}
          </div>
        );
      })}
      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-slate-400">
        <li>Traction control is not counted. It brakes a spinning wheel so the other one can pull, which matters most on the Model Y, Civic and Camry.</li>
        {cars.some((c) => c.v.driven === "all" && c.v.kind === "stepped") && <li>The transfer case is taken as locked, so front and rear shafts turn together.</li>}
        {cars.some((c) => c.v.id === "mustang") && <li>The limited-slip lets the gripping wheel pull up to {SLIP_BIAS} times as hard as the slipping one<EstMark />.</li>}
        {icy && <li>Dry grip is 0.9 and ice is 0.1<EstMark />. Only this section, the ice lines in Compare and the turning wheels use the ice. Every other number is still for a dry road.</li>}
        {icy && <li>How much faster a spinning wheel turns is drawn, not worked out.</li>}
      </ul>
    </Section>
  );
}

function SameTest({ cars, lockers }: { cars: readonly { v: VehicleData; gearboxId: string; axleRatio?: number }[]; lockers: Lockers }) {
  const [a, b] = cars.map((c) => [...sameTest(c.v, c.gearboxId, c.axleRatio), ...iceTest(c.v, c.gearboxId, lockers, c.axleRatio), ...energyTest(c.v, c.gearboxId, c.axleRatio), ...steeringTest(c.v), ...gearsTest(c.v, c.gearboxId, c.axleRatio), ...enginesTest(c.v)]) as [SameTestRow[], SameTestRow[]];
  return (
    <Section title="Same test, both cars">
      <table className="w-full table-fixed text-left text-xs">
        <thead><tr className="text-slate-100">{cars.map(({ v, gearboxId }) => (
          <th key={v.id} className="w-1/2 py-1 pr-2 align-top">{v.name}<span className="block text-[11px] font-normal text-slate-400">{getGearbox(v, gearboxId).name}</span></th>
        ))}</tr></thead>
        <tbody>
          {a.map((row, i) => {
            const pair = [row, b[i]!];
            const most = Math.max(...pair.map((r) => r.value ?? 0));
            /* The Jeep's hill uses low range and says so in its own cell. */
            return (
              <React.Fragment key={row.key}>
                <tr className="border-t border-white/10"><th colSpan={2} className="pt-1.5 font-normal text-slate-400">{row.label.replace(", low range", "")}</th></tr>
                <tr>
                  {pair.map((r, k) => (
                    <td key={k} title={r.error} className="pb-1.5 pr-2 align-top font-medium tabular-nums text-slate-100">
                      {testText(r)}{r.est && <EstMark />}{r.label.endsWith(", low range") && <span className="ml-1 text-[11px] font-normal text-slate-400">low range</span>}{r.note && <span className="ml-1 text-[11px] font-normal text-slate-400">{r.note}</span>}
                      <span aria-hidden className="mt-0.5 block h-1 rounded-sm bg-white/8">
                        <span className="block h-full rounded-sm" style={{ width: `${most > 0 ? ((r.value ?? 0) / most) * 100 : 0}%`, background: cars[k]!.v.color, opacity: 0.7 }} />
                      </span>
                    </td>
                  ))}
                </tr>
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
      <p className="mt-1 text-[11px] text-slate-400">Both cars are empty and use the gearbox named above. A firm stop is {FIRM_STOP.brakeG} g. The bars only show the size of each number: longer is not better. For weight front / rear the bar is the front share.</p>
    </Section>
  );
}

/** Starting sliders for a car: a gentle pull at a speed where its layout shows. */
function startDrive(v: VehicleData) {
  const box = v.gearboxes[0]!;
  return {
    gearboxId: box.id, gear: 1, rpm: v.engine ? Math.min(2500, v.engine.torqueRpm.value) : 0, mph: 30, throttle: 0.5, brake: 0,
    loadLb: 200, lowRange: false, axleRatio: box.axle.value, gradePct: 0,
  };
}

/** Starting sliders for the brake sum: one firm stop from 60 mph. */
const ownDiscs = (v: VehicleData) => ({ frontDiscLb: v.discLb.front.value, rearDiscLb: v.discLb.rear.value });
const startBrakes = (v: VehicleData) => ({ ...FIRM_STOP as { mph: number; brakeG: number }, stops: 1, ...ownDiscs(v) });
const degrees = (f: number) => `${whole(f)} °F (${whole((f - 32) / 1.8)} °C)`;

const START = VEHICLES[0]!;

export function VehiclesPage(_props: RouteProps) {
  useWorkspaceOwner("VEHICLES 3D", "US Vehicles 3D");
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const hostRef = React.useRef<HTMLDivElement | null>(null);
  const tipRef = React.useRef<HTMLDivElement | null>(null);
  const stageRef = React.useRef<VehiclesStage | null>(null);

  const [vehicleId, setVehicleId] = React.useState<VehicleId>(START.id);
  const [otherId, setOtherId] = React.useState<VehicleId>("model-y");
  const [comparing, setComparing] = React.useState(false);
  const [drive, setDrive] = React.useState(() => startDrive(START));
  const [layers, setLayers] = React.useState<Record<LayerId, boolean>>({ body: true, frame: true, power: true, driveline: true, suspension: true, brakes: true });
  const [brakes, setBrakes] = React.useState(() => startBrakes(START));
  const [bumpIn, setBumpIn] = React.useState(0);
  const [cornerG, setCornerG] = React.useState(0);
  const [barOn, setBarOn] = React.useState(true);
  const [steer, setSteer] = React.useState(0);
  const [bendFt, setBendFt] = React.useState(BEND_START_FT);
  const [rings, setRings] = React.useState(false);
  const [surface, setSurface] = React.useState<SurfaceId>("dry");
  const [lockers, setLockers] = React.useState<Lockers>(LOCKERS_OFF);
  const [trailerLb, setTrailerLb] = React.useState(3000);
  const [tonguePct, setTonguePct] = React.useState(12);
  const [gcwr, setGcwr] = React.useState(START.gcwrLb?.value ?? 10000);
  const [selectedPart, setSelectedPart] = React.useState<Picked | null>(null);
  const [hover, setHover] = React.useState<(Picked & { x: number; y: number }) | null>(null);
  const [stageDown, setStageDown] = React.useState<null | "lost" | "none">(null);
  const [stageKey, setStageKey] = React.useState(0);
  const { leftOpen, rightOpen, setLeftOpen, setRightOpen } = usePageDrawers(rootRef, { left: true, right: true });

  const v = getVehicle(vehicleId)!;
  const other = getVehicle(otherId)!;
  const box = getGearbox(v, drive.gearboxId);
  const weight = emptyWeight(v, box);
  const set = (patch: Partial<typeof drive>) => setDrive((d) => ({ ...d, ...patch }));

  const pickCar = (id: VehicleId) => {
    if (id === vehicleId) return;
    const next = getVehicle(id)!;
    if (id === otherId) setOtherId(vehicleId);
    setVehicleId(id);
    setDrive(startDrive(next));
    setBrakes(startBrakes(next));
    setGcwr(next.gearboxes[0]!.gcwrLb?.value ?? next.gcwrLb?.value ?? 10000);
    setSelectedPart(null);
    setHover(null);
    setBarOn(true);
    setSteer(0);
    setBendFt(BEND_START_FT);
  };
  const pickGearbox = (id: string) => {
    const next = getGearbox(v, id);
    set({ gearboxId: id, gear: 1, axleRatio: next.axle.value });
    /* The works inside the box change with it, so a picked piece of the old box is let go. */
    setSelectedPart((p) => (p?.id.endsWith("-gears") ? null : p));
    setGcwr(next.gcwrLb?.value ?? v.gcwrLb?.value ?? 10000);
  };

  const solved = React.useMemo(() => solveDrive(v, drive), [v, drive]);
  const lastGood = React.useRef<DriveSolution | null>(null);
  if (solved.ok) lastGood.current = solved.value;
  const s = lastGood.current!;

  const run = React.useMemo(() => ({
    sixty: accelerationRun(v, drive.gearboxId, drive.axleRatio),
    balance: balanceSpeed(v, drive.gearboxId, drive.axleRatio),
  }), [v, drive.gearboxId, drive.axleRatio]);

  /* The 3D view reads this ref every frame, so moving a slider never rebuilds it. */
  const roll = bodyRoll(weight.lb + drive.loadLb, cornerG, v.cgHeightIn.value, v.rollStiffness.value, v.barStiffness.value, barOn);
  const stop = React.useMemo(() => brakeStop(v, { ...brakes, gearboxId: drive.gearboxId, loadLb: drive.loadLb }), [v, brakes, drive.gearboxId, drive.loadLb]);
  /* The second car: same road speed, throttle, brake, load, hill and bend, with its own gearbox, springs and discs. */
  const beside = React.useMemo(() => {
    if (!comparing) return null;
    const gearboxId = other.gearboxes[0]!.id;
    const now = driveAt(other, gearboxId, s.mph, drive.throttle, drive.loadLb, { brake: drive.brake, gradePct: drive.gradePct });
    const rest = now.ok ? now : driveAt(other, gearboxId, 0, 0, drive.loadLb);
    const heat = brakeStop(other, { ...brakes, ...ownDiscs(other), gearboxId, loadLb: drive.loadLb });
    const lean = bodyRoll(emptyWeight(other, other.gearboxes[0]!).lb + drive.loadLb, cornerG, other.cgHeightIn.value, other.rollStiffness.value, other.barStiffness.value, barOn);
    if (!rest.ok) return null;
    return {
      error: now.ok ? null : now.error, gear: rest.value.gear, solution: rest.value,
      car: {
        vehicleId: other.id, gearboxId, solution: rest.value, rollDeg: lean.ok ? lean.value : 0,
        discF: heat.ok ? { front: heat.value.frontF, rear: heat.value.rearF } : { front: AIR_F, rear: AIR_F },
      },
    };
  }, [comparing, other, s.mph, drive.throttle, drive.loadLb, drive.brake, drive.gradePct, brakes, cornerG, barOn]);
  /* Grip on each side, for each car on show. */
  const gripCars = React.useMemo(() => {
    const of = (c: VehicleData, gearboxId: string, now: DriveSolution, lowRange: boolean, axleRatio?: number): GripCar => ({
      v: c, grip: carTraction(c, gearboxId, surface, lockers, { loadLb: drive.loadLb, mph: s.mph, lowRange, axleRatio }),
      now: sceneGrip(c, gearboxId, surface, lockers, now, drive.loadLb, drive.gradePct, axleRatio),
    });
    const list = [of(v, drive.gearboxId, s, drive.lowRange, drive.axleRatio)];
    if (beside) list.push(of(other, other.gearboxes[0]!.id, beside.solution, false));
    return list;
  }, [v, other, s, beside, surface, lockers, drive.gearboxId, drive.lowRange, drive.axleRatio, drive.loadLb, drive.gradePct]);
  const gripOf = (i: number) => { const now = gripCars[i]?.now; return now?.ok ? now.value : null; };
  /* Fuel and heat at the present speed and hill, for each car on show. The radiators take their colour from it. */
  const energyCars = React.useMemo(() => {
    const of = (c: VehicleData, gearboxId: string, mph: number, axleRatio?: number) => ({
      v: c, gearboxId, axleRatio, use: steadyUse(c, { gearboxId, mph, gradePct: drive.gradePct, loadLb: drive.loadLb, axleRatio }),
    });
    const list = [of(v, drive.gearboxId, s.mph, drive.axleRatio)];
    if (beside) list.push(of(other, other.gearboxes[0]!.id, beside.solution.mph));
    return list;
  }, [v, other, s.mph, beside, drive.gearboxId, drive.axleRatio, drive.gradePct, drive.loadLb]);
  const heatOf = (i: number) => { const use = energyCars[i]?.use; return use?.ok ? use.value.heatKw : undefined; };
  /* A part on a car that has left the view is no longer picked. */
  const onShow = (p: Picked | null) => (p && (p.vehicleId === vehicleId || p.vehicleId === beside?.car.vehicleId) ? p : null);
  const picked = onShow(selectedPart);
  const sceneState: SceneState = {
    vehicleId, gearboxId: box.id, layers, solution: s, bumpIn, cornerG, steer, rings, rollDeg: roll.ok ? roll.value : 0,
    selectedId: picked?.id ?? null, selectedCar: picked?.vehicleId, heatKw: heatOf(0), second: beside?.car ?? null, secondGrip: gripOf(1), grip: gripOf(0),
    discF: stop.ok ? { front: stop.value.frontF, rear: stop.value.rearF } : { front: AIR_F, rear: AIR_F },
  };
  if (sceneState.second) sceneState.second = { ...sceneState.second, heatKw: heatOf(1) };
  const stateRef = React.useRef(sceneState);
  stateRef.current = sceneState;

  const namesRef = React.useRef<VehiclesStage["names"]>([]);
  React.useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let stage: VehiclesStage;
    try {
      stage = new VehiclesStage(host, {
        onSelect: setSelectedPart,
        onHover: setHover,
        onContextLost: (lost) => setStageDown(lost ? "lost" : null),
      }, stateRef.current);
    } catch {
      host.replaceChildren();
      setStageDown("none");
      return;
    }
    setStageDown(null);
    stageRef.current = stage;
    stage.names = namesRef.current;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      if (host.clientWidth > 0) stage.renderFrame(stateRef.current, dt);
    };
    const onVisible = () => {
      cancelAnimationFrame(raf);
      if (document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    document.addEventListener("visibilitychange", onVisible);
    onVisible();
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      cancelAnimationFrame(raf);
      stageRef.current = null;
      stage.dispose();
    };
  }, [stageKey]);

  React.useLayoutEffect(() => {
    const tip = tipRef.current, host = hostRef.current;
    if (!hover || !tip || !host) return;
    const at = placeTooltip(hover, { width: tip.offsetWidth, height: tip.offsetHeight }, { width: host.clientWidth, height: host.clientHeight });
    tip.style.transform = `translate(${at.left}px, ${at.top}px)`;
  }, [hover]);

  /* The stage moves these two names itself, every frame. */
  const nameA = React.useRef<HTMLDivElement | null>(null), nameB = React.useRef<HTMLDivElement | null>(null);
  const besideId = beside?.car.vehicleId ?? null;
  React.useLayoutEffect(() => {
    namesRef.current = besideId && nameA.current && nameB.current ? [{ vehicleId, el: nameA.current }, { vehicleId: besideId, el: nameB.current }] : [];
    if (stageRef.current) stageRef.current.names = namesRef.current;
  });

  const stage = stageRef.current;
  const partInfo = (p: Picked | null) => (p ? stage?.partInfo(p.vehicleId, p.id) ?? null : null);
  const selected = partInfo(picked);
  const hovered = partInfo(onShow(hover));
  const pickedCar = picked && picked.vehicleId !== vehicleId ? other : v;
  const carName = (p: Picked) => (besideId ? `, ${getVehicle(p.vehicleId)!.name}` : "");

  const lowRatio = drive.lowRange && v.lowRange ? v.lowRange.value : 1;
  const crawl = v.kind === "stepped" ? crawlRatio(box.ratios[0]!.value, v.lowRange?.value ?? 1, drive.axleRatio) : null;
  const shifts = v.kind === "stepped" && v.engine ? shiftPoints(v.engine, box.ratios.map((r) => r.value)) : null;
  const shiftAt = shifts?.ok ? shifts.value[drive.gear - 1] : undefined;
  const tilt = bumpTilt(v.rearAxle, bumpIn, v.trackIn.value, SUSPENSION_TRAVEL_IN);
  const tow = v.gcwrLb ? towing({
    truckLb: weight.lb, frontShare: weight.frontShare, cargoLb: drive.loadLb, trailerLb, tongueShare: tonguePct / 100,
    wheelbaseIn: v.wheelbaseIn.value, hitchBehindAxleIn: HITCH_BEHIND_AXLE_IN, gcwrLb: gcwr,
  }) : null;
  const hilly = drive.gradePct > 0;
  const steepest = steepestHill(v, box.id, s.mph, drive.loadLb, drive.lowRange, drive.axleRatio);
  const downhill = hilly ? downhillHeat(v, { gearboxId: box.id, loadLb: drive.loadLb, mph: s.mph, gradePct: drive.gradePct, frontDiscLb: brakes.frontDiscLb }) : null;
  const dragEst = box.roadLoad.a.status === "estimated";
  const towLimit = box.towingLb ?? v.towingLb;
  const speedLabel = () => {
    const taken = hilly ? "drag and hill" : "drag";
    if (s.netG >= 0) return `Speeding up, after ${taken}`;
    if (!hilly || drive.brake > 0) return `Slowing, with ${taken}`;
    if (s.mph === 0) return "Rolling back";
    const flatOut = drive.throttle < 1 ? solveDrive(v, { ...drive, throttle: 1 }) : null;
    if (flatOut?.ok && flatOut.value.netG >= 0) return "Slowing: needs more throttle";
    return v.kind === "stepped" ? "Slowing: this gear is not enough" : "Slowing: full pull is not enough";
  };
  const canRecover = v.batteryChargeKw !== null;

  const specs: { label: string; spec: Spec; shown?: string }[] = [
    ...(v.engine ? [
      { label: "Engine size", spec: v.engine.litres },
      { label: `Power at ${whole(v.engine.hpRpm.value)} rpm`, spec: v.engine.hp },
      { label: `Torque at ${whole(v.engine.torqueRpm.value)} rpm`, spec: v.engine.torqueLbFt },
    ] : []),
    ...[v.motors?.front, v.motors?.rear].flatMap((m) => (m ? [{ label: `${m.name}, torque`, spec: m.torqueNm }, { label: `${m.name}, power`, spec: m.powerKw }] : [])),
    { label: "Axle or final ratio", spec: box.axle },
    { label: "Empty weight", spec: box.curbLb ?? v.curbLb },
    { label: "Weight on the front", spec: v.frontShare, shown: `${(weight.frontShare * 100).toFixed(1)}%` },
    { label: "Wheelbase", spec: v.wheelbaseIn },
    { label: "Tyre height", spec: v.tyreDiameterIn },
    { label: "Height of the balance point", spec: v.cgHeightIn },
    ...(towLimit ? [{ label: "Most it may tow, right setup", spec: towLimit }] : []),
    { label: "Drag test: steady part (A)", spec: box.roadLoad.a },
    { label: "Drag test: grows with speed (B)", spec: box.roadLoad.b },
    { label: "Drag test: grows with speed squared (C)", spec: box.roadLoad.c },
    { label: "Drag test: weight used", spec: box.roadLoad.testLb },
  ];

  return (
    <div ref={rootRef} data-vehicles-page className="relative flex h-full w-full overflow-hidden bg-[#07101f] text-slate-100">
      {leftOpen && (
        <aside onWheel={stopWheel} data-vehicles-controls className="z-20 flex w-[290px] max-w-[80%] shrink-0 flex-col overflow-y-auto border-r border-white/10 bg-[#0b1322]">
          <header className="flex items-center justify-between gap-2 px-3.5 py-3">
            <h1 className="flex items-center gap-2 text-sm font-semibold"><CarFront className="h-4 w-4 text-sky-300" />US Vehicles 3D</h1>
            <button type="button" aria-label="Close the controls" onClick={() => setLeftOpen(false)} className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"><ChevronLeft className="h-4 w-4" /></button>
          </header>
          <div className="grid grid-cols-2 gap-1.5 px-3.5 pb-3">
            {VEHICLES.map((c) => (
              <button key={c.id} type="button" aria-pressed={c.id === vehicleId} onClick={() => pickCar(c.id)} className={`${c.id === vehicleId ? BUTTON_ON : BUTTON} min-w-0 text-left`}>
                <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: c.color }} />
                <span className="min-w-0">{c.name}</span>
              </button>
            ))}
          </div>

          <Section title="Drive it">
            {v.gearboxes.length > 1 && (
              <div className="mb-1.5 flex flex-wrap gap-1.5">
                {v.gearboxes.map((g) => <button key={g.id} type="button" aria-pressed={g.id === box.id} onClick={() => pickGearbox(g.id)} className={g.id === box.id ? BUTTON_ON : BUTTON}>{g.name}</button>)}
              </div>
            )}
            <Slider label="Throttle" value={drive.throttle * 100} shown={drive.brake > 0 ? "off while braking" : `${Math.round(drive.throttle * 100)}%`} min={0} max={100} step={1} onChange={(n) => set({ throttle: n / 100 })} />
            {v.kind === "stepped" && v.engine ? (
              <>
                <Slider label="Engine speed" value={drive.rpm} shown={`${whole(drive.rpm)} rpm`} min={v.engine.idleRpm.value} max={v.engine.redlineRpm.value} step={50} onChange={(rpm) => set({ rpm })} />
                <Slider label="Gear" value={drive.gear} shown={`${drive.gear} of ${box.ratios.length} (${box.ratios[drive.gear - 1]!.value}:1)`} min={1} max={box.ratios.length} step={1} onChange={(gear) => set({ gear })} />
              </>
            ) : (
              <Slider label="Road speed" value={drive.mph} shown={`${drive.mph} mph`} min={0} max={100} step={1} onChange={(mph) => set({ mph })} />
            )}
            <Slider label="Brake" value={drive.brake * 100} shown={`${Math.round(drive.brake * 100)}%`} min={0} max={100} step={1} onChange={(n) => set({ brake: n / 100 })} />
            <Slider label="People and cargo" value={drive.loadLb} shown={`${whole(drive.loadLb)} lb`} min={0} max={1200} step={50} onChange={(loadLb) => set({ loadLb })} />
            <Slider label="Hill, going up" value={drive.gradePct} shown={`${drive.gradePct}%`} min={0} max={30} step={1} onChange={(gradePct) => set({ gradePct })} />
            {hilly && <p className="text-[11px] text-slate-400">Hill is in the numbers only. A {drive.gradePct}% hill climbs {drive.gradePct} ft in every 100.</p>}
            {v.lowRange && <button type="button" aria-pressed={drive.lowRange} onClick={() => set({ lowRange: !drive.lowRange })} className={`mt-1 ${drive.lowRange ? BUTTON_ON : BUTTON}`}>Low range {v.lowRange.value}:1</button>}
            {v.id === "f150" && (
              <>
                <Slider label="Axle ratio (your input)" value={drive.axleRatio} shown={`${drive.axleRatio.toFixed(2)}:1`} min={3} max={4.5} step={0.01} onChange={(axleRatio) => set({ axleRatio })} />
                <p className="text-[11px] text-slate-400">Not confirmed for this exact truck, so set it from the real one.</p>
              </>
            )}
          </Section>

          <Section title="Show">
            <div className="flex flex-wrap gap-1.5">
              {LAYERS.map((l) => <button key={l.id} type="button" aria-pressed={layers[l.id]} onClick={() => setLayers((o) => ({ ...o, [l.id]: !o[l.id] }))} className={layers[l.id] ? BUTTON_ON : BUTTON}>{l.label}</button>)}
            </div>
          </Section>

          <Section title="Suspension">
            <Slider label="Bump under the left rear wheel" value={bumpIn} shown={`${bumpIn} in`} min={0} max={10} step={0.5} onChange={setBumpIn} />
            {tilt.ok && (
              <>
                <Row label="Left rear wheel leans" value={`${tilt.value.hitWheelDeg.toFixed(1)}°`} est />
                <Row label="Right rear wheel leans" value={`${tilt.value.otherWheelDeg.toFixed(1)}°`} est />
                {tilt.value.atLimit && <p className="text-[11px] text-amber-200">Out of travel at {SUSPENSION_TRAVEL_IN} in (est.). The body would lift next.</p>}
              </>
            )}
            <Slider label="Cornering" value={cornerG} shown={`${cornerG.toFixed(2)} g`} min={0} max={0.8} step={0.05} onChange={setCornerG} />
            <p className="-mt-0.5 mb-1.5 text-[11px] text-slate-400">{roll.ok && roll.value > 0.05 ? `A left turn. Lean drawn ${(leanDrawn(roll.value) / roll.value).toFixed(1)}x.` : "Slide it to lean the body in a left turn."}</p>
            <button type="button" aria-pressed={barOn} onClick={() => setBarOn((b) => !b)} className={barOn ? BUTTON_ON : BUTTON}>Sway bar {barOn ? "connected" : "unhooked"}</button>
            {roll.ok && <Row label="Body leans" value={`${roll.value.toFixed(1)}°`} est />}
            {v.id !== "wrangler" && !barOn && <p className="text-[11px] text-slate-400">Only the Rubicon can do this with a switch. Here it shows what the bar is for.</p>}
          </Section>
        </aside>
      )}

      <main className="relative h-full min-w-0 flex-1 overflow-hidden">
        <div ref={hostRef} data-vehicles-canvas className="absolute inset-0" />
        {besideId && (
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden text-xs font-medium">
            {([[nameA, v], [nameB, other]] as const).map(([ref, c], i) => (
              <div key={i} ref={ref} style={{ visibility: "hidden", borderColor: c.color }} className="absolute left-0 top-0 whitespace-nowrap rounded border bg-[#0b1322]/85 px-1.5 py-0.5">{c.name}</div>
            ))}
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-2 top-2 z-10 flex flex-wrap items-start justify-center gap-1.5 [&>*]:pointer-events-auto">
          {!leftOpen && <button type="button" onClick={() => setLeftOpen(true)} className={`${BUTTON} bg-[#0b1322]`}><ChevronRight className="h-3.5 w-3.5" />Controls</button>}
          {VIEW_BUTTONS.map((b) => <button key={b.id} type="button" onClick={() => stageRef.current?.showView(b.id)} className={`${BUTTON} bg-[#0b1322]`}>{b.label}</button>)}
          <button type="button" title="Restart 3D view" onClick={() => setStageKey((k) => k + 1)} className={`${BUTTON} bg-[#0b1322]`}><RotateCcw className="h-3.5 w-3.5" />Restart 3D view</button>
          {!rightOpen && <button type="button" onClick={() => setRightOpen(true)} className={`${BUTTON} bg-[#0b1322]`}>Readings<ChevronLeft className="h-3.5 w-3.5" /></button>}
        </div>

        {hover && hovered && (
          <div ref={tipRef} className="pointer-events-none absolute left-0 top-0 z-20 rounded-md border border-white/15 bg-[#0b1322] px-2 py-1 text-xs">{hovered.name}{carName(hover)}</div>
        )}

        <div className="pointer-events-none absolute inset-x-2 bottom-2 z-10 flex justify-center">
          <div onWheel={stopWheel} className="pointer-events-auto max-w-[520px] rounded-xl border border-white/10 bg-[#0b1322]/95 px-3 py-2 text-xs">
            {selected ? (
              <>
                <p className="flex items-center justify-between gap-3 font-semibold text-sky-100"><span>{selected.name}<span className="font-normal text-slate-300">{carName(picked!)}</span></span><button type="button" onClick={() => setSelectedPart(null)} className="font-normal text-slate-400 hover:text-white">Close</button></p>
                <p className="text-slate-300">{selected.job}</p>
                <PartSpecs v={pickedCar} kind={selected.kind} id={selected.id} gears={pickedCar === v ? box.name : other.gearboxes[0]!.name} />
              </>
            ) : (
              <>
                <p className="font-semibold">{besideId ? `${v.name} and ${other.name}, side by side at true scale` : v.exact}</p>
                <p className="text-slate-300">{besideId ? "The bump, cornering, steering, brake and throttle sliders act on both." : v.oneLine} Click a part to see what it does.</p>
              </>
            )}
            <p className="text-[11px] text-slate-400">Turning is shown {SLOW_MOTION} times slower than life. Shapes are simplified.</p>
          </div>
        </div>

        {stageDown && (
          <div role="alert" className="absolute inset-0 z-10 grid place-items-center bg-[#07101f]/90 p-6 text-center text-sm">
            <div className="space-y-3">
              <ShieldAlert className="mx-auto h-6 w-6 text-amber-300" />
              <p>{stageDown === "lost" ? "The 3D view stopped. The numbers still work." : "This browser could not start the 3D view. The numbers still work."}</p>
              <button type="button" onClick={() => setStageKey((k) => k + 1)} className={BUTTON}>Restart 3D view</button>
            </div>
          </div>
        )}
      </main>

      {rightOpen && (
        <aside onWheel={stopWheel} data-vehicles-readings className={`z-20 flex max-w-[85%] shrink-0 flex-col overflow-y-auto border-l border-white/10 bg-[#0b1322] ${comparing ? "w-[440px]" : "w-[320px]"}`}>
          <header className="flex flex-wrap items-center gap-1.5 px-3.5 py-3">
            <button type="button" aria-pressed={!comparing} onClick={() => setComparing(false)} className={comparing ? BUTTON : BUTTON_ON}>Readings</button>
            <button type="button" aria-pressed={comparing} onClick={() => setComparing(true)} className={comparing ? BUTTON_ON : BUTTON}><Table2 className="h-3.5 w-3.5" />Compare</button>
            <button type="button" aria-label="Close this panel" onClick={() => setRightOpen(false)} className="ml-auto rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"><ChevronRight className="h-4 w-4" /></button>
          </header>

          <div className="flex items-center gap-2 px-3.5 pb-3 text-xs">
            <label className="flex min-w-0 items-center gap-2 text-slate-300">Compare with
              <select value={otherId} onChange={(e) => setOtherId(e.target.value as VehicleId)} className="min-w-0 rounded-md border border-white/15 bg-[#111c30] px-2 py-1 text-slate-100">
                {VEHICLES.filter((c) => c.id !== vehicleId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          </div>

          <GripSection cars={gripCars} surface={surface} onSurface={setSurface} lockers={lockers} onLockers={setLockers} mph={s.mph} />

          {comparing ? (
            <>
            {beside && (
              <Section title={`Both at ${s.mph.toFixed(0)} mph`}>
                {beside.error
                  ? <p role="alert" className="text-xs text-amber-200">{beside.error} It is shown at rest.</p>
                  : (
                    <>
                      <Row label={other.name} value={[other.kind === "stepped" ? `gear ${beside.gear}` : null, other.engine ? (beside.solution.engineRpm > 0 ? `engine ${whole(beside.solution.engineRpm)} rpm` : "engine off") : `motors ${whole(beside.solution.motorRpm)} rpm`].filter(Boolean).join(", ")} est />
                      <Row label={v.name} value={[v.kind === "stepped" ? `gear ${drive.gear}` : null, v.engine ? (s.engineRpm > 0 ? `engine ${whole(s.engineRpm)} rpm` : "engine off") : `motors ${whole(s.motorRpm)} rpm`].filter(Boolean).join(", ")} est={v.kind !== "stepped"} />
                      {other.kind === "stepped" && <p className="text-[11px] text-slate-400">The page picks the {other.name}&apos;s gear: the highest that keeps its engine at 1,500 rpm or more, or first.</p>}
                    </>
                  )}
              </Section>
            )}
            <Section title="Architecture compare">
              <table className="w-full table-fixed text-left text-xs">
                <thead><tr className="text-slate-100"><th className="w-1/2 py-1 pr-2">{v.name}</th><th className="py-1">{other.name}</th></tr></thead>
                <tbody>
                  {COMPARE_ROWS.map((row) => {
                    const a = v.compare[row.key], b = other.compare[row.key];
                    const differs = a.text !== b.text;
                    return (
                      <React.Fragment key={row.key}>
                        <tr className="border-t border-white/10"><th colSpan={2} className="pt-2 font-semibold text-slate-300">{row.label}{differs ? <span className="ml-1.5 rounded bg-sky-400/20 px-1 text-[11px] font-medium text-sky-100">different</span> : <span className="ml-1.5 text-[11px] font-normal text-slate-400">same</span>}</th></tr>
                        <tr className={differs ? "bg-sky-400/8 align-top" : "align-top"}><td className="py-1 pr-2">{a.text}<Est of={a} /></td><td className="py-1">{b.text}<Est of={b} /></td></tr>
                        <tr><td colSpan={2} className="pb-2 text-[11px] text-slate-400">{row.why}</td></tr>
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </Section>
            <SameTest cars={[{ v, gearboxId: box.id, axleRatio: drive.axleRatio }, { v: other, gearboxId: other.gearboxes[0]!.id }]} lockers={lockers} />
            </>
          ) : (
            <Section title="Right now">
              {!solved.ok && <p role="alert" className="mb-1 text-xs text-amber-200">{solved.error}</p>}
              <Row label="Road speed" value={`${s.mph.toFixed(1)} mph`} est={v.kind === "stepped" && (v.tyreDiameterIn.status === "estimated" || box.axle.status === "estimated")} />
              {v.engine && <Row label="Engine" value={s.engineRpm > 0 ? `${whole(s.engineRpm)} rpm, ${whole(s.engineTorqueLbFt)} lb-ft` : "off"} est={v.kind !== "stepped"} />}
              {v.engine && s.engineRpm > 0 && <Row label="Engine power" value={`${whole(s.engineHp)} hp`} est={v.kind !== "stepped"} />}
              {v.kind !== "hybrid" && v.kind !== "electric" && <Row label="Engine turns per wheel turn" value={`${s.ratio.toFixed(2)}`} est={box.axle.status === "estimated"} />}
              <Row label="Torque at the wheels" value={`${whole(s.wheelTorqueLbFt)} lb-ft`} est />
              <Row label="Pull at the road" value={`${whole(s.forceLbf)} lbf`} est />
              <Row label="Most the tyres can hold" value={`${whole(s.gripLimitLbf)} lbf`} est />
              {s.slipping && <p className="text-[11px] text-amber-200">The wheels would spin: the pull is cut to what the tyres can hold.</p>}
              <Row label={speedLabel()} value={`${Math.abs(s.netG).toFixed(2)} g`} est />
              <Row label="Air and rolling drag" value={`${whole(s.dragLbf)} lbf`} est={dragEst} />
              {hilly && <Row label="Hill pulls back with" value={`${whole(s.gradeLbf)} lbf`} est={(box.curbLb ?? v.curbLb).status === "estimated"} />}
              <Row label={hilly ? "Power to hold this speed on the hill" : "Power to hold this speed"} value={`${s.holdHp.toFixed(1)} hp`} est={dragEst || (hilly && (box.curbLb ?? v.curbLb).status === "estimated")} />
              {steepest.ok && <Row label="Steepest hill at this speed, best gear" value={`${steepest.value.percent.toFixed(0)}%${steepest.value.heldBy === "grip" ? ", held by grip" : ""}`} est />}
              <Row label="Weight on front / rear" value={`${whole(s.frontLb)} / ${whole(s.rearLb)} lb`} est />
              {shiftAt !== undefined && drive.gear < box.ratios.length && <Row label={`Best change up from gear ${drive.gear}`} value={`${whole(shiftAt)} rpm`} est />}
              {crawl?.ok && v.lowRange && <Row label="Crawl ratio, first gear in low range" value={`${crawl.value.toFixed(1)}:1`} />}
              {lowRatio > 1 && <p className="text-[11px] text-slate-400">Low range is on: four times the pull at a quarter of the speed.</p>}
              {run.sixty.ok && <Row label="0 to 60, worked out" value={`${run.sixty.value.seconds.toFixed(1)} s`} est />}
              {run.balance.ok
                ? <Row label="Where pull and drag meet" value={`${whole(run.balance.value.mph)} mph`} est />
                : <p className="text-[11px] text-slate-400">{run.balance.error}</p>}
              <p className="mt-1 text-[11px] text-slate-400">0 to 60 has a {DRIVER_LB} lb driver, no pauses to change gear and no launch tricks. Real cars are held below the meeting speed by a limiter or their tyres.</p>
              {dragEst && <p className="text-[11px] text-slate-400">Drag was measured on another Wrangler. A Rubicon likely drags more.</p>}
            </Section>
          )}

          {!comparing && v.kind === "hybrid" && (
            <Section title="Power split">
              <Row label="Sun gear (generator)" value={`${whole(s.sunRpm)} rpm`} est />
              <Row label="Planet carrier (engine)" value={`${whole(s.carrierRpm)} rpm`} est />
              <Row label="Ring gear (wheels)" value={`${whole(s.ringRpm)} rpm`} est />
              <Row label="Engine gives" value={`${(s.engineHp * KW_PER_HP).toFixed(1)} kW`} est />
              <Row label={s.batteryKw < 0 ? "Battery takes in" : "Battery gives"} value={`${Math.abs(s.batteryKw).toFixed(1)} kW`} est />
              <Row label={s.generatorKw < 0 ? "Generator uses" : "Generator makes"} value={`${Math.abs(s.generatorKw).toFixed(1)} kW`} est />
              <Row label={s.motorKw < 0 ? "Drive motor recovers" : "Drive motor uses"} value={`${Math.abs(s.motorKw).toFixed(1)} kW`} est />
              <p className="mt-1 text-[11px] text-slate-400">{POWER_SPLIT.note} Losses are left out.</p>
            </Section>
          )}

          {!comparing && drive.brake > 0 && (
            <Section title="Braking">
              {canRecover ? (
                <>
                  <Row label="Motors" value={`${whole(s.regenLbf)} lbf`} est />
                  <Row label="Friction brakes" value={`${whole(s.frictionLbf)} lbf`} est />
                  <Row label="Going back to the battery" value={`${Math.abs(s.batteryKw).toFixed(1)} kW`} est />
                </>
              ) : (
                <>
                  <Row label="Friction brakes" value={`${whole(s.frictionLbf)} lbf`} est />
                  <p className="text-[11px] text-slate-400">This car has no drive motor, so all of it turns to heat.</p>
                </>
              )}
            </Section>
          )}

          {!comparing && downhill && (
            <Section title={`Long downhill, ${drive.gradePct}%`}>
              {downhill.ok ? (
                <>
                  <Row label={`To hold ${s.mph.toFixed(0)} mph, shed`} value={`${downhill.value.totalKw.toFixed(1)} kW`} est />
                  {canRecover && <Row label="Motors put back" value={`${downhill.value.motorsKw.toFixed(1)} kW`} est />}
                  <Row label="Heat into the brakes" value={`${downhill.value.brakesKw.toFixed(1)} kW`} est />
                  <Row label="Front discs after 1 mile" value={degrees(downhill.value.frontF)} est warn={downhill.value.frontF >= 900} />
                  {downhill.value.totalKw === 0 && <p className="text-[11px] text-slate-400">{s.mph === 0 ? "A parked car makes no heat." : "Drag alone holds this speed, so the brakes can rest."}</p>}
                </>
              ) : <p className="text-xs text-amber-200">{downhill.error}</p>}
              <p className="mt-1 text-[11px] text-slate-400">The same hill, going down. A worst case: no cooling, and no engine braking is counted.{canRecover && " The battery is taken to have room."}</p>
            </Section>
          )}

          <GearsSection throttle={drive.throttle} cars={[
            { v, gearboxId: box.id, axleRatio: drive.axleRatio, lowRange: drive.lowRange, mph: s.mph, rpm: v.kind === "electric" ? s.motorRpm : s.engineRpm },
            ...(beside ? [{ v: other, gearboxId: other.gearboxes[0]!.id, lowRange: false, mph: beside.solution.mph, rpm: other.kind === "electric" ? beside.solution.motorRpm : beside.solution.engineRpm }] : []),
          ]} />

          <EngineSection cars={[{ v, rpm: s.engineRpm }, ...(beside ? [{ v: other, rpm: beside.solution.engineRpm }] : [])]} />

          <SteeringSection steer={steer} radiusFt={bendFt} rings={rings}
            cars={[{ v, weightLb: weight.lb + drive.loadLb, mph: s.mph }, ...(beside ? [{ v: other, weightLb: emptyWeight(other, other.gearboxes[0]!).lb + drive.loadLb, mph: beside.solution.mph }] : [])]}
            controls={(
              <>
                <Slider label="Steering" value={steer * 100} shown={steer === 0 ? "straight" : steer === 1 ? "full left" : `${Math.round(steer * 100)}% left`} min={0} max={100} step={1} onChange={(n) => setSteer(n / 100)} />
                <button type="button" aria-pressed={rings} onClick={() => setRings((on) => !on)} className={`mb-1 ${rings ? BUTTON_ON : BUTTON}`}>Show turning circle</button>
                <Slider label="Bend radius" value={bendFt} shown={`${bendFt} ft`} min={50} max={1000} step={10} onChange={setBendFt} />
              </>
            )} />

          <EnergySection cars={energyCars} gradePct={drive.gradePct} loadLb={drive.loadLb} mph={s.mph} lowRange={drive.lowRange} />

          <Section title="Most pull at each speed">
            <ForceChart v={v} other={other} gearboxId={drive.gearboxId} axleRatio={drive.axleRatio} mph={s.mph} />
            <p className="mt-1 text-[11px] text-slate-400">Full throttle in the best gear, cut to tyre grip (est.). Dotted line: your speed now. Yellow dot: where pull and drag meet. Point at the chart, or use the arrow keys, to read it.</p>
          </Section>

          <Section title="0 to 60, worked out">
            <SprintChart cars={[{ v, gearboxId: box.id, axleRatio: drive.axleRatio }, ...(comparing ? [{ v: other, gearboxId: other.gearboxes[0]!.id }] : [])]} />
            <p className="mt-1 text-[11px] text-slate-400">Dry road, {DRIVER_LB} lb driver, no pauses to change gear<EstMark />. The dot is where it reaches 60.</p>
          </Section>

          {!comparing && (
            <Section title={v.engine ? "Dyno chart: engine power" : "Dyno chart: motor power"}>
              <DynoChart key={v.id} v={v} rpm={s.engineRpm} mph={s.mph} />
            </Section>
          )}

          {!comparing && (
            <Section title="Brake heat">
              <Slider label="Stop from" value={brakes.mph} shown={`${brakes.mph} mph`} min={10} max={100} step={5} onChange={(mph) => setBrakes((b) => ({ ...b, mph }))} />
              <Slider label="How hard" value={brakes.brakeG} shown={`${brakes.brakeG.toFixed(2)} g`} min={0.1} max={DRY_GRIP} step={0.05} onChange={(brakeG) => setBrakes((b) => ({ ...b, brakeG }))} />
              <Slider label="Stops in a row, no cooling" value={brakes.stops} shown={`${brakes.stops}`} min={1} max={10} step={1} onChange={(stops) => setBrakes((b) => ({ ...b, stops }))} />
              <Slider label="One front disc weighs (est.)" value={brakes.frontDiscLb} shown={`${brakes.frontDiscLb} lb`} min={8} max={50} step={1} onChange={(frontDiscLb) => setBrakes((b) => ({ ...b, frontDiscLb }))} />
              <Slider label="One rear disc weighs (est.)" value={brakes.rearDiscLb} shown={`${brakes.rearDiscLb} lb`} min={6} max={50} step={1} onChange={(rearDiscLb) => setBrakes((b) => ({ ...b, rearDiscLb }))} />
              {stop.ok ? (
                <>
                  <Row label="Front discs reach" value={degrees(stop.value.frontF)} est warn={stop.value.frontF >= 900} />
                  <Row label="Rear discs reach" value={degrees(stop.value.rearF)} est warn={stop.value.rearF >= 900} />
                  <Row label="Energy of one stop" value={`${whole(stop.value.energyKj)} kJ`} est={v.curbLb.status === "estimated"} />
                  <Row label="Heat in front / rear discs" value={`${whole(stop.value.frontKj)} / ${whole(stop.value.rearKj)} kJ`} est />
                  {canRecover && <Row label="Taken back by the motors" value={`${whole(stop.value.recoveredKj)} kJ`} est />}
                </>
              ) : <p className="text-xs text-amber-200">{stop.error}</p>}
              <p className="mt-1 text-[11px] text-slate-400">Starts from {AIR_F} °F. A worst case: no cooling at all, and drag gives no help. The discs in the 3D view start to glow at about 900 °F.</p>
            </Section>
          )}

          {!comparing && tow && (
            <Section title="Towing sum">
              <Slider label="Trailer" value={trailerLb} shown={`${whole(trailerLb)} lb`} min={0} max={14000} step={100} onChange={setTrailerLb} />
              <Slider label="Share resting on the hitch" value={tonguePct} shown={`${tonguePct}%`} min={0} max={25} step={1} onChange={setTonguePct} />
              <Slider label="Combined limit (your input)" value={gcwr} shown={`${whole(gcwr)} lb`} min={6000} max={20000} step={100} onChange={setGcwr} />
              {tow.ok ? (
                <>
                  <Row label="Front axle / rear axle" value={`${whole(tow.value.frontLb)} / ${whole(tow.value.rearLb)} lb`} est />
                  <Row label="Truck, cargo and trailer" value={`${whole(tow.value.combinedLb)} lb`} est={v.curbLb.status === "estimated"} />
                  <Row label={tow.value.withinGcwr ? "Room left under the limit" : "Over the limit by"} value={`${whole(Math.abs(tow.value.spareLb))} lb`} warn={!tow.value.withinGcwr} est={v.curbLb.status === "estimated"} />
                </>
              ) : <p className="text-xs text-amber-200">{tow.error}</p>}
              <p className="mt-1 text-[11px] text-slate-400">A teaching sum, not for real towing decisions. Payload, axle, tyre and hitch limits are left out.</p>
            </Section>
          )}

          {!comparing && (
            <Section title="Facts used">
              {specs.map((x) => (
                <div key={x.label} className="flex items-baseline justify-between gap-3 py-0.5 text-xs">
                  <span className="min-w-0 text-slate-400">{x.label}</span>
                  <span className="shrink-0 font-medium tabular-nums">
                    {x.spec.status === "sourced"
                      ? <a href={x.spec.source} target="_blank" rel="noreferrer" title={x.spec.note ? `${x.spec.note} ${x.spec.source}` : x.spec.source} className="underline decoration-white/25 underline-offset-2 hover:decoration-sky-300">{x.shown ?? `${whole2(x.spec.value)} ${x.spec.unit}`}</a>
                      : <>{x.shown ?? `${whole2(x.spec.value)} ${x.spec.unit}`}<Est of={x.spec} /></>}
                  </span>
                </div>
              ))}
              <p className="mt-1 text-[11px] text-slate-400">Drag in pounds is A + B x mph + C x mph². B can be below zero: it is only a curve fit.</p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] text-slate-400">{v.notes.map((n) => <li key={n}>{n}</li>)}</ul>
            </Section>
          )}

          <div className="mt-auto flex flex-wrap gap-1.5 border-t border-white/8 px-3.5 py-3">
            <button type="button" onClick={() => openFloatPaper(REPORT, { dock: "right" })} className={BUTTON}><BookOpen className="h-3.5 w-3.5" />Read the paper</button>
            <button type="button" onClick={() => openPage("/learn", "Learning Studio")} className={BUTTON}><GraduationCap className="h-3.5 w-3.5" />Learning Studio</button>
          </div>
        </aside>
      )}
    </div>
  );
}

const whole2 = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: Math.abs(n) < 1 ? 5 : 3 });

/** The published figures that belong to the part you clicked. */
function PartSpecs({ v, kind, id, gears }: { v: VehicleData; kind: string; id: string; gears: string }) {
  const motor = kind === "motor" ? (id === "drive-motor" || id === "front-motor" ? v.motors?.front : id === "rear-motor" ? v.motors?.rear : null) : null;
  const box = v.gearboxes.find((g) => g.name === gears) ?? v.gearboxes[0]!;
  const lines: { text: string; of: Spec }[] =
    kind === "engine" && v.engine ? [
      { text: `${whole(v.engine.hp.value)} hp at ${whole(v.engine.hpRpm.value)} rpm`, of: v.engine.hp },
      { text: `${whole(v.engine.torqueLbFt.value)} lb-ft at ${whole(v.engine.torqueRpm.value)} rpm`, of: v.engine.torqueLbFt },
    ]
    : (kind === "gearbox" || kind === "cvt") && box.ratios.length ? [{ text: `Ratios ${box.ratios.map((r) => r.value).join(kind === "cvt" ? " to " : ", ")}`, of: box.ratios[0]! }]
    : kind === "gearbox" || kind === "differential" ? [{ text: `Ratio ${box.axle.value}:1`, of: box.axle }]
    : kind === "transfer-case" && v.lowRange ? [{ text: `Low range ${v.lowRange.value}:1`, of: v.lowRange }]
    : kind === "planetary" ? [{ text: `${POWER_SPLIT.sunTeeth.value} sun, ${POWER_SPLIT.planetTeeth.value} planet and ${POWER_SPLIT.ringTeeth.value} ring teeth (2007 Camry)`, of: POWER_SPLIT.sunTeeth }]
    : kind === "wheel" ? [{ text: `Tyre ${v.tyreDiameterIn.value} in tall`, of: v.tyreDiameterIn }]
    : motor ? [{ text: `${motor.torqueNm.value} N·m, ${motor.powerKw.value} kW`, of: motor.torqueNm }]
    : [];
  return lines.length ? <p className="text-slate-100">{lines.map((l, i) => <span key={l.text}>{i > 0 && " · "}{l.text}<Est of={l.of} /></span>)}</p> : null;
}

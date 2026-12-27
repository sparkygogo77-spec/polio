"use client";

/** "Fuel and heat" on /vehicles: what a steady speed costs, where it goes, the official figures, and one stop. */
import * as React from "react";
import { LineChart } from "./charts";
import { ENERGY, OFFICIAL, TOWN, townStop, useCurve as curveOf } from "./data/energy";
import { DRIVER_LB, getGearbox } from "./data/engineering";
import type { FuelUse, Result, Spec, VehicleData } from "./types";
import { EstMark, Row, Section } from "./ui";

export interface EnergyCar { v: VehicleData; gearboxId: string; axleRatio?: number; use: Result<FuelUse> }

const PARTS: readonly { key: keyof FuelUse["parts"]; label: string; electric?: string; color: string }[] = [
  { key: "moving", label: "Moving the car (air and rolling)", color: "#38bdf8" },
  { key: "climbing", label: "Climbing the hill", color: "#a3e635" },
  { key: "gears", label: "Gearbox and shafts", electric: "Motors, gears and shafts", color: "#a78bfa" },
  { key: "other", label: "Lights and pumps", color: "#facc15" },
  { key: "engine", label: "Engine heat (exhaust and radiator)", color: "#f97316" },
];

/** One bar split into where the energy goes. The list under it carries the same numbers in words. */
function SplitBar({ v, use }: { v: VehicleData; use: FuelUse }) {
  const shown = PARTS.filter((p) => use.parts[p.key] > 0);
  return (
    <>
      <div aria-hidden className="my-1.5 flex h-3 gap-px overflow-hidden rounded-sm">
        {shown.map((p) => <span key={p.key} style={{ width: `${(use.parts[p.key] / use.totalKw) * 100}%`, background: p.color }} />)}
      </div>
      <ul className="text-xs">
        {shown.map((p) => (
          <li key={p.key} className="flex items-baseline justify-between gap-3 py-0.5">
            <span className="min-w-0 text-slate-400"><span aria-hidden className="mr-1.5 inline-block h-2 w-2 rounded-sm" style={{ background: p.color }} />{v.kind === "electric" && p.electric ? p.electric : p.label}</span>
            <span className="shrink-0 font-medium tabular-nums text-slate-100">{use.parts[p.key].toFixed(1)} kW, {((use.parts[p.key] / use.totalKw) * 100).toFixed(0)}%<EstMark /></span>
          </li>
        ))}
      </ul>
    </>
  );
}

function UseRows({ v, use, both }: { v: VehicleData; use: FuelUse; both: boolean }) {
  const hourly = use.gallonsPerHour !== null ? <Row label="Gallons an hour" value={use.gallonsPerHour.toFixed(2)} est /> : null;
  if (use.kwhPer100 === null) return <><p className="text-xs text-slate-300">Standing still.</p>{hourly ?? <Row label="Battery gives" value={`${use.totalKw.toFixed(1)} kW`} est />}</>;
  const charge = `${use.kwhPer100.toFixed(1)} kWh per 100 miles`;
  return (
    <>
      {use.mpg === null ? <Row label="Charge used" value={charge} est />
        : <Row label="Fuel used" value={both ? `${charge} (${use.mpg.toFixed(1)} mpg)` : `${use.mpg.toFixed(1)} mpg`} est />}
      {hourly}
      {v.engine && <Row label="Engine for this sum" value={`${Math.round(use.rpm).toLocaleString("en-US")} rpm${use.gear ? `, gear ${use.gear}` : ""}${use.partTime ? ", part of the time" : ""}`} est />}
    </>
  );
}

function Figure({ label, spec }: { label: string; spec: Spec }) {
  return <a href={spec.source} target="_blank" rel="noreferrer" title={`${spec.note ?? ""} ${spec.source}`} className="underline decoration-white/25 underline-offset-2 hover:decoration-sky-300">{spec.value} {label}</a>;
}

function Official({ v, gearboxId }: { v: VehicleData; gearboxId: string }) {
  const o = OFFICIAL[v.id];
  if (!o.combined) return <p className="mt-1 text-xs text-slate-300">Official figure: <span className="text-amber-200">{o.about}</span></p>;
  return (
    <p className="mt-1 text-xs text-slate-300">Official figure:{" "}
      <span className="font-medium tabular-nums text-slate-100">
        {o.city && o.highway ? <><Figure label="city" spec={o.city} /> / <Figure label="highway" spec={o.highway} /> / <Figure label="combined" spec={o.combined} /> mpg</> : <Figure label={o.combined.unit} spec={o.combined} />}
      </span>
      <span className="text-slate-400"> ({o.about}{o.gearboxId && o.gearboxId !== gearboxId ? `; you have the ${getGearbox(v, gearboxId).name} on` : ""})</span>
    </p>
  );
}

function UseChart({ cars, gradePct, loadLb, mph }: { cars: readonly EnergyCar[]; gradePct: number; loadLb: number; mph: number }) {
  const [cursor, setCursor] = React.useState<number | null>(null);
  /* Gas and electric cars can only share a chart in the same unit. */
  const unit = cars.length === 1 && cars[0]!.v.engine ? "mpg" : "kwh";
  const lines = React.useMemo(() => cars.map(({ v, gearboxId, axleRatio }, i) => ({
    name: v.name, color: v.color, dash: i > 0, points: curveOf(v, { gearboxId, axleRatio, gradePct, loadLb }, unit),
  })), [cars, gradePct, loadLb, unit]);
  if (!lines.some((l) => l.points.length)) return null;
  const words = unit === "mpg" ? "mpg" : "kWh per 100 miles";
  return (
    <LineChart label={`Use against steady speed for ${lines.map((l) => l.name).join(" and ")}, ${words}`} lines={lines} xMin={20} xMax={80} xTicks={[20, 40, 60, 80]}
      xLabel="Steady road speed, mph" xUnit="mph" yLabel={unit === "mpg" ? "Miles per gallon: higher uses less" : "kWh per 100 miles: lower uses less"} yUnit={words} now={mph >= 20 && mph <= 80 ? mph : undefined} height={150} cursor={cursor} onCursor={setCursor} />
  );
}

export function EnergySection({ cars, gradePct, loadLb, mph, lowRange }: { cars: readonly EnergyCar[]; gradePct: number; loadLb: number; mph: number; lowRange: boolean }) {
  const both = cars.length > 1;
  return (
    <>
      <Section title="Fuel and heat">
        {cars.map(({ v, gearboxId, use }) => (
          <div key={v.id} className={both ? "mt-2" : undefined}>
            {both && <p className="text-xs font-semibold text-slate-200">{v.name}</p>}
            {use.ok ? <><UseRows v={v} use={use.value} both={both} /><SplitBar v={v} use={use.value} /></> : <p role="alert" className="text-xs text-amber-200">{use.error}</p>}
            <Official v={v} gearboxId={gearboxId} />
          </div>
        ))}
        <p className="my-1 text-[11px] text-slate-400">Ours is a warm car at one steady speed, so it will not match a label.</p>
        <UseChart cars={cars} gradePct={gradePct} loadLb={loadLb} mph={mph} />
        <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-slate-400">
          <li>{mph > 0 ? `Worked out for holding ${mph.toFixed(0)} mph${gradePct > 0 ? ` up the ${gradePct}% hill` : ""}` : "Worked out for a parked car that is switched on"}, whatever your throttle and gear are.{cars.some((c) => c.v.kind === "stepped") && " The page picks the tallest gear that does the job, and a gear change makes a step in the line."}</li>
          {lowRange && <li>Low range is not counted here.</li>}
          {cars.some((c) => c.v.kind === "hybrid") && <li>Below {ENERGY.hybridLeastKw.value} kW the Camry&apos;s engine runs only part of the time and fills the battery. Its gear losses are left out.</li>}
          {both && <li>Each bar is that car&apos;s own whole. A gallon counts as {ENERGY.gallonKwh.value} kWh<EstMark />, and making and sending the electricity is not counted.</li>}
          <li>The radiator in the 3D view goes from blue to yellow to red with this heat.</li>
        </ul>
      </Section>

      <Section title={`One stop from ${TOWN.mph} mph`}>
        {cars.map(({ v, gearboxId }) => {
          const r = townStop(v, gearboxId), kj = (n: number) => `${Math.round(n)} kJ`;
          return (
            <div key={v.id} className={both ? "mt-2" : undefined}>
              {both && <p className="text-xs font-semibold text-slate-200">{v.name}</p>}
              {r.ok ? (
                <>
                  <Row label="The wheels need, for the half mile" value={kj(r.value.wheelsKj)} est />
                  <Row label="Air and rolling take" value={kj(r.value.dragKj)} est />
                  <Row label="Brakes throw away" value={kj(r.value.brakesKj)} est />
                  <Row label="Goes back to the battery" value={v.motors ? kj(r.value.batteryKj) : "none"} est={v.motors !== null} />
                  {r.value.lostKj >= 0.5 && <Row label="Lost in motors and gears on the way" value={kj(r.value.lostKj)} est />}
                </>
              ) : <p className="text-xs text-amber-200">{r.error}</p>}
            </div>
          );
        })}
        <p className="mt-1 text-[11px] text-slate-400">Half a mile on a flat road with one calm start ({ENERGY.townStartG.value} g) and one calm stop ({ENERGY.townStopG.value} g), a {DRIVER_LB} lb driver and nothing else aboard. Counted at the wheels only, so it is not a town mpg.</p>
      </Section>
    </>
  );
}

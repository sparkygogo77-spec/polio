"use client";

/** Gears on /vehicles: engine speed against road speed, each gear in a table, and how the box works. */
import * as React from "react";
import { LineChart } from "./charts";
import { cvtBand, gearTable, howItWorks, hybridSpeeds, rpmLine } from "./data/gears";
import type { VehicleData } from "./types";
import { Est, EstMark, Row, Section } from "./ui";

export interface GearCar { v: VehicleData; gearboxId: string; axleRatio?: number; lowRange: boolean; mph: number; rpm: number }

const whole = (n: number) => Math.round(n).toLocaleString("en-US");

/** The chart runs to 120 mph, or further when the car is going faster than that. */
export const chartEnd = (mph: number) => Math.max(120, Math.ceil(mph / 40) * 40);

function RpmChart({ cars, throttle }: { cars: readonly GearCar[]; throttle: number }) {
  const [cursor, setCursor] = React.useState<number | null>(null);
  const end = chartEnd(Math.max(...cars.map((c) => c.mph)));
  const lines = cars.map((c) => ({ c, line: rpmLine(c.v, c, throttle, end) }));
  const failed = lines.flatMap(({ c, line }) => (line.ok ? [] : [`${c.v.name}: ${line.error}`]));
  return (
    <>
      <LineChart label={`Engine or motor speed against road speed for ${cars.map((c) => c.v.name).join(" and ")}`} xMax={end} xTicks={[0, 1, 2, 3, 4].map((n) => (end / 4) * n)}
        lines={lines.flatMap(({ c, line }, i) => (line.ok ? [{ name: c.v.name, color: c.v.color, dash: i > 0, points: line.value.points }] : []))}
        dots={cars.map((c) => ({ x: c.mph, y: c.rpm, color: c.v.color, label: `${c.v.name} now: ${c.mph.toFixed(0)} mph, ${whole(c.rpm)} rpm` }))}
        xLabel="Road speed, mph" xUnit="mph" yLabel="Engine or motor speed, rpm" yUnit="rpm" now={cars[0]!.mph} cursor={cursor} onCursor={setCursor} />
      {failed.map((text) => <p key={text} className="text-xs text-amber-200">{text}</p>)}
    </>
  );
}

function StepTable({ car }: { car: GearCar }) {
  const table = gearTable(car.v, car);
  if (!table.ok) return <p className="text-xs text-amber-200">{table.error}</p>;
  const { rows, spread, spreadEst } = table.value;
  return (
    <>
      <table className="mt-1 w-full text-left text-[11px] tabular-nums">
        <thead><tr className="text-slate-400"><th className="py-0.5 pr-1 font-normal">Gear</th><th className="pr-1 font-normal">Ratio</th><th className="pr-1 font-normal">At redline</th><th className="font-normal">Drop to the next</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.gear} className="border-t border-white/8 text-slate-100">
              <td className="py-0.5 pr-1">{r.gear}</td>
              <td className="pr-1">{r.ratio.value}<Est of={r.ratio} /></td>
              <td className="pr-1">{whole(r.topMph)} mph{r.topEst && <EstMark />}</td>
              <td>{r.drop ? <>{whole(r.drop.rpm)} rpm{r.drop.rpmEst && <EstMark />}, {r.drop.pct.toFixed(0)}%{r.drop.pctEst && <EstMark />}</> : "top gear"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Row label="Gear spread, first over top" value={`${spread.toFixed(2)} : 1`} est={spreadEst} />
      <p className="text-[11px] text-slate-400">Speed at the redline is worked out, not a claim the car can reach it. The drop is for a change up at the redline.{car.lowRange && car.v.lowRange && " Low range is on, so every speed here is for low range."}</p>
    </>
  );
}

function BandRows({ car }: { car: GearCar }) {
  const rpm = car.v.engine!.torqueRpm.value, band = cvtBand(car.v, rpm, car);
  if (!band.ok) return <p className="text-xs text-amber-200">{band.error}</p>;
  const { low, high, lowMph, highMph, est } = band.value;
  return (
    <>
      <Row label="Any ratio between" value={`${low} and ${high}`} est={car.v.gearboxes[0]!.ratios.some((r) => r.status === "estimated")} />
      <Row label={`At ${whole(rpm)} rpm it leaves its lowest ratio at`} value={`${lowMph.toFixed(0)} mph`} est={est} />
      <Row label={`At ${whole(rpm)} rpm it reaches its highest at`} value={`${highMph.toFixed(0)} mph`} est={est} />
      <Row label="Spread of the band" value={`${(low / high).toFixed(2)} : 1`} />
      <p className="text-[11px] text-slate-400">There are no steps, so there is no drop in engine speed to list. The second speed is worked out, not a claim the car can reach it.</p>
    </>
  );
}

function CarGears({ car, throttle }: { car: GearCar; throttle: number }) {
  const { v } = car, now = v.kind === "hybrid" ? hybridSpeeds(v, car.mph, throttle) : null;
  return (
    <div className="mt-2">
      <p className="text-xs font-semibold text-slate-200">{v.name}<span className="ml-1.5 font-normal text-slate-400">{v.gearboxes.find((b) => b.id === car.gearboxId)?.name}</span></p>
      <p className="text-[11px] text-slate-300">{howItWorks(v, car.gearboxId)}<EstMark /></p>
      {v.kind === "stepped" && <StepTable car={car} />}
      {v.kind === "cvt" && <BandRows car={car} />}
      {now && (now.ok
        ? <p className="text-[11px] text-slate-400">The engine&apos;s speed here is set by the power split, not by a gear. At {car.mph.toFixed(0)} mph the engine turns {now.value.engineRpm > 0 ? `${whole(now.value.engineRpm)} rpm` : "not at all"} and the generator {whole(now.value.sunRpm)} rpm<EstMark />. A minus sign means it turns backwards.</p>
        : <p className="text-xs text-amber-200">{now.error}</p>)}
      {v.kind === "electric" && <p className="text-[11px] text-slate-400">One gear, {v.motors?.front?.ratio.value}:1, so there are no changes, no drops and no spread. The motors&apos; fastest speed is not confirmed, so no top speed is worked out.</p>}
    </div>
  );
}

export function GearsSection({ cars, throttle }: { cars: readonly GearCar[]; throttle: number }) {
  return (
    <Section title="Gears">
      <RpmChart cars={cars} throttle={throttle} />
      {cars.some((c) => c.v.kind === "stepped") && <p className="mt-1 text-[11px] text-slate-400">Each drop in a saw-tooth line is a change up, at the best full-throttle point in our model<EstMark />. The dot is the car now, in the gear it is in.</p>}
      {cars.map((c) => <CarGears key={c.v.id} car={c} throttle={throttle} />)}
    </Section>
  );
}

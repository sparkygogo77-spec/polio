"use client";

/** Engine on /vehicles: how hard each litre works, how fast the pistons go, and what is different about each one. */
import * as React from "react";
import { LineChart } from "./charts";
import { engineOf, engineStory, pistonSpeed, powerStrokes, pushAt, pushLine, sweptLitres } from "./data/engines";
import type { Result, VehicleData } from "./types";
import { EstMark, Row, Section } from "./ui";

/** `rpm` is the engine's present speed; 0 when it is off. */
export interface EngineCar { v: VehicleData; rpm: number }

const whole = (n: number) => Math.round(n).toLocaleString("en-US");

function PushChart({ cars }: { cars: readonly EngineCar[] }) {
  const [cursor, setCursor] = React.useState<number | null>(null);
  const drawn = cars.flatMap((c, i) => { const line = pushLine(c.v); return line.ok ? [{ ...c, dash: i > 0, points: line.value }] : []; });
  if (!drawn.length) return null;
  const end = Math.ceil(Math.max(...drawn.map((c) => c.points[c.points.length - 1]![0])) / 2000) * 2000;
  const dots = drawn.flatMap((c) => {
    const push = c.v.engine && c.rpm > 0 ? pushAt(c.v.engine, c.rpm) : null;
    return push?.ok ? [{ x: c.rpm, y: push.value, color: c.v.color, label: `${c.v.name} now: ${whole(c.rpm)} rpm, ${whole(push.value)} psi at full throttle` }] : [];
  });
  return (
    <>
      <LineChart label={`Average push on the pistons against engine speed for ${drawn.map((c) => c.v.name).join(" and ")}`} xMax={end} xTicks={[0, 1, 2, 3, 4].map((n) => (end / 4) * n)}
        lines={drawn.map((c) => ({ name: c.v.name, color: c.v.color, dash: c.dash, points: c.points }))} dots={dots}
        xLabel="Engine speed, rpm" xUnit="rpm" yLabel="Average push on the pistons, psi" yUnit="psi" now={drawn[0]!.rpm > 0 ? drawn[0]!.rpm : undefined} cursor={cursor} onCursor={setCursor} />
      <p className="mt-1 text-[11px] text-slate-400">Full throttle, idle to redline<EstMark />. The push says how hard each litre of engine works. It is worked out from torque at the crankshaft, so it is not the peak pressure in a cylinder. The dot is the engine speed now.</p>
    </>
  );
}

function Answer({ label, of, show }: { label: string; of: Result<number>; show: (n: number) => string }) {
  return of.ok ? <Row label={label} value={show(of.value)} est /> : <p className="text-xs text-amber-200">{of.error}</p>;
}

function EngineRows({ v, rpm }: EngineCar) {
  const found = engineOf(v);
  if (!found.ok) return null;
  const { engine, shape } = found.value, { boreMm, strokeMm, vAngleDeg } = shape, redline = engine.redlineRpm.value;
  /* The angle between power strokes is the same at any speed, so it is there with the engine off too. */
  const strokes = powerStrokes(v.cylinders, rpm > 0 ? rpm : redline), feet = (n: number) => `${n.toFixed(1)} ft/s`;
  return (
    <>
      <Row label="Bore x stroke" value={`${boreMm.value.toFixed(1)} x ${strokeMm.value.toFixed(1)} mm`} est />
      {vAngleDeg && <Row label="Angle of the V" value={`${vAngleDeg.value}°`} est />}
      <Answer label={`Size from bore and stroke (listed: ${engine.litres.value.toFixed(1)} L)`} of={sweptLitres(boreMm.value, strokeMm.value, v.cylinders)} show={(n) => `${n.toFixed(2)} L`} />
      {strokes.ok && <Row label="Turn between power strokes" value={`${strokes.value.degreesApart.toFixed(0)}°`} />}
      {rpm > 0 ? (
        <>
          <Answer label={`Push at ${whole(rpm)} rpm, full throttle`} of={pushAt(engine, rpm)} show={(n) => `${whole(n)} psi`} />
          <Answer label={`Average piston speed at ${whole(rpm)} rpm`} of={pistonSpeed(strokeMm.value, rpm)} show={feet} />
          {strokes.ok && <Row label="Power strokes a second now" value={whole(strokes.value.perSecond)} est={v.kind !== "stepped"} />}
        </>
      ) : <p className="text-[11px] text-slate-300">The engine is off now, so its pistons stand still.</p>}
      <Answer label={`Average piston speed at the redline, ${whole(redline)} rpm`} of={pistonSpeed(strokeMm.value, redline)} show={feet} />
    </>
  );
}

export function EngineSection({ cars }: { cars: readonly EngineCar[] }) {
  const engines = cars.filter((c) => c.v.engine).length;
  return (
    <Section title={engines === cars.length ? "Engine" : engines ? "Engine and motors" : "Motors"}>
      <PushChart cars={cars} />
      {cars.map((c) => (
        <div key={c.v.id} className="mt-2">
          <p className="text-xs font-semibold text-slate-200">{c.v.name}<span className="ml-1.5 font-normal text-slate-400">{c.v.engine?.name ?? "no engine, two motors"}</span></p>
          <p className="text-[11px] text-slate-300">{engineStory(c.v)}<EstMark /></p>
          <EngineRows {...c} />
        </div>
      ))}
    </Section>
  );
}

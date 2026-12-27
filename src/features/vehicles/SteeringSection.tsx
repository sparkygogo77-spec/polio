"use client";

/** Steering on /vehicles: wheel angles, the turning circle, and a bend at the present speed. */
import * as React from "react";
import { LineChart } from "./charts";
import { DRY_GRIP } from "./data/engineering";
import { averageAngleCheck, bendAtSpeed, carSteer } from "./data/steering";
import { STEER_DRAWN } from "./scene";
import type { Spec, VehicleData } from "./types";
import { Est, EstMark, Row, Section } from "./ui";

export const BEND_START_FT = 300;

/** A published figure with its link, or "not confirmed" when there is none. */
function Known({ label, spec }: { label: string; spec: Spec | null }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5 text-xs">
      <span className="min-w-0 text-slate-400">{label}</span>
      <span className="shrink-0 font-medium tabular-nums text-slate-100">
        {!spec ? "not confirmed"
          : spec.status === "sourced" ? <a href={spec.source} target="_blank" rel="noreferrer" title={spec.note ? `${spec.note} ${spec.source}` : spec.source} className="underline decoration-white/25 underline-offset-2 hover:decoration-sky-300">{spec.value} {spec.unit}</a>
            : <>{spec.value} {spec.unit}<Est of={spec} /></>}
      </span>
    </div>
  );
}

function BendChart({ radiusFt, mph }: { radiusFt: number; mph: number }) {
  const [cursor, setCursor] = React.useState<number | null>(null);
  /* Weight cancels, so any car draws the same line. Shown in hundredths of a g, which the chart can print whole. */
  const points = Array.from({ length: 51 }, (_, i) => [i * 2, (bendG(i * 2, radiusFt) ?? 0) * 100] as const).filter((p) => p[1] <= 150);
  return (
    <LineChart label={`Sideways pull against speed in a ${radiusFt} ft bend`} xMax={100} xTicks={[0, 25, 50, 75, 100]} height={138}
      lines={[{ name: "This bend asks for", color: "#fda4af", points }, { name: "Most the tyres hold", color: "#f8fafc", dash: true, points: [[0, DRY_GRIP * 100], [100, DRY_GRIP * 100]] }]}
      xLabel="Road speed, mph" xUnit="mph" yLabel="Sideways, % of 1 g" yUnit="%" now={Math.min(100, mph)} cursor={cursor} onCursor={setCursor} />
  );
}
const bendG = (mph: number, radiusFt: number) => { const b = bendAtSpeed(mph, radiusFt, 1, 1, 1); return b.ok ? b.value.g : null; };

export interface SteerCar { v: VehicleData; weightLb: number; mph: number }

export function SteeringSection({ cars, steer, radiusFt, rings, controls }: { cars: readonly SteerCar[]; steer: number; radiusFt: number; rings: boolean; controls: React.ReactNode }) {
  const first = cars[0]!, limit = bendAtSpeed(first.mph, radiusFt, first.weightLb, first.v.cgHeightIn.value, first.v.trackIn.value);
  return (
    <Section title="Steering">
      {controls}
      {rings && steer === 0 && <p className="text-[11px] text-slate-400">Turn the steering to see the circle.</p>}
      {rings && steer > 0 && <p className="text-[11px] text-slate-400">Wide ring: outer front wheel. Small ring: inner back wheel. The Top view shows them whole once the steering is well turned.</p>}
      {limit.ok && (
        <>
          <Row label="Fastest this bend can be taken, dry road" value={`${limit.value.limitMph.toFixed(0)} mph`} est />
          <p className="text-[11px] text-slate-400">That limit is the same for all six cars. A heavier car needs more sideways grip, and its weight gives it just that much more.</p>
        </>
      )}
      {cars.map(({ v, weightLb, mph }) => {
        const now = carSteer(v, steer), full = carSteer(v), check = averageAngleCheck(v);
        const bend = bendAtSpeed(mph, radiusFt, weightLb, v.cgHeightIn.value, v.trackIn.value);
        const { circleFt, ratio, turns } = v.steering;
        return (
          <div key={v.id} className="mt-2">
            <p className="text-xs font-semibold text-slate-200">{v.name}<span className="ml-1.5 font-normal text-slate-400">{v.compare.steering.text}</span><Est of={v.compare.steering} /></p>
            <Known label="Turning circle, kerb to kerb" spec={circleFt} />
            {(circleFt.note ?? (circleFt.status === "estimated" ? circleFt.source : null)) && <p className="text-[11px] text-slate-400">{circleFt.note ?? circleFt.source}</p>}
            <Known label="Steering ratio" spec={ratio} />
            <Known label="Hand-wheel turns, side to side" spec={turns} />
            {now.ok ? (
              <>
                <Row label="Inner front wheel turns" value={`${now.value.innerDeg.toFixed(1)}°`} est />
                <Row label="Outer front wheel turns" value={`${now.value.outerDeg.toFixed(1)}°`} est />
                <Row label="Back wheels cut inside by" value={`${now.value.cutIn.toFixed(2)} ft`} est />
                {full.ok && steer < 1 && <Row label="Cut inside at full steering" value={`${full.value.cutIn.toFixed(2)} ft`} est />}
                {turns && <Row label="Hand wheel from straight" value={`about ${((turns.value / 2) * steer).toFixed(2)} turns`} est />}
              </>
            ) : <p className="text-xs text-amber-200">{now.error}</p>}
            {check && <p className="text-[11px] text-slate-400">A check: the ratio and turns give {check.fromRatioDeg.toFixed(1)}° on average at full steering, and our sum gives {check.oursDeg.toFixed(1)}°<EstMark />.</p>}
            {steer > STEER_DRAWN[v.id] && <p className="text-[11px] text-amber-200">The 3D wheels stop at {Math.round(STEER_DRAWN[v.id] * 100)}% of full steering, because our simple sway bar is in the way. The numbers and rings keep going.</p>}
            {bend.ok ? (
              <>
                <Row label={`Sideways in the ${radiusFt} ft bend at ${mph.toFixed(0)} mph`} value={`${bend.value.g.toFixed(2)} g`} est warn={bend.value.tooFast} />
                {bend.value.tooFast && <p role="alert" className="text-[11px] text-amber-200">Too fast: the tyres can hold only {DRY_GRIP} g, so the car would slide wide.</p>}
                <Row label={bend.value.tooFast ? "Weight moved to the outer wheels, at the limit" : "Weight moved to the outer wheels"} value={`${Math.round(bend.value.movedLb).toLocaleString("en-US")} lb`} est />
                <Row label="A stiff body would tip at" value={`${bend.value.tipG.toFixed(2)} g`} est />
              </>
            ) : <p className="text-xs text-amber-200">{bend.error}</p>}
          </div>
        );
      })}
      <div className="mt-2"><BendChart radiusFt={radiusFt} mph={first.mph} /></div>
      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] text-slate-400">
        <li>The real tipping point is lower, because springs and tyres give.</li>
        <li>The circle is taken as the path of the outer front wheel. The tyre&apos;s width is left out<EstMark />.</li>
        <li>The slider turns the car slowly on the spot. The bend is a separate sum and does not move the 3D wheels.</li>
      </ul>
    </Section>
  );
}

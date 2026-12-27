"use client";

import React, { useMemo, useState } from "react";
import type {
  BoatPhysicsReport,
  CarPhysicsReport,
  CauseEffectNote,
  ModSlotId,
  ModdableItemPack,
  TestBenchState,
  WorkshopPhysicsReport,
} from "./types";

/**
 * Right-hand panel of the Modification Workshop: says in plain words what your changes did and
 * why, then backs it up with charts where the stock vehicle is a dashed ghost line behind your build.
 * No Three.js, no Builder imports: everything arrives through props.
 */
export interface CauseEffectPanelProps {
  pack: ModdableItemPack;
  /** Physics result for the build as it is right now. */
  report: WorkshopPhysicsReport;
  /** Physics result for the untouched factory setup (the ghost line). Omit to hide comparisons. */
  stockReport?: WorkshopPhysicsReport | null;
  bench: TestBenchState;
  activeSlotId?: ModSlotId | null;
  /** Clicking a "what changed" card jumps to the part that caused it. */
  onSelectSlot?: (slotId: ModSlotId) => void;
  className?: string;
}

type Pt = readonly [number, number];

interface ChartSeries {
  id: string;
  label: string;
  unit: string;
  color: string;
  build: readonly Pt[];
  stock?: readonly Pt[];
}

const HP_COLOR = "#fbbf24";
const TORQUE_COLOR = "#38bdf8";
const HEAT_COLOR = "#fb923c";
const BRAKE_COLOR = "#fb7185";
const BUMP_COLOR = "#34d399";
const WATER_COLOR = "#22d3ee";

const W = 320;
const H = 168;
const PAD = { left: 36, right: 10, top: 10, bottom: 24 };

function stopWheel(e: React.WheelEvent) {
  e.stopPropagation();
}

function fmt(value: number): string {
  if (!Number.isFinite(value)) return "–";
  const abs = Math.abs(value);
  if (abs >= 100) return Math.round(value).toLocaleString("en-US");
  if (abs >= 10) return (Math.round(value * 10) / 10).toString();
  return (Math.round(value * 100) / 100).toString();
}

function nearest(points: readonly Pt[], x: number): Pt | undefined {
  let best: Pt | undefined;
  let bestDist = Infinity;
  for (const p of points) {
    const d = Math.abs(p[0] - x);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function LineChart(props: {
  title: string;
  plain: string;
  xLabel: string;
  formatX: (x: number) => string;
  series: readonly ChartSeries[];
  showStock: boolean;
  /** Draw a vertical marker at this x (the pull / stop being looked at, or the planing speed). */
  markX?: number;
  markLabel?: string;
  children?: React.ReactNode;
}) {
  const { title, plain, xLabel, formatX, series, showStock, markX, markLabel, children } = props;
  const [hoverX, setHoverX] = useState<number | null>(null);

  const geom = useMemo(() => {
    const all: Pt[] = [];
    for (const s of series) {
      all.push(...s.build);
      if (showStock && s.stock) all.push(...s.stock);
    }
    if (all.length === 0) return null;
    let xMin = Infinity;
    let xMax = -Infinity;
    let yMin = Infinity;
    let yMax = -Infinity;
    for (const [x, y] of all) {
      if (x < xMin) xMin = x;
      if (x > xMax) xMax = x;
      if (y < yMin) yMin = y;
      if (y > yMax) yMax = y;
    }
    if (xMax === xMin) xMax = xMin + 1;
    const span = yMax - yMin || Math.abs(yMax) || 1;
    // Start at zero when the data sits near it, so small differences are not exaggerated.
    yMin = yMin >= 0 && yMin < yMax * 0.45 ? 0 : yMin - span * 0.12;
    yMax = yMax + span * 0.12;
    const sx = (x: number) => PAD.left + ((x - xMin) / (xMax - xMin)) * (W - PAD.left - PAD.right);
    const sy = (y: number) => H - PAD.bottom - ((y - yMin) / (yMax - yMin)) * (H - PAD.top - PAD.bottom);
    const yTicks = [0, 1, 2, 3].map((i) => yMin + ((yMax - yMin) * i) / 3);
    const first = series[0]?.build ?? [];
    const xTicks =
      first.length > 0 && first.length <= 8
        ? first.map((p) => p[0])
        : [0, 1, 2, 3, 4].map((i) => xMin + ((xMax - xMin) * i) / 4);
    return { xMin, xMax, sx, sy, yTicks, xTicks };
  }, [series, showStock]);

  const path = (points: readonly Pt[]) =>
    geom ? points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${geom.sx(x).toFixed(1)},${geom.sy(y).toFixed(1)}`).join(" ") : "";

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!geom) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0) return;
    const vx = ((e.clientX - rect.left) / rect.width) * W;
    const t = (vx - PAD.left) / (W - PAD.left - PAD.right);
    const x = geom.xMin + Math.min(Math.max(t, 0), 1) * (geom.xMax - geom.xMin);
    const snap = nearest(series[0]?.build ?? [], x);
    setHoverX(snap ? snap[0] : null);
  };

  return (
    <section className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-3">
      <div className="text-xs font-semibold text-white">{title}</div>
      <p className="mt-0.5 text-[11px] leading-snug text-slate-400">{plain}</p>

      {/* Legend, or the exact numbers under your pointer */}
      <div className="mt-2 flex min-h-[18px] flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
        {hoverX !== null && (
          <span className="font-semibold text-white">{formatX(hoverX)}</span>
        )}
        {series.map((s) => {
          const b = hoverX !== null ? nearest(s.build, hoverX) : undefined;
          const st = hoverX !== null && showStock && s.stock ? nearest(s.stock, hoverX) : undefined;
          return (
            <span key={s.id} className="flex items-center gap-1 text-slate-200">
              <span className="h-0.5 w-3 rounded" style={{ backgroundColor: s.color }} aria-hidden="true" />
              {s.label}
              {b && (
                <span className="tabular-nums text-white">
                  {fmt(b[1])} {s.unit}
                </span>
              )}
              {st && (
                <span className="tabular-nums text-slate-400">
                  (stock {fmt(st[1])})
                </span>
              )}
            </span>
          );
        })}
        {hoverX === null && showStock && series.some((s) => s.stock && s.stock.length > 0) && (
          <span className="flex items-center gap-1 text-slate-400">
            <svg width="14" height="4" aria-hidden="true">
              <line x1="0" y1="2" x2="14" y2="2" stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="3 2" />
            </svg>
            dashed = stock
          </span>
        )}
      </div>

      {geom ? (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="mt-1 block h-auto w-full cursor-crosshair select-none"
          style={{ touchAction: "pan-y" }}
          role="img"
          aria-label={`${title}. ${plain}`}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHoverX(null)}
        >
          {geom.yTicks.map((t, i) => (
            <g key={`y${i}`}>
              <line x1={PAD.left} x2={W - PAD.right} y1={geom.sy(t)} y2={geom.sy(t)} stroke="#1e293b" strokeWidth="1" />
              <text x={PAD.left - 5} y={geom.sy(t) + 3} textAnchor="end" fontSize="9" fill="#94a3b8">
                {fmt(t)}
              </text>
            </g>
          ))}
          {geom.xTicks.map((t, i) => (
            <text key={`x${i}`} x={geom.sx(t)} y={H - PAD.bottom + 11} textAnchor="middle" fontSize="9" fill="#94a3b8">
              {fmt(t)}
            </text>
          ))}
          <text x={(PAD.left + W - PAD.right) / 2} y={H - 2} textAnchor="middle" fontSize="9" fill="#64748b">
            {xLabel}
          </text>

          {markX !== undefined && markX >= geom.xMin && markX <= geom.xMax && (
            <g>
              <line
                x1={geom.sx(markX)}
                x2={geom.sx(markX)}
                y1={PAD.top}
                y2={H - PAD.bottom}
                stroke="#e2e8f0"
                strokeOpacity="0.35"
                strokeWidth="1"
              />
              {markLabel && (
                <text
                  x={geom.sx(markX) + (geom.sx(markX) > W * 0.7 ? -4 : 4)}
                  y={PAD.top + 8}
                  textAnchor={geom.sx(markX) > W * 0.7 ? "end" : "start"}
                  fontSize="9"
                  fill="#cbd5e1"
                >
                  {markLabel}
                </text>
              )}
            </g>
          )}

          {/* Stock ghost lines sit behind the build lines */}
          {showStock &&
            series.map((s) =>
              s.stock && s.stock.length > 0 ? (
                <path
                  key={`${s.id}-stock`}
                  d={path(s.stock)}
                  fill="none"
                  stroke={s.color}
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                  strokeLinejoin="round"
                />
              ) : null,
            )}
          {series.map((s) => (
            <path
              key={s.id}
              d={path(s.build)}
              fill="none"
              stroke={s.color}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
          {/* Few points (pulls, stops): show each one as a dot so the steps read clearly */}
          {series.map((s) =>
            s.build.length <= 8
              ? s.build.map(([x, y]) => (
                  <circle key={`${s.id}-${x}`} cx={geom.sx(x)} cy={geom.sy(y)} r="2.5" fill={s.color} />
                ))
              : null,
          )}

          {hoverX !== null && (
            <g pointerEvents="none">
              <line
                x1={geom.sx(hoverX)}
                x2={geom.sx(hoverX)}
                y1={PAD.top}
                y2={H - PAD.bottom}
                stroke="#f8fafc"
                strokeOpacity="0.6"
                strokeWidth="1"
              />
              {series.map((s) => {
                const b = nearest(s.build, hoverX);
                const st = showStock && s.stock ? nearest(s.stock, hoverX) : undefined;
                return (
                  <g key={`${s.id}-hover`}>
                    {st && (
                      <circle cx={geom.sx(st[0])} cy={geom.sy(st[1])} r="3" fill="#0b101d" stroke={s.color} strokeOpacity="0.7" strokeWidth="1.5" />
                    )}
                    {b && <circle cx={geom.sx(b[0])} cy={geom.sy(b[1])} r="3.5" fill={s.color} stroke="#0b101d" strokeWidth="1.5" />}
                  </g>
                );
              })}
            </g>
          )}
        </svg>
      ) : (
        <div className="mt-2 rounded-lg border border-dashed border-slate-700 p-4 text-center text-[11px] text-slate-500">
          No test numbers for this yet.
        </div>
      )}

      {children && <div className="mt-2 text-[11px] leading-snug text-slate-300">{children}</div>}
    </section>
  );
}

const SENTIMENT: Record<CauseEffectNote["sentiment"], { tag: string; border: string; text: string }> = {
  gain: { tag: "Better", border: "border-l-emerald-400", text: "text-emerald-300" },
  tradeoff: { tag: "Trade-off", border: "border-l-amber-400", text: "text-amber-300" },
  warning: { tag: "Watch out", border: "border-l-rose-400", text: "text-rose-300" },
  neutral: { tag: "Good to know", border: "border-l-slate-500", text: "text-slate-300" },
};

function NoteCard(props: {
  note: CauseEffectNote;
  slotLabel: string | undefined;
  highlighted: boolean;
  onSelectSlot?: (slotId: ModSlotId) => void;
}) {
  const { note, slotLabel, highlighted, onSelectSlot } = props;
  const look = SENTIMENT[note.sentiment];
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[10px] font-semibold uppercase tracking-wide ${look.text}`}>{look.tag}</span>
        {slotLabel && <span className="truncate text-[10px] text-slate-500">from {slotLabel}</span>}
      </div>
      <div className="mt-0.5 text-xs font-semibold leading-snug text-white">{note.headline}</div>
      <p className="mt-1 text-[11px] leading-snug text-slate-300">
        <span className="text-slate-500">Why: </span>
        {note.plainWhy}
      </p>
    </>
  );
  const cls = `w-full rounded-xl border border-l-4 border-slate-700/70 ${look.border} p-3 text-left ${
    highlighted ? "bg-slate-800" : "bg-slate-900/70"
  }`;
  if (!onSelectSlot) return <div className={cls}>{body}</div>;
  return (
    <button
      type="button"
      onClick={() => onSelectSlot(note.slotId)}
      title={slotLabel ? `Show ${slotLabel}` : "Show the part that caused this"}
      className={`${cls} transition hover:bg-slate-800 active:translate-y-px active:scale-[0.995]`}
    >
      {body}
    </button>
  );
}

function Fact(props: { children: React.ReactNode; stock?: string }) {
  return (
    <li className="rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-1.5 text-[11px] leading-snug text-slate-200">
      {props.children}
      {props.stock && <span className="block text-[10px] text-slate-500">Stock: {props.stock}</span>}
    </li>
  );
}

function CarFacts(props: { r: CarPhysicsReport; s: CarPhysicsReport | null }) {
  const { r, s } = props;
  return (
    <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
      <Fact stock={s ? `${fmt(s.zeroToSixtySec)} s` : undefined}>
        Reaches 60 mph in <b className="text-white">{fmt(r.zeroToSixtySec)} s</b>
      </Fact>
      <Fact stock={s ? `${fmt(s.peakHp)} hp at ${fmt(s.peakHpRpm)} rpm` : undefined}>
        Makes <b className="text-white">{fmt(r.peakHp)} hp</b> at {fmt(r.peakHpRpm)} rpm
      </Fact>
      <Fact stock={s ? `${fmt(s.sixtyToZeroColdFt)} ft cold, ${fmt(s.sixtyToZeroHotFt)} ft hot` : undefined}>
        Stops from 60 in <b className="text-white">{fmt(r.sixtyToZeroColdFt)} ft</b> cold,{" "}
        {fmt(r.sixtyToZeroHotFt)} ft once the brakes are hot
      </Fact>
      <Fact stock={s ? `${fmt(s.totalWeightLb)} lb, ${fmt(s.frontWeightPct)}% on the front` : undefined}>
        Weighs <b className="text-white">{fmt(r.totalWeightLb)} lb</b>, {fmt(r.frontWeightPct)}% of it on the front
      </Fact>
    </ul>
  );
}

function BoatFacts(props: { r: BoatPhysicsReport; s: BoatPhysicsReport | null }) {
  const { r, s } = props;
  return (
    <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
      <Fact stock={s ? `${fmt(s.topSpeedMph)} mph` : undefined}>
        Tops out at <b className="text-white">{fmt(r.topSpeedMph)} mph</b> ({fmt(r.topSpeedKnots)} knots)
      </Fact>
      <Fact stock={s ? `${fmt(s.holeShotZeroTo30Sec)} s` : undefined}>
        Gets from standstill to 30 mph in <b className="text-white">{fmt(r.holeShotZeroTo30Sec)} s</b>
      </Fact>
      <Fact stock={s ? `${fmt(s.planingThresholdMph)} mph` : undefined}>
        Lifts onto the surface at <b className="text-white">{fmt(r.planingThresholdMph)} mph</b>
      </Fact>
      <Fact stock={s ? `${fmt(s.peakBowRiseDeg)}°` : undefined}>
        Nose points up <b className="text-white">{fmt(r.peakBowRiseDeg)}°</b> at worst while climbing out
      </Fact>
    </ul>
  );
}

function CarCharts(props: { r: CarPhysicsReport; s: CarPhysicsReport | null; bench: TestBenchState }) {
  const { r, s, bench } = props;
  const showStock = s !== null;
  const firstPull = r.heatPulls[0];
  const lastPull = r.heatPulls[r.heatPulls.length - 1];
  const firstStop = r.brakeStops[0];
  const lastStop = r.brakeStops[r.brakeStops.length - 1];

  return (
    <>
      <LineChart
        title="Power across the rev range"
        plain="A dyno run: how hard the engine pushes at each engine speed. Higher is stronger; a fat middle feels quick in normal driving."
        xLabel="Engine speed (rpm)"
        formatX={(x) => `${fmt(x)} rpm`}
        showStock={showStock}
        series={[
          {
            id: "hp",
            label: "Horsepower",
            unit: "hp",
            color: HP_COLOR,
            build: r.dynoCurve.map((p) => [p.rpm, p.hp] as const),
            stock: s?.dynoCurve.map((p) => [p.rpm, p.hp] as const),
          },
          {
            id: "tq",
            label: "Torque",
            unit: "lb-ft",
            color: TORQUE_COLOR,
            build: r.dynoCurve.map((p) => [p.rpm, p.torqueLbFt] as const),
            stock: s?.dynoCurve.map((p) => [p.rpm, p.torqueLbFt] as const),
          },
        ]}
      >
        Peak pull is {fmt(r.peakTorqueLbFt)} lb-ft at {fmt(r.peakTorqueRpm)} rpm.
        {r.peakBoostPsi > 0 &&
          ` Boost arrives around ${fmt(r.boostThresholdRpm)} rpm, about ${fmt(r.spoolLagSec)} s after you floor it.`}
      </LineChart>

      <LineChart
        title="6 pulls in a row: does it keep its power?"
        plain="Each full-throttle run heats the air going in. Hot air makes less power, so a line that stays flat is a build that copes with heat."
        xLabel="Pull number"
        formatX={(x) => `Pull ${fmt(x)}`}
        showStock={showStock}
        markX={bench.activeTest === "pulls" ? bench.activePullIndex : undefined}
        markLabel="now"
        series={[
          {
            id: "whp",
            label: "Power at the wheels",
            unit: "hp",
            color: HEAT_COLOR,
            build: r.heatPulls.map((p) => [p.pull, p.whp] as const),
            stock: s?.heatPulls.map((p) => [p.pull, p.whp] as const),
          },
        ]}
      >
        {firstPull && lastPull && (
          <>
            Pull {lastPull.pull} keeps <b className="text-white">{fmt(lastPull.retainedPct)}%</b> of the first
            pull&apos;s power. Intake air climbs from {fmt(firstPull.iatF)}°F to {fmt(lastPull.iatF)}°F.
          </>
        )}
      </LineChart>

      <LineChart
        title="8 hard stops: cold bite vs fade"
        plain="Stopping distance from 60 mph, eight times back to back. Lower is better. A line that climbs means the brakes are overheating and fading."
        xLabel="Stop number"
        formatX={(x) => `Stop ${fmt(x)}`}
        showStock={showStock}
        markX={bench.activeTest === "stops" ? bench.activeStopIndex : undefined}
        markLabel="now"
        series={[
          {
            id: "dist",
            label: "Distance to stop",
            unit: "ft",
            color: BRAKE_COLOR,
            build: r.brakeStops.map((p) => [p.stop, p.distanceFt] as const),
            stock: s?.brakeStops.map((p) => [p.stop, p.distanceFt] as const),
          },
        ]}
      >
        {firstStop && lastStop && (
          <>
            <b className="text-white">Cold bite:</b> {fmt(firstStop.distanceFt)} ft on stop {firstStop.stop}.{" "}
            <b className="text-white">Faded:</b> {fmt(lastStop.distanceFt)} ft by stop {lastStop.stop} (
            {lastStop.distanceFt - firstStop.distanceFt >= 0 ? "+" : "−"}
            {fmt(Math.abs(lastStop.distanceFt - firstStop.distanceFt))} ft), with the discs at{" "}
            {fmt(lastStop.rotorTempF)}°F.
          </>
        )}
      </LineChart>

      <LineChart
        title="Hitting a 3-inch bump: how fast it settles"
        plain="How far the body moves after the bump, over time. A line that dies out quickly feels planted; one that keeps wobbling feels floaty."
        xLabel="Time after the bump (ms)"
        formatX={(x) => `${fmt(x)} ms`}
        showStock={showStock}
        series={[
          {
            id: "bump",
            label: "Body movement",
            unit: "in",
            color: BUMP_COLOR,
            build: r.bumpResponse.map((p) => [p.ms, p.displacementIn] as const),
            stock: s?.bumpResponse.map((p) => [p.ms, p.displacementIn] as const),
          },
        ]}
      >
        Calm again after <b className="text-white">{fmt(r.bumpSettleMs)} ms</b>
        {s ? ` (stock ${fmt(s.bumpSettleMs)} ms)` : ""}. Each corner carries {fmt(r.unsprungCornerLb)} lb that
        bounces with the wheel.
      </LineChart>
    </>
  );
}

function BoatCharts(props: { r: BoatPhysicsReport; s: BoatPhysicsReport | null; bench: TestBenchState }) {
  const { r, s, bench } = props;
  const showStock = s !== null;
  const lastPull = r.heatPulls[r.heatPulls.length - 1];

  return (
    <>
      <LineChart
        title="Getting on plane: the hump"
        plain="How hard the water drags at each speed. The hump is the hull climbing over its own wave; once past it the boat skims and drag drops."
        xLabel="Speed (mph)"
        formatX={(x) => `${fmt(x)} mph`}
        showStock={showStock}
        markX={r.planingThresholdMph}
        markLabel="skimming from here"
        series={[
          {
            id: "drag",
            label: "Water drag",
            unit: "lb",
            color: WATER_COLOR,
            build: r.planingCurve.map((p) => [p.mph, p.dragLb] as const),
            stock: s?.planingCurve.map((p) => [p.mph, p.dragLb] as const),
          },
        ]}
      >
        Skims from <b className="text-white">{fmt(r.planingThresholdMph)} mph</b>
        {s ? ` (stock ${fmt(s.planingThresholdMph)} mph)` : ""}. The propeller moves the boat{" "}
        {fmt(r.propPitchIn)} in per turn.
        {r.porpoiseAmplitudeDeg > 0.05 && ` At speed the nose bobs about ${fmt(r.porpoiseAmplitudeDeg)}°.`}
      </LineChart>

      <LineChart
        title="6 runs in a row: does it keep its power?"
        plain="Share of first-run power left on each back-to-back run. A flat line means the cooling keeps up; a falling line means heat is stealing power."
        xLabel="Run number"
        formatX={(x) => `Run ${fmt(x)}`}
        showStock={showStock}
        markX={bench.activeTest === "pulls" ? bench.activePullIndex : undefined}
        markLabel="now"
        series={[
          {
            id: "retained",
            label: "Power left",
            unit: "%",
            color: HEAT_COLOR,
            build: r.heatPulls.map((p) => [p.pull, p.retainedPct] as const),
            stock: s?.heatPulls.map((p) => [p.pull, p.retainedPct] as const),
          },
        ]}
      >
        {lastPull && (
          <>
            Run {lastPull.pull} keeps <b className="text-white">{fmt(lastPull.retainedPct)}%</b> of the first
            run&apos;s power, with intake air at {fmt(lastPull.iatF)}°F.
          </>
        )}
      </LineChart>
    </>
  );
}

export function CauseEffectPanel(props: CauseEffectPanelProps) {
  const { pack, report, stockReport, bench, activeSlotId, onSelectSlot, className } = props;

  // The ghost only shows when asked for, and only if it is the same kind of vehicle.
  const stock = bench.compareStock && stockReport && stockReport.kind === report.kind ? stockReport : null;

  const slotLabels = useMemo(() => {
    const map = new Map<string, string>();
    for (const slot of pack.slots) map.set(slot.id, slot.label);
    return map;
  }, [pack.slots]);

  // Notes about the part you are looking at float to the top; the rest keep their order.
  const notes = useMemo(() => {
    if (!activeSlotId) return report.causeNotes;
    const mine = report.causeNotes.filter((n) => n.slotId === activeSlotId);
    const rest = report.causeNotes.filter((n) => n.slotId !== activeSlotId);
    return [...mine, ...rest];
  }, [report.causeNotes, activeSlotId]);

  return (
    <aside
      className={`flex h-full min-h-0 w-full flex-col bg-[#0b101d] text-slate-200 ${className ?? ""}`}
      aria-label="What changed and why"
    >
      <div className="shrink-0 border-b border-slate-800 px-3 py-2.5">
        <div className="text-sm font-semibold text-white">What Changed &amp; Why</div>
        <p className="text-[11px] text-slate-400">
          {stock
            ? "Your build against the factory setup. Dashed lines are stock."
            : "Your build as it stands. Turn on Compare against stock to see the factory lines."}
        </p>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3" onWheel={stopWheel}>
        {report.kind === "car" ? (
          <CarFacts r={report} s={stock && stock.kind === "car" ? stock : null} />
        ) : (
          <BoatFacts r={report} s={stock && stock.kind === "boat" ? stock : null} />
        )}

        <div className="space-y-2">
          {notes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 p-4 text-center text-xs text-slate-400">
              Nothing has changed yet. Swap a part or move a slider and the reasons show up here.
            </div>
          ) : (
            notes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                slotLabel={slotLabels.get(note.slotId)}
                highlighted={note.slotId === activeSlotId}
                onSelectSlot={onSelectSlot}
              />
            ))
          )}
        </div>

        <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          The proof (hover or tap a chart for exact numbers)
        </div>
        <div className="grid grid-cols-1 gap-3 2xl:grid-cols-2">
          {report.kind === "car" ? (
            <CarCharts r={report} s={stock && stock.kind === "car" ? stock : null} bench={bench} />
          ) : (
            <BoatCharts r={report} s={stock && stock.kind === "boat" ? stock : null} bench={bench} />
          )}
        </div>
      </div>
    </aside>
  );
}

"use client";

/** The line charts on /vehicles. Point at one, or focus it and use the arrow keys, to read values off it. */
import * as React from "react";

export interface Line { name: string; color: string; dash?: boolean; points: readonly (readonly [number, number])[] }
export interface Dot { x: number; y: number; color: string; label: string }

interface LineChartProps {
  label: string;
  lines: readonly Line[];
  dots?: readonly Dot[];
  xMin?: number;
  xMax: number;
  xTicks: readonly number[];
  xLabel: string;
  xUnit: string;
  yLabel: string;
  yUnit: string;
  /** Dotted line at the car's present speed. */
  now?: number;
  height?: number;
  /** Shared between stacked charts, so both read out at the same place. */
  cursor: number | null;
  onCursor: (x: number | null) => void;
}

const W = 320, L = 46, R = 12, T = 8, B = 34;
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

/** The value of a line at x, or null outside it. */
export function readLine(points: Line["points"], x: number): number | null {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!, b = points[i]!;
    if (x >= a[0] && x <= b[0]) return b[0] === a[0] ? b[1] : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
  }
  return null;
}

export function LineChart({ label, lines, dots = [], xMin = 0, xMax, xTicks, xLabel, xUnit, yLabel, yUnit, now, height = 178, cursor, onCursor }: LineChartProps) {
  const H = height;
  /* A few seconds across need tenths to be worth reading. */
  const fmtX = (n: number) => (xMax - xMin < 50 ? n.toFixed(1) : fmt(n));
  const top = Math.max(1, ...lines.flatMap((l) => l.points.map((p) => p[1])));
  const stepY = [50, 100, 200, 500, 1000, 2000, 5000].find((s) => top / s <= 4) ?? 10000;
  const maxY = Math.ceil(top / stepY) * stepY;
  const x = (v: number) => L + ((v - xMin) / (xMax - xMin)) * (W - L - R);
  const y = (v: number) => H - B - (v / maxY) * (H - T - B);
  const ticks = Array.from({ length: Math.round(maxY / stepY) + 1 }, (_, i) => i * stepY);
  const clamp = (v: number) => Math.min(xMax, Math.max(xMin, v));
  const step = (xMax - xMin) / 50;
  const at = cursor ?? now ?? null;
  const read = at === null ? [] : lines.flatMap((l) => {
    const value = readLine(l.points, at);
    return value === null ? [] : [{ l, value }];
  });
  const said = at === null ? "" : `${fmtX(at)} ${xUnit}: ${read.map((r) => `${r.l.name} ${fmt(r.value)} ${yUnit}`).join(", ") || "nothing here"}`;

  const onKey = (e: React.KeyboardEvent) => {
    const from = at ?? xMin;
    const to = e.key === "ArrowRight" ? from + step : e.key === "ArrowLeft" ? from - step : e.key === "Home" ? xMin : e.key === "End" ? xMax : null;
    if (to === null) return;
    e.preventDefault();
    onCursor(clamp(to));
  };

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded outline-none focus-visible:ring-1 focus-visible:ring-sky-400" role="slider" tabIndex={0} aria-label={label}
        aria-valuemin={xMin} aria-valuemax={xMax} aria-valuenow={Math.round(at ?? xMin)} aria-valuetext={said}
        onKeyDown={onKey} onBlur={() => onCursor(null)} onPointerLeave={() => onCursor(null)}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          if (box.width > 0) onCursor(clamp(xMin + ((((e.clientX - box.left) / box.width) * W - L) / (W - L - R)) * (xMax - xMin)));
        }}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="rgba(255,255,255,0.08)" />
            <text x={L - 5} y={y(t) + 4} textAnchor="end" fontSize="12" fill="#94a3b8">{fmt(t)}</text>
          </g>
        ))}
        {xTicks.map((t) => <text key={t} x={x(t)} y={H - B + 14} textAnchor="middle" fontSize="12" fill="#94a3b8">{fmt(t)}</text>)}
        <text x={(L + W - R) / 2} y={H - 4} textAnchor="middle" fontSize="12" fill="#cbd5e1">{xLabel}</text>
        {now !== undefined && now >= xMin && now <= xMax && <line x1={x(now)} x2={x(now)} y1={T} y2={H - B} stroke="#e2e8f0" strokeOpacity="0.5" strokeDasharray="3 3" />}
        {cursor !== null && <line x1={x(cursor)} x2={x(cursor)} y1={T} y2={H - B} stroke="#7dd3fc" strokeOpacity="0.8" />}
        {lines.map((l) => (
          <polyline key={l.name} fill="none" stroke={l.color} strokeWidth="2" strokeDasharray={l.dash ? "6 3" : undefined}
            points={l.points.map((p) => `${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(" ")} />
        ))}
        {dots.map((d) => <circle key={d.label} cx={x(d.x)} cy={y(d.y)} r="4" fill={d.color} stroke="#0b1322" strokeWidth="1.5"><title>{d.label}</title></circle>)}
        {read.map((r) => <circle key={r.l.name} cx={x(at!)} cy={y(r.value)} r="3" fill="#0b1322" stroke={r.l.color} strokeWidth="2" />)}
      </svg>
      <figcaption className="text-[11px] text-slate-300">
        <span className="text-slate-400">{yLabel}{at !== null && `, at ${fmtX(at)} ${xUnit}`}</span>
        <span className="flex flex-wrap gap-x-3 gap-y-0.5">
          {lines.map((l) => {
            const value = at === null ? null : readLine(l.points, at);
            return (
              <span key={l.name} className="flex items-center gap-1.5">
                <svg width="18" height="4" aria-hidden="true"><line x1="0" x2="18" y1="2" y2="2" stroke={l.color} strokeWidth="2" strokeDasharray={l.dash ? "6 3" : undefined} /></svg>
                {l.name}{value !== null && <b className="font-medium tabular-nums text-slate-100">{fmt(value)} {yUnit}</b>}
              </span>
            );
          })}
        </span>
      </figcaption>
    </figure>
  );
}

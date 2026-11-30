"use client";
/**
 * 📈 USAGEVIEW3 (J, 29 Nov 2026): "is each coordinator getting cheaper?" on the usage page. One dot per coordinator,
 * sized to nothing but placed at everything it and its chats spent, oldest left; the dots joined, a dashed line at the
 * average, a bright line for the trend, and the sentence above. Hover (or click to keep) a dot for its name and
 * total. 📊 USAGEVIEW4 (J, 30 Nov): the coordinator-to-chats molecule is gone; each chat's own skill tree sits over the
 * bars at the top instead (ChatTree.tsx). Numbers: cost.ts.
 */
import * as React from "react";
import { costDots, costLine, costSays } from "./cost";
import type { NowStack } from "./now";
import { short } from "./model";

const INK = "#ece6ff", MUTED = "#a99fc4", LINE = "rgba(190,170,255,0.22)", TREND = "#f5f0ff", AVG = "#ffd34d";
const W = 900, H = 250, L = 54, R = 18, T = 24, B = 38;

export function CostGraph({ stacks }: { stacks: NowStack[] }) {
  const dots = React.useMemo(() => costDots(stacks), [stacks]);
  const line = React.useMemo(() => costLine(dots), [dots]);
  const [hover, setHover] = React.useState<string | null>(null);
  const [pin, setPin] = React.useState<string | null>(null);
  if (!dots.length) return <p style={{ color: MUTED, fontSize: 13 }}>No coordinator has been measured yet.</p>;
  const top = niceTop(Math.max(1, ...dots.map((d) => d.tokens), line ? line.avg : 0));
  const X = (i: number) => L + (dots.length === 1 ? (W - L - R) / 2 : (i / (dots.length - 1)) * (W - L - R));
  const Y = (v: number) => T + (1 - Math.max(0, v) / top) * (H - T - B);
  const open = hover ?? pin;
  const last = dots.length - 1, every = Math.max(1, Math.ceil(dots.length / 12));
  const hi = dots.reduce((m, d, i) => (d.tokens > dots[m]!.tokens ? i : m), 0), lo = dots.reduce((m, d, i) => (d.tokens < dots[m]!.tokens ? i : m), 0);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * top);
  return (
    <div data-cost-graph={dots.length} data-cost-verdict={line?.verdict ?? "none"} onMouseLeave={() => setHover(null)} style={{ position: "relative", marginTop: 6 }}>
      <p data-cost-says="" className="m-0" style={{ fontSize: 15, fontWeight: 700 }}>{costSays(line, dots)}</p>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", maxHeight: 300, overflow: "visible" }}>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={LINE} strokeWidth={1} />
            <text x={L - 8} y={Y(v) + 4} textAnchor="end" fill={MUTED} fontSize={11}>{short(v)}</text>
          </g>
        ))}
        {line ? (
          <>
            <line data-cost-avg={Math.round(line.avg)} x1={L} x2={W - R} y1={Y(line.avg)} y2={Y(line.avg)} stroke={AVG} strokeWidth={1.4} strokeDasharray="6 5" opacity={0.85} />
            <text x={L + 6} y={Y(line.avg) - 6} textAnchor="start" fill={AVG} fontSize={11} fontWeight={700}>average {short(line.avg)}</text>
            <line data-cost-trend={line.verdict} x1={X(0)} x2={X(dots.length - 1)} y1={Y(line.a)} y2={Y(line.a + line.b * (dots.length - 1))} stroke={TREND} strokeWidth={2.2} opacity={0.9} />
          </>
        ) : null}
        <polyline points={dots.map((d, i) => `${X(i)},${Y(d.tokens)}`).join(" ")} fill="none" stroke="rgba(236,230,255,0.45)" strokeWidth={1.4} strokeDasharray="2 4" strokeLinecap="round" />
        {dots.map((d, i) => {
          const on = d.id === open, named = on || i === last || (last - i) % every === 0, valued = on || i === 0 || i === last || i === hi || i === lo;
          return (
            <g key={d.id} data-cost-dot={d.label} data-tokens={d.tokens} style={{ cursor: "pointer" }} onMouseEnter={() => setHover(d.id)} onClick={() => setPin((p) => (p === d.id ? null : d.id))}>
              <circle cx={X(i)} cy={Y(d.tokens)} r={18} fill="transparent" />
              <circle cx={X(i)} cy={Y(d.tokens)} r={on ? 9 : dots.length > 20 ? 5 : 7} fill={d.colour} stroke={d.live ? "#fff" : "rgba(8,3,20,.9)"} strokeWidth={d.live ? 2 : 1.5} style={{ filter: `drop-shadow(0 0 ${on ? 10 : 5}px ${d.colour})` }} />
              {valued ? <text x={X(i)} y={Y(d.tokens) - 14} textAnchor="middle" fill={INK} fontSize={11} fontWeight={700} style={{ pointerEvents: "none" }}>{short(d.tokens)}</text> : null}
              {named ? <text x={X(i)} y={H - B + 18} textAnchor="middle" fill={on ? INK : MUTED} fontSize={11.5} fontWeight={on ? 800 : 600} style={{ pointerEvents: "none" }}>{d.emoji} {d.label}</text> : null}
            </g>
          );
        })}
      </svg>
      <div style={{ fontSize: 10.5, color: MUTED }}>One dot per coordinator: it and all its chats · dashed gold: average · bright line: trend (a live coordinator is still spending, so it stays out of both) · hover a dot for its name and total, click to keep it marked</div>
    </div>
  );
}

function niceTop(v: number): number {
  const step = 10 ** Math.floor(Math.log10(Math.max(1, v))) / 2;
  return Math.ceil(v / step) * step || 1;
}

"use client";
/**
 * 📈 USAGEVIEW3 (J, 29 Nov 2026): "is each coordinator getting cheaper?" on the usage page. One dot per coordinator,
 * sized to nothing but placed at everything it and its chats spent, oldest left; the dots joined, a dashed line at the
 * average, a bright line for the trend, and the sentence above. Hover (or click to pin) a dot and its chats open as a
 * small molecule: its kits in the middle, each chat an atom in its colour bonded to the kits it wears, with its tokens
 * and uptime (first message to last). Numbers: cost.ts.
 */
import * as React from "react";
import { KitIcon } from "../skilltree/KitIcon";
import { kitById } from "../skilltree/kits";
import { costDots, costLine, costSays, molecule, uptimeWords, type CostDot } from "./cost";
import type { NowStack } from "./now";
import { short } from "./model";

const INK = "#ece6ff", MUTED = "#a99fc4", LINE = "rgba(190,170,255,0.22)", TREND = "#f5f0ff", AVG = "#ffd34d";
const W = 900, H = 250, L = 54, R = 18, T = 24, B = 38;

export function CostGraph({ stacks, uptime }: { stacks: NowStack[]; uptime: (id: string) => number | null }) {
  const dots = React.useMemo(() => costDots(stacks), [stacks]);
  const line = React.useMemo(() => costLine(dots), [dots]);
  const [hover, setHover] = React.useState<string | null>(null);
  const [pin, setPin] = React.useState<string | null>(null);
  if (!dots.length) return <p style={{ color: MUTED, fontSize: 13 }}>No coordinator has been measured yet.</p>;
  const top = niceTop(Math.max(1, ...dots.map((d) => d.tokens), line ? line.avg : 0));
  const X = (i: number) => L + (dots.length === 1 ? (W - L - R) / 2 : (i / (dots.length - 1)) * (W - L - R));
  const Y = (v: number) => T + (1 - Math.max(0, v) / top) * (H - T - B);
  const open = hover ?? pin;
  const openIdx = dots.findIndex((d) => d.id === open);
  const stack = openIdx >= 0 ? stacks.find((s) => s.id === open) ?? null : null;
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
      <div style={{ fontSize: 10.5, color: MUTED }}>One dot per coordinator: it and all its chats · dashed gold: average · bright line: trend (a live coordinator is still spending, so it stays out of both) · hover a dot to open its chats, click to keep it open</div>
      {stack ? <Molecule stack={stack} dot={dots[openIdx]!} uptime={uptime} pinned={pin === stack.id} onClose={() => { setPin(null); setHover(null); }} /> : null}
    </div>
  );
}

/* ── A coordinator's chats as a molecule: its kits in the middle, each chat an atom bonded to the kits it wears. ── */
const S = 300;
function Molecule({ stack, dot, uptime, pinned, onClose }: { stack: NowStack; dot: CostDot; uptime: (id: string) => number | null; pinned: boolean; onClose: () => void }) {
  const m = React.useMemo(() => molecule(stack, uptime), [stack, uptime]);
  const [atom, setAtom] = React.useState<string | null>(null);
  const P = (v: number) => S / 2 + v * (S / 2 - 34);
  const kitAt = new Map(m.kits.map((k) => [k.id, k]));
  const lit = atom ? new Set(m.atoms.find((a) => a.id === atom)?.kits ?? []) : null;
  const total = m.atoms.reduce((s, a) => s + (a.uptime ?? 0), 0);
  return (
    <div data-cost-molecule={dot.label} data-shape={m.shape} style={{ marginTop: 8, maxWidth: 760, display: "flex", flexWrap: "wrap", gap: 10, padding: 10, borderRadius: 12, border: `1px solid ${dot.colour}88`, background: "rgba(8,3,20,0.94)", boxShadow: `0 0 24px ${dot.colour}33`, zIndex: 3 }}>
      <svg viewBox={`0 0 ${S} ${S}`} width={S} height={S} style={{ flex: "0 0 auto" }}>
        {m.bonds.map((b) => { const a = m.atoms.find((x) => x.id === b.atom)!, k = kitAt.get(b.kit)!; const on = !atom || atom === b.atom; return (
          <line key={`${b.atom}-${b.kit}`} x1={P(a.x)} y1={P(a.y)} x2={P(k.x)} y2={P(k.y)} stroke={kitById(b.kit)?.colour ?? MUTED} strokeWidth={on ? 2 : 1} opacity={on ? 0.8 : 0.18} />
        ); })}
        {m.links.map((l) => { const a = m.atoms.find((x) => x.id === l.from)!, b = m.atoms.find((x) => x.id === l.to)!; const on = !atom || atom === l.to; return (
          <line key={`${l.from}-${l.to}`} data-cost-link="" x1={P(a.x)} y1={P(a.y)} x2={P(b.x)} y2={P(b.y)} stroke={a.colour} strokeWidth={on ? 1.6 : 1} strokeDasharray="3 3" opacity={on ? 0.7 : 0.18} />
        ); })}
        {m.kits.map((k) => { const kit = kitById(k.id); const on = !lit || lit.has(k.id); return (
          <g key={k.id} data-cost-kit={k.id} opacity={on ? 1 : 0.3}>
            <title>{`${kit?.name ?? k.id}: ${k.count} chat${k.count === 1 ? "" : "s"}`}</title>
            <circle cx={P(k.x)} cy={P(k.y)} r={13} fill="rgba(14,8,30,.95)" stroke={kit?.colour ?? MUTED} strokeWidth={1.6} />
            <foreignObject x={P(k.x) - 8} y={P(k.y) - 8} width={16} height={16} style={{ pointerEvents: "none" }}><KitIcon id={k.id} size={16} /></foreignObject>
          </g>
        ); })}
        {m.atoms.map((a) => { const r = a.r * (S / 2); const on = !atom || atom === a.id; return (
          <g key={a.id} data-cost-atom={a.label} onMouseEnter={() => setAtom(a.id)} onMouseLeave={() => setAtom(null)} opacity={on ? 1 : 0.4} style={{ cursor: "default" }}>
            <circle cx={P(a.x)} cy={P(a.y)} r={r} fill={a.colour} stroke="rgba(255,255,255,.7)" strokeWidth={1} style={{ filter: `drop-shadow(0 0 6px ${a.colour})` }} />
            <text x={P(a.x)} y={P(a.y) + 4} textAnchor="middle" fontSize={Math.max(10, r * 0.9)} style={{ pointerEvents: "none" }}>{a.emoji}</text>
            <text x={P(a.x)} y={P(a.y) + r + 11} textAnchor="middle" fill={INK} fontSize={9.5} fontWeight={700} style={{ pointerEvents: "none" }}>{a.label}</text>
          </g>
        ); })}
      </svg>
      <div style={{ flex: 1, minWidth: 0, fontSize: 11.5 }}>
        <div className="flex items-center" style={{ gap: 6 }}>
          <span style={{ width: 9, height: 9, borderRadius: 9, background: dot.colour }} />
          <b style={{ fontSize: 13 }}>{dot.emoji} {dot.label}</b>
          <span style={{ color: MUTED }}>{short(dot.tokens)} tokens · {dot.chats} chat{dot.chats === 1 ? "" : "s"}</span>
          {pinned ? <button type="button" data-cost-unpin="" onClick={onClose} style={{ marginLeft: "auto", border: `1px solid ${LINE}`, borderRadius: 6, background: "transparent", color: INK, fontSize: 11, padding: "1px 7px", cursor: "pointer" }}>✕</button> : null}
        </div>
        <div style={{ color: MUTED, margin: "3px 0 6px" }}>Uptime: first message to last{total ? ` · ${uptimeWords(total)} in all` : ""}</div>
        <div style={{ maxHeight: 250, overflowY: "auto", display: "flex", flexDirection: "column", gap: 2 }}>
          {[...m.atoms].sort((p, q) => q.tokens - p.tokens).map((a) => (
            <div key={a.id} data-cost-chat={a.label} data-uptime={a.uptime ?? ""} onMouseEnter={() => setAtom(a.id)} onMouseLeave={() => setAtom(null)} className="flex items-center" style={{ gap: 6, padding: "2px 4px", borderRadius: 5, background: atom === a.id ? "rgba(190,170,255,.12)" : "transparent" }}>
              <span style={{ width: 8, height: 8, borderRadius: 8, background: a.colour, flex: "0 0 auto" }} />
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.emoji} {a.label}</span>
              <span style={{ display: "flex", gap: 2 }}>{a.kits.map((k) => <KitIcon key={k} id={k} size={11} />)}</span>
              <span style={{ width: 48, textAlign: "right", fontWeight: 700 }}>{short(a.tokens)}</span>
              <span style={{ width: 58, textAlign: "right", color: MUTED }}>⏱ {uptimeWords(a.uptime)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function niceTop(v: number): number {
  const step = 10 ** Math.floor(Math.log10(Math.max(1, v))) / 2;
  return Math.ceil(v / step) * step || 1;
}

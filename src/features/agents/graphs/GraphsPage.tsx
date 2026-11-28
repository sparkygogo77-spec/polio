"use client";
/**
 * 📈 GRAPHS (J, 28 Nov 2026: "I will want a 3d x y graph that shows the peaks of coordinator chat lengths as its own
 * trendline … then I want another line under it of maybe some bar graphs of its chats and how many tokens those used
 * represented by size and color and icon ofcourse as well as token size and name").
 *
 * One key in the C-Panel's head (`GraphsKey`) opens this page in the workspace beside the panel, alone on the nebula
 * (the board steps out of sight, as a focused model does), and Escape or ✕ puts it away. On top, each coordinator's
 * peak context over time in 3D depth, in its colour, with the line through the measured peaks and a plain sentence on
 * whether it falls; drag turns it. Under it, one row per coordinator: its chats as bars sized by tokens spent, each in
 * the chat's colour with its emoji, name and count. Live: read again every 30 s while open, from the Builder's own
 * route on this PC, else the Helper. Measured numbers only; what is missing is said on the page (model.ts).
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { ChartLine, X } from "lucide-react";
import { HELPER_ORIGIN } from "../context";
import { missing, peaks, rows, says, short, trend, type Point, type Row, type Trend, type UsageRead } from "./model";

export const useGraphs = create<{ open: boolean }>(() => ({ open: false }));
export const openGraphs = (open: boolean) => useGraphs.setState({ open });

const INK = "#ece6ff", MUTED = "#a99fc4", LINE = "rgba(190,170,255,0.22)", TREND = "#f5f0ff";
const READ_MS = 30_000;

async function readUsage(): Promise<UsageRead> {
  for (const url of ["/api/lanes/usage", `${HELPER_ORIGIN}/lanes/usage`]) {
    try {
      const r = await fetch(url, { cache: "no-store" });
      const j = (await r.json().catch(() => null)) as UsageRead | null;
      if (j && j.ok) return j;
    } catch { /* not here: the next door */ }
  }
  return { ok: false, error: "Neither this PC's Builder nor the Polio Helper answered: open the Helper to see the graphs." };
}

/** The key in the C-Panel's head: lit while the page is open. */
export function GraphsKey({ lit }: { lit: (on: boolean) => React.CSSProperties }) {
  const open = useGraphs((s) => s.open);
  return (
    <>
      <button type="button" data-panel-icon="graphs" data-graphs-key={open ? "on" : "off"} aria-pressed={open} style={lit(open)} title="Chat lengths: each coordinator's peak over time, and what its chats spent" aria-label="Chat lengths" onClick={() => openGraphs(!open)}>
        <ChartLine style={{ width: 14, height: 14 }} />
      </button>
      {open ? <GraphsStage /> : null}
    </>
  );
}

/** The workspace beside the panel (the board's pane, above the console), with the board out of sight. */
function GraphsStage() {
  const [el, setEl] = React.useState<HTMLDivElement | null>(null);
  React.useEffect(() => {
    const box = document.createElement("div");
    box.setAttribute("data-graphs-stage", "");
    Object.assign(box.style, { position: "fixed", zIndex: "46", overflow: "auto" });
    document.body.append(box);
    const veil = document.createElement("style");
    veil.setAttribute("data-graphs-veil", "");
    veil.textContent = "[data-studio-scroll]{visibility:hidden!important}";
    document.head.append(veil);
    let raf = 0, was = "";
    const fit = () => {
      const pane = document.querySelector<HTMLElement>("[data-studio-scroll]");
      const r = pane?.getBoundingClientRect() ?? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
      const below = parseFloat(getComputedStyle(pane ?? document.documentElement).getPropertyValue("--console-h")) || 0;
      const now = `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.max(120, Math.round(r.height - below))}`;
      if (now !== was) { was = now; const [l, t, w, h] = now.split(","); Object.assign(box.style, { left: `${l}px`, top: `${t}px`, width: `${w}px`, height: `${h}px` }); }
      raf = requestAnimationFrame(fit);
    };
    fit();
    setEl(box);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") openGraphs(false); };
    window.addEventListener("keydown", esc);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", esc); veil.remove(); box.remove(); };
  }, []);
  return el ? createPortal(<GraphsPage />, el) : null;
}

export function GraphsPage() {
  const [got, setGot] = React.useState<UsageRead | null>(null);
  React.useEffect(() => {
    let live = true;
    const read = () => void readUsage().then((u) => { if (live) setGot((was) => (u.ok || !was?.ok ? u : was)); });
    read();
    const t = window.setInterval(read, READ_MS);
    return () => { live = false; window.clearInterval(t); };
  }, []);
  const chats = got?.ok ? got.chats : [];
  const pts = React.useMemo(() => peaks(chats), [chats]);
  const t = React.useMemo(() => trend(pts), [pts]);
  const rs = React.useMemo(() => rows(chats), [chats]);
  const gaps = React.useMemo(() => missing(chats), [chats]);
  return (
    <div data-graphs-page="" data-trend={t?.verdict ?? "none"} style={{ color: INK, padding: "18px 22px 28px", maxWidth: 1200, margin: "0 auto", fontFamily: "inherit" }}>
      <div className="flex items-center" style={{ gap: 10 }}>
        <ChartLine style={{ width: 18, height: 18, color: TREND }} />
        <h2 className="m-0" style={{ fontSize: 17, fontWeight: 800, letterSpacing: 0.2 }}>Chat lengths</h2>
        {got?.ok && got.updated ? <span style={{ fontSize: 11, color: MUTED }}>read {new Date(got.updated).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span> : null}
        <button type="button" data-graphs-close="" aria-label="Close" title="Close (Esc)" onClick={() => openGraphs(false)} style={{ marginLeft: "auto", width: 28, height: 28, borderRadius: 8, border: `1px solid ${LINE}`, background: "rgba(10,4,24,0.6)", color: INK, display: "grid", placeItems: "center", cursor: "pointer" }}><X style={{ width: 14, height: 14 }} /></button>
      </div>
      {!got ? <p style={{ color: MUTED, fontSize: 13 }}>Reading…</p> : !got.ok ? <p data-graphs-error="" style={{ color: MUTED, fontSize: 13 }}>{got.error}</p> : (
        <>
          <p data-graphs-says="" className="m-0" style={{ marginTop: 8, fontSize: 15, fontWeight: 700 }}>{says(t)}</p>
          <Peaks3D pts={pts} t={t} />
          {gaps.length ? <ul data-graphs-missing="" className="m-0" style={{ padding: "0 0 0 16px", fontSize: 11.5, color: MUTED, lineHeight: 1.5 }}>{gaps.map((g) => <li key={g}>{g}</li>)}</ul> : null}
          <h3 className="m-0" style={{ marginTop: 22, fontSize: 14, fontWeight: 800 }}>What each coordinator's chats spent</h3>
          <p className="m-0" style={{ fontSize: 11.5, color: MUTED }}>Tokens each chat spent in all; the tallest bar in a row is that row's biggest chat, and the numbers compare across rows. Newest coordinator on top.</p>
          <Bars rs={rs} />
        </>
      )}
    </div>
  );
}

/* ── The 3D peaks: x time, y tokens, a little depth; drag turns it. ── */
type V3 = [number, number, number];
/* The grid wall stands in the spheres' own plane (z 0), so a height reads straight against its ticks; the floor runs out in front. */
const FRONT = -0.7;

function Peaks3D({ pts, t }: { pts: Point[]; t: Trend | null }) {
  const wrap = React.useRef<HTMLDivElement>(null);
  const [w, setW] = React.useState(900);
  const [turn, setTurn] = React.useState({ yaw: -0.42, pitch: 0.32 });
  const [hover, setHover] = React.useState<{ p: Point; x: number; y: number } | null>(null);
  const drag = React.useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  React.useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(320, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const h = Math.round(Math.min(440, Math.max(280, w * 0.42)));
  if (!pts.length) return <p style={{ color: MUTED }}>No coordinator has been measured yet.</p>;
  const t0 = pts[0]!.at, t1 = pts[pts.length - 1]!.at || t0 + 1, span = Math.max(1, t1 - t0);
  const top = niceTop(Math.max(...pts.map((p) => p.tokens)));
  const X = (at: number) => ((at - t0) / span) * 2 - 1, Y = (v: number) => v / top - 0.5;
  const k = Math.min(w / 2.7, h / 1.35), cy = Math.cos(turn.yaw), sy = Math.sin(turn.yaw), cp = Math.cos(turn.pitch), sp = Math.sin(turn.pitch);
  const P = ([x, y, z]: V3): [number, number, number] => {
    const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
    const y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;
    const s = 4 / (4 + z2);
    return [w / 2 + x1 * s * k, h / 2 + 10 - y2 * s * k, s];
  };
  const path = (vs: V3[]) => vs.map((v, i) => { const [x, y] = P(v); return `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`; }).join("") + "Z";
  const floor = -0.5, back = 0, front = FRONT;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * top);
  const days = dayTicks(t0, t1);
  const ribbon = t ? ([[X(t.from), Y(t.a + t.b * t.from)], [X(t.to), Y(t.a + t.b * t.to)]] as const) : null;
  const newest = pts[pts.length - 1]!, tallest = pts.reduce((m, p) => (p.tokens > m.tokens ? p : m), pts[0]!);
  return (
    <div ref={wrap} data-graphs-peaks={pts.length} style={{ position: "relative", marginTop: 6, touchAction: "none", cursor: drag.current ? "grabbing" : "grab", userSelect: "none" }}
      onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, ...turn }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { const d = drag.current; if (!d) return; setTurn({ yaw: clamp(d.yaw + (e.clientX - d.x) / 300, -0.9, 0.9), pitch: clamp(d.pitch + (e.clientY - d.y) / 300, 0.05, 0.75) }); }}
      onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
      <svg width={w} height={h} role="img" aria-label="Each coordinator's peak context over time" style={{ display: "block", overflow: "visible" }}>
        <defs>
          {pts.map((p) => (
            <radialGradient key={p.id} id={`gs-${p.id}`} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity={0.95} />
              <stop offset="35%" stopColor={p.colour} />
              <stop offset="100%" stopColor={p.colour} stopOpacity={0.55} />
            </radialGradient>
          ))}
        </defs>
        {/* The floor and the back wall, thin lines on the nebula. */}
        <path d={path([[-1, floor, front], [1, floor, front], [1, floor, back], [-1, floor, back]])} fill="rgba(120,90,220,0.10)" stroke={LINE} />
        <path d={path([[-1, floor, back], [1, floor, back], [1, 0.5, back], [-1, 0.5, back]])} fill="rgba(120,90,220,0.05)" stroke={LINE} />
        {ticks.map((v) => { const [a, b] = [P([-1, Y(v), back]), P([1, Y(v), back])]; const [l1, l2] = P([-1, Y(v), back]); return (
          <g key={v}>
            <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={LINE} strokeDasharray={v ? "3 4" : undefined} />
            <text x={l1 - 8} y={l2 + 4} textAnchor="end" fill={MUTED} fontSize={11}>{short(v)}</text>
          </g>
        ); })}
        {days.map((d) => { const [a, b] = [P([X(d), floor, front]), P([X(d), floor, back])]; return (
          <g key={d}>
            <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={LINE} strokeDasharray="2 5" />
            <text x={a[0]} y={a[1] + 16} textAnchor="middle" fill={MUTED} fontSize={11}>{new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</text>
          </g>
        ); })}
        {/* The trendline as a ribbon with depth, through the measured peaks only. */}
        {ribbon ? (
          <g data-graphs-trend={t!.verdict}>
            <path d={path([[ribbon[0][0], ribbon[0][1], -0.24], [ribbon[1][0], ribbon[1][1], -0.24], [ribbon[1][0], ribbon[1][1], 0], [ribbon[0][0], ribbon[0][1], 0]])} fill="rgba(245,240,255,0.16)" stroke="rgba(245,240,255,0.35)" />
            {(() => { const [a, b] = [P([ribbon[0][0], ribbon[0][1], -0.03]), P([ribbon[1][0], ribbon[1][1], -0.03])]; return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={TREND} strokeWidth={2} strokeLinecap="round" />; })()}
          </g>
        ) : null}
        {/* Each coordinator: a shadow on the floor, a drop line, and its sphere in its colour (hollow: ended after a compaction). */}
        {pts.map((p) => {
          const [x, y, s] = P([X(p.at), Y(p.tokens), -0.03]), [fx, fy] = P([X(p.at), floor, -0.03]), r = 7 * s;
          return (
            <g key={p.id} data-graphs-point={p.label} data-measured={p.measured ? "1" : "0"} onPointerEnter={() => setHover({ p, x, y })} onPointerLeave={() => setHover((hv) => (hv?.p.id === p.id ? null : hv))}>
              <ellipse cx={fx} cy={fy} rx={r * 1.2} ry={r * 0.45} fill="rgba(0,0,0,0.45)" />
              <line x1={fx} y1={fy} x2={x} y2={y} stroke={p.colour} strokeOpacity={0.45} strokeWidth={1} />
              {p.measured ? <circle cx={x} cy={y} r={r} fill={`url(#gs-${p.id})`} stroke="#0b0418" strokeWidth={2} paintOrder="stroke" />
                : <circle cx={x} cy={y} r={r - 1} fill="#0b0418" stroke={p.colour} strokeWidth={2} />}
              <circle cx={x} cy={y} r={Math.max(14, r + 6)} fill="transparent" />
            </g>
          );
        })}
        {[newest, ...(tallest.id !== newest.id ? [tallest] : [])].map((p) => { const [x, y, s] = P([X(p.at), Y(p.tokens), -0.03]); return (
          <text key={`l-${p.id}`} x={x} y={y - 7 * s - 8} textAnchor="middle" fill={INK} fontSize={11.5} fontWeight={700} style={{ pointerEvents: "none" }}>{p.emoji} {p.label} · {short(p.tokens)}</text>
        ); })}
      </svg>
      {hover ? (
        <div data-graphs-tip="" style={{ position: "absolute", left: clamp(hover.x + 12, 0, w - 220), top: Math.max(0, hover.y - 64), width: 210, padding: "7px 9px", borderRadius: 8, border: `1px solid ${LINE}`, background: "rgba(8,3,20,0.92)", fontSize: 12, pointerEvents: "none" }}>
          <div style={{ fontWeight: 800 }}><span style={{ display: "inline-block", width: 9, height: 9, borderRadius: 9, background: hover.p.colour, marginRight: 6 }} />{hover.p.emoji} {hover.p.label}</div>
          <div style={{ color: MUTED }}>{new Date(hover.p.at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div>
          <div>{hover.p.measured ? `Peak ${short(hover.p.tokens)} tokens` : `Ended at ${short(hover.p.tokens)} after ${hover.p.compactions} compaction${hover.p.compactions === 1 ? "" : "s"}; peak not recorded`}</div>
        </div>
      ) : null}
      <div style={{ position: "absolute", right: 4, bottom: 0, fontSize: 10.5, color: MUTED, pointerEvents: "none" }}>Drag to turn · solid: measured peak · hollow: ended after a compaction</div>
    </div>
  );
}

/* ── One row per coordinator: its chats as bars sized by tokens, each row on its own scale (one 164M chat would flatten every other row). ── */
const BAR_H = 120;
function Bars({ rs }: { rs: Row[] }) {
  if (!rs.length) return <p style={{ color: MUTED, fontSize: 13 }}>No coordinator has started a measured chat yet.</p>;
  return (
    <div data-graphs-rows={rs.length} style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 10 }}>
      {rs.map((r) => { const most = Math.max(1, ...r.bars.map((b) => b.tokens)); return (
        <section key={r.id} data-graphs-row={r.label} style={{ borderTop: `1px solid ${LINE}`, paddingTop: 8 }}>
          <div className="flex items-baseline" style={{ gap: 8, fontSize: 12.5 }}>
            <span style={{ width: 10, height: 10, borderRadius: 10, background: r.colour, alignSelf: "center", boxShadow: `0 0 8px ${r.colour}` }} />
            <b>{r.emoji} {r.label}</b>
            <span style={{ color: MUTED }}>{r.bars.length} chat{r.bars.length === 1 ? "" : "s"} · {short(r.bars.reduce((s, b) => s + b.tokens, 0))} tokens{r.unmeasured ? ` · ${r.unmeasured} not read yet` : ""}</span>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 6, overflowX: "auto", padding: "6px 2px 2px" }}>
            {r.bars.map((b) => {
              const hpx = Math.max(3, Math.round((b.tokens / most) * BAR_H));
              return (
                <div key={b.id} data-graphs-bar={b.label} data-tokens={b.tokens} title={`${b.emoji} ${b.label}: ${b.tokens.toLocaleString()} tokens`} style={{ flex: "0 0 auto", width: 58, display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                  <span style={{ fontSize: 15, lineHeight: "18px" }}>{b.emoji || "·"}</span>
                  <span style={{ fontSize: 10.5, color: INK, fontWeight: 700 }}>{short(b.tokens)}</span>
                  <span style={{ width: 26, height: hpx, borderRadius: "4px 4px 0 0", background: `linear-gradient(180deg, ${b.colour}, ${b.colour}aa)`, boxShadow: `0 0 10px ${b.colour}55` }} />
                  <span style={{ fontSize: 10, color: MUTED, maxWidth: 58, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{b.label}</span>
                </div>
              );
            })}
          </div>
        </section>
      ); })}
    </div>
  );
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
function niceTop(v: number): number {
  const step = 10 ** Math.floor(Math.log10(Math.max(1, v))) / 2;
  return Math.ceil(v / step) * step || 1;
}
function dayTicks(t0: number, t1: number): number[] {
  const days = (t1 - t0) / 86_400_000, every = days > 40 ? 14 : days > 14 ? 7 : days > 5 ? 3 : 1;
  const start = new Date(t0); start.setHours(0, 0, 0, 0);
  const out: number[] = [];
  for (let d = start.getTime() + 86_400_000; d < t1; d += every * 86_400_000) out.push(d);
  return out;
}

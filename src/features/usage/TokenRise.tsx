"use client";
/**
 * 📈 TOKENRISE (J, 8 Dec 2026: "ineed to be able to see which of my chats are spiking in usage … the icons of the chats
 * rise according to their tokens but their all moving in time in accordance to eachother and i can swap to anotehr pane
 * or view them all in once, and instead the chat panes open below the hovered or selected icon … when a chat is done its
 * left behind and stopped and i have one continuous stream and each phase of coordiantors is marked somehow … grow icon
 * size based on how heavy it is on my pc by GB or MB but update frequently"):
 *
 * the race. Every chat is its icon on one clock: a working chat rides at "now", as high as its tokens, its trail behind
 * it; a finished chat stays where it stopped. The icon's size is its memory on this PC (read every 5 s). A chat that spent
 * a lot in the last 10 minutes glows and is named at the top. Each coordinator's stretch is a band over the clock.
 * Hover an icon (or click to keep it) and its pane opens under it. "All" shows every chat; "One" shows one, ◀ ▶ swaps.
 * Numbers: riseMath.ts. Tokens: TOKENGRAPH's shared read (graph/useTokens.ts). Memory: the Helper's /lanes/chats.
 */
import * as React from "react";
import { create } from "zustand";
import { useTokenStore, useTokensLive } from "../agents/graph/useTokens";
import { tok, type TokenChat } from "../agents/graph/tokenLay";
import { readRunningNow } from "../agents/running/RunningOnPc";
import { mbOfChat, type RunningNow } from "../agents/running/running";
import type { UsageChat } from "../agents/graphs/model";
import { memWords, riseLay, spentLately, SPIKE_TOKENS, stepChat, totalOf, type RiseChat, type RiseView, type Stretch } from "./riseMath";

const INK = "#ece6ff", MUTED = "#a99fc4", GRID = "rgba(190,170,255,0.14)", HOT = "#ff7a59";
const GH = 300, BAND_H = 16, AXIS_H = 18, PANE_ROOM = 178, PANE_W = 260;
const MEM_MS = 5_000, TICK_MS = 2_000;
/** A chat with no usage row counts as working while its last step is this recent. */
const QUIET_MS = 20 * 60_000;

type Seed = { usage?: UsageChat[]; mb?: Record<string, number | null> };
const useRiseSeed = create<{ seed: Seed | null }>(() => ({ seed: null }));

/** The memory read, shared, every 5 s while the race is on the page. */
function useMemLive(): RunningNow | null {
  const [got, setGot] = React.useState<RunningNow | null>(null);
  React.useEffect(() => {
    let live = true;
    const read = () => { if (!document.hidden) void readRunningNow().then((r) => { if (live && r) setGot(r); }); };
    read();
    const t = window.setInterval(read, MEM_MS);
    return () => { live = false; window.clearInterval(t); };
  }, []);
  return got;
}

function toRise(tc: TokenChat, u: UsageChat | undefined, mb: number | null, now: number): RiseChat {
  const last = tc.steps.reduce((a, s) => Math.max(a, s.at), 0);
  return {
    id: tc.id, label: u ? (u.kind === "coordinator" && u.n !== null ? `C${u.n}` : u.code || u.name || "chat") : tc.id.slice(-6),
    emoji: u?.emoji || "💬", colour: u?.colour || "#b9a7ff", kind: u?.kind ?? "lane", runBy: u?.runBy ?? null,
    live: u ? u.live : now - last < QUIET_MS, mb, steps: tc.steps.map((s) => ({ at: s.at, tokens: s.tokens })),
  };
}

export function TokenRise({ usage }: { usage: UsageChat[] }) {
  useTokensLive();
  const read = useTokenStore((s) => s.read);
  const seed = useRiseSeed((s) => s.seed);
  const mem = useMemLive();
  const box = React.useRef<HTMLDivElement>(null);
  const [w, setW] = React.useState(900);
  const [now, setNow] = React.useState(() => Date.now());
  const [view, setView] = React.useState<RiseView>("all");
  const [one, setOne] = React.useState<string | null>(null);
  const [hover, setHover] = React.useState<string | null>(null);
  const [pin, setPin] = React.useState<string | null>(null);
  React.useEffect(() => {
    (window as unknown as { __tokenrise?: unknown }).__tokenrise = { seed: (s: Seed) => useRiseSeed.setState({ seed: { ...useRiseSeed.getState().seed, ...s } }) };
    const t = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(t);
  }, []);
  React.useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setW(Math.max(360, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rows = seed?.usage ?? usage;
  const clock = read && read.ok ? Math.max(now, read.now) : now;
  const all: RiseChat[] = React.useMemo(() => {
    const byId = new Map(rows.map((u) => [u.id, u]));
    const tcs = read && read.ok ? read.chats.filter((c) => c.steps.length) : [];
    return tcs.map((tc) => {
      const mb = seed?.mb && tc.id in seed.mb ? seed.mb[tc.id]! : mbOfChat(mem, tc.id);
      return toRise(tc, byId.get(tc.id), mb, clock);
    });
  }, [read, rows, seed, mem, clock]);
  const stretches: Stretch[] = React.useMemo(() => rows.filter((u) => u.kind === "coordinator" && u.from).map((u) => ({
    id: u.id, label: u.n !== null ? `C${u.n}` : u.code || u.name, colour: u.colour || "#b9a7ff",
    from: Date.parse(u.from!), to: u.live || !u.to ? null : Date.parse(u.to),
  })).filter((s) => Number.isFinite(s.from)), [rows]);

  const ids = React.useMemo(() => [...all].sort((a, b) => spentLately(b, clock) - spentLately(a, clock) || totalOf(b) - totalOf(a)).map((c) => c.id), [all, clock]);
  const cur = view === "one" ? (one && ids.includes(one) ? one : pin && ids.includes(pin) ? pin : ids[0] ?? null) : null;
  const shown = view === "one" ? all.filter((c) => c.id === cur) : all;
  const rowsOfBands = Math.max(1, ...riseLay([], stretches, w, GH, clock).bands.map((b) => b.row + 1));
  const top = rowsOfBands * BAND_H + 6;
  const l = React.useMemo(() => riseLay(shown, stretches, w, GH, clock), [shown, stretches, w, clock]);
  const byId = new Map(all.map((c) => [c.id, c]));
  const spiking = all.filter((c) => spentLately(c, clock) >= SPIKE_TOKENS).sort((a, b) => spentLately(b, clock) - spentLately(a, clock));
  const open = hover ?? pin;
  const oi = open ? l.icons.find((i) => i.id === open) : null;
  const oc = open ? byId.get(open) : null;
  const time = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  const btn = (on: boolean): React.CSSProperties => ({ height: 24, padding: "0 10px", borderRadius: 8, border: `1px solid ${on ? "#cdbfff" : GRID}`, background: on ? "rgba(185,167,255,0.22)" : "rgba(10,4,24,0.5)", color: INK, fontSize: 12, fontWeight: 700, cursor: "pointer" });

  return (
    <div ref={box} data-token-rise="" data-rise-view-now={view} data-chats={shown.length} style={{ position: "relative", marginTop: 8, color: INK }}>
      <div className="flex items-center" style={{ gap: 8, fontSize: 12, color: MUTED, marginBottom: 6, flexWrap: "wrap" }}>
        <button type="button" data-rise-view="all" aria-pressed={view === "all"} style={btn(view === "all")} onClick={() => setView("all")}>All at once</button>
        <button type="button" data-rise-view="one" aria-pressed={view === "one"} style={btn(view === "one")} onClick={() => { setView("one"); if (!one && pin) setOne(pin); }}>One chat</button>
        {view === "one" ? (
          <>
            <button type="button" data-rise-step="-1" aria-label="Previous chat" style={btn(false)} onClick={() => setOne(stepChat(ids, cur, -1))}>◀</button>
            <span data-rise-one={cur ?? ""} style={{ color: INK, fontWeight: 800 }}>{cur ? `${byId.get(cur)!.emoji} ${byId.get(cur)!.label}` : "no chat"}</span>
            <button type="button" data-rise-step="1" aria-label="Next chat" style={btn(false)} onClick={() => setOne(stepChat(ids, cur, 1))}>▶</button>
          </>
        ) : null}
        <span data-rise-spiking={spiking.length} style={{ marginLeft: "auto" }}>
          {!read ? "Reading every chat's steps…" : !read.ok ? read.error : spiking.length
            ? <>Spiking now: {spiking.slice(0, 4).map((c) => <b key={c.id} style={{ color: HOT, marginLeft: 6 }}>{c.emoji} {c.label} +{tok(spentLately(c, clock))}</b>)}<span> in 10 min</span></>
            : "No chat is spiking (2M+ tokens in 10 min)"}
        </span>
      </div>
      <div style={{ fontSize: 11, color: MUTED, marginBottom: 4 }}>Height is tokens · size is memory on this PC · a finished chat stays where it stopped · hover or click an icon for its pane</div>
      <div data-rise-stage="" style={{ position: "relative", height: top + GH + AXIS_H + PANE_ROOM }} onClick={(e) => { if (e.target === e.currentTarget) setPin(null); }}>
        <svg width={w} height={top + GH + AXIS_H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
          {l.bands.map((b) => (
            <g key={b.id} data-rise-phase={b.label}>
              <rect x={b.x0} y={b.row * BAND_H} width={b.x1 - b.x0} height={BAND_H - 3} rx={4} fill={b.colour} opacity={0.32} />
              <text x={b.x0 + 4} y={b.row * BAND_H + 10} fontSize={10} fontWeight={800} fill={INK}>{b.label}</text>
              <rect x={b.x0} y={top} width={Math.max(1, b.x1 - b.x0)} height={GH} fill={b.colour} opacity={0.05} />
              <line x1={b.x0} x2={b.x0} y1={b.row * BAND_H} y2={top + GH} stroke={b.colour} strokeDasharray="3 4" opacity={0.6} />
            </g>
          ))}
          <g transform={`translate(0 ${top})`}>
            {[0.25, 0.5, 0.75, 1].map((f) => { const y = GH - f * (GH - 40); return <g key={f}><line x1={0} x2={w} y1={y} y2={y} stroke={GRID} /><text x={2} y={y - 3} fontSize={9} fill={MUTED} opacity={0.7}>{tok(l.top * f)}</text></g>; })}
            <line x1={0} x2={w} y1={GH} y2={GH} stroke={GRID} />
            <text x={0} y={GH + 13} fontSize={9} fill={MUTED}>{time(l.t0)}</text>
            <text x={w - 40} y={GH + 13} fontSize={9} fill={MUTED} textAnchor="end">now {time(l.t1)}</text>
            {l.icons.map((i) => {
              const c = byId.get(i.id)!;
              const d = i.trail.map((p, k) => `${k ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
              return <path key={i.id} data-rise-trail={i.id} d={d} fill="none" stroke={c.colour} strokeWidth={open === i.id ? 2.4 : 1.4} opacity={open && open !== i.id ? 0.25 : i.done ? 0.45 : 0.85} strokeLinejoin="round" />;
            })}
          </g>
        </svg>
        {l.icons.map((i) => {
          const c = byId.get(i.id)!, hot = i.spike >= SPIKE_TOKENS;
          return (
            <button key={i.id} type="button" data-rise-icon={i.id} data-rise-total={i.total} data-rise-y={(GH - i.y).toFixed(1)} data-rise-r={i.r} data-rise-done={i.done ? "1" : "0"} data-rise-hot={hot ? "1" : "0"}
              aria-label={`${c.label}: ${tok(i.total)} tokens, ${memWords(c.mb)}`} aria-pressed={pin === i.id}
              onMouseEnter={() => setHover(i.id)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i.id)} onBlur={() => setHover(null)}
              onClick={() => setPin((p) => (p === i.id ? null : i.id))}
              style={{
                position: "absolute", left: 0, top: 0, width: i.r * 2, height: i.r * 2, borderRadius: "50%", padding: 0, cursor: "pointer",
                transform: `translate(${i.x - i.r}px, ${top + i.y - i.r}px)`, transition: "transform 1.2s linear, width .6s, height .6s",
                background: `radial-gradient(circle at 35% 30%, ${c.colour}, ${c.colour}66)`, border: `2px solid ${pin === i.id ? "#fff" : hot ? HOT : c.colour}`,
                boxShadow: hot ? `0 0 14px ${HOT}` : `0 0 6px ${c.colour}88`, opacity: i.done ? 0.5 : 1, filter: i.done ? "grayscale(.6)" : "none",
                display: "grid", placeItems: "center", fontSize: Math.max(10, i.r * 0.95), lineHeight: 1, zIndex: open === i.id ? 3 : i.done ? 1 : 2,
              }}>
              <span aria-hidden>{c.emoji}</span>
            </button>
          );
        })}
        {oi && oc ? (
          <div data-rise-pane={oc.id} style={{
            position: "absolute", zIndex: 5, width: PANE_W, top: top + oi.y + oi.r + 6, left: Math.max(0, Math.min(w - PANE_W, oi.x - PANE_W / 2)),
            padding: "9px 11px", borderRadius: 10, background: "rgba(14,6,30,0.96)", border: `1px solid ${oc.colour}`, boxShadow: `0 6px 22px rgba(0,0,0,.5)`, fontSize: 12, lineHeight: 1.45, pointerEvents: pin === oc.id ? "auto" : "none",
          }}>
            <div style={{ fontWeight: 800, fontSize: 13 }}>{oc.emoji} {oc.label} <span style={{ color: MUTED, fontWeight: 600 }}>· {oi.done ? "finished, stopped here" : "working"}</span></div>
            <div><span style={{ color: MUTED }}>Tokens</span> <b data-rise-pane-tokens="">{tok(oi.total)}</b> · <span style={{ color: oi.spike >= SPIKE_TOKENS ? HOT : MUTED }}>+{tok(oi.spike)} in the last 10 min</span></div>
            <div><span style={{ color: MUTED }}>Memory on this PC</span> <b data-rise-pane-mem="">{memWords(oc.mb)}</b></div>
            <div style={{ color: MUTED }}>{oc.steps.length} steps · {oc.kind === "coordinator" ? "coordinator" : oc.runBy ? `run by ${byId.get(oc.runBy)?.label ?? "its coordinator"}` : "lane"}{oc.steps.length ? ` · last step ${time(Math.max(...oc.steps.map((s) => s.at)))}` : ""}</div>
            {pin === oc.id ? <div style={{ color: MUTED, fontSize: 11, marginTop: 3 }}>Kept open: click the icon again or the empty graph to close.</div> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

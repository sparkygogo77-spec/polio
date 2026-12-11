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
 * Numbers: riseMath.ts. Tokens: TOKENGRAPH's shared read (graph/useTokens.ts). Memory and CPU: the Helper's live
 * /lanes/load every 3 s (📈 TOKENRISE2), or its once-a-minute /lanes/chats on a Helper not yet updated.
 */
import * as React from "react";
import { create } from "zustand";
import { useTokenStore, useTokensLive } from "../agents/graph/useTokens";
import { tok, type TokenChat, type TokenTurn } from "../agents/graph/tokenLay";
import { HELPER_ORIGIN } from "../agents/context";
import { readRunningNow } from "../agents/running/RunningOnPc";
import type { RunningNow } from "../agents/running/running";
import type { UsageChat } from "../agents/graphs/model";
import { activeMs, isSpan, minutesWords, modelName, perMinute, SPANS, toolColour, turnGroups, type SpanId } from "./usageFacts";
import { cpuWords, heaviest, memWords, partsWords, ringFrac, riseLay, spentLately, SPIKE_TOKENS, stepChat, totalOf, type LoadPart, type RiseChat, type RiseView, type Stretch } from "./riseMath";

const INK = "#ece6ff", MUTED = "#a99fc4", GRID = "rgba(190,170,255,0.14)", HOT = "#ff7a59", CPU = "#5fe1ff";
const GH = 300, BAND_H = 16, AXIS_H = 18, PANE_ROOM = 200, PANE_W = 260, PANE_WIDE = 360;
const SPAN_KEY = "polio.usage.span";
/** 📈 TOKENRISE2: memory and CPU are read this often (the Helper shares one look for 2 s). */
export const LOAD_MS = 3_000;
const TICK_MS = 2_000;
/** A chat with no usage row counts as working while its last step is this recent. */
const QUIET_MS = 20 * 60_000;

type Seed = { usage?: UsageChat[]; mb?: Record<string, number | null>; cpu?: Record<string, number | null> };
const useRiseSeed = create<{ seed: Seed | null }>(() => ({ seed: null }));

/** One chat's programs, summed: memory, the chat's own part, its jobs by kind, CPU. */
type Agg = { mb: number; ownMb: number; parts: LoadPart[]; cpu: number | null };
/** "live": the Helper's /lanes/load; "file": an older Helper's chats-now.json (memory only, about once a minute). */
export type Load = { from: "live" | "file"; at: number; by: Map<string, Agg> };

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0);
function aggLive(chats: unknown[]): Map<string, Agg> {
  const by = new Map<string, Agg>();
  for (const x of chats) {
    const c = (x ?? {}) as { chat?: unknown; mb?: unknown; ownMb?: unknown; parts?: unknown; cpu?: unknown };
    if (typeof c.chat !== "string" || !c.chat) continue;
    const a = by.get(c.chat) ?? { mb: 0, ownMb: 0, parts: [], cpu: null };
    a.mb += num(c.mb);
    a.ownMb += num(c.ownMb);
    if (typeof c.cpu === "number" && Number.isFinite(c.cpu)) a.cpu = (a.cpu ?? 0) + Math.max(0, c.cpu);
    for (const y of Array.isArray(c.parts) ? c.parts : []) {
      const p = (y ?? {}) as { kind?: unknown; n?: unknown; mb?: unknown };
      if (typeof p.kind !== "string") continue;
      const same = a.parts.find((q) => q.kind === p.kind);
      if (same) { same.n += Math.max(1, num(p.n)); same.mb += num(p.mb); } else a.parts.push({ kind: p.kind.slice(0, 20), n: Math.max(1, num(p.n)), mb: num(p.mb) });
    }
    by.set(c.chat, a);
  }
  return by;
}
function aggFile(r: RunningNow): Map<string, Agg> {
  const by = new Map<string, Agg>();
  for (const c of r.chats) {
    if (!c.chat) continue;
    const a = by.get(c.chat) ?? { mb: 0, ownMb: 0, parts: [], cpu: null };
    a.mb += c.mb;
    a.ownMb += c.mb;
    by.set(c.chat, a);
  }
  return by;
}
/** The live read; "old" when this Helper has no /lanes/load yet; null when no Helper answers. */
async function readLoad(): Promise<Load | "old" | null> {
  try {
    const r = await fetch(`${HELPER_ORIGIN}/lanes/load`, { cache: "no-store" });
    if (r.status === 404) return "old";
    const j = (await r.json().catch(() => null)) as { ok?: unknown; at?: unknown; chats?: unknown } | null;
    if (!j || j.ok !== true || !Array.isArray(j.chats)) return null;
    return { from: "live", at: num(j.at) || Date.now(), by: aggLive(j.chats) };
  } catch { return null; }
}

/** Memory and CPU per chat, every 3 s while the race is on the page and the tab is in front. */
export function useLoadLive(): Load | null {
  const [got, setGot] = React.useState<Load | null>(null);
  React.useEffect(() => {
    let live = true, old = false, busy = false;
    const read = async () => {
      if (document.hidden || busy) return;
      busy = true;
      try {
        let l = old ? "old" as const : await readLoad();
        if (l === "old") {
          old = true;
          const r = await readRunningNow();
          l = r ? { from: "file", at: r.now, by: aggFile(r) } : null;
        }
        if (live && l) setGot(l);
      } finally { busy = false; }
    };
    void read();
    const t = window.setInterval(() => void read(), LOAD_MS);
    return () => { live = false; window.clearInterval(t); };
  }, []);
  return got;
}

function toRise(tc: TokenChat, u: UsageChat | undefined, load: { mb: number | null; cpu: number | null; ownMb: number | null; parts: LoadPart[] }, now: number): RiseChat {
  const last = tc.steps.reduce((a, s) => Math.max(a, s.at), 0);
  return {
    id: tc.id, label: u ? (u.kind === "coordinator" && u.n !== null ? `C${u.n}` : u.code || u.name || "chat") : tc.id.slice(-6),
    emoji: u?.emoji || "💬", colour: u?.colour || "#b9a7ff", kind: u?.kind ?? "lane", runBy: u?.runBy ?? null,
    live: u ? u.live : now - last < QUIET_MS, ...load, steps: tc.steps.map((s) => ({ at: s.at, tokens: s.tokens })),
  };
}

export function TokenRise({ usage }: { usage: UsageChat[] }) {
  useTokensLive();
  const read = useTokenStore((s) => s.read);
  const seed = useRiseSeed((s) => s.seed);
  const load = useLoadLive();
  const box = React.useRef<HTMLDivElement>(null);
  const [w, setW] = React.useState(900);
  const [now, setNow] = React.useState(() => Date.now());
  const [view, setView] = React.useState<RiseView>("all");
  const [one, setOne] = React.useState<string | null>(null);
  const [hover, setHover] = React.useState<string | null>(null);
  const [pin, setPin] = React.useState<string | null>(null);
  /* 📈 USAGEGRAPH (J, 11 Dec: "i need a slower time chart"): the clock's span, kept on this browser. */
  const [span, setSpanNow] = React.useState<SpanId>(() => { try { const v = localStorage.getItem(SPAN_KEY); return isSpan(v) ? v : "all"; } catch { return "all"; } });
  const setSpan = (v: SpanId) => { setSpanNow(v); try { localStorage.setItem(SPAN_KEY, v); } catch { /* private window */ } };
  const spanMs = SPANS.find((x) => x.id === span)?.ms ?? null;
  const [turnAt, setTurnAt] = React.useState<number | null>(null);
  React.useEffect(() => setTurnAt(null), [pin]);
  React.useEffect(() => {
    (window as unknown as { __tokenrise?: unknown }).__tokenrise = { seed: (s: Seed) => useRiseSeed.setState({ seed: { ...useRiseSeed.getState().seed, ...s } }) };
    const t = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(t);
  }, []);
  React.useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    /* 📈 TOKENRISE2: the race is as wide as its box (it was 360 px at least, so beside the docked chat panel, where the
       Usage page is about 330 px, it and its pane ran past the window's edge: J, 6 Dec, "overlapping layouts should be an
       instant no no"). */
    const ro = new ResizeObserver(() => setW(Math.max(200, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const rows = seed?.usage ?? usage;
  const clock = read && read.ok ? Math.max(now, read.now) : now;
  const all: RiseChat[] = React.useMemo(() => {
    const byId = new Map(rows.map((u) => [u.id, u]));
    const tcs = read && read.ok ? read.chats.filter((c) => c.steps.length) : [];
    return tcs.map((tc) => {
      const lc = load?.by.get(tc.id) ?? null;
      const mb = seed?.mb && tc.id in seed.mb ? seed.mb[tc.id]! : lc ? lc.mb : null;
      const cpu = seed?.cpu && tc.id in seed.cpu ? seed.cpu[tc.id]! : lc ? lc.cpu : null;
      return toRise(tc, byId.get(tc.id), { mb, cpu, ownMb: lc && mb === lc.mb ? lc.ownMb : null, parts: lc && mb === lc.mb ? lc.parts : [] }, clock);
    });
  }, [read, rows, seed, load, clock]);
  const stretches: Stretch[] = React.useMemo(() => rows.filter((u) => u.kind === "coordinator" && u.from).map((u) => ({
    id: u.id, label: u.n !== null ? `C${u.n}` : u.code || u.name, colour: u.colour || "#b9a7ff",
    from: Date.parse(u.from!), to: u.live || !u.to ? null : Date.parse(u.to),
  })).filter((s) => Number.isFinite(s.from)), [rows]);

  const ids = React.useMemo(() => [...all].sort((a, b) => spentLately(b, clock) - spentLately(a, clock) || totalOf(b) - totalOf(a)).map((c) => c.id), [all, clock]);
  const cur = view === "one" ? (one && ids.includes(one) ? one : pin && ids.includes(pin) ? pin : ids[0] ?? null) : null;
  const shown = view === "one" ? all.filter((c) => c.id === cur) : all;
  const l = React.useMemo(() => riseLay(shown, stretches, w, GH, clock, spanMs), [shown, stretches, w, clock, spanMs]);
  const rowsOfBands = Math.max(1, ...l.bands.map((b) => b.row + 1));
  const top = rowsOfBands * BAND_H + 6;
  const usageById = React.useMemo(() => new Map(rows.map((u) => [u.id, u])), [rows]);
  const tcById = React.useMemo(() => new Map((read && read.ok ? read.chats : []).map((c) => [c.id, c])), [read]);
  const byId = new Map(all.map((c) => [c.id, c]));
  const spiking = all.filter((c) => spentLately(c, clock) >= SPIKE_TOKENS).sort((a, b) => spentLately(b, clock) - spentLately(a, clock));
  const heavy = heaviest(all.filter((c) => c.live));
  const open = hover ?? pin;
  const oi = open ? l.icons.find((i) => i.id === open) : null;
  const oc = open ? byId.get(open) : null;
  const time = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  const btn = (on: boolean): React.CSSProperties => ({ height: 24, padding: "0 10px", borderRadius: 8, border: `1px solid ${on ? "#cdbfff" : GRID}`, background: on ? "rgba(185,167,255,0.22)" : "rgba(10,4,24,0.5)", color: INK, fontSize: 12, fontWeight: 700, cursor: "pointer" });

  return (
    <div ref={box} data-token-rise="" data-rise-view-now={view} data-chats={shown.length} style={{ position: "relative", marginTop: 8, color: INK }}>
      <div data-rise-bar="" className="flex items-center" style={{ gap: 8, fontSize: 12, color: MUTED, marginBottom: 6, flexWrap: "wrap" }}>
        <button type="button" data-rise-view="all" aria-pressed={view === "all"} style={btn(view === "all")} onClick={() => setView("all")}>All at once</button>
        <button type="button" data-rise-view="one" aria-pressed={view === "one"} style={btn(view === "one")} onClick={() => { setView("one"); if (!one && pin) setOne(pin); }}>One chat</button>
        {view === "one" ? (
          <>
            <button type="button" data-rise-step="-1" aria-label="Previous chat" style={btn(false)} onClick={() => setOne(stepChat(ids, cur, -1))}>◀</button>
            <span data-rise-one={cur ?? ""} style={{ color: INK, fontWeight: 800 }}>{cur ? `${byId.get(cur)!.emoji} ${byId.get(cur)!.label}` : "no chat"}</span>
            <button type="button" data-rise-step="1" aria-label="Next chat" style={btn(false)} onClick={() => setOne(stepChat(ids, cur, 1))}>▶</button>
          </>
        ) : null}
        <span data-rise-spans="" className="flex items-center" style={{ gap: 4 }}>
          <span>Clock:</span>
          {SPANS.map((x) => <button key={x.id} type="button" data-rise-span={x.id} aria-pressed={span === x.id} style={btn(span === x.id)} onClick={() => setSpan(x.id)}>{x.label}</button>)}
        </span>
        <span data-rise-spiking={spiking.length} style={{ marginLeft: "auto" }}>
          {!read ? "Reading every chat's steps…" : !read.ok ? read.error : spiking.length
            ? <>Spiking now: {spiking.slice(0, 4).map((c) => <b key={c.id} style={{ color: HOT, marginLeft: 6 }}>{c.emoji} {c.label} +{tok(spentLately(c, clock))}</b>)}<span> in 10 min</span></>
            : "No chat is spiking (2M+ tokens in 10 min)"}
        </span>
      </div>
      <div data-rise-legend="" className="flex items-center" style={{ fontSize: 11, color: MUTED, marginBottom: 4, gap: 10, flexWrap: "wrap" }}>
        <span>Height is tokens · size is memory on this PC · <span style={{ color: CPU }}>ring is CPU</span> · a finished chat stays where it stopped · hover or click an icon for its pane</span>
        {heavy ? (
          <span data-rise-heavy={heavy.id} data-rise-load-from={load?.from ?? ""} style={{ marginLeft: "auto" }}>
            Heaviest on this PC now: <b style={{ color: INK }}>{heavy.emoji} {heavy.label} {memWords(heavy.mb)}</b>{heavy.cpu != null ? <> · <b style={{ color: CPU }}>{cpuWords(heavy.cpu).replace(" of this PC", " CPU")}</b></> : null}
          </span>
        ) : null}
      </div>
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
          /* 📈 TOKENRISE2: the CPU ring, 3 px outside the icon, lit round from the top by ringFrac (riseMath.ts). The
             svg box is the icon's box grown 6 px each way (inset counts from inside the 2 px border). */
          const ring = c.cpu != null && c.mb != null ? ringFrac(c.cpu) : null;
          const R = i.r + 3, O = i.r + 6, C = 2 * Math.PI * R;
          return (
            <button key={i.id} type="button" data-rise-icon={i.id} data-rise-total={i.total} data-rise-y={(GH - i.y).toFixed(1)} data-rise-r={i.r} data-rise-done={i.done ? "1" : "0"} data-rise-hot={hot ? "1" : "0"} data-rise-cpu={c.cpu ?? ""}
              aria-label={`${c.label}: ${tok(i.total)} tokens, ${memWords(c.mb)}${c.cpu != null ? `, CPU ${cpuWords(c.cpu)}` : ""}`} aria-pressed={pin === i.id}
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
              {ring !== null ? (
                <svg aria-hidden data-rise-ring={ring.toFixed(2)} width={O * 2} height={O * 2} style={{ position: "absolute", left: -8, top: -8, overflow: "visible", pointerEvents: "none" }}>
                  <circle cx={O} cy={O} r={R} fill="none" stroke={CPU} strokeOpacity={0.16} strokeWidth={2.5} />
                  <circle cx={O} cy={O} r={R} fill="none" stroke={CPU} strokeWidth={2.5} strokeLinecap={ring > 0.02 ? "round" : "butt"} strokeDasharray={`${(ring * C).toFixed(1)} ${C.toFixed(1)}`} transform={`rotate(-90 ${O} ${O})`} style={{ transition: "stroke-dasharray .8s" }} />
                </svg>
              ) : null}
            </button>
          );
        })}
        {oi && oc ? (() => { const pw = Math.min(pin === oc.id ? PANE_WIDE : PANE_W, w), pt = top + oi.y + oi.r + 6; return (
          <div data-rise-pane={oc.id} style={{
            position: "absolute", zIndex: 5, width: pw, top: pt, left: Math.max(0, Math.min(w - pw, oi.x - pw / 2)),
            maxHeight: Math.max(120, top + GH + AXIS_H + PANE_ROOM - pt), overflowY: "auto",
            padding: "9px 11px", borderRadius: 10, background: "rgba(14,6,30,0.96)", border: `1px solid ${oc.colour}`, boxShadow: `0 6px 22px rgba(0,0,0,.5)`, fontSize: 12, lineHeight: 1.45, pointerEvents: pin === oc.id ? "auto" : "none",
          }}>
            <div style={{ fontWeight: 800, fontSize: 13 }}>{oc.emoji} {oc.label} <span style={{ color: MUTED, fontWeight: 600 }}>· {oi.done ? "finished, stopped here" : "working"}</span></div>
            <ModelLine u={usageById.get(oc.id)} />
            <div><span style={{ color: MUTED }}>Tokens</span> <b data-rise-pane-tokens="">{tok(oi.total)}</b> · <span style={{ color: oi.spike >= SPIKE_TOKENS ? HOT : MUTED }}>+{tok(oi.spike)} in the last 10 min</span></div>
            <RateLine steps={oc.steps} total={oi.total} />
            <div><span style={{ color: MUTED }}>Memory on this PC</span> <b data-rise-pane-mem="">{memWords(oc.mb)}</b></div>
            {partsWords(oc.ownMb, oc.parts) ? <div data-rise-pane-parts="" style={{ color: MUTED, fontSize: 11 }}>{partsWords(oc.ownMb, oc.parts)}</div> : null}
            {oc.mb != null ? (
              <div><span style={{ color: MUTED }}>CPU now</span> <b data-rise-pane-cpu="" style={{ color: oc.cpu != null ? CPU : MUTED }}>{oc.cpu == null && load?.from === "file" ? "update the Polio Helper to see it" : cpuWords(oc.cpu)}</b>
                {load && load.from === "live" ? <span data-rise-pane-fresh={Math.max(0, Math.round((now - load.at) / 1000))} style={{ color: MUTED }}> · read {Math.max(0, Math.round((now - load.at) / 1000))} s ago</span> : null}
              </div>
            ) : null}
            <div style={{ color: MUTED }}>{oc.steps.length} steps · {oc.kind === "coordinator" ? "coordinator" : oc.runBy ? `run by ${byId.get(oc.runBy)?.label ?? "its coordinator"}` : "lane"}{oc.steps.length ? ` · last step ${time(Math.max(...oc.steps.map((s) => s.at)))}` : ""}</div>
            {pin === oc.id && tcById.get(oc.id) ? <TurnSteps tc={tcById.get(oc.id)!} at={turnAt} onAt={setTurnAt} /> : pin !== oc.id ? <div style={{ color: MUTED, fontSize: 11, marginTop: 3 }}>Click the icon to keep this open and see each turn's steps in order.</div> : null}
            {pin === oc.id ? <div style={{ color: MUTED, fontSize: 11, marginTop: 3 }}>Kept open: click the icon again or the empty graph to close.</div> : null}
          </div>
        ); })() : null}
      </div>
    </div>
  );
}

/* ── 📈 USAGEGRAPH (J, 11 Dec: "show model and effort"; "an avg of tokens per min of its active run time"). ── */
function ModelLine({ u }: { u: UsageChat | undefined }) {
  return (
    <div data-rise-pane-model={u?.model ?? ""} data-rise-pane-effort={u?.effort ?? ""}>
      <span style={{ color: MUTED }}>Model</span> <b>{modelName(u?.model)}</b> · <span style={{ color: MUTED }}>effort</span> <b>{u?.effort || "not known"}</b>
    </div>
  );
}
function RateLine({ steps, total }: { steps: { at: number }[]; total: number }) {
  const ms = activeMs(steps.map((s) => s.at));
  if (!ms) return null;
  return (
    <div data-rise-pane-rate={Math.round(perMinute(total, ms))}>
      <span style={{ color: MUTED }}>Average</span> <b>{tok(perMinute(total, ms))} a minute</b> <span style={{ color: MUTED }}>over {minutesWords(ms)} of run time (gaps over 5 min left out)</span>
    </div>
  );
}

/* ── 📈 USAGEGRAPH (J, 11 Dec: "i want the status lines to be interwoven into its token updates so we can get a better
   idea of what every token is for … group the same function or make each turn a list or infograph of what it did in
   order"): one turn at a time, ◀ ▶ through them; a strip cut by what each run of steps did, as wide as its tokens,
   then the same runs as a numbered list. ── */
function TurnSteps({ tc, at, onAt }: { tc: TokenChat; at: number | null; onAt: (n: number) => void }) {
  const turns: TokenTurn[] = tc.turns.length ? tc.turns : [...new Set(tc.steps.map((s) => s.turn))].map((n) => ({ n, at: 0, by: "wake" as const, tokens: 0, steps: 0 }));
  if (!turns.length) return null;
  const i = at === null ? turns.length - 1 : Math.max(0, Math.min(turns.length - 1, at));
  const t = turns[i]!;
  const steps = tc.steps.filter((s) => s.turn === t.n);
  const groups = turnGroups(steps);
  const sum = Math.max(1, groups.reduce((a, g) => a + g.tokens, 0));
  const nav: React.CSSProperties = { width: 22, height: 20, borderRadius: 6, border: `1px solid ${GRID}`, background: "rgba(10,4,24,0.5)", color: INK, cursor: "pointer", fontSize: 10, padding: 0 };
  const woke = t.by === "J" ? "your message" : t.wake ? `a wake (${t.wake.kind})` : "a wake";
  return (
    <div data-rise-turn={t.n} style={{ marginTop: 6, paddingTop: 6, borderTop: `1px solid ${GRID}` }}>
      <div className="flex items-center" style={{ gap: 6 }}>
        <button type="button" data-rise-turn-step="-1" aria-label="Turn before" style={nav} disabled={i === 0} onClick={() => onAt(i - 1)}>◀</button>
        <b>Turn {t.n}</b><span style={{ color: MUTED }}>of {turns.length} · {woke}</span>
        <button type="button" data-rise-turn-step="1" aria-label="Turn after" style={{ ...nav, marginLeft: "auto" }} disabled={i === turns.length - 1} onClick={() => onAt(i + 1)}>▶</button>
      </div>
      <div style={{ color: MUTED, fontSize: 11 }}>{tok(sum)} tokens in {steps.length} steps{steps.length ? ` · ${minutesWords(activeMs(steps.map((s) => s.at)))}` : ""}</div>
      <div data-rise-turn-strip={groups.length} style={{ display: "flex", height: 10, borderRadius: 4, overflow: "hidden", margin: "5px 0", background: "rgba(255,255,255,0.05)" }}>
        {groups.map((g, k) => <span key={k} title={`${g.tool} ×${g.n}: ${tok(g.tokens)}`} style={{ width: `${(g.tokens / sum) * 100}%`, minWidth: 2, background: toolColour(g.tool), opacity: 0.85, borderRight: "1px solid rgba(0,0,0,0.4)" }} />)}
      </div>
      <ol data-rise-turn-list="" style={{ margin: 0, paddingLeft: 18, fontSize: 11.5, lineHeight: 1.45 }}>
        {groups.map((g, k) => (
          <li key={k} data-rise-turn-group={g.tool}>
            <span style={{ display: "inline-block", width: 7, height: 7, borderRadius: 7, background: toolColour(g.tool), marginRight: 5 }} />
            <b>{g.tool}{g.n > 1 ? ` ×${g.n}` : ""}</b> <span style={{ color: MUTED }}>· {tok(g.tokens)}{g.thought ? ` · thought ${g.thought === g.n ? "first" : `first ${g.thought}×`}` : ""}</span>
            {g.names.length ? <div style={{ color: MUTED, fontSize: 10.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.names.join(" · ")}</div> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}

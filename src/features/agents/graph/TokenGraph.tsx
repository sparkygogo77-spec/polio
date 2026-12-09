"use client";
/**
 * 📈 TOKENGRAPH (J, 8 Dec 2026, drawn as one line rising across the coordinator columns: "i want the bumps in the line
 * to be associated with thinking and the tokens regarding a specific part of thinking in a turn or the entirety of a
 * turn and the entirety of the chats graph line and tokens used in the point in the end, aligned with other chats …
 * so i can watch them live all as one graph"):
 *
 * every chat that worked in the last day is one line in its own colour, on one clock and one token scale. Each bump is
 * one step; a step that thought first is a bright ring. Hovering a bump names the step (what it did, whether it
 * thought, its tokens), its turn (J's message or a wake, the turn's tokens) and the chat's total. A tick marks where a
 * turn starts; the line ends in the chat's emoji and total, and the grand total sits at the top. Numbers: tokenLay.ts.
 */
import * as React from "react";
import { bumpWords, lay, nearest, tok, type ChatName, type TokenChat } from "./tokenLay";
import { useTokenStore, useTokensLive } from "./useTokens";

const INK = "#ece6ff", MUTED = "#a99fc4", GRID = "rgba(190,170,255,0.14)";
const H = 220, PAD_R = 118, PAD_T = 10, PAD_B = 18;

export function TokenGraph({ nameOf, only = null }: { nameOf: (id: string) => ChatName | null; only?: string[] | null }) {
  useTokensLive();
  const read = useTokenStore((s) => s.read);
  const box = React.useRef<HTMLDivElement>(null);
  const [w, setW] = React.useState(720);
  const [hover, setHover] = React.useState<{ id: string; i: number; x: number; y: number } | null>(null);
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 15_000); return () => window.clearInterval(t); }, []);
  React.useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setW(Math.max(320, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const chats: TokenChat[] = read && read.ok ? read.chats.filter((c) => (only ? only.includes(c.id) : true) && c.steps.length) : [];
  const gw = w - PAD_R, gh = H - PAD_T - PAD_B;
  const l = React.useMemo(() => lay(chats, gw, gh, read && read.ok ? Math.max(now, read.now) : now), [chats, gw, gh, now, read]);
  const byId = new Map(chats.map((c) => [c.id, c]));
  /* End labels pushed apart so none sits on another. */
  const ends = l.lines.map((ln) => ({ id: ln.id, x: ln.pts.at(-1)?.x ?? 0, y: ln.pts.at(-1)?.y ?? gh, total: ln.total })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) if (ends[k]!.y - ends[k - 1]!.y < 11) ends[k]!.y = ends[k - 1]!.y + 11;
  const hc = hover ? byId.get(hover.id) : null;
  const hp = hover ? l.lines.find((x) => x.id === hover.id)?.pts[hover.i] : null;
  const ticks = [0.25, 0.5, 0.75, 1];
  const clock = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

  return (
    <div ref={box} data-token-graph="" data-chats={chats.length} style={{ position: "relative", marginTop: 8, color: INK }}>
      <div className="flex items-center" style={{ gap: 10, fontSize: 11, color: MUTED, marginBottom: 2 }}>
        <span style={{ width: 7, height: 7, borderRadius: 9, background: read ? "#7dffb0" : MUTED, boxShadow: read ? "0 0 6px #7dffb0" : "none" }} />
        <span>{!read ? "Reading every chat's steps…" : !read.ok ? read.error : chats.length ? `${chats.length} chats, live · a bump is a step, a bright ring is a step that thought first · hover one to name it` : "No chat did a step in the last day."}</span>
        {chats.length ? <span data-token-total={l.total} style={{ marginLeft: "auto", color: INK, fontWeight: 800 }}>All chats {tok(l.total)}</span> : null}
      </div>
      {chats.length ? (
        <svg width={w} height={H} style={{ display: "block", overflow: "visible" }}
          onMouseMove={(e) => {
            const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
            const x = e.clientX - r.left, y = e.clientY - r.top - PAD_T;
            const n = nearest(l, x, y, 14);
            setHover(n ? { ...n, x, y } : null);
          }}
          onMouseLeave={() => setHover(null)}>
          <g transform={`translate(0 ${PAD_T})`}>
            {ticks.map((f) => <g key={f}><line x1={0} x2={gw} y1={gh - f * gh} y2={gh - f * gh} stroke={GRID} /><text x={gw + 4} y={gh - f * gh + 3} fontSize={9} fill={MUTED} opacity={0.6}>{tok(l.top * f)}</text></g>)}
            <line x1={0} x2={gw} y1={gh} y2={gh} stroke={GRID} />
            <text x={0} y={gh + 13} fontSize={9} fill={MUTED}>{clock(l.t0)}</text>
            <text x={gw} y={gh + 13} fontSize={9} fill={MUTED} textAnchor="end">now {clock(l.t1)}</text>
            {l.lines.map((ln) => {
              const c = byId.get(ln.id)!, nm = nameOf(ln.id), col = nm?.colour || "#b9a7ff";
              const dim = hover && hover.id !== ln.id;
              const d = ln.pts.map((p, k) => `${k ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
              return (
                <g key={ln.id} data-token-line={ln.id} opacity={dim ? 0.28 : 1}>
                  <path d={d} fill="none" stroke={col} strokeWidth={hover?.id === ln.id ? 2.4 : 1.6} strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 3px ${col}88)` }} />
                  {ln.turnStarts.map((i) => { const p = ln.pts[i]!; return <line key={`t${i}`} data-turn-tick={c.steps[i]!.turn} x1={p.x} x2={p.x} y1={p.y - 6} y2={p.y + 6} stroke={col} strokeWidth={1} opacity={0.7} />; })}
                  {ln.pts.map((p) => {
                    const s = c.steps[p.i]!, think = s.kind === "think";
                    return <circle key={p.i} data-bump={`${ln.id}:${p.i}`} data-bump-kind={s.kind} cx={p.x} cy={p.y} r={think ? 2.6 : 1.5} fill={think ? "#fff" : col} stroke={think ? col : "none"} strokeWidth={think ? 1.2 : 0} opacity={think ? 0.95 : 0.75} />;
                  })}
                </g>
              );
            })}
            {ends.map((e) => {
              const nm = nameOf(e.id);
              return <text key={e.id} data-token-end={e.id} x={gw + 6} y={e.y + 3} fontSize={10} fontWeight={700} fill={nm?.colour || INK}>{`${nm?.emoji ?? ""} ${nm?.label ?? "chat"} ${tok(e.total)}`.trim()}</text>;
            })}
            {hp ? <circle cx={hp.x} cy={hp.y} r={5} fill="none" stroke="#fff" strokeWidth={1.5} /> : null}
          </g>
        </svg>
      ) : null}
      {hover && hc ? (
        <div data-token-tip={`${hover.id}:${hover.i}`} style={{ position: "absolute", left: Math.min(hover.x + 12, w - 260), top: hover.y + PAD_T + 28, width: 250, pointerEvents: "none", whiteSpace: "pre-line",
          background: "rgba(14,8,30,.96)", border: `1px solid ${nameOf(hover.id)?.colour || GRID}`, borderRadius: 8, padding: "6px 8px", fontSize: 11, lineHeight: 1.35, color: INK, boxShadow: "0 6px 20px rgba(0,0,0,.5)", zIndex: 5 }}>
          {bumpWords(hc, hover.i, nameOf(hover.id) ?? undefined)}
        </div>
      ) : null}
    </div>
  );
}

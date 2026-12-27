"use client";
/**
 * 🕸 CHATGRAPH (J, 8 Dec 2026: agent graphs and token graphs): who started or woke which chat, and what each wake cost.
 * Every chat from the last day is a node in its colour, sized by its tokens, coordinators on top and lanes below.
 * A dashed arrow is a start (`runBy`), a solid one a wake. Only the hovered arrow is highlighted.
 * Hovering an arrow says from → to, when, tokens and what woke it. Numbers: chatGraphLay.ts; data: the same live
 * token read as 📈 TOKENGRAPH (useTokens) and the Usage page's chats (their kind, colour and runBy).
 */
import * as React from "react";
import { arrowWords, chatGraph, nearestArrow, nodeWords, tipEscape, type GraphChat } from "./chatGraphLay";
import { tok } from "./tokenLay";
import { useTokenStore, useTokensLive } from "./useTokens";

const INK = "#ece6ff", MUTED = "#a99fc4";
export type ChatInfo = { id: string; label: string; emoji: string; colour: string; kind: "coordinator" | "lane"; runBy: string | null; from: string | null };

export function ChatGraph({ chats }: { chats: ChatInfo[] }) {
  useTokensLive();
  const read = useTokenStore((s) => s.read);
  const box = React.useRef<HTMLDivElement>(null);
  const [w, setW] = React.useState(720);
  /* The dot the keyboard is on: its ring. */
  const [ring, setRing] = React.useState<string | null>(null);
  const [hover, setHover] = React.useState<{ key: string; node: boolean; x: number; y: number } | null>(null);
  React.useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setW(Math.max(320, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const g = React.useMemo(() => {
    const live = read && read.ok ? read.chats : [];
    const info = new Map(chats.map((c) => [c.id, c]));
    const ids = new Set([...live.map((c) => c.id), ...chats.map((c) => c.id)]);
    const tokens = new Map(live.map((c) => [c.id, c]));
    const all: GraphChat[] = [...ids].map((id) => {
      const c = info.get(id), t = tokens.get(id);
      return { id, label: c?.label ?? "chat", emoji: c?.emoji || "💬", colour: c?.colour ?? "#b9a7ff", kind: c?.kind ?? "lane", runBy: c?.runBy ?? null,
        from: c?.from ? Date.parse(c.from) || null : null, total: t?.total ?? 0, turns: t?.turns ?? [] };
    });
    return chatGraph(all, w, false);
  }, [read, chats, w]);
  const nodeOf = new Map(g.nodes.map((n) => [n.id, n]));
  const name = (id: string) => { const n = nodeOf.get(id); return n ? `${n.emoji} ${n.label}`.trim() : "a chat"; };
  const clock = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  const hn = hover?.node ? nodeOf.get(hover.key) : null;
  const ha = hover && !hover.node ? g.arrows.find((a) => a.key === hover.key) : null;
  const tip = !!(ha || hn);
  /* On the window, ahead of the page's own Escape: the tip may be the mouse's, with the focus anywhere. */
  React.useEffect(() => {
    if (!tip) return;
    const down = (e: KeyboardEvent) => tipEscape(e, true, () => setHover(null));
    window.addEventListener("keydown", down, true);
    return () => window.removeEventListener("keydown", down, true);
  }, [tip]);
  const wakes = g.arrows.filter((a) => a.type === "wake").length;

  return (
    <div ref={box} data-chat-graph="" data-nodes={g.nodes.length} data-arrows={g.arrows.length} style={{ position: "relative", marginTop: 8, color: INK }}>
      <div className="flex items-center" style={{ gap: 10, fontSize: 11, color: MUTED, marginBottom: 2 }}>
        <span>{!read ? "Reading every chat's turns…" : !g.nodes.length ? "No chat worked in the last day." : `${g.nodes.length} chats · dashed starts it, solid wakes it with that turn's tokens · hover an arrow or icon`}</span>
        {wakes ? <span data-chat-graph-wakes={g.wakeTokens} style={{ marginLeft: "auto", color: INK, fontWeight: 800 }}>{wakes} wakes {tok(g.wakeTokens)}</span> : null}
      </div>
      {g.nodes.length ? (
        <svg width={w} height={g.h} style={{ display: "block" }}
          onMouseMove={(e) => {
            const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
            const x = e.clientX - r.left, y = e.clientY - r.top;
            const node = g.nodes.find(n => Math.hypot(n.x - x, n.y - y) <= n.r);
            const key = node?.id ?? nearestArrow(g, x, y)?.key;
            setHover(key ? { key, node: !!node, x, y: y + r.top - box.current!.getBoundingClientRect().top } : null);
          }}
          onMouseLeave={() => setHover(null)}>
          {g.arrows.map((a) => {
            const on = ha?.key === a.key;
            const col = a.colour;
            return (
              <g key={a.key} data-chat-arrow={a.key} data-arrow-type={a.type} data-arrow-lit={a.lit ? "1" : undefined} opacity={ha && !on ? 0.65 : 1}>
                <path d={a.d} fill="none" stroke={col} strokeWidth={on ? 3 : 1.8} strokeDasharray={a.type === "start" ? "4 4" : undefined} />
                <path d={a.head} fill={col} />
              </g>
            );
          })}
          {g.nodes.map((n) => (
            <g key={n.id} data-chat-node={n.id} data-node-kind={n.kind} tabIndex={0} role="img" aria-label={nodeWords(n)} style={{ outline: "none" }}
              onFocus={(e) => {
                if (e.currentTarget.matches(":focus-visible")) setRing(n.id);
                const svg = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
                setHover({ key: n.id, node: true, x: n.x, y: n.y + svg.top - box.current!.getBoundingClientRect().top });
              }}
              onBlur={() => { setRing(null); setHover(null); }}>
              {ring === n.id ? <circle data-chat-focus="" cx={n.x} cy={n.y} r={n.r + 4} fill="none" stroke={INK} strokeWidth={2} /> : null}
              <circle cx={n.x} cy={n.y} r={n.r} fill={`${n.colour}44`} stroke={n.colour} strokeWidth={n.kind === "coordinator" ? 2.4 : 1.4} style={{ filter: `drop-shadow(0 0 4px ${n.colour}88)` }} />
              <text x={n.x} y={n.y + 4} fontSize={Math.min(14, n.r)} textAnchor="middle">{n.emoji}</text>
            </g>
          ))}
        </svg>
      ) : null}
      {hover && (ha || hn) ? (
        <div data-chat-tip={hover.key} style={{ position: "absolute", left: Math.max(0, Math.min(hover.x + 12, w - 250)), top: hover.y + 10, width: 240, maxWidth: "100%", overflowWrap: "anywhere", pointerEvents: "none", whiteSpace: "pre-line",
          background: "rgba(14,8,30,.96)", border: `1px solid ${ha?.colour ?? hn?.colour}`, borderRadius: 8, padding: "6px 8px", fontSize: 11, lineHeight: 1.35, color: INK, boxShadow: "0 6px 20px rgba(0,0,0,.5)", zIndex: 5 }}>
          {ha ? arrowWords(ha, name, clock) + (ha.type === "start" ? "\n" + tok(nodeOf.get(ha.to)!.total) + " tokens" : "")
            : hn && nodeWords(hn)}
        </div>
      ) : null}
    </div>
  );
}

"use client";
/**
 * 💬 COORDCHAT (J, 12 Dec 2026: "notes shouldnt be over the coordinator chat like this, it should be integrated smaller
 * into it … a big geometric shape that splits everytime i adda new note, by color of the font of the shape, then once
 * coordinator is live it starts pulling from that note mass into its thinking as a visual into its text"): with the chat
 * open, the notes the coordinator has not read stand as one shape at the foot of the chat, in its flow, never over its
 * words. Each piece is one note in that note's colour; pointing at it shows its words, a press keeps them up to change or
 * drop. Once a note is read its piece flies into the coordinator's words and lands there as its number.
 */
import * as React from "react";
import { create } from "zustand";
import { letterOf, useInk, useStackNotes } from "@/features/markup/noteInks";
import { LineWords, useStackBase } from "../coordpanel/NoteStack";
import { EditWords } from "../coordpanel/EditWords";
import { dropSentNote, editSentNote, isAnswered, useSentNotes } from "../coordpanel/sentNotes";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { noteWaits, nowOf, type LiveChat, type NoteRead } from "./coordLive";
import { MASS_H, MASS_W, cutMass, massHeight, nextOrder } from "./massShape";

const FLY_MS = 950, LAND_MS = 9000;
const CSS = `
@keyframes notemass-in { 0% { transform: translate(var(--fx), var(--fy)) scale(.55); opacity: 0 } 60% { transform: translate(0, 0) scale(1.07); opacity: 1 } 100% { transform: none } }
[data-mass-piece] { transform-box: fill-box; transform-origin: center; cursor: pointer; transition: fill-opacity .15s }
[data-mass-piece]:hover, [data-mass-piece][aria-pressed="true"] { fill-opacity: .95 }
@media (prefers-reduced-motion: reduce) { [data-mass-piece] { animation: none !important } }
`;

/** The notes that just landed in the coordinator's words (`LiveReply` draws them there for a few seconds). */
export interface Landed { id: string; label: string; ink: string }
export const useLanded = create<{ list: Landed[] }>(() => ({ list: [] }));
function land(n: Landed) {
  useLanded.setState((s) => ({ list: [...s.list.filter((x) => x.id !== n.id), n].slice(-8) }));
  setTimeout(() => useLanded.setState((s) => ({ list: s.list.filter((x) => x.id !== n.id) })), LAND_MS);
}

/** One piece from where it stood into the coordinator's words. */
function fly(el: SVGPolygonElement, n: Landed) {
  const from = el.getBoundingClientRect();
  const home = el.closest("[data-message-void]");
  const to = home?.querySelector("[data-coord-doing] b") ?? home?.querySelector("[data-coord-live]") ?? null;
  if (!from.width || !to || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { land(n); return; }
  const t = to.getBoundingClientRect();
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), box = el.getBBox(), p = el.cloneNode() as SVGPolygonElement;
  p.removeAttribute("style"); p.removeAttribute("data-mass-piece");
  s.setAttribute("viewBox", `${box.x} ${box.y} ${box.width} ${box.height}`);
  s.setAttribute("data-mass-flying", n.label);
  s.style.cssText = `position:fixed;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;z-index:90;pointer-events:none;overflow:visible;filter:drop-shadow(0 0 6px ${n.ink})`;
  s.appendChild(p); document.body.appendChild(s);
  const x = t.left + Math.min(t.width, 60) / 2 - (from.left + from.width / 2), y = t.top + t.height / 2 - (from.top + from.height / 2);
  const go = s.animate([
    { transform: "none", opacity: 1 },
    { transform: `translate(${x * 0.25}px, ${Math.min(y, 0) * 0.35 - 26}px) rotate(40deg) scale(.9)`, opacity: 1, offset: 0.4 },
    { transform: `translate(${x}px, ${y}px) rotate(180deg) scale(.12)`, opacity: 0.5 },
  ], { duration: FLY_MS, easing: "cubic-bezier(.45,.05,.3,1)" });
  const end = () => { s.remove(); land(n); };
  go.onfinish = end; go.oncancel = end;
}

/* A note sent before this coordinator started counts too: whoever sits there reads every waiting note. */
/** `lastAt`: a chat's newest message time, for a Helper that cannot say what was read yet. */
export function NoteMass({ coordId, lastAt, onGrow }: { coordId: string; lastAt: (id: string) => string; onGrow: () => void }) {
  useTokensLive();
  const reads = useTokenStore((s) => (s.read?.ok ? (s.read as { notes?: NoteRead[] }).notes : undefined));
  const chat = useTokenStore((s) => s.byId[coordId]) as LiveChat | undefined;
  const base = useStackBase(), ink = useInk();
  const stack = useStackNotes((s) => s.list), sent = useSentNotes((s) => s.list);
  const now = Date.now();
  const busy = !!nowOf(chat, now)?.busy;
  const pieces = [
    ...stack.filter((x) => x.i < base.sent || x.i >= base.lines).map((x) => ({ id: `s${x.kind}${x.i}`, i: x.i, words: x.words, sent: "" })),
    ...sent.map((n, k) => ({ n, i: base.sent + k })).filter(({ n }) => !!n.to && (reads ? noteWaits(n.at, reads, now) : !isAnswered(n, lastAt))).map(({ n, i }) => ({ id: n.id, i, words: n.text, sent: n.id })),
  ].slice(-40);
  const ids = pieces.map((p) => p.id).join(" ");
  const [order, setOrder] = React.useState<string[]>([]);
  const svg = React.useRef<SVGSVGElement>(null);
  const was = React.useRef(new Map<string, Landed>());
  /* Before the shape is drawn without them: the pieces whose notes were read fly off from where they stand. */
  React.useLayoutEffect(() => {
    const live = new Set(pieces.map((p) => p.id)), kept = new Set(sent.map((n) => n.id));
    for (const [id, n] of was.current) if (!live.has(id) && kept.has(id)) { const el = svg.current?.querySelector<SVGPolygonElement>(`[data-mass-piece="${CSS_ID(id)}"]`); if (el) fly(el, n); }
    was.current = new Map(pieces.map((p) => [p.id, { id: p.id, label: letterOf(p.i), ink: ink(p.i) }]));
    setOrder((o) => nextOrder(o, pieces.map((p) => p.id)));
  }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  const [over, setOver] = React.useState<string | null>(null);
  const [held, setHeld] = React.useState<string | null>(null);
  const height = order.length ? massHeight(pieces.length || 1, busy) : 0;
  React.useEffect(() => { onGrow(); }, [height, held, onGrow]);
  if (!order.length) return null;
  /* A label is 10 px on screen at any size of the shape, and only where its piece holds it. */
  const fs = (10 * MASS_H) / Math.max(1, height);
  const cuts = cutMass(order.length), byId = new Map(pieces.map((p) => [p.id, p]));
  const shown = byId.get(held ?? "") ?? byId.get(over ?? "");
  return (
    <li data-note-mass={pieces.length} data-mass-size={busy ? "small" : "big"} style={{ listStyle: "none", display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <style>{CSS}</style>
      <svg ref={svg} viewBox={`0 0 ${MASS_W} ${MASS_H}`} role="group" aria-label={`${pieces.length} ${pieces.length === 1 ? "note waits" : "notes wait"} for the coordinator`} onPointerLeave={() => setOver(null)}
        style={{ height, maxWidth: "100%", overflow: "visible", transition: "height .5s cubic-bezier(.2,.8,.2,1)" }}>
        {order.map((id, k) => {
          const p = byId.get(id), c = cuts[k]!;
          /* Read: it has flown into the words; its gap stays until the next note. The piece is drawn one render more, to fly from. */
          if (!p && !was.current.has(id)) return null;
          const tone = p ? ink(p.i) : was.current.get(id)!.ink, label = p ? letterOf(p.i) : "";
          const small = c.points.map(([x, y]) => `${(c.mid[0] + (x - c.mid[0]) * 0.95).toFixed(1)},${(c.mid[1] + (y - c.mid[1]) * 0.93).toFixed(1)}`).join(" ");
          return (
            <g key={id}>
              <polygon data-mass-piece={id} data-mass-ink={tone} role="button" aria-label={p ? `Note ${label}: ${p.words.slice(0, 80)}` : undefined} aria-pressed={held === id} points={small} fill={tone} fillOpacity={0.62} stroke={tone} strokeWidth={0.8} strokeLinejoin="round"
                onPointerEnter={() => setOver(id)} onClick={() => setHeld((h) => (h === id ? null : id))}
                style={{ ["--fx" as string]: `${(100 - c.mid[0]) * 0.3}px`, ["--fy" as string]: `${(50 - c.mid[1]) * 0.3}px`, animation: "notemass-in .55s cubic-bezier(.2,.8,.2,1)" } as React.CSSProperties} />
              {c.area > fs * fs * 6 && label ? <text x={c.mid[0]} y={c.mid[1]} textAnchor="middle" dominantBaseline="central" style={{ fontSize: fs, fontWeight: 900, fill: "#06080f", pointerEvents: "none" }}>{label}</text> : null}
            </g>
          );
        })}
      </svg>
      {!shown ? <div aria-hidden style={{ height: 16 }} /> : (
        <div data-mass-words={letterOf(shown.i)} style={{ alignSelf: "stretch", display: "flex", alignItems: "baseline", gap: 6, minWidth: 0, color: ink(shown.i), fontSize: 11.5, lineHeight: "16px" }}>
          <b style={{ flex: "none" }}>{letterOf(shown.i)}</b>
          {held === shown.id && shown.sent
            ? <EditWords label={`Note ${letterOf(shown.i)}: change it here`} lines text={shown.words} onText={(t) => editSentNote(shown.sent, t)} onDone={() => setHeld(null)} draw={(t) => <LineWords text={t} tone={ink(shown.i)} />} style={{ flex: "1 1 auto", minWidth: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }} />
            : <span style={{ flex: "1 1 auto", minWidth: 0, ...(held === shown.id ? { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } : { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }) }}><LineWords text={shown.words} tone={ink(shown.i)} /></span>}
          {held === shown.id && shown.sent ? <button type="button" data-mass-drop="" aria-label={`Drop note ${letterOf(shown.i)}`} title="Drop this note" onClick={() => { setHeld(null); dropSentNote(shown.sent); }} style={{ flex: "none", padding: 0, border: 0, background: "transparent", color: "#9aa6b8", fontWeight: 900 }}>×</button> : null}
        </div>
      )}
    </li>
  );
}

const CSS_ID = (s: string) => s.replace(/["\\]/g, "\\$&");

"use client";
/**
 * 💠 POLISH2 (J's 15-mark Mark up of the coordinator panel, 18 Nov 2026, 07:21 UTC). The small pieces the panel's
 * head and chat panes are made of after it:
 *
 *   · `tightAge`, `AgeMark`: an age reads "5h" / "5m", small and thick, in the bottom right of its box (marks 3, 9, 14);
 *   · `PcBar`: the long bar on a pane: what the chat uses on J's PC, with the usage dot inside it (marks 1, 6, 12).
 *     Three things it can hold (`PcBarLook`): a, RAM as words and a bar, then CPU; b, RAM, the context ring, the last
 *     step; c, RAM over the turn as a small line, then RAM now. The dot is lit and pulsing while the chat's turn runs
 *     and dark while it is idle;
 *   · `SolidCube`: the cube for things to look at, solid, its three faces red, green and light blue (mark 5);
 *   · `PicturePeek`: a question's pictures to the right of the column while its chat's info row is under the pointer
 *     (mark 13). Never takes the pointer, so it cannot flicker.
 *
 * Shown only: nothing here is written into the site, an export or a request.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import type { LaneChat } from "../lanes";
import { cpuWords, memWords, pillShare, type OwnerCost } from "../manager";

/** "5 min" → "5m", "5 h" → "5h", "12 s" → "12s", "3 d" → "3d". */
export function tightAge(age: string): string {
  return age.replace(/\s*min$/, "m").replace(/\s+([a-z])$/i, "$1");
}

const SANS = "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif";
/** An age, small and thick, sitting at the foot of the row it is in. */
export function AgeMark({ age, style }: { age: string; style?: React.CSSProperties }) {
  if (!age) return null;
  return (
    <span data-manager-age="" className="shrink-0" style={{ alignSelf: "flex-end", font: `800 10.5px/1 ${SANS}`, letterSpacing: ".01em", fontVariantNumeric: "tabular-nums", color: "#fff", opacity: 0.92, ...style }}>
      {tightAge(age)}
    </span>
  );
}

/** Whether a chat is using usage now (its turn runs), and what it has used, in words. */
export function usageOf(chat: LaneChat): { on: boolean; words: string } {
  const on = chat.state === "work";
  const k = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(Math.round(n)));
  const parts = [
    typeof chat.contextTokens === "number" ? `${k(chat.contextTokens)} tokens` : "",
    typeof chat.contextPct === "number" ? `${Math.round(chat.contextPct)}% of its context` : "",
    typeof chat.steps === "number" ? `${chat.steps}${typeof chat.budget === "number" && chat.budget > 0 ? `/${chat.budget}` : ""} steps` : "",
  ].filter(Boolean);
  return { on, words: `${on ? "Using usage now: its turn is running" : "Not using usage: no turn is running"}${parts.length ? ` · ${parts.join(" · ")}` : " · its tokens show once the Helper on your PC passes them"}` };
}

export type PcBarLook = "a" | "b" | "c";
export const PCBAR_KEY = "polio.manager.pcbar";
/** The look in use: "a" unless this browser was told another (the picture round's three options). */
export function readPcBarLook(): PcBarLook {
  try { const v = localStorage.getItem(PCBAR_KEY); return v === "b" || v === "c" ? v : "a"; } catch { return "a"; }
}

/** RAM over the turn, per chat: what this page has read since it opened (never kept). */
const TRAIL = new Map<string, number[]>();
function useTrail(id: string, mem: number | null): number[] {
  const [, bump] = React.useState(0);
  React.useEffect(() => {
    if (mem === null) return;
    const t = TRAIL.get(id) ?? [];
    t.push(mem);
    if (t.length > 40) t.shift();
    TRAIL.set(id, t);
    bump((n) => n + 1);
  }, [id, mem]);
  return TRAIL.get(id) ?? [];
}

export const PANE_POLISH_CSS = `@keyframes pane-usage-pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(.72);opacity:.55}}
@media (prefers-reduced-motion: reduce){[data-manager-usage]{animation:none!important}}
[data-manager-column-body]{scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.28) transparent}`;

/**
 * The PC-use bar of a chat pane. `cost` null: nothing of the chat runs on the PC (`pcKnown`), or the Helper has not
 * said yet. Hovering it tells each kind's share and the chat's usage (the pane shows them under the row).
 */
export function PcBar({ chat, cost, heaviest, pcKnown, priv, look, last, onOver }: { chat: LaneChat; cost: OwnerCost | null; heaviest: number; pcKnown: boolean; priv: boolean; look: PcBarLook; last: string; onOver: (on: boolean) => void }) {
  const use = usageOf(chat);
  const trail = useTrail(chat.id, cost ? cost.memBytes : null);
  const mem = cost ? (priv ? "memory" : memWords(cost.memBytes)) : pcKnown ? "0 MB" : "memory ?";
  const share = cost ? pillShare(cost.memBytes, heaviest) : 0;
  const cpu = cost ? cpuWords(cost.cpu).replace(/^CPU\s*/, "") : "";
  const ctx = typeof chat.contextPct === "number" ? Math.max(0, Math.min(100, Math.round(chat.contextPct))) : null;
  const title = cost ? "What this chat uses on your PC: hover for each kind's share and its usage" : pcKnown ? "Nothing of this chat runs on your PC now" : "PC cost shows once the Helper on your PC is on and updated";
  const dim = "rgba(255,255,255,.62)";
  let inside: React.ReactNode;
  if (look === "b") {
    const r = 4.5, c = 2 * Math.PI * r;
    inside = (
      <>
        <span data-manager-mem="" className="shrink-0">{mem}</span>
        {ctx !== null ? (
          <span data-manager-pcbar-context={ctx} className="inline-flex shrink-0 items-center gap-0.5" style={{ color: "#b9f2c8" }}>
            <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden><circle cx={6} cy={6} r={r} fill="none" stroke="rgba(255,255,255,.25)" strokeWidth={2} /><circle cx={6} cy={6} r={r} fill="none" stroke="#b9f2c8" strokeWidth={2} strokeDasharray={`${((c * ctx) / 100).toFixed(2)} ${c.toFixed(2)}`} transform="rotate(-90 6 6)" /></svg>
            {ctx}%
          </span>
        ) : null}
        <span data-manager-pcbar-last="" className="min-w-0 flex-1 truncate" style={{ color: dim, fontWeight: 600 }}>{last}</span>
      </>
    );
  } else if (look === "c") {
    /* drawn between its own low and high, so a small change over the turn still shows */
    const n = trail.length, low = Math.min(...(n ? trail : [0])), span = Math.max(1, Math.max(...(n ? trail : [1])) - low);
    const pts = n > 1 ? trail.map((v, i) => `${((i / (n - 1)) * 100).toFixed(1)},${(10.5 - ((v - low) / span) * 9).toFixed(1)}`).join(" ") : "0,6 100,6";
    inside = (
      <>
        <svg data-manager-pcbar-trail={n} className="min-w-0 flex-1" height={12} viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden>
          <polyline points={pts} fill="none" stroke={cost ? "#3dffae" : "rgba(255,255,255,.3)"} strokeWidth={1.6} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        </svg>
        <span data-manager-mem="" className="shrink-0">{mem}</span>
      </>
    );
  } else {
    inside = (
      <>
        <span data-manager-mem="" className="shrink-0">{mem}</span>
        <span aria-hidden className="block min-w-0 flex-1" style={{ height: 4, borderRadius: 2, background: "rgba(255,255,255,.22)" }}>
          <span data-manager-pill-bar="" className="block h-full" style={{ width: `${Math.round(share * 100)}%`, borderRadius: 2, background: "#3dffae" }} />
        </span>
        {cpu ? <span data-manager-cpu="" className="shrink-0" style={{ color: dim }}>{cpu} CPU</span> : null}
      </>
    );
  }
  return (
    <span data-manager-pill="" data-manager-pcbar={look} data-empty={cost ? undefined : "1"} tabIndex={0} title={title}
      onMouseEnter={() => onOver(true)} onMouseLeave={() => onOver(false)} onFocus={() => onOver(true)} onBlur={() => onOver(false)}
      className="inline-flex min-w-0 items-center"
      style={{ flex: "1 1 150px", maxWidth: 240, height: 18, boxSizing: "border-box", gap: 6, padding: "0 8px 0 4px", borderRadius: 999, background: "rgba(4,6,12,.74)", border: "1px solid rgba(255,255,255,.34)", color: "#fff", textShadow: "none", font: `800 10px/1 ${SANS}`, fontVariantNumeric: "tabular-nums", cursor: "help" }}>
      <span data-manager-usage={use.on ? "on" : "off"} role="img" aria-label={use.words} className="inline-block shrink-0 rounded-full"
        style={{ width: 10, height: 10, boxSizing: "border-box", background: use.on ? "#3dffae" : "#141922", border: `1px solid ${use.on ? "#dcfff1" : "#56607a"}`, boxShadow: use.on ? "0 0 7px #3dffae" : "none", animation: use.on ? "pane-usage-pulse 1.2s ease-in-out infinite" : "none" }} />
      {inside}
    </span>
  );
}

/** The cube, solid: top light blue, left red, right green, dark lines between, so it reads on any pane. */
export function SolidCube({ size = 18 }: { size?: number }) {
  return (
    <svg data-manager-cube-solid="" width={size} height={size} viewBox="0 0 20 20" aria-hidden style={{ display: "block", filter: "drop-shadow(0 1px 1px rgba(0,0,0,.7))" }}>
      <g stroke="#0b0d12" strokeWidth={0.9} strokeLinejoin="round">
        <polygon data-face="top" points="10,1 18.5,5.5 10,10 1.5,5.5" fill="#7fd4ff" />
        <polygon data-face="left" points="1.5,5.5 10,10 10,19 1.5,14.5" fill="#ff4d4d" />
        <polygon data-face="right" points="18.5,5.5 18.5,14.5 10,19 10,10" fill="#3ddc6a" />
      </g>
    </svg>
  );
}

export type PeekPictures = { id: string; chat: string; title: string; pictures: { key: string; label: string; src: string }[]; right: number; top: number };
/** A question's (or a picture round's) pictures, right of the column, while its chat's info row is under the pointer. */
export function PicturePeek({ peek }: { peek: PeekPictures | null }) {
  if (!peek || !peek.pictures.length || typeof document === "undefined") return null;
  const left = Math.round(peek.right + 10);
  const width = Math.max(220, Math.min(460, window.innerWidth - left - 12));
  const across = peek.pictures.length > 1 ? 2 : 1;
  const rows = Math.ceil(peek.pictures.length / across);
  const tall = 46 + rows * ((width / across) * (2 / 3) + 22);
  const top = Math.round(Math.max(8, Math.min(peek.top, window.innerHeight - tall - 8)));
  return createPortal(
    <div data-manager-peek-pictures={peek.id} data-for={peek.chat} role="tooltip" className="fixed z-[70] flex flex-col gap-1.5 rounded-xl"
      style={{ left, top, width, boxSizing: "border-box", padding: 8, pointerEvents: "none", background: "rgba(8,4,16,.94)", border: "1px solid rgba(255,255,255,.3)", boxShadow: "0 8px 30px rgba(0,0,0,.7)", color: "#f6f1ff", font: `600 11px/1.3 ${SANS}` }}>
      <b style={{ color: "#fff", overflowWrap: "anywhere" }}>{peek.title}</b>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))` }}>
        {peek.pictures.map((p) => (
          <figure key={p.key} data-manager-peek-picture={p.key} className="m-0 flex flex-col gap-0.5">
            <img src={p.src} alt={p.label} draggable={false} style={{ display: "block", width: "100%", aspectRatio: "3 / 2", objectFit: "contain", borderRadius: 4, background: "#000" }} />
            <figcaption className="truncate" style={{ fontSize: 10, color: "#d9d0ee" }}>{p.key.toUpperCase()} · {p.label}</figcaption>
          </figure>
        ))}
      </div>
    </div>,
    document.body,
  );
}

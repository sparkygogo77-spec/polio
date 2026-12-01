"use client";
/**
 * 📡 FEEDIN 4 (J, 1 Dec 2026: "pull this image like a floating card and it will cycle through the round, but it will
 * mention to me as an agent where it took inspiration; when it's showing me the new model legs I want it to show me
 * exactly the recreation it tried to make, but of course I like variation so I will allow more"): the Source card.
 *
 * Beside a take that is open (the model view, the sim box), it shows the reference picture that take recreates (the
 * option's `ref`) and the chat's line on where it took inspiration (its `why`); a take with no `ref` says "Free
 * variation". ‹ › step the round's takes, and the card follows the take. It can be dragged, folded to its head, and
 * opened full size. Its look follows the research and timeline source cards (dark glass, a small label, the source line).
 */
import * as React from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Maximize2, X } from "lucide-react";
import { useLive } from "@/features/agents/feed";
import { pictureUrl } from "@/features/agents/lanes";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { snapFile } from "./source";
import { roundOfTake, type DeskRound } from "@/features/models/roundmix";

export type SourceTake = { key: string; label: string; ref?: string; why?: string; desc?: string };
const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.22)", SANS = "Inter, system-ui, sans-serif";
const btn: React.CSSProperties = { display: "grid", placeItems: "center", width: 24, height: 24, borderRadius: 6, border: `1px solid ${EDGE}`, background: "transparent", color: INK, cursor: "pointer", padding: 0 };

/** Where the reference picture is read: the picture door the feed came through, or the Helper's; a snapshot path on the laptop. */
function useRefUrl(ref: string | undefined, snap: boolean): string {
  const base = useLive((s) => s.lanes.base);
  const [url, setUrl] = React.useState("");
  React.useEffect(() => {
    if (!ref) { setUrl(""); return; }
    if (!snap) { setUrl(pictureUrl(base && base.startsWith("http") ? base : `${HELPER_ORIGIN}/lanes/file`, ref)); return; }
    let live = true; void snapFile(ref, "image/png").then((u) => { if (live) setUrl(u); }); return () => { live = false; };
  }, [ref, snap, base]);
  return url;
}

/** The words of a take's source: its `why`, else what it gives; empty when the chat wrote neither. */
export const sourceWords = (t: SourceTake) => (t.why || t.desc || "").trim();

export function SourceCard({ round, take, at, of, onStep, snap = false, place = "absolute" }: {
  round: { id: string; title?: string }; take: SourceTake; at: number; of: number; onStep?: (by: number) => void; snap?: boolean; place?: "absolute" | "fixed";
}) {
  const url = useRefUrl(take.ref, snap);
  const [folded, setFolded] = React.useState(false);
  const [big, setBig] = React.useState(false);
  const [gone, setGone] = React.useState(false);
  const [pos, setPos] = React.useState<{ x: number; y: number } | null>(null);
  const drag = React.useRef<{ dx: number; dy: number } | null>(null);
  const box = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => setGone(false), [url]);
  const words = sourceWords(take);
  const down = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    const r = box.current!.getBoundingClientRect(), p = box.current!.offsetParent?.getBoundingClientRect() ?? { left: 0, top: 0 };
    drag.current = { dx: e.clientX - r.left + p.left, dy: e.clientY - r.top + p.top };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent) => { if (drag.current) setPos({ x: e.clientX - drag.current.dx, y: e.clientY - drag.current.dy }); };
  const up = () => { drag.current = null; };
  const free = !take.ref;
  return (
    <div ref={box} data-source-card={round.id} data-take={take.key} data-free={free ? "" : undefined} data-folded={folded ? "" : undefined}
      onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}
      style={{ position: place, zIndex: 30, ...(pos ? { left: pos.x, top: pos.y } : { right: 16, top: 64 }), width: 248, borderRadius: 12, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.86)", backdropFilter: "blur(6px)", boxShadow: "0 8px 28px rgba(0,0,0,.45)", color: INK, font: `500 12px ${SANS}`, overflow: "hidden", pointerEvents: "auto" }}>
      <div onPointerDown={down} onPointerMove={move} onPointerUp={up} data-source-card-head="" style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 8px 7px 10px", cursor: "grab", borderBottom: folded ? "none" : `1px solid ${EDGE}` }}>
        <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
          <span style={{ color: DIM, font: `800 9.5px ${SANS}`, letterSpacing: ".08em", textTransform: "uppercase" }}>Source · take {at + 1} of {of}</span>
          <span style={{ font: `700 12.5px ${SANS}`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{take.label}</span>
        </span>
        {onStep && of > 1 ? <>
          <button type="button" data-source-step="-1" aria-label="Previous take" onClick={() => onStep(-1)} style={btn}><ChevronLeft size={14} /></button>
          <button type="button" data-source-step="1" aria-label="Next take" onClick={() => onStep(1)} style={btn}><ChevronRight size={14} /></button>
        </> : null}
        <button type="button" data-source-fold="" aria-label={folded ? "Open the card" : "Fold the card"} onClick={() => setFolded((f) => !f)} style={btn}>{folded ? <ChevronDown size={14} /> : <ChevronUp size={14} />}</button>
      </div>
      {folded ? null : (
        <div style={{ display: "flex", flexDirection: "column", gap: 7, padding: 10 }}>
          {free ? (
            <span data-source-free="" style={{ display: "grid", placeItems: "center", aspectRatio: "4 / 3", borderRadius: 8, border: `1px dashed ${EDGE}`, color: DIM, font: `700 13px ${SANS}`, textAlign: "center", padding: 10 }}>Free variation<br /><span style={{ font: `500 11px ${SANS}` }}>no reference: the chat's own idea</span></span>
          ) : url && !gone ? (
            <button type="button" data-source-open="" title="Open full size" onClick={() => setBig(true)} style={{ position: "relative", padding: 0, border: 0, background: "rgba(0,0,0,.35)", borderRadius: 8, overflow: "hidden", cursor: "zoom-in" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img data-source-pic="" src={url} alt={`Reference for ${take.label}`} draggable={false} onError={() => setGone(true)} style={{ display: "block", width: "100%", aspectRatio: "4 / 3", objectFit: "contain" }} />
              <Maximize2 size={13} style={{ position: "absolute", right: 6, bottom: 6, color: INK, opacity: 0.8 }} />
            </button>
          ) : (
            <span data-source-missing="" style={{ display: "grid", placeItems: "center", aspectRatio: "4 / 3", borderRadius: 8, background: "rgba(0,0,0,.35)", color: DIM, font: `600 11px ${SANS}`, padding: 10, textAlign: "center" }}>{url ? `The reference picture is not there (${take.ref!.split("/").pop()})` : "Reading the reference…"}</span>
          )}
          <span data-source-why="" style={{ color: words ? INK : DIM, lineHeight: 1.4 }}>{words || (free ? "The chat did not say what it drew on." : "The chat did not say what it took from it.")}</span>
          {take.ref ? <span style={{ color: DIM, font: `500 10.5px ${SANS}`, overflowWrap: "anywhere" }}>{take.ref.split("/").pop()}</span> : null}
          <span style={{ color: DIM, font: `500 10.5px ${SANS}` }}>Round {round.title || round.id}</span>
        </div>
      )}
      {big && url ? (
        <div data-source-big="" onClick={() => setBig(false)} style={{ position: "fixed", inset: 0, zIndex: 95, background: "rgba(0,0,0,.88)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, padding: 20, cursor: "zoom-out" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="" style={{ maxWidth: "100%", maxHeight: "86%", objectFit: "contain" }} />
          <span style={{ color: INK, font: `600 13px ${SANS}`, maxWidth: 720, textAlign: "center" }}>{take.label}: {words}</span>
          <button type="button" aria-label="Close" onClick={() => setBig(false)} style={{ ...btn, width: 30, height: 30 }}><X size={16} /></button>
        </div>
      ) : null}
    </div>
  );
}

/** 📡 FEEDIN 4: the card for a take named by its model (the sim box); nothing when the model is in no round. */
export function TakeSource({ name, place = "fixed" }: { name: string; place?: "absolute" | "fixed" }) {
  const rounds = useLive((s) => s.lanes.feed?.rounds);
  const hit = React.useMemo(() => roundOfTake((rounds ?? []) as unknown as DeskRound[], name), [rounds, name]);
  if (!hit) return null;
  return <SourceCard round={hit.round} take={hit.option} at={Math.max(0, hit.round.options.indexOf(hit.option))} of={hit.round.options.length} place={place} />;
}

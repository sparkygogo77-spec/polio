"use client";
/**
 * 🏠 HUBPOLISH item 1a: a model card's polish icons. One small icon per kind of polish; a press on one opens a one-line
 * prompt on this card only, and Send queues the polish with the coordinator (a `say` press naming the model's folder and
 * the kind; several cards can queue, one after another). The film icon opens the animation map (🎞 ANIMMAP's) instead.
 */
import * as React from "react";
import { Activity, Map as MapIcon, Paintbrush, Send, X } from "lucide-react";
import { readLanes, useLive } from "@/features/agents/feed";
import { columnsOf, coordLabel, currentOf } from "@/features/agents/manager";
import { post } from "@/features/agents/panel/MessageVoid";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { POLISH_KINDS, polishText, type PolishKind } from "./polishLine";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";
const ICON = { texture: Paintbrush, motion: Activity, anims: MapIcon } as const;

export function PolishBar({ project, model, tint, onMap }: { project: string; model: { id: string; name: string; path?: string | null }; tint: string; onMap: () => void }) {
  const [open, setOpen] = React.useState<PolishKind | null>(null);
  const [words, setWords] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const [queued, setQueued] = React.useState<PolishKind[]>([]);
  const feed = useLive((s) => s.lanes.feed);
  const col = React.useMemo(() => currentOf(columnsOf(feed ?? null)), [feed]);
  const line = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => { if (open) { if (!feed) void readLanes(); line.current?.focus(); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = async () => {
    if (!open || busy) return;
    if (!col) { setSaid("No coordinator is open to take it: start one in the C-Panel, then Send again."); return; }
    setBusy(true); setSaid("");
    const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "say", target: col.id, text: polishText(open, model, project, words) }, true);
    setBusy(false);
    if (!r.ok) { setSaid(`${r.says} Your words are still in the line.`); return; }
    setQueued((q) => (q.includes(open) ? q : [...q, open]));
    setSaid(`Queued with ${coordLabel(col)}.`);
    setWords(""); setOpen(null);
  };
  /* Pointer and keys stay on the bar: the card under it opens the Model view on a press and plays on hover. */
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <div data-hub-polish={model.id} onClick={stop} onContextMenu={stop} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
        {POLISH_KINDS.map((k) => {
          const Icon = ICON[k.id];
          const on = open === k.id;
          const done = queued.includes(k.id);
          return (
            <button key={k.id} type="button" data-hub-polish-kind={k.id} aria-pressed={on} aria-label={k.label} title={done ? `${k.hint} (queued)` : k.hint}
              onClick={() => { if (!k.prompt) { onMap(); return; } setOpen(on ? null : k.id); setSaid(""); }}
              className="tactile" style={{ position: "relative", display: "grid", placeItems: "center", width: 26, height: 24, borderRadius: 7, cursor: "pointer", border: `1px solid ${on ? tint : EDGE}`, background: on ? `${tint}26` : "transparent", color: on ? INK : DIM }}>
              <Icon size={13} />
              {done ? <span data-hub-polish-queued="" style={{ position: "absolute", top: -2, right: -2, width: 7, height: 7, borderRadius: 4, background: "#7dff8a" }} /> : null}
            </button>
          );
        })}
        {said && !open ? <span data-hub-polish-said="" role="status" style={{ marginLeft: 4, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: /^Queued/.test(said) ? "#b8f5c8" : "#ffc9c9", font: `600 11px ${SANS}` }} title={said}>{said}</span> : null}
      </div>
      {open ? (
        <form data-hub-polish-line={open} onSubmit={(e) => { e.preventDefault(); void send(); }} style={{ display: "flex", gap: 4 }}>
          <input ref={line} data-hub-polish-words="" value={words} onChange={(e) => setWords(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") setOpen(null); }}
            placeholder={`${POLISH_KINDS.find((k) => k.id === open)!.label}: what to fix?`} aria-label={`Polish ${model.name}: ${POLISH_KINDS.find((k) => k.id === open)!.label}`}
            style={{ flex: 1, minWidth: 0, height: 26, padding: "0 8px", borderRadius: 7, border: `1px solid ${tint}88`, background: "rgba(0,0,0,.5)", color: INK, font: `500 12px ${SANS}` }} />
          <button type="submit" data-hub-polish-send="" disabled={busy} title="Queue this polish with the coordinator" className="tactile"
            style={{ display: "flex", alignItems: "center", gap: 4, height: 26, padding: "0 9px", borderRadius: 7, cursor: "pointer", border: `1px solid ${tint}`, background: `${tint}33`, color: INK, font: `700 11px ${SANS}`, opacity: busy ? 0.6 : 1 }}><Send size={11} />Send</button>
          <button type="button" data-hub-polish-close="" aria-label="Close the line" onClick={() => setOpen(null)} className="tactile"
            style={{ display: "grid", placeItems: "center", width: 26, height: 26, borderRadius: 7, cursor: "pointer", border: `1px solid ${EDGE}`, background: "transparent", color: DIM }}><X size={12} /></button>
        </form>
      ) : null}
      {said && open ? <span data-hub-polish-said="" role="status" style={{ color: "#ffc9c9", font: `600 11px ${SANS}` }}>{said}</span> : null}
    </div>
  );
}

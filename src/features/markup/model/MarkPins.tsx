"use client";
/**
 * 📍 MARKTIME (J, 1 Dec 2026: "My markups should be timestamped onto the timeline of the model animation loop I'm
 * playing instead of a line above the console, make them tagged little arrows or cards onto the timeline when I paused
 * to mark it"): each mark on a moving model is a small tagged arrow over the play bar's scrubber, at the frame it was
 * drawn on. Pointed at, it opens a card: the picture as drawn and the mark's words. Pressed, the take goes to that
 * frame (paused) from the view it was drawn from, and the mark is picked.
 *
 * Sits inside the scrubber's box (`position: relative`); `frames` is the play bar's count, so a pin lines up with the
 * scrubber's own thumb at that frame.
 */
import * as React from "react";
import type { Mark3d } from "./session";

const THUMB = 14; // the range input's thumb, about; pins line up with its centre

export function MarkPins({ session, frames }: { session: Mark3d; frames: number }) {
  React.useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const [open, setOpen] = React.useState<string | null>(null);
  const pins = session.pins();
  if (!pins.length) return null;
  return (
    <span data-mark-pins={pins.length} aria-label="Your marks on the timeline" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {pins.map((p) => {
        const f = Math.min(frames, Math.max(1, p.frame));
        const at = frames > 1 ? (f - 1) / (frames - 1) : 0;
        const left = `calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${at.toFixed(4)})`;
        const key = `${p.correction}:${p.frame}`;
        const words = p.words.trim();
        const label = `Mark ${p.correction}, frame ${f} (${p.time.toFixed(2)} s)${words ? `: ${words}` : ""}. Press to go there.`;
        return (
          <span key={key} style={{ position: "absolute", left, bottom: "calc(50% + 2px)", transform: "translateX(-50%)", zIndex: open === key ? 6 : 5, pointerEvents: "auto" }}
            onPointerEnter={() => setOpen(key)} onPointerLeave={() => setOpen((o) => (o === key ? null : o))}>
            <button type="button" data-mark-pin={p.correction} data-mark-pin-frame={f} aria-label={label}
              onFocus={() => setOpen(key)} onBlur={() => setOpen((o) => (o === key ? null : o))}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                session.backTo(p.stroke);
                /* A still-moving take: hold it on the mark's own frame even when its view is gone. */
                const st = session.stage;
                if (typeof st.seek === "function") { st.seek(p.time); st.paused = true; st.dirty = true; }
                session.select(p.correction);
              }}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: 0, background: "transparent", border: 0, cursor: "pointer" }}>
              <span style={{ minWidth: 13, height: 13, padding: "0 3px", borderRadius: 4, fontSize: 9.5, fontWeight: 900, lineHeight: "13px", textAlign: "center", color: "#0a0614", background: p.color, boxShadow: open === key ? `0 0 0 1.5px #fff, 0 0 8px ${p.color}` : "0 0 0 1px rgba(10,6,20,.8)" }}>{p.correction}</span>
              <span aria-hidden style={{ width: 0, height: 0, borderLeft: "4px solid transparent", borderRight: "4px solid transparent", borderTop: `5px solid ${p.color}` }} />
            </button>
            {/* 🧱 SANDFIX2 (J, 7 Dec: "i need delete buttons here"): beside the pin while it is hovered or focused (it sits in the bar, which the layer leaves pressable): the mark, its ink and its words go. */}
            {open === key ? (
              <button type="button" data-mark-pin-delete={p.correction} aria-label={`Delete mark ${p.correction}`} title={`Delete mark ${p.correction} (its ink and words)`}
                onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); session.remove(p.correction); }}
                style={{ position: "absolute", left: "100%", top: 0, marginLeft: 1, width: 14, height: 14, padding: 0, borderRadius: 4, fontSize: 11, lineHeight: "12px", fontWeight: 800, color: "#fff", background: "rgba(255,59,107,.85)", border: 0, cursor: "pointer" }}>×</button>
            ) : null}
            {open === key ? <PinCard session={session} n={p.correction} frame={f} time={p.time} words={words} color={p.color} /> : null}
          </span>
        );
      })}
    </span>
  );
}

function PinCard({ session, n, frame, time, words, color }: { session: Mark3d; n: number; frame: number; time: number; words: string; color: string }) {
  const [pic, setPic] = React.useState<string | null>(null);
  React.useEffect(() => {
    let live = true;
    void session.thumbOf(n).then((u) => { if (live) setPic(u); });
    return () => { live = false; };
  }, [session, n]);
  return (
    <span data-mark-pin-card={n} role="tooltip"
      style={{ position: "absolute", bottom: "calc(100% + 6px)", left: "50%", transform: "translateX(-50%)", width: 180, display: "flex", flexDirection: "column", gap: 4, padding: 5, borderRadius: 8, background: "rgba(10,6,20,.95)", border: `1px solid ${color}`, boxShadow: `0 4px 14px rgba(0,0,0,.5), 0 0 8px ${color}55`, color: "#f6f1ff", fontFamily: "Inter, system-ui, sans-serif", pointerEvents: "none" }}>
      {pic ? <img data-mark-pin-pic="" src={pic} alt={`Mark ${n} as drawn`} style={{ width: "100%", borderRadius: 5, display: "block" }} />
        : <span style={{ height: 60, borderRadius: 5, background: "rgba(255,255,255,.06)" }} />}
      <span style={{ display: "flex", alignItems: "baseline", gap: 6, fontSize: 10.5 }}>
        <b style={{ color }}>Mark {n}</b>
        <span style={{ color: "#a99fc4", fontVariantNumeric: "tabular-nums" }}>frame {frame} · {time.toFixed(2)} s</span>
      </span>
      <span data-mark-pin-words="" style={{ fontSize: 11.5, lineHeight: 1.3, color: words ? "#f6f1ff" : "#8f86a8", overflowWrap: "anywhere" }}>{words || "No words yet: type them in the box by the mark."}</span>
    </span>
  );
}

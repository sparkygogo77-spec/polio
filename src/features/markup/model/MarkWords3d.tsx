"use client";
/**
 * ✏ MARKPROMPT (J, 29 Nov 2026: "on markups prompt boxes should open in 3d space like how the lines do with the
 * buttons for camera angles it should be apart of hte same button that makes me view it as i drew it so the prompt
 * matches"): each mark's words box sits in the scene beside its ink, and turns with the model like the ink does.
 * Its first key is the way back: the camera it was drawn from and the take on the frame it was drawn at, so the
 * words and the view match. Turned away from, the box dims (the words read right from where it was drawn).
 *
 * `spots` are the session's `wordSpots()` made relative to the box the canvas sits in.
 */
import * as React from "react";
import { ownWords } from "./correction";
import type { Mark3d } from "./session";
import { keepKeys } from "./ModelLines";

export type WordSpot = ReturnType<Mark3d["wordSpots"]>[number];

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";

/** The way back's words: "as drawn", plus the frame when the take was moving. */
export const backWords = (s: Pick<WordSpot, "take">) => (s.take ? `View it as you drew it: this angle, frame ${s.take.frame} (${s.take.time.toFixed(2)} s)` : "View it as you drew it: this angle");

/**
 * ✏️ MARKSNAP (J, 8 Dec 17:37: "delete the xyz buttons they dont work and instead i want all the controls to be dynamic on
 * the models itself instead of that control in the console"): the mark's controls ride on the mark, in the scene beside its
 * ink: drag a grip left or right to stretch the marked part along x, y or z (×0.1 to ×10, Blender's axes; a double-click
 * puts it back to ×1), and a colour well proposes its colour. They go with the mark when it is sent.
 */
const AXES = [["x", "#ff5f6d"], ["y", "#6dff8a"], ["z", "#6db8ff"]] as const;
export const stretchFrom = (from: number, dx: number) => Number(Math.min(10, Math.max(0.1, from * 2 ** (dx / 60))).toFixed(2));
function OnModel({ session, n, stretch, colour, edge }: { session: Mark3d; n: number; stretch?: { x: number; y: number; z: number }; colour?: string; edge: string }) {
  const grip = (axis: "x" | "y" | "z") => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const el = e.currentTarget, x0 = e.clientX, from = stretch?.[axis] ?? 1;
    el.setPointerCapture?.(e.pointerId);
    const mv = (ev: PointerEvent) => session.setStretch(n, axis, stretchFrom(from, ev.clientX - x0));
    const up = () => { el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); };
    el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  };
  return (
    <span data-mark-on-model={n} className="flex w-full items-center gap-1" style={{ paddingTop: 2, borderTop: `1px solid ${edge}33` }}>
      {AXES.map(([a, tone]) => {
        const v = stretch?.[a] ?? 1;
        return (
          <button key={a} type="button" data-mark-stretch={a} data-mark-stretch-value={v} aria-label={`Stretch along ${a}: ×${v}. Drag left or right; double-click for ×1`}
            title={`Stretch along ${a}: drag left or right (×${v}); double-click puts it back`}
            onPointerDown={grip(a)} onDoubleClick={(e) => { e.stopPropagation(); session.setStretch(n, a, undefined); }}
            style={{ flex: "1 1 0", minWidth: 0, height: 18, padding: "0 3px", borderRadius: 5, fontSize: 10, fontWeight: 800, color: v === 1 ? "#cfc6e6" : "#0a0614", background: v === 1 ? "rgba(255,255,255,.06)" : tone, border: `1px solid ${tone}`, cursor: "ew-resize", touchAction: "none", whiteSpace: "nowrap", font: `800 10px ${mono}` }}>
            ↔{a}{v === 1 ? "" : ` ×${v}`}
          </button>
        );
      })}
      <label data-mark-colour={colour ?? ""} title={colour ? `Colour proposed: ${colour} (right-click to take it off)` : "Propose a colour for the marked part"}
        onContextMenu={(e) => { if (colour) { e.preventDefault(); e.stopPropagation(); session.setColour(n, undefined); } }}
        style={{ flex: "none", width: 18, height: 18, borderRadius: 5, border: `1px solid ${edge}`, background: colour ?? "repeating-linear-gradient(45deg, rgba(255,255,255,.18) 0 3px, transparent 3px 6px)", cursor: "pointer", overflow: "hidden", position: "relative" }}>
        <input type="color" aria-label="Colour for the marked part" value={colour ?? "#ffffff"} onChange={(e) => session.setColour(n, e.target.value)} style={{ position: "absolute", inset: 0, opacity: 0, cursor: "pointer" }} />
      </label>
    </span>
  );
}

export function MarkWords3d({ session, spots, width }: { session: Mark3d; spots: readonly WordSpot[]; width?: number }) {
  React.useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  if (!spots.length) return null;
  return (
    <>
      {spots.map((s) => {
        const c = session.get(s.correction);
        if (!c) return null;
        const w = 180;
        /* Opens to the right of the ink; flips left near the right edge so it stays on the canvas. */
        const left = width && s.x + 14 + w > width ? Math.max(0, s.x - 14 - w) : s.x + 14;
        return (
          <div key={s.correction} data-mark-words-3d={s.correction} data-mark-words-away={s.away ? "1" : "0"} data-markup-pass=""
            className="pointer-events-auto absolute flex flex-wrap items-center gap-1"
            style={{ left, top: s.y, transform: "translateY(-50%)", width: w, padding: "2px 4px", borderRadius: 7, background: "rgba(10,6,20,.82)", border: `1px solid ${s.color}`, boxShadow: `0 0 8px ${s.color}55`, opacity: s.away ? 0.6 : 1, zIndex: 2 }}
            onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
            <button type="button" data-mark-words-back={s.stroke} aria-label={backWords(s)} title={backWords(s)}
              onClick={(e) => { e.stopPropagation(); session.backTo(s.stroke); session.select(s.correction); }}
              style={{ flex: "none", display: "inline-flex", alignItems: "center", gap: 3, height: 18, padding: "0 4px", borderRadius: 5, fontSize: 10, fontWeight: 800, color: "#0a0614", background: s.color, border: 0, cursor: "pointer" }}>
              {c.n}{s.take ? <span data-mark-words-frame={s.take.frame} style={{ fontWeight: 600 }}>·f{s.take.frame}</span> : null}
            </button>
            <input data-mark-words-input={s.correction} aria-label={`What to change at mark ${c.n}`} value={ownWords(c)} placeholder="what to change here" maxLength={500}
              onFocus={() => session.current !== c.n && session.select(c.n)}
              onChange={(e) => session.setWords(c.n, e.target.value)}
              {...keepKeys}
              style={{ flex: "1 1 auto", minWidth: 0, height: 20, padding: "0 3px", border: 0, borderBottom: `1px solid ${s.color}88`, background: "transparent", color: s.color, caretColor: s.color, font: `11.5px ${mono}`, outline: "none" }} />
            {/* 🧱 SANDFIX2 (J, 7 Dec: "i need delete buttons here"): take this mark away, its ink and its words with it. */}
            <button type="button" data-mark-words-delete={c.n} aria-label={`Delete mark ${c.n}`} title={`Delete mark ${c.n}`}
              onClick={(e) => { e.stopPropagation(); session.remove(c.n); }}
              style={{ flex: "none", width: 18, height: 18, padding: 0, borderRadius: 5, fontSize: 12, lineHeight: "16px", fontWeight: 800, color: "#ff8a9d", background: "rgba(255,59,107,.14)", border: "1px solid rgba(255,59,107,.5)", cursor: "pointer" }}>×</button>
            <OnModel session={session} n={c.n} stretch={c.stretch} colour={c.colour} edge={s.color} />
          </div>
        );
      })}
    </>
  );
}

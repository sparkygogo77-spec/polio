"use client";
/**
 * 🎯 MARK3D: the strip of chips under the model after a stroke. It fills one sentence: what (a verb), how much
 * (a little, a lot, or the drag handle's real distance or scale), toward what (draw a target, pick a colour off
 * the model, like a part), and optional words. The sentence reads back on top; a gap shows as one nudge under it.
 */
import * as React from "react";
import { X } from "lucide-react";
import { amountKind, nudgeFor, ownWords, towardWords, VERBS, type Amount } from "./correction";
import { INKS, type Mark3d } from "./session";
import { AdhereChips } from "./AdhereChips";

const chip = (on: boolean): React.CSSProperties => ({
  height: 22, padding: "0 7px", borderRadius: 11, fontSize: 11.5, fontWeight: 600, whiteSpace: "nowrap",
  color: on ? "#120814" : "#f4eef8", background: on ? "#ffd23f" : "rgba(255,255,255,.1)", border: `1px solid ${on ? "#ffd23f" : "rgba(255,255,255,.22)"}`,
});

const fix = (n: number) => Number(n.toFixed(2));

export function Mark3dStrip({ session }: { session: Mark3d }) {
  React.useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const n = session.current;
  const c = n !== null ? session.get(n) : undefined;
  const drag = React.useRef<{ x: number; v: number } | null>(null);
  if (!c) return null;
  const ink = INKS[(c.n - 1) % INKS.length];
  const kind = amountKind(c.verb);
  const nudge = nudgeFor(c);
  const armed = session.armed?.correction === c.n ? session.armed.kind : null;
  const value = c.amount && c.amount.kind !== "words" ? c.amount.value : null;
  const step = session.radius / 300;

  const startValue = () => (kind === "scale" ? (value ?? (c.verb === "smaller" ? 0.8 : 1.2)) : (value ?? fix(Math.max(0.01, session.radius * 0.05))));
  const setValue = (v: number) => {
    const a: Amount = kind === "scale" ? { kind: "scale", value: fix(Math.min(10, Math.max(0.1, v))) } : { kind: "distance", value: fix(Math.max(0, v)), unit: "units" };
    session.setAmount(c.n, a);
  };
  const handleWords = kind === "scale" ? `×${fix(startValue())}` : `${fix(startValue())} units`;

  return (
    <div data-mark3d-strip={c.n} className="flex flex-col gap-1" style={{ background: "rgba(14,8,22,.93)", border: `2px solid ${ink}`, borderRadius: 10, padding: "6px 8px", color: "#fff", maxWidth: "100%" }}
      onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
      <div className="flex items-start gap-1.5">
        <b style={{ color: ink, fontSize: 12 }}>{c.n}</b>
        <span data-mark3d-strip-sentence="" style={{ fontSize: 12.5, lineHeight: 1.3, overflowWrap: "anywhere" }}>{ownWords(c) || `Mark ${c.n}`}</span>
        {c.strokes.some((s) => s.adhere) ? <AdhereChips value={session.adhereOf(c.n)} set={(v) => session.setAdhere(v, c.n)} /> : null}
        <button type="button" aria-label="Close the strip" data-mark3d-strip-close="" className="ml-auto shrink-0 opacity-70 hover:opacity-100" onClick={() => session.select(null)}><X className="size-3.5" /></button>
      </div>
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="What should change">
        {VERBS.map((v) => (
          <button key={v} type="button" data-mark3d-verb={v} aria-pressed={c.verb === v} style={chip(c.verb === v)} onClick={() => session.setVerb(c.n, v)}>{v}</button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1">
        {kind && (
          <>
            <span style={{ fontSize: 11, opacity: 0.7 }}>how much</span>
            {(["a little", "a lot"] as const).map((w) => (
              <button key={w} type="button" data-mark3d-amount={w === "a little" ? "little" : "lot"} aria-pressed={c.amount?.kind === "words" && c.amount.value === w} style={chip(c.amount?.kind === "words" && c.amount.value === w)}
                onClick={() => session.setAmount(c.n, c.amount?.kind === "words" && c.amount.value === w ? undefined : { kind: "words", value: w })}>{w}</button>
            ))}
            {kind !== "words" && (
              <button type="button" data-mark3d-handle={kind} aria-label={`Drag sideways to set ${kind === "scale" ? "the scale" : "the distance"}`} title="Drag sideways (or arrow keys)"
                style={{ ...chip(value !== null), cursor: "ew-resize", touchAction: "none", fontVariantNumeric: "tabular-nums" }}
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, v: startValue() }; setValue(startValue()); }}
                onPointerMove={(e) => {
                  const d = drag.current;
                  if (!d) return;
                  const dx = e.clientX - d.x;
                  setValue(kind === "scale" ? d.v * Math.exp(dx / 200) : d.v + dx * step);
                }}
                onPointerUp={() => { drag.current = null; }}
                onPointerCancel={() => { drag.current = null; }}
                onKeyDown={(e) => {
                  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                  e.preventDefault();
                  const s = e.key === "ArrowRight" ? 1 : -1;
                  setValue(kind === "scale" ? startValue() * Math.exp(s * 0.05) : startValue() + s * step * 5);
                }}>
                ⟷ {handleWords}
              </button>
            )}
            <span style={{ width: 6 }} />
          </>
        )}
        <span style={{ fontSize: 11, opacity: 0.7 }}>toward</span>
        <button type="button" data-mark3d-toward="target" aria-pressed={armed === "target"} style={chip(armed === "target" || c.toward?.kind === "stroke")} title="Your next stroke or arrow is where this goes"
          onClick={() => session.arm(armed === "target" ? null : { kind: "target", correction: c.n })}>{armed === "target" ? "draw it now…" : "draw target"}</button>
        <button type="button" data-mark3d-toward="colour" aria-pressed={armed === "colour"} style={chip(armed === "colour" || c.toward?.kind === "colour")} title="Click the model to take a colour from it"
          onClick={() => session.arm(armed === "colour" ? null : { kind: "colour", correction: c.n })}>
          {c.toward?.kind === "colour" ? <span className="inline-flex items-center gap-1"><span style={{ width: 10, height: 10, borderRadius: 5, background: c.toward.hex, display: "inline-block" }} />{c.toward.hex}</span> : armed === "colour" ? "click the model…" : "pick colour"}
        </button>
        <button type="button" data-mark3d-toward="part" aria-pressed={armed === "part"} style={chip(armed === "part" || c.toward?.kind === "part")} title="Click the part of the model it should be like"
          onClick={() => session.arm(armed === "part" ? null : { kind: "part", correction: c.n })}>{armed === "part" ? "click the model…" : "like a part"}</button>
        {c.toward && <button type="button" data-mark3d-toward-clear="" title={towardWords(c.toward)} style={{ ...chip(false), opacity: 0.75 }} onClick={() => session.setToward(c.n, undefined)}>clear</button>}
        <input data-mark3d-words="" value={c.words} placeholder="words (optional)" maxLength={500} onChange={(e) => session.setWords(c.n, e.target.value)} onKeyDown={(e) => e.stopPropagation()}
          style={{ flex: "1 1 120px", minWidth: 100, height: 22, background: "rgba(0,0,0,.5)", color: "#fff", border: "1px solid rgba(255,255,255,.25)", borderRadius: 11, padding: "0 8px", fontSize: 11.5 }} />
      </div>
      {nudge && <span data-mark3d-nudge="" style={{ fontSize: 11.5, color: "#ffd23f" }}>{nudge}</span>}
    </div>
  );
}

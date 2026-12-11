"use client";
/**
 * 📎 CLIP: the strip of picks, just above the coordinator's message box. One thumbnail per part J picked on the
 * board, newest at the left of the bottom row, rows stacking upward. ✓ puts that exact picture in the prompt being
 * written (again takes it out); × lets the pick go. Past eight a "+N" key shows them all. The strip is laid over
 * what is above it (the chat panes, the message lines): it never pushes the box.
 */
import * as React from "react";
import { picSrc } from "../park/park";
import type { Colours } from "../manager";
import { watchScreenClips } from "./capture/screenClips";
import { CLIP, clearClip, dropClip, tickClip, titleOf, useClip, watchClip } from "./clip";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const INK = "#f6f1ff", DIM = "#9aa6b8", TICK = "#7dffb0";

export function ClipStrip({ colour, style }: { colour: Colours; style?: React.CSSProperties }) {
  React.useEffect(() => watchClip(), []);
  /* 🎥 CLIPCAP: a clip from the Helper's Ctrl+Alt+C lands here as a ticked pick. */
  React.useEffect(() => watchScreenClips(), []);
  const picks = useClip((s) => s.picks);
  const [all, setAll] = React.useState(false);
  React.useEffect(() => { if (picks.length <= CLIP.shown) setAll(false); }, [picks.length]);
  if (!picks.length) return null;
  const shown = all ? picks : picks.slice(0, CLIP.shown);
  const more = picks.length - shown.length;
  const ticked = picks.filter((p) => p.ticked).length;
  const chip: React.CSSProperties = { height: 18, padding: "0 7px", borderRadius: 5, fontSize: 10, fontWeight: 800, fontFamily: mono, color: INK, background: "rgba(8,6,14,.92)", border: "1px solid rgba(255,255,255,.28)", cursor: "pointer", pointerEvents: "auto" };
  return (
    <div data-clip-strip={picks.length} data-clip-ticked={ticked} data-clip-all={all ? "" : undefined} role="group" aria-label="What you picked on the board"
      onPointerDown={(e) => e.stopPropagation()}
      style={{ display: "flex", flexDirection: "column", gap: 4, pointerEvents: "none", fontFamily: mono, ...style }}>
      {/* wrap-reverse: the first (newest) thumbnails are the bottom row, the next rows stack upward. */}
      <div data-clip-picks="" style={{ display: "flex", flexWrap: "wrap-reverse", alignContent: "flex-start", gap: 5, maxHeight: "70vh", overflowY: all ? "auto" : "visible", scrollbarWidth: "thin" }}>
        {shown.map((p) => (
          <figure key={p.id} data-clip-pick={p.id} data-clip-state={p.state} data-clip-on={p.ticked ? "" : undefined} title={`${titleOf(p)}${p.missing.length ? `\nNot drawn: ${p.missing.join("; ")}` : ""}`}
            style={{ position: "relative", margin: 0, width: 98, pointerEvents: "auto", borderRadius: 7, overflow: "hidden", background: "#05040a", border: `1.5px solid ${p.ticked ? TICK : colour.inner}`, boxShadow: p.ticked ? `0 0 10px ${TICK}aa` : "0 2px 8px rgba(0,0,0,.7)" }}>
            <span style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: 60, background: "#000" }}>
              {p.pic ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img data-clip-picture="" src={picSrc(p.pic)} alt={titleOf(p)} draggable={false} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", opacity: p.state === "drawing" ? 0.5 : 1 }} />
              ) : (
                <span style={{ fontSize: 9.5, color: p.state === "failed" ? "#ffc9c9" : DIM }}>{p.state === "failed" ? "not drawn" : "drawing…"}</span>
              )}
            </span>
            <figcaption data-clip-name="" style={{ padding: "2px 4px 3px", fontSize: 9, lineHeight: 1.25, color: INK, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {p.name} <span style={{ color: DIM }}>{p.w}×{p.h}</span>
            </figcaption>
            <button type="button" data-clip-tick="" aria-pressed={p.ticked} disabled={!p.pic} onClick={() => tickClip(p.id)}
              aria-label={p.ticked ? `Take ${p.name} out of your prompt` : `Add ${p.name} to your prompt`} title={p.ticked ? "In your prompt: press to take it out" : "Add this picture to your prompt"}
              style={{ position: "absolute", left: 3, top: 3, display: "flex", alignItems: "center", justifyContent: "center", width: 20, height: 20, borderRadius: 5, padding: 0, cursor: p.pic ? "pointer" : "default", background: p.ticked ? TICK : "rgba(0,0,0,.82)", border: `1.5px solid ${TICK}`, opacity: p.pic ? 1 : 0.4 }}>
              {/* An empty box until ticked: a faint mark says what the box is for. */}
              <svg aria-hidden viewBox="0 0 12 12" width="12" height="12" style={{ opacity: p.ticked ? 1 : 0.35 }}><path d="M2 6.5 5 9.5 10 3" fill="none" stroke={p.ticked ? "#04121c" : TICK} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <button type="button" data-clip-drop="" aria-label={`Let ${p.name} go`} title="Let this pick go" onClick={() => dropClip(p.id)}
              style={{ position: "absolute", right: 3, top: 3, width: 16, height: 16, borderRadius: 8, padding: 0, fontSize: 11, lineHeight: "14px", cursor: "pointer", color: INK, background: "rgba(0,0,0,.78)", border: "1px solid rgba(255,255,255,.4)" }}>
              ×
            </button>
          </figure>
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
        {more > 0 ? <button type="button" data-clip-more={more} style={chip} title="Show every pick" onClick={() => setAll(true)}>+{more}</button> : null}
        {all && picks.length > CLIP.shown ? <button type="button" data-clip-fewer="" style={chip} onClick={() => setAll(false)}>Fewer</button> : null}
        {picks.length > 1 ? <button type="button" data-clip-clear="" style={chip} title="Let every pick go" onClick={clearClip}>Clear</button> : null}
        <span data-clip-says="" role="status" style={{ padding: "1px 6px", borderRadius: 5, fontSize: 10, fontWeight: 700, color: ticked ? TICK : DIM, background: "rgba(8,6,14,.88)" }}>
          {ticked ? `${ticked} ${ticked === 1 ? "picture goes" : "pictures go"} with your next message` : "Tick a picture to add it to your prompt"}
        </span>
      </div>
    </div>
  );
}

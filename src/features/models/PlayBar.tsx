"use client";
/**
 * 🏮 MODELBOARD (J, 28 Nov 2026: "I should be able to press play to play the animation sequences and pause and have
 * that option"): Play / Pause and a scrubber for a model whose file moves (its glTF clips, or the lantern's charge).
 * It loops by itself; Pause holds the frame it is on; dragging the scrubber moves it by hand, playing or paused.
 * Shown only for a model that has something to play.
 *
 * 🎞 VIEWER (J, 28 Nov 2026: "space should pause in the model animation viewing page, and could you just tell me what
 * the current fps recorded here is"): Space plays and pauses (not while typing in a box), and the bar shows the frame
 * rate the take was recorded at, read from its keys (`ModelStage.fps`); frames are counted at that rate.
 */
import * as React from "react";
import { frameLoop } from "@/core/lib/atRest";
import { Pause, Play } from "lucide-react";
import type { ModelStage } from "./viewer";
import type { Mark3d } from "@/features/markup/model/session";
import { MarkPins } from "@/features/markup/model/MarkPins";
import { AnatomyLayersStrip } from "@/features/sandbox/AnatomyLayersStrip";

type Line = { time: number; duration: number; paused: boolean; fps: number };

/** True when Space belongs to what has the keys: a box being typed in, a list, a slider. */
export function spaceTaken(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return false;
  if (el.isContentEditable || el.tagName === "TEXTAREA" || el.tagName === "SELECT") return true;
  return el.tagName === "INPUT" && !["range", "checkbox", "radio", "button"].includes((el as HTMLInputElement).type);
}

export function PlayBar({ stage, className, style, slim, onEvent, marks }: { stage: () => ModelStage | null; className?: string; style?: React.CSSProperties; slim?: boolean; onEvent?: (kind: "play" | "pause" | "seek", frame: number) => void; marks?: Mark3d | null }) {
  const [line, setLine] = React.useState<Line | null>(null);
  const [all, setAll] = React.useState(false);
  /* ⚡ SANDPERF2 (J, 6 Dec: "optimize" the sandbox): the bar (and its mark pins) re-rendered on every frame the take
     moved, about 24 times a second. Now it renders when play / pause, the length, the rate or the guests change; the
     frame itself goes straight into the scrubber, the "n / m" text and data-frame. */
  const frameNow = React.useRef(1);
  const boxRef = React.useRef<HTMLDivElement>(null), scrubRef = React.useRef<HTMLInputElement>(null), textRef = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    let last = "", lastFrame = -1;
    const read = () => {
      const st = stage();
      const t = st?.timeline() ?? null;
      const fps = st?.fps() ?? 24;
      const key = t ? `${t.duration}|${t.paused}|${fps}|${!!st?.hasGuests?.()}` : "";
      if (t) {
        const frames = Math.max(1, Math.round(t.duration * fps)), f = Math.min(frames, Math.floor(t.time * fps) + 1);
        frameNow.current = f;
        if (f !== lastFrame) {
          lastFrame = f;
          if (boxRef.current) boxRef.current.dataset.frame = String(f);
          if (scrubRef.current) scrubRef.current.value = String(f);
          if (textRef.current) textRef.current.textContent = `${f} / ${frames}`;
        }
      }
      if (key !== last) { last = key; lastFrame = -1; setLine(t ? { ...t, fps } : null); }
    };
    return frameLoop(read);
  }, [stage]);
  const has = !!line;
  const evRef = React.useRef(onEvent);
  evRef.current = onEvent;
  /* Space plays and pauses this bar's model; held off while a box has the keys. */
  React.useEffect(() => {
    if (!has) return;
    const down = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.ctrlKey || e.metaKey || e.altKey || spaceTaken(e.target)) return;
      e.preventDefault();
      if (e.repeat) return;
      const st = stage();
      if (!st || !st.timeline()) return;
      st.paused = !st.paused;
      st.dirty = true;
      const t = st.timeline();
      const fps = st.fps() ?? 24;
      evRef.current?.(st.paused ? "pause" : "play", t ? Math.floor(t.time * fps) + 1 : 1);
    };
    /* A focused button would press itself on Space's release as well: held back. */
    const up = (e: KeyboardEvent) => { if (e.code === "Space" && !spaceTaken(e.target) && (e.target as HTMLElement | null)?.tagName === "BUTTON") e.preventDefault(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [has, stage]);
  if (!line) return (
    <div ref={boxRef} className={`${className ?? ""} empty:!hidden`} style={{ display: "flex", justifyContent: "flex-end", ...style }}>
      <AnatomyLayersStrip key="anatomy" stage={stage} slim={slim} />
    </div>
  );
  /* 🦶 GROUNDUP (J: "it is reversing only for hte crab ... or ALL of them i shoud be able to toggle"): with more than one
     model in the sandbox, the scrubber moves the one whose pane is open, or all of them. */
  const st0 = stage(), many = !!st0?.hasGuests?.();
  const scope = (all: boolean) => { const st = stage(); if (st) { st.rewindAll = all; setAll(all); } };
  const FPS = line.fps;
  const frames = Math.max(1, Math.round(line.duration * FPS));
  const frame = Math.min(frames, frameNow.current);
  const toggle = () => { const st = stage(); if (st) { st.paused = !st.paused; st.dirty = true; onEvent?.(st.paused ? "pause" : "play", Math.min(frames, frameNow.current)); } };
  const seekTo = (f: number) => { frameNow.current = f; stage()?.seek((f - 1) / FPS); onEvent?.("seek", f); };
  /* 🏮 MODELBOARD 2 (J: "the play button being much smaller as well instead of this circular format"): inside the slim bar, no pill of its own. */
  const box: React.CSSProperties = slim ? { display: "flex", alignItems: "center", gap: 6, color: "#fff", fontFamily: "Inter, system-ui, sans-serif", ...style }
    : { display: "flex", alignItems: "center", gap: 8, padding: "4px 10px 4px 4px", borderRadius: 999, background: "rgba(10,6,20,.82)", border: "1px solid rgba(255,255,255,.22)", boxShadow: "0 0 14px rgba(255,146,56,.22)", color: "#fff", fontFamily: "Inter, system-ui, sans-serif", ...style };
  const key = slim ? { width: 22, height: 22, borderRadius: 5 } : { width: 32, height: 32, borderRadius: 999 };
  const ic = slim ? 12 : 16;
  return (
    <div ref={boxRef} data-model-play={line.paused ? "paused" : "playing"} data-frame={frame} data-frames={frames} role="group" aria-label="Play the animation"
      className={className} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}
      data-slim={slim ? "" : undefined} style={box}>
      <button type="button" data-model-play-toggle="" aria-label={line.paused ? "Play" : "Pause"} title={line.paused ? "Play (it loops) · Space" : "Pause on this frame · Space"}
        className="tactile inline-flex shrink-0 items-center justify-center hover:brightness-110"
        style={{ ...key, background: "#ff9238", color: "#1a0d02", border: 0 }} onClick={toggle}>
        {line.paused ? <Play style={{ width: ic, height: ic, marginLeft: 1 }} fill="currentColor" /> : <Pause style={{ width: ic, height: ic }} fill="currentColor" />}
      </button>
      {/* 📍 MARKTIME: the scrubber in a box of its own, so J's marks sit on it at the frames they were drawn on. */}
      <span data-model-play-track="" style={{ position: "relative", flex: 1, minWidth: slim ? 80 : 120, display: "flex", alignItems: "center" }}>
        <input type="range" data-model-play-scrub="" aria-label="Frame" min={1} max={frames} step={1} ref={scrubRef} key={frames} defaultValue={frame}
          style={{ flex: 1, width: "100%", minWidth: 0, margin: 0, height: slim ? 14 : undefined, accentColor: "#ff9238" }}
          onChange={(e) => seekTo(Number(e.target.value))} />
        {marks ? <MarkPins session={marks} frames={frames} /> : null}
      </span>
      {many ? (
        <span data-rewind-scope={all ? "all" : "one"} role="group" aria-label="Rewind which" style={{ display: "inline-flex", gap: 2, flexShrink: 0 }}>
          {([[false, "This one", "The scrubber moves only the model whose pane is open"], [true, "All", "The scrubber moves every model in the sandbox together"]] as const).map(([v, label, tip]) => (
            <button key={label} type="button" data-rewind-scope-btn={v ? "all" : "one"} aria-pressed={all === v} title={tip} onClick={() => scope(v)}
              className="tactile" style={{ fontSize: 10.5, padding: "1px 6px", borderRadius: 5, border: 0, background: all === v ? "#ff9238" : "rgba(255,255,255,.1)", color: all === v ? "#1a0d02" : "#d9d0ee", whiteSpace: "nowrap" }}>{label}</button>
          ))}
        </span>
      ) : null}
      <span data-model-play-fps={FPS} title={`Recorded at ${FPS} frames a second (read from the take's keys)`} style={{ fontSize: 10, color: "#a99fc4", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{FPS} fps</span>
      <span ref={textRef} data-model-play-frame="" style={{ fontSize: 11.5, color: "#d9d0ee", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{`${frame} / ${frames}`}</span>
      <AnatomyLayersStrip key="anatomy" stage={stage} slim={slim} />
    </div>
  );
}

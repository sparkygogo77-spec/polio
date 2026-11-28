"use client";
/**
 * 🏮 MODELBOARD (J, 28 Nov 2026: "I should be able to press play to play the animation sequences and pause and have
 * that option"): Play / Pause and a scrubber for a model whose file moves (its glTF clips, or the lantern's charge).
 * It loops by itself; Pause holds the frame it is on; dragging the scrubber moves it by hand, playing or paused.
 * Frames are counted at Blender's 24 a second. Shown only for a model that has something to play.
 */
import * as React from "react";
import { Pause, Play } from "lucide-react";
import type { ModelStage } from "./viewer";

const FPS = 24;
type Line = { time: number; duration: number; paused: boolean };

export function PlayBar({ stage, className, style }: { stage: () => ModelStage | null; className?: string; style?: React.CSSProperties }) {
  const [line, setLine] = React.useState<Line | null>(null);
  React.useEffect(() => {
    let raf = 0, last = "";
    const read = () => {
      const t = stage()?.timeline() ?? null;
      const key = t ? `${Math.floor(t.time * FPS)}|${t.duration}|${t.paused}` : "";
      if (key !== last) { last = key; setLine(t); }
      raf = requestAnimationFrame(read);
    };
    raf = requestAnimationFrame(read);
    return () => cancelAnimationFrame(raf);
  }, [stage]);
  if (!line) return null;
  const frames = Math.max(1, Math.round(line.duration * FPS));
  const frame = Math.min(frames, Math.floor(line.time * FPS) + 1);
  const toggle = () => { const st = stage(); if (st) { st.paused = !st.paused; st.dirty = true; } };
  const seekTo = (f: number) => stage()?.seek((f - 1) / FPS);
  return (
    <div data-model-play={line.paused ? "paused" : "playing"} data-frame={frame} data-frames={frames} role="group" aria-label="Play the animation"
      className={className} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}
      style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 10px 4px 4px", borderRadius: 999, background: "rgba(10,6,20,.82)", border: "1px solid rgba(255,255,255,.22)", boxShadow: "0 0 14px rgba(255,146,56,.22)", color: "#fff", fontFamily: "Inter, system-ui, sans-serif", ...style }}>
      <button type="button" data-model-play-toggle="" aria-label={line.paused ? "Play" : "Pause"} title={line.paused ? "Play (it loops)" : "Pause on this frame"}
        className="tactile inline-flex shrink-0 items-center justify-center rounded-full hover:brightness-110"
        style={{ width: 32, height: 32, background: "#ff9238", color: "#1a0d02", border: 0 }} onClick={toggle}>
        {line.paused ? <Play style={{ width: 16, height: 16, marginLeft: 2 }} fill="currentColor" /> : <Pause style={{ width: 16, height: 16 }} fill="currentColor" />}
      </button>
      <input type="range" data-model-play-scrub="" aria-label="Frame" min={1} max={frames} step={1} value={frame}
        style={{ flex: 1, minWidth: 120, accentColor: "#ff9238" }}
        onChange={(e) => seekTo(Number(e.target.value))} />
      <span data-model-play-frame="" style={{ fontSize: 11.5, color: "#d9d0ee", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{frame} / {frames}</span>
    </div>
  );
}

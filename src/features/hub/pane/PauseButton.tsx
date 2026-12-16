"use client";
/**
 * 🔦 LABFIX (J, 16 Dec 2026: "cant pause in this view"): one press holds the whole sandbox still: animations, creatures,
 * physics, the world's clock and what is in your hand (all run off the stage's `paused`, stage/turn.ts). Drawing (Mark up)
 * still works while it is held. Space pauses when nothing else has it (walking or flying, Space jumps: P pauses there).
 * When a model's own play bar is up, its Space does the same thing, so this one leaves Space to it.
 */
import * as React from "react";
import { Pause, Play } from "lucide-react";
import type { ModelStage } from "@/features/models/viewer";

const typing = (t: EventTarget | null) => { const e = t as HTMLElement | null; return !!e && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName) || e.isContentEditable || !!e.closest?.("[role=slider]")); };

export function PauseButton({ stage, look }: { stage: () => ModelStage | null; look: (on: boolean) => React.CSSProperties }) {
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const flip = React.useCallback(() => { const st = stage(); if (!st) return; st.paused = !st.paused; st.dirty = true; st.isDirty = true; redraw(); }, [stage]);
  /* the state can change elsewhere too (the model's play bar, Mark up's way back): read it a few times a second */
  React.useEffect(() => { const t = window.setInterval(redraw, 400); return () => window.clearInterval(t); }, []);
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || typing(e.target)) return;
      const st = stage(); if (!st) return;
      const moving = !!st.flyer?.on;
      if (e.code === "KeyP" && moving) { e.preventDefault(); flip(); return; }
      if (e.code !== "Space" || moving) return;
      if (document.querySelector("[data-model-play]") && st.timeline()) return; // the play bar's Space does it
      if (st.rounds?.shown?.item.sound || document.querySelector("[data-sandrounds-picture]")) return; // a sound round hears, a picture round looks back
      e.preventDefault(); e.stopImmediatePropagation(); flip();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [stage, flip]);
  const on = !!stage()?.paused;
  return (
    <button type="button" data-sandbox-pause={on ? "1" : "0"} aria-pressed={on} aria-label={on ? "Go on" : "Pause"} title={on ? "Held still: press to go on (Space, or P while you walk)" : "Pause everything here: animation, physics and the clock; you can still draw (Space, or P while you walk)"}
      onClick={(e) => { flip(); e.currentTarget.blur(); }} className="tactile grid place-items-center" style={look(on)}>
      {on ? <Play className="size-4" /> : <Pause className="size-4" />}
    </button>
  );
}

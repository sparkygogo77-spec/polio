"use client";
/**
 * 🐂 SANDLAB (J, 10 Dec: "a ring or grid of all the animations a model has … go into drag mode to recreate the animation
 * map interface with it and draw lines for you"): every clip of the creature as an orb on a ring, over the sandbox.
 * Three modes: Play (a press plays that clip on the creature where it stands), Drag (move the orbs where J wants them)
 * and Lines (press one orb, then another: a line; again over the same pair: the next relation; a fourth time: gone).
 * Kept per model in this browser; "Copy for the chat" hands the lines over as words.
 */
import * as React from "react";
import { create } from "zustand";
import { ANIM_ICONS, IconOf } from "@/features/animmap/icons";
import { relationOf } from "@/features/animmap/mapRules";
import { RING_KEY, clampSpot, clipLabel, drawLine, iconFor, linesText, spotsOf, type RingLayout } from "./ringRules";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)";
type Mode = "play" | "drag" | "lines";

type Store = { maps: Record<string, RingLayout>; loaded: boolean; load: () => void; put: (model: string, l: RingLayout) => void };
export const useRing = create<Store>((set, get) => ({
  maps: {}, loaded: false,
  load: () => { if (get().loaded) return; let maps: Record<string, RingLayout> = {}; try { maps = JSON.parse(localStorage.getItem(RING_KEY) ?? "{}") as Record<string, RingLayout>; } catch { /* fresh */ } set({ maps, loaded: true }); },
  put: (model, l) => { const maps = { ...get().maps, [model]: l }; set({ maps }); try { localStorage.setItem(RING_KEY, JSON.stringify(maps)); } catch { /* this visit only */ } },
}));

const ICONS = Object.keys(ANIM_ICONS);

export function AnimRing({ model, clips, playing, onPlay, tint }: { model: string; clips: string[]; playing: string; onPlay: (clip: string) => void; tint: string }) {
  const maps = useRing((s) => s.maps), put = useRing((s) => s.put);
  React.useEffect(() => { useRing.getState().load(); }, []);
  const lay: RingLayout = maps[model] ?? { at: {}, lines: [] };
  const spots = spotsOf(clips, lay);
  const [mode, setMode] = React.useState<Mode>("play");
  const [first, setFirst] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  /* "Copied" shows for 1.5 s after the last press; nothing is left ticking once the ring is gone. */
  const copiedTimer = React.useRef<number | null>(null);
  const here = React.useRef(false);
  const stopCopied = () => { if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current); copiedTimer.current = null; };
  React.useEffect(() => { here.current = true; return () => { here.current = false; stopCopied(); }; }, []);
  const showCopied = () => {
    if (!here.current) return;
    stopCopied();
    setCopied(true);
    copiedTimer.current = window.setTimeout(() => { copiedTimer.current = null; setCopied(false); }, 1500);
  };
  const box = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<{ clip: string; id: number } | null>(null);
  const lines = lay.lines.filter((l) => clips.includes(l.from) && clips.includes(l.to));
  const tall = clips.length > 14 ? Math.max(260, Math.ceil(clips.length / Math.ceil(Math.sqrt(clips.length * 1.8))) * 58) : 290;

  const press = (c: string) => {
    if (mode === "play") onPlay(c);
    else if (mode === "lines") { if (!first) setFirst(c); else { put(model, { ...lay, lines: drawLine(lay.lines, first, c) }); setFirst(null); } }
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current, b = box.current?.getBoundingClientRect();
    if (!d || !b || d.id !== e.pointerId) return;
    put(model, { ...lay, at: { ...lay.at, [d.clip]: clampSpot({ x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height }) } });
  };

  return (
    <div data-anim-ring={model} data-ring-mode={mode} className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1">
        <b style={{ fontSize: 12.5 }}>Animations · {clips.length}</b>
        <span style={{ color: DIM }}>{mode === "play" ? "press one: it plays where it stands" : mode === "drag" ? "drag the orbs where you want them" : first ? `now press the one ${clipLabel(first)} leads to` : "press one, then another: a line"}</span>
        <span className="ml-auto flex gap-1">
          {(["play", "drag", "lines"] as Mode[]).map((m) => (
            <button key={m} type="button" data-ring-mode-btn={m} aria-pressed={mode === m} onClick={() => { setMode(m); setFirst(null); }} className="tactile rounded-md px-2"
              style={{ height: 24, color: mode === m ? "#04121c" : INK, background: mode === m ? tint : "rgba(255,255,255,.06)", border: `1px solid ${mode === m ? tint : EDGE}`, font: "inherit", fontWeight: 700 }}>
              {m === "play" ? "Play" : m === "drag" ? "Drag" : "Lines"}</button>
          ))}
        </span>
      </div>
      {!clips.length ? <span style={{ color: DIM }}>This model has no clips: it stands.</span> : (
        <div ref={box} data-ring-box="" className="relative" style={{ height: tall, borderRadius: 10, border: `1px solid ${EDGE}`, background: "radial-gradient(circle at 50% 50%, rgba(127,212,255,.07), rgba(10,8,26,.4) 70%)", touchAction: "none" }}
          onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
          <svg className="absolute inset-0" width="100%" height="100%" style={{ pointerEvents: "none" }} aria-hidden>
            {lines.map((l) => { const a = spots[l.from]!, b = spots[l.to]!, r = relationOf(l.type); return (
              <line key={`${l.from}>${l.to}`} data-ring-line={`${l.from}>${l.to}`} data-ring-line-type={l.type} x1={`${a.x * 100}%`} y1={`${a.y * 100}%`} x2={`${b.x * 100}%`} y2={`${b.y * 100}%`}
                stroke={INK} strokeOpacity={r.fade} strokeWidth={r.width} strokeDasharray={r.dash || undefined} />
            ); })}
          </svg>
          {clips.map((c) => {
            const s = spots[c]!, on = playing === c, picked = first === c;
            return (
              <button key={c} type="button" data-ring-clip={c} aria-pressed={on} title={`${clipLabel(c)}${mode === "play" ? ": play it on the creature" : ""}`}
                onClick={() => press(c)}
                onPointerDown={(e) => { if (mode !== "drag") return; drag.current = { clip: c, id: e.pointerId }; (e.currentTarget.parentElement as HTMLElement).setPointerCapture?.(e.pointerId); }}
                className="tactile absolute flex flex-col items-center gap-0.5" style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, transform: "translate(-50%,-50%)", width: 74, padding: 0, background: "none", border: 0, color: INK, font: "inherit", cursor: mode === "drag" ? "grab" : "pointer" }}>
                <span className="grid place-items-center rounded-full" style={{ width: 34, height: 34, background: on ? tint : "rgba(10,8,26,.85)", border: `2px solid ${picked ? "#ffe14d" : on ? tint : EDGE}`, boxShadow: on ? `0 0 10px ${tint}` : undefined }}>
                  <IconOf icon={iconFor(c, ICONS)} size={16} colour={on ? "#04121c" : tint} />
                </span>
                <span className="w-full truncate text-center" style={{ fontSize: 10.5, color: on ? INK : DIM, textShadow: "0 1px 2px #000" }}>{clipLabel(c)}</span>
              </button>
            );
          })}
        </div>
      )}
      {mode !== "play" || lines.length ? (
        <div className="flex flex-wrap items-center gap-1" style={{ color: DIM }}>
          <span>{lines.length} line{lines.length === 1 ? "" : "s"} · a line drawn again changes kind: follows → can follow → variant → never → gone</span>
          <button type="button" data-ring-copy="" disabled={!lines.length} onClick={() => { void navigator.clipboard?.writeText(linesText(model, lines)).then(showCopied, () => {}); }}
            className="tactile ml-auto rounded-md px-2" style={{ height: 24, color: INK, background: "rgba(255,255,255,.06)", border: `1px solid ${EDGE}`, font: "inherit", opacity: lines.length ? 1 : 0.5 }}>{copied ? "Copied" : "Copy for the chat"}</button>
          <button type="button" data-ring-reset="" onClick={() => put(model, { at: {}, lines: [] })} className="tactile rounded-md px-2" style={{ height: 24, color: INK, background: "rgba(255,255,255,.06)", border: `1px solid ${EDGE}`, font: "inherit" }}>Back to a ring</button>
        </div>
      ) : null}
    </div>
  );
}

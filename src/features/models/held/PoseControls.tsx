"use client";
import * as React from "react";
import type { HeldStage } from "./view";
import { poseFor, setPose, type HipPose, type PoseMode } from "./place";

/** Where the hand holds every gun: shared by this pop-up and the Gun panel's Hold tab. */
export const HOLD_AXES: readonly (readonly [keyof HipPose, string, string])[] = [
  ["out", "Right", ""], ["down", "Lower", ""], ["reach", "Reach", ""],
  ["pitch", "Tip down", "°"], ["yaw", "Turn", "°"], ["roll", "Tilt", "°"],
];
const axes: typeof HOLD_AXES = [["size", "Size", "%"], ...HOLD_AXES];

/** A saved pose and its setter (no value: its own again). `after` redraws whoever shows the gun. */
export function usePose(mode: PoseMode, after?: () => void) {
  const [, draw] = React.useReducer((n: number) => n + 1, 0);
  const save = (next?: HipPose) => { const kept = setPose(mode, next); after?.(); draw(); return kept; };
  return [poseFor(mode), save] as const;
}

export function PoseControls({ stage, close }: { stage: HeldStage; close: () => void }) {
  const [mode, choose] = React.useState<PoseMode>("rest");
  const [value, put] = usePose(mode, () => stage.wake());
  const [saved, mark] = React.useState(true);
  React.useEffect(() => {
    stage.previewPose = mode;
    stage.go(mode === "walk" ? "walk" : mode === "ads" ? "aim" : "idle");
    return () => { stage.previewPose = undefined; stage.wake(); };
  }, [stage, mode]);
  const save = (next?: HipPose) => mark(put(next));
  const button: React.CSSProperties = { color: "white", background: "#344158", padding: "3px 7px", borderRadius: 5, cursor: "pointer" };
  return <section data-pose-controls="" aria-label="Held pose" onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()} onKeyUp={e => e.stopPropagation()} style={{ position: "absolute", display: "block", boxSizing: "border-box", whiteSpace: "normal", left: 12, bottom: 12, zIndex: 8, background: "#10182af5", color: "white", padding: 15, borderRadius: 14, width: 368, maxWidth: "calc(100% - 24px)", maxHeight: "calc(100% - 24px)", overflowY: "auto", overflowX: "hidden", fontSize: 13, lineHeight: "18px", border: "1px solid #ffffff42" }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><b>Hold position · all guns</b><button type="button" style={button} onClick={close}>Done</button></div>
    <div style={{ display: "flex", gap: 6, marginBlock: 6 }}>{(["rest","walk","fly","ads"] as const).map(m => <button key={m} type="button" data-pose-mode={m} style={{ ...button, ...(mode === m ? { background: "#9af4dc", color: "#102532" } : {}) }} aria-pressed={mode === m} onClick={() => choose(m)}>{m === "rest" ? "Rest" : m === "walk" ? "Walk" : m === "fly" ? "Flight" : "ADS"}</button>)}</div>
    {axes.map(([k, label, unit]) => <label key={k} style={{ display: "grid", gridTemplateColumns: "64px 1fr 36px", gap: 8, alignItems: "center", height: 32 }}>
      {label}<input data-pose-axis={k} style={{ minWidth: 0, width: "100%", accentColor: "#84eed2" }} type="range" min={mode === "ads" ? -50 : -10} max={mode === "ads" ? 50 : 15} step={1} value={value[k]} onChange={e => save({ ...value, [k]: Number(e.target.value) })} /><span style={{ textAlign: "right" }}>{value[k]}{unit}</span>
    </label>)}
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 5 }}><small>{saved ? "Saved in this browser" : "This session only"}</small><button type="button" style={button} onClick={() => save()}>{mode === "rest" ? "Reset rest" : mode === "ads" ? "Reset ADS" : "Follow rest"}</button></div>
  </section>;
}

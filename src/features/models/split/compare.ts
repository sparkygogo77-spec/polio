"use client";
/**
 * 🎞 VIEWER part 5 (J, 28 Nov 2026: "right click on one and basically mark it to combine with a 2nd option in split
 * screen … if ANY Of these are iterations … I will side by side try to mix match and tweak").
 *
 * Right-click a take in Lanterns → "Compare with…" → press a second take: both stand side by side (🔭 SIDEBYSIDE's
 * columns), playing in step and with their cameras linked: turn one and the other turns the same; pause one and both
 * hold; a game camera picked on one rides on both. "In step" on a column's head lets them go apart.
 */
import { create } from "zustand";
import type { ModelStage } from "../viewer";
import { setColumns, useFloatModels } from "../float/store";

export type CompareSrc = { name: string; url: string; project?: { id: string; name: string; colour: string }; ext?: "blend" | "glb" };
type FloatHook = { add: (list: CompareSrc[], at?: { x: number; y: number }) => string[]; view?: (src: CompareSrc) => string | null };

export const useCompare = create<{ from: CompareSrc | null; linked: boolean }>()(() => ({ from: null, linked: true }));
export const startCompare = (from: CompareSrc) => useCompare.setState({ from });
export const cancelCompare = () => useCompare.setState({ from: null });
export const setLinked = (linked: boolean) => useCompare.setState({ linked });

/** The two takes side by side, linked. Hands back their ids, or null with no board to stand them on. */
export function compareWith(b: CompareSrc): [string, string] | null {
  const a = useCompare.getState().from;
  useCompare.setState({ from: null });
  const f = (window as unknown as { __floatModels?: FloatHook }).__floatModels;
  if (!a || !f?.view) return null;
  const ia = f.view(a);
  const had = useFloatModels.getState().models.find((m) => m.url === b.url && m.id !== ia);
  const ib = had?.id ?? f.add([b])[0];
  if (!ia || !ib) return null;
  setColumns([{ kind: "model", id: ia }, { kind: "model", id: ib }]);
  useCompare.setState({ linked: true });
  return [ia, ib];
}

type Memo = { pose: string; paused: boolean; follow: string };
const poseOf = (s: ModelStage) => {
  const p = s.camera.position, t = s.controls.target;
  return [p.x, p.y, p.z, t.x, t.y, t.z].map((v) => v.toFixed(3)).join(",");
};

/**
 * One step of the link: what J changed on one stage (its camera, its pause, its game camera) goes to the others,
 * and the others' clocks are put on the first one's (wrapped to their own length).
 */
export function linkStep(stages: ModelStage[], memo: WeakMap<ModelStage, Memo>) {
  if (stages.length < 2) return;
  const moved = stages.find((s) => { const m = memo.get(s); return m && (m.follow !== (s.follow ?? "") || (!s.follow && m.pose !== poseOf(s))); });
  if (moved) {
    for (const s of stages) {
      if (s === moved) continue;
      if (moved.follow) { if (s.follow !== moved.follow) s.setFollow(moved.follow); }
      else {
        const p = moved.camera.position, t = moved.controls.target;
        s.setViewAt([p.x, p.y, p.z], [t.x, t.y, t.z]);
      }
    }
  }
  const flipped = stages.find((s) => { const m = memo.get(s); return m && m.paused !== s.paused; });
  if (flipped) for (const s of stages) { s.paused = flipped.paused; s.dirty = true; }
  const lead = stages[0]!.timeline();
  if (lead) {
    for (const s of stages.slice(1)) {
      const t = s.timeline();
      if (!t || !t.duration) continue;
      const want = lead.time % t.duration;
      const fps = s.fps() ?? 24;
      if (Math.abs(t.time - want) > 0.5 / fps) s.seek(want);
    }
  }
  for (const s of stages) memo.set(s, { pose: poseOf(s), paused: s.paused, follow: s.follow ?? "" });
}

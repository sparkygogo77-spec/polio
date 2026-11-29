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
        /* 🎥 TAKEVIEW: relative to each take's own centre (round takes stand apart in Blender). */
        const p = moved.camera.position, t = moved.controls.target, from = moved.sharedFrame().center, to = s.sharedFrame().center;
        const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
        s.setViewAt([p.x + d[0]!, p.y + d[1]!, p.z + d[2]!], [t.x + d[0]!, t.y + d[1]!, t.z + d[2]!]);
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

/**
 * 🎥 TAKEVIEW (J, 29 Nov 2026: "their all at different zoom and doing one thing to one does it on a different scale to
 * the other two"): the link copied the camera's place as is, but a round's takes stand apart in Blender, so the
 * others were seen from much further off (round 6: F1, F2, F3 stand about 90 blocks apart). Takes side by side now
 * share one frame size (the biggest), each centred on its own take, and a linked camera is copied relative to each
 * take's centre: the same move shows the same zoom in every column.
 */
export function shareFrames(stages: ModelStage[]) {
  if (stages.length < 2) return;
  const radius = Math.max(...stages.map((s) => s.frameBox().radius));
  for (const s of stages) s.shareFrame(s.frameBox().center, radius);
}

/**
 * 🎥 TAKEVIEW: one step of three takes or more with a centre (`centreOf`): the centre one is J's (its own camera, its
 * own clock, the controls); every other one plays its climax from the side at one distance shared by all of them, so
 * the side takes match each other. Hands back what each column shows, for the checks.
 */
export function trioStep(stages: ModelStage[], centre: number, memo: WeakMap<ModelStage, Memo>) {
  shareFrames(stages);
  const sides = stages.filter((_, i) => i !== centre);
  const dists = sides.map((s) => s.climaxDistance()).filter((d): d is number => d != null);
  const distance = dists.length ? Math.max(...dists) : null;
  stages.forEach((s, i) => {
    if (i === centre) { memo.delete(s); if (s.show) { s.setShowcase(null); s.reset(); } return; }
    const was = memo.get(s);
    const want = distance == null ? "" : distance.toFixed(3);
    if (was?.follow !== `show:${want}`) { s.setShowcase({ distance: distance ?? 0 }); memo.set(s, { pose: "", paused: false, follow: `show:${want}` }); }
  });
}

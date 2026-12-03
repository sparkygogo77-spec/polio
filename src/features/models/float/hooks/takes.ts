/** 🧩 STAGESPLIT: window.__floatModels hooks for takes: side by side, the centre, parts and materials, the clock, the rig, what plays, stepping on. Moved out of FloatModels.tsx unchanged. */
import { setColumns, bringToCentre, useFloatModels, stepModel } from "../store";
import { stepFrom, readCycle } from "../../CycleBar";
import type { HookCtx } from "../FloatModels";

export function takesHooks(c: HookCtx) {
  const { live, page } = c;
  return {
    /* 🎥 TAKEVIEW (tests/takeview.mjs): takes side by side, the centre, what a take shows, the swap. */
    takes: (ids: string[]) => setColumns(ids.map((id) => ({ kind: "model" as const, id }))),
    take: (id: string) => {
      const st = live.get(id)?.stage;
      if (!st) return null;
      const p = st.camera.position, t = st.controls.target, tl = st.timeline();
      return { show: st.show, climax: st.climax(), frame: st.frameBox(), shared: st.sharedFrame(), pos: [p.x, p.y, p.z], target: [t.x, t.y, t.z], dist: p.distanceTo(t), driven: st.controls.enabled, time: tl?.time ?? null, follow: st.follow, hidden: st.hiddenInFirst() };
    },
    toCentre: (i: number) => bringToCentre(i),
    bodyParts: (id: string) => live.get(id)?.stage.bodyParts() ?? [],
    /* 🎛 ROUNDDESK (tests/rounddesk.mjs): the take's materials and their colours now. */
    materials: (id: string) => live.get(id)?.stage.materials() ?? [],
    /* 🚀 RENDERFIX (tests/renderfix.mjs): a part's own colours. */
    partColours: (id: string, mesh: string) => live.get(id)?.stage.partColours(mesh) ?? null,
    holdAt: (id: string, seconds: number) => { const st = live.get(id)?.stage; if (st) { st.seek(seconds); st.paused = true; st.dirty = true; } },
    clipTimes: (id: string) => live.get(id)?.stage?.clipTimes() ?? null,
    /* 🖼 SHOWCASE: the water now drawn (its look) and each name tag against the top of its creature, for tests */
    showcase: (id: string) => live.get(id)?.stage?.showcaseState() ?? null,
    step: (id: string, by: number) => {
      const m = useFloatModels.getState().models.find((x) => x.id === id);
      const next = m?.url ? stepFrom(readCycle(), m.url, by) : null;
      return next ? stepModel(id, { ...next, project: m!.project, ext: m!.ext }, page()) : null;
    },
    timeline: (id: string) => live.get(id)?.stage.timeline() ?? null,
    pause: (id: string, on: boolean) => { const st = live.get(id)?.stage; if (st) { st.paused = on; st.dirty = true; } },
    /* ✏ MARKPROMPT (tests/markprompt.mjs): the take's clock, and the marks' words boxes in the scene. */
    takeTime: (id: string) => live.get(id)?.stage.takeTime() ?? null,
    takeTo: (id: string, seconds: number) => { const st = live.get(id)?.stage; if (st) { st.seek(seconds); st.paused = true; st.dirty = true; } },
    /* The light and what plays: the rig Blender rebuilds, the clips and the charge, a still of one moment. */
    rig: (id: string) => live.get(id)?.stage.rig() ?? null,
    playing: (id: string) => live.get(id)?.stage.playing() ?? null,
    seek: (id: string, seconds: number) => { const st = live.get(id)?.stage; if (st?.charge) { st.charge.seek(seconds); st.dirty = true; } return st?.charge?.state() ?? null; },
    hold: (id: string, on: boolean) => { const st = live.get(id)?.stage; if (st?.charge) st.charge.held = on; },
  };
}

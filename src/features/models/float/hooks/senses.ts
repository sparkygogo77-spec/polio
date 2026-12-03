/** 🧩 STAGESPLIT: window.__floatModels hooks for senses: one creature's senses, J's values, a handle dragged, the tuning. Moved out of FloatModels.tsx unchanged. */
import type { HookCtx } from "../FloatModels";

export function sensesHooks(c: HookCtx) {
  const { live } = c;
  return {
    /* 👁 SENSES (tests/senses-live.mjs): one creature's senses, J's values, a handle dragged, the Settings. */
    senseState: (id: string, member = "main") => live.get(id)?.stage.senseState(member) ?? null,
    senseSet: (id: string, member: string, o: { see?: number; width?: number; hear?: number; reach?: number } | null) => { live.get(id)?.stage.setSense(member, o); return live.get(id)?.stage.senseState(member) ?? null; },
    senseLook: (id: string, member: string) => live.get(id)?.stage.lookAtSense(member) ?? false,
    senseDrag: (id: string, member: string, kind: "see" | "width" | "hear" | "reach", p: [number, number, number]) => live.get(id)?.stage.dragSense(member, kind, p) ?? null,
    tuneSet: (id: string, t: Record<string, number> | null) => { live.get(id)?.stage.setTuning(t); return live.get(id)?.stage.tuning() ?? null; },
    /* 👁 SIGHT (tests/sight-live.mjs): one creature's Size, its body, how much of its cones is cut, the shown fields, the ones a line crosses. */
    sightSize: (id: string, member: string, f: number) => { const st = live.get(id)?.stage; if (!st) return null; if (member === "main") st.setSize(f); else st.guest(member)?.setSize(f); st.shapes.clear(); return st.senseState(member); },
    bodyState: (id: string, member = "main") => live.get(id)?.stage.bodyState(member) ?? null,
    sightCut: (id: string, member = "main") => live.get(id)?.stage.sightCut(member) ?? null,
    senseFields: (id: string) => live.get(id)?.stage.senseFields() ?? [],
    senseFieldsAt: (id: string, screen: [number, number][]) => live.get(id)?.stage.senseFieldsAt(screen) ?? [],
  };
}

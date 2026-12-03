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
  };
}

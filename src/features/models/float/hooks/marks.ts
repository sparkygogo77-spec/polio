/** 🧩 STAGESPLIT: window.__floatModels hooks for marks drawn on a model: strokes, checks, views, words, the record a Send carries. Moved out of FloatModels.tsx unchanged. */
import { type Adhere } from "@/features/markup/model/correction";
import type { HookCtx } from "../FloatModels";

export function marksHooks(c: HookCtx) {
  const { live } = c;
  return {
    ready: (id: string) => !!live.get(id)?.mark.surface?.triangles,
    corrections: (id: string) => JSON.parse(JSON.stringify(live.get(id)?.mark.corrections ?? [])),
    overlay: (id: string) => live.get(id)?.stage.overlay.children.length ?? 0,
    /* 💡 LIGHTLOOP: how marks sit, and the checks (tests/light-loop.mjs). */
    strokes: (id: string) => live.get(id)?.mark.strokeIds() ?? [],
    setAdhere: (id: string, mode: Adhere) => live.get(id)?.mark.setAdhere(mode),
    inkCheck: (id: string) => live.get(id)?.mark.inkCheck() ?? null,
    drawnCheck: (id: string, stroke: number) => live.get(id)?.mark.drawnCheck(stroke) ?? null,
    paneCheck: (id: string, stroke: number) => live.get(id)?.mark.paneCheck(stroke) ?? null,
    away: (id: string) => live.get(id)?.mark.awayMarks() ?? [],
    backTo: (id: string, stroke: number) => live.get(id)?.mark.backTo(stroke),
    wordSpots: (id: string) => live.get(id)?.mark.wordSpots() ?? [],
    /* 🎯 MARKVIEW: a mark's added views, and the record a Send carries (tests/markview.mjs). */
    addView: (id: string, stroke: number) => live.get(id)?.mark.addView(stroke) ?? 0,
    goView: (id: string, stroke: number, at: number) => live.get(id)?.mark.goView(stroke, at),
    payload: async (id: string) => { const mk = live.get(id)?.mark; if (!mk) return null; const p = await mk.payload(""); return JSON.parse(JSON.stringify(p)); },
  };
}

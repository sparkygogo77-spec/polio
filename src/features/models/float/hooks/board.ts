/** 🧩 STAGESPLIT: window.__floatModels hooks for the board: add, list, remove, focus and columns (and any hook not yet given a group). Moved out of FloatModels.tsx unchanged. */
import { type FloatSource, addFloating, useFloatModels, removeFloating, focusFloating, besideFloating } from "../store";
import type { HookCtx } from "../FloatModels";

export function boardHooks(c: HookCtx) {
  const { page } = c;
  return {
    add: (list: FloatSource[], at?: { x: number; y: number }) => {
      const p = page();
      return addFloating(list, at ?? (p ? { x: p.x + p.w + 300, y: p.y + 260 } : { x: 300, y: 260 }), p);
    },
    list: () => useFloatModels.getState().models.map((m) => ({ ...m })),
    page,
    remove: (id: string) => removeFloating(id),
    /* 🔭 MODELFOCUS: one model alone and fixed over the board, and the frame moved (tests/modelfocus.mjs). */
    focus: (id: string | null) => focusFloating(id),
    focused: () => useFloatModels.getState().focused,
    /* Part 2: side by side. */
    beside: (col: Parameters<typeof besideFloating>[0]) => besideFloating(col),
    columns: () => JSON.parse(JSON.stringify({ columns: useFloatModels.getState().columns, sizes: useFloatModels.getState().sizes })),
  };
}

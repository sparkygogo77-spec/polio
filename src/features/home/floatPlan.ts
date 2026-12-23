/**
 * 🏠 HOMEFLOAT (J, 13 Dec 2026: "make it a floating interface that can be over the sandbox and moev things behind it, i
 * should be able to see around it or maybe have it condense as sophisiticatedly as posssible … maybe give me iterations
 * of the floating panel it can be big and just a slightly smaller version of what we have now"; 22:08: never a panel in
 * the dead centre). Pure: where each version of the panel stands in the workspace's box. None reaches the middle point.
 */
export const HOME_FORMS = ["H1", "H2", "H3", "H4"] as const;
export type HomeForm = (typeof HOME_FORMS)[number];
export const FORM_WORDS: Record<HomeForm, string> = {
  H1: "Big: the left half, the world on the right",
  H2: "Side: a slim column on the left",
  H3: "Shelf: along the top, the world under it",
  H4: "Orb: one small button; it opens beside itself and folds when you go back to the world",
};
export type Rect = { x: number; y: number; w: number; h: number };
const M = 10;
/** Room the sandbox's own pane keeps on the right. */
export const PANE_ROOM = 356;

export function formRect(form: HomeForm, box: { w: number; h: number }, folded: boolean): Rect {
  if (folded) return { x: M, y: M, w: 52, h: 52 };
  const half = Math.floor(box.w / 2) - 24;
  if (form === "H2") return { x: M, y: M, w: Math.min(400, half - M), h: box.h - 2 * M };
  if (form === "H3") return { x: M, y: M, w: Math.max(320, box.w - PANE_ROOM - 2 * M), h: Math.floor(box.h / 2) - 24 - M };
  if (form === "H4") return { x: M, y: M, w: Math.min(460, half - M), h: Math.min(500, box.h - 2 * M) };
  return { x: M, y: M, w: half - M, h: box.h - 2 * M };
}
export function wideRect(box: { w: number; h: number }): Rect {
  return { x: M, y: M, w: Math.max(200, box.w - 2 * M), h: Math.max(200, box.h - 2 * M) };
}
export const coversCentre = (r: Rect, box: { w: number; h: number }) => r.x <= box.w / 2 && r.x + r.w >= box.w / 2 && r.y <= box.h / 2 && r.y + r.h >= box.h / 2;

/** The sandbox's panels that stand where Home does: they move aside, or tuck away when there is no room beside it. */
const LEFT = ["[data-minimap]", "[data-sandbox-panels]", "[data-sandbox-wide]", "[data-sandrounds-card]", "[data-sandrounds-moves]", "[data-sandui-launcher]", "[data-rig-timeline]"];
export function asideCss(form: HomeForm, r: Rect, box: { w: number; h: number }, folded: boolean): string {
  const on = (l: string[]) => l.map((s) => `[data-model-focus-stage] ${s}`).join(",");
  if (form === "H3" && !folded) {
    const dy = r.y + r.h;
    return `${on(["[data-minimap]", "[data-sandbox-wide]", "[data-sandrounds-card]", "[data-sandrounds-moves]"])}{visibility:hidden!important}${on(["[data-sandbox-panels]", "[data-sandrounds-bar]"])}{margin-top:${dy}px!important}`;
  }
  const dx = r.x + r.w, room = box.w - dx - PANE_ROOM;
  const bar = folded ? "" : `${on(["[data-model-board-foot]", "[data-anvil-bar]"])}{left:${dx + 8}px!important;transform:none!important}${on(["div:has(> [data-sandrounds-bar])"])}{padding-left:${dx + 8}px!important;box-sizing:border-box}`;
  if (folded || room > 480) return `${on(LEFT)}{margin-left:${dx}px!important}${bar}`;
  return `${on(LEFT.filter((s) => s !== "[data-sandbox-panels]"))}{visibility:hidden!important}${on(["[data-sandbox-panels]"])}{margin-left:${dx}px!important}${bar}`;
}

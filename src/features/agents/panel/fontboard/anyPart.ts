/**
 * 🔤 PANELFONT round 2 (J, 11 Dec 03:59: "i still cant customize every part of it properly"): a right-click on ANY
 * words in the C-Panel opens the look menu, not only on parts that name themselves (`data-part-look`). A part with
 * no name is named by its nearest `data-…` mark ("el:data-manager-cube"), and its look reaches it, and every part with
 * the same mark, through one stylesheet rule (the parts never had to know).
 *
 * Import-free, so node runs it in tests/panelfont.mjs.
 */
export type AnyLook = { color?: string; font?: string; size?: number; scale?: number; weight?: number; stroke?: number; align?: string; mark?: string; spacing?: number; leading?: number; italic?: boolean; underline?: boolean; caps?: string };

/* Marks that say nothing about what a part is (state, layout, React's own): never a name. */
const SKIP = /^data-(state|open|shown|pinned|peek|glow|chat-tone|one-depth|part-atomic|radix|slot|side|align|orientation|disabled|highlighted|testid|checked|pick|tour|reveal|lit|on|kind|n|i|key|count)$/;

/** The name an unnamed element goes by: its nearest own `data-…` mark (the element's or an ancestor's), or null. */
export function markOf(attrs: string[][]): string | null {
  for (const names of attrs) {
    const n = names.find((a) => a.startsWith("data-") && !SKIP.test(a) && a.length <= 48);
    if (n) return `el:${n}`;
  }
  return null;
}
/** The CSS selector an "el:" name stands for, inside the C-Panel. */
export const selectorOf = (name: string) => (name.startsWith("el:") && /^el:data-[a-z0-9-]+$/.test(name) ? `[data-agents-left] [${name.slice(3)}]` : null);

/** One rule per "el:" look; `!important` because the parts carry their own inline styles. */
export function anyLookCss(looks: Record<string, AnyLook | undefined>): string {
  const out: string[] = [];
  for (const [name, l] of Object.entries(looks)) {
    const sel = selectorOf(name);
    if (!sel || !l) continue;
    const d: string[] = [];
    if (l.color && /^#[0-9a-f]{3,8}$|^rgb/i.test(l.color)) d.push(`color:${l.color}!important`, `-webkit-text-fill-color:${l.color}!important`);
    if (l.font && !/[;{}]/.test(l.font)) d.push(`font-family:${l.font}!important`);
    if (typeof l.weight === "number") d.push(`font-weight:${l.weight}!important`);
    if (typeof l.size === "number") d.push(`font-size:${l.size}px!important`);
    else if (typeof l.scale === "number" && l.scale !== 1) d.push(`font-size:${l.scale}em!important`);
    if (typeof l.stroke === "number" && l.stroke > 0) d.push(`-webkit-text-stroke:${l.stroke}px currentColor!important`, "paint-order:stroke fill!important");
    if (l.align && /^(left|center|right|justify)$/.test(l.align)) d.push(`text-align:${l.align}!important`);
    if (typeof l.spacing === "number") d.push(`letter-spacing:${l.spacing}em!important`);
    if (typeof l.leading === "number") d.push(`line-height:${l.leading}!important`);
    if (l.italic) d.push("font-style:italic!important");
    if (l.underline) d.push("text-decoration:underline!important");
    if (l.caps && /^(upper|lower|title)$/.test(l.caps)) d.push(`text-transform:${l.caps === "upper" ? "uppercase" : l.caps === "lower" ? "lowercase" : "capitalize"}!important`);
    if (d.length) out.push(`${sel},${sel} *{${d.join(";")}}`);
    /* 🧩 PANELCLICK: the highlight sits behind the part and the words in it (its keys and pictures keep their own ground). */
    if (l.mark && (l.mark === "none" || /^#[0-9a-f]{3,8}$|^rgb/i.test(l.mark))) { const bg = l.mark === "none" ? "transparent" : l.mark; out.push(`${sel},${sel} span,${sel} b{background:${bg}!important}`); }
  }
  return out.join("\n");
}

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

/**
 * The name an unnamed element goes by: its nearest own `data-…` mark (the element's or an ancestor's), or null.
 * ⭐ RATEPANEL (J, 15 Dec, note 14: "the color for the person icon to represent my messages changed the bot icon too when
 * they should be saved individually … the prompt or note number it changed each color"): when the mark carries a short
 * value ("me", "bot", "12") the name keeps it ("el:data-who=me"), so each one is coloured by itself. An entry is a mark's
 * name, or [name, value].
 */
const VALUE = /^[A-Za-z0-9_-]{1,24}$/;
export function markOf(attrs: (string | [string, string])[][]): string | null {
  for (const marks of attrs) {
    const hit = marks.map((a): [string, string] => (typeof a === "string" ? [a, ""] : a)).find(([a]) => a.startsWith("data-") && !SKIP.test(a) && a.length <= 48);
    if (hit) return VALUE.test(hit[1]) ? `el:${hit[0]}=${hit[1]}` : `el:${hit[0]}`;
  }
  return null;
}
/** The mark an "el:" name stands on ("el:data-who=me" → "data-who"). */
export const markName = (name: string) => name.slice(3).split("=")[0]!;
/** The CSS selector an "el:" name stands for, inside the C-Panel. */
export function selectorOf(name: string): string | null {
  const m = /^el:(data-[a-z0-9-]+)(?:=([A-Za-z0-9_-]{1,24}))?$/.exec(name);
  return m ? `[data-agents-left] [${m[1]}${m[2] ? `="${m[2]}"` : ""}]` : null;
}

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

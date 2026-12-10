/**
 * 🖱 RIGHTMENU3 (J, 9 Dec 2026): what the wheel's Looks piece wears is the look of the thing right-clicked.
 *
 *   · "the point of the looks tab … was to match whatever i right clicked on or was selected and copying its color"
 *   · "since i clicked on a font box make the purple looks box … a regular black or dark tab or just an outline and make
 *     it the pink font on black or whatever the highlight color around this font is"
 *
 * A box (a part with a fill of its own) lends Looks its fill and its edge. A font box (words with no fill of their own)
 * makes Looks a dark tab: its words in the part's own text colour, outlined in the colour round the words (its highlight,
 * else its border, else the text colour). Pure, so a check can hold it without a page.
 */
import type { StudioNode } from "../board/store";
import type { Palette, RoleId } from "../look";

const ROLE_IDS = ["bg", "surface", "text", "muted", "accent", "highlight"];
/** The dark a font box's Looks tab is, whatever the site's own dark. */
export const WORDS_TAB = "oklch(0.15 0.015 260)";

export interface PartLook { words: boolean; fill: string; ink: string; rim: string | null }

export function lookOfPart(node: Pick<StudioNode, "colour" | "edge" | "font" | "content" | "featureId">, palette: Palette): PartLook {
  const own = (node.colour ?? {}) as Record<string, string | undefined>;
  /* ♊ NEONFIX: only words are a colour; anything else a part carries there is read as none. */
  const real = (v: string | undefined | null): string | null => (!v || typeof v !== "string" ? null : ROLE_IDS.includes(v) ? (palette[v as RoleId] as string) ?? null : v);
  const box = real(own.surface) ?? real(own.bg);
  const edge = node.edge && node.edge.style !== "none" && (node.edge.width ?? 1) > 0 ? real(node.edge.colour) : null;
  const text = real(own.text);
  const words = !box && (!!text || !!node.font || /text|heading|words|label/i.test(node.featureId ?? ""));
  if (words) {
    const ink = text ?? (palette.text as string);
    return { words: true, fill: WORDS_TAB, ink, rim: real(own.highlight) ?? edge ?? ink };
  }
  return { words: false, fill: box ?? (palette.surface as string), ink: text ?? (palette.text as string), rim: edge };
}

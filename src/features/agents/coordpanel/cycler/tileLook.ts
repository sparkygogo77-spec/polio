/**
 * 🧱 TILE LOOKS (J, 1 Dec 2026, via coordinator 56: "Give me new iterations of the containers of the models that are
 * gridded in my C-Panel"): four kinds of container for a round's model takes, besides the one he has now. Each is a
 * different thing, not a restyle:
 *
 *   gallery   pictures only, edge to edge; the name rises over the picture on hover, the numbers in its summary
 *   stage     one take big, the rest a strip of small ones under it; a press on the strip brings one up
 *   orbs      each take a round orb on the nebula, its glow in the project's colour, the name under it
 *   rows      one slim line per take: small picture, its letter, name, faces, size, age
 *
 * `now` is the card he has today and stays the default until he picks (question cpanelperf-tiles-1). The look is
 * read from `?qtile=` (the round's pictures) or this browser's choice.
 */
export const TILE_LOOKS = ["now", "gallery", "stage", "orbs", "rows"] as const;
export type TileLook = (typeof TILE_LOOKS)[number];
export const TILE_LOOK_NAMES: Record<TileLook, string> = { now: "Cards", gallery: "Gallery", stage: "Stage", orbs: "Orbs", rows: "Rows" };
const KEY = "polio.qcards.tile";

export function readTileLook(): TileLook {
  try {
    const q = new URLSearchParams(window.location.search).get("qtile");
    if ((TILE_LOOKS as readonly string[]).includes(q ?? "")) return q as TileLook;
    const v = localStorage.getItem(KEY) ?? "";
    if ((TILE_LOOKS as readonly string[]).includes(v)) return v as TileLook;
  } catch { /* no address or storage: the default */ }
  return "now";
}
export function keepTileLook(l: TileLook) { try { localStorage.setItem(KEY, l); } catch { /* this page only */ } }

/**
 * 🔧 C129GUNSET (J, 22 Dec 2026: "why arent my ads gun settings here, all of my gun settings should be one button"): the plain
 * facts behind the Gun settings panel: its groups, the hand-fit starts, the aiming looks, the search, and where it may stand.
 */
import { defaultAdsPersp, defaultAdsSize } from "../adsViewmodelRules";
import { dropValues, setValue } from "@/features/models/anvil/tune";
import { drawnBoxes, FOOT_BARS, gunSpot, type Span } from "@/features/models/float/clear";

export type GroupId = "size" | "aim" | "sights" | "kick" | "fire" | "hands";
export const GROUPS: readonly { id: GroupId; label: string }[] = [
  { id: "size", label: "Size and place" }, { id: "aim", label: "Aiming" }, { id: "sights", label: "Sights" },
  { id: "kick", label: "Kick" }, { id: "fire", label: "Firing" }, { id: "hands", label: "Hands" },
];

/** A starting place for the gun in the hand. `hand`: metres right, up and towards you; the sizes are first person only. */
export type HandFit = { id: string; label: string; note: string; hand: { handX: number; handY: number; handZ: number }; size: { fpScale: number; fpWidth: number } };
const fit = (id: string, label: string, note: string, handX: number, handY: number, handZ: number, fpScale: number, fpWidth = 1): HandFit =>
  ({ id, label, note, hand: { handX, handY, handZ }, size: { fpScale, fpWidth } });
export const HAND_FITS: readonly HandFit[] = [
  fit("made", "As made", "Where the gun started", 0, 0, 0, 1),
  fit("close", "Tucked in", "Close to your body and low", 0.02, -0.04, 0.08, 0.9),
  fit("out", "Arm out", "Held further away, so it looks smaller", 0, 0.01, -0.14, 0.9),
  fit("centre", "Near the middle", "Closer to the middle of the view", -0.09, -0.02, -0.04, 0.85),
  fit("small", "Small and low", "Smaller and slimmer, out of the way", 0.03, -0.05, -0.04, 0.7, 0.9),
];
export type FitNow = HandFit["hand"] & HandFit["size"];
export const fitOf = (now: FitNow): HandFit | undefined =>
  HAND_FITS.find((f) => Object.entries({ ...f.hand, ...f.size }).every(([k, v]) => Math.abs(now[k as keyof FitNow] - v) < 1e-6));

/** J, 23 Dec: "the closer sights should look smaller and line up with the further one … instaed of bulky toward the rear". */
/** `persp` null: this gun's own rear shrink. */
export const AIM_LOOKS: readonly { id: string; label: string; persp: number | null; size: number }[] = [
  { id: "made", label: "As made", persp: null, size: 1 },
  { id: "crisp", label: "CoD Crisp", persp: 0.74, size: 0.9 },
  { id: "slim", label: "Slimmer rear", persp: 0.5, size: 0.9 },
  { id: "small", label: "Small gun", persp: 1, size: 0.75 },
];
export const lookSize = (gun: string, size: number) => Math.round(defaultAdsSize(gun) * size * 100) / 100;
type AimLook = (typeof AIM_LOOKS)[number];
/** Whether these two numbers are that look on this gun. */
export const isLook = (look: AimLook, gun: string, optic: boolean, now: { persp: number; size: number }) =>
  Math.abs(now.persp - (look.persp ?? defaultAdsPersp(gun, optic))) < 1e-6 && Math.abs(now.size - lookSize(gun, look.size)) < 1e-6;
/** Puts a look on the gun file `url`. "As made" keeps no numbers: the gun's own apply again. */
export function wearLook(look: AimLook, url: string, gun: string) {
  if (look.persp === null) { dropValues(url, "gun", ["adsPersp", "adsSize"]); return; }
  setValue(url, "gun", "adsPersp", look.persp);
  setValue(url, "gun", "adsSize", lookSize(gun, look.size));
}

/** Every word typed is somewhere in the row's own words, its part of the panel or its group. */
export const matches = (query: string, ...words: (string | undefined)[]) => {
  const all = words.join(" ").toLowerCase();
  return query.toLowerCase().split(/\s+/).every((w) => all.includes(w));
};

export type Spot = { left: number; top: number; width: number; maxHeight: number };
export const WIDE = 288, GAP = 8;
/**
 * Where the panel stands: clear of the left vertical tool rail (`leftClear`), never over the middle strip the sights are in,
 * clear of the Rounds bar, and ending above whatever lies lower in its own column (the hotbar, the map, the bottom bars).
 * `h`: its whole height.
 */
export function placePanel(
  host: { w: number; h: number },
  bars: readonly Span[],
  low: readonly Span[],
  want: { left: number; top: number },
  h: number,
  moved = false,
  leftClear = 0,
): Spot {
  const railFloor = !moved && leftClear > 0 ? Math.ceil(leftClear + GAP) : 0;
  const start = { left: Math.max(want.left, railFloor), top: want.top };
  const mid = host.w / 2 - Math.max(80, Math.min(130, host.w * 0.09));
  const width = moved ? WIDE : Math.round(Math.max(196, Math.min(WIDE, mid - start.left)));
  const railBar: Span[] = railFloor > 0 ? [{ left: 0, right: railFloor - GAP, top: 0, bottom: host.h }] : [];
  const at = gunSpot([...bars, ...railBar], host, width, h, start);
  const floor = Math.min(host.h, ...low.filter((b) => b.right > b.left && b.left < at.left + width + GAP && b.right > at.left - GAP && b.top > at.top + 60).map((b) => b.top));
  return { ...at, width, maxHeight: Math.max(120, Math.floor(floor - GAP - at.top)) };
}
/** `placePanel` for what is drawn in `host` now. The map keeps its corner while the panel is shut (the button goes under it) and steps
 *  aside while it is open. Always clears the left vertical tool rail (`[data-sandbox-panels]`). */
export function spotIn(host: HTMLElement, h: number, want: { left: number; top: number }, moved: boolean, open: boolean): Spot | null {
  const at = host.getBoundingClientRect();
  if (!at.width || !at.height) return null;
  const root = host.closest<HTMLElement>("[data-float-model]") ?? host, kx = host.clientWidth / at.width, ky = host.clientHeight / at.height;
  const boxes = (sel: string): Span[] => drawnBoxes(root, sel).map((b) => ({ left: (b.left - at.left) * kx, right: (b.right - at.left) * kx, top: (b.top - at.top) * ky, bottom: (b.bottom - at.top) * ky }));
  const rail = boxes("[data-sandbox-panels],[data-sandbox-panels] > *").filter((b) => b.left < host.clientWidth * 0.35);
  const leftClear = rail.length ? Math.max(...rail.map((b) => b.right)) : 0;
  return placePanel({ w: host.clientWidth, h: host.clientHeight }, boxes(`[data-sandrounds-bar],[data-sandrounds-unhide]${open ? "" : ",[data-minimap]"}`), boxes(FOOT_BARS), want, h, moved, leftClear);
}

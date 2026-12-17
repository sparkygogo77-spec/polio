/**
 * 🪟 SANDFACE2 (J, 13 Dec 22:08: "condense or slim down the bottom console or integrate it or make better use of these
 * lines") drew four looks of the sandbox's bottom console, round sandface2-console-1. 🏷 ICONS3: J scored D, one thin line
 * along the very bottom edge, 9 ("Love it", 15 Dec), and the other three are gone: it is the one look. The near-empty
 * "+ Add" strip is folded in as its first key (it opens Models here, the one way to bring a model in).
 * Import-free: tests/sandface2.mjs reads it under Node.
 */
export type ConsoleLook = "line";
export const CONSOLE_LOOK: ConsoleLook = "line";
/** Where the line stands: edge to edge along the foot, up to what the panes on the right already take (`right`). */
export function consolePlace(right: number): Record<string, string | number> {
  return { left: 0, right, bottom: 0, marginInline: 0, maxWidth: "none", borderRadius: 0, borderWidth: "1px 0 0 0", minHeight: 30, paddingBlock: 2 };
}
export const CONSOLE_CSS = `[data-model-bar][data-console-look="line"] button{height:22px!important}`;

/**
 * 🧭 C96-MENU-03 (J's sandbox screenshot, 17 Dec: the "Cursor free" line ran under the round's 1-10 rail and Models here):
 * the cursor notice yields to the controls. Whole line while it has its own pixels, then the short line, then out of sight
 * (Esc and F still work). Pure: tests/menu96.mjs reads it under Node.
 */
export type Box = { left: number; top: number; right: number; bottom: number };
export type HintMode = "full" | "short" | "off";
/** The notice is centred on `cx` at `top`, `h` tall; `w` holds each line's measured width (0 = not measured yet: assume it fits). */
export function hintMode(cx: number, top: number, h: number, w: { full: number; short: number }, blocks: Box[]): HintMode {
  const hits = (width: number) => {
    if (!width) return false;
    const b = { left: cx - width / 2 - 4, right: cx + width / 2 + 4, top: top - 2, bottom: top + h + 2 };
    return blocks.some((o) => o.right > b.left && o.left < b.right && o.bottom > b.top && o.top < b.bottom);
  };
  if (!hits(w.full)) return "full";
  if (!hits(w.short || w.full * 0.4)) return "short";
  return "off";
}
/** The controls the notice gives way to (each must be on screen and bigger than a dot). */
export const HINT_YIELDS = "[data-rate-rail],[data-rate-sheet],[data-sandrounds-bar],[data-sandbox-panel][data-open],[data-model-pane],[data-change-boxes],[data-model-bg-picker],[data-float-focus-head]";

/** 🧭 C96-MENU-03: Models here starts folded each time the sandbox opens (its icon at the top left opens it: one press). */
export function foldOnEntry(open: string[]): string[] {
  return open.filter((id) => id !== "models");
}
/**
 * 🧭 C96-MENU-03: the round's own 1-10 rail is rating this very take (its question is the take's round, or a set of it, and its
 * option the take's key): the rate drawer leaves rating to it. Anything else in the rail (a lantern or power in your hand, another
 * round) and the drawer rates the take itself, as before.
 */
export function railRates(rail: { question: string; option: string } | null, take: { round: string; key: string } | undefined): boolean {
  if (!rail || !take) return false;
  return rail.option === take.key && (rail.question === take.round || rail.question.startsWith(`${take.round}/`));
}

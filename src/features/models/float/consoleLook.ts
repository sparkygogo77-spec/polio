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

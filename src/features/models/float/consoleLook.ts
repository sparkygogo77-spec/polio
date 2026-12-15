/**
 * 🪟 SANDFACE2 (J, 13 Dec 22:08: "condense or slim down the bottom console or integrate it or make better use of these
 * lines"): four looks of the sandbox's bottom console, round sandface2-console-1. Each keeps the middle of the view clear.
 *   bar     A: as it was, a slim bar centred along the foot, keys with their words.
 *   icons   B: the same bar, keys as pictures only (the words on hover): about half as long.
 *   corner  C: the pictures-only keys docked in the bottom-left corner, out of the middle altogether.
 *   line    D: one thin line along the very bottom edge, edge to edge, with the near-empty "+ Add" strip folded in as its
 *           first key (it opens Models here, the one way to bring a model in).
 * Import-free: tests/sandface2.mjs reads it under Node.
 */
export const CONSOLE_LOOKS = ["bar", "icons", "corner", "line"] as const;
export type ConsoleLook = (typeof CONSOLE_LOOKS)[number];
export const CONSOLE_LOOK_NAME: Record<ConsoleLook, string> = { bar: "Slim bar with words", icons: "Pictures only", corner: "In the corner", line: "One line along the bottom" };
/** The lane's pick until J scores the round. */
export const CONSOLE_PICK: ConsoleLook = "line";
export const CONSOLE_KEY = "polio.sandbox.consoleLook";
export const readConsoleLook = (raw: string | null | undefined): ConsoleLook => (CONSOLE_LOOKS as readonly string[]).includes(raw ?? "") ? (raw as ConsoleLook) : CONSOLE_PICK;
/** Where the bar stands for a look: `right` is what the panes on the right already take. */
export function consolePlace(look: ConsoleLook, right: number): Record<string, string | number> {
  if (look === "corner") return { left: 12, right: "auto", bottom: 8, marginInline: 0, maxWidth: 420, borderRadius: 8 };
  if (look === "line") return { left: 0, right, bottom: 0, marginInline: 0, maxWidth: "none", borderRadius: 0, borderWidth: "1px 0 0 0", minHeight: 30, paddingBlock: 2 };
  return { left: 12, right, bottom: 8, marginInline: "auto", maxWidth: look === "icons" ? 560 : 900, borderRadius: 8 };
}
/** Pictures-only looks hide every key's words (its title says them on hover). */
export const CONSOLE_CSS = `[data-model-bar][data-console-look="icons"] button,[data-model-bar][data-console-look="corner"] button{font-size:0!important;gap:0!important;padding-inline:5px!important}
[data-model-bar][data-console-look="icons"] button svg,[data-model-bar][data-console-look="corner"] button svg{width:15px;height:15px}
[data-model-bar][data-console-look="line"] button{height:22px!important}`;

/**
 * 🗂 PANE3b (J, 3 Dec: "give me better looking menu iterations for these panels"): the sandbox pane and its picker in
 * one of four looks, J's picture round. The look is a style layer over the panels (`data-sandbox-look` on <html>),
 * so no control changes and every `data-` attribute stays. Chosen in this browser: `polio.sandbox.look.v1`.
 *   glass  today's: dark see-through, thin edges
 *   craft  the game's own menus: square stone buttons with a bevel, pressed ones green, a pixel font feel
 *   soft   frosted cards, round pill buttons, more air, a lit gradient on what is on
 *   flat   no boxes: flat slate, a coloured edge down the side, what is on underlined
 */
export type Look = "glass" | "craft" | "soft" | "flat";
export const LOOKS: Look[] = ["glass", "craft", "soft", "flat"];
export const LOOK_KEY = "polio.sandbox.look.v1";
export const DEFAULT_LOOK: Look = "glass";

type Store = { getItem: (k: string) => string | null } | null | undefined;
export function lookOf(store: Store): Look {
  let v: string | null = null;
  try { v = store?.getItem(LOOK_KEY) ?? null; } catch { /* private window */ }
  return (LOOKS as string[]).includes(v ?? "") ? (v as Look) : DEFAULT_LOOK;
}

const P = ":is([data-behaviour-pane], [data-sim-swap-list])";
const btn = "button:not([data-mob-add-many]):not([data-sandbox-prompt-send])";
const on = ":is([aria-pressed=true], [aria-selected=true], [data-mob-chosen])";
const box = ":is(section, [data-pane-controls], [data-sandbox-strip], [data-thoughts], details[data-pane-advanced])";

export const LOOK_CSS = `
[data-sandbox-look=craft] ${P} { border-radius: 0 !important; background: rgba(38,38,46,.94) !important; border: 2px solid #0c0c10 !important; box-shadow: inset 2px 2px 0 #5d5d6a, inset -2px -2px 0 #18181e !important; font-family: "Cascadia Mono", Consolas, ui-monospace, monospace !important; letter-spacing: .01em; }
[data-sandbox-look=craft] ${P} ${btn} { border-radius: 0 !important; color: #fff !important; background: #6c6c78 !important; border: 2px solid #0c0c10 !important; box-shadow: inset 2px 2px 0 #a2a2ae, inset -2px -3px 0 #3c3c46 !important; text-shadow: 1px 1px 0 #2a2a2a; font-family: inherit !important; }
[data-sandbox-look=craft] ${P} ${btn}:hover { background: #7f8ab8 !important; }
[data-sandbox-look=craft] ${P} ${btn}${on} { background: #4c8a34 !important; box-shadow: inset 2px 2px 0 #82c862, inset -2px -3px 0 #2c5a1c !important; }
[data-sandbox-look=craft] ${P} ${box} { border-radius: 0 !important; background: rgba(0,0,0,.28) !important; border: 2px solid #0c0c10 !important; }
[data-sandbox-look=craft] ${P} :is(select, input:not([type=checkbox]):not([type=range]), textarea) { border-radius: 0 !important; background: #000 !important; border: 2px solid #a0a0a0 !important; color: #fff !important; }
[data-sandbox-look=craft] ${P} input[type=range], [data-sandbox-look=craft] ${P} input[type=checkbox] { accent-color: #4c8a34; }

[data-sandbox-look=soft] ${P} { border-radius: 18px !important; background: rgba(34,30,58,.66) !important; border: 1px solid rgba(255,255,255,.14) !important; backdrop-filter: blur(16px) saturate(1.3); box-shadow: 0 18px 48px rgba(0,0,0,.45), inset 0 1px 0 rgba(255,255,255,.12) !important; padding: 10px !important; }
[data-sandbox-look=soft] ${P} ${btn} { border-radius: 999px !important; border: 1px solid transparent !important; background: rgba(255,255,255,.09) !important; }
[data-sandbox-look=soft] ${P} ${btn}:hover { background: rgba(255,255,255,.16) !important; }
[data-sandbox-look=soft] ${P} ${btn}${on} { color: #04121c !important; background: linear-gradient(180deg, #a6e6ff, #64bfff) !important; box-shadow: 0 4px 14px rgba(100,191,255,.35) !important; }
[data-sandbox-look=soft] ${P} :is([data-sandbox-member], [data-mob-species], [data-mob-colour]) { border-radius: 14px !important; }
[data-sandbox-look=soft] ${P} ${box} { border-radius: 14px !important; border: 0 !important; background: rgba(255,255,255,.05) !important; }
[data-sandbox-look=soft] ${P} :is(select, input:not([type=checkbox]):not([type=range]), textarea) { border-radius: 10px !important; border: 0 !important; background: rgba(255,255,255,.08) !important; }
[data-sandbox-look=soft] ${P} input[type=range], [data-sandbox-look=soft] ${P} input[type=checkbox] { accent-color: #64bfff; }

[data-sandbox-look=flat] ${P} { border-radius: 4px !important; background: #10131d !important; border: 0 !important; border-left: 3px solid #7fd4ff !important; box-shadow: 0 8px 24px rgba(0,0,0,.5) !important; }
[data-sandbox-look=flat] ${P} ${btn} { border-radius: 3px !important; border: 0 !important; background: #1c2130 !important; }
[data-sandbox-look=flat] ${P} ${btn}:hover { background: #262d40 !important; }
[data-sandbox-look=flat] ${P} ${btn}${on} { color: #fff !important; background: #1c2130 !important; box-shadow: inset 0 -3px 0 #7fd4ff !important; }
[data-sandbox-look=flat] ${P} ${box} { border-radius: 0 !important; border: 0 !important; border-top: 1px solid rgba(255,255,255,.08) !important; background: transparent !important; }
[data-sandbox-look=flat] ${P} :is(select, input:not([type=checkbox]):not([type=range]), textarea) { border-radius: 3px !important; border: 0 !important; background: #1c2130 !important; }
[data-sandbox-look=flat] ${P} input[type=range], [data-sandbox-look=flat] ${P} input[type=checkbox] { accent-color: #7fd4ff; }
`;

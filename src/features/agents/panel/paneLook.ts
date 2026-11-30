/**
 * 🪟 PANEPOLISH (J, 29 Nov 2026: "provide me iterations polishing my existing panels ... based on how i have it now";
 * "a new iterations panel of my c panel head at the top as well"): the takes, as real looks the Builder can wear.
 *
 * Each take is a look of the same working pane (or head): nothing is a drawing. "now" is the pane as it is today. A
 * look is kept in this browser (`polio.manager.panelook`, `polio.manager.headlook`), so a picture of a take is a
 * picture of the real panel wearing it, and J's pick becomes the default by changing one word here.
 *
 * Import-free on purpose: node runs it straight in `tests/panepolish-looks.mjs`.
 */
export type PaneLook = "now" | "p1" | "p2" | "p3" | "p4" | "p5" | "p6";
export type HeadLook = "now" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
/** How the news line is drawn in a look. */
export type NewsMode = "ticker" | "teach" | "why" | "ladder" | "learned" | "chip" | "mix";

export const PANE_LOOK_KEY = "polio.manager.panelook";
export const HEAD_LOOK_KEY = "polio.manager.headlook";
/** J's picks (Builder presses): pane round panepolish-1 → p3 (30 Nov 00:58 UTC); head round panepolish-2 → now (29 Nov 22:51). */
export const DEFAULT_PANE_LOOK: PaneLook = "p3";
export const DEFAULT_HEAD_LOOK: HeadLook = "now";

export interface LookWords { key: string; label: string; gives: string }

export const PANE_LOOKS: readonly (LookWords & { key: PaneLook; news: NewsMode })[] = [
  { key: "now", label: "Now", news: "ticker", gives: "the pane as it is today" },
  { key: "p1", label: "P1 Teach ticker", news: "teach", gives: "the rolling line names each step's kind in its colour (Reading, Changing, Testing) and says why a chat does it" },
  { key: "p2", label: "P2 Now and why", news: "why", gives: "two still lines: what it is doing now, and under it why; the message box glows in the chat's colour" },
  { key: "p3", label: "P3 Step ladder", news: "ladder", gives: "its last three steps stacked, newest brightest, each with a kind dot; End and Aa sit quietly at the right" },
  { key: "p4", label: "P4 Learned", news: "learned", gives: "the rolling line, and under it the newest thing the chat found out; the counts sit in small dark chips" },
  { key: "p5", label: "P5 Calm glass", news: "chip", gives: "one still line with a kind chip (why on hover); End and Aa show only when you point at the pane; a glass message box" },
  { key: "p6", label: "P6 Work mix", news: "mix", gives: "the rolling line over a thin bar showing how its recent work splits (reading, changing, testing), with the top kind named" },
];

export const HEAD_LOOKS: readonly (LookWords & { key: HeadLook })[] = [
  { key: "now", label: "Now", gives: "the head as it is today" },
  { key: "h1", label: "H1 One rail", gives: "every key on one line, smaller, the chat slider taking the room that is left" },
  { key: "h2", label: "H2 Capsule", gives: "every key on one dark capsule, the chat count and slider under it at the right" },
  { key: "h3", label: "H3 Round glow", gives: "round keys ringed in the coordinator's colour; a key that is on glows" },
  { key: "h4", label: "H4 Quiet", gives: "keys stay dim until you point at the head; a key that is on gets an underline, not a filled square" },
  { key: "h5", label: "H5 Counts first", gives: "the chat count and slider across the top at full width, the tool keys small under them" },
  { key: "h6", label: "H6 Even bar", gives: "square keys spread evenly across the head over a thin line, the chat count and slider centred under it" },
];

const PANE_KEYS = new Set<string>(PANE_LOOKS.map((l) => l.key));
const HEAD_KEYS = new Set<string>(HEAD_LOOKS.map((l) => l.key));
export const paneLookOf = (v: unknown): PaneLook => (typeof v === "string" && PANE_KEYS.has(v) ? (v as PaneLook) : DEFAULT_PANE_LOOK);
export const headLookOf = (v: unknown): HeadLook => (typeof v === "string" && HEAD_KEYS.has(v) ? (v as HeadLook) : DEFAULT_HEAD_LOOK);
export const newsModeOf = (look: PaneLook): NewsMode => PANE_LOOKS.find((l) => l.key === look)?.news ?? "ticker";

/** The look kept in this browser, or the default (also on the server, and where storage is shut). */
export function readLook<T>(key: string, of: (v: unknown) => T): T {
  try { return of(typeof window === "undefined" ? null : window.localStorage.getItem(key)); } catch { return of(null); }
}

/**
 * The looks' own styles. A pane says its look in `data-pane-look` and its chat colour in `--pane-tone`; the docked
 * head says `data-head-look` and `--head-tone`. "now" has no rule: it is the panel untouched.
 */
export const LOOKS_CSS = `
[data-pane-look="p2"] [data-manager-bar]{height:24px!important;border:1px solid var(--pane-tone);box-shadow:0 0 9px -1px var(--pane-tone),inset 0 0 6px rgba(0,0,0,.8)}
[data-pane-look="p3"] [data-manager-meta]{justify-content:flex-end;opacity:.72}
[data-pane-look="p3"] [data-manager-meta]:hover{opacity:1}
[data-pane-look="p4"] [data-info-line] [data-info]{background:rgba(0,0,0,.46);border-radius:999px;padding:1px 6px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}
[data-pane-look="p5"] [data-manager-meta]{max-height:0;opacity:0;overflow:hidden;transition:max-height .16s ease,opacity .16s ease}
[data-pane-look="p5"]:hover [data-manager-meta],[data-pane-look="p5"]:focus-within [data-manager-meta]{max-height:28px;opacity:1}
[data-pane-look="p5"] [data-manager-bar]{background:rgba(0,0,0,.5)!important;border:1px solid rgba(255,255,255,.3);backdrop-filter:blur(3px);height:22px!important}
[data-pane-look="p6"] [data-manager-bar]{border-radius:5px!important;box-shadow:inset 2px 0 0 var(--pane-tone)}
[data-teach-chip]{display:inline-flex;align-items:center;height:14px;padding:0 5px;border-radius:999px;font-size:9.5px;font-weight:800;letter-spacing:.02em;line-height:1;color:#05070c;flex-shrink:0;text-shadow:none}
@keyframes pane-teach-in{from{opacity:0;transform:translateY(3px)}to{opacity:1;transform:none}}
[data-teach-in]{animation:pane-teach-in .35s ease-out}
@media (prefers-reduced-motion: reduce){[data-teach-in]{animation:none}}
[data-head-look="h1"] [data-head-icons]{flex-wrap:nowrap!important;gap:1px!important;width:100%;overflow:hidden}
[data-head-look="h1"] [data-head-icons] button:not([data-head-room] button){width:20px!important;min-width:20px!important;height:22px!important;padding:0!important;flex:0 0 20px}
[data-head-look="h1"] [data-head-icons] button:not([data-head-room] button) svg{width:13px!important;height:13px!important}
[data-head-look="h1"] [data-head-room] button{height:22px!important;padding:0 5px!important;white-space:nowrap}
[data-head-look="h1"] [data-head-icons]>*{flex-shrink:0}
[data-head-look="h1"] [data-head-icons]>[data-head-room]{flex:1 1 auto;flex-shrink:1;min-width:0;order:9;justify-content:flex-end;gap:4px!important}
[data-head-look="h1"] [data-chat-room]{min-width:0;flex:1 1 auto;gap:4px!important}
[data-head-look="h1"] [data-chat-room-count]{padding:0 4px!important;flex-shrink:0}
[data-head-look="h1"] [data-chat-room-slider]{width:auto!important;min-width:20px;flex:1 1 20px}
[data-head-look="h1"] [data-chat-room]>*{min-width:0}
[data-head-look="h1"] section[data-chat-room]{padding-left:2px!important;padding-right:2px!important}
[data-head-look="h2"] [data-head-icons]{width:100%;background:rgba(0,0,0,.42);border-radius:12px;padding:3px 5px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.14)}
[data-head-look="h2"] [data-head-room]{order:99;flex:1 0 100%;justify-content:flex-end}
[data-head-look="h3"] [data-head-icons] button{border-radius:999px!important;box-shadow:0 0 0 1px var(--head-tone)}
[data-head-look="h3"] [data-head-icons] button[aria-pressed="true"]{box-shadow:0 0 0 1px var(--head-tone),0 0 10px var(--head-tone)}
[data-head-look="h4"] [data-head-icons] button{opacity:.42;transition:opacity .15s ease}
[data-head-look="h4"]:hover [data-head-icons] button,[data-head-look="h4"] [data-head-icons] button[aria-pressed="true"]{opacity:1}
[data-head-look="h4"] [data-head-icons] button[aria-pressed="true"]{background:rgba(0,0,0,.35)!important;color:var(--head-tone)!important;box-shadow:inset 0 -2px 0 var(--head-tone)}
[data-head-look="h5"] [data-head-icons]{width:100%}
[data-head-look="h5"] [data-head-room]{order:-1;flex:1 0 100%;justify-content:space-between;background:rgba(0,0,0,.4);border-radius:10px;padding:2px 8px}
[data-head-look="h5"] [data-head-icons]>button,[data-head-look="h5"] [data-head-icons]>span>button{transform:scale(.88)}
[data-head-look="h6"] [data-head-icons]{width:100%;justify-content:space-between;border-bottom:1px solid var(--head-tone);padding-bottom:5px;margin-top:2px}
[data-head-look="h6"] [data-head-room]{order:99;flex:1 0 100%;justify-content:center}
[data-head-look="h6"] [data-head-icons] button{border-radius:3px!important}
`;

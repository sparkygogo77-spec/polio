/**
 * 🎛 KNOBS (J, 23 Dec 2026: "give me atleast customizability controls to fix it myself"): the rules of J's own controls
 * for the C-Panel: what can change, by how much, the ready-made looks, undo, and a look as text. Import-free:
 * `tests/panel-look.mjs` runs it under Node. Which pages are off stays in the pages' own store (`../store`), so a look
 * carries them as a list beside it.
 */
export type Fold = "show" | "fold" | "hide";
export interface PanelLook {
  /** Text size in px. 14 is the size the older pages are drawn at. */
  font: number;
  line: number;
  gap: number;
  /** Reading width in px; 0 is the whole panel. */
  width: number;
  tools: Fold;
  prompts: "show" | "fold";
  promptInk: string;
  agentInk: string;
  toolInk: string;
  /** The pages left to right; empty is their own order. */
  order: string[];
}
/** A look J saved: the controls, and the pages that were off. */
export interface OwnLook { name: string; look: PanelLook; hidden: string[] }
export interface Kept { look: PanelLook; own: OwnLook[] }

export const BASE_FONT = 14;
export const DEFAULTS: PanelLook = { font: BASE_FONT, line: 1.5, gap: 10, width: 0, tools: "show", prompts: "show", promptInk: "#7fd0ff", agentInk: "#f6f1ff", toolInk: "#ffc83d", order: [] };
export const RANGE = { font: [12, 22, 1], line: [1.1, 2.2, 0.05], gap: [0, 32, 1], width: [320, 1000, 20] } as const;
export const TOOL_WAYS: readonly Fold[] = ["show", "fold", "hide"];
export const PROMPT_WAYS: readonly PanelLook["prompts"][] = ["show", "fold"];
export const OWN_MAX = 20, NAME_MAX = 24, UNDO_MAX = 60;

/** The ready-made looks change how it reads; J's colours and pages stay. */
export const READY = [
  { id: "comfortable", name: "Comfortable", set: { font: 15, line: 1.65, gap: 16, width: 680, tools: "fold", prompts: "show" } },
  { id: "compact", name: "Compact", set: { font: 12, line: 1.3, gap: 4, width: 0, tools: "fold", prompts: "fold" } },
  { id: "big", name: "Big text", set: { font: 19, line: 1.6, gap: 16, width: 0, tools: "fold", prompts: "show" } },
] as const satisfies readonly { id: string; name: string; set: Partial<PanelLook> }[];
export const wears = (look: PanelLook, set: Partial<PanelLook>): boolean => (Object.keys(set) as (keyof PanelLook)[]).every((k) => look[k] === set[k]);

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const within = (v: unknown, [lo, hi]: readonly [number, number, number]): v is number => typeof v === "number" && v >= lo && v <= hi;
const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const isNames = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 60 && v.every((x) => typeof x === "string" && x.length <= 40);
const once = (v: readonly string[]) => [...new Set(v)];

const GOOD: { [K in keyof PanelLook]: (v: unknown) => v is PanelLook[K] } = {
  font: (v): v is number => within(v, RANGE.font),
  line: (v): v is number => within(v, RANGE.line),
  gap: (v): v is number => within(v, RANGE.gap),
  width: (v): v is number => v === 0 || within(v, RANGE.width),
  tools: (v): v is Fold => TOOL_WAYS.includes(v as Fold),
  prompts: (v): v is PanelLook["prompts"] => PROMPT_WAYS.includes(v as PanelLook["prompts"]),
  promptInk: isHex, agentInk: isHex, toolInk: isHex,
  order: isNames,
};
const KEYS = Object.keys(DEFAULTS) as (keyof PanelLook)[];

/** Any value made a look: a part that is missing or wrong is its default. */
export function cleanLook(v: unknown): PanelLook {
  const from = isObj(v) ? v : {};
  const out = Object.fromEntries(KEYS.map((k) => [k, GOOD[k](from[k]) ? from[k] : DEFAULTS[k]])) as unknown as PanelLook;
  return { ...out, order: once(out.order) };
}

export const cleanName = (v: unknown): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, NAME_MAX).trim() : "");

/** What the browser kept, read safely: a damaged save is the defaults. */
export function readKept(raw: string | null): Kept {
  let v: unknown = null;
  try { v = JSON.parse(raw ?? "null"); } catch { /* damaged: the defaults */ }
  if (!isObj(v)) return { look: cleanLook(null), own: [] };
  let own: OwnLook[] = [];
  for (const o of Array.isArray(v.own) ? v.own : []) {
    if (!isObj(o) || !isObj(o.look) || !cleanName(o.name)) continue;
    own = withOwn(own, { name: cleanName(o.name), look: cleanLook(o.look), hidden: isNames(o.hidden) ? once(o.hidden) : [] }) ?? own;
  }
  return { look: cleanLook(v.look), own };
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** Save under a name; the same name is written over. Null: there is no name, or no room. */
export function withOwn(own: readonly OwnLook[], next: OwnLook): OwnLook[] | null {
  const name = cleanName(next.name);
  if (!name) return null;
  const at = own.findIndex((o) => same(o.name, name)), entry = { ...next, name };
  if (at >= 0) return own.map((o, i) => (i === at ? entry : o));
  return own.length >= OWN_MAX ? null : [...own, entry];
}
export const withoutOwn = (own: readonly OwnLook[], name: string): OwnLook[] => own.filter((o) => !same(o.name, name));

/* ---- The pages ---- */

/** Every page there is, in J's order; one he has never placed (added later) stands after the rest. */
export function ordered<T extends string>(ids: readonly T[], order: readonly string[]): T[] {
  const placed = once(order).filter((p): p is T => (ids as readonly string[]).includes(p));
  return [...placed, ...ids.filter((p) => !placed.includes(p))];
}
/** One step left (-1) or right (1), past pages that are off, so each press shows. The same list back: nowhere to go. */
export function moved<T extends string>(list: readonly T[], id: T, by: -1 | 1, hidden: readonly string[]): readonly T[] {
  const from = list.indexOf(id);
  if (from < 0) return list;
  let to = from + by;
  if (!hidden.includes(id)) while (to >= 0 && to < list.length && hidden.includes(list[to]!)) to += by;
  if (to < 0 || to >= list.length) return list;
  const out = list.filter((p) => p !== id);
  out.splice(to, 0, id);
  return out;
}
/** Turn a page on or off; the last one on stays on. */
export function turned<T extends string>(ids: readonly T[], hidden: readonly string[], id: T): T[] {
  const off = ids.filter((p) => hidden.includes(p));
  if (off.includes(id)) return off.filter((p) => p !== id);
  return ids.length - off.length < 2 ? off : [...off, id];
}

/* ---- Undo ---- */

/** What stood before a change. `hidden` only when that change touched the pages, so undoing a colour never moves a page. */
export interface Before extends Kept { key: string; at: number; hidden: string[] | null }
/** One slide of a slider or one drag over the colours is one change: the same control again within a second adds nothing. */
export function remember(past: readonly Before[], b: Before): Before[] {
  const last = past[past.length - 1];
  if (last && b.key && last.key === b.key && b.at - last.at < 1000) return [...past.slice(0, -1), { ...last, at: b.at }];
  return [...past, b].slice(-UNDO_MAX);
}

/* ---- A look as text ---- */

const HEAD = "Polio C-Panel look 1";
export const toText = (look: PanelLook, hidden: readonly string[]): string => `${HEAD}\n${JSON.stringify({ ...look, hidden })}`;

const PART: Record<keyof PanelLook, string> = { font: "text size", line: "line spacing", gap: "space between messages", width: "reading width", tools: "tool lines", prompts: "prompts", promptInk: "colour of your prompts", agentInk: "colour of the agent's words", toolInk: "colour of the tool lines", order: "page order" };
/** Text back to a look, or why not in plain words. Nothing is guessed: one wrong part refuses the whole paste. */
export function fromText(text: string, ids: readonly string[]): { look: PanelLook; hidden: string[] } | { error: string } {
  const t = text.trim();
  if (!t) return { error: "There is nothing pasted yet." };
  if (!t.startsWith(HEAD)) return { error: "That is not a look copied from here. Press Copy on the look you want, then paste all of it." };
  let v: unknown;
  try { v = JSON.parse(t.slice(HEAD.length)); } catch { return { error: "Part of that look is missing. Copy it again and paste all of it." }; }
  if (!isObj(v)) return { error: "Part of that look is missing. Copy it again and paste all of it." };
  for (const k of KEYS) if (!GOOD[k](v[k])) return { error: `The ${PART[k]} in that look is missing or out of range.` };
  if (!isNames(v.hidden)) return { error: "The list of pages in that look is missing." };
  const hidden = ids.filter((p) => (v.hidden as string[]).includes(p));
  if (ids.length && hidden.length >= ids.length) return { error: "That look turns every page off. One has to stay on." };
  return { look: cleanLook(v), hidden };
}

/* ---- What the panel wears ---- */

export const zoomOf = (look: PanelLook): number => look.font / BASE_FONT;
const px = (n: number) => `${Math.round(n * 1000) / 1000}px`;
/** The shared contract's names, set on the panel's root. `--cp-void` keeps the height of the line at the foot, unscaled. */
export function rootVars(look: PanelLook): Record<string, string> {
  return { "--cp-font": px(look.font), "--cp-line": String(look.line), "--cp-gap": px(look.gap), "--cp-width": look.width ? px(look.width) : "none", "--cp-prompt": look.promptInk, "--cp-agent": look.agentInk, "--cp-tool": look.toolInk, "--cp-void": "var(--void-h, 40px)" };
}
/** The older pages have fixed sizes, so the page area is scaled as one. The sizes inside are divided by that scale: a page that reads them lands on J's number, not on it twice. */
export function bodyVars(look: PanelLook): Record<string, string | number> {
  const z = zoomOf(look);
  if (z === 1) return {};
  return { zoom: z, "--cp-font": px(BASE_FONT), "--cp-gap": px(look.gap / z), "--cp-width": look.width ? px(look.width / z) : "none", "--void-h": `calc(var(--cp-void) / ${z})` };
}

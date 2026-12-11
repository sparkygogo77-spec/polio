/**
 * ♊ NEONFIX (J, 10 Dec 2026 03:41: "make icons apart of a art library actually where i can change it out for other icons
 * of that choice or generate a new round of icons through neon ( we should get used to using it) as well as the options
 * to select other icons, when i select one i should get other variations and the variation i choose should become the
 * representative one in my library of icons/emojis from now on").
 *
 * The plain rules of the icon library, free of imports so a Node test reads them with no page:
 *
 *   · a SLOT is one icon the Builder draws. ♊ NEONFIX2 (10 Dec, "bring the Builder's other icons in"): sixteen, in three
 *     groups: the C-Panel head's (Files, Pictures, Questions, Iterations, Library), the model marks (Opus, Sonnet,
 *     Fable, Haiku) and the keys of the line's grid (Gemini, Create, Crosshair, Mark up, Notes, Research, +);
 *   · its OPTIONS are the icon it shipped with, every drawn icon in `public/icons/index.json` (where a round from
 *     Gemini lands), and a few emoji; the ones made for that slot come first;
 *   · picking an option shows its VARIATIONS (the same icon in six treatments);
 *   · the variation picked is the slot's REPRESENTATIVE from then on, everywhere that icon is drawn, kept on this PC.
 */

export type SlotId =
  | "files" | "pictures" | "questions" | "iterations" | "library"
  | "model-opus" | "model-sonnet" | "model-fable" | "model-haiku"
  | "key-gemini" | "key-create" | "key-crosshair" | "key-markup" | "key-notes" | "key-research" | "key-plus";
export type SlotGroup = "head" | "models" | "keys";
export const GROUPS: readonly { id: SlotGroup; name: string }[] = [
  { id: "head", name: "The panel's head" },
  { id: "models", name: "Model marks" },
  { id: "keys", name: "The line's keys" },
];
export const SLOTS: readonly { id: SlotId; group: SlotGroup; name: string; says: string; emoji: readonly string[] }[] = [
  { id: "files", group: "head", name: "Files", says: "The folder in the C-Panel's head", emoji: ["📁", "🗂️", "🗃️", "📦"] },
  { id: "pictures", group: "head", name: "Pictures", says: "The pictures each chat sent", emoji: ["🖼️", "📷", "🎨", "🏞️"] },
  { id: "questions", group: "head", name: "Questions", says: "Questions waiting on you", emoji: ["❓", "💬", "🙋", "🔔"] },
  { id: "iterations", group: "head", name: "Iterations", says: "Rounds of takes", emoji: ["🧊", "🔁", "🎲", "🧪"] },
  { id: "library", group: "head", name: "Library", says: "Your model folders and these icons", emoji: ["🌳", "📚", "🗄️", "🏛️"] },
  { id: "model-opus", group: "models", name: "Opus", says: "The mark of a chat or a queued line on Opus", emoji: ["✴️", "🌟", "🔆", "🎼"] },
  { id: "model-sonnet", group: "models", name: "Sonnet", says: "The mark of a chat or a queued line on Sonnet", emoji: ["🌊", "🔵", "🎵", "📜"] },
  { id: "model-fable", group: "models", name: "Fable", says: "The mark of a chat or a queued line on Fable", emoji: ["📖", "📗", "🧚", "🦊"] },
  { id: "model-haiku", group: "models", name: "Haiku", says: "The mark of a chat or a queued line on Haiku", emoji: ["🍃", "🍂", "🌱", "🎋"] },
  { id: "key-gemini", group: "keys", name: "Gemini audit", says: "The key that asks Gemini to look over the Builder", emoji: ["✨", "♊", "🔷", "💠"] },
  { id: "key-create", group: "keys", name: "Gemini create", says: "The key for Gemini's Create from research", emoji: ["📄", "🧾", "🪄", "📝"] },
  { id: "key-crosshair", group: "keys", name: "Crosshair", says: "The key that picks a part of the Builder onto a board", emoji: ["🎯", "➕", "🔍", "📍"] },
  { id: "key-markup", group: "keys", name: "Mark up", says: "The key that opens Mark up", emoji: ["✏️", "🖍️", "🖊️", "🖌️"] },
  { id: "key-notes", group: "keys", name: "Notes", says: "The key that shows your notes and what each cost", emoji: ["🗒️", "📋", "📒", "🧮"] },
  { id: "key-research", group: "keys", name: "Research", says: "The key that asks for research", emoji: ["🔬", "🔎", "📚", "🧠"] },
  { id: "key-plus", group: "keys", name: "Plus", says: "The key that opens the send screen", emoji: ["➕", "📨", "🚀", "⤴️"] },
];
/** The library slot of one of the line grid's keys (`cpanelBits.ts` GRID), or null where the key has none (Iterations has the head's). */
export const keySlot = (cell: string): SlotId | null => { const id = `key-${cell}`; return isSlot(id) ? id : null; };
/** The library slot of a model's mark, or null for a model with no mark of its own. */
export const modelSlot = (kind: string): SlotId | null => { const id = `model-${kind}`; return isSlot(id) ? id : null; };
export function isSlot(v: unknown): v is SlotId { return SLOTS.some((s) => s.id === v); }

/** One line of `public/icons/index.json`. */
export interface IndexIcon { set: string; id: string; name: string; file: string; style?: string }

export type Option =
  | { kind: "built"; id: "built"; name: string }
  | { kind: "file"; id: string; name: string; file: string; set: string }
  | { kind: "emoji"; id: string; name: string; emoji: string };

/** A slot's options: its own icon, then drawn icons (its own set first), then emoji. Ids are unique within a slot. */
export function optionsFor(slot: SlotId, index: readonly IndexIcon[]): Option[] {
  const s = SLOTS.find((x) => x.id === slot)!;
  const safe = index.filter((i) => i && typeof i.id === "string" && typeof i.file === "string" && /^\/icons\/[\w./-]+\.(svg|png|webp)$/i.test(i.file) && !i.file.includes(".."));
  const own = safe.filter((i) => i.set === slot), rest = safe.filter((i) => i.set !== slot);
  const seen = new Set<string>();
  const files: Option[] = [];
  for (const i of [...own, ...rest]) {
    const id = `file:${i.set}/${i.id}`;
    if (seen.has(id)) continue;
    seen.add(id);
    files.push({ kind: "file", id, name: i.name || i.id, file: i.file, set: i.set });
  }
  return [{ kind: "built", id: "built", name: `${s.name}, as shipped` }, ...files, ...s.emoji.map((e): Option => ({ kind: "emoji", id: `emoji:${e}`, name: e, emoji: e }))];
}

/** The six treatments every option comes in. `filter` is a CSS filter; "" leaves the icon as drawn. */
export const VARIANTS = [
  { id: "plain", name: "As drawn", filter: "" },
  { id: "bright", name: "Brighter", filter: "brightness(1.25) saturate(1.25)" },
  { id: "neon", name: "Neon glow", filter: "saturate(1.6) brightness(1.15) drop-shadow(0 0 3px rgba(120,220,255,.9))" },
  { id: "cool", name: "Cooler", filter: "hue-rotate(-45deg)" },
  { id: "warm", name: "Warmer", filter: "hue-rotate(45deg)" },
  { id: "mono", name: "One colour", filter: "grayscale(1) brightness(1.35) contrast(1.1)" },
] as const;
export type VariantId = (typeof VARIANTS)[number]["id"];
export const filterOf = (v: string | undefined) => VARIANTS.find((x) => x.id === v)?.filter ?? "";

/** What J chose for a slot: which option, in which treatment. */
export interface Choice { option: string; variant: VariantId }
export type Choices = Partial<Record<SlotId, Choice>>;
export const ICONS_KEY = "polio.icon-library.v1";

/** Reads what was kept, dropping anything that is not a choice (an older or hand-edited save never breaks an icon). */
export function readChoices(raw: string | null | undefined): Choices {
  let v: unknown;
  try { v = raw ? JSON.parse(raw) : null; } catch { return {}; }
  if (!v || typeof v !== "object") return {};
  const out: Choices = {};
  for (const [k, c] of Object.entries(v as Record<string, unknown>)) {
    if (!isSlot(k) || !c || typeof c !== "object") continue;
    const { option, variant } = c as { option?: unknown; variant?: unknown };
    if (typeof option !== "string" || !/^(built$|file:[\w-]+\/[\w-]+$|emoji:.{1,8}$)/u.test(option)) continue;
    out[k] = { option, variant: VARIANTS.some((x) => x.id === variant) ? (variant as VariantId) : "plain" };
  }
  return out;
}

/** The variation picked becomes the slot's representative; the shipped icon as drawn is no choice at all. */
export function choose(choices: Choices, slot: SlotId, option: string, variant: VariantId): Choices {
  const next: Choices = { ...choices };
  if (option === "built" && variant === "plain") delete next[slot];
  else next[slot] = { option, variant };
  return next;
}

/** What a slot draws now: the option chosen if it still exists (a round's file can be removed), else the shipped icon. */
export function shownFor(slot: SlotId, choices: Choices, index: readonly IndexIcon[]): { option: Option; variant: VariantId } {
  const all = optionsFor(slot, index);
  const c = choices[slot];
  const option = (c && all.find((o) => o.id === c.option)) || all[0]!;
  /* A chosen file not in the index yet (the index still loading) keeps the shipped icon until it is. */
  return { option, variant: c && option.id === c.option ? c.variant : "plain" };
}

/** The words that ask for a new round of a slot's icon, for the coordinator's box (the `[gemini icons]` chip leads them). */
export const roundWords = (slot: SlotId) => `a new round for the ${SLOTS.find((s) => s.id === slot)!.name} icon`;

/* ---- 🔷 BOXEDIT (J, 8 Dec 2026 17:44: "icons become EDITABLE as they should since i want vectoring stretching all of
 * the above all in one symbol editors within our current workspaces"): each icon's SHAPE, on top of its option and
 * variation. The icon stays a vector (a transform of the drawing, never a picture of it), so it stays sharp at any size. */
export interface Shape { sx: number; sy: number; rot: number; flipX: boolean; flipY: boolean }
export type Shapes = Partial<Record<SlotId, Shape>>;
export const SHAPES_KEY = "polio.icon-shapes.v1";
export const PLAIN_SHAPE: Shape = { sx: 1, sy: 1, rot: 0, flipX: false, flipY: false };
export const SHAPE_MIN = 0.3, SHAPE_MAX = 2.5;
const fin = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const stretch = (v: number) => Math.round(Math.min(SHAPE_MAX, Math.max(SHAPE_MIN, v)) * 100) / 100;
/** A turn kept between -180 and 180, snapped to whole degrees (and to 15° steps when `snap`). */
export const turn = (deg: number, snap = false) => { let d = ((deg % 360) + 540) % 360 - 180; if (snap) d = Math.round(d / 15) * 15; return Math.round(d) === -180 ? 180 : Math.round(d); };
/** A shape made sound: stretches inside their limits, a turn in degrees, flips as yes or no. */
export function shapeOf(v: unknown): Shape | null {
  if (!v || typeof v !== "object") return null;
  const s = v as Record<string, unknown>;
  if (!fin(s.sx) || !fin(s.sy) || !fin(s.rot)) return null;
  return { sx: stretch(s.sx), sy: stretch(s.sy), rot: turn(s.rot), flipX: s.flipX === true, flipY: s.flipY === true };
}
export const isPlain = (s: Shape | null | undefined) => !s || (s.sx === 1 && s.sy === 1 && s.rot === 0 && !s.flipX && !s.flipY);
export function readShapes(raw: string | null | undefined): Shapes {
  let v: unknown;
  try { v = raw ? JSON.parse(raw) : null; } catch { return {}; }
  if (!v || typeof v !== "object") return {};
  const out: Shapes = {};
  for (const [k, s] of Object.entries(v as Record<string, unknown>)) { const sh = shapeOf(s); if (isSlot(k) && sh && !isPlain(sh)) out[k] = sh; }
  return out;
}
/** The CSS transform that draws a shape ("" for the plain one). */
export function shapeTransform(s: Shape | null | undefined): string {
  if (isPlain(s)) return "";
  const t = s!;
  return [t.rot ? `rotate(${t.rot}deg)` : "", `scale(${(t.flipX ? -1 : 1) * t.sx}, ${(t.flipY ? -1 : 1) * t.sy})`].filter(Boolean).join(" ");
}
/** Where a drag on the editor's handle leaves a shape: the right edge stretches across, the bottom down, the corner both
 *  alike; `dx`/`dy` are in units of the icon's own half-size (1 = the drag went as far again as the icon is wide). */
export function pullShape(s: Shape, handle: "x" | "y" | "xy", dx: number, dy: number): Shape {
  if (handle === "x") return { ...s, sx: stretch(s.sx + dx) };
  if (handle === "y") return { ...s, sy: stretch(s.sy + dy) };
  const k = 1 + (dx + dy) / 2;
  return { ...s, sx: stretch(s.sx * k), sy: stretch(s.sy * k) };
}

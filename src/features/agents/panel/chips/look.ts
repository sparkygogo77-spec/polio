/**
 * 🏷 CHIPSNEXT (J, 12 Dec 2026: "give me iterations of all of our chips"; he rated D, the underlined word, and E, the arrow
 * tag, 8 of 10; C's bitten ticket was too busy, G's keycap too plain, F's thin lit edge a 2): every chip of the Builder
 * has one look, built from those two, in H's colours. Nine looks, all drawn in `chips.css`; a right press on a chip
 * changes it, for that kind of chip or for all of them (`ChipMenu.tsx`), and the choice is kept.
 *
 * Plain values in and out (no React, no DOM, no imports): tests/chipsnext.mjs runs it under Node.
 */
export const CHIP_KINDS = ["note", "chat", "pic", "model", "file", "ask", "research", "gem", "nano", "ui", "iter", "tag"] as const;
export type ChipKind = (typeof CHIP_KINDS)[number];

/** What J calls each kind, one and many, and its colour. */
export const CHIP_OF: Record<ChipKind, { one: string; many: string; ink: string }> = {
  note: { one: "note", many: "notes", ink: "#ffd24d" },
  chat: { one: "chat", many: "chats", ink: "#5ff0a8" },
  pic: { one: "picture", many: "pictures", ink: "#ff4d5e" },
  model: { one: "model", many: "models", ink: "#c79bff" },
  file: { one: "file", many: "files", ink: "#7cc7ff" },
  ask: { one: "question", many: "questions", ink: "#ff9f5a" },
  research: { one: "research", many: "research", ink: "#63e6ff" },
  gem: { one: "Gemini", many: "Gemini", ink: "#7aa2ff" },
  nano: { one: "Nano Banana", many: "Nano Banana", ink: "#ffe94d" },
  ui: { one: "Builder part", many: "Builder parts", ink: "#ff7be0" },
  iter: { one: "iterations", many: "iterations", ink: "#b6ff5a" },
  tag: { one: "tag", many: "tags", ink: "#a5b4ff" },
};

export const CHIP_LOOKS = [
  { key: "a", name: "Arrow, then a line", why: "Your two 8s in one: the symbol is the arrow, the word stands on the line." },
  { key: "b", name: "Block on the line", why: "The underlined word, its symbol in a solid block." },
  { key: "c", name: "Line with a point", why: "The underlined word; the line ends in an arrowhead." },
  { key: "d", name: "Marker", why: "The line grown to half the word, like a highlighter." },
  { key: "e", name: "Two-tone arrow", why: "The arrow tag with a bright symbol and a dark body, the word in white." },
  { key: "f", name: "Notched arrow", why: "The arrow tag with a notch at its tail, so two in a row link up." },
  { key: "g", name: "Line to read, arrow to do", why: "Things you point at are underlined; things that order work are arrows." },
  { key: "h", name: "Arrow on a line", why: "The arrow tag with a dark line under its word." },
  { key: "i", name: "Word, then the arrow", why: "The word on its line first; its symbol is the arrow at the end." },
  /* 🪟 SANDFACE2 (15 Dec), round chipsnext-chips-3: four of H, each with one thing from a look he scored 7 or 8. */
  { key: "j", name: "H with a notch", why: "H, with F's notch at its tail, so two in a row link up." },
  { key: "k", name: "H, dark body", why: "H's arrow and line, with E's dark body: the symbol bright, the word white on a line in its colour." },
  { key: "l", name: "H, bright line", why: "H, its line white and thicker, so the word reads like a link." },
  { key: "m", name: "H, short tip", why: "H with a shorter point and a round back: less arrow, more tag." },
  /* 🏷 ICONS3 (16 Dec), round chipsnext-chips-4: J scored M (D) best of round three and asked for more colour in its symbols. */
  { key: "n", name: "Short tip, bright symbol on a dark tile", why: "M's shape; the symbol in the chip's own colour on a dark rounded tile with a pale rim (round four: A kept, with D's tile)." },
  { key: "o", name: "Short tip, glowing symbol", why: "M's shape, deep at the back and bright along the word; the symbol white, glowing in its colour." },
  { key: "p", name: "Short tip, deep body", why: "M's shape in a deep tint of its colour; the symbol, the rim and the line under the word in the full colour." },
  { key: "q", name: "Short tip, symbol on a pale tile", why: "M's shape; the symbol on a pale tile of its colour, its lines in the deep of that colour." },
] as const;
export type ChipLook = (typeof CHIP_LOOKS)[number]["key"];
/** 🏷 ICONS3: N, M (scored 9, "D which is the best", 15 Dec 2026) with its colour in the symbol; H was live before it. */
export const CHIP_PICK: ChipLook = "n";

/** `ink` leaves notes out: a note wears its own colour, set on its number. */
export interface ChipPrefs { all: ChipLook; kind: Partial<Record<ChipKind, ChipLook>>; ink: Partial<Record<ChipKind, string>> }
export const CHIP_PREFS: ChipPrefs = { all: CHIP_PICK, kind: {}, ink: {} };

const isLook = (v: unknown): v is ChipLook => CHIP_LOOKS.some((l) => l.key === v);
const isInk = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const keep = <T,>(v: unknown, ok: (x: unknown) => x is T): Partial<Record<ChipKind, T>> => {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  return Object.fromEntries(CHIP_KINDS.flatMap((k) => (ok(o[k]) ? [[k, o[k]]] : []))) as Partial<Record<ChipKind, T>>;
};
/** What was kept, with anything unknown left out. */
export function cleanChipPrefs(v: unknown): ChipPrefs {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  return { all: isLook(o.all) ? o.all : CHIP_PICK, kind: keep(o.kind, isLook), ink: keep(o.ink, isInk) };
}

/** One look for one kind, or (no kind) for every chip, which lets go of what single kinds had. */
export const withLook = (p: ChipPrefs, look: ChipLook, kind?: ChipKind): ChipPrefs => (kind ? { ...p, kind: { ...p.kind, [kind]: look } } : { ...p, all: look, kind: {} });
/** A kind's colour; "" is its own again. */
export function withInk(p: ChipPrefs, kind: ChipKind, ink: string): ChipPrefs {
  const { [kind]: _was, ...rest } = p.ink;
  return { ...p, ink: isInk(ink) ? { ...rest, [kind]: ink } : rest };
}
export const lookOf = (p: ChipPrefs, kind: ChipKind): ChipLook => p.kind[kind] ?? p.all;
export const inkOf = (p: ChipPrefs, kind: ChipKind): string => p.ink[kind] ?? CHIP_OF[kind].ink;

/** Chips that order work (they point at what follows), for look G. */
const DOES: readonly ChipKind[] = ["model", "research", "gem", "nano", "iter"];
/** The drawing a look uses for a kind: G is two drawings, the rest are their own. */
export const drawnAs = (look: ChipLook, kind: ChipKind): string => (look === "g" ? (DOES.includes(kind) ? "g2" : "g1") : look);

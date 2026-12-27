/**
 * 🧲 SHIFT: THE EDIT LIST, AND THE PRESS IT BECOMES (J, 2026-11-16: "the more I can actively swap around the more
 * changes i can make at once so being able to drag and drop all the things im drawing over is important").
 *
 * Every stroke, area and move in Mark up is one numbered edit. Each is described against one frozen "before" (the
 * screen as it was when Mark up opened; Mark up never changes the board), so no edit's words change when another
 * is done. Dependence is only the explicit "after #n" marks, plus the list order. The form is written up, with
 * three sample sends read as a chat would, in handovers/open/markup3-format.md.
 *
 * Nothing of the page is in here, so a check can run it on its own.
 */
import type { Box, Pt } from "./geometry";
import type { Registered, Shape } from "./register";
import type { EdgeKind, Line, Look, LookKey } from "./looks";
import { createWords } from "./create";
import { batchWords, buildsOn, type Row } from "../editbatch/batch";

export type Relation = "before" | "after" | "inside";
/** A part as the press names it: what `register.ts` read, plus where it sat among the parts beside it. */
/** 🧮 EDITBATCH: `row`: the parts beside it as they stood (in a landing: the parts where it lands), so the edits can be played one after another. */
export type Part = Registered & { place?: string; row?: Row };
/**
 * 🧰 MBAR (J's send of 17 Nov, 5:19 pm: three drops at the far left of the top bar all read "at its end"): a drop
 * inside a part that holds parts also says where among them it fell: before or after the part nearest the pointer.
 */
export type Spot = { relation: "before" | "after"; of: string; ofName: string; edge?: "start" | "end" };
export type Landing = { relation: Relation; of: string; ofName?: string; words: string; beside?: Spot; row?: Row };

/**
 * 🖍️ PICKMARK (J, 26 Nov: "the edits moves deletes i make on the interface screen itself should be 1 to 1 and
 * represented in the terminal like a markup"): an edit made on the board itself (not drawn in Mark up) is a line too.
 * `said` is its whole words (what changed, and which chat and question it reaches); `board` says it came from the
 * board ("line": one part's change, `boardOf` its part; "saved": Save changes' one line with the one picture).
 */
type Base = { id: number; note: string; after: number[]; said?: string; shots?: { mime: string; data: string }[]; board?: "line" | "saved"; boardOf?: string; model?: "blend" | "glb" };
export type StrokeEdit = Base & { kind: "stroke"; shape: Shape; points: Pt[]; elements: Registered[]; near: Registered[] };
export type AreaEdit = Base & { kind: "area"; box: Box; elements: Registered[] };
/** ✏️ MARKCREATE: a space for a new item: a rectangle J dragged out, its colour, and the ink he drew inside it (screen points). */
export type CreateEdit = Base & { kind: "create"; box: Box; fill: string; ink: Pt[][]; elements: Registered[] };
export type MoveEdit = Base & { kind: "move"; target: Part; from: Box; drop: Box; landing: Landing };
export type SwapEdit = Base & { kind: "swap"; target: Part; other: Part; from: Box; drop: Box };
/** 💭 BUBBLE: words renamed in place in Mark up (the page itself is unchanged): "Change 'X' to 'Y'". */
export type RenameEdit = Base & { kind: "rename"; target: Part; from: string; to: string; box: Box };
/**
 * 🖍️ MARKUP4 (J, 17 Nov: "move a button somewhere better on the page, remove options or reformat the way they look for
 * the data"): ⧉ Copy look ("Make B look like A", A's look read from the page), ✕ Remove (the part greyed and crossed
 * out in Mark up only), Reshape (a short pick), and a line on a part's edge (🔍 Edges: remove, soften or a note).
 */
export type LookEdit = Base & { kind: "look"; target: Part; source: Part; from: Box; box: Box; look: Look };
export type RemoveEdit = Base & { kind: "remove"; target: Part; box: Box };
export const RESHAPES = ["list", "table", "cards", "one row", "smaller", "bigger", "note"] as const;
export type Reshape = (typeof RESHAPES)[number];
export type ReshapeEdit = Base & { kind: "reshape"; target: Part; box: Box; shape: Reshape };
export const EDGE_ACTIONS = ["remove", "soften", "note"] as const;
export type EdgeAction = (typeof EDGE_ACTIONS)[number];
export type EdgeEdit = Base & { kind: "edge"; target: Part; box: Box; line: Line; action: EdgeAction };
export type Edit = StrokeEdit | AreaEdit | CreateEdit | MoveEdit | SwapEdit | RenameEdit | LookEdit | RemoveEdit | ReshapeEdit | EdgeEdit;
/** The kinds that name one part and stand on its box (a rename and MARKUP4's four). */
export type PartEdit = RenameEdit | LookEdit | RemoveEdit | ReshapeEdit | EdgeEdit;
export const isPartEdit = (e: Edit): e is PartEdit => e.kind === "rename" || e.kind === "look" || e.kind === "remove" || e.kind === "reshape" || e.kind === "edge";

/** What J put on `lines` himself, for the one line that takes their place: every note (one under the other) and every picture. */
export function carried(lines: readonly Pick<Edit, "note" | "shots">[]): { note: string; shots?: NonNullable<Edit["shots"]> } {
  const shots = lines.flatMap((e) => e.shots ?? []);
  return { note: lines.map((e) => e.note).filter((n) => n.trim()).join("\n"), ...(shots.length ? { shots } : {}) };
}

/* ---------------------------------------------------------------- 🖍️ MARKUP4: the plain words for a look and a line */
const LOOK_ORDER: LookKey[] = ["colours", "border", "corners", "shadow", "font", "spacing"];
export const LOOK_WORDS: Record<LookKey, string> = { colours: "colours", border: "border", corners: "corner radius", shadow: "shadow", font: "font", spacing: "spacing" };
/** The look as one line: "colours #fff on #123; border 1px solid …; …". */
export const lookWords = (l: Partial<Look>) => LOOK_ORDER.filter((k) => l[k]).map((k) => `${LOOK_WORDS[k]} ${l[k]}`).join("; ");
/** The words J reads for each kind of line. */
export const EDGE_WORDS: Record<EdgeKind, string> = {
  border: "border", outline: "outline", shadow: "shadow", "inner highlight": "inner highlight", "inner shadow": "inner shadow",
  "gradient rim": "gradient rim", "picture rim": "picture rim", divider: "divider", "thin part": "separate thin part",
};
/** The plain line J reads: "inner highlight, top (box-shadow: inset 0 1px 0 …)". */
export const lineWords = (l: Pick<Line, "kind" | "side" | "layer">) => `${EDGE_WORDS[l.kind]}${l.side === "all" ? ", all round" : `, ${l.side}`}${l.layer === "::before" || l.layer === "::after" ? ` (its ${l.layer} layer)` : l.layer === "overlay" ? " (a layer laid over it)" : ""}`;

const clip = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
/** A rename in words: what J reads in the list, and what the chat reads first. */
export const renameWords = (e: Pick<RenameEdit, "from" | "to">) => `Change '${clip(e.from)}' to '${clip(e.to)}'`;
/** Reshape's pick in words: "as a list", "smaller". */
export const reshapeWords = (s: Reshape) => (s === "smaller" || s === "bigger" ? s : s === "note" ? "(see the note)" : s === "one row" ? "as one row" : `as ${s === "list" || s === "table" ? "a " : ""}${s}`);
/** An edge edit's verb: "Remove the inner highlight on …", "Soften the border on …", "Change the shadow on …". */
export const edgeVerb = (a: EdgeAction) => (a === "remove" ? "Remove" : a === "soften" ? "Soften" : "Change");
export const edgeSay = (e: Pick<EdgeEdit, "line" | "action">, part: string) => `${edgeVerb(e.action)} the ${EDGE_WORDS[e.line.kind]}${e.line.side === "all" ? "" : ` (${e.line.side} edge)`}${e.line.layer === "::before" || e.line.layer === "::after" ? ` on its ${e.line.layer} layer` : e.line.layer === "overlay" ? " on the layer laid over" : ""} on ${part}`;

/* ---------------------------------------------------------------- where a drop lands */

/**
 * What a drop on part T means, from where on T it falls. `frac` is how far along T the pointer is, on the way the
 * parts beside T run (down a column, or across a row): the first quarter is before T, the last quarter after it.
 * In the middle: a part that holds other parts takes it inside ("inside Footer"), unless both hold parts and sit
 * side by side (two cards, two sections: those trade places); any other part trades places with it ("drop it right
 * on another part = swap").
 */
export function landingOf(frac: number, o: { sameParent: boolean; holdsParts: boolean; movingHolds?: boolean }): Relation | "swap" {
  if (frac < 0.25) return "before";
  if (frac > 0.75) return "after";
  return o.holdsParts && !(o.sameParent && o.movingHolds) ? "inside" : "swap";
}

/** A part's name for J and for a chat: its name, else its words, else what it is. */
export function nameOf(p: Pick<Registered, "name" | "text" | "attr" | "tag" | "nodeId">): string {
  const n = p.name || p.text || p.attr || p.nodeId || p.tag;
  return n.length > 40 ? `${n.slice(0, 39)}…` : n;
}

/** Where a part sits among the parts beside it, in words: "row 2 of 5 in "Main"", or "on the page" at the top. */
export function placeWords(index: number, count: number, parent?: string, across = false): string {
  return `${across ? "column" : "row"} ${index + 1} of ${count}${parent ? ` in "${parent}"` : " on the page"}`;
}

export function landingWords(relation: Relation, ofName: string, spot?: Spot | null): string {
  if (relation !== "inside") return `${relation} "${ofName}"`;
  /* Nothing in it to be beside: inside it is all there is to say. */
  if (!spot) return `inside "${ofName}" (at its end)`;
  return `inside "${ofName}", ${spot.relation} "${spot.ofName}"${spot.edge ? ` (at its ${spot.edge})` : ""}`;
}

/* ---------------------------------------------------------------- the list */

/** The list with one row taken from `from` and put at `to`. */
export function reorder<T>(list: readonly T[], from: number, to: number): T[] {
  const out = [...list];
  if (from < 0 || from >= out.length) return out;
  const [x] = out.splice(from, 1);
  out.splice(Math.max(0, Math.min(out.length, to)), 0, x!);
  return out;
}

/** Whether edit `id` waits on `dep`, directly or through others. */
function waitsOn(edits: readonly Pick<Edit, "id" | "after">[], id: number, dep: number, seen = new Set<number>()): boolean {
  if (id === dep) return true;
  if (seen.has(id)) return false;
  seen.add(id);
  const e = edits.find((x) => x.id === id);
  return !!e && e.after.some((a) => waitsOn(edits, a, dep, seen));
}

/** Whether `id` may be marked after `dep`: not itself, and not something that already waits on `id` (no loops). */
export const canAfter = (edits: readonly Pick<Edit, "id" | "after">[], id: number, dep: number) => id !== dep && !waitsOn(edits, dep, id);

/** The list with `id`'s "after dep" mark switched on or off; a mark that would make a loop is refused. */
export function toggleAfter<T extends Pick<Edit, "id" | "after">>(edits: readonly T[], id: number, dep: number): T[] {
  return edits.map((e) => {
    if (e.id !== id) return e;
    if (e.after.includes(dep)) return { ...e, after: e.after.filter((a) => a !== dep) };
    return canAfter(edits, id, dep) ? { ...e, after: [...e.after, dep] } : e;
  });
}

/** The list without `id`, and no mark left pointing at it. */
export function without<T extends Pick<Edit, "id" | "after">>(edits: readonly T[], id: number): T[] {
  return edits.filter((e) => e.id !== id).map((e) => (e.after.includes(id) ? { ...e, after: e.after.filter((a) => a !== id) } : e));
}

/** The order to do the edits in: the list order, each edit moved down past what it waits for (stable). Indexes into the list. */
export function doOrder(edits: readonly Pick<Edit, "id" | "after">[]): number[] {
  const done = new Set<number>(), out: number[] = [];
  while (out.length < edits.length) {
    const i = edits.findIndex((e, j) => !out.includes(j) && e.after.every((a) => done.has(a) || !edits.some((x) => x.id === a)));
    /* A loop cannot be marked (`canAfter`); should one arrive anyway, the rest go in list order. */
    const k = i >= 0 ? i : edits.findIndex((_, j) => !out.includes(j));
    out.push(k); done.add(edits[k]!.id);
  }
  return out;
}

/* ---------------------------------------------------------------- words */

const listNames = (els: readonly Registered[], max = 3) => {
  const names = els.map(nameOf).filter(Boolean);
  if (!names.length) return "";
  const first = names.slice(0, max).map((n) => `"${n}"`).join(", ");
  return names.length > max ? `${first} +${names.length - max}` : first;
};
const partSay = (p: Part) => `"${nameOf(p)}"${p.place ? ` (${p.place})` : ""}`;

/** The edit's words without its number: what a chat reads first. `nOf` turns an edit id into its number in the list; `inArea` the area a stroke sits in. */
export function editWords(e: Edit, nOf: (id: number) => number, inArea?: number, edits?: readonly Edit[]): string {
  let s: string;
  if (e.said) s = e.said;
  else if (e.kind === "move") s = `Move ${partSay(e.target)} to ${e.landing.words}`;
  else if (e.kind === "swap") s = `Swap ${partSay(e.target)} with ${partSay(e.other)}`;
  else if (e.kind === "rename") s = `${renameWords(e)} in ${partSay(e.target)}`;
  else if (e.kind === "look") s = `Make ${partSay(e.target)} look like ${partSay(e.source)}: ${lookWords(e.look)}`;
  else if (e.kind === "remove") s = `Remove ${partSay(e.target)}`;
  else if (e.kind === "reshape") s = e.shape === "smaller" || e.shape === "bigger" ? `Make ${partSay(e.target)} ${e.shape}` : `Reshape ${partSay(e.target)} ${reshapeWords(e.shape)}`;
  else if (e.kind === "edge") s = `${edgeSay(e, partSay(e.target))} (${e.line.css})`;
  else if (e.kind === "create") s = createWords(e, listNames(e.elements, 2));
  else if (e.kind === "area") s = `Area over ${listNames(e.elements) || "empty board"} (${Math.round(e.box.w)} × ${Math.round(e.box.h)} on screen)`;
  else {
    /* 🧰 MBAR: a circle with nothing inside it names what it was drawn on ("under"), and what is beside it there. */
    const on = e.shape === "circle" && e.elements.length > 0 && e.elements.every((x) => x.how === "under");
    const how = e.shape === "circle" ? (on ? "Circle on" : "Circle round") : e.shape === "arrow" ? "Arrow at" : "Line across";
    const what = on ? `${listNames(e.elements)}${e.near.length ? `, near ${listNames(e.near, 2)}` : ""}`
      : listNames(e.elements) || (e.near.length ? `empty board near ${listNames(e.near, 2)}` : "nothing named");
    s = `${how} ${what}${inArea ? ` in area #${inArea}` : ""}`;
  }
  if (e.note.trim()) s += `: "${e.note.trim()}"`;
  const linked = edits ? nextOf(e, edits) : undefined;
  if (linked !== undefined && nOf(linked) > 0) s += ` → goes with #${nOf(linked)}`;
  const after = e.after.map(nOf).filter((n) => n > 0).sort((a, b) => a - b);
  if (after.length) s += ` — after ${after.map((n) => `#${n}`).join(", ")}`;
  return s;
}

/**
 * 🪟 BEZEL (J, 23 Nov: "referring to the next line im going to draw is sufficient for now"): a note with `^` or the
 * words "next line" in it points at the next mark J draws: the first edit made after it (by id, so the order of the
 * list does not change it). Nothing smarter yet.
 */
export const wantsNext = (note: string) => /\^|\bnext (line|mark)\b/i.test(note);
export function nextOf(e: Pick<Edit, "id" | "note">, edits: readonly Pick<Edit, "id">[]): number | undefined {
  if (!wantsNext(e.note)) return undefined;
  const later = edits.filter((x) => x.id > e.id).sort((a, b) => a.id - b.id)[0];
  return later?.id;
}
/** The kind of mark in one word, as the prompt shows it: "1 (circle): …". */
export function markWord(e: Edit): string {
  return e.kind === "stroke" ? e.shape : e.kind;
}

/** A few words for J's list row. */
export function rowWords(e: Edit): string {
  if (e.said) return e.said.split(/\n/)[0]!;
  if (e.kind === "move") return `Move "${nameOf(e.target)}" ${e.landing.words}`;
  if (e.kind === "swap") return `Swap "${nameOf(e.target)}" ↔ "${nameOf(e.other)}"`;
  if (e.kind === "area") return `Area: ${listNames(e.elements, 2) || "empty board"}`;
  if (e.kind === "create") return `New item here (${Math.round(e.box.w)} × ${Math.round(e.box.h)})${e.ink.length ? `, ${e.ink.length} drawn` : ""}`;
  if (e.kind === "rename") return renameWords(e);
  if (e.kind === "look") return `Make "${nameOf(e.target)}" look like "${nameOf(e.source)}"`;
  if (e.kind === "remove") return `Remove "${nameOf(e.target)}"${e.target.place ? ` (${e.target.place})` : ""}`;
  if (e.kind === "reshape") return e.shape === "smaller" || e.shape === "bigger" ? `Make "${nameOf(e.target)}" ${e.shape}` : `Reshape "${nameOf(e.target)}" ${reshapeWords(e.shape)}`;
  if (e.kind === "edge") return edgeSay(e, `"${nameOf(e.target)}"`);
  const how = e.shape === "circle" ? "Circle" : e.shape === "arrow" ? "Arrow" : "Line";
  if (e.shape === "circle" && e.elements.length && e.elements.every((x) => x.how === "under")) return `Circle on ${listNames(e.elements, 1)}${e.near.length ? `, near ${listNames(e.near, 1)}` : ""}`;
  return `${how}: ${listNames(e.elements, 2) || (e.near.length ? `near ${listNames(e.near, 1)}` : "nothing named")}`;
}

/** The box an edit takes on screen. */
export function boxOfEdit(e: Edit): Box {
  if (e.kind === "area" || e.kind === "create" || isPartEdit(e)) return e.box;
  if (e.kind === "move" || e.kind === "swap") return e.from;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of e.points) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** The area (by id) a stroke lies inside: most of its box within the area's box. The smallest such area. */
export function areaHolding(e: Edit, edits: readonly Edit[]): AreaEdit | undefined {
  if (e.kind !== "stroke") return undefined;
  const b = boxOfEdit(e);
  const within = (a: Box) => {
    const w = Math.min(b.x + b.w, a.x + a.w) - Math.max(b.x, a.x), h = Math.min(b.y + b.h, a.y + a.h) - Math.max(b.y, a.y);
    return w >= 0 && h >= 0 && (w * h) / Math.max(1, b.w * b.h) >= 0.6 && (b.w > 0 || b.h > 0);
  };
  return edits.filter((a): a is AreaEdit => a.kind === "area" && within(a.box)).sort((a, c) => a.box.w * a.box.h - c.box.w * c.box.h)[0];
}

/**
 * The press's summary: one line per edit, then the order to do them in. 🖍️ MARKUP4 Part 6 (J, 25 Nov: "just make sure
 * subsequent lines/changes are numbered consecutively"): `first` is the number the first edit wears (the running
 * count kept in `kept.ts`), so a mark after edit 12 is 13 in J's list and in the words the chat reads.
 */
export function summaryOf(edits: readonly Edit[], first = 1): string {
  const nOf = (id: number) => { const i = edits.findIndex((e) => e.id === id); return i < 0 ? 0 : i + first; };
  const wordsOf = (e: Edit) => editWords(e, nOf, (() => { const a = areaHolding(e, edits); return a ? nOf(a.id) : undefined; })(), edits);
  /* 🧮 EDITBATCH: edits that build on each other go as steps, each with how the parts stand after it. */
  if (buildsOn(edits)) return batchWords(edits, wordsOf, nOf);
  const lines = edits.map((e, i) => `${i + first}. ${wordsOf(e)}`);
  const order = doOrder(edits).map((i) => i + first);
  const listed = order.every((n, i) => n === i + first);
  lines.push(`Order: ${listed ? "as listed." : `${order.join(" → ")}.`}`);
  return lines.join("\n");
}

const r1 = (v: number) => Math.round(v * 10) / 10;
const rbox = (b: Box): Box => ({ x: r1(b.x), y: r1(b.y), w: r1(b.w), h: r1(b.h) });

/**
 * The edits as the press carries them, pictures left out (the layer adds them). `toPageBox` turns a box on screen
 * into the board page's own units (or nothing, off the board).
 */
/* `n`, `after`, `in` and `next` stay 1 to the count (the Helper checks them so); `shown` and the words wear J's running numbers. */
export function pressEdits(edits: readonly Edit[], toPageBox: (b: Box) => Box | undefined = () => undefined, first = 1) {
  const nOf = (id: number) => edits.findIndex((e) => e.id === id) + 1;
  const shownOf = (id: number) => { const i = edits.findIndex((e) => e.id === id); return i < 0 ? 0 : i + first; };
  return edits.map((e, i) => {
    const area = areaHolding(e, edits);
    const box = rbox(boxOfEdit(e));
    const pageBox = toPageBox(box);
    const row: Record<string, unknown> = {
      n: i + 1, ...(first !== 1 ? { shown: i + first } : {}), kind: e.kind, words: editWords(e, shownOf, area ? shownOf(area.id) : undefined, edits),
      targets: e.kind === "look" ? [e.target, e.source] : e.kind === "move" || isPartEdit(e) ? [e.target] : e.kind === "swap" ? [e.target, e.other] : e.kind === "stroke" && !e.elements.length ? e.near : e.kind === "stroke" && e.elements.every((x) => x.how === "under") ? [...e.elements, ...e.near] : e.elements,
      box, ...(pageBox ? { pageBox } : {}),
      after: e.after.map(nOf).filter((n) => n > 0).sort((a, b) => a - b),
      ...(e.note.trim() ? { note: e.note.trim() } : {}),
    };
    const linked = nextOf(e, edits);
    if (linked !== undefined && nOf(linked) > 0) row.next = nOf(linked);
    if (e.kind === "move") { row.landing = e.landing; row.drop = rbox(e.drop); }
    if (e.kind === "swap") row.drop = rbox(e.drop);
    if (e.kind === "rename") { row.from = e.from; row.to = e.to; }
    if (e.kind === "look") { row.look = e.look; row.from = rbox(e.from); }
    if (e.kind === "reshape") row.shape = e.shape;
    if (e.kind === "edge") { row.line = { kind: e.line.kind, side: e.line.side, css: e.line.css, box: rbox(e.line.box), ...(e.line.layer ? { layer: e.line.layer } : {}) }; row.action = e.action; }
    if (e.kind === "stroke") { row.shape = e.shape; row.points = e.points; if (area) row.in = nOf(area.id); }
    if (e.kind === "create") { row.fill = e.fill; row.ink = e.ink; }
    return row;
  });
}

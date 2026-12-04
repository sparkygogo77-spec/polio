/**
 * 🎒 LOADOUT: the "create a class" menu as a reusable pattern: data and state, no React and no imports.
 * A catalogue says which sockets a class has and what can go in each; the state walks
 * slot → socket → item → attachments, and every change returns a new state.
 */
export const SLOT_COUNT = 5;
export const MAX_ATTACH = 3;
export const NAME_MAX = 18;

export interface Part { id: string; name: string }
export interface Item {
  id: string;
  name: string;
  kind: string;
  stats: Record<string, number>;
  attachments?: (Part & { stats?: Record<string, number> })[];
}
/** One place in a class to fill ("Gear 2"); sockets of one kind share an item list. */
export interface Socket { id: string; label: string; kind: string }
export interface Catalogue { sockets: Socket[]; items: Item[] }

export interface Pick_ { item: string; attachments: string[] }
export interface ClassSlot { name: string; picks: Record<string, Pick_> }
export type Level = "slots" | "sockets" | "items" | "attach";
export interface MenuState {
  classes: ClassSlot[];
  slot: number;
  level: Level;
  socket: number;
  cursor: number;
  /** Why the last press did nothing, said to the player. */
  note: string;
}

export const itemsFor = (cat: Catalogue, kind: string) => cat.items.filter((i) => i.kind === kind);
export const findItem = (cat: Catalogue, id: string | undefined) => cat.items.find((i) => i.id === id);

/** A new class takes the first item of each kind, a second socket of that kind the next one. */
function freshClass(cat: Catalogue, n: number): ClassSlot {
  const used: Record<string, number> = {};
  const picks: Record<string, Pick_> = {};
  for (const s of cat.sockets) {
    const list = itemsFor(cat, s.kind);
    const at = used[s.kind] ?? 0;
    used[s.kind] = at + 1;
    if (list.length) picks[s.id] = { item: list[at % list.length]!.id, attachments: [] };
  }
  return { name: `Class ${n + 1}`, picks };
}

export function initMenu(cat: Catalogue): MenuState {
  return { classes: Array.from({ length: SLOT_COUNT }, (_, n) => freshClass(cat, n)), slot: 0, level: "slots", socket: 0, cursor: 0, note: "" };
}

const currentPick = (cat: Catalogue, s: MenuState) => s.classes[s.slot]!.picks[cat.sockets[s.socket]!.id];
const currentItem = (cat: Catalogue, s: MenuState) => findItem(cat, currentPick(cat, s)?.item);

/** How many rows the cursor can stand on at this level. */
export function rowCount(cat: Catalogue, s: MenuState): number {
  if (s.level === "slots") return SLOT_COUNT;
  if (s.level === "sockets") return cat.sockets.length;
  if (s.level === "items") return itemsFor(cat, cat.sockets[s.socket]!.kind).length;
  return currentItem(cat, s)?.attachments?.length ?? 0;
}

export function point(cat: Catalogue, s: MenuState, at: number): MenuState {
  const n = rowCount(cat, s);
  if (!n) return s;
  const cursor = Math.max(0, Math.min(n - 1, at));
  const slot = s.level === "slots" ? cursor : s.slot;
  return cursor === s.cursor && slot === s.slot ? s : { ...s, cursor, slot, note: "" };
}

/** Up and down wrap round. */
export function move(cat: Catalogue, s: MenuState, by: number): MenuState {
  const n = rowCount(cat, s);
  return n ? point(cat, s, (s.cursor + by + n) % n) : s;
}

/** Tab and the number keys: change class from anywhere, back at its sockets (or the slot list). */
export function jumpSlot(s: MenuState, slot: number): MenuState {
  const to = ((slot % SLOT_COUNT) + SLOT_COUNT) % SLOT_COUNT;
  const level = s.level === "slots" ? "slots" : "sockets";
  return { ...s, slot: to, level, cursor: level === "slots" ? to : s.socket, note: "" };
}

function withPick(cat: Catalogue, s: MenuState, pick: Pick_): ClassSlot[] {
  const id = cat.sockets[s.socket]!.id;
  return s.classes.map((c, n) => (n === s.slot ? { ...c, picks: { ...c.picks, [id]: pick } } : c));
}

/**
 * Choosing an item. Two sockets of one kind never hold the same item: the other one takes what this
 * socket had (a swap), so a pick is never refused.
 */
function choose(cat: Catalogue, s: MenuState, item: Item): ClassSlot[] {
  const socket = cat.sockets[s.socket]!;
  const old = currentPick(cat, s);
  if (old?.item === item.id) return s.classes;
  const picks = { ...s.classes[s.slot]!.picks };
  const twin = cat.sockets.find((o) => o.id !== socket.id && o.kind === socket.kind && picks[o.id]?.item === item.id);
  const next = twin ? picks[twin.id]! : { item: item.id, attachments: [] };
  if (twin && old) picks[twin.id] = old;
  picks[socket.id] = next;
  return s.classes.map((c, n) => (n === s.slot ? { ...c, picks } : c));
}

export function enter(cat: Catalogue, s: MenuState): MenuState {
  if (s.level === "slots") return { ...s, level: "sockets", slot: s.cursor, cursor: 0, note: "" };
  if (s.level === "sockets") {
    const list = itemsFor(cat, cat.sockets[s.cursor]!.kind);
    const next = { ...s, level: "items" as const, socket: s.cursor, note: "" };
    return { ...next, cursor: Math.max(0, list.findIndex((i) => i.id === currentPick(cat, next)?.item)) };
  }
  if (s.level === "items") {
    const item = itemsFor(cat, cat.sockets[s.socket]!.kind)[s.cursor];
    if (!item) return s;
    const classes = choose(cat, s, item);
    return item.attachments?.length
      ? { ...s, classes, level: "attach", cursor: 0, note: "" }
      : { ...s, classes, level: "sockets", cursor: s.socket, note: "" };
  }
  const part = currentItem(cat, s)?.attachments?.[s.cursor];
  const pick = currentPick(cat, s);
  if (!part || !pick) return s;
  const on = pick.attachments.includes(part.id);
  if (!on && pick.attachments.length >= MAX_ATTACH) return { ...s, note: `${MAX_ATTACH} attachments at most. Take one off first.` };
  const attachments = on ? pick.attachments.filter((a) => a !== part.id) : [...pick.attachments, part.id];
  return { ...s, classes: withPick(cat, s, { ...pick, attachments }), note: "" };
}

export function back(cat: Catalogue, s: MenuState): MenuState {
  if (s.level === "slots") return s;
  if (s.level === "sockets") return { ...s, level: "slots", cursor: s.slot, note: "" };
  if (s.level === "items") return { ...s, level: "sockets", cursor: s.socket, note: "" };
  const list = itemsFor(cat, cat.sockets[s.socket]!.kind);
  return { ...s, level: "items", cursor: Math.max(0, list.findIndex((i) => i.id === currentPick(cat, s)?.item)), note: "" };
}

export function rename(s: MenuState, slot: number, name: string): MenuState {
  const clean = name.trim().slice(0, NAME_MAX) || `Class ${slot + 1}`;
  return { ...s, classes: s.classes.map((c, n) => (n === slot ? { ...c, name: clean } : c)) };
}

/** Breadcrumb: the words from the class down to where the cursor is. */
export function crumbs(cat: Catalogue, s: MenuState): { level: Level; label: string }[] {
  const out: { level: Level; label: string }[] = [{ level: "slots", label: "Classes" }];
  if (s.level !== "slots") out.push({ level: "sockets", label: s.classes[s.slot]!.name });
  if (s.level === "items" || s.level === "attach") out.push({ level: "items", label: cat.sockets[s.socket]!.label });
  if (s.level === "attach") out.push({ level: "attach", label: currentItem(cat, s)?.name ?? "" });
  return out;
}

/** Step back until the menu stands at that breadcrumb. */
export function backTo(cat: Catalogue, s: MenuState, level: Level): MenuState {
  let next = s;
  while (next.level !== level && next.level !== "slots") next = back(cat, next);
  return next;
}

/** What belongs on the bench: the item under the cursor, else what the socket (or class) holds. */
export function preview(cat: Catalogue, s: MenuState): { item: Item; attachments: string[] } | null {
  const picks = s.classes[s.slot]!.picks;
  let item: Item | undefined;
  if (s.level === "items") item = itemsFor(cat, cat.sockets[s.socket]!.kind)[s.cursor];
  else {
    const at = s.level === "sockets" ? s.cursor : s.level === "attach" ? s.socket : 0;
    item = findItem(cat, picks[cat.sockets[at]!.id]?.item);
  }
  if (!item) return null;
  const pick = Object.values(picks).find((p) => p.item === item.id);
  return { item, attachments: pick?.attachments ?? [] };
}

/** An item's bars with its attachments added, each kept within 0 to 10. */
export function stats(item: Item, attachments: string[]): Record<string, number> {
  const out = { ...item.stats };
  for (const part of item.attachments ?? []) {
    if (!attachments.includes(part.id)) continue;
    for (const [k, v] of Object.entries(part.stats ?? {})) out[k] = Math.max(0, Math.min(10, (out[k] ?? 0) + v));
  }
  return out;
}

export function serialise(s: MenuState): string {
  return JSON.stringify({ v: 1, slot: s.slot, classes: s.classes });
}

/** A saved selection read back; anything the catalogue no longer has falls back to a fresh class's pick. */
export function restore(cat: Catalogue, text: string | null | undefined): MenuState {
  const fresh = initMenu(cat);
  let data: { v?: number; slot?: number; classes?: Partial<ClassSlot>[] };
  try { data = JSON.parse(text ?? ""); } catch { return fresh; }
  if (data?.v !== 1 || !Array.isArray(data.classes)) return fresh;
  const classes = fresh.classes.map((base, n) => {
    const saved = data.classes![n];
    if (!saved) return base;
    const picks = { ...base.picks };
    for (const socket of cat.sockets) {
      const p = saved.picks?.[socket.id];
      const item = findItem(cat, p?.item);
      if (!item || item.kind !== socket.kind) continue;
      const known = (item.attachments ?? []).map((a) => a.id);
      const attachments = Array.isArray(p!.attachments) ? [...new Set(p!.attachments.filter((a) => known.includes(a)))] : [];
      picks[socket.id] = { item: item.id, attachments: attachments.slice(0, MAX_ATTACH) };
    }
    return { name: typeof saved.name === "string" && saved.name.trim() ? saved.name.trim().slice(0, NAME_MAX) : base.name, picks };
  });
  const slot = Number.isInteger(data.slot) && data.slot! >= 0 && data.slot! < SLOT_COUNT ? data.slot! : 0;
  return { ...fresh, classes, slot, cursor: slot };
}

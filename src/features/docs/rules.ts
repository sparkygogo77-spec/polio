/** 📄 DOCOPEN: which opened documents are kept. Import-free, so node runs it in tests/docopen.mjs. */
export interface KeptDoc { file: string; folder: string; text: string; edited: boolean; at: number }
export const READ_KEPT = 30;

/** Every document J changed, and the newest `READ_KEPT` he only read. */
export function keptDocs(docs: Readonly<Record<string, KeptDoc>>): Record<string, KeptDoc> {
  const read = Object.entries(docs).filter(([, d]) => !d.edited).sort((a, b) => b[1].at - a[1].at).slice(READ_KEPT).map(([id]) => id);
  return Object.fromEntries(Object.entries(docs).filter(([id]) => !read.includes(id)));
}

/** Where the preview card stands: beside the key, as wide as the workspace allows, opening upward to the workspace's top. */
export interface Room { left: number; top: number; width: number; height: number }
export interface CardSpot { left: number; width: number; roof: number; keyBottom: number }
export const CARD_WIDE = 920, CARD_LEAST = 460;
export function cardSpot(key: { left: number; right: number; bottom: number }, room: Room): CardSpot {
  const start = room.left + 10, end = room.left + room.width - 12;
  const base = { roof: room.top + 10, keyBottom: key.bottom };
  /* The panel stands at the right of the workspace: the card stands against it. */
  if (key.left >= room.left + room.width) { const width = Math.min(CARD_WIDE, end - start); return { ...base, left: end - width, width }; }
  /* The panel stands at the left, or the key is in the workspace itself: right of it, with room to read. */
  const left = Math.max(start, Math.min(key.left < room.left ? start : key.right + 10, end - CARD_LEAST));
  return { ...base, left, width: Math.min(CARD_WIDE, end - left) };
}
/** A long document starts at the top; a short one ends level with its key, so the pointer reaches it. */
export const cardTop = (spot: CardSpot, height: number, windowHeight: number) => Math.max(spot.roof, Math.min(spot.keyBottom + 40 - height, windowHeight - height - 8));

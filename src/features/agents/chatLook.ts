/**
 * 🎨 CHATLOOK (J, 29 Nov 2026: "each chat has a unique color and icon"). Import-free, so `tests/chatlook-*.mjs` run it
 * straight under node.
 *
 *  - `iconOf`: the chat's own emoji, always drawn as a colour emoji. Some (🕷 spider, 🕸 web, ☂, ✈ …) are text
 *    glyphs unless asked otherwise, and came out as a white glyph on the white chip: J's "blank white square".
 *  - `chatColours`: one colour per chat, its own: the row's `colour` when it has one, else a pick from `CHAT_PALETTE`
 *    by its code word, so a chat keeps its colour from read to read. Two chats in one column never share one while
 *    the palette has room: the older keeps its pick, the newer takes the next free one.
 */

/** Twelve colours far apart on the wheel, each bright enough on the panel's dark ground. */
export const CHAT_PALETTE = [
  "#ff6b6b", "#ffa94d", "#ffd43b", "#a9e34b", "#38d9a9", "#3bc9db",
  "#4dabf7", "#748ffc", "#9775fa", "#da77f2", "#f783ac", "#e8c39e",
] as const;

const HEX = /^#[0-9a-f]{6}$/i;

/** A stable small number for a word (FNV-1a). */
export function hashOf(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

type ChatLike = { id: string; code?: string; lane?: string; name?: string; colour?: string | null; sentAt?: number | string | null };

/** The word a chat's colour is picked by: its code word, else its lane, else its id. */
export const colourKey = (c: ChatLike) => (c.code || c.lane || c.name || c.id || "").trim().toUpperCase();

const timeOf = (c: ChatLike) => { const t = typeof c.sentAt === "number" ? c.sentAt : Date.parse(c.sentAt ?? ""); return Number.isFinite(t) ? t : Number.MAX_SAFE_INTEGER; };

/** One chat's colour, alone (no others to keep apart from). */
export function chatColour(c: ChatLike): string {
  if (c.colour && HEX.test(c.colour)) return c.colour.toLowerCase();
  return CHAT_PALETTE[hashOf(colourKey(c)) % CHAT_PALETTE.length]!;
}

/** Every chat's colour, by id: the row's own colour first; the rest from the palette, oldest first, no two the same while there is room. */
export function chatColours(chats: readonly ChatLike[]): Map<string, string> {
  const out = new Map<string, string>();
  const used = new Set<string>();
  for (const c of chats) if (c.colour && HEX.test(c.colour)) { out.set(c.id, c.colour.toLowerCase()); used.add(c.colour.toLowerCase()); }
  const rest = chats.filter((c) => !out.has(c.id)).sort((a, b) => timeOf(a) - timeOf(b) || colourKey(a).localeCompare(colourKey(b)));
  for (const c of rest) {
    const start = hashOf(colourKey(c)) % CHAT_PALETTE.length;
    let pick: string = CHAT_PALETTE[start]!;
    for (let k = 0; k < CHAT_PALETTE.length; k++) {
      const p = CHAT_PALETTE[(start + k) % CHAT_PALETTE.length]!;
      if (!used.has(p)) { pick = p; break; }
    }
    out.set(c.id, pick);
    used.add(pick);
  }
  return out;
}

/** The chat's emoji drawn as a colour emoji: one symbol with no presentation mark gets U+FE0F. */
export function iconOf(e: string | undefined | null, fallback = "💬"): string {
  const t = (e ?? "").trim();
  if (!t) return fallback;
  const cps = Array.from(t);
  if (cps.length === 1 && (cps[0]!.codePointAt(0) ?? 0) >= 0x2000) return `${t}️`;
  return t;
}

/** `#rrggbb` at an alpha, as rgba(). */
export function tint(hex: string, a: number): string {
  const m = HEX.exec(hex) ? hex.slice(1) : "888888";
  const n = parseInt(m, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

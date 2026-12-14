/**
 * A name as it is compared: lower case, letters and digits only ("💬 Coord-Chat" is "coordchat").
 *
 * ⚡ BUILDERFAST (J, 12 Dec 2026): the C-Panel compares every chat with every question and every round, so the same few
 * thousand names were worked out again millions of times on every read. Each is worked out once and kept.
 */
const known = new Map<string, string>();
const MOST = 20_000;
export function plainWord(s: string): string {
  const was = known.get(s);
  if (was !== undefined) return was;
  const p = s.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (known.size >= MOST) known.clear();
  known.set(s, p);
  return p;
}

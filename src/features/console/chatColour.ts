/** 🕹 CONSOLE3 P3.2: each chat's own colour on the context graph (pure, so a test can read it). */
export const CHAT_COLOURS = ["#ff6b6b", "#ffd84d", "#4dd2ff", "#b77dff", "#5dff9e", "#ff9a3d", "#ff6fd1", "#9ee6ff"];
const hashOf = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
export function chatColours(chats: { id: string; code?: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  const taken = new Set<number>();
  for (const c of chats) {
    let i = hashOf((c.code || c.id).toUpperCase()) % CHAT_COLOURS.length;
    for (let k = 0; k < CHAT_COLOURS.length && taken.has(i); k++) i = (i + 1) % CHAT_COLOURS.length;
    taken.add(i);
    out[c.id] = CHAT_COLOURS[i]!;
  }
  return out;
}

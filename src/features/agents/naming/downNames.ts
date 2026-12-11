/**
 * 🔤 PANELFONT (J, 10 Dec 19:46: "better chat names like wasp is fine but rage fear? i should be able to thumbs down a
 * name from the chat panes if not the start cards"): the names J thumbed down, kept in this browser. Every round of
 * names stays clear of them (the naming route is told, the local roll skips them), and each thumb goes to the Helper as
 * a "bad" verdict on that chat's name, so the coordinators who name chats read it in J's presses.
 *
 * Import-free (node runs `nameRules` in tests/panelfont.mjs).
 */
export const DOWN_KEY = "polio.nameDown.v1";

export function readDowned(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string" && /^[A-Z0-9]{2,16}$/.test(x)).slice(0, 80) : [];
}
export function downedNames(): string[] {
  try { return readDowned(JSON.parse(localStorage.getItem(DOWN_KEY) ?? "[]")); } catch { return []; }
}
export function downName(code: string): string[] {
  const c = code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
  const all = c.length >= 2 ? [c, ...downedNames().filter((x) => x !== c)].slice(0, 80) : downedNames();
  try { localStorage.setItem(DOWN_KEY, JSON.stringify(all)); } catch { /* this page only */ }
  return all;
}
/** A code word with its trailing number taken off ("GODZILLA3" → "GODZILLA"), for comparing names. */
const stem = (c: string) => c.toUpperCase().replace(/\d+$/, "");
/** Whether a name is one J thumbed down (its number aside). */
export const isDowned = (code: string, downed: readonly string[]) => downed.some((d) => stem(d) === stem(code));

/**
 * What makes a good name, from J's two examples: WASP is fine (one real word, a thing you can picture), RAGEFEAR is not
 * (two words run together). The naming route reads these lines.
 */
export const NAME_RULES = "The code word is ONE real word you can picture (an animal, a thing, a place: WASP, ANVIL, LANTERN), never two words run together (RAGEFEAR, PANELFONT and SANDREAL are the kind J dislikes) and never an abbreviation.";

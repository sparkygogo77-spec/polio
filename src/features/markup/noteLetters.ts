/**
 * 📝 NOTES: the pure part of the A-Z note colours (no imports, so tests read it under Node).
 * A is the terminal's own gold, then colours far apart from each other, all bright enough to read on black.
 */
export const DEFAULT_INKS: readonly string[] = [
  "#ffd98a", "#7fe7ff", "#ff9bd2", "#b8f56b", "#c4a8ff", "#ffb37a", "#5ff0c0", "#ff8f8f", "#9fb8ff", "#f5f07a",
  "#e59bff", "#7affa1", "#ffc6e8", "#8ae0ff", "#ffcf5c", "#b0ffe0", "#ff9e5e", "#d4ff8a", "#a8c8ff", "#ffa3b8",
  "#80ffd8", "#f0c0ff", "#ffe8a3", "#9ef0ff", "#ffb0f0", "#c8ff70",
];

/** A note's letter by its place (0 = A … 25 = Z, then AA, AB as a spreadsheet's columns). */
export function letterOf(i: number): string {
  let s = "", k = Math.max(0, Math.floor(i)) + 1;
  while (k > 0) { k -= 1; s = String.fromCharCode(65 + (k % 26)) + s; k = Math.floor(k / 26); }
  return s;
}

/** A letter's colour: J's own pick for it, else the default (letters past Z wear A-Z's colours again). */
export function inkAt(i: number, own: Readonly<Record<number, string>> = {}): string {
  const k = ((Math.floor(i) % 26) + 26) % 26;
  return own[k] ?? DEFAULT_INKS[k]!;
}

/** The place of a letter typed after `@` ("c" → 2), or -1. */
export function placeOfLetter(s: string): number {
  const t = String(s ?? "").trim().toUpperCase();
  if (!/^[A-Z]{1,2}$/.test(t)) return -1;
  let n = 0;
  for (const ch of t) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

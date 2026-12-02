/**
 * 🐙 KRAKENVIEW (J, 1 Dec: the clip list is "flooded" with rows that "don't do anything"): Blender's glTF export can
 * write one animation per part of the same action, named `action|object` ("Kill quick bite|spider_legR4_stone0").
 * Playing one moves one part. These group them back: one animation per action name (before the "|"), its parts
 * together. Pure, so tests/krakenview-clips.mjs runs it with no browser.
 */
export type ClipRow = { name: string; duration: number; running: boolean };
export type ClipGroup = { key: string; parts: ClipRow[]; duration: number; running: boolean };

/** The animation a clip belongs to: its name before the first "|" (the whole name when there is none). */
export const groupKey = (name: string): string => {
  const i = name.indexOf("|");
  return (i > 0 ? name.slice(0, i) : name).trim();
};

/** Clips grouped by animation, in the order each first appears; running when every part of it runs. */
export function groupClips(rows: ClipRow[]): ClipGroup[] {
  const by = new Map<string, ClipGroup>();
  for (const r of rows) {
    const k = groupKey(r.name);
    const g = by.get(k) ?? { key: k, parts: [], duration: 0, running: true };
    g.parts.push(r);
    g.duration = Math.max(g.duration, r.duration);
    g.running = g.running && r.running;
    by.set(k, g);
  }
  return [...by.values()];
}

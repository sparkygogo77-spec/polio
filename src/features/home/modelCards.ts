/** C123: which of Home's model cards are drawn, and where their file names may wrap. Pure (tests/c123-hud-phone.mjs). */

/** C123: cards drawn at once. Search, sort and the counts always read every model; only the drawing waits. */
export const PAGE = 48;
/** The first `limit` cards over all the sections, in order; a section with none of them is left out. `total` is its whole count. */
export function firstCards<T>(sections: readonly { label: string; items: readonly T[] }[], limit: number): { label: string; items: T[]; total: number }[] {
  let left = limit;
  return sections.flatMap((s) => {
    const items = s.items.slice(0, Math.max(0, left));
    left -= items.length;
    return items.length ? [{ label: s.label, items, total: s.items.length }] : [];
  });
}
/** A file name in the pieces it may wrap between: after _ - or a space, and before its ending, which stays whole (".glb"). */
export function namePieces(name: string): { stem: string[]; ext: string } {
  const ext = /\.(glb|gltf|fbx|blend)$/i.exec(name)?.[0] ?? "";
  return { stem: name.slice(0, name.length - ext.length).split(/(?<=[_\- ])/), ext };
}

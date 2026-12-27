/**
 * ↶ What Ctrl+Z takes back in Mark up: the latest thing J did, whichever kind it was. The list holds a tag per thing, oldest
 * first: `e:<id>` a mark, `i:<id>` one stroke drawn inside a new item's space, `m:<key>` a mark on a model.
 * Import-free but for types, so tests/osw2-editor-keep.mjs runs it in node.
 */
import type { Edit } from "./edits";

export type Step = { does: "remove"; id: number } | { does: "ink"; id: number } | { does: "model" };

/** Takes tags off `list` until one still stands for something; `onModel` takes back a model's mark and says whether there was one. */
export function takeBack(list: string[], edits: readonly Edit[], onModel: (key: string) => boolean): Step | null {
  while (list.length) {
    const tag = list.pop()!, kind = tag.slice(0, 2), key = tag.slice(2);
    if (kind === "m:") { if (onModel(key)) return { does: "model" }; continue; }
    const e = edits.find((x) => x.id === Number(key));
    if (e && kind === "e:") return { does: "remove", id: e.id };
    if (e?.kind === "create" && e.ink.length && kind === "i:") return { does: "ink", id: e.id };
  }
  /* Marks from before this visit have no tag: the newest of them goes. */
  return edits.length ? { does: "remove", id: Math.max(...edits.map((e) => e.id)) } : null;
}

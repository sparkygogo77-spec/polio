/**
 * His edits to a paper, as this browser keeps them (`folio:<paper>`): the new words of each changed block, by block id.
 * No page in here, so a check can run it on its own.
 */
import { fitSmall } from "../../core/keepSmall.ts";

export type Edits = Record<string, string>;
type Small = Pick<Storage, "getItem" | "setItem" | "removeItem">;
/** `unsaved`: the edits this browser had no room for; they last until a reload. */
export interface PaperEdits { edits: Edits; unsaved: Edits }

export const editsKey = (paper: string) => `folio:${paper || "sample"}`;

/** Anything but an object is no edits, and an entry that is not text is not one. */
export function editsIn(text: string | null): Edits {
  let v: unknown;
  try { v = JSON.parse(text ?? "{}"); } catch { return {}; }
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  return Object.fromEntries(Object.entries(v).filter((e): e is [string, string] => typeof e[1] === "string"));
}

/** What the browser holds now, with this tab's unsaved edits over it. */
export function readEdits(store: () => Small, key: string, unsaved: Edits = {}): PaperEdits {
  let kept: Edits = {};
  try { kept = editsIn(store().getItem(key)); } catch { /* storage is shut */ }
  return { edits: { ...kept, ...unsaved }, unsaved };
}

/** One block's new words, over what the browser holds now: another tab's edits of other blocks stay. */
export function editBlock(store: () => Small, key: string, unsaved: Edits, block: string, text: string): PaperEdits {
  const { edits } = readEdits(store, key, { ...unsaved, [block]: text });
  let fits = false;
  try { fits = fitSmall(store(), key, JSON.stringify(edits)); } catch { /* storage is shut */ }
  return { edits, unsaved: fits ? {} : { ...unsaved, [block]: text } };
}

/** The paper as it came. */
export function clearEdits(store: () => Small, key: string): PaperEdits {
  try { store().removeItem(key); } catch { /* storage is shut */ }
  return { edits: {}, unsaved: {} };
}

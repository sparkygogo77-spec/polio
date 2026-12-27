/** 🧩 PASTEUP: the list every site used to share, moved once to the site that is open. Type imports only, so node runs it. */
import type { Layer } from "./store";

/** The name the layers are kept under with no site open, and the one every site shared before each kept its own. */
export const NO_SITE = "board";
/** `more` put after `list`, in front of it on screen, each picture once. */
export function joinLayers(list: readonly Layer[], more: readonly Layer[]): Layer[] {
  const top = list.reduce((m, l) => Math.max(m, l.z), 0);
  return [...list, ...more.filter((l) => !list.some((x) => x.id === l.id)).map((l) => ({ ...l, z: l.z + top }))];
}
/** The site's layers, with the old shared list moved in. The old one goes only once the new one is written (`owed`: it could not be). */
export function carryOld(board: string, read: (board: string) => Layer[], write: (board: string, layers: readonly Layer[]) => boolean, dropOld: () => void): { layers: Layer[]; owed: boolean } {
  const own = read(board), old = board === NO_SITE ? [] : read(NO_SITE);
  if (!old.length) return { layers: own, owed: false };
  const layers = joinLayers(own, old);
  if (!write(board, layers)) return { layers, owed: true };
  dropOld();
  return { layers, owed: false };
}

/**
 * The settings' storage. A browser too full to take a write used to throw in the middle of a change, so nothing listening
 * heard of it and "Reset all" stopped half way. Here the copies that come back by themselves make room first (`fitSmall`),
 * and what still doesn't fit is held for this visit.
 */
import { fitSmall } from "../keepSmall.ts";

type Small = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export function heldStorage(store: Small): Small {
  const held = new Map<string, string>();
  return {
    getItem: (key) => held.get(key) ?? store.getItem(key),
    setItem: (key, text) => {
      let fits = false;
      try { fits = fitSmall(store, key, text); } catch { /* storage is shut */ }
      if (fits) held.delete(key); else held.set(key, text);
    },
    removeItem: (key) => { held.delete(key); store.removeItem(key); },
  };
}

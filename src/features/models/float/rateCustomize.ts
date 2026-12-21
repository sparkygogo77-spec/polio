// Storage is passed in so blocked browser storage and Node use the same rules.
type Store = Pick<Storage, "getItem" | "setItem">;
export type RatingBox = "rating" | "models" | "customize";
const prefix = "polio.rate.float.";

export function boxOpen(store: Store, box: RatingBox) {
  let value;
  try { value = store.getItem(prefix + box); } catch {}
  return value === "1" || (value !== "0" && box !== "customize");
}

export function saveBox(store: Store, box: RatingBox, open: boolean) {
  try { store.setItem(prefix + box, open ? "1" : "0"); } catch {}
}

export function clampScale(value: number) {
  return Number.isFinite(value) ? Math.round(Math.max(0.4, Math.min(2.5, value)) * 20) / 20 : 1;
}

export function readScale(store: Store, model: string) {
  try {
    const raw = store.getItem(prefix + "scale." + model);
    if (raw?.trim()) return clampScale(Number(raw));
  } catch {}
  return 1;
}

export function saveScale(store: Store, model: string, value: number) {
  const scale = clampScale(value);
  try { store.setItem(prefix + "scale." + model, String(scale)); } catch {}
  return scale;
}

export function selectPart(parts: readonly string[], part: string | null) {
  return part && parts.includes(part) ? part : null;
}

export function notesAction(visible: boolean) {
  return visible ? { label: "Notes", action: "close" } as const
    : { label: "Restore Notes", action: "restore" } as const;
}

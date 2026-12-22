import { heldKind, pathOf } from "../models/held/fit.ts";
import { itemKind } from "../models/anvil/items.ts";
import { isTicked, shown, type HoldState, type Snap, type SnapTake } from "../hub/sandui/holdRules.ts";
import type { ModelStage } from "../models/viewer";
import { ITEMS, type HeldItem } from "./hotbar.ts";

type Model = { name: string; url: string };

export function modelItem(ref: Model): HeldItem | null {
  const known = ITEMS.find(i => i.url === ref.url);
  if (known) return known;
  const kind = heldKind(ref.name, ref.url) ?? itemKind(ref.name, ref.url);
  if (!kind) return null;
  // Distinct Helper files can share a basename and the /projects/model endpoint.
  const id = pathOf(ref.url).replace(/\.(glb|gltf)$/i, "");
  // A short or opaque URL can leave the weapon family only in the model name.
  const take = heldKind("", ref.url) === "gun" && !/b23r/i.test(ref.name) ? id : `${ref.name} ${id}`;
  return { id, label: ref.name, kind, url: ref.url, ...(kind === "gun" ? { take } : {}) };
}

export function questionItem(t: SnapTake): HeldItem | null {
  const item = modelItem(t);
  return item && { ...item, label: t.label || t.name, review: { question: t.vkey, option: t.key } };
}

export function inventoryRows(state: HoldState, live: Snap[], now: number, stock: Iterable<HeldItem>) {
  const rows: { item: HeldItem; title: string }[] = [];
  const seen = new Set<string>();
  for (const { snap } of shown(state, live, now)) {
    for (const t of snap.takes) {
      if (isTicked(state, snap.id, t.key)) continue;
      const item = questionItem(t);
      if (!item) continue;
      rows.push({ item, title: snap.title });
      seen.add(t.url);
    }
  }
  for (const item of stock) {
    const key = item.url ?? item.id;
    if (item.review || seen.has(key)) continue;
    rows.push({ item, title: "" });
    seen.add(key);
  }
  return rows;
}

/** Start walking in the current world if needed. The first frame consumes holding for a new kit. */
export function equipInSandbox(stage: ModelStage | null, item: HeldItem) {
  if (!stage) return false;
  if ((!stage.flyer?.on || !stage.flyer.play) && !stage.fly("walk")) return false;
  stage.holding = item;
  stage.playKit()?.equip(item);
  stage.wakeFights();
  return true;
}

import { isMultiSet, setOf, type PictureRound } from "@/features/agents/lanes";
import { roundOfTake } from "../roundmix";
import { KIT } from "../light/kit/kit";

/** A take letter identifies a texture on one block, not an option in its family round. */
export function galleryTarget(rounds: readonly PictureRound[], model: string) {
  const family = KIT.find((b) => b.takes.some((t) => b.id + "_" + t.id === model))?.family;
  const id = family ? "lightlab-" + family.toLowerCase() : "";
  const hit = roundOfTake(rounds.filter((r) => r.id === id), model)
    ?? roundOfTake(rounds.filter((r) => r.lane === "lightlab"), model);
  if (hit) {
    const { round, option } = hit;
    const set = setOf(round, option.key);
    const question = isMultiSet(round) && set ? round.id + "/" + set.key : round.id;
    return { question, option: option.key, id: round.id, title: round.title };
  }
  // The built-in gallery is also available when the Helper has no rounds loaded.
  // These eight family rounds list A–D for each block in KIT order.
  const keys = KIT.filter((b) => b.family === family).flatMap((b) => b.takes.map((t) => b.id + "_" + t.id));
  const i = keys.indexOf(model);
  if (i >= 0 && !rounds.some((r) => r.id === id)) {
    return { question: id, option: String.fromCharCode(65 + i), id, title: family + " blocks" };
  }
  const key = "take:" + model;
  return { question: key, option: "take", id: key, title: model };
}

export type Offset = { x: number; y: number };
const key = "polio.light.ratingOffset.v1";
export function savedOffset(): Offset | null {
  try {
    const p = JSON.parse(localStorage.getItem(key) ?? "null");
    if (Number.isFinite(p?.x) && Number.isFinite(p?.y)) return { x: p.x, y: p.y };
  } catch { /* No storage access. */ }
  return null;
}
export function saveOffset(p: Offset | null) {
  try {
    if (p) localStorage.setItem(key, JSON.stringify(p));
    else localStorage.removeItem(key);
  } catch { /* Keep the current position during this visit. */ }
}

export function galleryPosition(at: Offset, offset: Offset | null, box: { w: number; h: number }, panel: { w: number; h: number }) {
  const axis = (n: number, shift: number | undefined, space: number, size: number) => {
    const gap = 16;
    const move = shift ?? (n + gap + size <= space - 6 ? gap : -size - gap);
    return Math.max(6, Math.min(space - size - 6, n + move));
  };
  return { x: axis(at.x, offset?.x, box.w, panel.w), y: axis(at.y, offset?.y, box.h, panel.h) };
}

/**
 * Which map labels are drawn. They ignore depth, so two peaks in line stamped their names over each other. Labels are taken
 * most important first; one that would lie on a label already taken or under a card, or be cut by the view's edge, waits.
 */
import type { Rect } from "./stageKit.ts";

export interface LabelBox {
  /** Middle and size on screen, in pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Higher goes first. */
  rank: number;
  /** From the camera: the nearer of two equals goes first. */
  distance: number;
  /** Drawn in the last pass: it keeps its place with a smaller gap, so labels do not blink while the map turns. */
  shown: boolean;
  /** Always drawn (the selected place). */
  keep?: boolean;
}

type Box = Pick<LabelBox, "x" | "y" | "w" | "h">;

const underCard = (l: Box, cards: readonly Rect[], gap: number) =>
  cards.some(
    (c) =>
      l.x + l.w / 2 + gap > c.x && l.x - l.w / 2 - gap < c.x + c.w && l.y + l.h / 2 + gap > c.y && l.y - l.h / 2 - gap < c.y + c.h,
  );
/** Cut by the view's top or bottom edge, with `gap` to spare. */
const cutAcross = (l: Box, viewH: number, gap: number) => l.y - l.h / 2 < gap || l.y + l.h / 2 > viewH - gap;

/**
 * How far to move a label that must show (the selected place) so it stands clear of the cards and whole in the view: the shortest
 * way there. No move when it is clear already, when the place itself is out of view, or when nowhere is free.
 */
export function clearOfCards(
  l: Box,
  view: { w: number; h: number },
  cards: readonly Rect[],
  /** Where the place itself is on screen: its label can stand well above it. */
  place: { x: number; y: number } = { x: l.x, y: l.y + l.h / 2 },
  gap = 6,
): { dx: number; dy: number } {
  const stay = { dx: 0, dy: 0 };
  if (place.x < 0 || place.x > view.w || place.y < 0 || place.y > view.h) return stay;
  if (!underCard(l, cards, 0) && !cutAcross(l, view.h, 0)) return stay;
  const halfW = l.w / 2 + gap;
  const halfH = l.h / 2 + gap;
  const inView = (at: number, half: number, size: number) => Math.max(half, Math.min(at, size - half));
  const xs = [l.x, ...cards.flatMap((c) => [c.x - halfW, c.x + c.w + halfW])].map((x) => inView(x, halfW, view.w));
  const ys = [l.y, ...cards.flatMap((c) => [c.y - halfH, c.y + c.h + halfH])].map((y) => inView(y, halfH, view.h));
  let best = stay;
  let least = Infinity;
  for (const x of xs) {
    for (const y of ys) {
      const far = Math.hypot(x - l.x, y - l.y);
      if (far >= least || underCard({ ...l, x, y }, cards, gap - 0.5)) continue;
      least = far;
      best = { dx: x - l.x, dy: y - l.y };
    }
  }
  return best;
}

export function declutterLabels(
  labels: readonly LabelBox[],
  viewW: number,
  edge = 16,
  viewH = Infinity,
  cards: readonly Rect[] = [],
): boolean[] {
  const out = labels.map(() => false);
  const taken: LabelBox[] = [];
  const order = labels
    .map((_, i) => i)
    .sort((a, b) => {
      const p = labels[a]!;
      const q = labels[b]!;
      return Number(!!q.keep) - Number(!!p.keep) || q.rank - p.rank || p.distance - q.distance || a - b;
    });
  for (const i of order) {
    const l = labels[i]!;
    const gap = l.shown ? 2 : 8;
    const side = l.shown ? edge : edge + 6;
    const cut = l.x - l.w / 2 < side || l.x + l.w / 2 > viewW - side || cutAcross(l, viewH, gap) || underCard(l, cards, gap);
    const covered = taken.some(
      (t) => Math.abs(t.x - l.x) < (t.w + l.w) / 2 + gap && Math.abs(t.y - l.y) < (t.h + l.h) / 2 + gap,
    );
    if (!l.keep && (cut || covered)) continue;
    out[i] = true;
    taken.push(l);
  }
  return out;
}

/** A name that may stand in any of several places along a line (a freeway): `at` is the place it has now, -1 for none yet. */
export interface RovingLabel {
  spots: ReadonlyArray<Box>;
  /** How far along the line each spot is. */
  along: readonly number[];
  at: number;
  shown: boolean;
  /** Seconds since it was last hidden. */
  hiddenSec: number;
  /** Still fading out: it keeps its room until it is gone. */
  fading: boolean;
}

export interface RovingPlace {
  at: number;
  shown: boolean;
  hiddenSec: number;
  /** Another name or a card has reached it: gone at once, with no fade. */
  cut: boolean;
}

/** A name in the way of another starts to fade this many pixels before they touch, and is back only with this much room. */
const LEAVE_GAP = 4;
const RETURN_GAP = 10;
/** A name on its way out goes at once when another comes this near: the map moves on before the next pass. */
const CUT_GAP = 1;
/** Room a name looks for first when it moves. */
const ROOMY_GAP = 24;
/** A hidden name stays hidden this long, so it never blinks; and waits this long for its place before it takes another. */
const HIDDEN_AT_LEAST_SEC = 0.5;
const ROVING_WAIT_SEC = 0.9;

/**
 * Where each roving name stands among the labels already drawn. A name whose place is taken hides and waits for it to clear; only
 * after a while does it move, to the nearest free place along its line.
 */
export function placeRovingLabels(
  names: readonly RovingLabel[],
  drawn: readonly Box[],
  viewW: number,
  viewH: number,
  cards: readonly Rect[] = [],
  /** Seconds since the last pass. */
  dt = 0,
  edge = 16,
): RovingPlace[] {
  const taken = [...drawn];
  const free = (l: Box, gap: number) =>
    !underCard(l, cards, gap) && !taken.some((t) => Math.abs(t.x - l.x) < (t.w + l.w) / 2 + gap && Math.abs(t.y - l.y) < (t.h + l.h) / 2 + gap);
  const clear = (l: Box, gap: number, side: number) =>
    l.x - l.w / 2 >= side && l.x + l.w / 2 <= viewW - side && !cutAcross(l, viewH, gap) && free(l, gap);
  return names.map((n) => {
    const now = n.spots[n.at];
    const out: RovingPlace = { at: n.at, shown: false, hiddenSec: n.shown ? 0 : n.hiddenSec + dt, cut: false };
    if (!now) {
      out.at = n.spots.findIndex((s) => clear(s, RETURN_GAP, edge + 6));
      out.shown = out.at >= 0;
    } else if (n.shown) out.shown = clear(now, LEAVE_GAP, edge);
    else if (out.hiddenSec >= HIDDEN_AT_LEAST_SEC) {
      out.shown = clear(now, RETURN_GAP, edge + 6);
      if (!out.shown && out.hiddenSec >= ROVING_WAIT_SEC) {
        const byDistance = n.spots
          .map((_, i) => i)
          .filter((i) => i !== n.at)
          .sort((a, b) => Math.abs(n.along[a]! - n.along[n.at]!) - Math.abs(n.along[b]! - n.along[n.at]!));
        // The nearest with plenty of room, where it can stay longest; failing that, the nearest that is free at all.
        const next = [ROOMY_GAP, RETURN_GAP].flatMap((gap) => byDistance.find((i) => clear(n.spots[i]!, gap, edge + gap)) ?? [])[0];
        if (next !== undefined) {
          out.at = next;
          out.shown = true;
        }
      }
    }
    const spot = n.spots[out.at];
    if (!out.shown && now) out.cut = !free(now, CUT_GAP);
    if (spot && (out.shown || (n.fading && !out.cut))) taken.push(spot);
    return out;
  });
}

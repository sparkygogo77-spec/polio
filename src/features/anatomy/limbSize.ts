/**
 * Brings the hands and feet to an adult's size. The data was drawn with small ones; every bone, muscle, vessel, nerve
 * and patch of skin goes through these same two functions, so they stay together. No `three` here: the catalog uses it.
 */
import type { AnatomyStructure, BodySegmentSpec } from "./types.ts";

type Point = [number, number, number];

/** 0 at `from`, 1 at `to`, with a smooth start and end. */
const ease = (at: number, from: number, to: number): number => {
  const t = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

const WRIST = { x: 0.33, y: 0.855, z: 0.016 } as const;
const HAND_GROWTH = 1.9;
/** How much thicker the parts that lie wholly in the hand get. */
export const HAND_THICKNESS = 1.6;

/** Grows a point of the hand about the wrist. Points of the forearm and the rest of the body come back as they were. */
export function growHand([x, y, z]: Readonly<Point>): Point {
  if (y >= 0.86 || Math.abs(x) <= 0.25) return [x, y, z];
  const side = Math.sign(x);
  const wider = 1 + (HAND_GROWTH - 1) * ease(y, 0.86, 0.83);
  return [
    side * (WRIST.x + (Math.abs(x) - WRIST.x) * wider),
    y < WRIST.y ? WRIST.y + (y - WRIST.y) * HAND_GROWTH : y,
    WRIST.z + (z - WRIST.z) * wider,
  ];
}

/** Grows a point of the foot longer and a little wider. Its height stays, so the sole stays on the floor. */
export function growFoot([x, y, z]: Readonly<Point>): Point {
  if (y >= 0.1 || Math.abs(x) > 0.25) return [x, y, z];
  const share = ease(y, 0.1, 0.06);
  return [Math.sign(x) * (0.1 + (Math.abs(x) - 0.1) * (1 + 0.2 * share)), y, 0.01 + (z - 0.01) * (1 + 0.5 * share)];
}

/** The point that growFoot takes to this one. */
export function shrinkFoot([x, y, z]: Readonly<Point>): Point {
  const share = ease(y, 0.1, 0.06);
  return [Math.sign(x) * (0.1 + (Math.abs(x) - 0.1) / (1 + 0.2 * share)), y, 0.01 + (z - 0.01) / (1 + 0.5 * share)];
}

const growPoint = (p: Readonly<Point>): Point => growFoot(growHand(p));

/** The shin bones end at the ankle and keep their size. */
const STAYS = /^bone-(tibia|fibula)-/;

/** A part with its line at adult size. `organShape` stays: the bones of the hand and foot are built from it and then grown. */
export function growStructure(part: AnatomyStructure): AnatomyStructure {
  if (STAYS.test(part.id)) return part;
  const points = part.points.map(growPoint);
  return points.every((p, i) => p.every((n, k) => n === part.points[i]![k])) ? part : { ...part, points };
}

/** True for a part that starts and ends in the hand. Vessels, nerves and tendons that pass the wrist are not. */
export const liesInHand = (part: AnatomyStructure): boolean =>
  part.points.length > 0 && part.points.every(([x, y]) => Math.abs(x) > 0.25 && y < WRIST.y);

/** The body shell's hands and feet at the same size. */
export function growSegment(seg: BodySegmentSpec): BodySegmentSpec {
  const hand = seg.part.startsWith("hand");
  if (!hand && !seg.part.startsWith("foot")) return seg;
  const thicker = hand ? HAND_GROWTH : 1;
  return {
    ...seg,
    from: growPoint(seg.from),
    to: growPoint(seg.to),
    radiusTop: seg.radiusTop * thicker,
    radiusBottom: seg.radiusBottom * thicker,
    scaleX: (seg.scaleX ?? 1) * (hand ? 1 : 1.2),
  };
}

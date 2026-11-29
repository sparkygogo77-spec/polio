/**
 * 🎬 CLIPS (J, 29 Nov 2026 ~01:25 UTC: "I would rather the questions be snippets played from the models themselves of
 * this angle, the pictures are fine though if i really couldnt or didnt need to run the model file viewer").
 *
 * The plain part: which model file plays each option of a picture round, and from which angle.
 *
 *  - The file: a Blender chat names its files in the round's title ("Play: Lanterns, webswing_z_z1 / z2 / z3"), and the
 *    Helper's model list has them (`movement/webswing/webswing_z_z1.glb`). `roundOf` (🗂 QCARDS) already says which
 *    file answers which option; a .glb is taken before a .blend of the same name (the Helper makes a .blend into a
 *    .glb, which takes a while).
 *  - The angle: the option's picture says it in its name, as 🎥 ANGLES writes it: `z1_1P_14.png` is the 1st-person
 *    camera at frame 14, `b2_SIDE-R_130.png` the right side at frame 130, `b1_HIGH_43.png` from above, and a
 *    `_strobe.png` the whole move from the side. A picture that names none is seen from the side, as the strobes are.
 *  - A stretch: `n1_flip_1P_286-406.png` plays only frames 286 to 406 round and round (🎬 CLIPS2: the moon's whole
 *    gravity flip from your own eyes, not the 12 s climb before it). The stretch's first frame is where it starts.
 *  - The timing: every clip of a round runs on one clock from when the round was first shown, so a swap shows the
 *    other option at the same moment of the move (J swaps to see the difference).
 */
import type { PictureRound } from "../lanes";
import type { ModelList } from "../coordpanel/files/folders";
import { roundOf } from "../coordpanel/cycler/qcards.ts";

export type FollowCode = "1P" | "3P-BACK" | "3P-FRONT";
/** `follow`: ride one of the game cameras; `aim`: stand round the model at `azimuth`° round and `polar`° down from straight above. */
/** `loop`: a stretch of the take, by frame (first and last, both counted), played round and round instead of the whole take. */
export type ClipLoop = { from: number; to: number } | null;
export type ClipAngle = ({ kind: "follow"; code: FollowCode; label: string; frame: number | null } | { kind: "aim"; azimuth: number; polar: number; label: string; frame: number | null }) & { loop?: ClipLoop };
export interface ClipFile { project: string; path: string; name: string; ext: "glb" | "blend" }

/** The side the strobes are drawn from (Blender's right view: numpad 3). */
const SIDE = { azimuth: 90, polar: 90 };
const AIMS: Record<string, { azimuth: number; polar: number; label: string }> = {
  "SIDE-R": { ...SIDE, label: "right side" },
  "SIDE-L": { azimuth: 270, polar: 90, label: "left side" },
  SIDE: { ...SIDE, label: "side" },
  STROBE: { ...SIDE, label: "side" },
  FOLLOW: { ...SIDE, label: "side" },
  HIGH: { azimuth: 45, polar: 35, label: "from above" },
  TOP: { azimuth: 0, polar: 1, label: "top" },
  FRONT: { azimuth: 0, polar: 90, label: "front" },
  BACK: { azimuth: 180, polar: 90, label: "back" },
};
const FOLLOW_LABEL: Record<FollowCode, string> = { "1P": "1st person", "3P-BACK": "3rd person back", "3P-FRONT": "3rd person front" };

/** The angle (and frame) an option's picture was taken from, by its file name. */
export function angleOf(picture: string): ClipAngle {
  const stem = (picture.split(/[\\/]/).pop() ?? "").replace(/\.[a-z0-9]+$/i, "");
  const up = stem.toUpperCase();
  const span = /_(\d+)-(\d+)$/.exec(stem);
  const loop: ClipLoop = span && Number(span[2]) > Number(span[1]) ? { from: Number(span[1]), to: Number(span[2]) } : null;
  const frameHit = /_(\d+)$/.exec(stem);
  const frame = loop ? loop.from : frameHit ? Number(frameHit[1]) : null;
  for (const code of ["3P-BACK", "3P-FRONT", "1P"] as const) {
    if (new RegExp(`(^|_)${code}(_|$)`).test(up)) return { kind: "follow", code, label: FOLLOW_LABEL[code], frame, loop };
  }
  for (const [word, a] of Object.entries(AIMS)) {
    if (new RegExp(`(^|_)${word}(_|$)`).test(up)) return { kind: "aim", azimuth: a.azimuth, polar: a.polar, label: a.label, frame, loop };
  }
  return { kind: "aim", ...SIDE, label: "side", frame, loop };
}

/** Each option key's model file in the Helper's list (empty when the round names none it has). */
export function clipFiles(round: PictureRound, list: ModelList | null | undefined, rounds: readonly PictureRound[] = [round]): Record<string, ClipFile> {
  const out: Record<string, ClipFile> = {};
  if (!list?.projects) return out;
  for (const p of list.projects) {
    for (const g of p.groups ?? []) {
      for (const m of g.models ?? []) {
        const hit = roundOf(m.name, rounds);
        if (!hit || hit.round.id !== round.id || !hit.key) continue;
        const had = out[hit.key];
        /* A .glb plays at once; a .blend only once the Helper has made it into one. */
        if (had && !(had.ext === "blend" && m.ext === "glb")) continue;
        out[hit.key] = { project: p.id, path: m.path, name: m.name, ext: m.ext };
      }
    }
  }
  return out;
}

/** Where a clip starts on the round's clock: the picture's frame, so the first thing seen is the picture J knows. */
export const startSeconds = (angle: ClipAngle, fps = 24) => (angle.frame && angle.frame > 1 ? (angle.frame - 1) / fps : 0);

/** Where a stretch is at on the round's clock (seconds into the take): every option is the same time into its own stretch. */
export function loopSeconds(loop: { from: number; to: number }, clock: number, fps = 24): number {
  const a = (loop.from - 1) / fps, len = Math.max(1 / fps, (loop.to - loop.from + 1) / fps);
  return a + (((clock % len) + len) % len);
}

/** One clock per round: seconds since the round's clips were first asked for (`now` in ms, for tests). */
const clocks = new Map<string, number>();
export function roundClock(roundId: string, now: number = typeof performance !== "undefined" ? performance.now() : Date.now()): number {
  let t0 = clocks.get(roundId);
  if (t0 === undefined) { t0 = now; clocks.set(roundId, t0); }
  return (now - t0) / 1000;
}

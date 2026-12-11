/**
 * 🎥 CLIPCAP: the plain parts of the screen-clip chips (screenClips.ts), importing nothing, so tests/clipcap.mjs reads them straight.
 */
export type ScreenClip = { name: string; secs: number; fps: number; w: number; h: number; at: number; file: string; cpu: number | null; encoder: string };

export const SCREEN_CLIPS = {
  /** How often the strip asks the Helper, and how often once the Helper did not answer. */
  everyMs: 2500,
  awayMs: 20000,
  /** A clip this recent when the page opens still comes in. */
  recentMs: 5 * 60_000,
} as const;

export const pickIdOf = (name: string) => `screenclip:${name}`;
/** The words the chat reads with the sheet (the same as helper/clip/capture.ts#clipWords). */
export const clipWords = (c: Pick<ScreenClip, "secs" | "fps" | "file">) =>
  `🎥 Screen clip ${c.secs.toFixed(1)} s at ${c.fps} fps (6 frames, left to right then down; the whole clip: ${c.file})`;

/** The clips to bring in: newer than `since`, not already brought in, oldest first so the newest ends up at the front. */
export function freshClips(clips: readonly ScreenClip[], since: number, seen: ReadonlySet<string>): ScreenClip[] {
  return clips.filter((c) => c.at >= since && !seen.has(c.name)).sort((a, b) => a.at - b.at);
}

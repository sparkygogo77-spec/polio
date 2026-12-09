/**
 * 🔬 PHYSAUDIT2 (follow-on of PHYSAUDIT; J, 9 Dec 2026: "the spiders two arms that twitch forward"): a model-pipeline
 * check for the recording jolts that flick legs. A looping clip whose part ends turned away from where it starts pops
 * once a loop (a seam), and a part that turns hundreds of degrees a second for a frame jolts. LegReach eases both in the
 * sandbox, but the recording should be mended where it is made; this names every part to mend.
 *
 * Pure: takes tracks as three's AnimationClip has them (times in seconds, quaternion values x y z w), so it runs on a
 * glTF loaded in the page or in Node (`scripts/clip-seams.mjs`). Only rotations are read: a part's position may travel.
 */

export type SeamTrack = { name: string; times: ArrayLike<number>; values: ArrayLike<number> };
export type SeamClip = { name: string; duration: number; tracks: readonly SeamTrack[] };
export type SeamFlag = {
  clip: string;
  /** The track's name (part.quaternion). */
  track: string;
  /** How far its last key is turned from its first (degrees). */
  seamDeg: number;
  /** Its fastest turn between two keys (degrees a second), and the time it starts at. */
  fastDegPerSec: number;
  fastAt: number;
  /** Which limit it breaks. */
  why: ("seam" | "fast")[];
};
export type SeamLimits = { seamDeg: number; maxDegPerSec: number };
export const SEAM_LIMITS: SeamLimits = { seamDeg: 5, maxDegPerSec: 400 };

/** Clips meant to loop, by name (a death, an attack or a get-up plays once, and may end anywhere). */
export const LOOPING = /idle|walk|run|trot|gallop|scuttle|swim|turn|crawl|fly|hover|glide|graze|breath|sway|loop|stand|rest|sleep|wait/i;
const ONCE = /death|die|dead|attack|bite|strike|hit|hurt|jump|leap|land|get_?up|spawn|intro|end|start|fall|roar|crush|tear|grab|ambush|fight/i;
export const loops = (name: string) => LOOPING.test(name) && !ONCE.test(name);

const DEG = 180 / Math.PI;
/** The turn between two unit quaternions (degrees; the short way). */
function turn(v: ArrayLike<number>, a: number, b: number): number {
  const la = Math.hypot(v[a]!, v[a + 1]!, v[a + 2]!, v[a + 3]!) || 1, lb = Math.hypot(v[b]!, v[b + 1]!, v[b + 2]!, v[b + 3]!) || 1;
  const dot = Math.abs((v[a]! * v[b]! + v[a + 1]! * v[b + 1]! + v[a + 2]! * v[b + 2]! + v[a + 3]! * v[b + 3]!) / (la * lb));
  return 2 * Math.acos(Math.min(1, dot)) * DEG;
}

/** Every rotation track of a clip that breaks a limit (the seam only for a looping clip), worst first. */
export function clipSeams(clip: SeamClip, limits: SeamLimits = SEAM_LIMITS, looping = loops(clip.name)): SeamFlag[] {
  const out: SeamFlag[] = [];
  for (const t of clip.tracks) {
    if (!t.name.endsWith(".quaternion")) continue;
    const n = Math.min(t.times.length, Math.floor(t.values.length / 4));
    if (n < 2) continue;
    const seamDeg = turn(t.values, 0, (n - 1) * 4);
    let fastDegPerSec = 0, fastAt = 0;
    for (let i = 1; i < n; i++) {
      const dt = t.times[i]! - t.times[i - 1]!;
      if (dt <= 1e-6) continue;
      const s = turn(t.values, (i - 1) * 4, i * 4) / dt;
      if (s > fastDegPerSec) { fastDegPerSec = s; fastAt = t.times[i - 1]!; }
    }
    const why: SeamFlag["why"] = [];
    if (looping && seamDeg > limits.seamDeg) why.push("seam");
    if (fastDegPerSec > limits.maxDegPerSec) why.push("fast");
    if (why.length) out.push({ clip: clip.name, track: t.name, seamDeg, fastDegPerSec, fastAt, why });
  }
  return out.sort((a, b) => Math.max(b.seamDeg / limits.seamDeg, b.fastDegPerSec / limits.maxDegPerSec) - Math.max(a.seamDeg / limits.seamDeg, a.fastDegPerSec / limits.maxDegPerSec));
}

/** One line per flag, for the pipeline's log. */
export function sayFlag(f: SeamFlag): string {
  const part = f.track.replace(/\.quaternion$/, "");
  const bits = [f.why.includes("seam") ? `seam ${f.seamDeg.toFixed(1)}°` : "", f.why.includes("fast") ? `${Math.round(f.fastDegPerSec)}°/s at ${f.fastAt.toFixed(2)}s` : ""].filter(Boolean);
  return `${f.clip} · ${part}: ${bits.join(" · ")}`;
}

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
/** How long the quaternion at `a` is, or 0 for one that is no rotation (a number missing, NaN or endless, or all of them 0). */
function size(v: ArrayLike<number>, a: number): number {
  for (let k = a; k < a + 4; k++) if (!Number.isFinite(v[k])) return 0;
  const l = Math.hypot(v[a]!, v[a + 1]!, v[a + 2]!, v[a + 3]!);
  return Number.isFinite(l) ? l : 0;
}
/** The turn between two quaternions (degrees; the short way). Endless when either is no rotation, so no limit lets it by. */
function turn(v: ArrayLike<number>, a: number, b: number): number {
  const la = size(v, a), lb = size(v, b);
  if (!la || !lb) return Infinity;
  let dot = 0;
  for (let k = 0; k < 4; k++) dot += (v[a + k]! / la) * (v[b + k]! / lb);
  return 2 * Math.acos(Math.min(1, Math.abs(dot))) * DEG;
}

/** The first broken key of a rotation track: its time (0 when that is broken or missing), or null when all are sound. Every
 *  number is read, also the ones past the last whole key (a time with no rotation, a rotation with no time or cut short). */
function brokenAt({ times, values }: SeamTrack): number | null {
  const ok = (a: ArrayLike<number>, i: number) => i in a && Number.isFinite(a[i]);
  const whole = Math.min(times.length, Math.floor(values.length / 4)), all = Math.max(times.length, Math.ceil(values.length / 4));
  for (let i = 0; i < all; i++) {
    const timed = i < times.length;
    if (timed && !ok(times, i)) return 0;
    let bad = i < whole && !size(values, i * 4);
    for (let j = i * 4; j < Math.min(i * 4 + 4, values.length); j++) if (!ok(values, j)) bad = true;
    if (bad) return timed ? times[i]! : 0;
  }
  return null;
}

/** Every rotation track of a clip that breaks a limit (the seam only for a looping clip), worst first. One with a broken
 *  key (a time or a rotation that is no number) is always flagged "fast", with an endless speed: at the key's time, or 0 for a broken or missing time. */
export function clipSeams(clip: SeamClip, limits: SeamLimits = SEAM_LIMITS, looping = loops(clip.name)): SeamFlag[] {
  const out: SeamFlag[] = [];
  for (const t of clip.tracks) {
    if (!t.name.endsWith(".quaternion")) continue;
    /* looked for before the track is cut to its whole keys, so a broken number at the very end counts too */
    const brokenTime = brokenAt(t), n = Math.min(t.times.length, Math.floor(t.values.length / 4));
    if (n < 1 && brokenTime === null) continue;
    const seamDeg = n < 1 ? 0 : turn(t.values, 0, (n - 1) * 4);
    let fastDegPerSec = 0, fastAt = brokenTime ?? 0, broken = brokenTime !== null;
    if (broken) fastDegPerSec = Infinity;
    else for (let i = 1; i < n; i++) {
      const dt = t.times[i]! - t.times[i - 1]!;
      if (!Number.isFinite(dt)) { broken = true; fastDegPerSec = Infinity; fastAt = 0; break; }
      if (dt <= 1e-6) continue;
      const s = turn(t.values, (i - 1) * 4, i * 4) / dt;
      if (s > fastDegPerSec) { fastDegPerSec = s; fastAt = t.times[i - 1]!; }
    }
    const why: SeamFlag["why"] = [];
    if (looping && seamDeg > limits.seamDeg) why.push("seam");
    if (broken || fastDegPerSec > limits.maxDegPerSec) why.push("fast");
    if (why.length) out.push({ clip: clip.name, track: t.name, seamDeg, fastDegPerSec, fastAt, why });
  }
  const worst = (f: SeamFlag) => Math.max(f.seamDeg / limits.seamDeg, f.fastDegPerSec / limits.maxDegPerSec);
  /* two broken ones are equally bad (endless less endless is no number) */
  return out.sort((a, b) => { const x = worst(a), y = worst(b); return x === y ? 0 : y - x; });
}

/** One line per flag, for the pipeline's log. */
export function sayFlag(f: SeamFlag): string {
  const part = f.track.replace(/\.quaternion$/, "");
  const bits = [f.why.includes("seam") ? `seam ${f.seamDeg.toFixed(1)}°` : "", f.why.includes("fast") ? `${Math.round(f.fastDegPerSec)}°/s at ${f.fastAt.toFixed(2)}s` : ""].filter(Boolean);
  return `${f.clip} · ${part}: ${bits.join(" · ")}`;
}

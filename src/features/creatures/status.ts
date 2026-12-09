/**
 * 🌊 SIMVIEW2 (J, 2 Dec: "its missing all of its status behaviors that were in the creatures port? i need them here now"):
 * the Creatures room's statuses (`brain.ts`: mood calm / hunting / enraged, health, dying and dead) for every model in
 * the sandbox, driving what its life does. Import-free, so `tests/simview2.mjs` runs it in Node.
 *
 *   calm      rests long, walks with its slowest move, acts now and then (as before)
 *   hunting   rests little, travels with its fastest move, acts twice as often
 *   enraged   hardly rests, fastest move a third quicker, acts all the time
 *   health    each hit takes 4 of 20; at 0 it plays its death clip once (when the file has one) and lies still
 */

export type Mood = "calm" | "hunting" | "enraged";
export const MOODS: { mood: Mood; label: string; hint: string; tint: string }[] = [
  { mood: "calm", label: "Calm", hint: "Rests long, walks with its slowest move, acts now and then", tint: "#5dffa8" },
  { mood: "hunting", label: "Hunting", hint: "Rests little, travels with its fastest move, acts twice as often", tint: "#ffd479" },
  { mood: "enraged", label: "Enraged", hint: "Hardly rests, fastest move a third quicker, acts all the time", tint: "#ff5a5a" },
];
export type Status = { mood: Mood; hp: number; maxHp: number; dead: boolean; parts?: Record<string, number> };

export const freshStatus = (maxHp = 20): Status => ({ mood: "calm", hp: maxHp, maxHp, dead: false });
/** How long it rests, from a calm rest. */
export const restBy = (m: Mood, seconds: number) => seconds * (m === "calm" ? 1 : m === "hunting" ? 0.35 : 0.1);
/** How long until its next act, from a calm wait. */
export const actBy = (m: Mood, seconds: number) => seconds * (m === "calm" ? 1 : m === "hunting" ? 0.5 : 0.25);
/** Whether it travels with its fastest move. */
export const fastMove = (m: Mood) => m !== "calm";
/** Its travel speed, times. */
export const speedBy = (m: Mood) => (m === "enraged" ? 1.35 : 1);

/** One hit: health goes down; true when this hit killed it. */
export function hit(s: Status, by = 4): boolean {
  if (s.dead) return false;
  s.hp = Math.max(0, s.hp - by);
  if (s.hp > 0) return false;
  s.dead = true;
  return true;
}
export function revive(s: Status) { s.hp = s.maxHp; s.dead = false; delete s.parts; }
/** 🐘 MOBMASS: one part takes a hit. A part is only in the record once hurt (nothing to show for the rest). */
export function hitPart(s: Status, part: string, by = 4): number {
  const parts = (s.parts ??= {});
  return (parts[part] = Math.max(0, (parts[part] ?? s.maxHp) - by));
}

/** The file's death clip (death, dies, dead, dying), else null. */
export function deathClip(names: readonly string[]): string | null {
  return names.find((n) => /death|dies|dead|dying/i.test(n)) ?? null;
}
/* 🐾 MOBWALK: its everyday gait, by the name the modelling lanes give it, best first (a croc walks on land rather than
   belly-crawls; the kraken glides rather than jets; the megalodon swims rather than sleep-swims). */
const GAITS = ["walk", "swim", "roam", "cruise", "glide", "crawl", "scuttle", "slither", "patrol", "trot"];
/** The fastest of its moves by their speeds; calm, its everyday gait (else the slowest). */
export function moveFor(moves: readonly string[], speed: Record<string, number>, fast: boolean): string | undefined {
  const s = [...moves].sort((a, b) => (speed[a] ?? 0) - (speed[b] ?? 0));
  if (fast) return s.at(-1);
  /* the plainest name first: mega_swim before mega_sleep_swim */
  for (const g of GAITS) {
    const m = s.filter((n) => new RegExp("(^|_)" + g + "$", "i").test(n)).sort((a, b) => a.split("_").length - b.split("_").length)[0];
    if (m) return m;
  }
  return s[0];
}

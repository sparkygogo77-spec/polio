/**
 * 🐊 BITEFIGHT (J, 6 Dec: "Croc vs shark: bite fight"; picture: the croc's jaw and the shark's mouth marked): what a
 * jaw does once it is in. Import-free, so `tests/bitefight.mjs` runs it in Node; `guest.ts` runs it in the sandbox.
 *
 *   croc (clamp): its bite holds; while it holds it squeezes, and after a moment it death-rolls, a full turn of its
 *   body at a time, each turn tearing; the held one may break free (sooner the heavier it is against the croc).
 *   shark (shake): its bite shakes the head side to side three times, each shake tearing, then it lets go.
 *
 * Damage is by size: the biter's own blow (its Minecraft damage) times how heavy it is against the other (equal: 1×;
 * far heavier: 1.5×; far lighter: 0.5×, as a hit's knock in `fight.ts`).
 * Numbers: shark from handovers/open/research/mc-dolphin.json (dolphin damage 3 on normal; it bites and swims off);
 * croc from handovers/open/mobcode2.md (drowned: attack 3, the closest water hunter that lunges).
 * BELIEVED (no game mob holds or rolls): a squeeze every 0.6 s at half a blow, the roll after 1 s held, a turn in
 * 0.8 s at 1.5 blows, three turns at most; three shakes 0.55 s apart at 0.6 of a blow. Ticks at least 0.5 s apart so
 * the game's half-second of invulnerability never eats them.
 */
export type BiteStyle = "clamp" | "shake";
export type BiteKind = "clamp" | "roll" | "shake";

/** Which jaws hold and roll, and which shake. */
export function biteStyleOf(name: string): BiteStyle | null {
  if (/croc|gator|alligator|caiman|gharial|deinosuchus|sarcosuchus|purussaurus/i.test(name)) return "clamp";
  if (/shark|megalodon/i.test(name)) return "shake";
  return null;
}

export const BITE = {
  clampTick: 0.6, clampShare: 0.5,
  rollAfter: 1.0, rollTurn: 0.8, rollShare: 1.5, rollsMost: 3,
  shakeEvery: 0.55, shakeShare: 0.6, shakes: 3, shakeYaw: 0.35,
  /** each second held, the chance it breaks free, by how heavy it is against the biter */
  breakBy: 0.3,
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** How a biter's weight against the other's scales its bite. */
export const sizeK = (mine: number, theirs: number) => clamp((2 * mine) / Math.max(1e-6, mine + theirs), 0.5, 1.5);

export type Bite = { style: BiteStyle; t: number; next: number; turns: number; roll: number; shakes: number; done: boolean; freed: boolean };
export const startBite = (style: BiteStyle): Bite => ({ style, t: 0, next: style === "clamp" ? BITE.clampTick : BITE.shakeEvery, turns: 0, roll: 0, shakes: 0, done: false, freed: false });

/**
 * One step of a bite: the tears it makes now (damage, and which), its roll (radians about its long axis) and its
 * head's turn (radians) to draw, and whether it is over.
 */
export function stepBite(b: Bite, me: { mass: number; damage: number }, foe: { mass: number }, dt: number, rand: () => number = Math.random): { hits: { damage: number; kind: BiteKind }[]; roll: number; yaw: number } {
  const hits: { damage: number; kind: BiteKind }[] = [];
  if (b.done) return { hits, roll: 0, yaw: 0 };
  const k = sizeK(me.mass, foe.mass), blow = me.damage * k, r2 = (v: number) => Math.round(v * 100) / 100;
  b.t += dt;
  if (b.style === "clamp") {
    /* it may lose its grip: a heavier one tears free sooner */
    if (rand() < 1 - Math.pow(1 - clamp(BITE.breakBy * (foe.mass / Math.max(1e-6, me.mass)), 0.02, 0.9), dt)) { b.done = true; b.freed = true; return { hits, roll: 0, yaw: 0 }; }
    if (b.t < BITE.rollAfter) {
      if (b.t >= b.next) { b.next += BITE.clampTick; hits.push({ damage: r2(blow * BITE.clampShare), kind: "clamp" }); }
    } else {
      b.roll += (2 * Math.PI * dt) / BITE.rollTurn;
      if (b.roll >= 2 * Math.PI * (b.turns + 1)) { b.turns++; hits.push({ damage: r2(blow * BITE.rollShare), kind: "roll" }); }
      if (b.turns >= BITE.rollsMost) { b.done = true; return { hits, roll: 0, yaw: 0 }; }
    }
    return { hits, roll: b.roll % (2 * Math.PI), yaw: 0 };
  }
  if (b.t >= b.next) { b.next += BITE.shakeEvery; b.shakes++; hits.push({ damage: r2(blow * BITE.shakeShare), kind: "shake" }); }
  if (b.shakes >= BITE.shakes && b.t >= b.next - BITE.shakeEvery * 0.5) b.done = true;
  return { hits, roll: 0, yaw: b.done ? 0 : BITE.shakeYaw * Math.sin((b.t / BITE.shakeEvery) * Math.PI * 2) };
}

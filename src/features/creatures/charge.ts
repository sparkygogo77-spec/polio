/**
 * 🎬 MOBMOVE2 (J, 3 Dec: "a proper charging animation where its legs move and the ground shakes according to its
 * steps"; "proper knock up physics and flying and crash landing animations for everything"): the charge's timings and
 * the launched body's arc. Pure, so `tests/mobmove2.mjs` runs it in Node; `fight.ts` runs the phases.
 *
 *   charge: wind-up (the tell) → run-up at charge speed → impact → recovery
 *   launched hit: flight (a real arc, tumbling) → crash → down → get up
 *
 * Timings in the game's ticks (20 a second), from the research papers in handovers/open/research/:
 * - mammoth (mc-ravager, section [6] rules 3-4): roar 20 ticks is the tell, bite 10 ticks the impact, stun 40 ticks
 *   the recovery. BELIEVED: the ravager has no separate run-up timer; the paper's numbers are used for a charge.
 * - shark and megalodon (mc-dolphin, sections [4]/[6], claim rules-2): a charge-up tell of 80 ticks.
 *   BELIEVED: impact 10 and recovery 20 ticks (the paper has none).
 * - spider (mc-spider, section [5], claims rules-2/rules-3): melee interval 20 ticks is the recovery, 10 ticks the tell;
 *   its run-up ends in its pounce (rule 7: the leap lasts as long as the airtime).
 */
export type ChargeSpec = { wind: number; impact: number; recover: number; leaps?: boolean };

const T = 1 / 20;
export const CHARGES: Record<"ravager" | "dolphin" | "spider", ChargeSpec> = {
  ravager: { wind: 20 * T, impact: 10 * T, recover: 40 * T },
  dolphin: { wind: 80 * T, impact: 10 * T, recover: 20 * T },
  spider: { wind: 10 * T, impact: 5 * T, recover: 20 * T, leaps: true },
};

/** Which creatures charge (by name), and how. */
export function chargeFor(name: string): ChargeSpec | undefined {
  if (/mammoth|elephant|rhino|ravager/i.test(name)) return CHARGES.ravager;
  if (/shark|megalodon/i.test(name)) return CHARGES.dolphin;
  if (/spider(?!.?crab)/i.test(name)) return CHARGES.spider;
  return undefined;
}

/** The run-up's speed (blocks/s): as fast as its strike drives in. */
export const chargeSpeedOf = (walk: number) => walk * 1.6;
/** It charges only with room for a run-up (blocks between the bodies). */
export const chargeRoomOf = (r: number) => Math.max(3, r);
/** After an attack a heavy charger walks off this long at most, to get its room back. */
export const MAKE_ROOM_S = 5;
/** The longest run-up before it gives up (s). */
export const CHARGE_MOST = 6;

/** Gravity on a thrown body (blocks/s²), how long it lies after crashing, and how long it takes to get up. */
export const FLIGHT_G = 20;
export const DOWN_S = 0.6;
export const GETUP_S = 0.8;

export type Flight = { vx: number; vz: number; vy: number; t: number; time: number };
/** A throw along `dir`: `up` and `back` blocks/s. */
export function flightOf(dir: readonly [number, number], up: number, back: number): Flight {
  return { vx: dir[0] * back, vz: dir[1] * back, vy: up, t: 0, time: (2 * up) / FLIGHT_G };
}
/** Its height `t` seconds into the arc (never below the ground). */
export const heightAt = (a: Flight, t: number) => Math.max(0, a.vy * t - 0.5 * FLIGHT_G * t * t);
/** Its roll in flight (radians), landing on its side: 🦖 C129FIGHT: as many whole turns as its throw is fast (was always one). */
export const turnsOf = (a: Flight) => Math.max(1, Math.round((Math.hypot(a.vx, a.vz) * a.time) / 2.5));
export const rollAt = (a: Flight, t: number) => Math.min(1, t / a.time) * Math.PI * (0.5 + 2 * turnsOf(a));

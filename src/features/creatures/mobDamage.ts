/**
 * 🐂 SANDLAB (J, 9 Dec: "color size hitbox damage … from one page"): each creature's own damage, a multiplier on top of
 * the game's numbers and the Fights panel's (1 = as the game has it), by its sandbox id ("main" or a guest's id).
 */
export const MOB_DAMAGE: Record<string, number> = {};
export const damageBy = (id: string): number => MOB_DAMAGE[id] ?? 1;
export function setMobDamage(id: string, k: number): void {
  if (!isFinite(k)) return;
  const v = Math.max(0, Math.min(10, k));
  if (Math.abs(v - 1) < 1e-3) delete MOB_DAMAGE[id]; else MOB_DAMAGE[id] = v;
}

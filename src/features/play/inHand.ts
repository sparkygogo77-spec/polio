/**
 * 🎛 SANDGUN2: which gun is in his hand now (its model file), in the sandbox's Play or a round's held view, so the right
 * click wheel's Held can offer that gun's own settings (🔨 ANVILFORGE's, kept per model file in `anvil/tune`).
 */
let url: string | null = null;
const subs = new Set<() => void>();
export const gunInHand = (): string | null => url;
// Two live views may hold the same file. Restore the previous view when the top one closes.
const hands = new Map<symbol, string | null>();
function refreshHand() {
  const next = Array.from(hands.values()).at(-1) ?? null;
  if (next === url) return;
  url = next;
  for (const f of subs) f();
}
export function setGunInHand(u: string | null, owner: symbol) {
  hands.delete(owner);
  hands.set(owner, u);
  refreshHand();
}
export function releaseGunInHand(owner: symbol) {
  if (hands.delete(owner)) refreshHand();
}
export function onGunInHand(f: () => void): () => void { subs.add(f); return () => { subs.delete(f); }; }

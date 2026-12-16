/**
 * 🎛 SANDGUN2: which gun is in his hand now (its model file), in the sandbox's Play or a round's held view, so the right
 * click wheel's Held can offer that gun's own settings (🔨 ANVILFORGE's, kept per model file in `anvil/tune`).
 */
let url: string | null = null;
const subs = new Set<() => void>();
export const gunInHand = (): string | null => url;
export function setGunInHand(u: string | null) { if (u === url) return; url = u; for (const f of subs) f(); }
export function onGunInHand(f: () => void): () => void { subs.add(f); return () => { subs.delete(f); }; }

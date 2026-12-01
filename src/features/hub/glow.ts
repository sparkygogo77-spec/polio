/**
 * 🎬 SIMONE part 3 (J's mark on dark_lantern, 1 Dec 20:27: "I have a glowing animation that should be put in here with the
 * models controls … controls for the glow and its strength"): a lantern's glow is its own file beside it
 * (`dark_lantern_glow.glb` next to `dark_lantern.glb`); the model view puts it on the lantern. Import-free.
 */

/** The glow file's address for a lantern's address (Helper `?path=` or a plain path), or null when it is not a lantern or is the glow itself. */
export function glowUrl(url: string): string | null {
  const swap = (p: string) => (/lantern[^/]*\.glb$/i.test(p) && !/_glow\.glb$/i.test(p) ? p.replace(/\.glb$/i, "_glow.glb") : null);
  try {
    const u = new URL(url, "http://x");
    const path = u.searchParams.get("path");
    if (path) { const g = swap(path); if (!g) return null; u.searchParams.set("path", g); return /^https?:/i.test(url) ? u.toString() : `${u.pathname}${u.search}`; }
  } catch { /* a plain path */ }
  const [base, q] = url.split("?");
  const g = swap(base ?? "");
  return g ? (q ? `${g}?${q}` : g) : null;
}

/** Glow strength 0..3 → the glow layer's opacity and its light's intensity (1 = as the file has it). */
export function glowLevels(f: number): { opacity: number; light: number } {
  const k = Math.max(0, Math.min(3, f));
  return { opacity: Math.min(1, 0.85 * k), light: 6 * k };
}

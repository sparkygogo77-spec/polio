/**
 * 🖥 CPANEL7 (J, 7 Dec: "changing the hue put a colored box over it when it should grab the font"): what a board part's
 * colour and font mean for a LIVE part: the colour of its WORDS (its words' colour, else its fill's) and its font family,
 * never a box behind them. Import-free, so a check runs it with node.
 */
const HEX = /^(#[0-9a-f]{3,8}|rgba?\([^)]+\)|hsla?\([^)]+\)|oklch\([^)]+\)|oklab\([^)]+\))$/i;
export function wordsLook(s: { colour?: unknown; font?: unknown }): { color?: string; font?: string } {
  const c = (s.colour ?? {}) as Record<string, string>;
  const ok = (v: unknown) => (typeof v === "string" && HEX.test(v.trim()) ? v.trim() : undefined);
  const color = ok(c.text) ?? ok(c.muted) ?? ok(c.bg) ?? ok(c.surface);
  const f = (s.font ?? {}) as { stack?: string; family?: string };
  const font = f.stack || f.family || undefined;
  return { ...(color ? { color } : {}), ...(font ? { font } : {}) };
}

/**
 * 🖥 CPANEL7 (J, 7 Dec: "changing the hue put a colored box over it when it should grab the font"): what a board part's
 * colour and font mean for a LIVE part: the colour of its WORDS (its words' colour, else its fill's) and its font family,
 * never a box behind them. Import-free, so a check runs it with node.
 *
 * 🎨 HUEFONT (J, 7 Dec 06:00: "only some of the fonts work"): the board keeps a family by its NAME ("display",
 * "handwritten"), which is no CSS font: only "serif" and "monospace" happened to work. The name goes through
 * `families` (the board's own `FAMILY`) to its stack; a carried face goes first. Size (the board's multiple),
 * weight and align (`text.align`) ride along: "about none of these settings work on the interface setting, align included".
 */
const HEX = /^(#[0-9a-f]{3,8}|rgba?\([^)]+\)|hsla?\([^)]+\)|oklch\([^)]+\)|oklab\([^)]+\))$/i;
export type Words = { color?: string; font?: string; scale?: number; weight?: number; align?: "left" | "center" | "right" | "justify" };
export function wordsLook(s: { colour?: unknown; font?: unknown; text?: unknown }, families: Record<string, string> = {}): Words {
  const c = (s.colour ?? {}) as Record<string, string>;
  const ok = (v: unknown) => (typeof v === "string" && HEX.test(v.trim()) ? v.trim() : undefined);
  const color = ok(c.text) ?? ok(c.muted) ?? ok(c.bg) ?? ok(c.surface);
  const f = (s.font ?? {}) as { stack?: string; family?: string; face?: string; size?: number; weight?: number };
  const fam = f.family ? families[f.family] ?? (/[,'"]/.test(f.family) ? f.family : undefined) : undefined;
  const font = f.stack || (f.face ? `"${f.face}"${fam ? `, ${fam}` : ", ui-sans-serif, sans-serif"}` : fam) || undefined;
  const scale = typeof f.size === "number" && Number.isFinite(f.size) && f.size > 0 && f.size !== 1 ? f.size : undefined;
  const weight = typeof f.weight === "number" && f.weight >= 100 && f.weight <= 900 ? f.weight : undefined;
  const a = ((s.text ?? {}) as { align?: string }).align;
  const align = a === "center" || a === "justify" ? a : a === "right" || a === "end" ? "right" : a === "left" || a === "start" ? "left" : undefined;
  const out: Words = {};
  if (color) out.color = color;
  if (font) out.font = font;
  if (scale) out.scale = scale;
  if (weight) out.weight = weight;
  if (align) out.align = align;
  return out;
}
/** The look as CSS on the board's copy: put on the part and on everything inside it, so an inner run's own style cannot keep the old look. */
export function wordsCss(w: Words): Record<string, string> {
  const css: Record<string, string> = {};
  if (w.color) { css.color = w.color; css["-webkit-text-fill-color"] = w.color; }
  if (w.font) css["font-family"] = w.font;
  if (w.weight) css["font-weight"] = String(w.weight);
  if (w.align) css["text-align"] = w.align;
  return css;
}

/**
 * 🎨 PANERIM (J, 4 Dec 2026: "the color behind the icon should contrast and it should be the color of the whole pane
 * except the rim"): a chat pane's body is its kit's colour, deepened until the kit icon (drawn in the pure colour) and
 * the white words both read on it. The rim alone says the state.
 *
 * Import-free on purpose: node runs it straight in `tests/panerim-fill.mjs`.
 */
export type Rgb = [number, number, number];

const INK_BLACK: Rgb = [7, 4, 15];
export const NO_KIT_FILL = "rgb(12, 10, 24)";
export const ICON_RATIO = 3.2;
export const WORDS_RATIO = 4.5;

/** "#rgb", "#rrggbb" or "hsl(h s% l%)" (a kit nobody coloured). Null: not a colour we can measure. */
export function rgbOf(c: string): Rgb | null {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c.trim())?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((h) => h + h).join("") : hex;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Rgb;
  }
  const m = /^hsl\(\s*([\d.]+)[\s,]+([\d.]+)%[\s,]+([\d.]+)%\s*\)$/i.exec(c.trim());
  if (!m) return null;
  const h = Number(m[1]), s = Number(m[2]) / 100, l = Number(m[3]) / 100;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4)];
}

const lum = (c: Rgb) => {
  const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * 🔀 STARTSWAP line 3 (J, 7 Dec: "use a very dark colored version of the color here surrounding the icon of each chat
 * pane so each chat is easily identifiable"): the share of the colour a pane's ground takes at most.
 */
export const PANE_DEEP = 0.24;

/** The strongest share of the kit colour (from `most`, half by default, down) that still keeps icon and words readable. */
export function paneFill(kitColour: string | null | undefined, most = 0.5): string {
  const kit = kitColour ? rgbOf(kitColour) : null;
  if (!kit) return NO_KIT_FILL;
  for (let share = most; share > 0; share -= 0.02) {
    const fill = kit.map((v, i) => Math.round(v * share + INK_BLACK[i]! * (1 - share))) as Rgb;
    if (contrast(kit, fill) >= ICON_RATIO && contrast([255, 255, 255], fill) >= WORDS_RATIO) return `rgb(${fill.join(", ")})`;
  }
  return NO_KIT_FILL;
}

/**
 * 🔤 PANELFONT (J, 10 Dec 19:46: "give me backgrounds of each chat panes within the indicator ring instead of this blue
 * background that is a faded dark color of the opposite color spectrum of this font that contrasts well but its dark
 * like the current blue we have to allow things to pop on it"): the ground of a chat pane is the name's colour turned
 * to the opposite side of the wheel, faded and darkened to the old blue's depth, so the name and white words pop on it.
 */
export function oppositeDark(nameColour: string | null | undefined): string {
  const c = nameColour ? rgbOf(nameColour) : null;
  if (!c) return NO_KIT_FILL;
  const [r, g, b] = c.map((v) => v / 255) as Rgb;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d < 0.08) return NO_KIT_FILL;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 540) % 360;
  /* Faded (low saturation) and dark: the old ground's lightness, about 7 %. */
  const s = 0.45, l = 0.085;
  const k = (n: number) => (n + h / 30) % 12;
  const f = (n: number) => Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  const fill: Rgb = [f(0), f(8), f(4)];
  return contrast([255, 255, 255], fill) >= WORDS_RATIO ? `rgb(${fill.join(", ")})` : NO_KIT_FILL;
}

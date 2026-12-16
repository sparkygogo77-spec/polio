/**
 * 🏷 ICONS3 (J, 16 Dec 2026, note 150: "allow me to change fonts so theyre cycled taht way, cycle through a certain amount
 * of fonts and icons"): the live chart's names and its step icons each cycle through a few looks; one press moves to the
 * next, and the choice is kept in this browser. Import-free: tests/icons3.mjs reads it under Node.
 */
export const CHART_FONTS = [
  { id: "inter", name: "Inter", css: "Inter, system-ui, sans-serif" },
  { id: "bahn", name: "Bahnschrift", css: "Bahnschrift, 'DIN Alternate', 'Arial Narrow', sans-serif" },
  { id: "segoe", name: "Segoe Display", css: "'Segoe UI Variable Display', 'Segoe UI', sans-serif" },
  { id: "mono", name: "Cascadia Mono", css: "'Cascadia Mono', Consolas, ui-monospace, monospace" },
  { id: "serif", name: "Georgia", css: "Georgia, 'Times New Roman', serif" },
  { id: "round", name: "Trebuchet", css: "'Trebuchet MS', 'Segoe UI', sans-serif" },
] as const;
/** How a step's icon stands on its line: a dark box with a coloured edge, a solid disc, or the icon alone, glowing. */
export const CHART_ICONS = [
  { id: "box", name: "Boxes" },
  { id: "disc", name: "Discs" },
  { id: "bare", name: "Icons alone" },
] as const;
export type ChartFont = (typeof CHART_FONTS)[number]["id"];
export type ChartIcons = (typeof CHART_ICONS)[number]["id"];
export interface ChartLook { font: ChartFont; icons: ChartIcons }
export const CHART_LOOK: ChartLook = { font: "inter", icons: "box" };
export const CHART_LOOK_KEY = "polio.liveChart.look";

export function readChartLook(raw: string | null | undefined): ChartLook {
  try {
    const v = JSON.parse(raw ?? "null") as Partial<ChartLook> | null;
    return {
      font: CHART_FONTS.some((f) => f.id === v?.font) ? (v!.font as ChartFont) : CHART_LOOK.font,
      icons: CHART_ICONS.some((f) => f.id === v?.icons) ? (v!.icons as ChartIcons) : CHART_LOOK.icons,
    };
  } catch { return { ...CHART_LOOK }; }
}
/** The next one round the ring (back to the first after the last). */
export function cycled<T extends { id: string }>(list: readonly T[], now: string, step = 1): T["id"] {
  const i = list.findIndex((x) => x.id === now);
  return list[(((i < 0 ? 0 : i) + step) % list.length + list.length) % list.length]!.id;
}
export const fontCss = (id: ChartFont) => CHART_FONTS.find((f) => f.id === id)?.css ?? CHART_FONTS[0].css;

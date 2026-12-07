/**
 * 📊 USAGEKITS (J, 6 Dec 2026: "i want them as a set of colored icons one color is fine the shape and design line
 * architecture variation is what i care about for iterations not color or orientation").
 *
 * Pure data, no React, so tests/usagekits.mjs and the round's pictures read it without a page. One motif per kit (a path
 * on a 24 x 24 grid), drawn four ways: the sets differ in SHAPE and LINE ARCHITECTURE only, never in colour (the kit's
 * own colour) and never in orientation (every motif stands upright).
 *   A  Hairline: a bare glyph, thin straight-cut lines, mitred corners (technical drawing).
 *   B  Heavy: the glyph in thick rounded line with a soft solid body inside (a sticker).
 *   C  Hex plate: the thin glyph inside a hexagon outline (a stamped plate).
 *   D  Twin line: the glyph drawn as two parallel lines (a wide stroke with a dark channel cut down it), in a dashed ring.
 */
export type IconSet = "A" | "B" | "C" | "D";
export const SET_IDS: IconSet[] = ["A", "B", "C", "D"];
export const SETS: Record<IconSet, { name: string; words: string }> = {
  A: { name: "Hairline", words: "A bare glyph in thin, straight-cut lines." },
  B: { name: "Heavy", words: "Thick rounded lines with a soft solid body." },
  C: { name: "Hex plate", words: "The thin glyph inside a hexagon outline." },
  D: { name: "Twin line", words: "Each line drawn as two parallel lines, in a dashed ring." },
};
/** My pick, until J chooses. */
export const DEFAULT_SET: IconSet = "A";

const ring = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

/** The kits that have a drawn motif; any other kit falls back to its lucide icon. */
export const MOTIFS: Record<string, { name: string; d: string; closed?: string }> = {
  coordinator: { name: "Coordinator", d: "M3 18L5 7l4.5 5L12 5l2.5 7L19 7l2 11zM3 21h18", closed: "M3 18L5 7l4.5 5L12 5l2.5 7L19 7l2 11z" },
  "builder-lane": { name: "Builder", d: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12v9M12 12l8-4.5M12 12L4 7.5", closed: "M12 3l8 4.5v9L12 21l-8-4.5v-9z" },
  "console-lane": { name: "Console", d: "M3 5h18v14H3zM7 10l3 2.5L7 15M12 15.5h5", closed: "M3 5h18v14H3z" },
  "harness-lane": { name: "Harness", d: `M9 3h6l6 6v6l-6 6H9l-6-6V9zM${12 + 3} 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0`, closed: "M9 3h6l6 6v6l-6 6H9l-6-6V9z" },
  "modelling-lane": { name: "Modelling", d: "M12 3l9 16H3zM12 3v16M7.5 11h9", closed: "M12 3l9 16H3z" },
  "research-lane": { name: "Research", d: `${ring(10, 10, 6)}M14.5 14.5L20 20`, closed: ring(10, 10, 6) },
  "research-chat": { name: "Research chat", d: "M4 5h16v11h-9l-5 4v-4H4zM8 9h8M8 12h5", closed: "M4 5h16v11h-9l-5 4v-4H4z" },
  "timeline-chat": { name: "Timeline", d: `M3 12h18M6 12V6M12 12v6M18 12V6${ring(6, 5, 1.2)}${ring(12, 19, 1.2)}${ring(18, 5, 1.2)}`, closed: "M3 9h18v6H3z" },
  "drawing-loop": { name: "Drawing loop", d: "M20 12a8 8 0 1 1-3-6.2M20 4v5h-5M9 15l1-4 5-5 3 3-5 5z", closed: "M9 15l1-4 5-5 3 3-5 5z" },
  "merge-request": { name: "Merge request", d: `M6 7.5v9M6 8c0 5 12 2 12 4.5${ring(6, 5, 2.5)}${ring(6, 19, 2.5)}${ring(18, 15, 2.5)}`, closed: ring(18, 15, 2.5) },
  core: { name: "Every chat", d: `${ring(12, 12, 8)}${ring(12, 12, 2.5)}`, closed: ring(12, 12, 8) },
};
export const hasMotif = (id: string) => id in MOTIFS;

export type Part = { d: string; stroke?: string; fill?: string; width: number; cap: "butt" | "round" | "square"; join: "miter" | "round"; dash?: string; opacity?: number };
/** The drawn parts of one kit's icon in one set, bottom to top; `dark` is the channel colour of set D. */
export function parts(set: IconSet, id: string, colour: string, dark = "#07040f"): Part[] {
  const m = MOTIFS[id];
  if (!m) return [];
  if (set === "A") return [{ d: m.d, stroke: colour, width: 1.5, cap: "butt", join: "miter" }];
  if (set === "B") return [{ d: m.closed ?? m.d, fill: colour, opacity: 0.28, width: 0, cap: "round", join: "round" }, { d: m.d, stroke: colour, width: 3, cap: "round", join: "round" }];
  if (set === "C") return [{ d: "M12 1.5l9.5 5.5v10L12 22.5 2.5 17V7z", stroke: colour, width: 1.2, cap: "butt", join: "miter", opacity: 0.8 }, { d: m.d, stroke: colour, width: 1.4, cap: "butt", join: "miter" }];
  return [
    { d: ring(12, 12, 11), stroke: colour, width: 0.9, cap: "butt", join: "round", dash: "1.2 2.2", opacity: 0.7 },
    { d: m.d, stroke: colour, width: 3.4, cap: "butt", join: "miter" },
    { d: m.d, stroke: dark, width: 1.2, cap: "butt", join: "miter" },
  ];
}

/** C draws the glyph smaller so it sits inside its hexagon. */
export const scaleOf = (set: IconSet) => (set === "C" ? 0.62 : set === "D" ? 0.66 : 1);

/** One icon as an SVG string (the round's pictures and the test use this; the page draws the same parts). */
export function svgOf(set: IconSet, id: string, colour: string, size = 96): string {
  const ps = parts(set, id, colour);
  const s = scaleOf(set), frame = set === "C" || set === "D";
  const body = ps.map((p, i) => {
    const glyph = frame && i > 0 && !(set === "D" && i === 0);
    const attrs = `d="${p.d}" fill="${p.fill ?? "none"}"${p.stroke ? ` stroke="${p.stroke}" stroke-width="${p.width}" stroke-linecap="${p.cap}" stroke-linejoin="${p.join}"` : ""}${p.dash ? ` stroke-dasharray="${p.dash}"` : ""}${p.opacity ? ` opacity="${p.opacity}"` : ""} fill-rule="evenodd"`;
    return glyph ? `<g transform="translate(${12 - 12 * s} ${12 - 12 * s}) scale(${s})"><path ${attrs}/></g>` : `<path ${attrs}/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}">${body}</svg>`;
}

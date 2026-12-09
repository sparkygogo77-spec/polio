/**
 * 🔣 ICONROUND (J, 8 Dec 2026, on the USAGEKITS round: "all too similar but variation of art type is getting better the
 * symbols need to change too"; 6 Dec: "one color is fine ... not color or orientation"; 7 Dec: "art style").
 *
 * Pure data, no React, so tests and the round's pictures read it without a page. Each set is its own SYMBOL FAMILY drawn
 * in its own ART STYLE, so a kit wears a different picture in every set (USAGEKITS drew one motif four ways; J scrapped it).
 * One colour per kit (the kit's own; the dark is the page's black, used as a cut), every drawing upright (no rotation).
 *   A  Workshop, linocut: tools cut from a solid block, with dark carved lines.
 *   B  Nature, paper cut: flat cut-out shapes lifted off the page on a soft shadow.
 *   C  Game, pixel art: 12 x 12 pixel sprites, two shades.
 *   D  Space, blueprint: thin drafted lines, node dots and dashed guide lines.
 */
export type IconSet = "A" | "B" | "C" | "D";
export const SET_IDS: IconSet[] = ["A", "B", "C", "D"];
export const SETS: Record<IconSet, { name: string; words: string }> = {
  A: { name: "Workshop · linocut", words: "Tools cut from a solid block, with carved dark lines." },
  B: { name: "Nature · paper cut", words: "Flat cut-out shapes from nature, lifted on a shadow." },
  C: { name: "Game · pixel art", words: "Little 12 x 12 game sprites in two shades." },
  D: { name: "Space · blueprint", words: "Thin drafted lines with node dots and dashed guides." },
};
/** My pick, until J chooses. */
export const DEFAULT_SET: IconSet = "A";

/** The kits that have a drawn icon; any other kit falls back to its lucide icon. `pictures` names each set's symbol. */
export const MOTIFS: Record<string, { name: string; pictures: Record<IconSet, string> }> = {
  coordinator: { name: "Coordinator", pictures: { A: "megaphone", B: "tree", C: "crown", D: "planet with orbit" } },
  "builder-lane": { name: "Builder", pictures: { A: "hammer", B: "honeycomb", C: "brick wall", D: "rocket" } },
  "console-lane": { name: "Console", pictures: { A: "gauge", B: "nest with eggs", C: "arcade machine", D: "radar" } },
  "harness-lane": { name: "Harness", pictures: { A: "wrench", B: "spider web", C: "shield", D: "satellite" } },
  "modelling-lane": { name: "Modelling", pictures: { A: "vase on a wheel", B: "mountains", C: "gem", D: "wire globe" } },
  "research-lane": { name: "Research", pictures: { A: "torch", B: "mushroom", C: "potion", D: "telescope" } },
  "research-chat": { name: "Research chat", pictures: { A: "telephone", B: "bird", C: "letter", D: "antenna" } },
  "timeline-chat": { name: "Timeline", pictures: { A: "hourglass", B: "tree rings", C: "stairs to a flag", D: "moon phases" } },
  "drawing-loop": { name: "Drawing loop", pictures: { A: "pencil", B: "quill", C: "brush", D: "comet loop" } },
  "merge-request": { name: "Merge request", pictures: { A: "riveted plates", B: "rivers joining", C: "key", D: "orbits meeting" } },
  core: { name: "Every chat", pictures: { A: "gear", B: "sun", C: "star", D: "sparkle" } },
};
export const hasMotif = (id: string) => id in MOTIFS;

export type Part = {
  d: string; stroke?: string; fill?: string; width: number; cap: "butt" | "round" | "square"; join: "miter" | "round";
  dash?: string; opacity?: number; /** a shift, for set B's shadow (never a turn) */ at?: [number, number];
};

/* ── path helpers (24 x 24 grid) ── */
const f = (n: number) => +n.toFixed(2);
const ring = (cx: number, cy: number, r: number) => `M${f(cx - r)} ${f(cy)}a${r} ${r} 0 1 0 ${f(2 * r)} 0a${r} ${r} 0 1 0 ${f(-2 * r)} 0z`;
const oval = (cx: number, cy: number, rx: number, ry: number) => `M${f(cx - rx)} ${f(cy)}a${rx} ${ry} 0 1 0 ${f(2 * rx)} 0a${rx} ${ry} 0 1 0 ${f(-2 * rx)} 0z`;
const poly = (pts: [number, number][]) => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}z`;
const around = (cx: number, cy: number, n: number, r: (i: number) => number, a0 = -Math.PI / 2) =>
  Array.from({ length: n }, (_, i) => { const a = a0 + (2 * Math.PI * i) / n; return [cx + r(i) * Math.cos(a), cy + r(i) * Math.sin(a)] as [number, number]; });
const star = (cx: number, cy: number, ro: number, ri: number, n: number) => poly(around(cx, cy, 2 * n, (i) => (i % 2 ? ri : ro)));
const hex = (cx: number, cy: number, r: number) => poly(around(cx, cy, 6, () => r));
/** A gear: n teeth, each a flat-topped bump. */
const gear = (cx: number, cy: number, ro: number, ri: number, n: number) => {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (2 * Math.PI * i) / n - Math.PI / 2, w = Math.PI / n;
    for (const [da, r] of [[-w * 0.95, ri], [-w * 0.5, ro], [w * 0.5, ro], [w * 0.95, ri]] as [number, number][]) pts.push([cx + r * Math.cos(a + da), cy + r * Math.sin(a + da)]);
  }
  return poly(pts);
};
/** An arc of an upright ellipse from angle a0 to a1 (degrees, clockwise). */
const earc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number) => {
  const P = (a: number) => `${f(cx + rx * Math.cos((a * Math.PI) / 180))} ${f(cy + ry * Math.sin((a * Math.PI) / 180))}`;
  return `M${P(a0)}A${rx} ${ry} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${P(a1)}`;
};
/** Pixel art: rows of 12 cells, 2 units each. '#' the colour, '+' the colour faded, 'o' the dark. */
const pixels = (rows: string[], top = 0) => {
  const out: Record<string, string> = { "#": "", "+": "", o: "" };
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch in out) out[ch] += `M${x * 2} ${(y + top) * 2}h2v2h-2z`; }));
  return out;
};

/* ── the four styles' pens ── */
type Pen = { c: string; k: string };
const A_ = {
  solid: (p: Pen, d: string, opacity?: number): Part => ({ d, fill: p.c, width: 0, cap: "butt", join: "miter", opacity }),
  cut: (p: Pen, d: string, w = 1.1): Part => ({ d, stroke: p.k, width: w, cap: "round", join: "round" }),
  cutFill: (p: Pen, d: string): Part => ({ d, fill: p.k, width: 0, cap: "butt", join: "miter" }),
  line: (p: Pen, d: string, w = 1.6): Part => ({ d, stroke: p.c, width: w, cap: "round", join: "round" }),
};
const SHADOW: [number, number] = [1.1, 1.3];
const B_ = {
  /** a cut-out shape: its shadow, then the shape */
  shape: (p: Pen, d: string, edge = false): Part[] => [
    { d, fill: p.c, width: 0, cap: "round", join: "round", opacity: 0.32, at: SHADOW },
    { d, fill: p.c, width: edge ? 0.8 : 0, stroke: edge ? p.k : undefined, cap: "round", join: "round" },
  ],
  /** a cut-out strip */
  strip: (p: Pen, d: string, w = 1.5): Part[] => [
    { d, stroke: p.c, width: w, cap: "round", join: "round", opacity: 0.32, at: SHADOW },
    { d, stroke: p.c, width: w, cap: "round", join: "round" },
  ],
  detail: (p: Pen, d: string, w = 0.85): Part => ({ d, stroke: p.k, width: w, cap: "round", join: "round" }),
  dots: (p: Pen, d: string): Part => ({ d, fill: p.k, width: 0, cap: "round", join: "round" }),
};
const C_ = (p: Pen, rows: string[], top = 0): Part[] => {
  const px = pixels(rows, top);
  return [
    px["#"] && { d: px["#"], fill: p.c, width: 0, cap: "butt", join: "miter" },
    px["+"] && { d: px["+"], fill: p.c, width: 0, cap: "butt", join: "miter", opacity: 0.45 },
    px.o && { d: px.o, fill: p.k, width: 0, cap: "butt", join: "miter" },
  ].filter(Boolean) as Part[];
};
const D_ = {
  line: (p: Pen, d: string, w = 1.15): Part => ({ d, stroke: p.c, width: w, cap: "round", join: "round" }),
  guide: (p: Pen, d: string): Part => ({ d, stroke: p.c, width: 0.55, cap: "butt", join: "round", dash: "1 1.6", opacity: 0.6 }),
  dot: (p: Pen, x: number, y: number, r = 0.95): Part => ({ d: ring(x, y, r), fill: p.c, width: 0, cap: "round", join: "round" }),
  fill: (p: Pen, d: string, opacity = 1): Part => ({ d, fill: p.c, width: 0, cap: "round", join: "round", opacity }),
};

/* ── the drawings ── */
type Draw = (p: Pen) => Part[];
const DRAW: Record<IconSet, Record<string, Draw>> = {
  /* A · Workshop, linocut */
  A: {
    coordinator: (p) => [A_.solid(p, "M3 9.5h4.5L17 4v16l-9.5-5.5H3z"), A_.solid(p, "M6 14.5h3.2l1.3 5.5H7.6z"), A_.cut(p, "M7.5 10v4", 1.2), A_.cut(p, "M13.5 7.5v9", 0.8),
      A_.line(p, "M19.3 9.2a4 4 0 0 1 0 5.6"), A_.line(p, "M21.3 7a7.4 7.4 0 0 1 0 10", 1.2)],
    "builder-lane": (p) => [A_.solid(p, "M3 4h10v5.5H3z"), A_.solid(p, "M13 4.6c3.4 0 6.4 1.4 8 4.4-2.2-1-5-1.5-8-1.3z"), A_.solid(p, "M6.5 9.5h3.4l.6 11.5H5.9z"), A_.cut(p, "M5 6.8h6"), A_.cut(p, "M8.2 12.5v6"), A_.line(p, "M13.5 21.4h7", 1.2)],
    "console-lane": (p) => [A_.solid(p, "M10 2h4v2.6h-4z"), A_.solid(p, ring(12, 13, 9)),
      ...around(12, 13, 7, () => 0, (200 * Math.PI) / 180).map((_, i) => { const a = ((200 + i * 23.3) * Math.PI) / 180; return A_.cut(p, `M${f(12 + 5.6 * Math.cos(a))} ${f(13 + 5.6 * Math.sin(a))}L${f(12 + 7.3 * Math.cos(a))} ${f(13 + 7.3 * Math.sin(a))}`, 1); }),
      A_.cut(p, "M12 13l4.3-4.6", 1.8), A_.cutFill(p, ring(12, 13, 1.5)), A_.cut(p, "M9 18.5h6", 1)],
    "harness-lane": (p) => [A_.line(p, "M5 19.2l8.2-8.2", 3.8), A_.solid(p, ring(15.5, 8.5, 5)), { d: "M15.5 8.5L20.5 3.5", stroke: p.k, width: 3, cap: "butt", join: "miter" }, A_.cutFill(p, ring(15.5, 8.5, 1.7)), A_.cut(p, "M6.6 17.6l3.6-3.6", 0.9)],
    "modelling-lane": (p) => [A_.solid(p, "M9 3h6v1.5c0 1.5 4 3.5 4 8s-2.5 6-3.5 7h-7c-1-1-3.5-2.5-3.5-7s4-6.5 4-8z"), A_.line(p, "M3 21.4h18", 1.8), A_.cut(p, "M5.8 11h12.4"), A_.cut(p, "M6.3 14.6h11.4"), A_.cut(p, "M10.3 4h3.4", 0.8)],
    "research-lane": (p) => [A_.solid(p, "M2.5 10h7l3-2.2v8.4l-3-2.2h-7z"), A_.solid(p, "M13.5 8L21.5 4v16l-8-4z", 0.45), A_.cut(p, "M4.5 12h3", 1.2), A_.cut(p, "M11 9.6v4.8", 0.8)],
    "research-chat": (p) => [A_.solid(p, "M7 3h2.6l1.3 5-2.2 1.6c1 2.4 2.8 4.2 5.2 5.2l1.6-2.2 5 1.3V17c0 2.2-1.8 4-4 4C9.6 21 3 14.4 3 7.5 3 5 4.7 3 7 3z"),
      A_.cut(p, "M6.2 5.2c-.8.8-1 2-.8 3", 0.9), A_.cut(p, "M18.8 18.4c-.8.6-1.8.8-2.8.6", 0.9), A_.line(p, "M15 3.5a5.5 5.5 0 0 1 5.5 5.5", 1.4), A_.line(p, "M15 6.6a2.4 2.4 0 0 1 2.4 2.4", 1.2)],
    "timeline-chat": (p) => [A_.solid(p, "M6.5 3.5h11v1.8c0 3.2-3.6 4.9-3.6 6.7s3.6 3.5 3.6 6.7v1.8h-11v-1.8c0-3.2 3.6-4.9 3.6-6.7S6.5 8.5 6.5 5.3z"),
      A_.cutFill(p, "M8.5 5.5h7c-.4 2-2.6 3.2-3.5 4.6-.9-1.4-3.1-2.6-3.5-4.6z"), A_.cutFill(p, "M9 15.6c.8-.9 2-1.6 3-2.3 1 .7 2.2 1.4 3 2.3z"), A_.line(p, "M4.5 2.6h15M4.5 21.4h15")],
    "drawing-loop": (p) => [A_.solid(p, "M4 20l1.2-5L15.5 4.7l3.8 3.8L9 18.8z"), A_.cut(p, "M13.8 6.4l3.8 3.8"), A_.cut(p, "M5.4 15.2l3.4 3.4"), A_.cutFill(p, "M4 20l.6-2.6 2 2z"), A_.line(p, "M12.5 21.2h8", 1.3)],
    "merge-request": (p) => [A_.solid(p, "M3 4h12v10H3z"), { d: "M9 10h12v10H9z", fill: p.c, stroke: p.k, width: 1.2, cap: "butt", join: "miter" },
      A_.cutFill(p, `${ring(11.2, 12, 0.95)}${ring(13.6, 12, 0.95)}${ring(5.5, 6.5, 0.95)}${ring(18.5, 17.5, 0.95)}`)],
    core: (p) => [A_.solid(p, `${gear(12, 12, 10.5, 8, 8)}${ring(12, 12, 3)}`), A_.cut(p, ring(12, 12, 5.4), 0.9)],
  },
  /* B · Nature, paper cut */
  B: {
    coordinator: (p) => [...B_.shape(p, "M6.6 13.6a4 4 0 0 1-.6-7.7A5 5 0 0 1 15.6 4.2a4.3 4.3 0 0 1 2.6 8.1 3.6 3.6 0 0 1-3.2 1.3z"), ...B_.shape(p, "M10.8 13h2.4l.6 7.3h-3.6z"), ...B_.strip(p, "M5 21h14"),
      B_.detail(p, "M12 16.6l-2.3-2.8M12.2 15.6l2-2.2")],
    "builder-lane": (p) => [...B_.shape(p, hex(7.8, 8.5, 4)), ...B_.shape(p, hex(15.2, 8.5, 4)), ...B_.shape(p, hex(11.5, 15, 4)), B_.detail(p, `${hex(7.8, 8.5, 2.1)}${hex(11.5, 15, 2.1)}`)],
    "console-lane": (p) => [...B_.shape(p, oval(12, 9.6, 2.3, 3.2), true), ...B_.shape(p, oval(8.3, 10.8, 2.2, 3), true), ...B_.shape(p, oval(15.7, 10.8, 2.2, 3), true),
      ...B_.shape(p, "M2.8 12.6h18.4c0 4.8-4 8-9.2 8s-9.2-3.2-9.2-8z"), B_.detail(p, "M4.8 15.4h14.4M6.6 18h10.8", 0.8), B_.detail(p, "M7 13.2l2.6 4.6M11 13.2l2.6 4.8M15 13.2l2.4 4.2", 0.6)],
    "harness-lane": (p) => {
      const spokes = around(12, 12, 8, () => 9.6, -Math.PI / 2 + Math.PI / 8).map(([x, y]) => `M12 12L${f(x)} ${f(y)}`).join("");
      const rings = [3.4, 6, 8.6].map((r) => poly(around(12, 12, 8, () => r, -Math.PI / 2 + Math.PI / 8))).join("");
      return [...B_.strip(p, spokes, 1.2), ...B_.strip(p, rings, 1.1)];
    },
    "modelling-lane": (p) => [...B_.shape(p, ring(18.4, 5, 1.8)), ...B_.shape(p, "M2 20L9 7l4 6.5 2.6-3.6L22 20z"), B_.dots(p, "M9 7l2.3 4.2-1.3-.7-1 1-1.2-.9-1.3.7z"), B_.dots(p, "M15.6 9.9l1.7 2.6-.9-.3-.8.7-.6-.5-.8.2z")],
    "research-lane": (p) => [...B_.shape(p, "M9.6 12.6h4.8l.8 7.6H8.8z"), ...B_.shape(p, "M3 13a9 8.4 0 0 1 18 0z"), B_.dots(p, `${ring(8, 9.5, 1.3)}${ring(13, 6.8, 1.1)}${ring(16.6, 10.4, 1)}`), ...B_.strip(p, "M5 21.2h14", 1.3)],
    "research-chat": (p) => [...B_.shape(p, "M2.5 8.5c2.6.1 4.4 1.6 5.4 3.3C9 8 11.8 5.6 15.4 5.6c2.2 0 3.9 1.2 4.6 3l2 .9-2 .8c0 5-4 8.6-9 8.6-4 0-7-2.6-8-6.2z"), B_.detail(p, "M8.8 13c2 2.6 5 3.2 7.2 2.2", 0.9),
      B_.dots(p, ring(17, 8.6, 0.85)), ...B_.strip(p, "M10.5 18.5l-1 3M13.5 18.4l.5 3", 1.1)],
    "timeline-chat": (p) => [...B_.shape(p, ring(12, 12, 9.6)), B_.detail(p, `${ring(12.5, 12.3, 2)}${ring(12.4, 12.2, 4.2)}${ring(12.2, 12.1, 6.3)}${ring(12.1, 12, 8.2)}`, 0.7), B_.detail(p, "M12.6 12.2L20.4 7", 1.1)],
    "drawing-loop": (p) => [...B_.shape(p, "M20 3C11 4 6.5 9.5 5.2 18.5l2.2-1.3C8.5 13.5 10.4 11 13 9.3c-1.6 2.6-2.3 4.8-2.4 7.5C17 15.5 20 10 20 3z"), B_.detail(p, "M6 18.4L17.4 6"), ...B_.strip(p, "M3.5 21.2h7", 1.3)],
    "merge-request": (p) => [...B_.strip(p, "M5 3c0 5 2.5 7.5 7 10", 2.6), ...B_.strip(p, "M19 3c0 5-2.5 7.5-7 10", 2.6), ...B_.strip(p, "M12 13v8", 3.2)],
    core: (p) => [...B_.shape(p, star(12, 12, 10.6, 6.8, 12)), B_.detail(p, ring(12, 12, 6.2), 0.9), ...B_.shape(p, ring(12, 12, 5.2))],
  },
  /* C · Game, pixel art */
  C: {
    coordinator: (p) => C_(p, ["#...##...#..", "##..##..##..", "###.##.###..", "##########..", "##o##o##o#..", "##########..", "++++++++++.."].map((r) => "." + r.slice(0, 11)), 2),
    "builder-lane": (p) => C_(p, ["###.####.###", "+++.++++.+++", "............", "#.####.####.", "+.++++.++++.", "............", "###.####.###", "+++.++++.+++"], 2),
    "console-lane": (p) => C_(p, ["..########..", "..#++++++#..", "..########..", "..#oooooo#..", "..#o#oo+o#..", "..#oooooo#..", ".##########.", ".#o##o#o###.", "..########..", "..##oooo##..", "..########.."], 0),
    "harness-lane": (p) => C_(p, [".##########.", ".#++++#####.", ".#++++#####.", ".#++++#####.", ".##########.", ".#####++++#.", "..####+++#..", "..#####++#..", "...######...", "....####....", ".....##....."], 0),
    "modelling-lane": (p) => C_(p, ["...######...", "..#++##++#..", ".#+##++##+#.", "############", ".##+####+##.", "..##+##+##..", "...##++##...", "....####....", ".....##....."], 1),
    "research-lane": (p) => C_(p, ["....####....", "....+oo+....", "....+oo+....", "...+oooo+...", "..+oooooo+..", ".+########+.", ".+###o####+.", ".+######o#+.", ".+########+.", "..+######+..", "...++++++..."], 0),
    "research-chat": (p) => C_(p, ["############", "#o########o#", "#+o######o+#", "#++o####o++#", "#+++o##o+++#", "#++++oo++++#", "#++++++++++#", "############"], 2),
    "timeline-chat": (p) => C_(p, ["........###.", "........##..", "........#...", "........#...", "........####", "........++++", "....########", "....++++++++", "############", "++++++++++++"], 1),
    "drawing-loop": (p) => C_(p, ["..........##", ".........###", "........###.", ".......###..", "......###...", ".....++.....", "....+++.....", "...####.....", "..#####.....", "..####......", ".###........", "##.........."], 0),
    "merge-request": (p) => C_(p, [".####.......", "#++++#......", "#+oo+#######", "#+oo+#######", "#++++#..#.##", ".####...#.#."], 3),
    core: (p) => C_(p, [".....##.....", ".....##.....", "....####....", "############", ".##########.", "..########..", "...######...", "..###..###..", "..##....##..", ".##......##."], 1),
  },
  /* D · Space, blueprint */
  D: {
    coordinator: (p) => [D_.guide(p, ring(12, 12, 10.4)), D_.line(p, ring(12, 12, 4)), D_.line(p, earc(12, 12, 9.4, 3.4, 0, 180) + earc(12, 12, 9.4, 3.4, 180, 205) + earc(12, 12, 9.4, 3.4, 335, 360)), D_.dot(p, 5.1, 14.3, 1.3), D_.dot(p, 19.9, 10.3, 1.1), D_.dot(p, 12, 12, 0.7)],
    "builder-lane": (p) => [D_.guide(p, "M12 1v22"), D_.line(p, "M12 2.5c3 2.5 4 6 4 10v4H8v-4c0-4 1-7.5 4-10z"), D_.line(p, "M8 12.5l-3 3v3.5l3-2.5M16 12.5l3 3v3.5l-3-2.5"), D_.line(p, ring(12, 8.8, 1.6)), D_.line(p, "M10 16.5l2 5 2-5")],
    "console-lane": (p) => [D_.line(p, ring(12, 12, 9.5)), D_.guide(p, `${ring(12, 12, 6.3)}${ring(12, 12, 3.2)}M2.5 12h19M12 2.5v19`), D_.fill(p, "M12 12L18.7 5.3A9.5 9.5 0 0 1 21.5 12z", 0.25), D_.line(p, "M12 12L18.7 5.3"),
      D_.dot(p, 7.4, 15.6), D_.dot(p, 16.2, 14.6), D_.dot(p, 12, 12, 0.8)],
    "harness-lane": (p) => [D_.guide(p, ring(12, 12, 10.6)), D_.line(p, "M9.5 9.5h5v5h-5z"), D_.line(p, "M2.5 10h5v4h-5zM16.5 10h5v4h-5zM5 10v4M19 10v4M7.5 12h2M14.5 12h2M12 9.5V7"), D_.line(p, "M9.6 6.6a2.4 2.4 0 0 0 4.8 0"), D_.dot(p, 12, 4.4, 0.9)],
    "modelling-lane": (p) => [D_.line(p, ring(12, 12, 9)), D_.line(p, oval(12, 12, 4.2, 9)), D_.line(p, "M3 12h18"), D_.guide(p, "M4.2 7.5h15.6M4.2 16.5h15.6"), D_.dot(p, 12, 3), D_.dot(p, 12, 21), D_.dot(p, 3, 12), D_.dot(p, 21, 12)],
    "research-lane": (p) => [D_.line(p, "M3.5 10.5l12-5.5 1.6 3.6-12 5.5z"), D_.line(p, "M15.4 4.4l3.4-1.6 2.2 4.6-3.4 1.6z"), D_.line(p, "M10.4 11.4L7 21M10.8 11.4l4 9.6M10.6 11.6v9.4"), D_.guide(p, "M2 21h20"), D_.dot(p, 20.4, 13.2, 0.75), D_.dot(p, 18, 16.6, 0.6)],
    "research-chat": (p) => [D_.line(p, "M12 10.4v10.6M8.5 21l3.5-10.6L15.5 21M9.6 17.5h4.8"), D_.dot(p, 12, 9, 1.4), D_.line(p, "M8.8 5.8a4.5 4.5 0 0 0 0 6.4M15.2 5.8a4.5 4.5 0 0 1 0 6.4"), D_.guide(p, "M6 3a8.5 8.5 0 0 0 0 12M18 3a8.5 8.5 0 0 1 0 12")],
    "timeline-chat": (p) => [D_.guide(p, "M1 12h22"), ...[4, 9.33, 14.67, 20].map((x) => D_.line(p, ring(x, 12, 2.4), 1)), D_.fill(p, "M9.33 9.6a2.4 2.4 0 0 1 0 4.8z"), D_.fill(p, ring(14.67, 12, 2.4)), D_.fill(p, "M20 9.6a2.4 2.4 0 0 0 0 4.8z"),
      D_.line(p, "M4 16.5v1.5M9.33 16.5v1.5M14.67 16.5v1.5M20 16.5v1.5", 0.9)],
    "drawing-loop": (p) => [D_.guide(p, oval(12, 12, 9, 5.6)), D_.line(p, earc(12, 12, 9, 5.6, 110, 400)), D_.dot(p, 12 + 9 * Math.cos((40 * Math.PI) / 180), 12 + 5.6 * Math.sin((40 * Math.PI) / 180), 1.8), D_.line(p, "M3.5 19.5l3-2M6 21.5l2-2.6", 0.8)],
    "merge-request": (p) => [D_.guide(p, "M1.5 12h21"), D_.line(p, ring(8.5, 12, 6)), D_.line(p, ring(15.5, 12, 6)), D_.dot(p, 12, 7.13, 1.3), D_.dot(p, 12, 16.87, 1.3)],
    core: (p) => [D_.guide(p, ring(12, 12, 7)), D_.line(p, "M12 2.5l2 7.5 7.5 2-7.5 2-2 7.5-2-7.5L2.5 12l7.5-2z"), D_.dot(p, 12, 12, 1)],
  },
};

/** The drawn parts of one kit's icon in one set, bottom to top; `dark` is the page's black, used as the cut colour. */
export function parts(set: IconSet, id: string, colour: string, dark = "#07040f"): Part[] {
  const draw = DRAW[set]?.[id];
  return draw ? draw({ c: colour, k: dark }) : [];
}

/** One icon as an SVG string (the round's pictures and the tests use this; the page draws the same parts). */
export function svgOf(set: IconSet, id: string, colour: string, size = 96): string {
  const body = parts(set, id, colour).map((p) => {
    const attrs = `d="${p.d}" fill="${p.fill ?? "none"}"${p.stroke ? ` stroke="${p.stroke}" stroke-width="${p.width}" stroke-linecap="${p.cap}" stroke-linejoin="${p.join}"` : ""}${p.dash ? ` stroke-dasharray="${p.dash}"` : ""}${p.opacity ? ` opacity="${p.opacity}"` : ""} fill-rule="evenodd"`;
    return p.at ? `<path transform="translate(${p.at[0]} ${p.at[1]})" ${attrs}/>` : `<path ${attrs}/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}">${body}</svg>`;
}

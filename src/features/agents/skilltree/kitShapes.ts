/**
 * 🔣 ICONROUND (J, 8 Dec 2026, on the USAGEKITS round: "all too similar but variation of art type is getting better the
 * symbols need to change too"; 6 Dec: "one color is fine ... not color or orientation"; 7 Dec: "art style").
 *
 * Pure data, no React, so tests and the round's pictures read it without a page. Each set is its own SYMBOL FAMILY drawn
 * in its own ART STYLE, so a kit wears a different picture in every set (USAGEKITS drew one motif four ways; J scrapped it).
 * 9 Dec: J marked set A (workshop tools, linocut) "Bad attempt"; it is gone, B C D stay.
 * One colour per kit (the kit's own; the dark is the page's black, used as a cut), every drawing upright (no rotation).
 *   B  Nature, paper cut: flat cut-out shapes lifted off the page on a soft shadow.
 *   C  Game, pixel art: 12 x 12 pixel sprites, two shades.
 *   D  Space, blueprint: thin drafted lines, node dots and dashed guide lines.
 * 15 Dec 2026 (🪟 SANDFACE2): J scored B 2, C 4 (best), D 3 and wants six more, "each another drawing style" and new symbols:
 *   E  Sea, sticker: bold flat shapes, a thick dark outline and a pale halo, like a sticker.
 *   F  City night, neon: glowing tubes, a soft wide stroke under a bright line.
 *   G  Blocks, isometric: three-faced blocks at full, soft and dim.
 *   H  Street, stencil: solid shapes with gaps cut through by the dark.
 *   I  Kitchen, doodle: wobbly pen lines with a smudge of colour beside them.
 *   J  Animals, mosaic: only triangles, circles and squares, with small gaps.
 * 16 Dec 2026 (🏷 ICONS3): J scored all six 1 or 2 ("Bin it"), so E to J are gone. A new direction, from the looks he gave 9
 * (the solid colour chips with a dark symbol) and 8 (the sticky note): every icon is a solid shape in the kit's colour with
 * the symbol cut in, and the symbols say the kit's job plainly.
 *   K  Tag: the chip's arrow tag, a job tool cut in dark.
 *   L  Sticky note: a note with a folded corner and tape, what the kit makes drawn in marker.
 *   M  Coin: a round coin with a shine, a simple mark in white.
 *   N  Blocky crew: a blocky pixel head per kit, each with its own hat.
 * 16 Dec (🏷 ICONS3b): J scored K and L 4, M 3-5, N 3 ("too plain"): K to N are drawn richer (shadow, outline, light, a
 *   pressed-in symbol), and two bolder sets join them: S emblem (a shield and banner), T app tile (a long shadow).
 */
export type IconSet = "B" | "C" | "D" | "K" | "L" | "M" | "N" | "S" | "T";
export const SET_IDS: IconSet[] = ["B", "C", "D", "K", "L", "M", "N", "S", "T"];
export const SETS: Record<IconSet, { name: string; words: string }> = {
  B: { name: "Nature · paper cut", words: "Flat cut-out shapes from nature, lifted on a shadow." },
  C: { name: "Game · pixel art", words: "Little 12 x 12 game sprites in two shades." },
  D: { name: "Space · blueprint", words: "Thin drafted lines with node dots and dashed guides." },
  K: { name: "Tag · job tools", words: "The chip's arrow tag in the kit's colour, its job tool cut in dark." },
  L: { name: "Sticky note · what it makes", words: "A taped sticky note in the kit's colour, what the kit makes drawn in marker." },
  M: { name: "Coin · simple marks", words: "A shiny coin in the kit's colour with one simple white mark." },
  N: { name: "Blocky crew · pixel heads", words: "A blocky pixel head per kit, each with its own hat." },
  S: { name: "Emblem · shield and banner", words: "A lit shield in the kit's colour with a banner across, the job tool in white." },
  T: { name: "App tile · long shadow", words: "A rounded tile lit from the top, what the kit makes in white with a long shadow." },
};
/** 🏷 ICONS3's pick (K, the chip tag, nearest the chips J scored 9) until he scores round iconround-kits-3. */
export const DEFAULT_SET: IconSet = "K";

/** The kits that have a drawn icon; any other kit falls back to its lucide icon. `pictures` names each set's symbol. */
export const MOTIFS: Record<string, { name: string; pictures: Record<IconSet, string> }> = {
  coordinator: { name: "Coordinator", pictures: { B: "tree", C: "crown", D: "planet with orbit", K: "flag", L: "checklist", M: "hub with four dots", N: "head with a crown", S: "shield with a flag", T: "tile with a checklist" } },
  "builder-lane": { name: "Builder", pictures: { B: "honeycomb", C: "brick wall", D: "rocket", K: "hammer", L: "web page", M: "rising steps", N: "head in a hard hat", S: "shield with a hammer", T: "tile with a web page" } },
  "console-lane": { name: "Console", pictures: { B: "nest with eggs", C: "arcade machine", D: "radar", K: "game pad", L: "terminal prompt", M: "brackets", N: "head in a headset", S: "shield with a game pad", T: "tile with a terminal prompt" } },
  "harness-lane": { name: "Harness", pictures: { B: "spider web", C: "shield", D: "satellite", K: "gear", L: "plug", M: "linked rings", N: "head in a visor helmet", S: "shield with a gear", T: "tile with a plug" } },
  "modelling-lane": { name: "Modelling", pictures: { B: "mountains", C: "gem", D: "wire globe", K: "cube", L: "triangle, circle and square", M: "triangle mesh", N: "head in a beret", S: "shield with a cube", T: "tile with a triangle, circle and square" } },
  "research-lane": { name: "Research", pictures: { B: "mushroom", C: "potion", D: "telescope", K: "magnifying glass", L: "open book", M: "target", N: "head in glasses", S: "shield with a magnifying glass", T: "tile with a open book" } },
  "research-chat": { name: "Research chat", pictures: { B: "bird", C: "letter", D: "antenna", K: "speech bubble", L: "two speech bubbles", M: "signal waves", N: "chat robot head", S: "shield with a speech bubble", T: "tile with a two speech bubbles" } },
  "timeline-chat": { name: "Timeline", pictures: { B: "tree rings", C: "stairs to a flag", D: "moon phases", K: "clock", L: "dots on a line", M: "rising dots", N: "head in a top hat", S: "shield with a clock", T: "tile with a dots on a line" } },
  "drawing-loop": { name: "Drawing loop", pictures: { B: "quill", C: "brush", D: "comet loop", K: "pencil", L: "squiggle", M: "spiral", N: "head with wild hair", S: "shield with a pencil", T: "tile with a squiggle" } },
  "merge-request": { name: "Merge request", pictures: { B: "rivers joining", C: "key", D: "orbits meeting", K: "two lines into one", L: "Y arrow", M: "two curves into one", N: "head in a party hat", S: "shield with a two lines into one", T: "tile with a Y arrow" } },
  core: { name: "Every chat", pictures: { B: "sun", C: "star", D: "sparkle", K: "lightning bolt", L: "heart", M: "asterisk", N: "head with a halo", S: "shield with a lightning bolt", T: "tile with a heart" } },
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

/** K · tag: the chip's arrow tag in the kit's colour with a punched hole; the job tool cut in the dark. */
const TAG = "M3 4.5h12.8c.5 0 .9.2 1.2.6l4.6 6.1c.3.5.3 1.1 0 1.6l-4.6 6.1c-.3.4-.7.6-1.2.6H3c-.8 0-1.5-.7-1.5-1.5V6c0-.8.7-1.5 1.5-1.5z";
const K_ = {
  tag: (p: Pen): Part[] => [{ d: TAG, fill: p.c, width: 0, cap: "round", join: "round" }, { d: ring(17.6, 12, 1.1), fill: p.k, width: 0, cap: "round", join: "round" }],
  l: (p: Pen, d: string, w = 1.9): Part => ({ d, stroke: p.k, width: w, cap: "round", join: "round" }),
  f: (p: Pen, d: string): Part => ({ d, fill: p.k, width: 0, cap: "round", join: "round" }),
  c: (p: Pen, d: string, w = 0): Part => (w ? { d, stroke: p.c, width: w, cap: "round", join: "round" } : { d, fill: p.c, width: 0, cap: "round", join: "round" }),
};
/** L · sticky note: the note in the kit's colour, a folded corner and a strip of tape; what the kit makes in dark marker. */
const L_ = {
  note: (p: Pen): Part[] => [
    { d: "M3.5 3h17v12.5l-5.5 5.5H3.5z", fill: p.c, width: 0, cap: "round", join: "round" },
    { d: "M20.5 15.5H15V21z", fill: p.k, width: 0, cap: "round", join: "round", opacity: 0.35 },
    { d: "M9 1.6h6v2.8H9z", fill: "#ffffff", width: 0, cap: "butt", join: "miter", opacity: 0.55 },
  ],
  l: (p: Pen, d: string, w = 1.8): Part => ({ d, stroke: p.k, width: w, cap: "round", join: "round" }),
  f: (p: Pen, d: string): Part => ({ d, fill: p.k, width: 0, cap: "round", join: "round" }),
};
/** M · coin: a round coin in the kit's colour, a faint inner rim and a shine; one simple mark in white. */
const M_ = {
  coin: (p: Pen): Part[] => [
    { d: ring(12, 12, 10.2), fill: p.c, width: 0, cap: "round", join: "round" },
    { d: ring(12, 12, 8.7), stroke: p.k, width: 0.9, cap: "round", join: "round", opacity: 0.35 },
    { d: "M5 8.8a7.6 7.6 0 0 1 4.6-4.4", stroke: "#ffffff", width: 1.5, cap: "round", join: "round", opacity: 0.7 },
  ],
  l: (p: Pen, d: string, w = 1.8, opacity?: number): Part => ({ d, stroke: "#ffffff", width: w, cap: "round", join: "round", ...(opacity ? { opacity } : {}) }),
  f: (p: Pen, d: string): Part => ({ d, fill: "#ffffff", width: 0, cap: "round", join: "round" }),
};
/** N · blocky crew: a 12 x 12 pixel head (C's pixels) under each kit's own hat. */
const FACE = ["..########..", "..########..", "..#oo##oo#..", "..#oo##oo#..", "..########..", "..##oooo##..", "..########..", "..++++++++.."];
const N_ = (p: Pen, hat: string[], face: Record<number, string> = {}): Part[] => C_(p, [...hat, ...FACE.map((r, i) => face[i] ?? r)], 0);

/* ── the drawings ── */
type Draw = (p: Pen) => Part[];
const DRAW: Record<IconSet, Record<string, Draw>> = {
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
  /* K · Tag, job tools */
  K: {
    coordinator: (p) => [...K_.tag(p), K_.f(p, "M5.2 6.4h1.7v11.2H5.2zM6.9 6.8h7.6l-2.1 2.8 2.1 2.8H6.9z")],
    "builder-lane": (p) => [...K_.tag(p), K_.f(p, "M4.6 7.4h7.2v3.2H4.6zM11.8 7.8l2.4-1.2v3.8l-2.4-.6z"), K_.l(p, "M8.2 10.6v6.6", 2.4)],
    "console-lane": (p) => [...K_.tag(p), K_.f(p, "M7 9.3h5c1.8 0 3 1.4 2.8 3.1l-.3 2c-.2 1.2-1.6 1.6-2.4.8L11 14.1H8l-1.1 1.1c-.8.8-2.2.4-2.4-.8l-.3-2C4 10.7 5.2 9.3 7 9.3z"), K_.c(p, "M6.6 11v2.2M5.5 12.1h2.2", 1), K_.c(p, ring(12.3, 12, 0.75))],
    "harness-lane": (p) => [...K_.tag(p), K_.f(p, star(9.5, 12, 5.4, 4.1, 8)), K_.c(p, ring(9.5, 12, 1.9))],
    "modelling-lane": (p) => [...K_.tag(p), K_.f(p, "M9.5 6.6l4.8 2.7-4.8 2.7-4.8-2.7z"), K_.l(p, "M9.5 6.6l4.8 2.7v5.4l-4.8 2.7-4.8-2.7V9.3zM9.5 12v5.4", 1.6)],
    "research-lane": (p) => [...K_.tag(p), K_.l(p, ring(8.6, 10.8, 3.3), 2.1), K_.l(p, "M11 13.2l3.6 3.6", 2.7)],
    "research-chat": (p) => [...K_.tag(p), K_.f(p, "M4.8 7.2h9.4c.7 0 1.2.5 1.2 1.2v5.4c0 .7-.5 1.2-1.2 1.2H9.4l-3 2.4v-2.4H4.8c-.7 0-1.2-.5-1.2-1.2V8.4c0-.7.5-1.2 1.2-1.2z"), K_.c(p, ring(6.8, 11.1, 0.8) + ring(9.5, 11.1, 0.8) + ring(12.2, 11.1, 0.8))],
    "timeline-chat": (p) => [...K_.tag(p), K_.l(p, ring(9.5, 12, 4.9)), K_.l(p, "M9.5 9.2V12l2.2 1.6")],
    "drawing-loop": (p) => [...K_.tag(p), K_.f(p, "M4.8 17.2l.9-3.4 7-7 2.5 2.5-7 7z"), K_.c(p, "M6.1 15.9l.4-1.4 1 1z")],
    "merge-request": (p) => [...K_.tag(p), K_.l(p, "M5.6 6.8v2.4c0 2.2 3.9 2.6 3.9 5.2v1.6M13.4 6.8v2.4c0 2.2-3.9 2.6-3.9 5.2"), K_.f(p, "M7.6 15.2h3.8l-1.9 2.6z")],
    core: (p) => [...K_.tag(p), K_.f(p, "M11 6.2l-5.6 7h3.8l-1.2 4.8 5.6-7.2H9.8z")],
  },
  /* L · Sticky note, what it makes */
  L: {
    coordinator: (p) => [...L_.note(p), L_.l(p, "M6.2 7.2l1.1 1.1 1.9-2M6.2 11.4l1.1 1.1 1.9-2M6.2 15.6l1.1 1.1 1.9-2", 1.6), L_.l(p, "M11 7.6h6M11 11.8h6M11 16h3")],
    "builder-lane": (p) => [...L_.note(p), L_.l(p, "M6 6.2h11v9.6H6zM6 8.9h11", 1.6), L_.f(p, "M7.6 10.4H11v3.8H7.6z"), L_.l(p, "M12.5 11h3M12.5 13.4h2.4", 1.4)],
    "console-lane": (p) => [...L_.note(p), L_.l(p, "M6.5 7.2l3.4 3.4-3.4 3.4M11.5 15h5.5", 2.1)],
    "harness-lane": (p) => [...L_.note(p), L_.l(p, "M9 5v3.2M14 5v3.2M7 8.2h9v2.6a4.5 4.5 0 0 1-9 0zM11.5 15.3v3")],
    "modelling-lane": (p) => [...L_.note(p), L_.l(p, "M5.6 16l2.9-5 2.9 5z", 1.6), L_.l(p, ring(14.6, 8.6, 2.4), 1.6), L_.f(p, "M13 12.6h3.6v3.6H13z")],
    "research-lane": (p) => [...L_.note(p), L_.l(p, "M11.5 7.4c-1.8-1.2-3.8-1.5-5.8-1.2v9.4c2-.3 4 0 5.8 1.2 1.8-1.2 3.8-1.5 5.8-1.2V6.2c-2-.3-4 0-5.8 1.2zM11.5 7.4v9.4", 1.6)],
    "research-chat": (p) => [...L_.note(p), L_.l(p, "M5.4 5.8h7.4v4.8H8.6l-1.8 1.8v-1.8H5.4z", 1.5), L_.f(p, "M10.6 11.4h7V16h-1.2v1.8l-2-1.8h-3.8z")],
    "timeline-chat": (p) => [...L_.note(p), L_.l(p, "M5 11h13", 1.6), L_.f(p, ring(6.8, 11, 1.5) + ring(11.5, 11, 1.5) + ring(16.2, 11, 1.5)), L_.l(p, "M6.8 13.6v2.2M11.5 8.4V6.2M16.2 13.6v2.2", 1.4)],
    "drawing-loop": (p) => [...L_.note(p), L_.l(p, "M5.2 15c1.8-4.6 3.6.8 5.6-3s3.6.8 6-4.4", 2.1), L_.f(p, ring(17.2, 7.2, 1.2))],
    "merge-request": (p) => [...L_.note(p), L_.l(p, "M6.4 5.5l5.1 5.8v5M16.6 5.5l-5.1 5.8", 1.9), L_.f(p, "M9.6 15.6h3.8l-1.9 2.6z")],
    core: (p) => [...L_.note(p), L_.f(p, "M11.5 16.8c-3.9-2.7-5.9-4.9-5.9-7.4a2.9 2.9 0 0 1 5.9-1.2 2.9 2.9 0 0 1 5.9 1.2c0 2.5-2 4.7-5.9 7.4z")],
  },
  /* M · Coin, simple marks */
  M: {
    coordinator: (p) => [...M_.coin(p), M_.l(p, "M12 7v10M7 12h10", 1.5), M_.f(p, ring(12, 12, 2.2) + ring(12, 7, 1.2) + ring(12, 17, 1.2) + ring(7, 12, 1.2) + ring(17, 12, 1.2))],
    "builder-lane": (p) => [...M_.coin(p), M_.f(p, "M6.5 16.5h3.2v-3.2H6.5zM10.4 16.5h3.2v-6h-3.2zM14.3 16.5h3.2V7.6h-3.2z")],
    "console-lane": (p) => [...M_.coin(p), M_.l(p, "M9.2 7.5l-3.4 4.5 3.4 4.5M14.8 7.5l3.4 4.5-3.4 4.5", 2), M_.l(p, "M12.9 8.2l-1.8 7.6", 1.6)],
    "harness-lane": (p) => [...M_.coin(p), M_.l(p, ring(9.8, 12, 3.3) + ring(14.2, 12, 3.3))],
    "modelling-lane": (p) => [...M_.coin(p), M_.l(p, "M12 6.4l5.6 9.8H6.4zM12 6.4V13M6.4 16.2L12 13l5.6 3.2", 1.5)],
    "research-lane": (p) => [...M_.coin(p), M_.l(p, ring(12, 12, 5.2), 1.6), M_.l(p, ring(12, 12, 2.8), 1.6), M_.f(p, ring(12, 12, 1))],
    "research-chat": (p) => [...M_.coin(p), M_.l(p, "M8.2 14.4a5.4 5.4 0 0 1 7.6 0M6 11.6a8.6 8.6 0 0 1 12 0"), M_.f(p, ring(12, 16.6, 1.3))],
    "timeline-chat": (p) => [...M_.coin(p), M_.l(p, "M7 16.4L17 7.6", 1.1, 0.6), M_.f(p, ring(7, 16.4, 1.5) + ring(10.3, 13.5, 1.5) + ring(13.7, 10.5, 1.5) + ring(17, 7.6, 1.5))],
    "drawing-loop": (p) => [...M_.coin(p), M_.l(p, "M12 12.2c.9 0 1.3-1 .7-1.7-1-1-2.8-.2-2.9 1.2-.2 2.1 2.1 3.4 4 2.7 2.5-.9 3.1-4 1.7-6.1-1.9-2.7-6.1-2.7-8 0-2.1 3.1-.6 7.7 3.1 8.6", 1.6)],
    "merge-request": (p) => [...M_.coin(p), M_.l(p, "M7.4 6.8c0 5 4.6 4 4.6 8.6M16.6 6.8c0 5-4.6 4-4.6 8.6"), M_.f(p, "M10.1 15.2h3.8L12 17.8z")],
    core: (p) => [...M_.coin(p), M_.l(p, "M12 6.4v11.2M7.2 9.2l9.6 5.6M16.8 9.2l-9.6 5.6", 2)],
  },
  /* N · Blocky crew, pixel heads */
  N: {
    coordinator: (p) => N_(p, ["..#..##..#..", "..#.####.#..", "..########..", "..++++++++.."]),
    "builder-lane": (p) => N_(p, ["....####....", "...######...", "..########..", ".##########."]),
    "console-lane": (p) => N_(p, ["...######...", "..#......#..", ".#........#.", ".#........#."], { 2: ".o#oo##oo#o.", 3: ".o#oo##oo#o.", 4: ".o########o." }),
    "harness-lane": (p) => N_(p, ["...######...", "..########..", ".##########.", ".##########."], { 2: "..oooooooo..", 3: "..oooooooo.." }),
    "modelling-lane": (p) => N_(p, ["............", "...#####....", "..#######...", ".#########.."]),
    "research-lane": (p) => N_(p, ["............", "............", "..++++++++..", "..########.."], { 2: ".oooo##oooo.", 3: "..#oo##oo#.." }),
    "research-chat": (p) => N_(p, [".....#......", "....###.....", ".....#......", "..########.."], { 5: "..##oooo##..", 6: "..##oooo##.." }),
    "timeline-chat": (p) => N_(p, ["...######...", "...######...", "...++++++...", ".##########."]),
    "drawing-loop": (p) => N_(p, ["..#.#.#.#...", ".##.##.###..", "############", "..++++++++.."]),
    "merge-request": (p) => N_(p, [".....##.....", "....####....", "...######...", "..++++++++.."]),
    core: (p) => N_(p, ["..++++++++..", ".+........+.", "..++++++++..", "............"]),
  },
  S: {},
  T: {},
};

/* ── 🏷 ICONS3b, round iconround-kits-4 (J, 16 Dec: K and L 4, M 3-5, N 3, "concept 5, execution 3, too plain"): the same
   four sets drawn richer (a drop shadow, an outline, light from the top left, a pressed-in symbol), then two bolder ones. ── */
const W = "#ffffff";
const shade = (p: Pen, d: string, opacity = 0.45, at: [number, number] = [0.8, 1]): Part => ({ d, fill: p.k, width: 0, cap: "round", join: "round", opacity, at });
const lit = (d: string, opacity = 0.28): Part => ({ d, fill: W, width: 0, cap: "round", join: "round", opacity });
/** A symbol pressed in: a pale copy a little down and right, then the symbol. */
const pressed = (ps: Part[], tone = W, opacity = 0.4): Part[] => [...ps.map((q) => ({ ...q, ...(q.stroke ? { stroke: tone } : {}), ...(q.fill && q.fill !== "none" ? { fill: tone } : {}), opacity, at: [0.45, 0.55] as [number, number] })), ...ps];
/** A symbol re-inked: the dark becomes `to`, the kit's colour becomes `c2`. */
const reink = (p: Pen, ps: Part[], to: string, c2: string, at?: [number, number]): Part[] => ps.map((q) => ({
  ...q, ...(q.stroke ? { stroke: q.stroke === p.k ? to : q.stroke === p.c ? c2 : q.stroke } : {}), ...(q.fill && q.fill !== "none" ? { fill: q.fill === p.k ? to : q.fill === p.c ? c2 : q.fill } : {}), ...(at ? { at } : {}),
}));
const PLAIN = { K: DRAW.K, L: DRAW.L, M: DRAW.M };
/** White on a pale kit colour would vanish: there the symbol is drawn in the dark. */
const onInk = (p: Pen) => { const h = p.c.replace("#", ""), v = (i: number) => parseInt(h.slice(i, i + 2), 16) || 0; return h.length === 6 && 0.299 * v(0) + 0.587 * v(2) + 0.114 * v(4) > 200 ? p.k : W; };
const each = (src: Record<string, Draw>, f: (p: Pen, sym: Part[], id: string) => Part[], skip: number): Record<string, Draw> =>
  Object.fromEntries(Object.entries(src).map(([id, d]) => [id, (p: Pen) => f(p, d(p).slice(skip), id)]));

/* K, richer: a shadow, a dark outline, a lit top band and a shaded foot, a metal eyelet with its string, the tool pressed in. */
DRAW.K = each(PLAIN.K, (p, sym) => [
  shade(p, TAG), { d: TAG, fill: p.c, stroke: p.k, width: 0.9, cap: "round", join: "round" },
  lit("M3 5h12.6c.4 0 .7.2.9.4l2 2.6H2V6c0-.6.4-1 1-1z", 0.3), shade(p, "M2 15.8h18.2l-2.7 3.3c-.2.3-.5.4-.9.4H3c-.6 0-1-.4-1-1z", 0.2, [0, 0]),
  { d: ring(17.6, 12, 1.35), fill: p.k, stroke: W, width: 0.5, cap: "round", join: "round" }, { d: "M18.4 11.3c1.6-1.9 3-3.8 4.2-6.8", stroke: W, width: 0.7, cap: "round", join: "round", opacity: 0.8 },
  ...pressed(sym),
], 2);
/* L, richer: the note lifts off on its shadow, faint ruled lines, the corner curls with light on it, striped tape. */
DRAW.L = each(PLAIN.L, (p, sym) => [
  shade(p, "M3.5 3h17v12.5l-5.5 5.5h-11.5z", 0.5, [1, 1.3]), { d: "M3.5 3h17v12.5l-5.5 5.5h-11.5z", fill: p.c, stroke: p.k, width: 0.6, cap: "round", join: "round" },
  { d: "M5 7.5h14M5 10.5h14M5 13.5h14M5 16.5h9", stroke: p.k, width: 0.35, cap: "butt", join: "round", opacity: 0.18 }, lit("M3.5 3h17v3.2h-17z", 0.18),
  { d: "M20.5 15.5H15V21z", fill: p.k, width: 0, cap: "round", join: "round", opacity: 0.3, at: [0.4, 0.4] }, { d: "M20.5 15.5H15V21c1.6-1.4 2.2-3.4 5.5-5.5z", fill: W, width: 0, cap: "round", join: "round", opacity: 0.55 },
  { d: "M8.6 1.4h6.8v3.2H8.6z", fill: W, width: 0, cap: "butt", join: "miter", opacity: 0.6 }, { d: "M10 1.4l-1 3.2M12.4 1.4l-1 3.2M14.8 1.4l-1 3.2", stroke: p.c, width: 0.45, cap: "butt", join: "round", opacity: 0.7 },
  ...pressed(sym, W, 0.3),
], 3);
/* M, richer: a milled edge, a raised face with a bright rim, the mark embossed (dark below, white above), two shines. */
DRAW.M = each(PLAIN.M, (p, sym) => [
  { d: ring(12, 12, 10.4), fill: p.k, width: 0, cap: "round", join: "round", opacity: 0.5, at: [0.7, 1] }, { d: ring(12, 12, 10.4), fill: p.c, stroke: p.k, width: 0.7, cap: "round", join: "round" },
  { d: ring(12, 12, 9.6), stroke: p.k, width: 1.1, cap: "butt", join: "round", dash: "0.55 0.75", opacity: 0.35 },
  { d: ring(12, 12, 8.3), fill: p.c, stroke: W, width: 0.6, cap: "round", join: "round", opacity: 1 }, shade(p, earc(12, 12, 8.3, 8.3, 20, 160) + "z", 0.12, [0, 0]),
  ...sym.map((q) => ({ ...q, ...(q.stroke ? { stroke: p.k } : {}), ...(q.fill && q.fill !== "none" ? { fill: p.k } : {}), opacity: 0.55, at: [0.5, 0.6] as [number, number] })), ...sym,
  { d: "M5 8.8a7.6 7.6 0 0 1 4.6-4.4", stroke: W, width: 1.4, cap: "round", join: "round", opacity: 0.75 }, { d: ring(16.6, 6.6, 0.7), fill: W, width: 0, cap: "round", join: "round", opacity: 0.8 },
], 3);
/* N, richer: each head a little cube, lit on top, its side in shadow, white in the eyes and a shadow under the chin. */
const RFACE = ["..h#######+.", "..########+.", "..#wo##wo#+.", "..#oo##oo#+.", "..########+.", "..##oooo##+.", "..########+.", "..ssssssss+."];
const richPixels = (p: Pen, rows: string[]): Part[] => {
  const out: Record<string, string> = {};
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== ".") out[ch] = (out[ch] ?? "") + `M${x * 2} ${y * 2}h2v2h-2z`; }));
  const sq = (k: string, fill: string, opacity?: number): Part | null => (out[k] ? { d: out[k]!, fill, width: 0, cap: "butt", join: "miter", ...(opacity ? { opacity } : {}) } : null);
  return [
    sq("#", p.c), sq("+", p.c, 0.55), sq("s", p.k, 0.5), sq("o", p.k), sq("w", W), sq("h", W, 0.55), sq("t", p.c, 0.8),
    out["#"] ? { d: out["#"]! + (out["+"] ?? ""), stroke: p.k, width: 0.25, cap: "butt", join: "miter", opacity: 0.3 } : null,
  ].filter(Boolean) as Part[];
};
const RHATS: Record<string, [string[], Record<number, string>?]> = {
  coordinator: [["..w..h#..w..", "..#.####.#..", "..#####o##+.", "..tttttttt+."]],
  "builder-lane": [["....hh##....", "...h######..", "..h#######+.", ".##########+"]],
  "console-lane": [["...hh####...", "..#......#..", ".#........#.", ".#........#."], { 2: ".o#wo##wo#o.", 3: ".o#oo##oo#o.", 4: ".o########o." }],
  "harness-lane": [["...hh####...", "..h#######+.", ".##########+", ".##########+"], { 2: "..owwooooo+.", 3: "..oooooooo+." }],
  "modelling-lane": [["............", "...hh###....", "..h######...", ".##########."]],
  "research-lane": [["............", "............", "..tttttttt+.", "..h#######+."], { 2: ".owwo##owwo.", 3: "..#oo##oo#+." }],
  "research-chat": [[".....w......", "....###.....", ".....#......", "..h#######+."], { 5: "..##oooo##+.", 6: "..##owwo##+." }],
  "timeline-chat": [["...hh####...", "...######+..", "...tttttt+..", ".h#########+"]],
  "drawing-loop": [["..#.w.#.#...", ".h#.##.###..", "h##########+", "..tttttttt+."]],
  "merge-request": [[".....hw.....", "....#.##....", "...##.###...", "..tttttttt+."]],
  core: [["..wwwwwwww..", ".w........w.", "..wwwwwwww..", "............"]],
};
DRAW.N = Object.fromEntries(Object.entries(RHATS).map(([id, [hat, face]]) => [id, (p: Pen) => richPixels(p, [...hat, ...RFACE.map((r, i) => face?.[i] ?? r)])]));
/* S · Emblem (bold): a shield with a lit half, a dark banner across, the job tool in white with its shadow. */
const SHIELD = "M12 2.2l8 3v6.2c0 5-3.4 8.6-8 10.4-4.6-1.8-8-5.4-8-10.4V5.2z";
DRAW.S = each(PLAIN.K, (p, sym) => [
  shade(p, SHIELD, 0.5, [0.9, 1.1]), { d: SHIELD, fill: p.c, stroke: p.k, width: 0.9, cap: "round", join: "round" },
  lit("M12 2.2v19.4c-4.6-1.8-8-5.4-8-10.4V5.2z", 0.2), { d: "M12 3.9l6.5 2.4v5.1c0 4.1-2.7 7.1-6.5 8.6-3.8-1.5-6.5-4.5-6.5-8.6V6.3z", stroke: W, width: 0.55, cap: "round", join: "round", opacity: 0.55 },
  ...reink(p, sym, p.k, p.k, [3, -1.9]).map((q) => ({ ...q, opacity: 0.6, at: [3.5, -1.3] as [number, number] })), ...reink(p, sym, onInk(p), p.k, [2.5, -2]),
  { d: "M2.2 15.6h19.6l-1.6 2.1 1.6 2.1H2.2l1.6-2.1z", fill: p.k, stroke: p.c, width: 0.5, cap: "round", join: "round" }, { d: "M5 17.7h14", stroke: p.c, width: 0.5, cap: "round", join: "round", dash: "1 1", opacity: 0.8 },
], 2);
/* T · App tile (boldest): a rounded tile lit from the top, what the kit makes in white with a long shadow falling right. */
const TILE = "M6 2.5h12a3.5 3.5 0 0 1 3.5 3.5v12a3.5 3.5 0 0 1-3.5 3.5H6A3.5 3.5 0 0 1 2.5 18V6A3.5 3.5 0 0 1 6 2.5z";
DRAW.T = each(PLAIN.L, (p, sym) => [
  shade(p, TILE, 0.5, [0.8, 1.1]), { d: TILE, fill: p.c, width: 0, cap: "round", join: "round" }, lit("M6 2.5h12a3.5 3.5 0 0 1 3.5 3.5v5h-19V6A3.5 3.5 0 0 1 6 2.5z", 0.22),
  ...[1, 2, 3].flatMap((k) => reink(p, sym, p.k, p.k, [0.5 + k * 0.7, 0.5 + k * 0.7]).map((q) => ({ ...q, opacity: 0.16 }))), ...reink(p, sym, onInk(p), p.c, [0.5, 0.5]),
  { d: TILE, stroke: p.k, width: 0.6, cap: "round", join: "round", opacity: 0.6 },
], 3);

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

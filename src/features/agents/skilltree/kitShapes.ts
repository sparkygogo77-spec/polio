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
 */
export type IconSet = "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J";
export const SET_IDS: IconSet[] = ["B", "C", "D", "E", "F", "G", "H", "I", "J"];
export const SETS: Record<IconSet, { name: string; words: string }> = {
  B: { name: "Nature · paper cut", words: "Flat cut-out shapes from nature, lifted on a shadow." },
  C: { name: "Game · pixel art", words: "Little 12 x 12 game sprites in two shades." },
  D: { name: "Space · blueprint", words: "Thin drafted lines with node dots and dashed guides." },
  E: { name: "Sea · sticker", words: "Bold sea objects with a thick outline, like stickers." },
  F: { name: "City night · neon", words: "Glowing tubes with a soft halo, like signs after dark." },
  G: { name: "Blocks · isometric", words: "Three-sided blocks lit at full, soft and dim." },
  H: { name: "Street · stencil", words: "Solid shapes with gaps cut through, like spray stencils." },
  I: { name: "Kitchen · doodle", words: "Wobbly pen doodles of food with a smudge of colour." },
  J: { name: "Animals · mosaic", words: "Animals built from triangles, circles and squares with small gaps." },
};
/** J's best score so far (C, 4), until he chooses. */
export const DEFAULT_SET: IconSet = "C";

/** The kits that have a drawn icon; any other kit falls back to its lucide icon. `pictures` names each set's symbol. */
export const MOTIFS: Record<string, { name: string; pictures: Record<IconSet, string> }> = {
  coordinator: { name: "Coordinator", pictures: { B: "tree", C: "crown", D: "planet with orbit", E: "ship's wheel", F: "skyscraper", G: "stepped pyramid with flag", H: "bullhorn", I: "chef hat", J: "fox" } },
  "builder-lane": { name: "Builder", pictures: { B: "honeycomb", C: "brick wall", D: "rocket", E: "sailboat", F: "tower crane", G: "stacked crates", H: "wheelbarrow", I: "layer cake", J: "ant" } },
  "console-lane": { name: "Console", pictures: { B: "nest with eggs", C: "arcade machine", D: "radar", E: "fish tank screen", F: "TV set", G: "terminal block", H: "traffic light", I: "microwave", J: "owl" } },
  "harness-lane": { name: "Harness", pictures: { B: "spider web", C: "shield", D: "satellite", E: "lifebuoy", F: "padlock", G: "padlock block", H: "hard hat", I: "pretzel", J: "turtle" } },
  "modelling-lane": { name: "Modelling", pictures: { B: "mountains", C: "gem", D: "wire globe", E: "scallop shell", F: "wire cube", G: "cube and pyramid", H: "traffic cone", I: "cheese wedge", J: "fish" } },
  "research-lane": { name: "Research", pictures: { B: "mushroom", C: "potion", D: "telescope", E: "diving mask", F: "magnifying glass", G: "stack of books", H: "binoculars", I: "coffee cup", J: "bat" } },
  "research-chat": { name: "Research chat", pictures: { B: "bird", C: "letter", D: "antenna", E: "message in a bottle", F: "speech bubble", G: "mailbox", H: "telephone handset", I: "fortune cookie", J: "whale" } },
  "timeline-chat": { name: "Timeline", pictures: { B: "tree rings", C: "stairs to a flag", D: "moon phases", E: "hourglass", F: "clock", G: "rising columns", H: "calendar page", I: "melting candle", J: "butterfly" } },
  "drawing-loop": { name: "Drawing loop", pictures: { B: "quill", C: "brush", D: "comet loop", E: "curling wave", F: "pencil with scribble", G: "ring of blocks", H: "spray can", I: "swirl lollipop", J: "coiled snake" } },
  "merge-request": { name: "Merge request", pictures: { B: "rivers joining", C: "key", D: "orbits meeting", E: "puzzle pieces", F: "merging road arrow", G: "two blocks into one", H: "merge road sign", I: "sandwich", J: "antlers" } },
  core: { name: "Every chat", pictures: { B: "sun", C: "star", D: "sparkle", E: "treasure chest", F: "light bulb", G: "dice", H: "street lamp", I: "cooking pot", J: "paw print" } },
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

/** E · sticker: a pale halo, the shape with a dark outline, dark details. */
const E_ = {
  s: (p: Pen, d: string): Part[] => [
    { d, fill: p.c, stroke: p.c, width: 3.2, cap: "round", join: "round", opacity: 0.4 },
    { d, fill: p.c, stroke: p.k, width: 1.3, cap: "round", join: "round" },
  ],
  pipe: (p: Pen, d: string, w = 2.4): Part[] => [
    { d, stroke: p.c, width: w + 3, cap: "round", join: "round", opacity: 0.4 },
    { d, stroke: p.k, width: w + 1.4, cap: "round", join: "round" },
    { d, stroke: p.c, width: w, cap: "round", join: "round" },
  ],
  k: (p: Pen, d: string, w = 1.2): Part => ({ d, stroke: p.k, width: w, cap: "round", join: "round" }),
  f: (p: Pen, d: string): Part => ({ d, fill: p.k, width: 0, cap: "round", join: "round" }),
  c: (p: Pen, d: string): Part => ({ d, fill: p.c, width: 0, cap: "round", join: "round" }),
};
/** F · neon: a wide faint stroke, a closer glow, then the bright tube. */
const F_ = {
  t: (p: Pen, d: string, w = 1.4): Part[] => [
    { d, stroke: p.c, width: w + 3.4, cap: "round", join: "round", opacity: 0.2 },
    { d, stroke: p.c, width: w + 1.6, cap: "round", join: "round", opacity: 0.25 },
    { d, stroke: p.c, width: w, cap: "round", join: "round" },
  ],
};
/** G · isometric: a box from its top vertex (x, y): w along the right-down edge, d along the left-down edge, h tall. */
type V = [number, number];
const isoFaces = (x: number, y: number, w: number, d: number, h: number) => {
  const P0: V = [x, y], P1: V = [x + w, y + w / 2], P3: V = [x - d, y + d / 2], P2: V = [x + w - d, y + (w + d) / 2];
  const dn = (q: V): V => [q[0], q[1] + h];
  return { top: [P0, P1, P2, P3] as V[], left: [P3, P2, dn(P2), dn(P3)] as V[], right: [P2, P1, dn(P1), dn(P2)] as V[] };
};
const onFace = (face: V[], u0: number, u1: number, v0: number, v1: number) => {
  const q = face as [V, V, V, V];
  const at = (u: number, v: number): V => [q[0][0] + u * (q[1][0] - q[0][0]) + v * (q[3][0] - q[0][0]), q[0][1] + u * (q[1][1] - q[0][1]) + v * (q[3][1] - q[0][1])];
  return poly([at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]);
};
const G_ = {
  box: (p: Pen, x: number, y: number, w: number, d: number, h: number): Part[] => {
    const F = isoFaces(x, y, w, d, h);
    const face = (q: V[], opacity?: number): Part => ({ d: poly(q), fill: p.c, stroke: p.k, width: 0.5, cap: "round", join: "round", opacity });
    return [face(F.left, 0.7), face(F.right, 0.45), face(F.top)];
  },
  /** a cube given the centre of its top face */
  cube: (p: Pen, cx: number, cy: number, s: number, h: number): Part[] => G_.box(p, cx, cy - s / 2, s, s, h),
  cut: (p: Pen, x: number, y: number, w: number, d: number, h: number, side: "left" | "right" | "top", u0: number, u1: number, v0: number, v1: number): Part =>
    ({ d: onFace(isoFaces(x, y, w, d, h)[side], u0, u1, v0, v1), fill: p.k, width: 0, cap: "round", join: "round" }),
  tri: (p: Pen, pts: V[], opacity?: number): Part => ({ d: poly(pts), fill: p.c, stroke: p.k, width: 0.5, cap: "round", join: "round", opacity }),
};
/** H · stencil: solid shapes, gaps cut by the dark. */
const H_ = {
  s: (p: Pen, d: string): Part => ({ d, fill: p.c, width: 0, cap: "butt", join: "miter" }),
  line: (p: Pen, d: string, w = 1.6): Part => ({ d, stroke: p.c, width: w, cap: "butt", join: "miter" }),
  cut: (p: Pen, d: string, w = 1.3): Part => ({ d, stroke: p.k, width: w, cap: "butt", join: "miter" }),
  hole: (p: Pen, d: string): Part => ({ d, fill: p.k, width: 0, cap: "butt", join: "miter" }),
};
/** I · doodle: a smudge of colour set off to one side, then a wobbly pen line on top. */
const I_ = {
  l: (p: Pen, d: string, w = 1.5): Part => ({ d, stroke: p.c, width: w, cap: "round", join: "round" }),
  tint: (p: Pen, d: string): Part => ({ d, fill: p.c, width: 0, cap: "round", join: "round", opacity: 0.26, at: [0.9, 0.7] }),
};
/** J · mosaic: triangles, circles and squares with a hairline gap between. */
const J_ = {
  p: (p: Pen, d: string, opacity?: number): Part => ({ d, fill: p.c, stroke: p.k, width: 0.6, cap: "butt", join: "miter", opacity }),
  tri: (p: Pen, pts: V[], opacity?: number): Part => J_.p(p, poly(pts), opacity),
  dot: (p: Pen, x: number, y: number, r: number, opacity?: number): Part => J_.p(p, ring(x, y, r), opacity),
  eye: (p: Pen, x: number, y: number, r = 0.9): Part => ({ d: ring(x, y, r), fill: p.k, width: 0, cap: "round", join: "round" }),
};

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
  /* E · Sea, sticker */
  E: {
    coordinator: (p) => [...E_.s(p, ring(12, 12, 6.2)), ...around(12, 12, 8, () => 8, 0).flatMap(([x, y]) => E_.s(p, ring(x, y, 1.4))), E_.k(p, "M12 5.8v12.4M5.8 12h12.4M7.6 7.6l8.8 8.8M16.4 7.6l-8.8 8.8", 1.1), E_.f(p, ring(12, 12, 2.2)), E_.c(p, ring(12, 12, 0.8))],
    "builder-lane": (p) => [...E_.s(p, "M3.5 15.5h17l-3.2 5H6.7z"), ...E_.s(p, "M11.2 3v10.8H5.6z"), ...E_.s(p, "M13 6.2l5.8 7.6H13z")],
    "console-lane": (p) => [...E_.s(p, "M3.5 4.5h17v12.5h-17z"), E_.f(p, "M6 7h12v7.5H6z"), E_.c(p, oval(11, 10.8, 2.8, 1.8)), E_.c(p, "M13.6 10.8l2.4-1.8v3.6z"), ...E_.s(p, "M8.5 18.8h7v2.4h-7z")],
    "harness-lane": (p) => [...E_.s(p, ring(12, 12, 8.4) + ring(12, 12, 3.6)), E_.k(p, "M12 3.6v4.8M12 15.6v4.8M3.6 12h4.8M15.6 12h4.8", 2.2)],
    "modelling-lane": (p) => [...E_.s(p, "M12 20.5L3.8 11.5C3.5 6.5 8 4 12 4s8.5 2.5 8.2 7.5z"), E_.k(p, "M12 20.5V6M12 20.5L7.2 8M12 20.5l4.8-12.5M12 20.5L4.6 11M12 20.5l7.4-9.5", 1)],
    "research-lane": (p) => [...E_.s(p, "M3.5 7h17v8a3.5 3.5 0 0 1-3.5 3.5h-2.2l-1.3-2.5h-3l-1.3 2.5H7A3.5 3.5 0 0 1 3.5 15z"), E_.f(p, oval(8.2, 11.8, 2.6, 2.8) + oval(15.8, 11.8, 2.6, 2.8))],
    "research-chat": (p) => [...E_.s(p, "M10.2 3h3.6v3.6l2.7 3.4v9.5a2 2 0 0 1-2 2H9.5a2 2 0 0 1-2-2V10l2.7-3.4z"), E_.k(p, "M10.2 5h3.6", 1.2), E_.f(p, "M10 11.5h4v7h-4z"), { d: "M11 13.5h2M11 15.5h2", stroke: p.c, width: 0.8, cap: "round", join: "round" }],
    "timeline-chat": (p) => [...E_.s(p, "M6.5 3.5h11v3.5L13.4 12l4.1 5v3.5h-11V17l4.1-5L6.5 7z"), E_.f(p, "M9 5.5h6l-3 3zM8.8 19h6.4l-3.2-3.4z")],
    "drawing-loop": (p) => E_.pipe(p, "M3.5 17c2 3.5 7 4 10.5 1.5 4-2.8 5-8.5 1.5-11C12.5 5 8 6.8 8.5 10.4c.4 2.6 3.8 3.1 5.2 1.3", 2.6),
    "merge-request": (p) => [...E_.s(p, "M2.5 7h7.5v3a2 2 0 1 1 0 4v3H2.5z"), ...E_.s(p, "M13 7h8.5v10H13v-3a2 2 0 1 0 0-4z")],
    core: (p) => [...E_.s(p, "M3.5 11.5V10c0-3.6 3.8-6 8.5-6s8.5 2.4 8.5 6v1.5z"), ...E_.s(p, "M3.5 12.8h17V20h-17z"), E_.f(p, "M10.3 11h3.4v3.8h-3.4z"), E_.c(p, ring(12, 12.9, 0.7))],
  },
  /* F · City night, neon */
  F: {
    coordinator: (p) => F_.t(p, "M12 2.5v3.5M9 21.5V10l3-4 3 4v11.5M5 21.5h14M9 14h6M9 18h6"),
    "builder-lane": (p) => F_.t(p, "M6 21.5V4M9 21.5V4M6 9l3 3M6 14l3 3M2.5 5h19M6 4l-3 1M17.5 5v8M15.5 13h4v3h-4z"),
    "console-lane": (p) => F_.t(p, "M3 7h18v11.5H3zM8.5 2.5L12 7l3.5-4.5M6.5 11h6M7 21.5h10"),
    "harness-lane": (p) => F_.t(p, "M5 11h14v10.5H5zM8 11V8a4 4 0 0 1 8 0v3M12 15v3"),
    "modelling-lane": (p) => F_.t(p, "M3.5 9.5h11v11h-11zM9 3.5h11v11M3.5 9.5L9 3.5M14.5 9.5l5.5-6M14.5 20.5l5.5-6"),
    "research-lane": (p) => F_.t(p, ring(10, 10, 6.5) + "M14.8 14.8L21 21", 1.5),
    "research-chat": (p) => F_.t(p, "M3.5 4.5h17v11.5h-8l-5 4v-4h-4z") ,
    "timeline-chat": (p) => F_.t(p, ring(12, 12, 9) + "M12 6v6l4 2.5"),
    "drawing-loop": (p) => F_.t(p, "M4 20l1-4 11-11a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L8 20zM14 7l3 3M12 21.5c3 0 4-2 2.5-3s-3 .5-1.5 2"),
    "merge-request": (p) => F_.t(p, "M4 3.5c0 6 8 6 8 11.5v5M20 3.5c0 6-8 6-8 11.5M8.5 17.5L12 21l3.5-3.5"),
    core: (p) => F_.t(p, "M12 2.8a6 6 0 0 0-3.5 10.9V16h7v-2.3A6 6 0 0 0 12 2.8zM9.5 19h5M10.5 21.5h3"),
  },
  /* G · Blocks, isometric */
  G: {
    coordinator: (p) => [...G_.cube(p, 12, 15.5, 8, 3), ...G_.cube(p, 12, 12.5, 5.6, 3), ...G_.cube(p, 12, 9.5, 3.2, 3), D_.line(p, "M12 9.5V3.6", 1), D_.fill(p, "M12 3.6l5 1.8-5 1.8z")],
    "builder-lane": (p) => [...G_.cube(p, 7.2, 15.5, 4.6, 4.6), ...G_.cube(p, 16.8, 15.5, 4.6, 4.6), ...G_.cube(p, 12, 10, 4.6, 4.6)],
    "console-lane": (p) => [...G_.box(p, 12.5, 17, 4, 4, 1.4), ...G_.box(p, 6, 2.5, 12, 2, 8), G_.cut(p, 6, 2.5, 12, 2, 8, "left", 0.08, 0.92, 0.14, 0.8)],
    "harness-lane": (p) => [...G_.cube(p, 12, 10.5, 7.5, 8), G_.cut(p, 12, 6.75, 7.5, 7.5, 8, "right", 0.38, 0.62, 0.3, 0.62), D_.line(p, "M9.3 9.5V6.2a2.7 2.7 0 0 1 5.4 0v3.3", 1.5)],
    "modelling-lane": (p) => [...G_.cube(p, 6.8, 14, 5, 5), G_.tri(p, [[16.5, 8.5], [11.7, 18], [16.5, 20.4]], 0.7), G_.tri(p, [[16.5, 8.5], [16.5, 20.4], [21.3, 18]], 0.45)],
    "research-lane": (p) => [...G_.box(p, 10, 12, 8, 6, 2.6), ...G_.box(p, 10.6, 9.2, 8, 6, 2.6), ...G_.box(p, 9.5, 6.4, 8, 6, 2.6)],
    "research-chat": (p) => [...G_.box(p, 13.3, 14.5, 1.8, 1.8, 6), ...G_.box(p, 13, 5, 8, 6, 6), G_.cut(p, 13, 5, 8, 6, 6, "right", 0.15, 0.85, 0.3, 0.5)],
    "timeline-chat": (p) => [3, 2, 1, 0].flatMap((i) => G_.cube(p, 5.5 + 4 * i, [17, 13, 9, 5][i]!, 3.4, [2.5, 4.5, 6.5, 8.5][i]!)),
    "drawing-loop": (p) => {
      const s = 3.6, cells: [number, number][] = [];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (!(i === 1 && j === 1)) cells.push([i, j]);
      return cells.sort((a, b) => a[0] + a[1] - (b[0] + b[1])).flatMap(([i, j]) => G_.box(p, 12 + (i - j) * s, 4.8 + ((i + j) * s) / 2, s - 0.2, s - 0.2, 3.4));
    },
    "merge-request": (p) => [...G_.cube(p, 6, 7.5, 4.8, 3.4), ...G_.cube(p, 18, 7.5, 4.8, 3.4), ...G_.cube(p, 12, 15, 6.6, 3.8)],
    core: (p) => [...G_.cube(p, 12, 9, 9, 9), G_.cut(p, 12, 4.5, 9, 9, 9, "top", 0.4, 0.6, 0.4, 0.6),
      G_.cut(p, 12, 4.5, 9, 9, 9, "right", 0.25, 0.42, 0.25, 0.42), G_.cut(p, 12, 4.5, 9, 9, 9, "right", 0.58, 0.75, 0.58, 0.75),
      G_.cut(p, 12, 4.5, 9, 9, 9, "left", 0.2, 0.34, 0.2, 0.34), G_.cut(p, 12, 4.5, 9, 9, 9, "left", 0.43, 0.57, 0.43, 0.57), G_.cut(p, 12, 4.5, 9, 9, 9, "left", 0.66, 0.8, 0.66, 0.8)],
  },
  /* H · Street, stencil */
  H: {
    coordinator: (p) => [H_.s(p, "M3 9.5h4.5L17 4.5v15l-9.5-5H3z"), H_.s(p, "M6 15.5l1 5h3l-1-4.5z"), H_.cut(p, "M12 3v18", 1.2), H_.cut(p, "M3 15h6", 1.1), H_.line(p, "M19.8 8.6a5 5 0 0 1 0 6.8", 1.7)],
    "builder-lane": (p) => [H_.s(p, "M3 6.5h14.5l-3 8H6.5z"), H_.cut(p, "M8.4 6v9M12.6 6v9", 0.8), H_.line(p, "M8.2 14.5l-1.2 6.5", 1.8), H_.s(p, ring(17.5, 17.5, 3.4)), H_.hole(p, ring(17.5, 17.5, 1.2)), H_.line(p, "M15 14.5l1.2 1.2", 1.4)],
    "console-lane": (p) => [H_.s(p, "M7 2.5h10v19H7z"), H_.hole(p, ring(12, 7, 2.3)), H_.hole(p, ring(12, 12, 2.3)), H_.s(p, ring(12, 12, 1.2)), H_.hole(p, ring(12, 17, 2.3))],
    "harness-lane": (p) => [H_.s(p, "M4 16a8 8 0 0 1 16 0z"), H_.s(p, "M2.5 17.5h19v3h-19z"), H_.cut(p, "M9.3 7v9M14.7 7v9", 1.2), H_.cut(p, "M3 17h18", 1)],
    "modelling-lane": (p) => [H_.s(p, "M12 3l6 15H6z"), H_.s(p, "M4 19.5h16v2.5H4z"), H_.cut(p, "M7.5 11.3h9M6.6 14.8h10.8", 1.4)],
    "research-lane": (p) => [H_.s(p, "M3 9h7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"), H_.s(p, "M14 9h7v10a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1z"), H_.s(p, "M10.8 11h2.4v4h-2.4z"), H_.s(p, "M4 4h5v4H4zM15 4h5v4h-5z"), H_.hole(p, ring(6.5, 15.5, 1.8) + ring(17.5, 15.5, 1.8))],
    "research-chat": (p) => [H_.s(p, "M2.5 13c0-4.8 4-7 9.5-7s9.5 2.2 9.5 7v5h-6v-3.8a.7.7 0 0 0-.5-.7 13 13 0 0 0-6 0 .7.7 0 0 0-.5.7V18h-6z"), H_.cut(p, "M12 5v5", 1.2), H_.line(p, "M7.5 3.2a6 6 0 0 1 9 0", 1.5)],
    "timeline-chat": (p) => [H_.s(p, "M3.5 5.5h17v15.5h-17z"), H_.cut(p, "M3.5 9.5h17", 1.3), H_.hole(p, "M6.5 12h3v2.6h-3zM10.5 12h3v2.6h-3zM14.5 12h3v2.6h-3zM6.5 16h3v2.6h-3z"), H_.line(p, "M8 2.5v4M16 2.5v4", 2)],
    "drawing-loop": (p) => [H_.s(p, "M7.5 10.5h8v11h-8z"), H_.s(p, "M8.5 5.5h6v4h-6z"), H_.s(p, "M11 3h1.6v2h-1.6z"), H_.cut(p, "M7.5 14h8M7.5 17.5h8", 1.2), ...around(19, 6.2, 6, () => 2.6).map(([x, y]) => H_.s(p, ring(x, y, 0.85)))],
    "merge-request": (p) => [H_.s(p, "M12 1.8l10.2 10.2L12 22.2 1.8 12z"), H_.cut(p, "M8.2 16.2v-1.6c0-3 3.8-2.4 3.8-5.8M15.8 16.2v-1.6c0-3-3.8-2.4-3.8-5.8M9.6 10.6L12 8l2.4 2.6", 1.4)],
    core: (p) => [H_.s(p, "M5.5 9a6.5 6.5 0 0 1 13 0z"), H_.s(p, "M11 9.5h2v12h-2z"), H_.s(p, "M8 21h8v1.6H8z"), H_.cut(p, "M12 2v7", 1.1), H_.line(p, "M7.8 12l-1.6 2.4M16.2 12l1.6 2.4M12 12.6v2.6", 1.3)],
  },
  /* I · Kitchen, doodle */
  I: {
    coordinator: (p) => [I_.tint(p, "M7 14.6C3.6 14.2 3 9.4 6.6 8.8 7.4 4.6 11.6 3.6 12.8 6.2 15 3.4 19.6 5 19 9c3.6 1 3 5.4-1 5.7z"), I_.l(p, "M6.8 14.6C3.6 14.2 3 9.4 6.6 8.8 7.4 4.6 11.6 3.6 12.8 6.2 15 3.4 19.6 5 19 9c3.6 1 3 5.4-1.2 5.7"), I_.l(p, "M7 14.7l.6 6.1 9.2.3.5-6.2"), I_.l(p, "M7.4 17.6c3 .7 6 .5 9.2-.2", 1.1)],
    "builder-lane": (p) => [I_.tint(p, "M4 20.8l.2-6 15.4.1.3 6zM7 14.6l.2-4.6 9.8.1.1 4.5z"), I_.l(p, "M4 20.8l.2-6 15.4.1.3 6.1zM7 14.6l.2-4.6 9.8.1.1 4.5"), I_.l(p, "M4.2 17.4c2-1 3 1 5 0s3 1 5 0 3 1 5.2 0", 1.1), I_.l(p, "M12 10V6.4", 1.2), I_.l(p, "M12 5.8c-1.3-1.2-.8-2.4 0-3.2.9.9 1.4 2.1 0 3.2z", 1.1)],
    "console-lane": (p) => [I_.tint(p, "M5.8 8.4l9.4-.1.1 7.4-9.5.2z"), I_.l(p, "M3 6.2l18-.3.2 12.4-18.2.3z"), I_.l(p, "M5.8 8.4l9.4-.1.1 7.4-9.5.2z", 1.2), I_.l(p, "M17.6 8.6h2.2v2h-2.2zM17.8 13.2h1.6M17.8 15.6h1.6", 1.1)],
    "harness-lane": (p) => [I_.tint(p, "M12 20c-5 0-8-3-8-7 0-4 2.5-7 5.5-7z"), I_.l(p, "M12 20c-5 0-8-3-8-7 0-4 2.5-7 5.5-7 2 0 2.5 2.5 2.5 4.5 0 3-3 6-3 6M12 20c5 0 8-3 8-7 0-4-2.5-7-5.5-7-2 0-2.5 2.5-2.5 4.5 0 3 3 6 3 6", 1.6), I_.l(p, "M7 15h.1M17 15h.1M12 4.2h.1", 1.8)],
    "modelling-lane": (p) => [I_.tint(p, "M3.3 13.6v5.4l17.4-.2V11L17 7.6z"), I_.l(p, "M3.3 13.6v5.4l17.4-.2v-8L17 7.6zM3.3 13.6l17.4-2.6"), I_.l(p, ring(8, 16.2, 1.2) + ring(14.4, 16, 0.9), 1.1)],
    "research-lane": (p) => [I_.tint(p, "M5 9.5h11v6.5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"), I_.l(p, "M5 9.6l11-.2.1 6.6a4 4 0 0 1-4 4H9.1A4 4 0 0 1 5 16z"), I_.l(p, "M16 11h1.5a2.4 2.4 0 0 1 0 4.8h-1.7"), I_.l(p, "M8.5 3.5c-1.4 1.4 1 2.4-.4 4M12 3c-1.4 1.4 1 2.6-.4 4.4", 1.2)],
    "research-chat": (p) => [I_.tint(p, "M3.5 14c1.5-5 6-7.5 10-6 4.5-1 7 2.5 7 5.5 0 3.4-4 5-8 5-4.5 0-8-.7-9-4.5z"), I_.l(p, "M3.5 14c1.5-5 6-7.5 10-6 4.5-1 7 2.5 7 5.5 0 3.4-4 5-8 5-4.5 0-8-.7-9-4.5z"), I_.l(p, "M13.5 8c-2.3 2.5-2.3 6.5.6 10.6", 1.2), I_.l(p, "M17.5 17.6l3.6 2.2-3.6 1", 1.2)],
    "timeline-chat": (p) => [I_.tint(p, "M8.5 11h7v10.5h-7z"), I_.l(p, "M8.5 11.2l7-.2.1 10.6-7.2-.1zM8.5 14.5c-1.2 2-.4 3.8.6 3.2M15.5 13.5c1.4 1.2 1.4 3.4.2 3.6"), I_.l(p, "M12 9.4c-2-1.8-1.4-4 .1-6 1.8 1.8 2.4 4-.1 6zM12 9.4V11", 1.2), I_.l(p, "M5 21.8h14", 1.3)],
    "drawing-loop": (p) => [I_.tint(p, ring(12, 9.5, 6.8)), I_.l(p, "M12 3c4.6.2 7.6 3.6 7.2 7.6-.4 4.4-4.4 6.8-8 5.8-3.2-.9-4.6-4.6-2.8-7.2 1.4-2 4.8-2.2 5.6.4.6 2-1.2 3.4-2.8 2.6", 1.4), I_.l(p, "M12 16.4l-.4 5.4", 1.6)],
    "merge-request": (p) => [I_.tint(p, "M4 11c0-4 3-6.6 8-6.6s8 2.6 8 6.6zM4 15.5h16v2.4c0 1.6-1 2.6-2.6 2.6H6.6C5 20.5 4 19.5 4 17.9z"), I_.l(p, "M4 11c0-4 3-6.6 8-6.6s8 2.6 8 6.6zM3.5 13.2c2-1.4 3 1.2 5 0s3 1.4 5 0 3 1.2 7 0M4 15.5h16v2.4c0 1.6-1 2.6-2.6 2.6H6.6C5 20.5 4 19.5 4 17.9z", 1.4)],
    core: (p) => [I_.tint(p, "M4.5 10h15l-.8 8.2a2.4 2.4 0 0 1-2.4 2.3H7.7a2.4 2.4 0 0 1-2.4-2.3z"), I_.l(p, "M4.5 10h15l-.8 8.2a2.4 2.4 0 0 1-2.4 2.3H7.7a2.4 2.4 0 0 1-2.4-2.3zM4.5 12.4H2.6M19.5 12.2h1.9"), I_.l(p, "M5.5 10c.5-2.2 3.5-3.2 6.5-3.2s6 1 6.5 3.2M11 5.2h2", 1.3), I_.l(p, "M9 3.8c-1 1 .6 1.4-.2 2.4M15 3.4c-1 1 .6 1.6-.2 2.6", 1.1)],
  },
  /* J · Animals, mosaic */
  J: {
    coordinator: (p) => [J_.tri(p, [[3.5, 3], [9.5, 8], [3.8, 12]]), J_.tri(p, [[20.5, 3], [14.5, 8], [20.2, 12]]), J_.tri(p, [[3.8, 12], [9.5, 8], [12, 12.5]], 0.8), J_.tri(p, [[20.2, 12], [14.5, 8], [12, 12.5]], 0.8),
      J_.tri(p, [[9.5, 8], [14.5, 8], [12, 12.5]]), J_.tri(p, [[3.8, 12], [12, 12.5], [12, 21.5]], 0.6), J_.tri(p, [[20.2, 12], [12, 12.5], [12, 21.5]], 0.6), J_.eye(p, 8.2, 13.2), J_.eye(p, 15.8, 13.2), J_.eye(p, 12, 19.6, 1)],
    "builder-lane": (p) => [J_.dot(p, 6, 14.5, 4), J_.dot(p, 13, 13, 2.6, 0.8), J_.dot(p, 18.6, 11, 2.6), { d: "M11.5 15l-2 5.8M13 15.4l.6 5.6M14.6 15l2.6 4.8M17.6 8.8L16.5 5M19.6 9.2l2.4-3", stroke: p.c, width: 1, cap: "round", join: "round" }, J_.eye(p, 19, 10.6, 0.7)],
    "console-lane": (p) => [J_.tri(p, [[5.5, 3], [10.5, 7], [5.5, 7]]), J_.tri(p, [[18.5, 3], [13.5, 7], [18.5, 7]]), J_.p(p, "M5.5 7h13v13h-13z"), J_.eye(p, 8.8, 11.2, 3), J_.eye(p, 15.2, 11.2, 3), { d: ring(8.8, 11.2, 1.3) + ring(15.2, 11.2, 1.3), fill: p.c, width: 0, cap: "round", join: "round" }, J_.tri(p, [[10.6, 14.6], [13.4, 14.6], [12, 17.2]], 0.6)],
    "harness-lane": (p) => [J_.p(p, "M4 17a7 7 0 0 1 14 0z", 0.55), J_.tri(p, [[6, 16.6], [11, 10.6], [16, 16.6]]), J_.tri(p, [[4.6, 16.6], [6.3, 13.4], [8, 16.6]], 0.8), J_.tri(p, [[14, 16.6], [15.7, 13.4], [17.4, 16.6]], 0.8), J_.dot(p, 19.8, 14.4, 2.4), J_.eye(p, 20.4, 13.8, 0.6),
      J_.tri(p, [[6.5, 17.8], [5, 21.5], [9, 21.5]], 0.7), J_.tri(p, [[13.5, 17.8], [12, 21.5], [16, 21.5]], 0.7), J_.tri(p, [[4, 16], [1.5, 17.8], [4, 18]], 0.7)],
    "modelling-lane": (p) => [J_.tri(p, [[2.5, 12], [10, 6.5], [10, 17.5]]), J_.tri(p, [[10, 6.5], [10, 17.5], [16, 12]], 0.7), J_.tri(p, [[16, 12], [21.5, 6.5], [21.5, 17.5]], 0.5), J_.tri(p, [[10, 6.5], [13, 3], [14.2, 8.5]], 0.8), J_.eye(p, 6, 11.5)],
    "research-lane": (p) => [J_.tri(p, [[1.5, 6], [9.5, 9], [5, 16]], 0.8), J_.tri(p, [[9.5, 9], [5, 16], [9.8, 15.5]], 0.55), J_.tri(p, [[22.5, 6], [14.5, 9], [19, 16]], 0.8), J_.tri(p, [[14.5, 9], [19, 16], [14.2, 15.5]], 0.55),
      J_.dot(p, 12, 13, 3.2), J_.tri(p, [[9.8, 10.5], [10.5, 5.5], [12, 9.5]]), J_.tri(p, [[14.2, 10.5], [13.5, 5.5], [12, 9.5]]), J_.eye(p, 10.9, 12.4, 0.8), J_.eye(p, 13.1, 12.4, 0.8)],
    "research-chat": (p) => [J_.dot(p, 10, 14, 7), J_.tri(p, [[15.5, 13.5], [22, 7], [22, 16]], 0.8), J_.tri(p, [[3.5, 16.5], [16.5, 18], [9, 20.8]], 0.6), J_.eye(p, 6.2, 12.6), J_.dot(p, 8, 4.4, 1.1), J_.dot(p, 11.6, 2.9, 0.9), J_.tri(p, [[9.6, 7.2], [10.9, 5.2], [11.6, 7.2]], 0.7)],
    "timeline-chat": (p) => [J_.tri(p, [[11, 10.5], [2.5, 3.5], [3, 12]]), J_.tri(p, [[11, 12.2], [3, 13.5], [6.5, 20.5]], 0.6), J_.tri(p, [[13, 10.5], [21.5, 3.5], [21, 12]]), J_.tri(p, [[13, 12.2], [21, 13.5], [17.5, 20.5]], 0.6), J_.p(p, "M11.2 6h1.6v13h-1.6z"), J_.dot(p, 12, 4.6, 1.4)],
    "drawing-loop": (p) => {
      const pts = Array.from({ length: 12 }, (_, i) => { const a = ((-60 + i * 28) * Math.PI) / 180; return [12 + 7.2 * Math.cos(a), 12 + 7.2 * Math.sin(a), i === 0 ? 3 : 2.9 - i * 0.1] as [number, number, number]; });
      return [...pts.slice(1).reverse().map(([x, y, r]) => J_.dot(p, x, y, r, 0.85)), J_.dot(p, pts[0]![0], pts[0]![1], pts[0]![2]), J_.eye(p, pts[0]![0] + 0.2, pts[0]![1] - 0.6, 0.7), J_.tri(p, [[pts[0]![0] + 2.4, pts[0]![1] - 1], [pts[0]![0] + 5, pts[0]![1] - 2], [pts[0]![0] + 3.6, pts[0]![1] + 0.6]], 0.7)];
    },
    "merge-request": (p) => [J_.p(p, "M10.9 12h2.2v10h-2.2z"), J_.tri(p, [[10.9, 15.5], [4, 3.5], [7.4, 5.2], [10.9, 11]]), J_.tri(p, [[13.1, 15.5], [20, 3.5], [16.6, 5.2], [13.1, 11]]), J_.tri(p, [[7.6, 7.8], [2.5, 8.2], [5, 4.6]], 0.7), J_.tri(p, [[16.4, 7.8], [21.5, 8.2], [19, 4.6]], 0.7), J_.tri(p, [[9.6, 12], [5.5, 10.5], [9.4, 9]], 0.6), J_.tri(p, [[14.4, 12], [18.5, 10.5], [14.6, 9]], 0.6)],
    core: (p) => [J_.tri(p, [[12, 12.2], [17.8, 19.4], [6.2, 19.4]]), J_.dot(p, 5.8, 10, 2.1), J_.dot(p, 10, 6.4, 2.2), J_.dot(p, 14, 6.4, 2.2), J_.dot(p, 18.2, 10, 2.1)],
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

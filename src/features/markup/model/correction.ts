/**
 * 🎯 MARK3D: A CORRECTION, IN WORDS AN AI CAN ACT ON (J, 15 Nov 2026: "a system that allows me to draw and
 * encourages me to give the most in depth interpretable corrections for the AI to understand").
 *
 * No note box per stroke (J dislikes them, markup2 brief). After a stroke, chips fill one sentence: what (a verb),
 * how much (a real distance or scale in model units, or a little / a lot), toward what (a direction an arrow drew,
 * a second stroke, a colour picked off the model, "like this part"), and optional words. The sentence reads back
 * so J can fix it before it goes. The meter counts what is still thin and nudges; it never blocks.
 *
 * Pure: nothing of three.js or the page, so a check can run it on its own. Positions are Blender's axes (Z up,
 * front is -Y), in model units (a Lantern model's unit is one block).
 */

export type V3 = [number, number, number];
export const VERBS = ["move", "bigger", "smaller", "thicker", "thinner", "remove", "add", "reshape", "recolour", "smoother", "sharper"] as const;
export type Verb = (typeof VERBS)[number];
export type Shape = "line" | "loop" | "arrow";
/**
 * 💡 LIGHTLOOP (J, 26 Nov 2026: "making sure they stay as read from the same camera angle i drew it from"): how a
 * mark sits on the model. `drawn`: flat on a pane facing the camera it was drawn from, at the model's depth, so it
 * reads exactly as drawn from there and turns as a flat card. `hug`: on the surface where it is over the model,
 * beside the outline at the outline's depth where it was drawn past it (still exact from the drawn view). `surface`:
 * every point on the surface, points drawn past the outline brought in to it.
 */
export type Adhere = "drawn" | "hug" | "surface";
export const ADHERE: Adhere[] = ["drawn", "hug", "surface"];

/** A point of a stroke on the model: where (p), the face's outward normal (n), the part, the face, the zone. */
/** `edge`: 💡 LIGHTLOOP, drawn past the model's outline and brought in to the nearest point of it, so it lies on the surface. */
export type Anchor = { p: V3; n: V3; part: string; tri: number; quad?: number; zone: string; on: boolean; edge?: true };
export type FaceHit = { part: string; tri: number; quad?: number; centre: V3; normal: V3; zone: string; hits: number };
/** The camera a stroke was drawn from, as Blender takes it. */
export type Camera = {
  location: V3; target: V3; up: V3;
  rotation_quaternion: [number, number, number, number]; rotation_euler: V3;
  lens: number; sensor_width: 36; fov_y: number; resolution: [number, number];
  azimuth: number; polar: number; distance: number; stop: string;
};
export type Stroke = {
  brush?: import("../drawTools").Brush;
  id: number; shape: Shape; role: "mark" | "target";
  /** How it sits on the model (lines and loops; an arrow is always on the surface). The drawn camera and `screen` are the record; `anchors` are where it meets the surface. */
  adhere?: Adhere;
  /** `drawn`: the pane it lies on, a point and its normal (toward the drawing camera), Blender's axes. */
  pane?: { p: V3; n: V3 };
  /** The stroke on the screen it was drawn on, each point as a fraction of the view (0..1). */
  screen: [number, number][];
  anchors: Anchor[];
  /** For a loop: the faces whose surface is inside it, most covered first. */
  faces: FaceHit[];
  parts: string[]; zones: string[];
  camera: Camera;
  /** 👁 SIGHT: the sense fields shown in the sandbox that this stroke's ink crosses (ids as in the payload's `fields`). */
  fields?: string[];
  /**
   * 🎯 MARKVIEW (J, 28 Nov 2026: "ADDS the angle of the line and image that i am currently looking at it from to give a
   * 2nd layer of depth"): more views J added to this mark from turned cameras, in the order added. `screen`: the mark's
   * ink as it lay on the screen from there (fractions of the view), so a chat reads the line from two angles.
   */
  views?: AddedView[];
  /** ✏️ MARKBOX: drawn on from where the mark's line ended (the strokes of one mark joined into one line or shape). */
  joined?: true;
  /**
   * ✏️ MARKBOX (J via coordinator 37, 28 Nov: pause, draw line 1, play on, pause, draw line 2: "line 2 is when the
   * animation should finish"): where the take was when this stroke was drawn (🎞 VIEWER's `takeTime()`; frame 1-based at
   * the take's own rate). None for a model that does not move.
   */
  take?: { time: number; frame: number; frames: number; fps: number; paused: boolean };
  /** 🎯 SANDSELECT: a thing J picked with the select tool (a block, a tree, a lake, its bed, a creature or one of its parts), not drawn. */
  picked?: Picked;
};
/**
 * 🎯 SANDSELECT: what the select tool picked. `what` in plain words ("the oak tree"); `box` round it, Blender's axes, in
 * blocks; `blocks` how many blocks (world things), `parts` the node names (a creature's part).
 */
export type Picked = { what: string; kind: string; box: { min: V3; max: V3 }; blocks?: number; parts?: string[] };
export type AddedView = { camera: Camera; screen: [number, number][] };
export type Amount =
  | { kind: "distance"; value: number; unit: "units" }
  | { kind: "scale"; value: number }
  | { kind: "words"; value: "a little" | "a lot" };
export type Toward =
  | { kind: "direction"; vector: V3; words: string }
  | { kind: "stroke"; stroke: number; where: string }
  | { kind: "colour"; hex: string; from: string }
  | { kind: "part"; part: string; zone: string; tri: number; p: V3 };
export type Correction = {
  n: number; strokes: Stroke[]; verb?: Verb; amount?: Amount; toward?: Toward; words: string; sentence?: string;
  /** ✏️ MARKBOX: lines joined end to end; `closed` when they meet round into a shape, with the faces inside it. */
  joined?: { closed: boolean; faces?: FaceHit[] };
  /** ✏️ MARKBOX: a proposed stretch of the marked part along Blender's x, y, z (1 = as it is). */
  stretch?: { x: number; y: number; z: number };
  /** ✏️ MARKBOX: a proposed colour for the marked part, sRGB hex. */
  colour?: string;
  /** 🖼 PROMPTPICS3: pictures J pasted on this mark's words (each named `[pic tag]` in them), kept with the mark. */
  pics?: { tag: number; mime: string; data: string }[];
};

const SAY: Record<Verb, [string, string]> = {
  move: ["Move", ""],
  bigger: ["Make", "bigger"],
  smaller: ["Make", "smaller"],
  thicker: ["Make", "thicker"],
  thinner: ["Make", "thinner"],
  remove: ["Remove", ""],
  add: ["Add to", ""],
  reshape: ["Reshape", ""],
  recolour: ["Recolour", ""],
  smoother: ["Make", "smoother"],
  sharper: ["Make", "sharper"],
};
/** Which verbs want an amount, and which want something to go toward. */
const AMOUNT: Record<Verb, "distance" | "scale" | "words" | null> = { move: "distance", bigger: "scale", smaller: "scale", thicker: "distance", thinner: "distance", remove: null, add: null, reshape: null, recolour: null, smoother: "words", sharper: "words" };
const TOWARD: Record<Verb, boolean> = { move: true, bigger: false, smaller: false, thicker: false, thinner: false, remove: false, add: true, reshape: true, recolour: true, smoother: false, sharper: false };
export const amountKind = (v?: Verb) => (v ? AMOUNT[v] : null);
export const wantsToward = (v?: Verb) => (v ? TOWARD[v] : false);

const fix = (n: number, d = 2) => Number(n.toFixed(d));
export const round3 = (v: V3, d = 4): V3 => [fix(v[0], d), fix(v[1], d), fix(v[2], d)];

/** A direction in Blender's axes as words: "back and up", "to the left". */
export function directionWords(v: V3): string {
  const [x, y, z] = v;
  const len = Math.hypot(x, y, z) || 1;
  const parts: [number, string][] = [
    [x / len, x > 0 ? "right" : "left"],
    [y / len, y > 0 ? "back" : "front"],
    [z / len, z > 0 ? "up" : "down"],
  ];
  const big = parts.filter(([c]) => Math.abs(c) >= 0.38).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).map(([, w]) => w);
  if (!big.length) return "nowhere";
  const say = (w: string) => (w === "left" || w === "right" ? `to the ${w}` : w === "front" || w === "back" ? `toward the ${w}` : w);
  return big.length === 1 ? say(big[0]!) : `${say(big[0]!)} and ${big.slice(1).join(" and ")}`;
}

/**
 * Zones: which way the surface faces and which third of the height it is in. Sides are front, back, left and
 * right; a face looking up is the top in the upper third and a ledge below it; one looking down is the underside
 * in the lower third and an overhang above it.
 */
const BANDS = ["upper", "middle", "lower"];
export const ZONES = ["top", "underside", "ledge middle", "ledge lower", "overhang upper", "overhang middle", ...["front", "back", "left", "right"].flatMap((s) => BANDS.map((h) => `${s} ${h}`))];
export function zoneOf(p: V3, n: V3, box: { min: V3; max: V3 }): string {
  const h = (p[2] - box.min[2]) / Math.max(1e-9, box.max[2] - box.min[2]);
  const band = h > 2 / 3 ? "upper" : h < 1 / 3 ? "lower" : "middle";
  if (n[2] > 0.7) return band === "upper" ? "top" : `ledge ${band}`;
  if (n[2] < -0.7) return band === "lower" ? "underside" : `overhang ${band}`;
  const side = Math.abs(n[0]) > Math.abs(n[1]) ? (n[0] > 0 ? "right" : "left") : n[1] > 0 ? "back" : "front";
  return `${side} ${band}`;
}

/** The zones that carry most of a stroke: the leader and any with at least a third of its share, three at most. */
export function leadingZones(zones: string[], max = 3): string[] {
  const c = new Map<string, number>();
  for (const z of zones) c.set(z, (c.get(z) ?? 0) + 1);
  const sorted = [...c.entries()].sort((a, b) => b[1] - a[1]);
  const top = sorted[0]?.[1] ?? 0;
  return sorted.filter(([, k]) => k >= top / 3).slice(0, max).map(([z]) => z);
}

/** A loop lists at most this many faces, the most covered first. */
export const MAX_FACES = 200;

/** A part's name, if it says something (an exporter's "geometry_0" does not). */
export const meaningful = (part: string) => !!part && !/^(geometry|mesh|object|node|primitive|unnamed)[\s_-]*\d*( part)?$/i.test(part);

/** Where a stroke is, in words: its zones, its named parts, and how many faces a loop holds. */
/**
 * 🖍 MARKNOTES (J, 13 Dec 2026: "how am i supposed to send this"): a picked thing's anchors, from its box: the middle of
 * each of its six sides, then its eight corners, each facing out. A mark with no anchors is refused by the Helper, so
 * every pick went nowhere. `on` is false: they stand on the box, not on the skin.
 */
export function boxAnchors(p: Pick<Picked, "what" | "box" | "parts">): Anchor[] {
  const { min: a, max: b } = p.box, mid = a.map((v, i) => (v + b[i]!) / 2);
  const part = (p.parts?.[0] ?? p.what).slice(0, 120);
  const at = (d: V3): Anchor => {
    const l = Math.hypot(...d) || 1;
    return { p: round3(d.map((s, i) => (s < 0 ? a[i]! : s > 0 ? b[i]! : mid[i]!)) as V3), n: round3(d.map((s) => s / l) as V3, 3), part, tri: -1, zone: "picked box", on: false };
  };
  const out: Anchor[] = [];
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const d: V3 = [0, 0, 0]; d[i] = s; out.push(at(d)); }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) out.push(at([x, y, z]));
  return out;
}

export function whereWords(s: Pick<Stroke, "shape" | "zones" | "parts" | "faces" | "anchors"> & { picked?: Picked }): string {
  if (s.picked) return s.picked.blocks && s.picked.blocks > 1 ? `${s.picked.what} (${s.picked.blocks} blocks)` : s.picked.what;
  const zones = s.zones.length ? s.zones : leadingZones(s.anchors.filter((a) => a.on).map((a) => a.zone), 2);
  const parts = s.parts.filter(meaningful).slice(0, 2);
  let w = zones.length ? `the ${zones.slice(0, 2).join(" and ")}` : "the empty space";
  if (parts.length) w += ` of ${parts.join(" and ")}`;
  if (s.shape === "loop" && s.faces.length) w += ` (${s.faces.length >= MAX_FACES ? `${MAX_FACES}+ faces` : `${s.faces.length} face${s.faces.length === 1 ? "" : "s"}`})`;
  return w;
}

export function amountWords(a?: Amount): string {
  if (!a) return "";
  if (a.kind === "distance") return `by ${fix(a.value)} units`;
  if (a.kind === "scale") return `to ×${fix(a.value)} its size`;
  return a.value;
}

export function towardWords(t?: Toward): string {
  if (!t) return "";
  if (t.kind === "direction") return t.words;
  if (t.kind === "stroke") return `to ${t.where}`;
  if (t.kind === "colour") return `to ${t.hex}`;
  return `like the ${t.zone}${meaningful(t.part) ? ` of ${t.part}` : ""}`;
}

/** The one sentence a correction reads back as (J's own wording wins once he edits it). */
export function sentence(c: Correction): string {
  if (c.sentence?.trim()) return c.sentence.trim();
  return autoSentence(c);
}

export function autoSentence(c: Correction): string {
  const mark = c.strokes.find((s) => s.role === "mark") ?? c.strokes[0];
  const where = mark ? whereWords(mark) : "the model";
  const at = takeWords(c.strokes);
  const seen = mark ? ` (drawn from the ${mark.camera.stop}${at ? `, ${at}` : ""})` : "";
  const words = c.words.trim() ? `: ${c.words.trim()}` : "";
  const shape = c.joined ? (c.joined.closed ? ` (${c.strokes.length} lines closed into one shape)` : ` (${c.strokes.length} lines joined)`) : "";
  const extra = [stretchWords(c.stretch), c.colour ? `colour it ${c.colour}` : ""].filter(Boolean).join(", ");
  const tailBits = `${extra ? `; ${extra}` : ""}${words}${seen}`;
  /* ✏️ MARKBOX: no "what should change?" filler; a mark with nothing chosen says where it is. */
  if (!c.verb) return `${extra || words ? "Change" : "Marked"} ${where}${shape}${tailBits}.`;
  const [head, tail] = SAY[c.verb];
  const bits = [head, `${where}${shape}`, tail, amountWords(c.amount), towardWords(c.toward)].filter(Boolean);
  return `${bits.join(" ")}${tailBits}.`;
}

/** ✏️ MARKBOX: when in the take the strokes were drawn: "at 1.42 s, frame 34", or each line's when they differ. */
export function takeWords(strokes: Pick<Stroke, "take">[]): string {
  const ts = strokes.map((s) => s.take).filter((t): t is NonNullable<Stroke["take"]> => !!t);
  if (!ts.length) return "";
  const one = (t: NonNullable<Stroke["take"]>) => `${fix(t.time)} s, frame ${t.frame}`;
  const all = [...new Set(ts.map(one))];
  return all.length === 1 ? `at ${all[0]}` : `lines at ${all.map((w, i) => `${i + 1}: ${w}`).join("; ")}`;
}

/** ✏️ MARKBOX: a stretch in words, Blender's axes: "stretch ×1.4 left–right, ×0.8 up–down". */
export function stretchWords(s?: { x: number; y: number; z: number }): string {
  if (!s) return "";
  const name = { x: "left–right", y: "front–back", z: "up–down" } as const;
  const bits = (["x", "y", "z"] as const).filter((k) => s[k] !== 1).map((k) => `×${fix(s[k])} ${name[k]}`);
  return bits.length ? `stretch ${bits.join(", ")}` : "";
}

/** ✏️ MARKBOX: J's own words for a mark, exactly as typed (spaces kept); the box holds only these. */
export const ownWords = (c: Pick<Correction, "words" | "sentence">) => (c.words || "");

/** All J can change on a note, as one string: the same before and after a send means it did not change on the way. */
export const noteSig = (c: Correction) => JSON.stringify([c.words, c.strokes.length, c.verb, c.amount, c.toward, c.stretch, c.colour, (c.pics ?? []).map((p) => [p.tag, p.data.length])]);

/** What a correction still lacks: a verb, an amount, something to go toward. */
export function gaps(c: Correction): ("what" | "how much" | "toward what")[] {
  const out: ("what" | "how much" | "toward what")[] = [];
  if (!c.verb && !c.words.trim() && !c.stretch && !c.colour) out.push("what");
  if (c.verb && amountKind(c.verb) && !c.amount) out.push("how much");
  if (c.verb && wantsToward(c.verb) && !c.toward && !c.words.trim()) out.push("toward what");
  return out;
}

/** The question that nudges a gap: "How much thinner?", "Move it toward what?". */
export function nudgeFor(c: Correction): string | null {
  const g = gaps(c)[0];
  if (!g) return null;
  if (g === "what") return `What should change in correction ${c.n}?`;
  const word = c.verb ? (SAY[c.verb][1] || c.verb) : "";
  if (g === "how much") return c.verb === "move" ? `How far should it move?` : `How much ${word}?`;
  if (c.verb === "recolour") return "Recolour to what? Pick a colour off the model.";
  if (c.verb === "add") return "Add what? Draw where it goes, or say it in words.";
  return `${SAY[c.verb!][0] === "Make" ? `Make it ${word}` : (c.verb![0]!.toUpperCase() + c.verb!.slice(1))} toward what? Draw the target, or an arrow.`;
}

/* ------------------------------------------------------------------ the meter */

export const STOPS = ["front", "back", "left", "right", "top", "three-quarter"] as const;
export type Stop = (typeof STOPS)[number];

/** The stops a camera counts for (azimuth round from the front, polar from straight above, in degrees). */
export function stopsOf(azimuth: number, polar: number): Stop[] {
  const out: Stop[] = [];
  const gap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  if (polar < 30) out.push("top");
  if (polar >= 35 && polar <= 135) {
    if (gap(azimuth, 0) <= 30) out.push("front");
    if (gap(azimuth, 180) <= 30) out.push("back");
    if (gap(azimuth, 90) <= 30) out.push("right");
    if (gap(azimuth, 270) <= 30) out.push("left");
  }
  const q = ((azimuth % 90) + 90) % 90;
  if (q >= 22 && q <= 68 && polar >= 40 && polar <= 85) out.push("three-quarter");
  return out;
}

/** A camera's place in words, for the sentence: "front", "back right", "top". */
export function stopName(azimuth: number, polar: number): string {
  if (polar < 30) return "top";
  if (polar > 150) return "underside";
  const names = ["front", "front right", "right", "back right", "back", "back left", "left", "front left"];
  return names[Math.round((((azimuth % 360) + 360) % 360) / 45) % 8]!;
}

export type Meter = {
  angles: Record<Stop, "none" | "looked" | "marked">;
  corrections: { n: number; gaps: string[] }[];
  zones: { marked: string[]; unmarked: string[] };
  parts: { marked: string[]; unmarked: string[] };
  score: number;
  nudges: string[];
};

const SAY_STOP: Record<Stop, string> = { front: "from the front", back: "from behind", left: "from the left", right: "from the right", top: "from above", "three-quarter": "from a three-quarter angle" };

/**
 * How deep the mark-up is: which angles J looked from and marked from, which corrections lack something, which
 * zones (and named parts) nothing touches. The nudges come in that order of use, three at most.
 */
export function meter(cs: Correction[], looked: Set<Stop>, parts: string[] = [], present: string[] = ZONES): Meter {
  const marked = new Set<Stop>();
  const zoneSet = new Set<string>(), partSet = new Set<string>();
  for (const c of cs) for (const s of c.strokes) {
    for (const st of stopsOf(s.camera.azimuth, s.camera.polar)) marked.add(st);
    for (const z of s.zones) zoneSet.add(z);
    for (const a of s.anchors) if (a.on) { zoneSet.add(a.zone); partSet.add(a.part); }
    for (const p of s.parts) partSet.add(p);
  }
  const angles = Object.fromEntries(STOPS.map((s) => [s, marked.has(s) ? "marked" : looked.has(s) ? "looked" : "none"])) as Meter["angles"];
  const corrections = cs.map((c) => ({ n: c.n, gaps: gaps(c) }));
  const named = parts.filter(meaningful);
  const zones = { marked: present.filter((z) => zoneSet.has(z)), unmarked: present.filter((z) => !zoneSet.has(z)) };
  const partsOut = { marked: named.filter((p) => partSet.has(p)), unmarked: named.filter((p) => !partSet.has(p)) };
  const complete = corrections.filter((c) => !c.gaps.length).length;
  const score = cs.length
    ? Math.round(100 * (0.35 * (STOPS.filter((s) => angles[s] === "marked").length / STOPS.length) + 0.4 * (complete / cs.length) + 0.25 * (zones.marked.length / Math.max(1, present.length))))
    : 0;
  const nudges: string[] = [];
  for (const c of cs) { const q = nudgeFor(c); if (q) nudges.push(q); }
  const order: Stop[] = ["back", "top", "left", "right", "three-quarter", "front"];
  for (const s of order) if (angles[s] === "none") nudges.push(`No view ${SAY_STOP[s]} yet.`);
  if (cs.length) {
    if (partsOut.unmarked.length && partsOut.marked.length) nudges.push(`Nothing marked on ${partsOut.unmarked.slice(0, 2).join(" or ")} yet.`);
    const sides = ["back", "top", "underside", "left", "right", "front"].filter((s) => present.some((z) => z.startsWith(s)) && !zones.marked.some((z) => z.startsWith(s)));
    if (sides.length) nudges.push(`Nothing marked on the ${sides[0]} yet.`);
  }
  if (!cs.length) nudges.unshift("Draw on the model: a line, a loop round something, or an arrow.");
  return { angles, corrections, zones, parts: partsOut, score, nudges: nudges.slice(0, 3) };
}

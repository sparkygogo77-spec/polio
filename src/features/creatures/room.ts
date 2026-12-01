/**
 * 🕳 SIMROOM (J, 1 Dec 2026: "this workspace should never takeover the whole page and coordinator panel, keep it all in
 * the workspace under the control panel so i can make changes, i want the simulator to generate only whats in a round").
 *
 * Two small pieces the Creatures room uses wherever it is opened:
 * - `workspaceBox`: where the workspace is on screen (the model's stage, else the board pane above the coordinator
 *   console, else the Models page's stage). The room is always drawn inside it, never over the console.
 * - `roundOf`: the round a take belongs to (its series: webswing_z1, _z2, _z3 …), as the models the room loads.
 *
 * No React and no three.js here (Node runs `roundOf` in tests/simroom.mjs).
 */
export type Rect = { left: number; top: number; width: number; height: number };
export type RoundModel = { name: string; url: string };
export type Round = { name: string; models: RoundModel[] };

export function workspaceBox(doc: Document = document): Rect {
  const focus = doc.querySelector<HTMLElement>("[data-model-focus-stage]");
  if (focus) return rect(focus.getBoundingClientRect());
  const pane = doc.querySelector<HTMLElement>("[data-studio-scroll]");
  if (pane) {
    const r = pane.getBoundingClientRect();
    const below = parseFloat(getComputedStyle(pane).getPropertyValue("--console-h")) || 0;
    return { left: r.left, top: r.top, width: r.width, height: Math.max(80, r.height - below) };
  }
  const stage = doc.querySelector<HTMLElement>("[data-model-stage]");
  if (stage) return rect(stage.getBoundingClientRect());
  return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
}
const rect = (r: DOMRect): Rect => ({ left: r.left, top: r.top, width: r.width, height: r.height });
export const sameRect = (a: Rect, b: Rect) => Math.abs(a.left - b.left) + Math.abs(a.top - b.top) + Math.abs(a.width - b.width) + Math.abs(a.height - b.height) < 1;

type SeriesLike = { name: string; takes: { name: string; glb: string | null }[] };
/**
 * The round `take` belongs to: every take of its series that has a .glb (the take itself first). Null when the take is in
 * no series (then the room offers the library, as before).
 */
export function roundOf(series: readonly SeriesLike[], take: string, url: (glb: string) => string): Round | null {
  const want = take.toLowerCase();
  const s = series.find((x) => x.takes.some((t) => t.name.toLowerCase() === want));
  if (!s) return null;
  const takes = s.takes.filter((t) => t.glb);
  takes.sort((a, b) => (a.name.toLowerCase() === want ? -1 : b.name.toLowerCase() === want ? 1 : 0));
  return { name: s.name.slice(s.name.lastIndexOf("/") + 1), models: takes.map((t) => ({ name: t.name, url: url(t.glb!) })) };
}

/* 🕳 SIMROOM sliders: a model's parts by name (no three.js here, so the room's panel can use them). */
export const PART_KINDS = ["leg", "arm", "claw", "pincer", "coxa", "trochanter", "femur", "patella", "tibia", "metatarsus", "tarsus"] as const;
/* Most specific first: "metatarsus" before "tarsus", a segment before "leg". */
const MATCH = ["metatarsus", "tarsus", "tibia", "patella", "femur", "trochanter", "coxa", "pincer", "claw", "arm", "leg"];
/** The kind a node's name is, or null ("Armature", the rig's root, is not an arm). */
export function partKind(name: string): string | null {
  const n = name.toLowerCase().replace(/armature/g, "");
  for (const k of MATCH) if (n.includes(k)) return k;
  return null;
}
/** The kinds a model has, for its sliders. */
export const kindsOf = (m: { parts: { kind: string }[] }) => [...new Set(m.parts.map((p) => p.kind))].sort((a, b) => PART_KINDS.indexOf(a as never) - PART_KINDS.indexOf(b as never));

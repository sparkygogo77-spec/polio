/**
 * 🎞 ANIMMAP (J, 6 Dec 2026, his drawing 11.webp): the animation map of one model. Along the top one orb per
 * animation (universal motions first, each with ONE icon every model shares; then the model's own, each with a line of
 * explanation); under the picked orb a vertical chain of its in-betweens (enter, loop, leave) with the variations of a
 * step stacked and cyclable; lines whose style says how two animations relate; a queue at the bottom that plays them in
 * order with a thin, editable sound track under it.
 *
 * The data is one `animmap.json` per model (`maps/<id>.animmap.json`) so the mod can draw the same map in game later.
 * Pure (types only) so `tests/animmap.mjs` runs it in Node.
 */

export type Relation = "follows" | "can-follow" | "variant" | "never";
export type Role = "enter" | "loop" | "leave" | "step";
export type ClipRef = { file: string; take: string; from?: number; to?: number };
export type Sound = { at: number; name: string };
export type Variant = { id: string; label: string; seconds?: number; clip?: ClipRef };
/** `model`: the step plays that model small in its box (🐂 BULLMAP: "rage_bull"), not a first-person take. */
export type ChainNode = { id: string; role: Role; label: string; seconds?: number; clip?: ClipRef; variants?: Variant[]; sounds?: Sound[]; guessed?: boolean; model?: string };
export type Anim = { id: string; label: string; icon: string; universal: boolean; fp?: boolean; explain?: string; chain: ChainNode[] };
export type Link = { from: string; to: string; type: Relation; guessed?: boolean };
export type AnimMap = { id: string; name: string; project: string; kind: string; partner?: string; fp?: boolean; source?: string; anims: Anim[]; links: Link[] };

/** How each relation is drawn (J: "different types of lines or connections or subtle indicators"). */
export const RELATIONS: { id: Relation; label: string; dash: string; width: number; fade: number }[] = [
  { id: "follows", label: "follows directly", dash: "", width: 2, fade: 1 },
  { id: "can-follow", label: "can follow", dash: "6 4", width: 1.6, fade: 0.85 },
  { id: "variant", label: "variant of", dash: "1 4", width: 2.2, fade: 0.8 },
  { id: "never", label: "never connects", dash: "2 6", width: 1.2, fade: 0.45 },
];
export const relationOf = (t: Relation) => RELATIONS.find((r) => r.id === t) ?? RELATIONS[0]!;
/** A press on a line steps it to the next relation (J corrects a guessed one; it stops being "guessed"). */
export const nextRelation = (t: Relation): Relation => RELATIONS[(RELATIONS.findIndex((r) => r.id === t) + 1) % RELATIONS.length]!.id;

/** What a step's flat box draws: its own small model, its take, the line doing its job (a step that names no model), or, for one that names a model with no small drawing (Doctor Doom's), words. */
export function puppetKind(node: { clip?: ClipRef; model?: string }): "bull" | "take" | "line" | "none" {
  if (node.model === "rage_bull") return "bull";
  return node.clip ? "take" : node.model ? "none" : "line";
}

/** The universal motions: one icon each, the same on every model. Keys are the `icon` field of an anim. */
export const UNIVERSAL = ["idle", "walk", "run", "eat", "attack", "hurt", "sleep", "swim", "turn", "pick-up", "use", "walk-bob"] as const;

/** Universal orbs first (in UNIVERSAL's order), then the model's own; a saved order (dragged by J) wins over both. */
export function orderedAnims(map: AnimMap, saved?: readonly string[]): Anim[] {
  const base = [...map.anims].sort((a, b) => {
    if (a.universal !== b.universal) return a.universal ? -1 : 1;
    if (a.universal) return UNIVERSAL.indexOf(a.icon as (typeof UNIVERSAL)[number]) - UNIVERSAL.indexOf(b.icon as (typeof UNIVERSAL)[number]);
    return 0;
  });
  if (!saved?.length) return base;
  const rank = (id: string) => { const i = saved.indexOf(id); return i < 0 ? saved.length + base.findIndex((a) => a.id === id) : i; };
  return [...base].sort((a, b) => rank(a.id) - rank(b.id));
}

/** Move `id` to sit before `before` (or to the end): the dragged order of the top row. */
export function moveBefore(order: readonly string[], id: string, before: string | null): string[] {
  const rest = order.filter((x) => x !== id);
  const i = before ? rest.indexOf(before) : -1;
  return i < 0 ? [...rest, id] : [...rest.slice(0, i), id, ...rest.slice(i)];
}

/** Vertical cycling of a stack of variants: wraps both ways. */
export const cycle = (i: number, n: number, dir: number) => (n <= 0 ? 0 : (((i + dir) % n) + n) % n);

/** The node (and its anim) for an id, or the anim itself when the id is an anim's. */
export function findNode(map: AnimMap, id: string): { anim: Anim; node: ChainNode | null } | null {
  for (const a of map.anims) {
    if (a.id === id) return { anim: a, node: null };
    const n = a.chain.find((c) => c.id === id);
    if (n) return { anim: a, node: n };
  }
  return null;
}

/** J's corrections over the file's links: `overrides["from>to"]` replaces the type and clears "guessed". */
export const linkKey = (l: { from: string; to: string }) => `${l.from}>${l.to}`;
export function withOverrides(links: readonly Link[], overrides: Readonly<Record<string, Relation>>): Link[] {
  return links.map((l) => (overrides[linkKey(l)] ? { ...l, type: overrides[linkKey(l)]!, guessed: false } : l));
}

/** The side branches of one anim: links between its orb or chain and another anim (box → line → box → circle); incoming ones (the other leads into this) sit on the left. */
export function branchesOf(map: AnimMap, anim: Anim, links: readonly Link[]): { link: Link; fromNode: string; target: Anim; targetNode: ChainNode | null; incoming: boolean }[] {
  const mine = new Set([anim.id, ...anim.chain.map((c) => c.id)]);
  const out: { link: Link; fromNode: string; target: Anim; targetNode: ChainNode | null; incoming: boolean }[] = [];
  for (const l of links) {
    const fromMine = mine.has(l.from), toMine = mine.has(l.to);
    if (fromMine === toMine) continue;
    const other = findNode(map, fromMine ? l.to : l.from);
    if (!other || other.anim.id === anim.id) continue;
    out.push({ link: l, fromNode: fromMine ? l.from : l.to, target: other.anim, targetNode: other.node ?? other.anim.chain[0] ?? null, incoming: !fromMine });
  }
  return out;
}

/** Where a chain node attaches a branch: its own id, or the anim's first node when the link names the anim. */
export const anchorOf = (anim: Anim, id: string) => (anim.chain.some((c) => c.id === id) ? id : anim.chain[0]?.id ?? id);

export type QItem = { key: string; anim: string; node: string; variant: number; label: string; seconds: number; clip?: ClipRef; sounds: Sound[]; model?: string; role?: Role };

/** Seconds of one node (variant `v`): its own, its clip's window, else the take's duration from `durations`. */
export function secondsOf(node: ChainNode, v: number, durations: Readonly<Record<string, number>> = {}): number {
  const va = node.variants?.[v];
  const clip = va?.clip ?? node.clip;
  const own = va?.seconds ?? node.seconds;
  if (own) return own;
  if (clip?.from != null && clip.to != null) return Math.max(0.1, clip.to - clip.from);
  if (clip) return durations[`${clip.file}/${clip.take}`] ?? 2;
  return 1;
}

let seq = 0;
/** One queue item for a node (a chain box) at variant `v`. */
export function queueItem(anim: Anim, node: ChainNode, v: number, durations?: Readonly<Record<string, number>>): QItem {
  const va = node.variants?.[v];
  return { key: `${node.id}#${v}#${++seq}`, anim: anim.id, node: node.id, variant: v, label: va ? `${anim.label}: ${va.label}` : `${anim.label}: ${node.label}`, seconds: secondsOf(node, v, durations), clip: va?.clip ?? node.clip, sounds: node.sounds ?? [], ...(node.model ? { model: node.model, role: node.role } : {}) };
}
/** A press on an orb queues its whole chain (enter, loop at the shown variant, leave). */
export function queueAnim(anim: Anim, variants: Readonly<Record<string, number>>, durations?: Readonly<Record<string, number>>): QItem[] {
  return anim.chain.map((n) => queueItem(anim, n, variants[n.id] ?? 0, durations));
}

/** The sound track: every queued item's sounds at their place on one time line; J's edits move (dt) or mute them, or swap the sound for another. */
export type SoundEdit = { dt?: number; mute?: boolean; name?: string };
export type TrackSound = { id: string; at: number; name: string; muted: boolean; item: string };
export function soundTrack(queue: readonly QItem[], edits: Readonly<Record<string, SoundEdit>> = {}): { total: number; starts: number[]; sounds: TrackSound[] } {
  let t = 0;
  const starts: number[] = [];
  const sounds: TrackSound[] = [];
  for (const q of queue) {
    starts.push(t);
    q.sounds.forEach((s, i) => {
      const id = `${q.key}~${i}`;
      const e = edits[id] ?? {};
      sounds.push({ id, at: Math.max(0, t + s.at + (e.dt ?? 0)), name: e.name ?? s.name, muted: !!e.mute, item: q.key });
    });
    t += q.seconds;
  }
  return { total: t, starts, sounds };
}

/** Which queued item plays at time `t` (and how far into it). */
export function playingAt(queue: readonly QItem[], t: number): { index: number; into: number } {
  let s = 0;
  for (let i = 0; i < queue.length; i++) {
    if (t < s + queue[i]!.seconds) return { index: i, into: t - s };
    s += queue[i]!.seconds;
  }
  return { index: -1, into: 0 };
}

/**
 * 🎞 ANIMMAP2 (Play on the model): where the 3D take stands at queue time `t`. `clip` null: this item has no recorded
 * take (a webshooter state, a mob clip), so the model holds still while the flat stage plays it. `tt` is seconds into
 * the take (from its window's start, looping inside the window when the item lasts longer than it).
 */
export function labAt(queue: readonly QItem[], t: number, durations: Readonly<Record<string, number>> = {}): { index: number; clip: ClipRef | null; tt: number } | null {
  const p = playingAt(queue, t);
  if (p.index < 0) return null;
  const q = queue[p.index]!;
  if (!q.clip) return { index: p.index, clip: null, tt: 0 };
  const from = q.clip.from ?? 0;
  const end = q.clip.to ?? durations[`${q.clip.file}/${q.clip.take}`] ?? from + q.seconds;
  return { index: p.index, clip: q.clip, tt: from + (p.into % Math.max(0.1, end - from)) };
}

/**
 * 🎞 ANIMMAP2 (drag a line): J draws a line from a step to another animation, or to one of its steps. A drawn line is
 * "follows directly" and never guessed; drawn again onto the same pair it is taken back (the file's own links stay).
 * Lines inside one animation are not relations between animations: refused (null).
 */
export function drawLink(map: AnimMap, added: readonly Link[], from: string, to: string): Link[] | null {
  const a = findNode(map, from), b = findNode(map, to);
  if (!a || !b || a.anim.id === b.anim.id) return null;
  const k = linkKey({ from, to });
  if (added.some((l) => linkKey(l) === k)) return added.filter((l) => linkKey(l) !== k);
  return [...added, { from, to, type: "follows" }];
}
/** The file's links (and guesses), then J's drawn ones (a drawn line over a file's link replaces it), then his presses. */
export function allLinks(map: AnimMap, added: readonly Link[], overrides: Readonly<Record<string, Relation>>): Link[] {
  const drawn = new Set(added.map(linkKey));
  return withOverrides([...guessLinks(map).filter((l) => !drawn.has(linkKey(l))), ...added], overrides);
}

/**
 * Where a relation is not written down, guess it from the names (shared stem → variant of; enter/leave of the same
 * anim → follows directly). Every guessed link carries `guessed: true` so the map draws it as a guess J can correct.
 */
export function guessLinks(map: AnimMap): Link[] {
  const known = new Set(map.links.map(linkKey));
  const out: Link[] = [];
  const stem = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, "").split(" ")[0] ?? "";
  for (const a of map.anims) for (const b of map.anims) {
    if (a.id >= b.id || a.universal || b.universal) continue;
    if (stem(a.label) && stem(a.label) === stem(b.label) && !known.has(`${a.id}>${b.id}`)) out.push({ from: a.id, to: b.id, type: "variant", guessed: true });
  }
  return [...map.links, ...out];
}

/** The rows above the map (J: project → its mods / item kinds → the things in the picked kind → the thing centred). */
export const KINDS = [
  { id: "rings", label: "Rings" },
  { id: "lanterns", label: "Lanterns" },
  { id: "doom", label: "Doctor Doom" },
  { id: "queue", label: "Queued rounds" },
  { id: "webshooters", label: "Webshooters" },
  { id: "mammoths", label: "Mammoths" },
  { id: "mobs", label: "Mobs" },
  { id: "arenas", label: "Boss arenas" },
] as const;

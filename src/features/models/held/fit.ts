/**
 * 🎭 SKINFIT (J, 12 Dec 2026: "i want to see items like these that are used in hands in 1st person and third person views …
 * wont be rating some of the guns … until i have them in proper first person view"): what is held, where the hands go on it,
 * how big it is in the hand, and its moves. Read off the model's own parts, so every gun of every round fits with no table.
 *
 * Plain numbers, no three.js and no page: tests/skinfit.mjs runs this file as it is.
 */
export type V3 = [number, number, number];
export type Box = { min: V3; max: V3 };
export type HeldKind = "gun" | "lantern" | "glove" | "ring" | "thing";

/** A model's own path in J's library, or its address. */
export const pathOf = (url: string) => { try { const u = new URL(url, "http://x"); return decodeURIComponent(u.searchParams.get("path") ?? u.pathname); } catch { return url; } };
/** What a model is in the hand; null for a creature, a place, or anything never held. Its name first, then its folder. */
export function heldKind(name: string, url = ""): HeldKind | null {
  const bits = pathOf(url).split(/[\\/]/), file = (bits.pop() ?? "").replace(/\.(glb|gltf)$/i, ""), folder = bits.slice(1).join("/");
  const own = `${name} ${file}`.toLowerCase(), all = `${own} ${folder}`.toLowerCase();
  if (/(?:^|[^a-z0-9])(?:mob|mobs|boss|bosses|vehicle|vehicles)(?![a-z])/.test(own)) return null;
  if (/glove|gauntlet/.test(own)) return "glove";
  if (/forge|construct/.test(own)) return null;
  if (/(?:^|[^a-z0-9])(?:barrett|m82|m107|m24(?:0b?|9)?|l96|awp|svd|svu|xpr(?:50)?|locus|scavenger|dragunov|kar98k?|cheytac|msr|intervention)(?![a-z])/.test(own)) return "gun";
  if (/gun(?!dam|ship)|pistol|revolver|rifle|1911|ak[s_-]*74u|ak[_-]?47|olympia|magnum|m16a?2?|m14|mp5|mp40|deagle|an94|awm|five-?seven|shotgun|carbine|smg|sniper|raygun|spas|famas|(?:^|[^a-z0-9])scar(?:[_-]?[hl])?(?![a-z])|glock|python|colt|beretta|thompson|garand|b23r|galil|ballista|dsr|stg|peacekeeper|krig|xm4|maddox|mp7/.test(all)) return "gun";
  if (/lantern|battery|(^|[\s_-])(lamp|torch)/.test(own)) return "lantern";
  /* 💍 ITEMFIX: a model chat's takes carry its lane's name (ringten_photo): still a ring, worn on the fist */
  if (/(^|[\s_./-])rings?(ten)?([\s_./-]|\d|$)/.test(all)) return "ring";
  if (/(^|[\s_./-])(sword|axe|pickaxe|hammer|staff|wand|shield|spear|dagger|knife|bow|tool|item)s?([\s_./-]|\d|$)/.test(own)) return "thing";
  return null;
}
/** A round is of held things when most of its models are. */
export const isHeldRound = (items: readonly { name: string; url: string }[]) => items.length > 0 && items.filter((x) => heldKind(x.name, x.url)).length * 2 > items.length;

/* ------------------------------------------------------------------------------------------------------------- the guns */

export type GunFit = {
  /** a rifle: both hands along it, its stock past your shoulder */ long: boolean;
  /** how many times its file's size it is drawn in the hand (a short gun bigger, as the game draws held items) */ scale: number;
  /** the middle of the right fist */ grip: V3; /** the left fist: under the barrel of a rifle, round the grip of a pistol */ off: V3;
  /** where the eye looks along the top */ sight: V3; muzzle: V3; /** where a spent case leaves */ port: V3;
};
const mid = (b: Box): V3 => [0, 1, 2].map((i) => (b.min[i]! + b.max[i]!) / 2) as V3;
/** A gun's points, from its parts' boxes (+x the muzzle, +y up): the magazine is inside a pistol's grip; a rifle's grip is behind its trigger. */
export function gunFit(all: Box, parts: Readonly<Record<string, Box>>): GunFit {
  const length = all.max[0] - all.min[0], tall = all.max[1] - all.min[1], mz = (all.min[2] + all.max[2]) / 2, long = length > 0.5;
  const span = Math.max(0.05, length, tall * 0.72);
  const scale = Math.round(Math.max(1, Math.min(3.2, 0.7 / span)) /* 🎛 SANDGUN3 (note 168: "my guns are all too small still"): a quarter bigger; vertical shields use height too so they stay ~1x */ * 100) / 100;
  const trig = parts.trigger ? mid(parts.trigger) : ([all.min[0] + length * 0.35, all.min[1] + tall * 0.6, mz] as V3), mag = parts.mag ?? parts.magazine;
  const pistol = !long && mag && mag.min[0] < trig[0];
  // On the modular revolvers the cylinder and grip are separate mesh groups.
  const handle = parts.pistol_grip ?? parts.pistolgrip ?? parts.grip ?? parts.handle;
  const grip: V3 = handle ? mid(handle) : pistol ? [(mag.min[0] + mag.max[0]) / 2 + 0.004, mag.min[1] + (mag.max[1] - mag.min[1]) * 0.55, mz] : [Math.max(all.min[0] + 0.02, trig[0] - 0.034), Math.max(all.min[1] + 0.02, trig[1] - 0.03), mz];
  if (long && parts.stock && !handle) grip[0] = Math.max(grip[0], Math.min(trig[0], parts.stock.max[0] + .015));
  const barrelY = parts.flash ? mid(parts.flash)[1] : parts.barrel ? mid(parts.barrel)[1] : all.max[1] - tall * 0.2;
  const ahead = Math.max(trig[0] + 0.24, (mag && mag.min[0] > trig[0] ? mag.max[0] : trig[0]) + 0.08);
  const off: V3 = long ? [Math.min(all.max[0] - 0.2, ahead), barrelY - 0.035, mz] : [grip[0] + 0.012, grip[1] - 0.012, mz];
  if (long) {
    const guard = parts.handguard ?? parts.foregrip ?? parts.forend;
    const front = mag && mag.min[0] > grip[0] ? mag.max[0] : trig[0];
    off[0] = Math.min(all.max[0] - .035, Math.max(front + .025, guard ? mid(guard)[0] : off[0]));
    off[1] = Math.min(guard?.min[1] ?? barrelY - .045, (parts.receiver?.max[1] ?? barrelY) - .065);
  }
  const rear = parts.slide ?? all;
  // Rear aperture at the front post's height. Side controls can skew the
  // whole gun's bounding box, so take the centreline from the sights.
  const notch = parts.sight_rear ?? parts.rear_sight, post = parts.sight_front ?? parts.front_sight;
  const notchH = notch ? notch.max[1] - notch.min[1] : 0;
  // Approximate the upper opening when only boxes are available. sightLine measures the mesh.
  // Low pistol blade (3-dot / U-notch): aim across the upper-middle of the rear notch, never above the rear sight.
  const sightY = notch && post
    ? (notchH > 0.02
      ? notch.min[1] + notchH * 0.72
      : Math.min(post.max[1], notch.min[1] + notchH * 0.72))
    : all.max[1] - .0035;
  const sight: V3 = notch && post
    ? [mid(notch)[0], sightY, mid(post)[2]]
    : [long ? trig[0] : rear.min[0] + .01, sightY, parts.barrel ? mid(parts.barrel)[2] : mz];
  return {
    long, scale, grip, off, sight, muzzle: [Math.max(parts.barrel?.max[0] ?? all.max[0], parts.slide?.max[0] ?? -9), barrelY, sight[2]],
    port: parts.casing ? [mid(parts.casing)[0] + 0.02, parts.casing.max[1], parts.casing.max[2] + 0.006] : [trig[0] + 0.02, barrelY + 0.01, mz + 0.012],
  };
}

/** Where the shot leaves with the parts that show now. `all`, `parts`: the boxes without what is taken off. `can`: the box of what is
 *  screwed on the muzzle, or null: past its end when there is one. Only the muzzle: the hands and the sights stay where they are. */
export function muzzleNow(all: Box, parts: Readonly<Record<string, Box>>, can: Box | null): V3 {
  const m = gunFit(all, parts).muzzle;
  return can ? [Math.max(m[0], can.max[0]), m[1], m[2]] : m;
}

/* ------------------------------------------------------------------------------------------------------------- its moves */

/** One thing to watch: what the body does, and the item's own clip with it. */
export type Move = { id: string; label: string; clip?: string; /** the clip goes round */ loop?: boolean; walk?: boolean; aim?: boolean; /** seconds, for a move with no clip */ for?: number; /** one of the item's own, past the five every item has */ own?: boolean };
const say = (clip: string) => {
  const s = clip.replace(/^(?:g|h|ring)_/i, "").replace(/[_\s-]+/g, " ").trim() || "Clip";
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const LOOPS = /idle|rest|_walk$|_aim$|_ads$|_open$|hold$|_palm$|_side$|_beam$|overcharge|_low$|_empty$/i;
/**
 * The moves of an item, the five J asked for first (idle, walk, aim, fire or use, reload), then every clip of its own.
 * `reload_empty` is a move; a gun's `_empty` (the slide held back) is a pose, and is left out.
 */
export function movesOf(kind: HeldKind, clips: readonly string[]): Move[] {
  const find = (re: RegExp) => clips.find((c) => re.test(c)), idle = find(/idle|rest|_open$/i);
  const at = (clip: string | undefined) => (clip ? { clip, loop: LOOPS.test(clip) && !/reload/i.test(clip) } : {});
  const walk = kind === "gun" ? find(/(?:^|[_ .-])walk(?:$|[_ .-])/i) : undefined;
  const out: Move[] = [{ id: "idle", label: "Idle", ...at(idle) }, { id: "walk", label: "Walk", walk: true, ...at(walk ?? idle) }];
  const word = { gun: "Aim", lantern: "Raise", glove: "Raise", ring: "Raise", thing: "Look" }[kind];
  const raise = kind === "gun" ? find(/(?:^|[_ .-])(?:aim|ads)$/i) : kind === "glove" ? find(/_palm$/i) : kind === "ring" ? find(/_beam$/i) : undefined;
  out.push({ id: "aim", label: word, aim: true, ...at(raise ?? idle) });
  const use = kind === "gun" ? find(/^fire$/i) ?? find(/_fire$/i) : kind === "glove" ? find(/(^|_)fist$/i) : kind === "ring" ? find(/(^|_)fire$/i) : find(/(^|_)(use|swing|charge)$/i);
  out.push({ id: "use", label: kind === "gun" || kind === "ring" ? "Fire" : kind === "glove" ? "Fist" : kind === "lantern" && use ? "Charge" : "Use", aim: kind !== "thing", ...at(use), ...(use ? {} : { for: kind === "lantern" ? 2.2 : 0.6 }) });
  const load = kind === "gun" ? find(/(^|_)reload$/i) : kind === "ring" ? find(/(^|_)charge$/i) : undefined;
  if (load) out.push({ id: "reload", label: kind === "ring" ? "Charge" : "Reload", ...at(load) });
  else if (kind === "gun") out.push({ id: "reload", label: "Reload", for: 1.8 });
  const used = new Set(out.map((m) => m.clip).filter(Boolean));
  const labels = new Set(out.map((m) => m.label.toLowerCase()));
  for (const c of clips) {
    if (used.has(c) || /idle$|rest$/i.test(c) || (/_empty$/i.test(c) && !/reload/i.test(c)) || /fire_last$/i.test(c)) continue;
    used.add(c);
    const base = say(c);
    let label = base;
    for (let n = 2; labels.has(label.toLowerCase()); n++) label = `${base} (${n})`;
    labels.add(label.toLowerCase());
    out.push({ id: c, label, own: true, aim: kind === "glove" || kind === "ring" || (kind === "gun" && /burst|fire/i.test(c)) || (kind === "lantern" && /release|charge/i.test(c)), ...at(c) });
  }
  return out;
}
/**
 * 💍 RINGTEN2 (J, 15 Dec 2026, note 56: "we will have to create light traced shadow green fog or something to get really
 * good glowing effects, attempt those for me"): a ring's see-through glow parts (`fx_` rays, fog, halo) are drawn as added
 * light, and its own light, the x scale of its `fx_light` node (0.001 dark, 1 full, up to 2 in a flash), lights your fist,
 * you and the grass green. `level` null: a ring with no `fx_light` keeps the old rule, a fixed glow while it fires, beams
 * or charges. The number is the third-person light's strength; first person scales it to the fist's size.
 */
export const isGlowPart = (name: string) => /^fx_/i.test(name);
export function ringLight(level: number | null, clip: string): number {
  if (level === null || !Number.isFinite(level)) return /fire|beam|charge|power_on/i.test(clip) ? 2.5 : 0;
  return Math.max(0, Math.min(2, level) - 0.02) * 2.2;
}
/** A round of moves names the clip it is about: that one opens. */
export const moveFor = (moves: readonly Move[], clip?: string): Move | null => (clip ? moves.find((m) => m.clip === clip && m.id !== "walk" && m.id !== "aim") ?? null : null);
/** The whole show, one after the other: the five, a gun fired from the hip and again aimed. */
export function tour(moves: readonly Move[]): Move[] { return moves.filter((m) => !m.own).flatMap((m) => (m.id === "use" ? [{ ...m, aim: false }, m] : [m])); }
/** How long a move is watched before the next one. */
export const secondsOf = (m: Move, clip: number) => (m.id === "idle" ? 1.8 : m.id === "walk" ? 3.2 : m.id === "aim" ? 1.6 : m.loop ? Math.max(2, Math.min(4, clip)) : (clip || m.for || 1) + 0.35);

/* ------------------------------------------------------------------------------------------------- the three views' room */

export type Pane = { id: "alone" | "first" | "third"; x: number; y: number; w: number; h: number };
/** 🎛 SANDGUN: where a small camera box sits on the big view. */
export type Corner = "tl" | "tr" | "bl" | "br";
export const CORNERS: readonly Corner[] = ["tl", "tr", "bl", "br"];
/** The size of a corner box: square, about a third of the short side. */
export const boxSide = (w: number, h: number) => Math.floor(Math.max(96, Math.min(300, Math.min(w * 0.3, h * 0.4))));
/**
 * 🎛 SANDGUN (J, 15 Dec 2026: "I want to be in control of the middle one … the by itself and on you … camera square box views
 * in the top right and left of my view while i have the gun in my hands", "no need for the divider lines"): the big view fills
 * the room (yours, or the gun by itself while you rate its parts) and the other two are square camera boxes in its corners.
 * The two boxes never sit on each other; a box asked into the other's corner takes the next free one. Under 360 wide the
 * boxes have no room on top: the old stack (yours on top, the two under it), nothing over anything.
 */
export function panes(w: number, h: number, o: { main?: "first" | "alone"; alone?: Corner; third?: Corner; inset?: number } = {}): Pane[] {
  const main = o.main ?? "first", small = (["alone", "first", "third"] as const).filter((x) => x !== main) as [Pane["id"], Pane["id"]], gap = 6;
  if (w < 360 || h < 240) {
    const top = Math.floor((h - gap) * 0.54), half = Math.floor((w - gap) / 2);
    return [{ id: main, x: 0, y: 0, w, h: top }, { id: small[0], x: 0, y: top + gap, w: half, h: h - top - gap }, { id: small[1], x: half + gap, y: top + gap, w: w - half - gap, h: h - top - gap }];
  }
  const s = boxSide(w, h), m = o.inset ?? 8, at = (c: Corner) => ({ x: c[1] === "l" ? m : w - m - s, y: c[0] === "t" ? m : h - m - s });
  const want: Record<string, Corner> = { alone: o.alone ?? "tl", third: o.third ?? "tr", first: o.alone ?? "tl" };
  const a = want[small[0]]!, b0 = want[small[1]]!, b = b0 === a ? CORNERS.find((c) => c !== a)! : b0;
  return [{ id: main, x: 0, y: 0, w, h }, { id: small[0], ...at(a), w: s, h: s }, { id: small[1], ...at(b), w: s, h: s }];
}
/** An attachment's own file beside the gun that wears it (`attach/on_sight1` → `attach/attach_sight1`): shown by itself in the first view. */
export const partFile = (url: string): string | undefined => (/attach(%2F|\/)on_(?!fitted)[^/%]+\.glb/i.test(url) ? url.replace(/attach(%2F|\/)on_/i, "attach$1attach_") : undefined);

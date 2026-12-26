/**
 * 🧱 SANDROUNDS (J, 12 Dec 2026): "find a way to include every round in the one sandbox, then when going to another
 * question it slides all the previous models for the new rounds but i only view one at a time … i should be able to mix
 * and match all of these qualities as well as marks that are savd when i make them".
 *
 * The plain rules, with no page and no three.js (tests/sandrounds-rules.mjs runs this file as it is):
 *   the grid        where up to 20 models stand
 *   a feel          the numbers of one option's shot: from its card, else what its own clip does, else its words
 *   the mix         one option per quality; what the shown model then does
 *   what is new     the parts of the model the option's "new" words name
 *   the note        what Send tells the coordinator
 */

/* ---------------------------------------------------------------------------------------------------------- the grid */

export const PAGE = 20;
/** Columns for `n` models: one row to 4, else five wide (20 = 5 × 4). */
export const colsFor = (n: number) => (n <= 4 ? Math.max(1, n) : n <= 6 ? 3 : n <= 8 ? 4 : 5);
/** The middle of each cell, the whole grid centred on 0, 0; rows go down. */
export function gridSpots(n: number, w: number, h: number): [number, number][] {
  const cols = colsFor(n), rows = Math.ceil(n / cols);
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols), inRow = row === rows - 1 ? n - row * cols : cols;
    return [((i % cols) - (inRow - 1) / 2) * w, ((rows - 1) / 2 - row) * h];
  });
}
/** The 20 that hold option `at`. */
export const pageOf = <T>(list: readonly T[], at: number): T[] => { const p = Math.floor(Math.max(0, at) / PAGE) * PAGE; return list.slice(p, p + PAGE); };
export const wrap = (i: number, n: number) => (n ? ((i % n) + n) % n : 0);

/** Vertical clearance above nearby ground so tall sandbox grass (up to 1.65 blocks) never slices staged gun rounds. */
export const TALL_GRASS_CLEARANCE = 1.85;
/** Midpoint Y for an anvil-staged round grid, guaranteed clear of both anvil top and surrounding tall grass. */
export function anvilGridMidY(
  anvilTopY: number,
  rows: number,
  cellH: number,
  maxNearbyGroundY = anvilTopY - 1,
  grassClearance = TALL_GRASS_CLEARANCE,
): number {
  const ground = Number.isFinite(maxNearbyGroundY) ? maxNearbyGroundY : anvilTopY - 1;
  const floorY = Math.max(anvilTopY + 0.75, ground + grassClearance);
  return floorY + (rows * cellH) / 2;
}
/** Whether something standing at (dx, dz) from the anvil shows round or behind a staged grid. The view looks along -z, so
 * what it sees behind the guns gets wider the further back it is. `pad`: its own size. */
export function inStageBackdrop(dx: number, dz: number, pad = 0): boolean {
  if (Math.hypot(dx, dz) < 9.5 + pad) return true;
  return dz < 2 && dz > -26 - pad && Math.abs(dx) < 6 + 0.75 * Math.abs(dz) + pad;
}
/** Horizontal foliage clear zone around an anvil-staged round grid (clears tall grass/flowers around staged guns). */
export function gunStageClearZone(
  cx: number,
  cz: number,
  cols: number,
  cellW: number,
  padX = 2.2,
  backZ = 2.5,
  frontZ = 4.5,
): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const halfW = (Math.max(1, cols) * cellW) / 2 + padX;
  return { minX: cx - halfW, maxX: cx + halfW, minZ: cz - backZ, maxZ: cz + frontZ };
}

/* ---------------------------------------------------------------------------------------------------------- the feel */

export type Quality = "flash" | "slide" | "shell" | "bullet" | "hammer" | "kick" | "reach" | "volume" | "type";
export const QUALITIES: { id: Quality; label: string; part: string }[] = [
  { id: "flash", label: "Flash", part: "flash" }, { id: "slide", label: "Slide", part: "slide" }, { id: "shell", label: "Shell", part: "casing" },
  { id: "bullet", label: "Bullet", part: "bullet" }, { id: "hammer", label: "Hammer", part: "hammer" }, { id: "kick", label: "Kick", part: "root" },
  { id: "reach", label: "Heard", part: "barrel" }, { id: "volume", label: "Loud", part: "barrel" }, { id: "type", label: "Sound", part: "barrel" },
];
export type Feel = {
  /** times the plain flash */ flash: number; /** mm the slide goes back */ slide: number; /** cm the case is thrown in the clip */ shell: number;
  bullet: number; /** degrees */ hammer: number; /** degrees up */ kick: number; /** mm back */ back: number;
  /** blocks it is heard over */ reach: number; /** dB */ volume: number; gain: number; type: string; /** the recordings, A to E, and S with a can on */ set: string;
};
export const PLAIN: Feel = { flash: 1, slide: 0, shell: 0, bullet: 0, hammer: 0, kick: 6, back: 5, reach: 48, volume: 156, gain: 0.85, type: "pistol shot", set: "D" };
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
/** 🎛 SANDGUN2: S is 🛠 ATTACH1911's muffled shot (the old one with its highs and tail cut), for a gun with a silencer on. */
export const SETS = ["A", "B", "C", "D", "E", "S"];
/** The recording set that sounds like these words, when the card names none. */
export function setFor(words: string): string {
  if (/boom|deep|\.50|heavy|magnum/i.test(words)) return "A";
  if (/crack|sharp|rifle|snap/i.test(words)) return "B";
  if (/silenc|suppress|\bcan\b/i.test(words) && !/\bno (silencer|suppressor|can)\b/i.test(words)) return "S";
  if (/quiet|soft/i.test(words)) return "E";
  return "D";
}
/** A card's `feel`, as the model chats write it. */
export function feelOfCard(raw: unknown): Partial<Feel> {
  if (!raw || typeof raw !== "object") return {};
  const f = raw as Record<string, unknown>, s = (f.sound ?? {}) as Record<string, unknown>;
  const type = typeof s.type === "string" ? s.type : undefined, file = typeof s.files === "string" ? s.files.split(/[\\/]/).pop() : undefined;
  const set = file && SETS.includes(file) ? file : type ? setFor(type) : undefined;
  return clean({
    flash: num(f.muzzle_flash_x), slide: num(f.slide_back_mm), hammer: num(f.hammer_fall_deg), kick: num(f.kick_up_deg), back: num(f.kick_back_mm),
    reach: num(s.reach_blocks), volume: num(s.volume_db), gain: num(s.gain), type, set,
  });
}
/** The same numbers out of an option's words, for a round whose options carry no `feel`. */
export function feelOfWords(words: string): Partial<Feel> {
  const n = (re: RegExp) => { const m = re.exec(words); return m ? Number(m[1]) : undefined; };
  const type = /sound:\s*(.*?)(?:,\s*(?:heard|\d+\s*dB)|;|\.(?:\s|$)|$)/i.exec(words)?.[1]?.trim() || undefined;
  return clean({ kick: n(/kicks?(?: up)?\s+(\d+(?:\.\d+)?)/i), back: n(/(\d+(?:\.\d+)?)\s*mm back/i), reach: n(/heard\s+(\d+)\s*blocks/i), volume: n(/(\d+)\s*dB/i), type, set: type ? setFor(type) : undefined });
}
function clean<T extends object>(o: T): Partial<T> { return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>; }

/** A clip's track, as three.js names it: `g_slide.position`, with its values in a row. */
export type Track = { name: string; values: ArrayLike<number> };
/** What a fire clip really does: how far the slide goes, the hammer turns, the case flies, the gun kicks. */
export function feelOfClip(tracks: readonly Track[]): Partial<Feel> {
  const find = (part: string, prop: string) => tracks.find((t) => new RegExp(`(^|_)${part}\\.${prop}$`, "i").test(t.name));
  const far = (t?: Track) => { if (!t) return 0; let m = 0; for (let i = 3; i < t.values.length; i += 3) m = Math.max(m, Math.hypot(t.values[i]! - t.values[0]!, t.values[i + 1]! - t.values[1]!, t.values[i + 2]! - t.values[2]!)); return m; };
  const turn = (t?: Track) => { if (!t) return 0; let m = 0; for (let i = 4; i < t.values.length; i += 4) { let d = 0; for (let k = 0; k < 4; k++) d += t.values[i + k]! * t.values[k]!; m = Math.max(m, 2 * Math.acos(Math.min(1, Math.abs(d)))); } return (m * 180) / Math.PI; };
  const r = (v: number, k = 1) => (v > 1e-4 ? Math.round(v * k) / k : undefined);
  const size = (t?: Track) => { if (!t) return undefined; let m = 0; for (let i = 0; i < t.values.length; i++) m = Math.max(m, t.values[i]!); return m > 0.01 ? Math.round(m * 10) / 10 : undefined; };
  return clean({
    slide: r(far(find("slide", "position")) * 1000), shell: r(far(find("casing", "position")) * 100), bullet: find("bullet", "position") ? 1 : undefined,
    hammer: r(turn(find("hammer", "quaternion"))), kick: r(turn(find("root", "quaternion")), 10), back: r(far(find("root", "position")) * 1000), flash: size(find("flash", "scale")),
  });
}
/** The numbers an option is shown with: its card first, then its clip, then its words. */
export function feelOf(o: { feel?: unknown; why?: string; desc?: string }, clip: Partial<Feel> = {}): Feel {
  return { ...PLAIN, ...clip, ...feelOfWords(`${o.why ?? ""} ${o.desc ?? ""}`), ...feelOfCard(o.feel) };
}
/** The fields each quality carries from one option into another. */
export const FIELDS: Record<Quality, (keyof Feel)[]> = { flash: ["flash"], slide: ["slide"], shell: ["shell"], bullet: ["bullet"], hammer: ["hammer"], kick: ["kick", "back"], reach: ["reach"], volume: ["volume", "gain"], type: ["type", "set"] };
/** A quality in one short piece of text (the picture on the card says the rest). */
export function sayQuality(q: Quality, f: Feel): string {
  switch (q) {
    case "flash": return `${f.flash}×`;
    case "slide": return `${f.slide} mm`;
    case "shell": return `${f.shell} cm`;
    case "bullet": return f.bullet ? "flies" : "none";
    case "hammer": return `${f.hammer}°`;
    case "kick": return `${f.kick}° · ${f.back} mm`;
    case "reach": return `${f.reach} blocks`;
    case "volume": return `${f.volume} dB`;
    case "type": return f.type;
  }
}
/** The qualities this model has at all (a rifle without a hammer shows no hammer card). */
export function hasQuality(q: Quality, f: Feel): boolean { return q === "slide" ? f.slide > 0 : q === "shell" ? f.shell > 0 : q === "bullet" ? f.bullet > 0 : q === "hammer" ? f.hammer > 0 : true; }

/* ----------------------------------------------------------------------------------------------------------- the mix */

/** Which option each quality is taken from. */
export type Mix = Partial<Record<Quality, string>>;
/** The shown option's own numbers with the mix's put in. */
export function mixed(own: Feel, mix: Mix, of: (key: string) => Feel | null): Feel {
  const out = { ...own } as Record<string, unknown>;
  for (const [q, key] of Object.entries(mix) as [Quality, string][]) { const f = of(key); if (f) for (const k of FIELDS[q]) out[k] = f[k]; }
  return out as Feel;
}
/** A press on a card's key: this option gives the quality; pressed again, it goes back to each model's own. */
export function toggleMix(mix: Mix, q: Quality, key: string): Mix { const next = { ...mix }; if (next[q] === key) delete next[q]; else next[q] = key; return next; }
/** How many times a part's own movement is played. */
export const ratio = (want: number, own: number) => (own > 1e-6 ? Math.max(0, Math.min(6, want / own)) : 1);

/** Heard at `d` blocks: full beside it, nothing past its reach. */
export const heard = (f: Pick<Feel, "gain" | "reach">, d: number) => f.gain * Math.max(0, 1 - d / Math.max(1, f.reach)) ** 1.5;

/* ---------------------------------------------------------------------------------------------------- what is new on it */

const SAYS: Record<string, RegExp> = {
  slide: /\bslides?\b|serration|sight/i, barrel: /barrel|muzzle|bushing|silencer|suppress/i, hammer: /hammer/i, trigger: /trigger/i, mag: /\bmag(azine)?s?\b|clip\b/i,
  safety: /safety|lever/i, slidestop: /slide ?stop|lever/i, magrel: /release|button/i, gripsafety: /beaver|grip safety/i,
  root: /\bgrips?\b|scales|wood|frame|guard|rail|scope|legs?\b|launcher|stock|body|plates?/i,
  hand: /palm|back plate|knuckle/i, tc: /thumb/i, f1a: /finger/i, f2a: /finger/i, f3a: /finger/i, f4a: /finger/i,
};
/** "g_barrel", "barrel_mesh", "barrel_mesh_1" → "barrel". */
export const partName = (mesh: string) => mesh.replace(/(_mesh)?(_\d+)*$/i, "").replace(/^[gh]_/i, "").toLowerCase();
/** What never counts as the model's surface: flash, case, bullet, glow pieces. */
export const isEffect = (mesh: string) => /^(flash|casing|bullet|fx|glow|swirl)/i.test(partName(mesh));
/** The parts an option's "new" words name; else the ones whose shape differs most from the other options (`changed`). */
export function newParts(words: string, parts: readonly string[], changed: readonly string[] = []): string[] {
  const solid = [...new Set(parts.filter((p) => !isEffect(p)))];
  const named = solid.filter((p) => SAYS[partName(p)]?.test(words) || new RegExp(`\\b${partName(p).replace(/[^a-z0-9]/g, "")}\\b`, "i").test(words));
  return named.length ? named : solid.filter((p) => changed.includes(p)).slice(0, 2);
}
/** Parts by how far their shape is from the middle of the other options' (a part's shape: its corner count and size). */
export function changedParts(mine: Record<string, number[]>, others: readonly Record<string, number[]>[]): string[] {
  const score = (p: string) => {
    const rest = others.map((o) => o[p]).filter((x): x is number[] => !!x);
    if (!rest.length) return 9;
    return mine[p]!.reduce((sum, v, i) => { const a = rest.map((r) => r[i] ?? 0).sort((x, y) => x - y), mid = a[Math.floor(a.length / 2)]!; return sum + Math.abs(v - mid) / Math.max(1e-4, Math.abs(mid)); }, 0);
  };
  return Object.keys(mine).filter((p) => !isEffect(p)).map((p) => ({ p, s: score(p) })).filter((x) => x.s > 0.12).sort((a, b) => b.s - a.s).map((x) => x.p);
}
/** At most eight words of what is new, for the little card. */
export function shortNew(words: string): string {
  const s = words.replace(/^new:\s*/i, "").split(/[.;:]/)[0]!.trim(), w = s.split(/\s+/);
  return w.length > 8 ? `${w.slice(0, 8).join(" ")} …` : s;
}

/* ---------------------------------------------------------------------------------------------------------- the note */

export function roundNote(o: { title: string; pick: string; mix: Mix; say: (q: Quality, key: string) => string; marks: Record<string, number> }): string {
  const lines = [`Answered in the sandbox: ${o.title}`, `Pick: ${o.pick}`];
  const mix = QUALITIES.filter((q) => o.mix[q.id] && o.mix[q.id] !== o.pick);
  if (mix.length) { lines.push(`Put on ${o.pick} (each from the option named):`); for (const q of mix) lines.push(`- ${q.label.toLowerCase()} from ${o.mix[q.id]}: ${o.say(q.id, o.mix[q.id]!)}`); }
  const marked = Object.entries(o.marks).filter(([, n]) => n > 0);
  if (marked.length) lines.push(`Marks kept on: ${marked.map(([k, n]) => `${k} (${n})`).join(", ")}`);
  return lines.join("\n");
}

/* ---------------------------------------------------------------------------------------------- 🎪 SANDSTAGE: the icons */

export type Subject = "gun" | "person" | "creature" | "power" | "light" | "sound" | "land" | "panel" | "thing" | "part" | "words";
/** What a question is about: the same thing is the same icon in every round. The files say it first, then the title. */
export function subjectOf(files: string, title: string): Subject {
  const of = (s: string): Subject | null => {
    if (/gun|1911|pistol|rifle|deagle|awm|an94|revolver|fiveseven|magazine|bullet/i.test(s)) return "gun";
    if (/attach|silencer|scope|grip\b/i.test(s)) return "part";
    if (/monarch|skin|doom|villager|mask|cape|armou?r/i.test(s)) return "person";
    if (/creatures?[\\/]|_duels|croc|wolf|mammoth|t-?rex|spider|godzilla|crab|shark|kraken|zombie|wasp|\bmobs?\b/i.test(s)) return "creature";
    if (/power|beam|blast|gauntlet|spell/i.test(s)) return "power";
    if (/lantern|lamp|glow|\blight/i.test(s)) return "light";
    if (/sound|music|voice|loud/i.test(s)) return "sound";
    if (/biome|world|pond|terrain|cave|village|place/i.test(s)) return "land";
    if (/panel|button|icon|page|chip|orb|layout|wheel|menu|card/i.test(s)) return "panel";
    return null;
  };
  return of(files) ?? of(title) ?? (/\.glb/i.test(files) ? "thing" : "words");
}
/** Columns and key size for `n` icons in a space: as big as fit (44 px at most, 26 at least). */
/** `boardCols`, but a grid too long for its box scrolls at a size he can press instead of shrinking to 26. */
export function iconCols(n: number, w: number, h: number): { cols: number; size: number } {
  const g = boardCols(n, w, h);
  return g.size > 26 ? g : { cols: Math.max(1, Math.floor((w + 4) / 38)), size: 34 };
}
/** Which icons a scrolled grid draws: the rows in view and one more each way. `top`: how far it is scrolled, `h`: its height. */
export function iconWindow(n: number, cols: number, pitch: number, top: number, h: number, over = 1): { rows: number; first: number; from: number; to: number } {
  const rows = Math.ceil(n / cols), last = Math.max(0, rows - Math.ceil(h / pitch));
  const first = Math.max(0, Math.min(last, Math.floor(Math.max(0, top) / pitch)) - over);
  return { rows, first, from: first * cols, to: Math.min(n, (Math.min(last, Math.floor(Math.max(0, top) / pitch)) + Math.ceil(h / pitch) + 1 + over) * cols) };
}
export function boardCols(n: number, w: number, h: number): { cols: number; size: number } {
  for (let size = 44; size > 26; size -= 2) { const cols = Math.max(1, Math.min(n, Math.ceil(Math.sqrt(n * 1.6)), Math.floor((w + 4) / (size + 4)))); if (Math.ceil(n / cols) * (size + 4) <= h) return { cols, size }; }
  return { cols: Math.max(1, Math.floor((w + 4) / 30)), size: 26 };
}

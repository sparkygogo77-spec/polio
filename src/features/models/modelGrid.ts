/**
 * 🦖 MODELGRID (J, 8 Dec 2026 20:05: "when i click add turn the existing right side model view grid into a grid of models
 * that we dont have only … single icon button clone existing models on each ones cards … remove the box they are in …
 * a row of buttons aligned in a row underneath each for its close clone and other button settings … allow me to resize
 * EVERY box"; 20:21: "make these icons instead different for every model/ iteration on the board, single icon buttons";
 * "i want a ridiculous size to be able to send … this could be a bigger dinosaur cmon").
 *
 * Pure and import-free, so tests/modelgrid.mjs reads it with no page: which models the sandbox does not have yet, the
 * one glyph each model on the board wears, the giant size scale of the Size slider, and a box's kept size.
 */

/** A creature of the model list, only what the grid needs (simStudio's SwapCreature fits). */
export type GridCreature = { id: string; name: string; choices: { path: string }[] };

/** The creatures none of whose takes stands in the sandbox now: what Add offers. */
export function missingModels<T extends GridCreature>(all: readonly T[], memberPaths: readonly string[]): T[] {
  const have = new Set(memberPaths.filter(Boolean));
  return all.filter((c) => !c.choices.some((x) => have.has(x.path)));
}

/**
 * 🪟 SANDFACE (J, 13 Dec 22:09, 22:39: "a domino type size view … i can scroll and select … based on mobs or items or such";
 * "seperating my items from my animals properly, and allowing me to drag the categories around"): the list's groups, in
 * his order, and what he moved from one to another. Kept in this browser.
 */
export const KINDS = ["Mobs", "Guns", "Items"] as const;
export type Kind = (typeof KINDS)[number];
export type Sorting = { order: Kind[]; moved: Record<string, Kind> };
export const SORT_KEY = "polio.models.sorting.v1";
const isKind = (x: unknown): x is Kind => KINDS.includes(x as Kind);
export function readSorting(raw: string | null | undefined): Sorting {
  try {
    const v = JSON.parse(raw ?? "null") as Partial<Sorting> | null;
    const order = [...new Set((Array.isArray(v?.order) ? v!.order : []).filter(isKind))];
    return { order: [...order, ...KINDS.filter((k) => !order.includes(k))], moved: Object.fromEntries(Object.entries(v?.moved ?? {}).filter(([, k]) => isKind(k))) as Record<string, Kind> };
  } catch { return { order: [...KINDS], moved: {} }; }
}
/** Group `a` dropped on group `b`: it takes b's place. */
export function moveKind(s: Sorting, a: Kind, b: Kind): Sorting {
  if (a === b) return s;
  const rest = s.order.filter((k) => k !== a), i = rest.indexOf(b) + (s.order.indexOf(a) < s.order.indexOf(b) ? 1 : 0);
  return { ...s, order: [...rest.slice(0, i), a, ...rest.slice(i)] };
}
/** Every group in his order with its models; `kind` is what each is until he moves it. Empty groups stay, to drop into. */
export function sorted<T extends { id: string }>(all: readonly T[], s: Sorting, kind: (x: T) => Kind): { kind: Kind; items: T[] }[] {
  return s.order.map((k) => ({ kind: k, items: all.filter((x) => (s.moved[x.id] ?? kind(x)) === k) }));
}

const PLAIN: [RegExp, string][] = [[/(^| )arsenal (?=\w)/i, " "], [/(^| )an ?94(?= |$)/i, " AN-94"], [/(^| )((rn|gr) )?deagle/i, " Desert Eagle"], [/gundepth/i, "Pistol"], [/gun ?1911b?/i, "1911"], [/(^| )rn (?=\w)/i, " "]];
/**
 * C127 (J: "This gun is also NOT the AN94 we need our names fixed"): the ~500-box three-way try-outs have an94 in their
 * file names but are not the real 1,850-box BO2 AN-94. Each set says which it is. Null for every other model.
 * `path` (a file path or a Helper address) decides when the name alone does not.
 */
const DRAFT = "Old 500b AR", NOT_REAL = "(not BO2 AN-94)", REAL = "BO2 AN-94 (1850b";
const AN94_MAKER: Record<string, string> = { solo: "Solo", s56low: "S56 Low", s56med: "S56 Med", hx: "Helium", nmed: "Neon Med", olow: "Opus Low", to: "→" };
/** The file path in a Helper address (its `path=`), or the path itself; no query or # tail. */
function filePath(s: string): string {
  const raw = /[?&]path=([^&#]*)/i.exec(s)?.[1] ?? s.split(/[&#?]/)[0]!;
  try { return decodeURIComponent(raw); } catch { return raw; /* a lone %: read it as it is */ }
}
export function an94Name(name: string, path = ""): string | null {
  if (name.startsWith(DRAFT) || name.startsWith(REAL)) return name;
  const file = filePath(name), where = filePath(path);
  const bare = (s: string) => (s.split(/[\\/]/).pop() ?? "").replace(/\.(glb|gltf|blend)$/i, "").replace(/[_. -]baked$/i, "").replace(/[_\s-]+/g, " ").trim().toLowerCase();
  const names = [bare(file), bare(where)];
  const real = names.map((n) => /^(?:neon )?gun an ?94 1850(?: (.*))?$/.exec(n)).find(Boolean);
  if (real) {
    const says = (real[1] ?? "").split(" ").filter(Boolean).map((w) => AN94_MAKER[w] ?? (/^[a-z]$/.test(w) ? w.toUpperCase() : w)).join(" ");
    return `${REAL}${says ? ` · ${says}` : ""})`;
  }
  const isDraft = (n: string) => /^exp (?:solo|s56(?:low|med)) (?:.* )?an ?94(?: |$)/.test(n);
  if (!names.some(isDraft) && !/(?:^|[\\/=&])exp[ _-]?3way[ _-]?an94(?:[\\/]|$)/i.test(`${file}/${where}`)) return null;
  const own = names.find(isDraft) ?? names[1] ?? "";
  const says = [AN94_MAKER[/^exp (solo|s56low|s56med)\b/.exec(own)?.[1] ?? ""], /(?:^| )(v\d+)(?: |$)/.exec(own)?.[1], / ([a-z])$/.exec(own)?.[1]?.toUpperCase()].filter(Boolean).join(" ");
  /* who made it comes first, so a narrow chip that cuts the end still tells them apart */
  return `${DRAFT}${says ? ` · ${says}` : ""} ${NOT_REAL}`;
}

/** A name he can read: "rn_deagle_2_C" → "Desert Eagle 2 · C"; a single last letter is the option. */
export function plainName(name: string): string {
  const an94 = an94Name(name);
  if (an94) return an94;
  let s = name.replace(/\.(glb|gltf|blend)$/i, "").replace(/([_. -])baked$/i, "").replace(/[_-]+/g, " ").trim();
  s = s.replace(/^(?:(?:arch|rn|gr|exp solo|opus56|neon|astra|helium) +)+(?=\S)/i, "");
  for (const [a, b] of PLAIN) s = s.replace(a, b);
  s = s.trim().replace(/ ([A-Za-z])$/, (_, l: string) => ` · ${l.toUpperCase()}`).replace(/ (\d{1,2}) (\d{1,2})$/, " $1 · $2");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Match whole batch folders only. A model called "Foundry96 Dragon" is still current. */
export function isLegacyFolder(name: string): boolean {
  return /^(?:foundry96|motion96|magnum96|armory96|astra96gun|abilities96|ringredo|ringten)$/i.test(name.replace(/[ _-]/g, ""));
}

export function modelDisplayName(folder: string, path: string): string {
  const parts = path.split(/[\\/]/);
  const file = parts.at(-1);
  /* only a folder that is itself an AN-94 one: a mixed folder keeps its own name whatever its newest take is */
  const an94 = /\ban[ _-]?94\b/i.test(`${folder}/${filePath(path).split(/[\\/]/).slice(0, -1).join("/")}`.replace(/_/g, " ")) ? an94Name(folder, path) : null;
  if (an94) return an94;
  if (isLegacyFolder(folder) && file) return plainName(file);
  // simStudio compacts folder IDs. Recover the word boundaries from the original path.
  const raw = parts[1];
  if (parts[0]?.toLowerCase() === "creatures" && raw && /[_-]/.test(raw)
    && raw.replace(/[_-]/g, "").toLowerCase() === folder.toLowerCase()) return plainName(raw);
  return plainName(folder);
}

export function modelSections<T extends { name: string; at: number }>(items: readonly T[]) {
  const current: T[] = [], legacy: T[] = [];
  for (const item of [...items].sort((a, b) => b.at - a.at)) {
    (isLegacyFolder(item.name) ? legacy : current).push(item);
  }
  return { current, legacy };
}

/** Baked twins leave the lists (the files stay): "x.baked" goes when "x" is there. */
export function withoutTwins<T extends { path: string }>(choices: readonly T[]): T[] {
  const stem = (p: string) => p.replace(/\.(glb|gltf|blend)$/i, "").toLowerCase(), have = new Set(choices.map((c) => stem(c.path)));
  return choices.filter((c) => { const s = stem(c.path), own = s.replace(/[_. -]baked$/, ""); return own === s || !have.has(own); });
}

/**
 * Replaced rounds leave the lists (J, 13 Dec 23:01: "old versions shouldnt be here unless they dont have a replacement"):
 * of "rn_deagle_1_A", "rn_deagle_2_C" only round 2 stays. Names with no round in them stay. The files are kept.
 */
export function newestRounds<T extends { name: string }>(choices: readonly T[]): { now: T[]; old: T[] } {
  const read = (n: string) => { const m = /^(.*?)[ _-]r?(\d{1,2})[ _-]([a-z]\d?|\d{1,2})$/i.exec(n.replace(/\.(glb|gltf|blend)$/i, "").replace(/[_. -]baked$/i, "")); return m ? { set: m[1]!.toLowerCase(), round: Number(m[2]) } : null; };
  const top = new Map<string, number>();
  for (const c of choices) { const r = read(c.name); if (r) top.set(r.set, Math.max(top.get(r.set) ?? 0, r.round)); }
  const isOld = (c: T) => { const r = read(c.name); return !!r && r.round < top.get(r.set)!; };
  return { now: choices.filter((c) => !isOld(c)), old: choices.filter(isOld) };
}

/** One glyph per model on the board: the nth member wears the nth, so two takes of one animal never look alike. */
export const GLYPHS = ["◆", "●", "▲", "■", "★", "✚", "⬟", "⬢", "◐", "✦", "♦", "♠", "♣", "♥", "☀", "☾", "⚑", "✿", "❖", "⬤"] as const;
/** Hues to go with the glyphs (a second member of the same glyph after 20 gets another hue). */
const HUES = [196, 32, 128, 280, 0, 54, 168, 312, 220, 90];
export function memberGlyph(i: number): { glyph: string; colour: string } {
  const n = Math.max(0, Math.floor(i));
  const hue = HUES[(n + Math.floor(n / GLYPHS.length)) % HUES.length]!;
  return { glyph: GLYPHS[n % GLYPHS.length]!, colour: `hsl(${hue} 90% 62%)` };
}

/**
 * The Size slider's scale: a log scale from a quarter to SIZE_MAX times, so the small end keeps its fine steps and the
 * far end is a real giant (J: "a ridiculous size"). The slider runs 0..SLIDER_STEPS.
 */
export const SIZE_MIN = 0.25;
export const SIZE_MAX = 100;
export const SLIDER_STEPS = 1000;
export function sizeFromSlider(p: number): number {
  const t = Math.min(1, Math.max(0, p / SLIDER_STEPS));
  const v = SIZE_MIN * Math.pow(SIZE_MAX / SIZE_MIN, t);
  return v < 10 ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10;
}
export function sliderFromSize(v: number): number {
  const x = Math.min(SIZE_MAX, Math.max(SIZE_MIN, v || 1));
  return Math.round((Math.log(x / SIZE_MIN) / Math.log(SIZE_MAX / SIZE_MIN)) * SLIDER_STEPS);
}
/** "1.00×", "12.5×", "100×". */
export function sizeWords(v: number): string {
  return v < 10 ? `${v.toFixed(2)}×` : v < 100 ? `${v.toFixed(1)}×` : `${Math.round(v)}×`;
}

/** A box J resized: kept at once (no Confirm), clamped so it never leaves the screen or folds to nothing. */
export type BoxSize = { w: number; h: number | null };
export const BOX_MIN_W = 200, BOX_MAX_W = 900, BOX_MIN_H = 160;
export function clampBox(b: BoxSize, screenH = 4000): BoxSize {
  const w = Math.round(Math.min(BOX_MAX_W, Math.max(BOX_MIN_W, b.w)));
  const h = b.h === null ? null : Math.round(Math.min(Math.max(BOX_MIN_H, screenH - 40), Math.max(BOX_MIN_H, b.h)));
  return { w, h };
}
export const boxKey = (id: string) => `polio.box.${id}`;
export function readBox(id: string, fallback: BoxSize, store?: { getItem(k: string): string | null } | null): BoxSize {
  try {
    const raw = (store ?? (typeof localStorage !== "undefined" ? localStorage : null))?.getItem(boxKey(id));
    if (!raw) return fallback;
    const v = JSON.parse(raw) as Partial<BoxSize>;
    if (typeof v.w !== "number") return fallback;
    return clampBox({ w: v.w, h: typeof v.h === "number" ? v.h : null });
  } catch { return fallback; }
}
export function saveBox(id: string, b: BoxSize, store?: { setItem(k: string, v: string): void } | null): void {
  try { (store ?? (typeof localStorage !== "undefined" ? localStorage : null))?.setItem(boxKey(id), JSON.stringify(clampBox(b))); } catch { /* full or private: the size holds for this visit */ }
}

/**
 * 🪟 SANDFACE2 (J, 13 Dec 22:09: "no need to put them into boxes ... maybe we have a domino type size view within it and i
 * can scroll and select"): four looks of the Models here strip, round sandface2-domino-1.
 *   tall    A: tall dominoes, the name under the picture.
 *   small   B: half-size dominoes, pictures only (the name on hover), twice as many in view.
 *   side    C: lying dominoes, the picture with its name beside it.
 *   wrap    D: tall dominoes that wrap onto more lines, no sideways scroll: every model in view at once.
 */
export const DOMINO_LOOKS = ["tall", "small", "side", "wrap"] as const;
export type DominoLook = (typeof DOMINO_LOOKS)[number];
export const DOMINO: Record<DominoLook, { name: string; w: number; h: number; pic: number; named: boolean; row: boolean; wrap: boolean }> = {
  tall: { name: "Tall dominoes, named", w: 62, h: 104, pic: 60, named: true, row: false, wrap: false },
  small: { name: "Small dominoes, pictures only", w: 44, h: 50, pic: 44, named: false, row: false, wrap: false },
  side: { name: "Lying dominoes, name beside", w: 128, h: 48, pic: 44, named: true, row: true, wrap: false },
  wrap: { name: "Tall dominoes on several lines", w: 72, h: 84, pic: 56, named: true, row: false, wrap: true },
};
export const DOMINO_PICK: DominoLook = "wrap";
export const DOMINO_KEY = "polio.models.dominoLook";
export const readDominoLook = (raw: string | null | undefined): DominoLook => ((DOMINO_LOOKS as readonly string[]).includes(raw ?? "") ? (raw as DominoLook) : DOMINO_PICK);

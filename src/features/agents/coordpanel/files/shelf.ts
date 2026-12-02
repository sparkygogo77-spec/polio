/**
 * 🗂 SHELF (J, 1 Dec 2026 ~22:25, on the C-Panel's Lanterns list showing the crab3r2 and crab3 rounds stacked: "allow
 * me to collapse the files or folders, also group by the animal and then within that group the rounds, so I don't see
 * two at once or multiple rounds of the same thing stacked"; and on spider_clips: "I want the models folder in the
 * C-Panel to feel like the Home button pathways put in here, with my views of my models and subcategories of the
 * Lantern project").
 *
 * The plain part, no imports, so Node tests it (tests/shelf.mjs). A model project's rounds (QuestionCards' boxes) on a
 * shelf of folders, the way Home's pathways read:
 *
 *   Lanterns › Creatures › Crab › rounds (newest open, older folded under it) › takes
 *
 *   part     the project's subcategory, from the model's top folder (creatures → Creatures, movement → Moves …)
 *   subject  the animal (or move, or thing): the folder under it (creatures/spidercrab → Crab), else the first word
 *            of the file's name (trials/spider_anims7 → Spider)
 *   round    one box: a round the chats logged, or one run of files (crab3r2_*, crab3_*)
 *
 * Every folder folds; what J folded or opened is kept (`foldOf`), anything he never touched follows the default: only
 * the path to the newest round is open.
 */

export interface ShelfFile { path: string; name: string; at: number }
export interface ShelfBox<F extends ShelfFile = ShelfFile> { id: string; files: F[]; newest: number }

export interface ShelfSubject<B> { id: string; name: string; boxes: B[]; newest: number; count: number }
/**
 * ❓ QFIX item 5 (J, 2 Dec 01:37: "way too many folders i do not have 200+ creatures so the filing is off"): a part's
 * `count` is how many things are in it (one per mob, move or thing: its subjects), its takes and clips folded under
 * each; `files` keeps the file total for the hover words. A subject's `count` stays its files (its rounds are `boxes`).
 */
export interface ShelfPart<B> { id: string; name: string; subjects: ShelfSubject<B>[]; newest: number; count: number; files: number }
/** What a part's count counts, in J's words ("6 creatures", "4 moves", "3 things"). */
export const unitOf = (partId: string, n: number): string => (partId === "creatures" ? (n === 1 ? "creature" : "creatures") : partId === "moves" ? (n === 1 ? "move" : "moves") : n === 1 ? "thing" : "things");

/** The project's subcategories, in the order J meets them; an area not named here keeps its own name, after these. */
export const PARTS: { id: string; name: string; areas: string[] }[] = [
  { id: "creatures", name: "Creatures", areas: ["creatures"] },
  { id: "moves", name: "Moves", areas: ["movement", "combat"] },
  { id: "lanterns", name: "Lanterns and rings", areas: ["lanterns", "lanterns_drill", "models_glb", "kl_assets", "red", "red_battery_final", "suit"] },
  { id: "constructs", name: "Constructs", areas: ["constructs"] },
  { id: "trials", name: "Trials", areas: ["trials"] },
];

/** A folder's plain name: the words J says for it ("spidercrab" is the crab he talks about). */
const SAYS: Record<string, string> = { spidercrab: "Crab", super_jump: "Super jump", webswing: "Web swing" };
export function plainName(word: string): string {
  const k = word.toLowerCase();
  if (SAYS[k]) return SAYS[k]!;
  const w = k.replace(/[_-]+/g, " ").replace(/\d+$/, "").trim() || k;
  return w[0]!.toUpperCase() + w.slice(1);
}

/** Blender's save number in front of a name ("1367_crab3r2_wreck") is not part of it. */
export const unnumbered = (name: string): string => name.replace(/^\d+_/, "");

/** Folders that hold a round's takes, not a subject ("takes_r3", "round-5", "clips", "behaviours"). */
const ROUND_DIR = /^(takes?(_r\d+)?|round-?\d+|r\d+|clips|behaviou?rs|looks|legs|grid|hill|propel|world|ocean)$/i;

export function partOf(path: string): { id: string; name: string } {
  const area = (path.split("/")[0] ?? "").toLowerCase();
  const p = PARTS.find((x) => x.areas.includes(area));
  if (p) return { id: p.id, name: p.name };
  if (!path.includes("/") || area === "loose") return { id: "other", name: "Other" };
  return { id: `area:${area}`, name: plainName(area) };
}

export function subjectOf(path: string, name: string): { id: string; name: string } {
  const parts = path.split("/");
  /* creatures/spidercrab/takes_r3/x.glb → spidercrab; movement/webswing/round-6/x → webswing. */
  if (parts.length >= 3 && !ROUND_DIR.test(parts[1]!)) return { id: parts[1]!.toLowerCase(), name: plainName(parts[1]!) };
  const first = (unnumbered(name).split(/[_\-\s]+/)[0] ?? "").replace(/\d+$/, "").toLowerCase();
  return first ? { id: first, name: plainName(first) } : { id: "more", name: "More" };
}

/** Rounds on the shelf: part → subject → rounds, newest first at every level. */
export function shelfOf<F extends ShelfFile, B extends ShelfBox<F>>(boxes: readonly B[]): ShelfPart<B>[] {
  const parts = new Map<string, ShelfPart<B>>();
  for (const b of boxes) {
    const f = b.files[0];
    if (!f) continue;
    const p = partOf(f.path), s = subjectOf(f.path, f.name);
    let part = parts.get(p.id);
    if (!part) parts.set(p.id, (part = { id: p.id, name: p.name, subjects: [], newest: 0, count: 0, files: 0 }));
    const sid = `${p.id}/${s.id}`;
    let sub = part.subjects.find((x) => x.id === sid);
    if (!sub) part.subjects.push((sub = { id: sid, name: s.name, boxes: [], newest: 0, count: 0 }));
    sub.boxes.push(b);
    sub.newest = Math.max(sub.newest, b.newest);
    sub.count += b.files.length;
    part.newest = Math.max(part.newest, b.newest);
    part.files += b.files.length;
    part.count = part.subjects.length;
  }
  const order = (id: string) => { const i = PARTS.findIndex((x) => x.id === id); return i >= 0 ? i : id === "other" ? 99 : 50; };
  const out = [...parts.values()].sort((a, b) => order(a.id) - order(b.id) || b.newest - a.newest);
  for (const p of out) {
    p.subjects.sort((a, b) => b.newest - a.newest);
    for (const s of p.subjects) s.boxes.sort((a, b) => b.newest - a.newest);
  }
  return out;
}

/* ---------------------------------------------------------------- folding */

/** What J folded or opened himself: folder id → open. A folder he never touched follows `openByDefault`. */
export type Folds = Record<string, boolean>;

/** Only the way to the newest round is open: its part, its subject, and that subject's newest round. */
export function openByDefault<B extends ShelfBox>(shelf: readonly ShelfPart<B>[]): Set<string> {
  const open = new Set<string>();
  let best: { p: ShelfPart<B>; s: ShelfSubject<B> } | null = null;
  for (const p of shelf) for (const s of p.subjects) if (!best || s.newest > best.s.newest) best = { p, s };
  /* Each subject's newest round is open when J opens that subject; older rounds fold under it. */
  for (const p of shelf) for (const s of p.subjects) if (s.boxes[0]) open.add(`round:${s.boxes[0].id}`);
  if (best) { open.add(`part:${best.p.id}`); open.add(`subject:${best.s.id}`); }
  return open;
}

export const isOpen = (folds: Folds, defaults: Set<string>, id: string): boolean => (id in folds ? !!folds[id] : defaults.has(id));
export const flipFold = (folds: Folds, defaults: Set<string>, id: string): Folds => ({ ...folds, [id]: !isOpen(folds, defaults, id) });

/** The pathway J reads at the top: the project, then each open folder down to the first open round. */
export function pathwayOf<B extends ShelfBox>(project: string, shelf: readonly ShelfPart<B>[], folds: Folds, defaults: Set<string>): { id: string; name: string }[] {
  const way = [{ id: "top", name: project }];
  const p = shelf.find((x) => isOpen(folds, defaults, `part:${x.id}`));
  if (!p) return way;
  way.push({ id: `part:${p.id}`, name: p.name });
  const s = p.subjects.find((x) => isOpen(folds, defaults, `subject:${x.id}`));
  if (!s) return way;
  way.push({ id: `subject:${s.id}`, name: s.name });
  return way;
}

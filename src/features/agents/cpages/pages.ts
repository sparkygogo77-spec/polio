/**
 * 📑 PROPERPAGES (J, 11 Dec 2026: "take the questions out the coordinator panel and we need proper pages i dont like them
 * right now, ima trim some things"): the coordinator panel's pages, one clean page each (📖 C129PAGE added All chats, then the Command Hub got its own), and the rules of their
 * keys. Import-free: `tests/properpages-rules.mjs` runs it under Node.
 */
export const PAGE_IDS = ["chats", "hub", "agents", "notes", "questions", "start", "usage"] as const;
export type PageId = (typeof PAGE_IDS)[number];

/** Name, the page's own colour, and what it holds (the key's hover words). */
export const PAGE: Record<PageId, { name: string; colour: string; about: string }> = {
  chats: { name: "Chats", colour: "#35c8ff", about: "Every chat at work, one pane each" },
  hub: { name: "Hub", colour: "#7dd3fc", about: "Command Hub: every model at work, the group chat and what is left of each plan" },
  agents: { name: "All chats", colour: "#a78bfa", about: "Every chat on your PC to read, the ones Neon starts too" },
  notes: { name: "Notes", colour: "#3dffae", about: "Every note you sent and what waits to be sent" },
  questions: { name: "Questions", colour: "#ff4fa3", about: "What the chats ask you, answered in place" },
  start: { name: "Start", colour: "#ff8c42", about: "A new coordinator, the merge, and every start card" },
  usage: { name: "Usage", colour: "#ffc83d", about: "What every chat spends, live" },
};

/** The four looks of round properpages-look-1 (J: A "row" 7, C "line" 7, B and D 4), then round properpages-look-2's four,
 * each made from A and C (🪟 SANDFACE2, 15 Dec). J scored D, "flat", best of those (6, 15 Dec), so 🏷 ICONS3 put it live
 * and drew round properpages-look-3: four of D. */
export const LOOKS = ["row", "side", "line", "home", "rowline", "slim", "grow", "flat", "flatglow", "flatbar", "flatname", "flattint"] as const;
export type LookId = (typeof LOOKS)[number];
export const LOOK_NAME: Record<LookId, string> = { row: "Row of pictures on top", side: "Pictures down the left side", line: "One thin line", home: "A front page of big pictures",
  rowline: "Row of pictures, only the open one named", slim: "One line of small pictures, every one named",
  grow: "One thin line, the open page grown to a picture", flat: "Row of pictures, no boxes, a line under the open one",
  flatglow: "No boxes, the open one lit from below, the rest dimmed", flatbar: "No boxes, every page's colour along its top",
  flatname: "No boxes, only the open one named", flattint: "No boxes, the open one washed in its colour" };
/** Looks whose keys are pictures in a row (the ⋯ key matches their height). */
export const TALL_LOOKS: readonly LookId[] = ["row", "rowline", "grow", "flat", "flatglow", "flatbar", "flatname", "flattint"];
/** 🏷 ICONS3b: J scored round properpages-look-3 D (flattint, washed in its colour) 8: it is the look. */
export const DEFAULT_LOOK: LookId = "flattint";
/** The looks with no boxes (round three's D and its four). */
export const isFlat = (l: LookId | undefined) => !!l && l.startsWith("flat");
/** Earlier defaults ("row", then "flat"): kept with no `picked` mark they were never chosen, so they move to the new default. */
const OLD_DEFAULTS: readonly LookId[] = ["row", "flat"];

export interface PagesState { open: PageId; hidden: PageId[]; look: LookId; /** The front page is in view ("home" look only). */ home: boolean; /** J chose the look himself. */ picked?: boolean }
export const FRESH: PagesState = { open: "chats", hidden: [], look: DEFAULT_LOOK, home: false };

const isPage = (x: unknown): x is PageId => PAGE_IDS.includes(x as PageId);

/** What the browser kept, read safely: an unknown page or look falls back, and one page is always left to show. */
export function readState(raw: string | null): PagesState {
  try {
    const v = JSON.parse(raw ?? "null") as Partial<PagesState> | null;
    if (!v || typeof v !== "object") return { ...FRESH };
    const hidden = Array.isArray(v.hidden) ? PAGE_IDS.filter((p) => (v.hidden as unknown[]).includes(p)) : [];
    const kept = hidden.length >= PAGE_IDS.length ? hidden.filter((p) => p !== "chats") : hidden;
    const kept_ = LOOKS.includes(v.look as LookId) ? (v.look as LookId) : DEFAULT_LOOK;
    const look = OLD_DEFAULTS.includes(kept_) && v.picked !== true ? DEFAULT_LOOK : kept_;
    const open = isPage(v.open) && !kept.includes(v.open) ? v.open : firstShown(kept);
    return { open, hidden: kept, look, home: look === "home" && v.home === true, ...(v.picked === true ? { picked: true } : {}) };
  } catch { return { ...FRESH }; }
}

export const shownPages = (hidden: readonly PageId[]): PageId[] => PAGE_IDS.filter((p) => !hidden.includes(p));
const firstShown = (hidden: readonly PageId[]): PageId => shownPages(hidden)[0] ?? "chats";

/** Open a page. A hidden one opened by another key (Start, from the + or the top line) comes back to the keys. */
export const opened = (s: PagesState, page: PageId): PagesState => ({ ...s, open: page, hidden: s.hidden.filter((p) => p !== page), home: false });

/** 🧯 C117: what to keep after the page in view threw: Chats, with J's hidden keys and look as they were. */
export const afterCrash = (s: PagesState): PagesState => opened(s, "chats");

/** Hide a page; the last one stays. Hiding the one in view opens the first that is left. */
export function hid(s: PagesState, page: PageId): PagesState {
  if (s.hidden.includes(page) || shownPages(s.hidden).length < 2) return s;
  const hidden = PAGE_IDS.filter((p) => p === page || s.hidden.includes(p));
  return { ...s, hidden, open: s.open === page ? firstShown(hidden) : s.open };
}
/** Bring a page's key back; the page in view stays. */
export const back = (s: PagesState, page: PageId): PagesState => ({ ...s, hidden: s.hidden.filter((p) => p !== page) });
export const looked = (s: PagesState, look: LookId): PagesState => ({ ...s, look, home: look === "home" });

/** Minutes, hours or days since `at` (ms), short. */
export function ago(at: number, now: number): string {
  if (!at || !Number.isFinite(at)) return "";
  const m = Math.max(0, Math.floor((now - at) / 60_000));
  return m < 1 ? "now" : m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`;
}

/** The usage key's line: tokens spent in each of `n` slices of the last `span` ms, over every chat. */
export function slices(chats: readonly { steps: readonly { at: number; tokens: number }[] }[], now: number, n = 12, span = 3_600_000): number[] {
  const out = Array.from({ length: n }, () => 0);
  for (const c of chats) for (const s of c.steps) {
    const k = Math.floor(((s.at - (now - span)) / span) * n);
    if (k >= 0 && k < n) out[k]! += s.tokens;
  }
  return out;
}
export function linePoints(values: readonly number[], w: number, h: number): string {
  const top = Math.max(1, ...values), step = values.length > 1 ? w / (values.length - 1) : w;
  return values.map((v, i) => `${(i * step).toFixed(1)},${(h - (v / top) * h).toFixed(1)}`).join(" ");
}

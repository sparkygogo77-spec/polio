/**
 * 📡 FEEDIN (J, 1 Dec 2026, on the artifact feed: "could not load, i expected this inside my builder"): the Feed inside
 * the hub's mod page. What waits on J (open picture rounds and open questions, newest first), sorted by the project it
 * is about, and the writes one Save answer sends: the same Helper doors the C-Panel and the model view use, so an answer
 * closes everywhere.
 *
 * Plain data, no imports: `tests/feed-data.mjs` loads it in Node, and the Helper's snapshot (helper/server/feedSnapshot.ts)
 * builds the laptop's copy with the same functions, so the PC and the laptop show the same list.
 */

/** The filter chips, in J's order from the artifact. */
export const FEED_PROJECTS = [
  { id: "all", label: "All" },
  { id: "spider", label: "Spider" },
  { id: "shark", label: "Shark" },
  { id: "mammoth", label: "Mammoth" },
  { id: "crab", label: "Spider crab" },
  { id: "hub", label: "Home page" },
  { id: "sound", label: "Sound studio" },
  { id: "other", label: "Other" },
] as const;
export type FeedProject = Exclude<(typeof FEED_PROJECTS)[number]["id"], "all">;

/** Which project a line of words is about. Spider crab before spider; megalodon is the shark. */
export function projectOf(words: string): FeedProject {
  const w = words.toLowerCase();
  if (/spider[ _-]?crab|\bcrab/.test(w)) return "crab";
  if (/spider|webswing|\bweb\b/.test(w)) return "spider";
  if (/shark|megalodon/.test(w)) return "shark";
  if (/mammoth|tusk/.test(w)) return "mammoth";
  if (/\bhub\b|home ?page|my projects|\bhome\b/.test(w)) return "hub";
  if (/sound|audio|\bsfx\b|music/.test(w)) return "sound";
  return "other";
}

/** One option J can pick: `picture` and `glb` are as the source wrote them (the view turns them into addresses). */
export type FeedOption = { key: string; label: string; why?: string; picture?: string; glb?: string; /** 📡 FEEDIN 4: the reference picture this take recreates, and the chat's line on it. */ ref?: string; inspired?: string };
export type FeedItem = {
  /** The round's id, or the question's id. */
  id: string;
  kind: "round" | "question";
  project: FeedProject;
  title: string;
  /** What is asked, in one or two lines. */
  what?: string;
  options: FeedOption[];
  /** J may pick more than one. */
  multi: boolean;
  /** Still waiting on J. */
  open: boolean;
  /** What J already said, when it is answered. */
  answer?: string;
  /** 🎚 RATESEND: a round a coordinator closed says why, in place of an answer. */
  closedWhy?: string;
  /** Questions this round's answer also closes (its own id and each set's question). */
  closes: string[];
  at?: string;
};

/* The feed's own shape, only as much as this file reads (agents/lanes.ts has the whole of it). */
type Opt = { key?: string; label?: string; desc?: string; picture?: string; glb?: string; ref?: string; why?: string };
type Q = { id: string; about?: string; question?: string; why?: string; what?: string; how?: string; options?: Opt[]; answer?: string; closed?: boolean; multi?: boolean; asked?: string; lane?: string };
type Set = { key?: string; options?: string[]; chosen?: string; question?: string };
type Round = { id: string; lane?: string; title?: string; options?: Opt[]; chosen?: string; /** Why a coordinator closed it, in plain words; its `chosen` is then no pick of J's. */ closedWhy?: string; sets?: Set[]; at?: string };
export type FeedSource = { questions?: Q[]; rounds?: Round[] } | null;

const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const optionOf = (o: Opt): FeedOption => {
  const out: FeedOption = { key: s(o.key), label: s(o.label) || s(o.key) };
  if (s(o.desc)) out.why = s(o.desc);
  if (s(o.picture)) out.picture = s(o.picture);
  if (s(o.glb)) out.glb = s(o.glb);
  if (s(o.ref)) out.ref = s(o.ref);
  if (s(o.why)) out.inspired = s(o.why);
  return out;
};
/** A round still open: some set has no choice yet (agents/lanes.ts `isOpen` for rounds). */
const roundOpen = (r: Round) => (r.sets && r.sets.length ? r.sets.some((x) => !s(x.chosen)) : !s(r.chosen));
const questionOpen = (q: Q) => !s(q.answer) && !q.closed;

/**
 * The feed: open rounds and open questions first (newest first), then the answered ones (at most `keepDone`), so J
 * sees what he said. A question a round answers is shown inside that round, not twice.
 */
export function feedItems(feed: FeedSource, keepDone = 12): FeedItem[] {
  if (!feed) return [];
  const qs = feed.questions ?? [];
  const byId = new Map(qs.map((q) => [q.id, q]));
  const inRound = new Set<string>();
  const out: FeedItem[] = [];
  for (const r of feed.rounds ?? []) {
    if (!r || !s(r.id)) continue;
    const closes = [r.id, ...(r.sets ?? []).map((x) => s(x.question))].filter((id) => byId.has(id));
    closes.forEach((id) => inRound.add(id));
    const own = byId.get(r.id);
    const title = s(r.title) || s(own?.question) || r.id;
    out.push({
      id: r.id, kind: "round", project: projectOf([r.id, r.lane, r.title, own?.about].map(s).join(" ")), title,
      what: [s(own?.what), s(own?.how)].filter(Boolean).join(" ") || undefined,
      options: (r.options ?? []).map(optionOf).filter((o) => o.key), multi: true, open: roundOpen(r),
      ...(s(r.closedWhy) && !roundOpen(r) ? { closedWhy: s(r.closedWhy) } : {}),
      answer: s(r.chosen) || (r.sets ?? []).map((x) => s(x.chosen)).filter(Boolean).join(", ") || undefined, closes, at: s(r.at) || undefined,
    });
  }
  for (const q of qs) {
    if (!q || !s(q.id) || inRound.has(q.id)) continue;
    out.push({
      id: q.id, kind: "question", project: projectOf([q.about, q.lane, q.question, q.what, q.why].map(s).join(" ")),
      title: s(q.question) || s(q.what) || q.id, what: [s(q.what), s(q.how)].filter(Boolean).join(" ") || s(q.why) || undefined,
      options: (q.options ?? []).map(optionOf).filter((o) => o.key), multi: q.multi !== false, open: questionOpen(q),
      answer: s(q.answer) || (q.closed ? "closed" : undefined), closes: [q.id], at: s(q.asked) || undefined,
    });
  }
  const newest = (a: FeedItem, b: FeedItem) => (b.at ?? "").localeCompare(a.at ?? "");
  const open = out.filter((x) => x.open).sort(newest);
  const done = out.filter((x) => !x.open).sort(newest).slice(0, keepDone);
  return [...open, ...done];
}

/** A Helper write: the same doors `models/deskstore.ts` and `phone/phone.ts` use. */
export type FeedWrite = { path: "/lanes/press"; body: Record<string, string> } | { path: "/lanes/answer"; body: { id: string; answer: string } };
/** The Helper's answer limit (helper/server/lanes.ts MAX_ANSWER). */
export const MAX_ANSWER = 2000;
const clip = (t: string) => (t.length > MAX_ANSWER ? `${t.slice(0, MAX_ANSWER - 1)}…` : t);

/**
 * What Save answer sends. A round: a `choose` press per picked option, J's note as a `note` press, then the answer on
 * the questions it closes. A question: its answer, the picked options' labels and the note in one line.
 * Empty when there is nothing to send (no pick, no note).
 */
export function writesFor(item: FeedItem, picks: readonly string[], note: string): FeedWrite[] {
  const text = note.trim();
  const chosen = item.options.filter((o) => picks.includes(o.key));
  if (!chosen.length && !text) return [];
  const words = [chosen.map((o) => (o.label && o.label !== o.key ? `${o.key} (${o.label})` : o.key)).join(", "), text].filter(Boolean).join(". ");
  if (item.kind === "question") return [{ path: "/lanes/answer", body: { id: item.id, answer: clip(words) } }];
  const out: FeedWrite[] = chosen.map((o) => ({ path: "/lanes/press", body: { kind: "choose", target: item.id, option: o.key.slice(0, 40) } }));
  if (text) out.push({ path: "/lanes/press", body: { kind: "note", target: item.id, text: clip(text) } });
  for (const id of item.closes) out.push({ path: "/lanes/answer", body: { id, answer: clip(`Answered in the Feed: ${words}`) } });
  return out;
}

/** "just now", "12 min ago", "3 h ago", "2 days ago". */
export function ageWords(at: number, now: number): string {
  const m = Math.max(0, Math.round((now - at) / 60_000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

/** A snapshot older than this says so in the status line. */
export const SNAPSHOT_OLD_MS = 30 * 60_000;

/**
 * Where the Feed came from, in one plain line (brief item 3: never a silent fail). `pc`: read now through the Helper.
 * `snapshot`: the copy the Helper last sent. `none`: nothing to show, and why.
 */
export type FeedState =
  | { from: "pc"; at: number }
  | { from: "snapshot"; at: number }
  | { from: "none"; why: "no-helper-no-key" | "no-snapshot" | "key-refused" | "reading" | "error"; detail?: string };
export function statusLine(st: FeedState, now: number): { text: string; warn: boolean } {
  if (st.from === "pc") return { text: "Live from your PC (Polio Helper).", warn: false };
  if (st.from === "snapshot") {
    const old = now - st.at > SNAPSHOT_OLD_MS;
    const when = new Date(st.at).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    return { text: `Snapshot from your PC, taken ${when} (${ageWords(st.at, now)}). Polio Helper is not reachable here${old ? ", and the PC has not sent a newer one: is the Helper on there?" : "."} Picks you save go to the PC when its Helper next looks (about a minute).`, warn: old };
  }
  const why = {
    "reading": "Reading the feed…",
    "no-helper-no-key": "Polio Helper is not running here, and this browser has no GitHub key to read your PC's snapshot. Start the Helper, or put your GitHub key in Keys (one time on this laptop).",
    "no-snapshot": "Polio Helper is not running here, and your PC has not sent a snapshot yet. Start the Helper on the PC once with the new version; it sends one within a minute.",
    "key-refused": "GitHub refused the key in Keys for the snapshot. It needs read and write on the Polio repository's contents.",
    "error": "The snapshot could not be read",
  }[st.why];
  return { text: st.detail ? `${why}: ${st.detail}` : why, warn: st.why !== "reading" };
}

/* ---- the laptop snapshot (brief item 2) ---- */

/** The private branch of the (private) Polio repository the Helper writes and the laptop reads. */
export const SNAPSHOT_REPO = "sparkygogo77-spec/polio";
export const SNAPSHOT_BRANCH = "feed-snapshot";
/** Picks made on the laptop: one file each, on their own branch so a new snapshot never drops one. */
export const PICKS_BRANCH = "feed-picks";
/** Size caps: one picture, one model, the whole snapshot. */
export const CAP = { picture: 600_000, model: 12_000_000, total: 60_000_000 } as const;

/** The snapshot's index (feed.json on the branch). Pictures and models are files beside it, named in `files`. */
export type Snapshot = {
  v: 1;
  at: number;
  items: FeedItem[];
  /** Creature tiles: name, its newest model file and cover picture (paths on the branch). */
  creatures: { id: string; name: string; note: string; model?: string; picture?: string }[];
  /** What was left out for size, so the view can say so. */
  skipped: number;
  /** 📡 FEEDIN 3: the reference pictures chats use, per lane (paths on the branch). */
  refs?: { lane: string; files: string[] }[];
};

/**
 * 📡 FEEDIN 3: which creature a lane's reference pictures are about, from the lane's folder and the pictures' names
 * ("crab2" with "japanese-spider-crab-1.webp" is the spider crab). null when they name none.
 */
export function refCreature(lane: string, files: readonly string[]): "spider" | "shark" | "mammoth" | "crab" | null {
  const p = projectOf([lane, ...files.map((f) => f.split("/").pop() ?? "")].join(" ").replace(/[_-]+/g, " "));
  return p === "spider" || p === "shark" || p === "mammoth" || p === "crab" ? p : null;
}
/** A creature tile's id ("creature:spidercrab") as the project word refCreature gives. */
export const creatureWord = (id: string) => projectOf(id.replace(/^creature:/, "").replace(/(spider)(crab)/, "$1 $2"));

/** A pick the laptop leaves for the PC (picks/<stamp>-<id>.json on PICKS_BRANCH). */
export type LaptopPick = { item: FeedItem; picks: string[]; note: string; at: string };
/** The pick file's name: safe for a path, unique enough (time first, so the PC applies them in order). */
export const pickFileName = (id: string, at: number) => `picks/${at}-${id.replace(/[^\w-]/g, "_").slice(0, 60)}.json`;
/** A branch path for a source file: its kind folder and a flat name. */
export const snapshotPath = (kind: "pictures" | "models", src: string) => `${kind}/${src.replace(/\\/g, "/").split("/").slice(-3).join("_").replace(/[^\w.-]/g, "_")}`;

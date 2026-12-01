/**
 * The file a research chat or a timeline chat writes (📚 RESEARCH, J 29 Nov:
 * "research chats that display their information to me in real time in a way
 * where it creates proper reports i open through the builder and the live info
 * as its thinking is the real compiling of that information").
 *
 * One JSON file per report or timeline: `handovers/open/research/<id>.json`.
 * The chat rewrites the whole file after every step (write to `<id>.json.tmp`,
 * then rename), so the Builder page that polls it always reads a whole file.
 * Each `thinking` line names the part it filled (`fills`), so the page shows
 * the thought beside the words it produced: the thinking IS the compiling.
 *
 * Import-free, so `tests/research-format.mjs` runs it with plain node.
 */

export type ThoughtKind = "plan" | "search" | "read" | "found" | "doubt" | "wrote" | "check";
export type Thought = { at: number; kind: ThoughtKind; text: string; fills?: string; sources?: string[]; learn?: string };
export type Source = { id: string; title: string; url: string; publisher?: string; date?: string; note?: string };
export type Claim = { text: string; sources: string[] };
export type Section = { id: string; heading: string; body: string; claims: Claim[]; status: "planned" | "writing" | "done" };
export type TimelineEvent = {
  id: string; year: number; end?: number; date?: string; title: string; body: string;
  era?: string; theme?: string; weight: 1 | 2 | 3; between?: boolean; sources: string[]; status?: "writing" | "done";
};
export type Matrix = {
  /** Where an event sits: by its date, or one even step each. */
  scale: "time" | "even";
  /** Bands: by era, by theme, or one run. */
  group: "era" | "theme" | "none";
  /** 1 = the turning points only, 2 = every event, 3 = with the in-between. */
  depth: 1 | 2 | 3;
  /** Which way it runs. */
  axis: "down" | "across" | "deep";
};
export type Closing = { summary: string; consensus: string; thesis: string };

export type ResearchDoc = {
  version: 1;
  kind: "report" | "timeline";
  id: string;
  title: string;
  subject: string;
  /** The question the chat set out to answer. */
  question: string;
  status: "working" | "done";
  startedAt: number;
  updatedAt: number;
  /** Who writes it: the chat's code word and emoji. */
  by?: { code: string; emoji?: string };
  thinking: Thought[];
  sections: Section[];
  sources: Source[];
  events: TimelineEvent[];
  eras: { id: string; name: string; from: number; to: number }[];
  matrix: Matrix;
  closing: Closing;
};

export const MATRIX_DEFAULT: Matrix = { scale: "time", group: "era", depth: 3, axis: "down" };
export const THOUGHT_KINDS: ThoughtKind[] = ["plan", "search", "read", "found", "doubt", "wrote", "check"];

const str = (v: unknown, d = ""): string => (typeof v === "string" ? v : d);
const num = (v: unknown, d = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : d);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const ids = (v: unknown): string[] => arr(v).filter((x): x is string => typeof x === "string");
const pick = <T extends string | number>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);

/** Only web links: a source that is not http(s) keeps its title but loses the link. */
export function safeUrl(u: unknown): string {
  const s = str(u).trim();
  return /^https?:\/\/[^\s"'<>]+$/i.test(s) ? s : "";
}

/** A file id: letters, digits and dashes, so it can never leave the research folder. */
export function safeId(id: unknown): string {
  const s = str(id);
  return /^[a-z0-9][a-z0-9-]{0,80}$/i.test(s) ? s : "";
}

/** Whatever the chat wrote, made whole: missing parts get defaults, bad parts are dropped, never thrown. */
export function readDoc(raw: unknown): ResearchDoc | null {
  const o = obj(raw);
  const id = safeId(o.id);
  if (!id) return null;
  const m = obj(o.matrix);
  const c = obj(o.closing);
  const sources: Source[] = arr(o.sources).map(obj).filter((s) => safeId(s.id)).map((s) => ({
    id: str(s.id), title: str(s.title, str(s.url)), url: safeUrl(s.url), publisher: str(s.publisher) || undefined, date: str(s.date) || undefined, note: str(s.note) || undefined,
  }));
  return {
    version: 1,
    kind: o.kind === "timeline" ? "timeline" : "report",
    id,
    title: str(o.title, id),
    subject: str(o.subject),
    question: str(o.question),
    status: o.status === "done" ? "done" : "working",
    startedAt: num(o.startedAt),
    updatedAt: num(o.updatedAt),
    by: o.by ? { code: str(obj(o.by).code), emoji: str(obj(o.by).emoji) || undefined } : undefined,
    thinking: arr(o.thinking).map(obj).filter((t) => str(t.text)).map((t) => ({
      at: num(t.at), kind: pick(t.kind, THOUGHT_KINDS, "plan"), text: str(t.text), fills: str(t.fills) || undefined, sources: ids(t.sources), learn: str(t.learn) || undefined,
    })),
    sections: arr(o.sections).map(obj).filter((s) => safeId(s.id)).map((s) => ({
      id: str(s.id), heading: str(s.heading), body: str(s.body), status: pick(s.status, ["planned", "writing", "done"] as const, "done"),
      claims: arr(s.claims).map(obj).filter((k) => str(k.text)).map((k) => ({ text: str(k.text), sources: ids(k.sources) })),
    })),
    sources,
    events: arr(o.events).map(obj).filter((e) => safeId(e.id) && typeof e.year === "number").map((e) => ({
      id: str(e.id), year: num(e.year), end: typeof e.end === "number" ? e.end : undefined, date: str(e.date) || undefined,
      title: str(e.title), body: str(e.body), era: str(e.era) || undefined, theme: str(e.theme) || undefined,
      weight: pick(e.weight, [1, 2, 3] as const, 2), between: e.between === true, sources: ids(e.sources),
      status: (e.status === "writing" ? "writing" : "done") as "writing" | "done",
    })).sort((a, b) => a.year - b.year),
    eras: arr(o.eras).map(obj).filter((e) => safeId(e.id)).map((e) => ({ id: str(e.id), name: str(e.name), from: num(e.from), to: num(e.to) })),
    matrix: {
      scale: pick(m.scale, ["time", "even"] as const, MATRIX_DEFAULT.scale),
      group: pick(m.group, ["era", "theme", "none"] as const, MATRIX_DEFAULT.group),
      depth: pick(m.depth, [1, 2, 3] as const, MATRIX_DEFAULT.depth),
      axis: pick(m.axis, ["down", "across", "deep"] as const, MATRIX_DEFAULT.axis),
    },
    closing: { summary: str(c.summary), consensus: str(c.consensus), thesis: str(c.thesis) },
  };
}

/** The events a matrix shows: depth 1 = weight 3 only, 2 = every event, 3 = with the in-between. */
export function eventsFor(doc: ResearchDoc, matrix: Matrix): TimelineEvent[] {
  return doc.events.filter((e) => (matrix.depth === 1 ? e.weight === 3 && !e.between : matrix.depth === 2 ? !e.between : true));
}

/** Bands for a matrix: each era (or theme) with its events in order; "none" is one band. */
export function bandsFor(doc: ResearchDoc, matrix: Matrix): { id: string; name: string; events: TimelineEvent[] }[] {
  const list = eventsFor(doc, matrix);
  if (matrix.group === "none") return [{ id: "all", name: doc.subject || doc.title, events: list }];
  if (matrix.group === "theme") {
    const names = [...new Set(list.map((e) => e.theme || "Other"))];
    return names.map((n) => ({ id: n.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name: n, events: list.filter((e) => (e.theme || "Other") === n) }));
  }
  const eraOf = (e: TimelineEvent) => e.era || doc.eras.find((r) => e.year >= r.from && e.year <= r.to)?.id || "other";
  const bands = doc.eras.map((r) => ({ id: r.id, name: r.name, events: list.filter((e) => eraOf(e) === r.id) }));
  const rest = list.filter((e) => !doc.eras.some((r) => r.id === eraOf(e)));
  return [...bands, ...(rest.length ? [{ id: "other", name: "Other", events: rest }] : [])].filter((b) => b.events.length);
}

/** How far along the chat is: parts done of parts planned, 0 to 1. */
export function progressOf(doc: ResearchDoc): number {
  const parts = doc.kind === "timeline" ? doc.events.length + 3 : doc.sections.length + 1;
  if (!parts) return 0;
  const done = doc.kind === "timeline"
    ? doc.events.filter((e) => e.status !== "writing").length + [doc.closing.summary, doc.closing.consensus, doc.closing.thesis].filter(Boolean).length
    : doc.sections.filter((s) => s.status === "done").length + (doc.closing.summary ? 1 : 0);
  return doc.status === "done" ? 1 : Math.min(1, done / parts);
}

/** Each source with how many claims and events lean on it, most first. */
export function sourceUse(doc: ResearchDoc): { source: Source; uses: number }[] {
  const n = new Map<string, number>();
  const add = (list: string[]) => list.forEach((s) => n.set(s, (n.get(s) ?? 0) + 1));
  doc.sections.forEach((s) => s.claims.forEach((c) => add(c.sources)));
  doc.events.forEach((e) => add(e.sources));
  return doc.sources.map((source) => ({ source, uses: n.get(source.id) ?? 0 })).sort((a, b) => b.uses - a.uses);
}

/** What a thought kind means, for him (J: "the thinking Im viewing could be more educational for me"). */
export const KIND_WORDS: Record<ThoughtKind, string> = {
  plan: "Plans", search: "Looks for", read: "Reads", found: "Finds", doubt: "Doubts", wrote: "Writes", check: "Checks",
};

/**
 * The document as it stood after the first `n` thoughts: a section shows once
 * a thought fills it ("writing"), and is done once a "wrote" thought fills it;
 * an event shows once a thought fills it; the closing once "closing" is filled.
 * A finished report replays its own compiling this way; a live one is shown
 * as written (`n` = every thought).
 */
export function docAt(doc: ResearchDoc, n: number): ResearchDoc {
  if (n >= doc.thinking.length) return doc;
  const seen = doc.thinking.slice(0, Math.max(0, n));
  const touched = new Set(seen.map((t) => t.fills).filter(Boolean) as string[]);
  const wrote = new Set(seen.filter((t) => t.kind === "wrote").map((t) => t.fills).filter(Boolean) as string[]);
  const lastFill = [...seen].reverse().find((t) => t.fills)?.fills;
  const used = new Set(seen.flatMap((t) => t.sources ?? []));
  const evOrder = doc.thinking.map((t) => t.fills).filter(Boolean) as string[];
  const lastEv = evOrder.slice(0, n).filter((f) => doc.events.some((e) => e.id === f)).pop();
  const evCut = lastEv ? doc.events.findIndex((e) => e.id === lastEv) : -1;
  return {
    ...doc,
    status: "working",
    thinking: seen,
    sections: doc.sections.filter((s) => touched.has(s.id)).map((s) => ({ ...s, status: wrote.has(s.id) ? "done" : "writing" })),
    events: doc.events.filter((_, i) => i <= evCut).map((e, i) => ({ ...e, status: i === evCut && lastFill === e.id ? "writing" : "done" })),
    sources: doc.sources.filter((s) => used.has(s.id) || doc.sections.some((x) => touched.has(x.id) && x.claims.some((c) => c.sources.includes(s.id)))),
    closing: touched.has("closing") ? doc.closing : { summary: "", consensus: "", thesis: "" },
  };
}

/** 🪟 WORKSPACE4: the chat that writes a document, as its emoji and code word ("📚 RESEARCH"), for Mark up to send to. */
export const chatOf = (doc: Pick<ResearchDoc, "by"> | null | undefined): string | undefined =>
  doc?.by?.code ? `${doc.by.emoji ?? ""} ${doc.by.code}`.trim() : undefined;

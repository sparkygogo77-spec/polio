/**
 * 💬 CPANELCHAT v2 (J, 21 Dec 2026: "give each agent text bubble a certain color allow me to swap it … just so i know which
 * model is prompting me, with just a little effort thing in a corner"; "finished work … previewed here with a thumbnail …
 * clicking … should take me to where it exists … briefly tracing a edge around what was updated"; "code expansion tab …
 * document editor and viewer"; "a reply feature where two agents can start a back and forth thread").
 *
 * Pure, import-free rules for the C-Panel group chat: which model sent a message, its bubble colour (J can swap it), its
 * effort badge, the prompt/return details between coordinators and agents, the shipped-work preview and where it lives,
 * the code and document entries a message carries, and the reply threads. tests/cpanel-groupchat-v2.mjs runs it in node.
 */

/* ------------------------------------------------------------ messages as the Helper sends them */
export type ChatRef = { kind: string; id: string; label: string };
export type CodeEntry = { file: string; added?: number; removed?: number; diff?: string };
export type DocEntry = { file: string; folder: string; text?: string; title?: string };
export type ChatTarget = { panel: string; selector?: string; label?: string };
export type ChatStats = {
  status?: string; added?: number; removed?: number; files?: number; deleted?: number;
  images?: number; icons?: number; models?: number; effort?: string; workload?: string; tokens?: number;
};
export type ChatMessage = {
  id: string; at: string; fromId: string; to?: string; replyTo?: string | null; text: string;
  model?: string; effort?: string; task?: string; tokens?: number; summary?: string; thumb?: string; images?: string[];
  target?: ChatTarget; code?: CodeEntry[]; doc?: DocEntry | DocEntry[];
  stats?: ChatStats; refs?: ChatRef[]; reactions?: { by: string; emoji: string }[];
  /** The coordinator's whole report, in markdown (see `fullReportOf`). */
  fullReport?: string;
};
/** 🧯 C117: the feed is a file many agents append to by hand, so a field is not always the shape above. 118 of its 250
 * messages carried `code` as a wave's name ("WAVE21_GUNS") instead of a list of files, and 101 say `from` and no `fromId`:
 * one of those took the whole Start page down ("reduce is not a function"). Every reader goes through here, so what is
 * drawn always has the shape the types say; a `code` that is a name becomes the message's task. */
const listOf = <T,>(v: unknown, ok: (x: T) => boolean): T[] | undefined => (Array.isArray(v) ? (v as T[]).filter((x) => !!x && ok(x)) : undefined);
const wordsOf = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : undefined);
const countOf = (v: unknown) => { const n = typeof v === "string" && v.trim() ? Number(v) : v; return typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : undefined; };
/** The longest full report a message carries: the Helper's own limit (helper/server/groupchat.ts). */
export const REPORT_MAX = 24_000;
export function normalizeMessages<T = ChatMessage>(raw: unknown): T[] {
  if (!Array.isArray(raw)) return [];
  const out: T[] = [];
  for (const m of raw as Record<string, unknown>[]) {
    const id = wordsOf(m?.id);
    if (!m || typeof m !== "object" || !id) continue;
    const doc = typeof m.doc === "string" ? splitPath(m.doc) : m.doc && typeof m.doc === "object" ? m.doc : undefined;
    out.push({
      ...m, id, at: wordsOf(m.at) ?? "", text: wordsOf(m.text) ?? "",
      fromId: wordsOf(m.fromId) || wordsOf(m.from) || "", to: wordsOf(m.to) || "all",
      replyTo: wordsOf(m.replyTo) ?? null,
      model: wordsOf(m.model), effort: wordsOf(m.effort), tokens: countOf(m.tokens),
      fullReport: typeof m.fullReport === "string" ? m.fullReport.slice(0, REPORT_MAX) : undefined,
      summary: wordsOf(m.summary), thumb: wordsOf(m.thumb),
      task: wordsOf(m.task)?.trim() || (typeof m.code === "string" ? m.code.trim() : undefined),
      code: codeListOf(m.code), doc,
      stats: m.stats && typeof m.stats === "object" && !Array.isArray(m.stats) ? m.stats : undefined,
      refs: listOf<ChatRef>(m.refs, (r) => typeof r.id === "string" && typeof r.kind === "string") ?? [],
      reactions: listOf<{ by: string; emoji: string }>(m.reactions, (r) => typeof r.emoji === "string") ?? [],
      images: listOf<string>(m.images, (x) => typeof x === "string"),
    } as T);
  }
  return out;
}
/** The files a message carries; anything but a list of them is none. */
export const codeListOf = (code: unknown): CodeEntry[] | undefined => listOf<CodeEntry>(code, (c) => typeof c.file === "string");
/** The people in the feed, each with an id. */
export const normalizeProfiles = <T extends { id: string } = ChatProfile>(raw: unknown): T[] => listOf<T>(raw, (c) => typeof c.id === "string" && !!c.id) ?? [];

export type ChatProfile = { id: string; name?: string; model?: string; code?: string; icon?: string; colour?: string };

/* ------------------------------------------------------------ which model sent it */
export const MODEL_KEYS = ["neon", "opus", "astra", "helium", "fable", "dot", "j", "other"] as const;
export type ModelKey = (typeof MODEL_KEYS)[number];
/** The model pills always shown, even before that model has spoken (J: "doesnt seem to be any opus used or logged here"). */
export const PINNED_MODELS: readonly ModelKey[] = ["neon", "opus", "astra"];

export const MODEL_INFO: Record<ModelKey, { name: string; icon: string; color: string }> = {
  neon: { name: "Neon", icon: "⚡", color: "#4da3ff" },
  opus: { name: "Opus", icon: "✸", color: "#ff8a4c" },
  astra: { name: "Astra", icon: "✦", color: "#34e3a2" },
  helium: { name: "Helium", icon: "🎈", color: "#f472d0" },
  fable: { name: "Fable", icon: "📜", color: "#ffd447" },
  dot: { name: "Dot", icon: "•", color: "#a78bfa" },
  j: { name: "You", icon: "●", color: "#7ae9c2" },
  other: { name: "Agent", icon: "🤖", color: "#9aa3b8" },
};

/** Words that name a model, in the order they win (an "Opus via Neon dispatch" line is Opus's). */
const MODEL_WORDS: [ModelKey, RegExp][] = [
  ["opus", /\b(opus|claude)\b/i],
  ["fable", /\b(fable|c97)\b/i],
  ["helium", /\bhelium\b/i],
  ["dot", /\bdot\b|39883/i],
  ["astra", /\b(astra|codex|gpt[-\w.]*|c96)\b/i],
  ["neon", /\b(neon|gemini|antigravity)\b/i],
];

export function modelKeyOfWords(words: string): ModelKey | null {
  for (const [key, re] of MODEL_WORDS) if (re.test(words)) return key;
  return null;
}

/** The model behind a message: its `model` first, then the sender's profile, then the sender id. */
export function modelKeyOf(m: Pick<ChatMessage, "fromId" | "model">, profile?: ChatProfile | null): ModelKey {
  const from = (m.fromId || "").toLowerCase();
  if (from === "j" || from === "you") return "j";
  if (m.model) { const k = modelKeyOfWords(m.model); if (k) return k; }
  if (profile?.model) { const k = modelKeyOfWords(profile.model); if (k) return k; }
  /* neon:alpha etc. are Astra's workers dispatched through Neon's lane (the panel always named them Astra). */
  if (from.startsWith("neon:")) return "astra";
  return modelKeyOfWords([from, profile?.name, profile?.code].filter(Boolean).join(" ")) ?? "other";
}

/* ------------------------------------------------------------ bubble colours J can swap */
export const COLOR_KEY = "polio.groupchat.modelColors.v1";
export type ColorMap = Partial<Record<ModelKey, string>>;
type Store = { getItem(k: string): string | null; setItem(k: string, v: string): void };

const HEX = /^#[0-9a-f]{6}$/i;
export const isHex = (c: unknown): c is string => typeof c === "string" && HEX.test(c);

export function loadBubbleColors(store?: Store | null): ColorMap {
  try {
    const raw = JSON.parse(store?.getItem(COLOR_KEY) ?? "{}") as Record<string, unknown>;
    const out: ColorMap = {};
    for (const k of MODEL_KEYS) if (isHex(raw?.[k])) out[k] = raw[k] as string;
    return out;
  } catch { return {}; }
}
/** Saves one model's colour; `null` puts the default back. Returns the new map. */
export function saveBubbleColor(store: Store | null | undefined, map: ColorMap, key: ModelKey, color: string | null): ColorMap {
  const next: ColorMap = { ...map };
  if (color && isHex(color)) next[key] = color.toLowerCase(); else delete next[key];
  try { store?.setItem(COLOR_KEY, JSON.stringify(next)); } catch { /* session only */ }
  return next;
}
export const bubbleColorFor = (key: ModelKey, map: ColorMap = {}) => map[key] ?? MODEL_INFO[key].color;
/** The bubble's tint, edge and the strip down its side, from one colour. */
export function bubbleStyle(color: string) {
  return { background: color + "1f", border: "1px solid " + color + "66", stripe: color, ink: color };
}
/** A swatch row for the colour swapper. */
export const SWATCHES = ["#4da3ff", "#ff8a4c", "#34e3a2", "#f472d0", "#ffd447", "#a78bfa", "#ff6b7a", "#22d3ee", "#a3e635", "#e2e8f0"];

/* ------------------------------------------------------------ effort badge */
export type Effort = "low" | "med" | "high" | "xhigh";
export const EFFORT_INFO: Record<Effort, { label: string; bars: number; color: string; words: string }> = {
  low: { label: "low", bars: 1, color: "#94a3b8", words: "Low effort" },
  med: { label: "med", bars: 2, color: "#60a5fa", words: "Medium effort" },
  high: { label: "high", bars: 3, color: "#f59e0b", words: "High effort" },
  xhigh: { label: "xhigh", bars: 4, color: "#f43f5e", words: "Extra-high / max effort" },
};
export function normalizeEffort(raw: unknown): Effort | null {
  if (typeof raw !== "string") return null;
  const w = raw.trim().toLowerCase().replace(/[\s_-]+/g, "");
  if (!w) return null;
  if (/^(xhigh|extrahigh|veryhigh|max|maximum|ultra|xh)$/.test(w)) return "xhigh";
  if (/^(high|hi|h)$/.test(w)) return "high";
  if (/^(med|medium|mid|m|normal|default)$/.test(w)) return "med";
  if (/^(low|lo|l|minimal|min)$/.test(w)) return "low";
  return null;
}
/** From `effort`, `stats.effort`, or words like "effort: high" / "[xhigh]" in the text. */
export function effortOf(m: Pick<ChatMessage, "effort" | "stats" | "text">): Effort | null {
  const direct = normalizeEffort(m.effort) ?? normalizeEffort(m.stats?.effort);
  if (direct) return direct;
  const said = /\beffort\s*[:=]?\s*(x[\s-]?high|extra[\s-]?high|max|high|medium|med|low)\b/i.exec(m.text ?? "")
    ?? /\[(x[\s-]?high|high|med|medium|low)\]/i.exec(m.text ?? "");
  return said ? normalizeEffort(said[1]!) : null;
}

/* ------------------------------------------------------------ prompt / return details */
export type Direction = "prompt" | "return" | "note" | "status";
export type PromptDetail = {
  direction: Direction; arrow: string; fromLabel: string; toLabel: string;
  task: string; tokens: number | null; added: number; removed: number; files: number; summary: string;
};
const nameOf = (id: string | undefined, byId: Map<string, ChatProfile>) => {
  if (!id || id === "all") return "Group";
  if (id === "j") return "You";
  const p = byId.get(id);
  if (p?.name) return p.name;
  const k = modelKeyOf({ fromId: id });
  return k === "other" ? id : MODEL_INFO[k].name + (id.includes(":") ? " " + id.split(":")[1] : "");
};

/** Whether a message is a coordinator handing work out, an agent handing it back, J's note, or a plain status. */
export function directionOf(m: ChatMessage): Direction {
  if ((m.fromId || "") === "j") return "note";
  const t = m.text ?? "", st = m.stats?.status ?? "";
  if (/^\s*(\[(brief|prompt|dispatch|task)\]|brief\b|prompt\b|dispatch(ed|ing)?\b|asking\b|assign(ed|ing)?\b)/i.test(t) || /\b(dispatched|prompted|briefed)\b/i.test(st)) return "prompt";
  if (/^\s*(\[(return|done|result)\]|returned?\b|result\b|done\b|finished\b|shipped\b)/i.test(t) || /\b(returned|done|finished|shipped|merged|live|complete[d]?)\b/i.test(st)) return "return";
  return "status";
}
export function taskOf(m: ChatMessage): string {
  if (m.task) return m.task.trim();
  const tag = /\b(?:task|brief|wave\d*)[\s:#]+([A-Z0-9][\w./-]{2,60})/i.exec(m.text ?? "") ?? /\b([A-Z][A-Z0-9]{2,}[_-][A-Z0-9_-]{2,})\b/.exec(m.text ?? "");
  return tag?.[1] ?? "";
}
export function tokensOf(m: ChatMessage): number | null {
  if (typeof m.tokens === "number" && Number.isFinite(m.tokens)) return m.tokens;
  if (typeof m.stats?.tokens === "number") return m.stats.tokens;
  const t = /\b(\d+(?:\.\d+)?)\s*([km])?\s*(?:tok(?:ens?)?)\b/i.exec(m.text ?? "");
  if (!t) return null;
  const n = Number(t[1]) * (t[2]?.toLowerCase() === "m" ? 1e6 : t[2]?.toLowerCase() === "k" ? 1e3 : 1);
  return Number.isFinite(n) ? Math.round(n) : null;
}
export const fmtTokens = (n: number | null | undefined) =>
  n == null ? "" : n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "k" : String(n);

/** The one line the bubble's header carries instead of a bare "Neon → Astra". */
export function promptDetail(m: ChatMessage, byId: Map<string, ChatProfile> = new Map()): PromptDetail {
  const direction = directionOf(m);
  const fromLabel = nameOf(m.fromId, byId), toLabel = nameOf(m.to ?? "all", byId);
  const st = m.stats ?? {};
  const code = codeListOf(m.code) ?? [];
  const added = st.added ?? code.reduce((n, c) => n + (c.added ?? 0), 0);
  const removed = st.removed ?? code.reduce((n, c) => n + (c.removed ?? 0), 0);
  const files = st.files ?? code.length;
  const summary = (m.summary ?? "").trim() || (direction === "return" ? firstSentence(m.text) : "");
  const arrow = direction === "prompt" ? "⇢ prompted" : direction === "return" ? "⇠ returned" : direction === "note" ? "✎ note" : "● status";
  return { direction, arrow, fromLabel, toLabel, task: taskOf(m), tokens: tokensOf(m), added, removed, files, summary };
}
/** "Opus ⇠ returned to Neon · WAVE21 · 42k tok · +120 −8 · 3 files". */
export function detailLine(d: PromptDetail) {
  const verb = d.direction === "prompt" ? `${d.fromLabel} ⇢ prompted ${d.toLabel}` : d.direction === "return" ? `${d.fromLabel} ⇠ returned to ${d.toLabel}`
    : d.direction === "note" ? `${d.fromLabel} → ${d.toLabel}` : `${d.fromLabel} · status${d.toLabel !== "Group" ? " → " + d.toLabel : ""}`;
  return [verb, d.task, d.tokens != null ? fmtTokens(d.tokens) + " tok" : "", d.added || d.removed ? `+${d.added} −${d.removed}` : "", d.files ? d.files + (d.files === 1 ? " file" : " files") : ""]
    .filter(Boolean).join(" · ");
}
function firstSentence(text: string) {
  const s = (text ?? "").replace(/^\s*\[[^\]]+\]\s*/, "").split(/(?<=[.!?])\s+|\n/)[0]?.trim() ?? "";
  return s.length > 140 ? s.slice(0, 137).replace(/\s+\S*$/, "") + "…" : s;
}

/* ------------------------------------------------------------ shipped work preview + where it lives */
export function isShipped(m: ChatMessage): boolean {
  if (m.fromId === "j") return false;
  const st = m.stats?.status ?? "";
  return /\b(shipped|done|finished|merged|live|complete[d]?|fixed)\b/i.test(st)
    || /^\s*(\[(done|shipped|return)\]|shipped\b|done\b|finished\b|fixed\b)/i.test(m.text ?? "")
    || /\b(shipped|is live|now live|merged)\b/i.test(m.text ?? "");
}
export type Panel = "usage" | "sandbox" | "rating" | "builder" | "questions" | "chat";
export const PANEL_INFO: Record<Panel, { label: string; icon: string; selector: string }> = {
  usage: { label: "Usage graph", icon: "📈", selector: "[data-highlight-target=usage], [data-allinone-box=quotas]" },
  sandbox: { label: "Sandbox Lab", icon: "🧪", selector: "[data-highlight-target=sandbox], [data-split-kind=model], [data-held-view]" },
  rating: { label: "Rating drawer", icon: "⭐", selector: "[data-highlight-target=rating], [data-rating-drawer], [data-cpage-key-box=questions]" },
  builder: { label: "Builder", icon: "🏗", selector: "[data-highlight-target=builder], [data-studio-canvas], main" },
  questions: { label: "Questions", icon: "❓", selector: "[data-highlight-target=questions], [data-cpage-key-box=questions]" },
  chat: { label: "Group chat", icon: "💬", selector: "[data-highlight-target=groupchat], [data-allinone-box=groupchat]" },
};
const PANEL_WORDS: [Panel, RegExp][] = [
  ["usage", /\b(usage|graph|quota|tokens? (?:bar|chart)|weekly|5h)\b/i],
  ["rating", /\b(rating|ratings|rate|score|stars?)\b/i],
  ["sandbox", /\b(sandbox|lab|round|mobs?|wound|weapon|gun|model|glb)\b/i],
  ["questions", /\b(question|questions|ask)\b/i],
  ["builder", /\b(builder|canvas|studio|page|site)\b/i],
];
/** Where the finished work lives, so the thumbnail can take J there. */
export function previewTargetOf(m: ChatMessage): { panel: Panel; selector: string; label: string; icon: string } {
  const named = m.target?.panel as Panel | undefined;
  const panel: Panel = named && named in PANEL_INFO ? named : (PANEL_WORDS.find(([, re]) => re.test([m.task, m.text, m.summary].join(" ")))?.[0] ?? "chat");
  const info = PANEL_INFO[panel];
  return { panel, selector: m.target?.selector || info.selector, label: m.target?.label || info.label, icon: info.icon };
}
/** What the floating box under the thumbnail explains. */
export function previewExplain(m: ChatMessage, byId: Map<string, ChatProfile> = new Map()) {
  const d = promptDetail(m, byId), t = previewTargetOf(m);
  return {
    title: d.task || t.label, where: t.icon + " " + t.label, who: d.fromLabel,
    what: d.summary || firstSentence(m.text), counts: detailLine(d),
    files: codeEntriesOf(m).map((c) => c.file).slice(0, 6),
  };
}
export const HIGHLIGHT_EVENT = "polio:highlight-target";
export const OPEN_PANEL_EVENT = "polio:open-panel";
export const HIGHLIGHT_MS = 2200;
export type HighlightDetail = { panel: Panel; selector: string; label: string; ms: number; from: string; handled?: boolean };
export function highlightDetail(m: ChatMessage): HighlightDetail {
  const t = previewTargetOf(m);
  return { panel: t.panel, selector: t.selector, label: t.label, ms: HIGHLIGHT_MS, from: m.id };
}
/** The edge-trace pulse: an outline that runs round the updated area for HIGHLIGHT_MS. */
export const HIGHLIGHT_CSS = `
@keyframes polio-edge-trace {
  0% { box-shadow: 0 0 0 0 rgba(125,211,252,0), inset 0 0 0 2px rgba(125,211,252,.95); outline-offset: 2px }
  35% { box-shadow: 0 0 0 6px rgba(125,211,252,.28), inset 0 0 0 2px rgba(52,227,162,.95) }
  70% { box-shadow: 0 0 0 3px rgba(125,211,252,.18), inset 0 0 0 2px rgba(125,211,252,.85) }
  100% { box-shadow: 0 0 0 0 rgba(125,211,252,0), inset 0 0 0 2px rgba(125,211,252,0) }
}
[data-highlight-pulse] { animation: polio-edge-trace ${HIGHLIGHT_MS}ms ease-out 1; outline: 2px dashed rgba(125,211,252,.85); outline-offset: 2px; border-radius: 10px }
@media (prefers-reduced-motion: reduce) { [data-highlight-pulse] { animation: none } }
`;

/* ------------------------------------------------------------ code and documents a message carries */
const PATH = /(?:^|[\s"'`(])((?:src|tests|helper|agents|docs|scripts|public|handovers)\/[\w./-]+\.[a-z0-9]{1,5})\b/gi;
const DOC_EXT = /\.(md|markdown|txt|json|mdx|rst|log)$/i;
const CODE_EXT = /\.(tsx?|jsx?|mjs|cjs|css|py|json|html)$/i;
function pathsIn(text: string) {
  const out = new Set<string>();
  for (const m of (text ?? "").matchAll(PATH)) out.add(m[1]!.replace(/[.,;:]+$/, ""));
  return [...out];
}
export function codeEntriesOf(m: ChatMessage): CodeEntry[] {
  const seen = new Map<string, CodeEntry>();
  for (const c of codeListOf(m.code) ?? []) seen.set(c.file, c);
  for (const r of m.refs ?? []) if (/^(file|code|diff)$/i.test(r.kind) && !seen.has(r.id)) seen.set(r.id, { file: r.id });
  for (const p of pathsIn(m.text)) if (CODE_EXT.test(p) && !DOC_EXT.test(p) && !seen.has(p)) seen.set(p, { file: p });
  return [...seen.values()];
}
const splitPath = (p: string): DocEntry => {
  const i = p.lastIndexOf("/");
  return i < 0 ? { file: p, folder: "" } : { file: p.slice(i + 1), folder: p.slice(0, i) };
};
export function docEntriesOf(m: ChatMessage): DocEntry[] {
  const out: DocEntry[] = [];
  const add = (d: DocEntry) => { if (d.file && !out.some((x) => x.file === d.file && x.folder === d.folder)) out.push(d); };
  for (const d of Array.isArray(m.doc) ? m.doc : m.doc ? [m.doc] : []) add({ ...d, folder: d.folder ?? "" });
  for (const r of m.refs ?? []) if (/^(doc|md|document|brief|handover)$/i.test(r.kind)) add({ ...splitPath(r.id), title: r.label });
  for (const p of pathsIn(m.text)) if (DOC_EXT.test(p)) add(splitPath(p));
  return out;
}
/** A unified diff, split into lines with their kind, for the code tab. */
export function diffLines(diff: string) {
  return (diff ?? "").split("\n").slice(0, 400).map((line) => ({
    line, kind: line.startsWith("+++") || line.startsWith("---") ? "file" as const : line.startsWith("@@") ? "hunk" as const
      : line.startsWith("+") ? "add" as const : line.startsWith("-") ? "del" as const : "same" as const,
  }));
}

/* ------------------------------------------------------------ reply threads */
/** Every message's thread root: follow `replyTo` up (a broken or looping chain stops where it is). */
export function threadRoots(messages: readonly Pick<ChatMessage, "id" | "replyTo">[]) {
  const byId = new Map(messages.map((m) => [m.id, m]));
  const roots = new Map<string, string>();
  for (const m of messages) {
    let cur = m, hops = 0;
    while (cur.replyTo && byId.has(cur.replyTo) && hops++ < 64) cur = byId.get(cur.replyTo)!;
    roots.set(m.id, cur.id);
  }
  return roots;
}
export type Thread<T> = { root: T; replies: T[]; speakers: string[]; backAndForth: boolean };
/** Top-level messages with their replies under them, oldest first: the feed shows roots, a thread opens its replies. */
export function buildThreads<T extends Pick<ChatMessage, "id" | "replyTo" | "fromId" | "at">>(messages: readonly T[]): Thread<T>[] {
  const roots = threadRoots(messages);
  const groups = new Map<string, T[]>();
  for (const m of messages) {
    const r = roots.get(m.id)!;
    if (r === m.id) { if (!groups.has(r)) groups.set(r, []); continue; }
    groups.set(r, [...(groups.get(r) ?? []), m]);
  }
  const at = (m: T) => Date.parse(m.at) || 0;
  return messages.filter((m) => roots.get(m.id) === m.id).map((root) => {
    const replies = [...(groups.get(root.id) ?? [])].sort((a, b) => at(a) - at(b));
    const speakers = [...new Set([root, ...replies].map((m) => m.fromId))];
    let turns = 0;
    [root, ...replies].forEach((m, i, all) => { if (i && all[i - 1]!.fromId !== m.fromId) turns++; });
    return { root, replies, speakers, backAndForth: speakers.length >= 2 && turns >= 2 };
  });
}
/** The body a reply in a thread posts: J writes as himself, or hands the turn to an agent (`as`) to keep a back-and-forth going. */
export function threadReplyBody(root: Pick<ChatMessage, "id" | "fromId">, parentId: string, text: string, as = "j") {
  const to = root.fromId === as ? "all" : root.fromId;
  return { fromId: "j", to, replyTo: parentId, text: (as !== "j" ? `[Thread ${root.id}] @${as} ` : `[Thread ${root.id}] `) + text.trim() };
}

/* ------------------------------------------------------------ full reports */
/** What "Expand full report" opens: the report the message carries, else an agent's own text when the bubble's one line
 * leaves most of it out (three lines or more, or over 400 characters). Empty when there is nothing more to read. */
export function fullReportOf(m: Pick<ChatMessage, "fromId" | "text" | "fullReport">): string {
  const report = m.fullReport?.trim();
  if (report) return report;
  if (m.fromId === "j") return "";
  const text = (m.text ?? "").trim();
  return text.length > 400 || (text.length > 160 && text.split("\n").filter((l) => l.trim()).length >= 3) ? text : "";
}
/** The report's own line: "Opus 5.6 · High effort · C123_REPORTS · 42k tok". */
export function reportMeta(m: ChatMessage, profile?: ChatProfile | null): string {
  const effort = effortOf(m), tokens = tokensOf(m);
  return [m.model || profile?.model, effort ? EFFORT_INFO[effort].words : "", taskOf(m), tokens ? fmtTokens(tokens) + " tok" : ""].filter(Boolean).join(" · ");
}

/* ------------------------------------------------------------ filter pills */
/** The model pills: pinned models first (Neon, Opus, Astra), then any other model that spoke, each with its count. */
export function modelPills(messages: readonly ChatMessage[], byId: Map<string, ChatProfile> = new Map()) {
  const counts = new Map<ModelKey, number>();
  for (const m of messages) { const k = modelKeyOf(m, byId.get(m.fromId)); counts.set(k, (counts.get(k) ?? 0) + 1); }
  const keys = [...PINNED_MODELS, ...MODEL_KEYS.filter((k) => !PINNED_MODELS.includes(k) && k !== "j" && counts.has(k))];
  return keys.map((k) => ({ key: k, count: counts.get(k) ?? 0, ...MODEL_INFO[k] }));
}

/* ------------------------------------------------------------ usage rows for every model (Opus logged even at zero) */
export type ProviderLike = { id: string; name: string; icon: string; colour: string; model: string; status: string; note: string;
  window5hPct: number | null; weeklyPct: number | null; resetsAt: string | null; tokens: number; contextPct: number | null; activeCount: number; totalChats: number };
export function withPinnedProviders<T extends ProviderLike>(providers: readonly T[]): (T | ProviderLike)[] {
  const out: (T | ProviderLike)[] = [...providers];
  for (const k of PINNED_MODELS) {
    const has = providers.some((p) => modelKeyOfWords([p.id, p.name, p.model].join(" ")) === k);
    if (has) continue;
    const info = MODEL_INFO[k];
    out.push({ id: k, name: info.name, icon: info.icon, colour: info.color, model: info.name, status: "not logged",
      note: "No usage logged yet: the Helper has not reported this model.", window5hPct: null, weeklyPct: null,
      resetsAt: null, tokens: 0, contextPct: null, activeCount: 0, totalChats: 0 });
  }
  return out;
}

/* ------------------------------------------------------------ scrolling */
/** Bottom padding so the last bubble / question clears the composer and the box's rounded edge. */
export const FEED_BOTTOM_PAD = 28;
export const atBottom = (el: { scrollHeight: number; scrollTop: number; clientHeight: number }, slack = 4) =>
  el.scrollHeight - el.scrollTop - el.clientHeight <= slack;

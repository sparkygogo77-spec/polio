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

/* J's message box: its rules stand with the questions' own. */
import { laneWords, plainCodes, plainTitle } from "../running/running";
export { laneWords, plainTitle };
export { answerIn, boxRows, emptyBox, fillBox, fillsLine, replyBox, sentBox, typeBox, typedWords, unfillBox, type AnswerBox } from "../askRow";

/* ------------------------------------------------------------ messages as the Helper sends them */
export type ChatRef = { kind: string; id: string; label: string; text?: string; quote?: string };
/** A link to what J asked for: his words, an id, or both. */
export type OriginLink = string | { kind?: string; id?: string; label?: string; text?: string; quote?: string };
export type CodeEntry = { file: string; added?: number; removed?: number; diff?: string };
export type DocEntry = { file: string; folder: string; text?: string; title?: string };
export type ChatTarget = { panel: string; selector?: string; label?: string };
export type ChatStats = {
  status?: string; added?: number; removed?: number; files?: number; deleted?: number;
  images?: number; icons?: number; models?: number; effort?: string; workload?: string; tokens?: number;
};
export type ChatMessage = {
  id: string; at: string; fromId: string; to?: string; replyTo?: string | null; text: string;
  /** What its sender called it: the name it speaks under when its profile has none of its own. */
  title?: string;
  model?: string; effort?: string; task?: string; tokens?: number; summary?: string; thumb?: string; images?: string[];
  target?: ChatTarget; code?: CodeEntry[]; doc?: DocEntry | DocEntry[];
  stats?: ChatStats; refs?: ChatRef[]; reactions?: { by: string; emoji: string }[];
  /** The coordinator's whole report, in markdown (see `fullReportOf`). */
  fullReport?: string;
  /** What J asked for that this answers (see `originsOf`). */
  originRequest?: OriginLink; ideaRef?: OriginLink;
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
      title: wordsOf(m.title), model: wordsOf(m.model), effort: wordsOf(m.effort), tokens: countOf(m.tokens),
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

export type ChatProfile = { id: string; name?: string; desktopTitle?: string; model?: string; code?: string; icon?: string; colour?: string };

/* ------------------------------------------------------------ plain-English card lines */
/* J, 23 Dec 2026: "make the group chat messages make more sense". Workers post their job's name, model and effort again in
 * front of what they did, then markdown, paths and commit numbers, cut off wherever the relay stopped. A card says what
 * happened in a sentence or two; the whole text stays behind "Expand full report" (fullReportOf). */
const MODEL_NAMES = "(?:Opus|Fable|Sonnet|Haiku|Helium|Neon|Astra|Claude|Codex|Gemini|GPT)", EFFORTS = "(?:low|med|medium|high|x-?high|max)";
/** "BO2 Galil Sights (Opus 5.6 low, 300s): ": never reaches past the end of a sentence. */
const ECHO = new RegExp(`^(?:(?!(?<!\\b(?:Dr|Mr|Mrs|St|vs|No))\\.\\s)[^\\n]){0,160}?\\([^()\\n]*\\b${MODEL_NAMES}\\b[^()\\n]*\\b${EFFORTS}\\b[^()\\n]*\\)\\s*:\\s*`, "i");
/** "Opus 5.6 Low · Triage Fix: ", the newer relay's way of saying the same. */
const ECHO_DOT = new RegExp(`^${MODEL_NAMES}\\b[\\s\\d.]*${EFFORTS}\\s*[·—][^\\n:]{1,140}:\\s+`, "i");
const MODEL_LEAD = new RegExp(`^${MODEL_NAMES}\\b[\\s\\d.]*(?:${EFFORTS}\\b)?[\\s·:—–-]*`, "i");
/** A short "(Opus Low, $0.73)": the card's own badges already say it. */
const MODEL_ASIDE = new RegExp(`\\s*\\((?=[^()]{0,48}\\))[^()]*\\b${MODEL_NAMES}\\b[^()]*\\b${EFFORTS}\\b[^()]*\\)`, "gi");
const LABEL = /^[\s*]*(?:verdict|summary|result|status|tl;?dr)\s*:[\s*]*/i;
const TRUST_WARNING = /Ignoring \d+ permissions\.allow entr[^]*?(?:hasTrustDialogAccepted: true\.?|$)/gi;
const COMMIT = String.raw`(?=[a-f]*\d)(?=\d*[a-f])[0-9a-f]{7,40}`;
/** A number called a commit is one, even when it happens to hold no letter. */
const NAMED_COMMIT = /(?:\s+(?:@|at|as|to|on|in|from))*\s+commit\s+\x60?(?=[a-f]*\d)[0-9a-f]{7,40}\b\x60?/gi;
/** A swarm branch's name says nothing to J; that it stands on its own branch does. */
const SWARM_BRANCH = /\x60?\bopus-swarm\/[\w./-]*[\w-]\x60?/g;
/** What a card leaves out of a text: lane codes, swarm branches, Windows paths, commit numbers. */
const LEFT_OUT = new RegExp(String.raw`\bOPUS_[A-Z0-9]|\b[A-Za-z]:[\\/]\S|\b${COMMIT}\b|\b[Cc]ommit \x60?\d{7}|\bopus-swarm\/\w`);
const HASHES = new RegExp(String.raw`(?:\s+(?:@|commit|at|as|to|on|in|from))*\s*\x60?\b(?:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|${COMMIT}(?:\.\.${COMMIT})?)\b\x60?`, "g");
const PATHS = /https?:\/\/\S+|(["'\x60])[A-Za-z]:[\\/][^"'\x60\n]*\1|(?<![\w/])(?:[A-Za-z]:[\\/](?:[^\s,;"'\x60)]|(?<=[\\/]New) (?=folder\b)| (?=[\w-]+\\)(?<=[\\/][\w -]+))*|\/(?:Users|home|tmp)\/[^\s,;"'\x60)]*|(?:src|helper|tests|handovers|agents|docs|public|scripts|work-[\w-]+)[\\/][^\s,;"'\x60)]*|[\w.-]+(?:[\\/][\w.-]+)*[\\/][\w.-]+\.(?:tsx?|jsx|mjs|cjs|css|py|java|json|html|md|txt|log|glb|png|jar))/g;
const baseName = (p: string) => {
  if (/^https?:/.test(p)) return p;
  const end = /[.:!?]*$/.exec(p)![0], bare = p.slice(0, p.length - end.length).replace(/["'\x60]/g, "").replace(/[\\/]+$/, "");
  return bare.slice(Math.max(bare.lastIndexOf("/"), bare.lastIndexOf("\\")) + 1) + end;
};
/** Cuts at a word, never inside one, and never leaves a ":" or a comma hanging. */
export function clipWords(text: string, max: number): string {
  const s = text.replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  return s.slice(0, max).replace(/\s+\S*$/, "").replace(/[\s.:,;·(–—-]+$/, "") + "…";
}
/** "@J & C122 Lynx / C123 Mist — Neon Pulse (C126) …" keeps J and drops the roll call of everyone else it went to. */
export function dropRollCall(text: string): string {
  return text.replace(/^\s*(?:[^\n.:@]{0,80}(?:->|→)\s*)?(@J)\s*(?:&|,|\+|and)\s*([^\n:—]{1,200}?)(?:\s*—\s*|:\s+)/i,
    (all, _j: string, others: string) => (/\bC\d{2,3}\b|coord/i.test(others) ? "@J " : all));
}
const SYNC_LEAD = /^((?:@J\s+)?)(?:Neon\s+)?\w+\s*\(C\d{2,3}[^)\n]*\)\s*(?:final\s+)?(?:turn-(?:start|end)\s+)?sync\s*(?:\([^)\n]*\))?\s*[:.]\s+/i;

/** The words of a message without its markup, one line per paragraph or bullet; headings only when nothing else is there. */
function plainLines(text: string): string[] {
  const lines = text.replace(/\r\n?/g, "\n").replace(/^(\x60{3,}|~{3,})[^]*?(?:^\1|(?![^]))/gm, "")
    /* The relay flattens a report to one line: put its headings, bold section names, bullets and tables back on their own. */
    .replace(/\s(#{2,6}\s)/g, "\n$1").replace(/\s\*\*([^*\n]{2,60})\*\*\s+(?=[-|]\s|\d+\.\s)/g, "\n## $1\n")
    .replace(/\s((?:-|\d{1,2}\.)\s+\*\*)/g, "\n$1").replace(/\s\|\s[^\n]*\|[^\n]*/g, "")
    .split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("|") && !/^[-*_=\s]{3,}$/.test(l));
  const isHeading = (l: string) => /^#{1,6}\s/.test(l) && !LABEL.test(l.replace(/^#+\s*/, ""));
  const prose = lines.filter((l) => !isHeading(l));
  return (prose.length ? prose : lines).map((l) => l.replace(/^(?:#{1,6}|>|[-*+•]|\d{1,2}[.)])\s+/, "").replace(/^\[[ x]\]\s*/i, "").replace(LABEL, ""))
    .map((l) => l.replace(/!?\[([^\]\n]*)\]\([^)\n]*\)/g, "$1").replace(SWARM_BRANCH, "its own branch").replace(PATHS, baseName).replace(/(\.[a-z]{2,4}):\d+(?::\d+)?\b/g, "$1")
      .replace(NAMED_COMMIT, "").replace(HASHES, "").replace(/\s@(?=[,.)]|\s+(?:incl|with|and)\b)/g, "").replace(MODEL_ASIDE, "").replace(/\s*\(~?\d+(?:\.\d+)?% ctx[^()]*\)/gi, "")
      /* A lane code reads as words: C126_W1_NM_REPAIR is "C126 nm repair". One in code marks is a setting's name and stays. */
      .replace(/(?<![\w\x60])[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+(?![\w\x60])/g, (c) => c.split("_").filter((w) => !/^W\d+[A-Z]?$/.test(w)).map((w) => (/^C\d+$/.test(w) ? w : w.toLowerCase())).join(" "))
      .replace(/\x60|\*+|(?<!\w)__|__(?!\w)/g, "").replace(/\(\s*[+&,.;\s]*\)/g, "").replace(/\(\s*(?:[,;+]\s*)?/g, "(").replace(/\s+([,;:!?)]|\.(?=\s|$))/g, "$1").replace(/\s+/g, " ").trim())
    .filter((l) => /[\p{L}\p{N}]/u.test(l));
}
const sentencesOf = (line: string) => line.split(/(?<=[.!?])\s+(?=[\p{Lu}\p{N}@"'(])/u);

/** What a card says: a sentence or two of plain words. Empty words, or a run that ended with none, say so. */
export function plainSummary(text: string, max = 180): string {
  let s = (text ?? "").replace(/^\s*\[(?:Thread [^\]\n]*|return|done|result|status)\]\s*/i, "").replace(/^[\s⚡]+/u, "");
  s = plainCodes(dropRollCall(s).replace(SYNC_LEAD, "$1"));
  let topic = "";
  for (let i = 0; i < 3; i++) {
    const head = ECHO.exec(s) ?? ECHO_DOT.exec(s);
    if (!head || hasJMention(head[0])) break;
    topic = head[0].replace(/\s*(?:\([^()]*\))?\s*:\s*$/, "").replace(MODEL_LEAD, "").trim() || topic;
    s = s.slice(head[0].length);
  }
  const warned = s.length;
  const trimmed = s.replace(TRUST_WARNING, "").trim();
  s = trimmed.length < warned && /^Hit a problem:?$/i.test(trimmed) ? "" : trimmed;
  const about = topic ? clipWords(plainLines(topic).join(" "), 90) + ": " : "";
  const exit = /^Exit (null|-?\d+)\.?$/i.exec(s);
  if (exit) {
    const ended = exit[1] === "0" ? "finished without a report." : exit[1]!.toLowerCase() === "null" ? "stopped before it sent a report." : `stopped with an error (exit ${exit[1]}).`;
    return about ? about + ended : ended[0]!.toUpperCase() + ended.slice(1);
  }
  /* A review's one word, said in full. */
  const verdict = /^[\s*#]*(?:[Vv]erdict\s*:)?[\s*]*(PASS|FIX|FAIL)(?:ED)?[\s*.]*$/.exec(s)?.[1];
  if (verdict) return about + (verdict === "PASS" ? "Review passed." : verdict === "FIX" ? "Review asks for a fix." : "Review failed.");
  if (!s) return about ? about + (warned ? "sent only a setup warning, no report." : "no report yet.") : warned ? "Sent only a setup warning, no report." : "Status updated";

  const all = plainLines(s.slice(0, 6000)).flatMap(sentencesOf);
  if (!all.length) return about ? about.slice(0, -2) : "Status updated";
  /* The relay cuts long text where it likes: an unfinished last sentence is a scrap, unless it is all there is. */
  const cut = s.length >= 200 && !/[.!?…)"'”\x60*|]$/.test(s);
  if (cut && all.length > 1) all.pop();
  let out = all[0]!;
  if (out.length > max) out = clipWords(out, max);
  else if (cut && all.length === 1) out = clipWords(out + " ", max).replace(/\s+\S*$/, "") + "…";
  else for (const next of all.slice(1)) {
    const fits = out.length + 2 + next.length <= max;
    /* "Finishing round done." alone says too little: the start of what follows goes with it. */
    if (!fits && out.length >= 60) break;
    out += (/[.!?…]$/.test(out) ? " " : ". ") + (fits ? next : clipWords(next, max - out.length - 2));
    if (!fits) break;
  }
  /* What it asks of J is never what gets left out. */
  if (!hasJMention(out)) { const ask = all.find(hasJMention); if (ask) out = out.replace(/[\s:,;–—-]+$/, "").replace(/([^.!?…])$/, "$1.") + " " + clipWords(ask, max); }
  return out.replace(/[\s:,;→–—-]+$/, "").replace(/^((?:@J\s+)?)([a-z])(?=[a-z]*[\s,])/, (_, j: string, c: string) => j + c.toUpperCase());
}

/* ------------------------------------------------------------ @J */
/** "@J" or "@j" on its own: not an address (me@j.com), a longer name (@jo, @j-bot) or a domain (@j.dev). */
const AT_J = /(?<![\w@.+-])@j(?![\w-]|\.\w)/gi;
export const hasJMention = (text: string | null | undefined): boolean => !!text && text.search(AT_J) >= 0;
/** Whether a message is waiting on J: it says @J in its text or summary, or it was sent to J. His own never are. */
export function mentionsJ(m: Pick<ChatMessage, "fromId" | "to" | "text" | "summary">): boolean {
  if (/^(j|you)$/i.test(m.fromId)) return false;
  return /^@?j$/i.test(m.to ?? "") || hasJMention(m.text) || hasJMention(m.summary);
}
/** The messages that still wait on J: they ask him, and he has said nothing since to that message, its thread or its sender. */
export function waitingOnJ(messages: readonly ChatMessage[]): Set<string> {
  const roots = threadRoots(messages), out = new Set<string>();
  const said = messages.filter((m) => /^(?:j|you)$/i.test(m.fromId)).map((m) => ({ at: Date.parse(m.at) || 0, root: roots.get(m.id), to: m.to }));
  for (const m of messages) {
    if (!mentionsJ(m)) continue;
    const at = Date.parse(m.at) || 0;
    if (!said.some((j) => j.at >= at && (j.root === roots.get(m.id) || j.to === m.fromId))) out.add(m.id);
  }
  return out;
}
/** The text in pieces, each @J on its own, so a card can draw it as a pill. */
export function splitMentions(text: string): { text: string; mention: boolean }[] {
  const out: { text: string; mention: boolean }[] = [];
  let from = 0;
  for (const m of text.matchAll(AT_J)) {
    if (m.index > from) out.push({ text: text.slice(from, m.index), mention: false });
    out.push({ text: "@J", mention: true });
    from = m.index + m[0].length;
  }
  if (from < text.length) out.push({ text: text.slice(from), mention: false });
  return out;
}

/* ------------------------------------------------------------ where the work came from */
/** J's own request behind a message. quote is his words when they came with it; ref is what onOpenRef can open. */
export type Origin = { kind: string; id: string; label: string; quote: string; ref: ChatRef | null };
const ORIGIN_KIND = /^(idea|note|request|ask|markup)$/i;
export const isOriginRef = (r: Pick<ChatRef, "kind">) => ORIGIN_KIND.test(r.kind);
function originFrom(v: unknown, kind: string): Origin | null {
  if (typeof v === "string" || typeof v === "number") {
    const s = String(v).trim();
    if (!s) return null;
    /* One word is an id, more are J's words. */
    return /\s/.test(s) ? { kind, id: "", label: clipWords(s, 48), quote: s, ref: null } : { kind, id: s, label: s, quote: "", ref: { kind, id: s, label: s } };
  }
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const id = (wordsOf(o.id) ?? "").trim(), quote = (wordsOf(o.quote) || wordsOf(o.text) || "").trim(), said = (wordsOf(o.label) ?? "").trim();
  if (!id && !quote && !said) return null;
  const k = wordsOf(o.kind) || kind, label = clipWords(said && said !== id ? said : quote || said || id, 48);
  return { kind: k, id, label, quote, ref: id ? { kind: k, id, label: said || label } : null };
}
/** Every request a message links back to: its own fields, its refs, else the note from J it answers. */
export function originsOf(m: ChatMessage, messages?: ReadonlyMap<string, ChatMessage>): Origin[] {
  const out: Origin[] = [];
  const add = (o: Origin | null) => {
    if (!o) return;
    const same = out.find((x) => (o.id && x.id === o.id) || (o.quote && x.quote === o.quote));
    if (!same) { out.push(o); return; }
    if (!same.quote && o.quote) same.quote = o.quote;
    if (same.label === same.id && o.label !== o.id) same.label = o.label;
  };
  add(originFrom(m.ideaRef, "idea"));
  for (const r of m.refs ?? []) if (isOriginRef(r)) add(originFrom(r, r.kind));
  const asked = originFrom(m.originRequest, "request");
  /* Words in one field and the link in another are one request. */
  if (asked && !asked.id && out.length === 1 && !out[0]!.quote) {
    out[0]!.quote = asked.quote;
    if (out[0]!.label === out[0]!.id) out[0]!.label = asked.label;
  } else add(asked);
  if (!out.length && messages && m.fromId !== "j") {
    let up = m.replyTo ? messages.get(m.replyTo) : undefined;
    for (let hops = 0; up && hops < 64; hops++) {
      if (up.fromId === "j") {
        const said = up.text.replace(/^\s*\[Thread [^\]\n]*\]\s*/, "").trim();
        if (said) add({ kind: "message", id: up.id, label: clipWords(said, 48), quote: said, ref: null });
        break;
      }
      up = up.replyTo ? messages.get(up.replyTo) : undefined;
    }
  }
  return out;
}
/** The note a link names, out of the Helper's ledger (/lanes/ideas): by the time it was sent or by its number, nothing looser.
 * The ledger's lane is only who was handed the batch, so it says nothing about which note asked for the work. */
export function ideaWordsFor(id: string, ideas: unknown): string {
  const key = id.trim().replace(/^(?:idea|note)?[-:#\s]*(?=\d)/i, "");
  const hit = listOf<{ at?: unknown; n?: unknown; words?: unknown }>(ideas, () => true)?.find((i) => i.at === key || (i.n != null && String(i.n) === key));
  return typeof hit?.words === "string" ? hit.words : "";
}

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
  if (p?.desktopTitle) return p.desktopTitle;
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
  return [verb, laneWords(d.task), d.tokens != null ? fmtTokens(d.tokens) + " tok" : "", d.added || d.removed ? `+${d.added} −${d.removed}` : "", d.files ? d.files + (d.files === 1 ? " file" : " files") : ""]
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
    title: laneWords(d.task) || t.label, where: t.icon + " " + t.label, who: d.fromLabel,
    what: plainSummary(m.summary || m.text), counts: detailLine(d),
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

/** Who a message goes to: a reply to the one who wrote it (J's own: to whoever he wrote to), anything else to who is picked. */
export function replyGoesTo(replyTo: Pick<ChatMessage, "fromId" | "to"> | null | undefined, picked: string): string {
  if (!replyTo) return picked;
  return (/^(?:j|you)$/i.test(replyTo.fromId) ? replyTo.to : replyTo.fromId) || picked;
}

/* ------------------------------------------------------------ full reports */
/** What "Expand full report" opens: the report the message carries, else an agent's own text when the bubble's one line
 * leaves some of it out (three lines or more, longer than a card's line holds, or a path, commit or lane code taken out). Empty when there is nothing more to read. */
export function fullReportOf(m: Pick<ChatMessage, "fromId" | "text" | "fullReport">): string {
  const report = m.fullReport?.trim();
  if (report) return report;
  if (m.fromId === "j") return "";
  const text = (m.text ?? "").trim();
  return text.length > 180 || (text.length > 160 && text.split("\n").filter((l) => l.trim()).length >= 3) || LEFT_OUT.test(text) ? text : "";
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

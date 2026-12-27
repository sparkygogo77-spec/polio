/**
 * Unified Swarm / Wave / Turn Stack Model for C-Panel Group Chat (C123).
 *
 * Embeds messages, live chat panes, coordinators, tasks, sub-documents, code diffs,
 * status boxes, tokens, and model+effort relative costs into ONE stacked & collapsible stream.
 * Swarms, waves, and coordinator turns automatically stack together with a rollup summary
 * when collapsed, and reveal every individual item/pane/doc/diff when expanded.
 *
 * Pure, import-free module (Node-tested in tests/cpanel-unified-deck.mjs).
 */
import {
  codeEntriesOf,
  docEntriesOf,
  dropRollCall,
  fullReportOf,
  MODEL_INFO,
  mentionsJ,
  originsOf,
  plainSummary,
  reportMeta,
  taskOf,
  waitingOnJ,
  tokensOf,
  type ChatMessage,
  type ChatProfile,
  type CodeEntry,
  type DocEntry,
  type Effort,
  type ModelKey,
  type Origin,
} from "./groupChatModel";
import { estimateTokenCost, relativeCostWeight, type TokenCostInput } from "./tokenCostModel";
import { hasLeadingIcon, isRealDesktopTitle } from "../desktopTitle";
import { messageSender, privateName, shownProfiles, type NamedChat } from "./senderName";

export type ItemStatus = "running" | "live" | "review" | "blocked" | "warm" | "idle";
export type StackKind = "swarm" | "wave" | "turn" | "thread" | "single";

export type UnifiedTask = {
  title: string;
  state: "completed" | "in_progress" | "pending";
};

export type UnifiedPaneInput = {
  id: string;
  code?: string;
  name?: string;
  desktopTitle?: string;
  area?: string;
  role?: string;
  coordinator?: string;
  runBy?: string | null;
  model?: string | null;
  effort?: string | null;
  state?: string | null;
  status?: string | null;
  statusLine?: string | null;
  live?: boolean | { busy?: boolean; doing?: string };
  tokens?: TokenCostInput["tokens"];
  total?: number | null;
  cost?: TokenCostInput["cost"];
  contextPct?: number | null;
  at?: string | null;
  lastSeen?: string | null;
  started?: string | null;
  tasks?: readonly { title?: string; words?: string; done?: boolean; state?: string }[];
  docs?: readonly DocEntry[];
  codeEntries?: readonly CodeEntry[];
  images?: readonly string[];
  wave?: string | null;
  swarm?: string | null;
};

export type UnifiedItem = {
  id: string;
  source: "message" | "pane";
  at: string;
  atMs: number;
  fromId: string;
  speaker: string;
  /** What its sender's profile is called, when that is not what it speaks under ("Opus" behind "Galil sights"). */
  profileName?: string;
  /** Who runs the lane it is about, when the lanes feed knows that lane. */
  lead?: LaneLead;
  coordinator: string;
  modelKey: ModelKey;
  modelName: string;
  effort: Effort;
  status: ItemStatus;
  title: string;
  summary: string;
  rawText: string;
  /** The whole report behind the summary, in markdown; empty when the summary is all there is. */
  fullReport: string;
  /** Who made that report and what it cost, in one line. */
  reportMeta: string;
  taskCode: string;
  stackKey: string | null;
  stackKind: StackKind;
  stackLabel: string;
  replyTo: string | null;
  tokens: number;
  costUsd: number;
  costMeasured: boolean;
  relativeWeight: number;
  contextPct: number | null;
  added: number;
  removed: number;
  files: number;
  tasks: UnifiedTask[];
  code: CodeEntry[];
  docs: DocEntry[];
  images: string[];
  refs: { kind: string; id: string; label: string }[];
  /** It says @J, or was sent to J. */
  mentionsJ: boolean;
  /** It asks J, and he has not answered yet. */
  waitsOnJ?: boolean;
  /** What J asked for that this answers. */
  origins: Origin[];
  originalMessage?: ChatMessage;
  /** What a private screen shows instead. The item keeps its real names until it is grouped, so the groups stay the same. */
  masked?: MaskedWords;
};

/** The words of an item that can carry a chat's title. */
type MaskedWords = Pick<UnifiedItem, "speaker" | "title" | "summary" | "rawText" | "reportMeta" | "coordinator" | "stackLabel" | "lead">;

export type StackModelPill = {
  key: string;
  modelKey: ModelKey;
  modelName: string;
  icon: string;
  color: string;
  effort: Effort;
  count: number;
  tokens: number;
  costUsd: number;
  relativeWeight: number;
};

export type UnifiedStack = {
  id: string;
  kind: StackKind;
  title: string;
  coordinator: string;
  startedAt: string;
  latestAt: string;
  latestMs: number;
  counts: Record<ItemStatus, number> & { total: number };
  tokens: number;
  costUsd: number;
  avgRelativeWeight: number;
  added: number;
  removed: number;
  files: number;
  docsCount: number;
  tasksDone: number;
  tasksTotal: number;
  imagesCount: number;
  reportsCount: number;
  /** How many of its messages say @J. */
  mentionsJCount: number;
  /** What a folded stack says: its newest message for J, else its newest. */
  headline: UnifiedItem;
  modelPills: StackModelPill[];
  items: UnifiedItem[];
};

/**
 * Clean readable status line WITHOUT stripping coordinator IDs (C120–C123),
 * ordinals (1st/2nd/3rd), or short meaningful numbers (Half 1, 10x, v2).
 * The rules are plainSummary's, so the stacked and the classic view say the same.
 */
export function cleanStatusText(text: string): string {
  return plainSummary(text);
}

export function inferStatus(stateText: string, live?: boolean): ItemStatus {
  const s = (stateText || "").toLowerCase();
  if (/\b(blocked|failed|error|crash|timeout|err)\b/.test(s)) return "blocked";
  if (/\b(review|waiting|pending|need)\b/.test(s)) return "review";
  if (live || /\b(running|working|work|active|busy|streaming|auditing)\b/.test(s)) return "running";
  if (/\b(live|done|merged|shipped|complete[d]?|pass|passed|green)\b/.test(s)) return "live";
  if (/\b(warm|ready|standby|park)\b/.test(s)) return "warm";
  return "idle";
}

/** A Neon seat is handed from one coordinator to the next, so only its title now says who sits in it. */
const SEAT = /^antigravity-neon-(\d+)$/i;
/** Who sits in seat `id`: the first real title given, else the seat itself ("Neon seat 2"); "" when `id` is no seat. */
export function seatHolder(id: string | null | undefined, ...titles: (string | null | undefined)[]): string {
  const seat = SEAT.exec(id ?? "");
  return seat ? titles.find((t): t is string => isRealDesktopTitle(t) && !SEAT.test(t.trim()))?.trim() ?? `Neon seat ${seat[1]}` : "";
}

/** `seat`: the holder of the seat that speaks (`seatHolder`); it goes before anything the words mention. */
export function detectCoordinator(text: string, fallback = "", seat = ""): string {
  if (seat) return seat;
  const hay = `${text || ""} ${fallback || ""}`;
  /* "Neon Pulse (C126) …" names itself; any other code in the line may be somebody it only mentions. */
  const self = /^[^\p{L}]*(?:@J\s+)?Neon\s+([A-Z][a-z]+)\s*\((C\d{2,3})\b/u.exec(hay);
  if (self) return `${self[2]} ${self[1]}`;
  const m = /\b(C\d{2,3})(?:\s+(?:Neon\s+)?([A-Z][a-z]+))?\b/.exec(hay);
  if (m) return m[2] ? `${m[1]} ${m[2]}` : m[1]!;
  const named = /\bNeon\s+(Jet|Kite|Lynx|Mist|Nova|Onyx|Atlas|Blaze)\b/i.exec(hay);
  if (named) return `Neon ${named[1]}`;
  /* A seat is handed on, so the name in front beats the seat's id below. */
  const front = /^\s*Neon\s+(?!(?:High|Low|Med|Medium|Max)\b)([A-Z][a-z]+)\b/.exec(hay);
  if (front) return `Neon ${front[1]}`;
  const other = /\bantigravity-neon-\d+\b/i.exec(hay);
  if (other) return seatHolder(other[0]);
  if (/\bc96\b/i.test(hay)) return "C96 Astra";
  if (/\bc97\b/i.test(hay)) return "C97 Fable";
  return fallback || "Group";
}

export function detectStackGroup(
  code: string,
  text: string,
  coordinator: string,
  explicitWave?: string | null,
  explicitSwarm?: string | null,
): { key: string | null; kind: StackKind; label: string } {
  if (explicitSwarm) {
    return { key: `swarm:${explicitSwarm.toLowerCase()}`, kind: "swarm", label: explicitSwarm };
  }
  if (explicitWave) {
    return { key: `wave:${explicitWave.toLowerCase()}`, kind: "wave", label: explicitWave };
  }
  const hay = `${code} ${text}`;
  const swarmMatch = /\b(SWARM[_-]?[A-Z0-9_-]*|HELIUM[_ -]LOW[_ -]SWARM|BROWSER[_ -]SWARM)\b/i.exec(hay);
  if (swarmMatch || /\b10x?\s+.*swarm\b/i.test(hay)) {
    const label = /^SWARM_/i.test(code) ? "Helium Low Builder Swarm" : swarmMatch?.[1] || "Swarm";
    return { key: `swarm:${coordinator.toLowerCase()}:builder-swarm`, kind: "swarm", label };
  }
  const waveCode = /\b(C\d{2,3})[_-](W\d+|WAVE\d+|CPANEL)\b/i.exec(hay);
  if (waveCode) {
    const k = `${waveCode[1]!.toUpperCase()}_${waveCode[2]!.toUpperCase()}`;
    return { key: `wave:${k}`, kind: "wave", label: `${waveCode[1]!.toUpperCase()} ${waveCode[2]!.toUpperCase()} Wave` };
  }
  const waveWords = /\bWave\s+(\d+)\b/i.exec(hay);
  if (waveWords) {
    return {
      key: `wave:${coordinator.toLowerCase()}:w${waveWords[1]}`,
      kind: "wave",
      label: `${coordinator} · Wave ${waveWords[1]}`,
    };
  }
  return { key: null, kind: "single", label: "" };
}

/** What names a sender besides its profile: the lanes feed's chats, whether J's screen is private, and who runs each lane (`laneLeads`). */
export type SenderLook = { chatOf?: (id?: string | null) => NamedChat | undefined; priv?: boolean; lanes?: ReadonlyMap<string, LaneLead> };

export function messageToUnifiedItem(
  m: ChatMessage,
  byId: Map<string, ChatProfile> = new Map(),
  messagesById?: ReadonlyMap<string, ChatMessage>,
  look: SenderLook = {},
): UnifiedItem {
  const sender = byId.get(m.fromId);
  const est = estimateTokenCost({
    id: m.id,
    fromId: m.fromId,
    model: m.model || sender?.model,
    effort: m.effort || m.stats?.effort,
    text: m.text,
    tokens: tokensOf(m) ?? undefined,
  });
  const code = codeEntriesOf(m);
  const docs = docEntriesOf(m);
  const taskCode = taskOf(m);
  const coordinator = detectCoordinator(`${dropRollCall(m.text)} ${taskCode} ${m.fromId} ${sender?.code ?? ""}`, sender?.name ?? "",
    seatHolder(m.fromId, sender?.desktopTitle, sender?.name));
  const stack = detectStackGroup(taskCode, m.text, coordinator);
  const st = m.stats ?? {};
  const added = st.added ?? code.reduce((n, c) => n + (c.added ?? 0), 0);
  const removed = st.removed ?? code.reduce((n, c) => n + (c.removed ?? 0), 0);
  const files = st.files ?? code.length;
  const images = Array.isArray(m.images) ? m.images.filter(Boolean) : m.thumb ? [m.thumb] : [];
  const atMs = Date.parse(m.at) || 0;
  const profileName = m.fromId === "j" ? "You" : sender?.desktopTitle || sender?.name || MODEL_INFO[est.modelKey].name;
  const speakerName = messageSender(m, sender, look.chatOf?.(m.fromId), look.priv).name;
  return {
    id: `msg:${m.id}`,
    source: "message",
    at: m.at,
    atMs,
    fromId: m.fromId,
    speaker: speakerName,
    profileName,
    lead: m.fromId === "j" ? undefined : look.lanes?.get(taskCode.toLowerCase()),
    coordinator,
    modelKey: est.modelKey,
    modelName: est.modelName,
    effort: est.effort,
    status: m.fromId === "j" ? "live" : inferStatus(`${st.status ?? ""} ${m.text}`),
    title: m.fromId === "j" ? taskCode || "Note from You" : m.title && !look.priv ? speakerName : taskCode || speakerName,
    summary: m.fromId === "j" ? m.text : cleanStatusText(m.summary || m.text),
    rawText: m.text,
    fullReport: fullReportOf(m),
    reportMeta: reportMeta(m, sender),
    taskCode,
    stackKey: stack.key,
    stackKind: stack.kind,
    stackLabel: stack.label,
    replyTo: m.replyTo ? `msg:${m.replyTo}` : null,
    tokens: est.tokens,
    costUsd: est.usd,
    costMeasured: est.measured,
    relativeWeight: est.relativeWeight,
    contextPct: null,
    added,
    removed,
    files,
    tasks: [],
    code,
    docs,
    images,
    refs: Array.isArray(m.refs) ? m.refs : [],
    mentionsJ: mentionsJ(m),
    origins: originsOf(m, messagesById),
    originalMessage: m,
  };
}

export function paneToUnifiedItem(p: UnifiedPaneInput): UnifiedItem {
  const live = typeof p.live === "boolean" ? p.live : Boolean(p.live?.busy);
  const est = estimateTokenCost({
    id: p.id,
    fromId: p.code || p.id,
    model: p.model,
    effort: p.effort,
    text: `${p.name ?? ""} ${p.role ?? ""} ${p.area ?? ""}`,
    tokens: p.tokens,
    total: p.total,
    cost: p.cost,
    live,
    state: p.state,
    status: p.status,
  });
  const at = p.lastSeen || p.at || p.started || new Date().toISOString();
  const atMs = Date.parse(at) || 0;
  const coordinator = detectCoordinator(
    `${p.coordinator ?? ""} ${p.runBy ?? ""} ${p.code ?? ""} ${p.name ?? ""}`,
    p.coordinator || "Coordinator",
    seatHolder(p.runBy, p.coordinator),
  );
  const stack = detectStackGroup(p.code || p.id, `${p.name ?? ""} ${p.area ?? ""} ${p.role ?? ""}`, coordinator, p.wave, p.swarm);
  const tasks: UnifiedTask[] = (p.tasks ?? []).map((t) => ({
    title: String(t.title || t.words || "Task"),
    state:
      t.state === "completed" || t.done
        ? "completed"
        : t.state === "in_progress"
          ? "in_progress"
          : "pending",
  }));
  const code = [...(p.codeEntries ?? [])];
  const docs = [...(p.docs ?? [])];
  const doing = typeof p.live === "object" ? p.live?.doing : undefined;
  const summary = cleanStatusText(doing || p.statusLine || p.status || p.area || p.role || p.name || p.id);
  const displayLabel = p.desktopTitle?.trim() || p.name?.trim() || p.code || est.modelName;
  return {
    id: `pane:${p.id}`,
    source: "pane",
    at,
    atMs,
    fromId: p.id,
    speaker: displayLabel,
    coordinator,
    modelKey: est.modelKey,
    modelName: est.modelName,
    effort: est.effort,
    status: inferStatus(`${p.state ?? ""} ${p.status ?? ""} ${p.statusLine ?? ""}`, live),
    title: p.desktopTitle?.trim() || p.name?.trim() || p.code || p.id,
    summary,
    rawText: summary,
    fullReport: "",
    reportMeta: "",
    taskCode: p.code || "",
    stackKey: stack.key,
    stackKind: stack.kind,
    stackLabel: stack.label,
    replyTo: null,
    tokens: est.tokens,
    costUsd: est.usd,
    costMeasured: est.measured,
    relativeWeight: est.relativeWeight,
    contextPct: typeof p.contextPct === "number" && Number.isFinite(p.contextPct) ? Math.round(p.contextPct) : null,
    added: code.reduce((n, c) => n + (c.added ?? 0), 0),
    removed: code.reduce((n, c) => n + (c.removed ?? 0), 0),
    files: code.length,
    tasks,
    code,
    docs,
    images: [...(p.images ?? [])],
    refs: [],
    mentionsJ: false,
    origins: [],
  };
}

/** A live chat as a private screen may show it: code word, else model, for the chat and for its coordinator. */
export function privatePane(p: UnifiedPaneInput, chatOf: SenderLook["chatOf"] = () => undefined, profile?: ChatProfile): UnifiedPaneInput {
  return {
    ...p,
    name: privateName({ id: p.id, code: p.code, model: p.model }, chatOf(p.id)),
    desktopTitle: undefined,
    coordinator: p.coordinator || p.runBy ? privateName({ id: p.runBy ?? "", code: profile?.code, model: profile?.model }, chatOf(p.runBy), profile) : undefined,
  };
}

function withMask(real: UnifiedItem, shown: UnifiedItem, coordinator = shown.coordinator, lead?: LaneLead): UnifiedItem {
  const { speaker, title, summary, rawText, reportMeta, stackLabel } = shown;
  return { ...real, masked: { speaker, title, summary, rawText, reportMeta, stackLabel, coordinator, lead } };
}

/** The item as it is drawn: on a private screen its real names are gone from it. */
function asDrawn(it: UnifiedItem): UnifiedItem {
  if (!it.masked) return it;
  const { masked, profileName: _real, ...rest } = it;
  return { ...rest, ...masked };
}

const TURN_WINDOW_MS = 10 * 60_000;

function rollupStack(id: string, kind: StackKind, title: string, items: UnifiedItem[]): UnifiedStack {
  const sorted = [...items].sort((a, b) => a.atMs - b.atMs);
  const counts: UnifiedStack["counts"] = {
    total: sorted.length,
    running: 0,
    live: 0,
    review: 0,
    blocked: 0,
    warm: 0,
    idle: 0,
  };
  let tokens = 0;
  let costUsd = 0;
  let weightSum = 0;
  let weightCount = 0;
  let added = 0;
  let removed = 0;
  let files = 0;
  let docsCount = 0;
  let tasksDone = 0;
  let tasksTotal = 0;
  let imagesCount = 0;
  const pillMap = new Map<string, StackModelPill>();

  for (const it of sorted) {
    counts[it.status] += 1;
    tokens += it.tokens;
    costUsd += it.costUsd;
    if (it.relativeWeight > 0) {
      weightSum += it.relativeWeight;
      weightCount += 1;
    }
    added += it.added;
    removed += it.removed;
    files += it.files;
    docsCount += it.docs.length;
    tasksTotal += it.tasks.length;
    tasksDone += it.tasks.filter((t) => t.state === "completed").length;
    imagesCount += it.images.length;

    if (it.modelKey !== "j") {
      const pk = `${it.modelKey}:${it.effort}`;
      let pill = pillMap.get(pk);
      if (!pill) {
        const info = MODEL_INFO[it.modelKey];
        pill = {
          key: pk,
          modelKey: it.modelKey,
          modelName: info.name,
          icon: info.icon,
          color: info.color,
          effort: it.effort,
          count: 0,
          tokens: 0,
          costUsd: 0,
          relativeWeight: relativeCostWeight(it.modelKey, it.effort),
        };
        pillMap.set(pk, pill);
      }
      pill.count += 1;
      pill.tokens += it.tokens;
      pill.costUsd = Math.round((pill.costUsd + it.costUsd) * 10000) / 10000;
    }
  }

  const first = sorted[0]!;
  const last = sorted.at(-1)!;
  return {
    id,
    kind,
    title,
    coordinator: last.coordinator || first.coordinator || "Group",
    startedAt: first.at,
    latestAt: last.at,
    latestMs: last.atMs,
    counts,
    tokens,
    costUsd: Math.round(costUsd * 10000) / 10000,
    avgRelativeWeight: weightCount > 0 ? Math.round((weightSum / weightCount) * 100) / 100 : 0,
    added,
    removed,
    files,
    docsCount,
    tasksDone,
    tasksTotal,
    imagesCount,
    reportsCount: sorted.filter((it) => it.fullReport).length,
    mentionsJCount: sorted.filter((it) => it.mentionsJ).length,
    headline: sorted.findLast((it) => it.mentionsJ) ?? last,
    modelPills: [...pillMap.values()].sort((a, b) => b.count - a.count || b.tokens - a.tokens),
    items: sorted,
  };
}

/**
 * Stack messages + live chat panes into unified collapsible Swarms, Waves, Threads, and Coordinator Turns.
 */
export function buildUnifiedStacks(
  messages: readonly ChatMessage[],
  panes: readonly UnifiedPaneInput[],
  profiles: readonly ChatProfile[] = [],
  /** The whole feed when `messages` is a filtered part of it, so a reply still finds the note it answers. */
  feed: readonly ChatMessage[] = messages,
  look: SenderLook = {},
): UnifiedStack[] {
  const byId = new Map(profiles.map((p) => [p.id, p]));
  const feedById = new Map(feed.map((m) => [m.id, m]));
  /* A private screen groups by the real names and shows others, so switching it moves nothing. */
  const open: SenderLook = { ...look, priv: false }, chatOf = look.chatOf ?? (() => undefined);
  const hidden = look.priv ? new Map(shownProfiles([...profiles], chatOf, true).map((p) => [p.id, p])) : null;
  const waits = waitingOnJ(feed);
  const allItems: UnifiedItem[] = [
    ...messages.map((m) => {
      const real = messageToUnifiedItem(m, byId, feedById, open);
      if (!hidden) return real;
      const { lead } = real;
      return withMask(real, messageToUnifiedItem(m, hidden, feedById, look), undefined,
        lead && { id: lead.id, name: hidden.get(lead.id)?.name ?? privateName({ id: lead.id }, chatOf(lead.id)) });
    }),
    ...panes.map((p) => {
      const real = paneToUnifiedItem(p);
      if (!hidden) return real;
      const pane = privatePane(p, chatOf, hidden.get(p.runBy ?? ""));
      return withMask(real, paneToUnifiedItem(pane), pane.coordinator);
    }),
  ].sort((a, b) => a.atMs - b.atMs);

  for (const it of allItems) if (it.originalMessage && waits.has(it.originalMessage.id)) it.waitsOnJ = true;

  const byItemId = new Map(allItems.map((it) => [it.id, it]));
  const explicitBuckets = new Map<string, { kind: StackKind; label: string; items: UnifiedItem[] }>();
  const threadBuckets = new Map<string, UnifiedItem[]>();
  const loose: UnifiedItem[] = [];

  const rootIdOf = (it: UnifiedItem): string => {
    let cur = it;
    let hops = 0;
    while (cur.replyTo && byItemId.has(cur.replyTo) && hops++ < 32) {
      cur = byItemId.get(cur.replyTo)!;
    }
    return cur.id;
  };

  // Pre-scan which items actually have replies so standalone messages aren't forced into thread buckets
  const hasReplies = new Set<string>();
  for (const it of allItems) {
    if (it.replyTo && byItemId.has(it.replyTo)) hasReplies.add(rootIdOf(it));
  }

  for (const it of allItems) {
    if (it.stackKey) {
      let b = explicitBuckets.get(it.stackKey);
      if (!b) {
        b = { kind: it.stackKind, label: it.stackLabel || it.coordinator, items: [] };
        explicitBuckets.set(it.stackKey, b);
      }
      b.items.push(it);
      continue;
    }
    const rId = rootIdOf(it);
    if (hasReplies.has(rId)) {
      const list = threadBuckets.get(rId) ?? [];
      list.push(it);
      threadBuckets.set(rId, list);
      continue;
    }
    loose.push(it);
  }

  const stacks: UnifiedStack[] = [];

  for (const [key, b] of explicitBuckets) {
    stacks.push(rollupStack(key, b.items.length > 1 ? b.kind : b.kind, b.label, b.items));
  }
  for (const [rootId, items] of threadBuckets) {
    const root = items[0]!;
    stacks.push(rollupStack(`thread:${rootId}`, "thread", `Thread · ${root.title}`, items));
  }

  // Group consecutive loose items from the same coordinator within TURN_WINDOW_MS into a Turn stack
  const turnRuns: UnifiedItem[][] = [];
  for (const it of loose) {
    const prev = turnRuns.at(-1);
    const prevLast = prev?.at(-1);
    const sameCoord =
      prevLast &&
      it.fromId !== "j" &&
      prevLast.fromId !== "j" &&
      prevLast.coordinator === it.coordinator &&
      Math.abs(it.atMs - prevLast.atMs) <= TURN_WINDOW_MS;
    if (sameCoord) {
      prev!.push(it);
    } else {
      turnRuns.push([it]);
    }
  }
  for (const run of turnRuns) {
    const first = run[0]!;
    if (run.length > 1) {
      stacks.push(rollupStack(`turn:${first.id}`, "turn", `${first.coordinator} · Turn (${run.length})`, run));
    } else {
      stacks.push(rollupStack(`single:${first.id}`, "single", first.title, run));
    }
  }

  return stacks.sort((a, b) => a.latestMs - b.latestMs);
}

/* ── Coordinators on top, their waves inside ──────────────────────────────
   J, 23 Dec 2026: "just have the coordinators as the groups and each has their waves that are active and completed collapsed one". */

export type CoordinatorGroup = {
  /** "C130"; a name when no code is known for it; "group" for what names nobody. */
  key: string;
  /** "Neon Torch (C130)", "Opus C129". */
  label: string;
  icon: string;
  /** When the whole feed last spoke. */
  newestMs: number;
  /** Waves and swarms with something working, in review, blocked or waiting on J. */
  active: UnifiedStack[];
  /** Waves, swarms and single lanes with nothing left to do, or quiet for QUIET_MS. */
  completed: UnifiedStack[];
  completedRollup: UnifiedStack | null;
  /** Threads, turns and single messages that belong to no wave and are no finished lane. */
  loose: UnifiedStack[];
  /** Everything above added up. */
  rollup: UnifiedStack;
};

/** Names for a code whose own "Neon Torch (C130)" line has scrolled out of the feed. */
const COORD_NAMES: Record<string, string> = {
  C96: "Astra", C97: "Fable", C117: "Gale", C118: "Hawk", C120: "Jet", C121: "Kite", C122: "Lynx", C123: "Mist",
  C124: "Nova", C125: "Onyx", C126: "Pulse", C127: "Quake", C128: "Ridge", C129: "Opus", C130: "Torch",
};
const SHARED = "group";
const codeNumber = (key: string) => (/^C\d+$/.test(key) ? Number(key.slice(1)) : -1);

function coordinatorNames(items: readonly UnifiedItem[]): Map<string, string> {
  const names = new Map(Object.entries(COORD_NAMES));
  const learn = (code: string, name: string) => { if (!names.has(code)) names.set(code, name); };
  for (const it of items) {
    const text = `${it.speaker} ${it.profileName ?? ""} ${it.rawText}`;
    for (const m of text.matchAll(/\bNeon\s+([A-Z][a-z]+)\s*\((C\d{2,3})\b/g)) learn(m[2]!, m[1]!);
    for (const m of text.matchAll(/\b(C\d{2,3})\s+Neon\s+([A-Z][a-z]+)\b/g)) learn(m[1]!, m[2]!);
    for (const m of text.matchAll(/\bOpus\s+(C\d{2,3})\b/g)) learn(m[1]!, "Opus");
  }
  return names;
}

function coordinatorLook(
  key: string,
  names: ReadonlyMap<string, string>,
  desktopByCode?: ReadonlyMap<string, { title: string; icon?: string }>,
): { label: string; icon: string } {
  if (key === SHARED) return { label: "Everyone else", icon: "💬" };
  const dt = desktopByCode?.get(key.toUpperCase());
  if (dt?.title) {
    return { label: dt.title, icon: hasLeadingIcon(dt.title) ? "" : (dt.icon || "⚡") };
  }
  const name = names.get(key);
  if (!name) return { label: key, icon: "⚡" };
  if (name === "Opus") return { label: `Opus ${key}`, icon: "🟡" };
  if (name === "Astra" || name === "Fable") return { label: `${name} (${key})`, icon: MODEL_INFO[name === "Astra" ? "astra" : "fable"].icon };
  return { label: `Neon ${name} (${key})`, icon: "⚡" };
}

const LANE_CODE = /(?:^|[^a-z0-9]|neon)c(\d{2,3})(?=[_-][a-z0-9]|$)/i;
const LANE_WAVE = /(?:^|[^a-z0-9]|neon)c\d{2,3}[_-](?:w|wave)(\d+)(?!\d)/i;

/** The coordinator that runs a lane: its id and its name. */
export type LaneLead = { id: string; name: string };
/** Every lane's coordinator by the lane's code (and by "neon:CODE", which outlives a rename). `nameOf`: what J calls that coordinator. */
export function laneLeads(
  coordinators: readonly ({ id?: string; name?: string; desktopTitle?: string; chats?: readonly ({ id?: string; code?: string; runBy?: string | null } | null)[] } | null)[],
  nameOf: (id: string) => string = () => "",
): Map<string, LaneLead> {
  const names = new Map(coordinators.flatMap((c) => (c?.id ? [[c.id, c.desktopTitle || c.name || ""] as const] : [])));
  const out = new Map<string, LaneLead>();
  for (const c of coordinators) for (const x of c?.chats ?? []) {
    const id = x?.runBy || c?.id;
    if (!x || !id || x.id === id) continue;
    const lead = { id, name: nameOf(id) || names.get(id) || "" };
    for (const code of [x.code, /^neon:(.+)$/i.exec(x.id ?? "")?.[1]]) {
      const key = code?.trim().toLowerCase();
      if (key && !out.has(key)) out.set(key, lead);
    }
  }
  return out;
}

const nameCode = (s: string, codeByName: ReadonlyMap<string, string>) => {
  const m = /^(?:Neon\s+([A-Z][a-z]+)|Opus\s+(C\d{2,3}))\b/.exec(s);
  return m ? m[2] ?? codeByName.get(m[1]!) : undefined;
};
/** The group a coordinator's own name stands for: its code, else the name. */
const groupOfName = (name: string, codeByName: ReadonlyMap<string, string>) => /\bC\d{2,3}\b/.exec(name)?.[0] ?? nameCode(name, codeByName) ?? name;
/** "Atlas" → the group of the profile called "⚡ Neon Atlas"; a name two profiles carry says nothing. */
function groupsByNick(profiles: readonly ChatProfile[], codeByName: ReadonlyMap<string, string>): Map<string, string> {
  const out = new Map<string, string>();
  for (const p of profiles) {
    const title = seatHolder(p.id, p.desktopTitle, p.name) || p.desktopTitle?.trim() || p.name?.trim() || "", nick = /^[^\p{L}]*Neon\s+([A-Z][a-z]+)\b/u.exec(title)?.[1];
    if (!nick) continue;
    const code = p.code?.trim().toUpperCase() ?? "", group = !SEAT.test(p.id) && /^C\d{2,3}$/.test(code) ? code : groupOfName(title, codeByName);
    out.set(nick, out.has(nick) && out.get(nick) !== group ? "" : group);
  }
  return out;
}

/** The group of the coordinator that runs a lane; "" when its name says nobody. */
function groupOfLead(lead: LaneLead, codeByName: ReadonlyMap<string, string>): string {
  const name = detectCoordinator(`${lead.name} ${lead.id}`, lead.name, seatHolder(lead.id, lead.name));
  return name === "Group" ? "" : groupOfName(name, codeByName);
}

type Owners = { codeByName: ReadonlyMap<string, string>; byNick: ReadonlyMap<string, string> };
/** Whose an item is: a seat's holder for what the seat says; else who says so itself, then its lane, then its sender, then who runs
 * the lane it is about. A code it only mentions comes last. */
function ownerOf(it: UnifiedItem, stackCode: string, { codeByName, byNick }: Owners): string {
  const byName = (s: string) => nameCode(s, codeByName);
  if (SEAT.test(it.fromId)) return groupOfName(it.coordinator, codeByName);
  const said = it.rawText.replace(/^\s*@[^—:>]*(?:—|:|->)\s*/, "");
  const self = it.source === "message" && it.fromId !== "j" ? /^[^\p{L}@]*(?:Neon\s+\p{L}+\s*\((C\d{2,3})\b|(?:Neon\s+|Opus\s+)?(C\d{2,3})\b)/u.exec(said) : null;
  if (self) return (self[1] ?? self[2])!;
  const lane = LANE_CODE.exec(it.taskCode) ?? LANE_CODE.exec(it.id.replace(/^\w+:/, "")) ?? LANE_CODE.exec(it.fromId);
  if (lane) return `C${lane[1]}`;
  const known = it.profileName ?? it.speaker;
  const sender = byName(it.source === "message" ? known : it.coordinator);
  if (sender) return sender;
  const { lead } = it;
  const led = lead ? groupOfLead(lead, codeByName) : "";
  if (led) return led;
  if (stackCode) return stackCode;
  const code = /\bC\d{2,3}\b/.exec(it.coordinator)?.[0];
  if (code) return code;
  const nick = byNick.get(/^Neon\s+([A-Z][a-z]+)$/.exec(it.coordinator)?.[1] ?? "");
  if (nick) return nick;
  return !it.coordinator || /^(?:Group|Coordinator)$/.test(it.coordinator) || it.coordinator === known ? SHARED : it.coordinator;
}

/** "C124 W3 Wave" and "C124 Nova · Wave 3" are both "Wave 3" once they stand under their coordinator. */
export function waveTitleInGroup(title: string): string {
  const bare = title.replace(/^(?:(?:Neon\s+[A-Z][a-z]+\s*(?:\(C\d{2,3}\))?|(?:Opus\s+)?C\d{2,3}(?:\s+(?!(?:Wave|CPANEL)\b(?!\s*·))[A-Z][a-z]+)?|Group)(?:\s*[·:—-]\s*|\s+))(?=\S)/, "");
  const short = /^W(?:AVE)?\s*(\d+)(?:\s+Wave)?$/i.exec(bare);
  if (short) return `Wave ${short[1]}`;
  if (/^CPANEL(?: Wave)?$/i.test(bare)) return "C-Panel wave";
  return bare ? bare[0]!.toUpperCase() + bare.slice(1) : title;
}

const FINISHED = /\b(?:done|completed?|shipped|merged|pushed(?: \w+)? live|retir(?:ed|ing))\b/i;
const NOT_FINISHED = /\b(?:not|isn't|never|nearly|almost)\s+(?:yet\s+)?(?:done|completed?|shipped|merged)\b/i;
const BEGUN = /\b(?:begun|started|starting|launched|launching|in progress|still running)\b/i;

function itemNeedsWork(it: UnifiedItem): boolean {
  const isOpen = (s: ItemStatus) => s === "running" || s === "review" || s === "blocked";
  const open = isOpen(it.status);
  /* A chat's own state, or one sent with the message, is a fact; the rest is guessed from its words. */
  if (it.source === "pane") return open;
  const told = inferStatus(it.originalMessage?.stats?.status ?? "");
  /* The relay puts a lane's state on the message itself; its "review" only says the run ended, so the words decide there. */
  const relayed = (it.originalMessage as { status?: unknown } | undefined)?.status;
  if (told === "idle" && typeof relayed === "string" && /^(?:running|working|blocked|failed)$/i.test(relayed)) return true;
  if (told !== "idle") return isOpen(told);
  const start = it.rawText.slice(0, 200);
  if (BEGUN.test(start) && it.status !== "live") return true;
  return open && !(FINISHED.test(start) && !NOT_FINISHED.test(start));
}

/** A message this much older than the feed's newest no longer says what goes on now. */
export const QUIET_MS = 2 * 60 * 60_000;

/**
 * Something in it still works, waits or is stuck. Only the last word of each lane counts, a chat's own state
 * beats its messages, and a message from hours before the feed's newest (`newestMs`) counts no more.
 */
export function stackIsActive(stack: Pick<UnifiedStack, "items">, newestMs = 0): boolean {
  const last = new Map<string, UnifiedItem>();
  for (const it of stack.items) {
    if (it.fromId === "j") continue;
    const lane = it.taskCode || it.fromId;
    if (last.get(lane)?.source === "pane" && it.source === "message") continue;
    last.set(lane, it);
  }
  return [...last.values()].some((it) => (it.source === "pane" || newestMs - it.atMs <= QUIET_MS) && itemNeedsWork(it));
}

export const stackWaitsOnJ = (s: Pick<UnifiedStack, "items">) => s.items.some((it) => it.waitsOnJ);
/** Cards that only say how a lane ended: every word in them but J's own is a lane's, and none still works or waits. */
export function isFinishedLane(stack: Pick<UnifiedStack, "items">, newestMs = 0): boolean {
  const said = stack.items.filter((it) => it.fromId !== "j");
  return said.length > 0 && said.every((it) => (it.source === "pane" ? !!it.taskCode && it.status === "live" : !!it.originalMessage?.task))
    && !stackWaitsOnJ(stack) && !stackIsActive(stack, newestMs);
}

function coordinatorGroup(key: string, look: { label: string; icon: string }, stacks: readonly UnifiedStack[], newestMs: number): CoordinatorGroup {
  const byTime = [...stacks].sort((a, b) => a.latestMs - b.latestMs);
  const waves = byTime.filter((s) => s.kind === "wave" || s.kind === "swarm");
  const active = waves.filter((s) => stackIsActive(s, newestMs) || stackWaitsOnJ(s));
  const completed = byTime.filter((s) => (waves.includes(s) ? !active.includes(s) : isFinishedLane(s, newestMs)));
  const sum = (id: string, title: string, of: readonly UnifiedStack[]) => rollupStack(id, "wave", title, of.flatMap((s) => s.items));
  return {
    key, ...look, newestMs, active, completed,
    completedRollup: completed.length ? sum(`completed:${key}`, `Completed (${completed.length})`, completed) : null,
    loose: byTime.filter((s) => !waves.includes(s) && !completed.includes(s)),
    rollup: sum(`coord:${key}`, look.label, byTime),
  };
}

/** The same group with only the stacks that pass; null when none do. */
export function filterCoordinatorGroup(g: CoordinatorGroup, keep: (s: UnifiedStack) => boolean): CoordinatorGroup | null {
  const all = [...g.completed, ...g.active, ...g.loose], kept = all.filter(keep);
  return kept.length === all.length ? g : kept.length ? coordinatorGroup(g.key, { label: g.label, icon: g.icon }, kept, g.newestMs) : null;
}

/** A stack without its chats' real names; its place and its id stay. */
function privateStack(s: UnifiedStack): UnifiedStack {
  const items = s.items.map(asDrawn), first = items[0]!;
  const isWave = s.kind === "wave" || s.kind === "swarm", plain = /^(?:Wave \d+|C-Panel wave)$/;
  const said = isWave && !plain.test(s.title) ? items.map((it) => waveTitleInGroup(it.stackLabel)).find((t) => t && !items.some((it) => t === it.coordinator)) : "";
  const title = s.kind === "single" ? first.title
    : s.kind === "thread" ? `Thread · ${first.title}`
    : isWave && !plain.test(s.title) ? said || (s.kind === "swarm" ? "Swarm" : "Wave") : s.title;
  return rollupStack(s.id, s.kind, title, items);
}

/** What a private screen calls each group: a code by the names the messages themselves say, any other by its coordinator's private name. */
function privateLooks(byOwner: ReadonlyMap<string, readonly UnifiedStack[]>, codeByName: ReadonlyMap<string, string>) {
  const names = coordinatorNames([...byOwner.values()].flatMap((l) => l.flatMap((s) => s.items.map(asDrawn))));
  return (key: string): { label: string; icon: string } => {
    if (key === SHARED || /^C\d{2,3}$/.test(key)) return coordinatorLook(key, names);
    const items = (byOwner.get(key) ?? []).flatMap((s) => s.items);
    const known = items.map((it) => {
      const { masked, lead } = it;
      return masked?.lead && lead && groupOfLead(lead, codeByName) === key ? masked.lead.name : masked?.coordinator ?? "";
    }).find((n) => n && !/^(?:Group|Coordinator)$/.test(n));
    return { label: known ?? "Coordinator", icon: "⚡" };
  };
}

/**
 * One group per coordinator, the newest last, each with its waves. A stack that mixes coordinators is split,
 * and two stacks for one wave ("C124_W3" and "Wave 3") become one, so nothing is lost or shown twice.
 */
export function groupStacksByCoordinator(
  stacks: readonly UnifiedStack[],
  profiles: readonly ChatProfile[] = [],
): CoordinatorGroup[] {
  const names = coordinatorNames(stacks.flatMap((s) => s.items));
  const desktopByCode = new Map<string, { title: string; icon?: string }>();
  for (const p of profiles) {
    const dt = p.desktopTitle?.trim();
    if (!dt) continue;
    const keys = [
      p.code?.trim().toUpperCase(),
      p.id?.trim().toUpperCase(),
      dt.toUpperCase(),
    ].filter((k): k is string => !!k);
    for (const k of keys) if (!desktopByCode.has(k)) desktopByCode.set(k, { title: dt, icon: p.icon });
  }
  const newestMs = stacks.reduce((n, s) => s.items.reduce((k, it) => (it.source === "message" ? Math.max(k, it.atMs) : k), n), 0);
  const codeByName = new Map([...names].filter(([, n]) => n !== "Opus").map(([c, n]) => [n, c]));
  const owners: Owners = { codeByName, byNick: groupsByNick(profiles, codeByName) };
  type Bucket = { owner: string; id: string; kind: StackKind; title: string; items: UnifiedItem[] };
  const buckets = new Map<string, Bucket>();
  for (const s of stacks) {
    const isWave = s.kind === "wave" || s.kind === "swarm";
    const digits = isWave ? /^(?:wave|swarm):c(\d{2,3})(?!\d)/i.exec(s.id)?.[1] : undefined;
    const stackCode = digits ? `C${digits}` : "";
    const root = s.kind === "thread" ? s.items.map((it) => ownerOf(it, "", owners)).find((o, i) => o !== SHARED && s.items[i]!.fromId !== "j") : undefined;
    for (const it of s.items) {
      const owner = s.kind === "thread" ? root ?? ownerOf(s.items[0]!, "", owners) : ownerOf(it, stackCode, owners);
      /* A word about somebody else's wave is not a wave of the one who says it. */
      const inWave = isWave && (!stackCode || stackCode === owner);
      const title = inWave ? waveTitleInGroup(s.title.startsWith(`${it.coordinator} · `) ? s.title.slice(it.coordinator.length + 3) : s.title) : "";
      const wave = s.kind === "thread" || s.kind === "swarm" ? undefined
        : inWave ? /^Wave (\d+)$/.exec(title)?.[1]
        : isWave ? undefined
        : (LANE_WAVE.exec(it.taskCode) ?? LANE_WAVE.exec(it.id.replace(/^\w+:/, "")))?.[1];
      const next: Omit<Bucket, "items"> = wave ? { owner, id: `wave:${owner}:w${Number(wave)}`, kind: "wave", title: `Wave ${Number(wave)}` }
        : inWave ? { owner, id: `${s.id}@${owner}`, kind: s.kind, title }
        /* A finished lane folds even when it spoke in the same minutes as a note or a lane that still runs. */
        : { owner, id: `${s.id}@${owner}${s.kind === "turn" && isFinishedLane({ items: [it] }, newestMs) ? ":done" : ""}`, kind: isWave ? "turn" : s.kind, title: s.title };
      const b = buckets.get(next.id);
      if (b) b.items.push(it);
      else buckets.set(next.id, { ...next, items: [it] });
    }
  }
  const byOwner = new Map<string, UnifiedStack[]>();
  for (const b of buckets.values()) {
    const one = b.kind === "turn" && b.items.length === 1;
    const title = one ? b.items[0]!.title : b.kind === "turn" ? `Turn (${b.items.length})` : b.title;
    const list = byOwner.get(b.owner) ?? [];
    list.push(rollupStack(b.id, one ? "single" : b.kind, title, b.items));
    byOwner.set(b.owner, list);
  }
  const isPrivate = stacks.some((s) => s.items.some((it) => it.masked));
  const lookOf = isPrivate ? privateLooks(byOwner, codeByName) : (key: string) => coordinatorLook(key, names, desktopByCode);
  return [...byOwner].map(([key, list]) => coordinatorGroup(key, lookOf(key), isPrivate ? list.map(privateStack) : list, newestMs))
    .sort((a, b) => a.rollup.latestMs - b.rollup.latestMs || codeNumber(a.key) - codeNumber(b.key));
}

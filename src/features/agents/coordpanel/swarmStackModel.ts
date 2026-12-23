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
  /** What J asked for that this answers. */
  origins: Origin[];
  originalMessage?: ChatMessage;
};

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

export function detectCoordinator(text: string, fallback = ""): string {
  const hay = `${text || ""} ${fallback || ""}`;
  /* "Neon Pulse (C126) …" names itself; any other code in the line may be somebody it only mentions. */
  const self = /^[^\p{L}]*(?:@J\s+)?Neon\s+([A-Z][a-z]+)\s*\((C\d{2,3})\b/u.exec(hay);
  if (self) return `${self[2]} ${self[1]}`;
  const m = /\b(C\d{2,3})(?:\s+(?:Neon\s+)?([A-Z][a-z]+))?\b/.exec(hay);
  if (m) return m[2] ? `${m[1]} ${m[2]}` : m[1]!;
  const named = /\bNeon\s+(Jet|Kite|Lynx|Mist|Nova|Onyx|Atlas|Blaze)\b/i.exec(hay);
  if (named) return `Neon ${named[1]}`;
  if (/\bantigravity-neon-1\b/i.test(hay)) return "C120 Jet";
  if (/\bantigravity-neon-2\b/i.test(hay)) return "C121 Kite";
  if (/\bantigravity-neon-3\b/i.test(hay)) return "C122 Lynx";
  if (/\bantigravity-neon-4\b/i.test(hay)) return "C123 Mist";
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

export function messageToUnifiedItem(
  m: ChatMessage,
  byId: Map<string, ChatProfile> = new Map(),
  messagesById?: ReadonlyMap<string, ChatMessage>,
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
  const coordinator = detectCoordinator(`${dropRollCall(m.text)} ${taskCode} ${m.fromId} ${sender?.code ?? ""}`, sender?.name ?? "");
  const stack = detectStackGroup(taskCode, m.text, coordinator);
  const st = m.stats ?? {};
  const added = st.added ?? code.reduce((n, c) => n + (c.added ?? 0), 0);
  const removed = st.removed ?? code.reduce((n, c) => n + (c.removed ?? 0), 0);
  const files = st.files ?? code.length;
  const images = Array.isArray(m.images) ? m.images.filter(Boolean) : m.thumb ? [m.thumb] : [];
  const atMs = Date.parse(m.at) || 0;
  return {
    id: `msg:${m.id}`,
    source: "message",
    at: m.at,
    atMs,
    fromId: m.fromId,
    speaker: m.fromId === "j" ? "You" : sender?.name || MODEL_INFO[est.modelKey].name,
    coordinator,
    modelKey: est.modelKey,
    modelName: est.modelName,
    effort: est.effort,
    status: m.fromId === "j" ? "live" : inferStatus(`${st.status ?? ""} ${m.text}`),
    title: taskCode || (m.fromId === "j" ? "Note from You" : sender?.name || est.modelName),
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
  return {
    id: `pane:${p.id}`,
    source: "pane",
    at,
    atMs,
    fromId: p.id,
    speaker: p.name || p.code || est.modelName,
    coordinator,
    modelKey: est.modelKey,
    modelName: est.modelName,
    effort: est.effort,
    status: inferStatus(`${p.state ?? ""} ${p.status ?? ""} ${p.statusLine ?? ""}`, live),
    title: p.code || p.name || p.id,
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
): UnifiedStack[] {
  const byId = new Map(profiles.map((p) => [p.id, p]));
  const feedById = new Map(feed.map((m) => [m.id, m]));
  const allItems: UnifiedItem[] = [
    ...messages.map((m) => messageToUnifiedItem(m, byId, feedById)),
    ...panes.map((p) => paneToUnifiedItem(p)),
  ].sort((a, b) => a.atMs - b.atMs);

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

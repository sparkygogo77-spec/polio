"use client";
/**
 * 📊 PANEL96 (J, note 2388, 17 Dec 2026 20:40), the one task line at the top of the C-Panel. It takes the place of four
 * boxes he picked on the board: the Manager head block "Latest" (AgentsManager.tsx), "No task list yet" (HeadTasks.tsx),
 * "Its background work" (WorkBox.tsx) and the "Coordinator work log" (WorkLog.tsx): "all of these should be one dynamic
 * status line interface if the lines roll make it obvious by color which model is doing it … i need some more looks for
 * the box than this … and i need the most frequent updates and thinking you can get me and running commands".
 *
 * Every agent once, in its own colour and emoji, with an icon for its phase (queued, saved, active, waiting, testing,
 * returned, open), its live step while a turn runs (thinking, reading, running a command), its tokens, and RELAY96's
 * directions to it (saved, read, acknowledged, tested). Three looks, one press each, kept in this browser:
 *   compact   one rolling line, a dot per agent under it; the line's colour bar is the agent speaking.
 *   expanded  every live coordinator with its own lanes: running, needs a look, finished (folded); a press opens the lane.
 *   timeline  a lane per agent across the last half hour or more, a mark per Work line; a mark opens its words.
 * The coordinator's task list and background work (HeadTasks) stand under it, in the same box.
 * Rules (no React): lineRules.ts.
 */
import * as React from "react";
import {
  Activity, AlertTriangle, Brain, CircleStop, ClipboardCheck, Check, ChevronDown, ChevronRight, Clock, Coins, Eye, FlaskConical, GanttChart, Hourglass,
  Inbox, PackageCheck, Pause, Play, Rows3, Save, StretchHorizontal, Terminal,
} from "lucide-react";
import { rowId, type LaneChat } from "../lanes";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { nowOf, elapsed, type LiveChat } from "../replies/coordLive";
import { useLive } from "../feed";
import { rankColours } from "../manager";
import { openUsage } from "@/features/usage/UsageStrip";
import { loadOpen, setOpen as setPeek, usePeekOpen } from "../coordpanel/peek/store";
import {
  ASK_OPUS_ON, LOOKS, LOOK_KEY, LOOK_WORD, nextLane, paneKey, cleanStatus, hasCommit, PHASE_WORD, STEER_WORD, heardAt, isRunQuiet, isRunningLine, isZombie, keepAgent, lineAgents, lineWords, lookOf, modelWords, parseWork, rollAt, span,
  tally, ticks, tokWords, xAt, groupLanes, jobWords, modelChip, plainLast, shownAs, verdictOf, type LaneGroup, type AgentIn, type Direction, type LineAgent as BaseAgent, type Look, type Phase, type SteerMark, type WorkEvent,
} from "./lineRules";

const PaneTools = React.lazy(() => import("./AskOpus"));

type Task = { title: string; done: boolean };
type WorkFields = { tasks?: unknown; status?: string; statusLine?: string; toolStatus?: string; committed?: boolean; started?: string; lastSeen?: string };
type LineAgent = BaseAgent & { tasks?: Task[]; toolStatus?: string; status?: string };

function normalizeTasks(raw: unknown): Task[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap(item => {
    const text = item?.title ?? item?.content;
    const title = typeof text === "string" ? text.trim() : "";
    return title ? [{ title, done: item.done === true || item.status === "completed" || item.status === "done" }] : [];
  });
}

// readFeed omits per-chat tasks and status. Share one raw read across cards
// whenever the feed changes, using the same source as the board.
const workReads = new WeakMap<object, Promise<Map<string, WorkFields>>>();
function useWorkFields() {
  const feed = useLive(s => s.lanes.feed);
  const base = useLive(s => s.lanes.base);
  const [fields, setFields] = React.useState(new Map<string, WorkFields>());
  React.useEffect(() => {
    if (!feed) return;
    let active = true;
    let read = workReads.get(feed);
    if (!read) {
      read = fetch(base.replace(/\/file$/, ""), { cache: "no-store", signal: AbortSignal.timeout(10_000) }).then(async r => {
        if (!r.ok) throw new Error("Lanes unavailable");
        const { feed: raw } = await r.json();
        const result = new Map<string, WorkFields>();
        for (const coord of raw?.coordinators ?? []) {
          if (coord?.id && (coord.lastSeen || coord.statusLine)) result.set(coord.id, { lastSeen: coord.lastSeen, statusLine: coord.statusLine, toolStatus: coord.toolStatus });
          for (const x of coord?.chats ?? []) {
            if (x && (x.tasks || x.status || x.statusLine || x.toolStatus || x.started || x.committed)) {
              const { tasks, status, statusLine, toolStatus, started, committed } = x;
              result.set(rowId(x), { tasks, status, statusLine, toolStatus, started, committed });
            }
          }
        }
        return result;
      });
      workReads.set(feed, read);
    }
    void read.then(rows => { if (active) setFields(rows); }, () => workReads.delete(feed));
    return () => { active = false; };
  }, [feed, base]);
  return fields;
}

type Scrub = (s: string) => string;
const SOFT = "#b9c4d2", INK = "#effaff", EDGE = "rgba(255,255,255,.14)";
export const PHASE_INK: Record<Phase, string> = { active: "#96dcff", test: "#ffdc8a", waiting: "#b9b3c6", open: "#ffac9a", queued: "#c9a2ff", saved: "#a9b6c8", returned: "#8df4b8", stopped: "#ff7d8a", check: "#ffc861" };
const PHASE_ICON: Record<Phase, React.ComponentType<{ style?: React.CSSProperties; "aria-hidden"?: boolean }>> = {
  active: Play, test: FlaskConical, waiting: Hourglass, open: AlertTriangle, queued: Clock, saved: Save, returned: PackageCheck, stopped: CircleStop, check: ClipboardCheck,
};
const STEER_ICON: Record<SteerMark, React.ComponentType<{ style?: React.CSSProperties; "aria-hidden"?: boolean }>> = { saved: Inbox, read: Eye, acknowledged: Check, tested: FlaskConical };
const LOOK_ICON: Record<Look, React.ComponentType<{ style?: React.CSSProperties; "aria-hidden"?: boolean }>> = { compact: StretchHorizontal, expanded: Rows3, timeline: GanttChart };
const I = (n = 12): React.CSSProperties => ({ width: n, height: n, flex: "none" });
const cut: React.CSSProperties = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
const bare: React.CSSProperties = { border: 0, background: "transparent", color: "inherit", font: "inherit", cursor: "pointer", textAlign: "left", padding: 0 };

/** A colour for an agent the panel has none for: steady per code. */
function hueOf(code: string): string {
  let h = 0;
  for (const c of code) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h} 85% 68%)`;
}
const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** The look he picked last, in this browser; a change never touches anything else on the page. `keep` false: for now only, his pick stays saved. */
function useLook(): [Look, (l: Look, keep?: boolean) => void] {
  const [look, set] = React.useState<Look>("compact");
  React.useEffect(() => { try { set(lookOf(localStorage.getItem(LOOK_KEY))); } catch { /* private mode */ } }, []);
  return [look, React.useCallback((l: Look, keep = true) => { set(l); if (keep) try { localStorage.setItem(LOOK_KEY, l); } catch { /* private mode */ } }, [])];
}

/** One tick a second while the line is on the page: the roll, the timers and the live steps move with it. */
function useNow(): number {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { const t = window.setInterval(() => { if (!document.hidden) setNow(Date.now()); }, 1000); return () => window.clearInterval(t); }, []);
  return now;
}

/** RELAY96's directions: from the lanes feed when the Helper passes them, or a test's own (window.__taskline.seed). */
const useDirSeed = (() => { let seeded: Direction[] | null = null; const subs = new Set<() => void>(); return () => {
  const [, bump] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => {
    subs.add(bump);
    (window as unknown as { __taskline?: unknown }).__taskline = { seed: (d: Direction[]) => { seeded = d; subs.forEach((f) => f()); } };
    return () => { subs.delete(bump); };
  }, []);
  return seeded;
}; })();

type TaskLineProps = {
  coord: LaneChat; chats: readonly LaneChat[]; tones: ReadonlyMap<string, string>; coordTone: string; scrub: Scrub;
  /** A private screen: chats go by their code, never by their title. */
  priv?: boolean;
  /** What a chat is called, without its icon (the panel gives `askerWords`); its code when this is not given. */
  nameOf?: (x: LaneChat, priv: boolean) => string;
  /** The coordinator's task list and background work (HeadTasks), in the same box under the line. */
  children?: React.ReactNode;
};
/** 📏 C117: the work key in the head folds the whole line away (it is that key's box; folded, it used to stay). */
export function TaskLine(p: TaskLineProps) {
  React.useEffect(() => loadOpen(), []);
  const folded = usePeekOpen((s) => s.work.coordinator === false);
  return folded ? null : <TaskLineOpen {...p} />;
}
function TaskLineOpen({ coord, chats, tones, coordTone, scrub, priv = false, nameOf, children }: TaskLineProps) {
  useTokensLive();
  const fields = useWorkFields();
  const byId = useTokenStore((s) => s.byId);
  const read = useTokenStore((s) => s.read);
  const [look, setLook] = useLook();
  const now = useNow();
  const fromFeed = useLive((s) => (s.lanes.feed as unknown as { directions?: Direction[] } | null)?.directions);
  const seats = useLive((s) => s.lanes.feed?.coordinators);
  const seeded = useDirSeed();
  const dirs = seeded ?? fromFeed;
  const events = React.useMemo(() => parseWork(coord.history), [coord.history]);
  const agents = React.useMemo(() => {
    const codes = new Set(events.map((e) => e.code.toUpperCase()));
    const listed = [coord, ...chats.filter((x) => x.id !== coord.id && keepAgent(x, codes, coord.id, now, { busy: !!nowOf(byId[x.id], now)?.busy, tokens: byId[x.id]?.total }))];
    /* Every live coordinator, also one the panel has no column for (a Neon one whose lanes list holds an older coordinator). */
    for (const c of seats ?? []) if (!c.retired && !listed.some((x) => x.id === c.id)) listed.push({ id: c.id, name: c.name, lane: c.id, state: "work", sentAt: null, lastSeen: "", history: [], helper: false, kind: "coordinator", code: "NEON", emoji: "⚡", colour: c.colour });
    const ins: (AgentIn & Pick<LineAgent, "tasks" | "toolStatus" | "status">)[] = listed.map((x) => {
      const t = byId[x.id], isCoord = x.id === coord.id || x.kind === "coordinator";
      const lane = x as LaneChat & WorkFields;
      const token = t as (LiveChat & WorkFields) | undefined;
      const live = nowOf(token, now);
      const raw = fields.get(x.id);
      const step = token?.steps.at(-1);
      const tool = live?.busy && step?.kind === "tool" && step.at >= live.since ? step.what : undefined;
      const lastAt = heardAt(x);
      /* 🧟 C128: a "Running …" nobody has touched since is not what it does now */
      const fresh = (v: string | undefined) => (isRunningLine(v) && isRunQuiet({ busy: !!live?.busy, lastAt, state: isCoord ? undefined : x.state }, now) ? undefined : v);
      const status = fresh(cleanStatus(lane.status || raw?.status || token?.status || raw?.statusLine));
      const committed = raw?.committed || hasCommit(x.report) || x.history?.some(h => !("public" in h && h.public === false) && hasCommit(h.text));
      const toolStatus = fresh(token?.toolStatus || lane.toolStatus || raw?.toolStatus ||
        token?.statusLine || lane.statusLine || raw?.statusLine);
      return {
        id: x.id, code: x.code || x.name, shown: nameOf?.(x, priv), label: x.name, emoji: (x.emoji ?? "").trim(), colour: x.id === coord.id ? coordTone : tones.get(x.id) ?? (isCoord && x.colour ? (x.colour === "cyan" ? "#5fe8ff" : rankColours(0, x.colour).inner) : ""),
        kind: isCoord ? "coordinator" : "lane", pending: x.id.startsWith("pending:"), model: x.model, effort: x.effort,
        busy: !!live?.busy, doing: live?.busy ? live.doing : undefined, since: live?.since, tokens: t?.total, out: t?.out,
        tasks: normalizeTasks(lane.tasks ?? token?.tasks ?? raw?.tasks ?? live?.plan?.items),
        toolStatus: cleanStatus(toolStatus || (tool !== live?.doing ? tool : undefined)), status, committed,
        state: isCoord ? undefined : x.state, title: x.title, runBy: x.runBy,
        seen: Date.parse(x.lastSeen || raw?.lastSeen || "") || undefined, started: Date.parse(raw?.started ?? "") || undefined,
        last: cleanStatus(x.last) || cleanStatus(x.report) || (committed ? "Committed" : x.last), lastAt,
      };
    });
    return lineAgents(ins, events, dirs, now).map((a) => (a.colour ? a : { ...a, colour: hueOf(a.code) }));
  }, [coord, chats, fields, byId, tones, coordTone, events, dirs, now, seats, priv, nameOf]);
  const [went, setWent] = React.useState<Went | null>(null);
  const [asking, setAsking] = React.useState(false);
  const [pinned, setPinned] = React.useState<string | null>(null);
  const pane = React.useRef<HTMLElement>(null);
  const focusInput = () => {
    setAsking(true);
    requestAnimationFrame(() => pane.current?.querySelector<HTMLElement>("[data-opus-input]")?.focus());
  };
  function keyDown(e: React.KeyboardEvent<HTMLElement>) {
    if (e.nativeEvent.isComposing || document.pointerLockElement || !(e.target instanceof HTMLElement) || !e.currentTarget.contains(e.target)) return;
    const action = paneKey(e, e.target);
    if (!action || (action === "input" && !ASK_OPUS_ON)) return;
    if (action === "input") focusInput();
    else if (action === "toggle") {
      /* The same fold as the work key in the head; that key takes the focus, so Enter brings the line back. */
      let up = e.currentTarget.parentElement, key: HTMLElement | null = null;
      while (up && !(key = up.querySelector<HTMLElement>("[data-head-work-key]"))) up = up.parentElement;
      setPeek("work", "coordinator", false);
      key?.focus();
    } else if (look === "expanded") {
      /* The lanes as this look shows them, top to bottom: open that lane's own row, the look stays. */
      const groups = groupLanes(agents, now), shown = groups.flatMap((g) => [...g.running, ...g.look, ...g.later, ...g.done]);
      const current = e.target.closest<HTMLElement>("[data-task-line-row]")?.dataset.taskLineRow;
      const lane = nextLane(shown, shown.find((a) => a.code === current)?.id ?? went?.id, action, groups);
      if (!lane) return;
      setWent({ id: lane.id, there: false });
    } else {
      const current = e.target.closest<HTMLElement>("[data-task-line-row]")?.dataset.taskLineRow
        ?? pane.current?.querySelector<HTMLElement>("[data-task-line-compact]")?.dataset.taskLineCompact;
      const lane = nextLane(agents, agents.find(a => a.code === current)?.id, action, groupLanes(agents, now));
      if (!lane) return;
      setPinned(lane.id);
      if (look !== "compact") setLook("compact", false);
      e.currentTarget.focus();
    }
    e.preventDefault();
    e.stopPropagation();
  }
  const counts = tally(agents.filter((a) => a.kind !== "coordinator"));
  return (
    <section ref={pane} tabIndex={0} onKeyDown={keyDown} data-task-line={look} aria-label="Every agent's work: one task line" onClick={(e) => e.stopPropagation()}
      style={{ marginTop: 6, borderRadius: 9, background: "rgba(4,12,20,.9)", color: INK, fontSize: 11.5, lineHeight: "16px", overflow: "hidden", boxShadow: `inset 0 0 0 1px ${EDGE}`, cursor: "default" }}>
      <style>{`
        [data-task-line="compact"] > [data-task-line-body] {display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center}
        [data-task-line-compact] {display:contents}
        [data-task-line="compact"] [data-task-line-head] {order:1;padding:0 5px!important}
        [data-task-line="compact"] [data-task-line-whole] {grid-column:1/-1}
        [data-task-line="compact"] [data-task-line-head] > :not([data-task-line-looks]),
        [data-task-line="compact"] [data-task-line-usage="none"],
        [data-task-line="compact"] [data-task-line-coord] {display:none!important}
        [data-task-line="compact"] [data-task-line-roll] {grid-column:1/-1;height:${ROLL_H}px;overflow:hidden;white-space:nowrap}
        [data-task-line="compact"] [data-task-line-dots] {height:${DOTS_H}px;overflow-x:auto;scrollbar-width:none;white-space:nowrap}
        [data-task-line="compact"] [data-task-line-roll] [data-task-line-badge] {max-width:38%;flex:0 1 auto!important;overflow:hidden;text-overflow:ellipsis}
      `}</style>
      <div data-task-line-body="">
      <div data-task-line-head="" style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 6px 3px 8px", minWidth: 0 }}>
        <Activity aria-hidden style={{ ...I(13), color: coordTone }} />
        <b style={{ flex: "none" }}>Work</b>
        <span data-task-line-tally={counts.map((c) => `${c.phase}:${c.n}`).join(",")} style={{ display: "inline-flex", gap: 5, minWidth: 0, overflow: "hidden" }}>
          {counts.map(({ phase, n }) => { const Icon = PHASE_ICON[phase]; return <span key={phase} title={`${n} ${PHASE_WORD[phase].toLowerCase()}`} style={{ display: "inline-flex", alignItems: "center", gap: 2, color: PHASE_INK[phase], fontWeight: 750, fontVariantNumeric: "tabular-nums" }}><Icon aria-hidden style={I(11)} />{n}</span>; })}
        </span>
        <span role="radiogroup" aria-label="How the task line looks" data-task-line-looks="" style={{ display: "inline-flex", gap: 2, marginLeft: "auto", flex: "none" }}
          onKeyDown={(e) => { if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return; e.preventDefault(); const i = LOOKS.indexOf(look), n = LOOKS[(i + (e.key === "ArrowRight" ? 1 : LOOKS.length - 1)) % LOOKS.length]!; setLook(n); (e.currentTarget.querySelector(`[data-task-line-look="${n}"]`) as HTMLElement | null)?.focus(); }}>
          {LOOKS.map((l) => { const Icon = LOOK_ICON[l], on = l === look; return (
            <button key={l} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} data-task-line-look={l} title={LOOK_WORD[l]} aria-label={LOOK_WORD[l]} onClick={() => setLook(l)}
              style={{ ...bare, display: "inline-flex", alignItems: "center", justifyContent: "center", width: 24, height: 22, borderRadius: 6, color: on ? "#04121c" : INK, background: on ? "#ffffffe0" : "rgba(255,255,255,.08)", border: `1px solid ${on ? "#fff" : EDGE}` }}><Icon aria-hidden style={I(13)} /></button>
          ); })}
        </span>
        <time dateTime={new Date(now).toISOString()} style={{ fontSize: 10, color: SOFT, flex: "none", fontVariantNumeric: "tabular-nums" }}>{clock(now)}</time>
      </div>
      {read && !read.ok ? <div data-task-line-usage="none" style={{ padding: "0 8px 3px", color: SOFT, fontSize: 10.5 }}>Live steps and tokens show once the Polio Helper on this PC answers.</div> : null}
      {look === "compact" ? <Compact pinned={pinned} setPinned={setPinned} agents={agents} now={now} scrub={scrub} /> : look === "expanded" ? <WentTo.Provider value={went}><Expanded agents={agents} now={now} scrub={scrub} /></WentTo.Provider> : <Timeline agents={agents} now={now} scrub={scrub} />}
      {children && look !== "compact" ? <div data-task-line-coord="" style={{ padding: "0 4px 4px" }}>{children}</div> : null}
      </div>
      {look !== "compact" || asking ? <React.Suspense fallback={null}>
        <PaneTools asking={asking} scrub={scrub} ask={() => asking ? setAsking(false) : focusInput()} />
      </React.Suspense> : null}
    </section>
  );
}

/* ------------------------------------------------------------ parts every look uses */

function Badge({ a, size = 11.5 }: { a: LineAgent; size?: number }) {
  return (
    <span data-task-line-badge={a.code} style={{ display: "inline-flex", alignItems: "center", gap: 3, flex: "none", fontWeight: 850, color: a.colour, fontSize: size }}>
      {a.emoji ? <span aria-hidden style={{ fontSize: size + 1 }}>{a.emoji}</span> : null}<span title={shownAs(a)} style={{ maxWidth: "22ch", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{shownAs(a)}</span>
    </span>
  );
}
function PhaseIcon({ a }: { a: LineAgent }) {
  const Icon = PHASE_ICON[a.phase];
  return <span data-task-line-phase={a.phase} title={PHASE_WORD[a.phase]} aria-label={PHASE_WORD[a.phase]} style={{ display: "inline-flex", color: PHASE_INK[a.phase], flex: "none" }}><Icon aria-hidden style={I(12)} /></span>;
}
/** The kind of live step: thinking, a command, anything else. */
function LiveIcon({ words }: { words: string }) {
  const Icon = /^Thinking/.test(words) ? Brain : /command|Running/i.test(words) ? Terminal : Activity;
  return <Icon aria-hidden style={{ ...I(11), color: "#96dcff" }} />;
}
function When({ a, now }: { a: LineAgent; now: number }) {
  if (a.busy && a.since) return <span data-task-line-took="" style={{ flex: "none", color: "#96dcff", fontVariantNumeric: "tabular-nums", fontSize: 10.5 }}>{elapsed(now - a.since)}</span>;
  return a.at ? <time dateTime={new Date(a.at).toISOString()} style={{ flex: "none", color: SOFT, fontSize: 10, fontVariantNumeric: "tabular-nums" }}>{clock(a.at)}</time> : null;
}
function Steers({ a, scrub, full = false }: { a: LineAgent; scrub: Scrub; full?: boolean }) {
  if (!a.steer.length) return null;
  return (
    <span data-task-line-steer={a.steer.map((s) => `${s.id}:${s.mark}`).join(",")} style={{ display: full ? "flex" : "inline-flex", flexDirection: full ? "column" : "row", gap: full ? 3 : 3, flex: "none" }}>
      {a.steer.map((s) => { const Icon = STEER_ICON[s.mark]; return (
        <span key={s.id} title={`${s.id}: ${STEER_WORD[s.mark].toLowerCase()} ${clock(Date.parse(s.at))}`} style={{ display: "inline-flex", alignItems: full ? "flex-start" : "center", gap: 3, color: s.mark === "tested" ? "#8df4b8" : s.mark === "acknowledged" ? "#96dcff" : s.mark === "read" ? "#ffdc8a" : SOFT, fontSize: 10.5, fontWeight: 750 }}>
          <Icon aria-hidden style={{ ...I(11), marginTop: full ? 2 : 0 }} />{s.id}
          {full ? <span style={{ fontWeight: 500, color: SOFT, overflowWrap: "anywhere" }}>{STEER_WORD[s.mark]} {clock(Date.parse(s.at))}: {scrub(s.text)}{s.effect ? <> · <i>{scrub(s.effect)}</i></> : null}</span> : null}
        </span>
      ); })}
    </span>
  );
}
function UsageKey({ a }: { a: LineAgent }) {
  if (a.tokens === undefined) return null;
  const out = a.out ?? 0, readN = Math.max(0, (a.tokens ?? 0) - out);
  return (
    <button type="button" data-task-line-usage={a.id} title={`${shownAs(a)}: ${tokWords(a.tokens)} tokens, ${tokWords(out)} written, ${tokWords(readN)} read (cached reads included). Press for its usage card.`}
      aria-label={`${shownAs(a)} usage: ${tokWords(a.tokens)} tokens; open its usage card`} onClick={(e) => { e.stopPropagation(); openUsage(a.id); }}
      style={{ ...bare, display: "inline-flex", alignItems: "center", gap: 2, flex: "none", color: "#ffd479", fontSize: 10.5, fontWeight: 750, fontVariantNumeric: "tabular-nums" }}><Coins aria-hidden style={I(11)} />{tokWords(a.tokens)}</button>
  );
}

/** 📏 C117: the compact look's two rows, in pixels; neither ever grows with the words in it. */
export const ROLL_H = 26, DOTS_H = 28;
/** `one`: every status after the other on one line, cut at the end (the whole words are in the title and in the opened row). */
function StatusLines({ a, scrub, one = false }: { a: LineAgent; scrub: Scrub; one?: boolean }) {
  const words = lineWords(a);
  const lines = new Set([a.toolStatus, a.status, words.words].flatMap(value => {
    const text = typeof value === "string" ? scrub(cleanStatus(value)).trim() : "";
    return text ? [text] : [];
  }));
  if (one) return <span data-task-line-words="" data-one-line="" title={[...lines].join(" · ") || undefined} style={{ display: "block", minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
    {lines.size ? Array.from(lines, (text, i) => <React.Fragment key={text}>{i ? " · " : null}<span>{text}</span></React.Fragment>) : PHASE_WORD[a.phase]}
  </span>;
  return <span data-task-line-words="" style={{ display: "grid", minWidth: 0, whiteSpace: "normal", overflowWrap: "anywhere" }}>
    {lines.size ? Array.from(lines, text => <span key={text}>{text}</span>) : PHASE_WORD[a.phase]}
  </span>;
}

function Checklist({ a, scrub }: { a: LineAgent; scrub: Scrub }) {
  if (!a.tasks?.length) return null;
  return <ul aria-label="Tasks" className="mx-2 my-1 max-h-36 overflow-y-auto overscroll-contain text-plain">
    {a.tasks.map(({title, done}, i) => (
      <li key={i} className="flex items-start gap-1.5">
        <span className={done ? "text-up" : "text-fg-muted"} aria-label={done ? "Done" : "Pending"} role="img">{done ? "\u2713" : "\u25cb"}</span>
        <span style={{ overflowWrap: "anywhere", color: done ? SOFT : INK }}>{scrub(title)}</span>
      </li>
    ))}
  </ul>;
}

/** Everything it said, newest first, each line whole: extra details below the short row (no header duplication). */
function Whole({ a, scrub }: { a: LineAgent; now: number; scrub: Scrub }) {
  const hasSplit = a.tokens !== undefined;
  return (
    <div data-task-line-whole={a.code} style={{ padding: "4px 8px 6px 14px", display: "flex", flexDirection: "column", gap: 4, borderLeft: `3px solid ${a.colour}`, margin: "0 6px 4px", background: "rgba(255,255,255,.035)", borderRadius: 6 }}>
      <StatusLines a={a} scrub={scrub} />
      <Checklist a={a} scrub={scrub} />
      {hasSplit ? (
        <span style={{ display: "flex", flexWrap: "wrap", gap: 6, color: SOFT, fontSize: 10.5 }}>
          <span>{tokWords(a.out)} written · {tokWords(Math.max(0, (a.tokens ?? 0) - (a.out ?? 0)))} read</span>
        </span>
      ) : null}
      <Steers a={a} scrub={scrub} full />
      {a.events.length ? a.events.slice().reverse().map((e, i) => (
        <div key={e.iso + i} data-task-line-event={e.status} style={{ overflowWrap: "anywhere", borderTop: i ? `1px solid ${EDGE}` : 0, paddingTop: i ? 3 : 0 }}>
          <span style={{ color: PHASE_INK[e.status === "Ready" ? "returned" : e.status === "Open" ? "open" : e.status === "Test" ? "test" : "active"], fontWeight: 750 }}>{e.status}</span>{" "}
          <time dateTime={e.iso} style={{ color: SOFT, fontSize: 10 }}>{clock(e.at)}</time>
          <div style={{ color: "#d8e4ed" }}>{scrub(e.detail)}</div>
        </div>
      )) : null}
    </div>
  );
}

/* ------------------------------------------------------------ compact: one rolling line */

function Compact({ agents, now, scrub, pinned, setPinned }: { pinned: string | null; setPinned: (id: string | null) => void; agents: LineAgent[]; now: number; scrub: Scrub }) {
  const roll = agents.filter(a => !isZombie(a, !!a.latest, now) && (a.kind === "lane" || a.tasks?.length || a.toolStatus || a.status || a.busy || a.latest || a.last));
  const [open, setOpen] = React.useState(false);
  const [hover, setHover] = React.useState(false);
  const held = React.useRef(0);
  if (!roll.length) return <div data-task-line-empty="" style={{ padding: "5px 0 6px 8px", minHeight: DOTS_H, color: SOFT }}>No agent has reported yet. Work lines show here as they come.</div>;
  const pin = pinned ? roll.find((a) => a.id === pinned) : undefined;
  if (!hover && !open && !pin) held.current = rollAt(roll.length, now);
  const a = pin ?? roll[held.current % roll.length]!;
  const offset = Math.max(0, Math.min(agents.length-10, agents.indexOf(a)-4));
  const dots=agents.slice(offset,offset+10);
  const lw = lineWords(a);
  const step = (d: number) => { const i = roll.indexOf(a); setPinned(roll[(i + d + roll.length) % roll.length]!.id); };
  return (
    <div data-task-line-compact={a.code} onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}>
      <button type="button" data-task-line-roll={a.code} data-rolling={!pin && !hover && !open ? "1" : "0"} aria-expanded={open}
        title={`${shownAs(a)}: ${scrub(lw.words)}. ← → step through the agents; Enter opens its whole lines.`}
        onClick={() => setOpen((o) => !o)} onKeyDown={(e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); step(e.key === "ArrowRight" ? 1 : -1); } else if (e.key === "Escape") { setOpen(false); setPinned(null); } }}
        style={{ ...bare, display: "flex", alignItems: "center", gap: 6, width: "100%", padding: "3px 8px 3px 0", minWidth: 0 }}>
        <i aria-hidden style={{ alignSelf: "stretch", width: 4, borderRadius: "0 3px 3px 0", background: a.colour, flex: "none", boxShadow: `0 0 8px ${a.colour}` }} />
        {open ? <ChevronDown aria-hidden style={I(12)} /> : <ChevronRight aria-hidden style={I(12)} />}
        <Badge a={a} /><PhaseIcon a={a} />
        {lw.live ? <LiveIcon words={lw.words} /> : null}
        <span aria-live={pin || open ? "polite" : "off"} style={{ minWidth: 0, textAlign: "left", flex: "1 1 0", color: lw.live ? "#cfeeff" : "#d8e4ed" }}><StatusLines a={a} scrub={scrub} one /></span>
        {a.tasks?.length ? <span data-task-line-done="" title="Tasks done; press the line to read them" style={{ flex: "none", color: SOFT, fontSize: 10.5, fontVariantNumeric: "tabular-nums" }}>✓ {a.tasks.filter((x) => x.done).length}/{a.tasks.length}</span> : null}
        <When a={a} now={now} />
      </button>
      {/* 📏 C117: one line, so the task list waits in the opened row (`Whole`); the right end is the three look keys'. */}
      {open ? <Whole a={a} now={now} scrub={scrub} /> : null}
      <div data-task-line-dots={roll.length} style={{ display: "flex", alignItems: "center", gap: 4, padding: "0 0 0 8px" }}>
        {pin ? <button type="button" data-task-line-unpin="" title="Roll through every agent again" aria-label="Roll through every agent again" onClick={() => setPinned(null)} style={{ ...bare, display: "inline-flex", color: SOFT }}><Play aria-hidden style={I(11)} /></button>
          : <span title={hover ? "Rolling waits while you point at it" : "Rolling: one agent every 4 seconds"} style={{ display: "inline-flex", color: SOFT }}>{hover || open ? <Pause aria-hidden style={I(11)} /> : <Play aria-hidden style={I(11)} />}</span>}
        {dots.map((x) => (
          <button key={x.id} type="button" data-task-line-dot={x.code} data-phase={x.phase} aria-pressed={x.id === a.id} title={`${shownAs(x)}: ${PHASE_WORD[x.phase]}`} aria-label={`${shownAs(x)}, ${PHASE_WORD[x.phase]}`}
            onClick={() => setPinned(x.id === pinned ? null : x.id)}
            style={{ ...bare, width: x.id === a.id ? 12 : 9, height: x.id === a.id ? 12 : 9, borderRadius: 9, background: x.phase === "saved" || x.phase === "queued" ? "transparent" : x.colour, border: `2px solid ${x.phase === "saved" || x.phase === "queued" ? x.colour : PHASE_INK[x.phase]}`, boxShadow: x.busy ? `0 0 6px ${x.colour}` : undefined, flex: "none" }} />
        ))}
        {agents.length>10&&<small title="Use the arrows to step through every agent" style={{color:SOFT}}>{offset+1}–{offset+10} / {agents.length}</small>}
        <UsageKey a={a} />
        <Steers a={a} scrub={scrub} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ expanded: lanes under their coordinators */

const MODEL_INK: Record<string, string> = { O: "#ffb27a", S: "#8fd0ff", H: "#c9a2ff", F: "#ff9ed8", A: "#7df0d0", N: "#b6ff7a" };
const ago = (ms: number) => { const m = Math.floor(Math.max(0, ms) / 60_000); return m < 1 ? "just now" : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.floor(m / 60)}h ago` : `${Math.floor(m / 1440)}d ago`; };

/** The lane a shortcut went to: its group, its part and its row open once and the row takes the focus. */
type Went = { id: string; there: boolean };
const WentTo = React.createContext<Went | null>(null);
/** Runs `open` when the shortcut's lane is one of `rows` and nothing has reached it yet. */
function useWent(rows: readonly LineAgent[], open: (went: Went) => void) {
  const went = React.useContext(WentTo);
  React.useEffect(() => { if (went && !went.there && rows.some((a) => a.id === went.id)) open(went); }, [went]); // eslint-disable-line react-hooks/exhaustive-deps
}

function LaneRow({ a, now, scrub, again }: { a: LineAgent; now: number; scrub: Scrub; again?: string }) {
  const [open, setOpen] = React.useState(false);
  const row = React.useRef<HTMLLIElement>(null);
  useWent([a], (went) => {
    went.there = true;
    setOpen(true);
    row.current?.querySelector("button")?.focus({ preventScroll: true });
    requestAnimationFrame(() => row.current?.scrollIntoView({ block: "nearest" }));
  });
  const runs = a.phase === "active" || a.phase === "test", chip = modelChip(a), verdict = verdictOf(a);
  const from = a.busy && a.since ? a.since : a.started ?? a.seen;
  const words = again ? `Started again as ${again}`  : lineWords(a).words || plainLast(a)
    || (a.phase === "stopped" ? "Marked running, but no word since" : a.phase === "active" ? "Working. It reports when it is done" : PHASE_WORD[a.phase]);
  return (
    <li ref={row} data-task-line-row={a.code} data-phase={a.phase}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} title={open ? "Fold it" : `${shownAs(a)}: ${PHASE_WORD[a.phase]}. Press for its whole words.`}
        style={{ ...bare, display: "grid", gridTemplateColumns: "14px minmax(0,1fr) auto", columnGap: 6, rowGap: 1, width: "100%", padding: "4px 8px", background: runs ? "rgba(150,220,255,.08)" : "transparent" }}>
        <span className={runs ? "motion-safe:animate-pulse" : undefined} style={{ paddingTop: 2 }}><PhaseIcon a={a} /></span>
        <b style={{ minWidth: 0, overflowWrap: "anywhere", fontWeight: 700, color: INK }}>{a.emoji ? <span aria-hidden>{a.emoji} </span> : null}{scrub(jobWords(a))}</b>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, height: 16, fontSize: 10.5, fontVariantNumeric: "tabular-nums" }}>
          {verdict ? <b data-lane-verdict={verdict} style={{ color: verdict === "PASS" ? PHASE_INK.returned : PHASE_INK.stopped }}>{verdict}</b> : null}
          {chip ? <b title={modelWords(a.model, a.effort)} style={{ color: MODEL_INK[chip[0]!] ?? SOFT }}>{chip}</b> : null}
          {runs && from ? <span data-task-line-took="" title="How long it has been running" style={{ color: PHASE_INK.active }}>{elapsed(now - from)}</span> : a.at ? <time dateTime={new Date(a.at).toISOString()} title={clock(a.at)} style={{ color: SOFT }}>{ago(now - a.at)}</time> : null}
        </span>
        {open ? null : a.busy || a.toolStatus || a.status ? <span style={{ gridColumn: "2 / -1", color: "#cfeeff" }}><StatusLines a={a} scrub={scrub} /></span> : <span style={{ ...cut, gridColumn: "2 / -1", color: a.phase === "stopped" && !again ? PHASE_INK.stopped : "#c3d0dc" }}>{scrub(words)}</span>}
      </button>
      {open ? <div style={{ paddingLeft: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "0 8px 2px", color: SOFT, fontSize: 10.5 }}><span style={{ overflowWrap: "anywhere" }}>{scrub(shownAs(a))}</span><b style={{ color: PHASE_INK[a.phase] }}>{again ? "Retried" : PHASE_WORD[a.phase]}</b><UsageKey a={a} /><Steers a={a} scrub={scrub} /></div>
        <Whole a={a} now={now} scrub={scrub} />
      </div> : null}
      {!open ? <div style={{ paddingLeft: 12 }}><UsageKey a={a} /><Checklist a={a} scrub={scrub} /></div> : null}
    </li>
  );
}

/** A heading with its count; a press folds its rows. */
function Part({ word, phase, rows, start, g, now, scrub }: { word: string; phase: Phase; rows: LineAgent[]; start: boolean; g: LaneGroup; now: number; scrub: Scrub }) {
  const [open, setOpen] = React.useState(start);
  const [all, setAll] = React.useState(false);
  useWent(rows, (went) => { setOpen(true); if (rows.findIndex((a) => a.id === went.id) >= 12) setAll(true); });
  if (!rows.length) return null;
  const shown = all ? rows : rows.slice(0, 12);
  return (
    <div data-lane-part={phase}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} style={{ ...bare, display: "flex", alignItems: "center", gap: 5, width: "100%", padding: "3px 8px", color: PHASE_INK[phase], fontSize: 10.5, fontWeight: 750 }}>
        <ChevronRight aria-hidden style={{ ...I(12), transform: open ? "rotate(90deg)" : "none" }} />{word} <span style={{ fontVariantNumeric: "tabular-nums" }}>{rows.length}</span>
      </button>
      {open ? <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>{shown.map((a) => <LaneRow key={a.id} a={a} now={now} scrub={scrub} again={g.again.get(a.id)} />)}</ul> : null}
      {open && shown.length < rows.length ? <button type="button" onClick={() => setAll(true)} style={{ ...bare, padding: "3px 8px 4px 28px", color: SOFT, fontSize: 10.5 }}>Show {rows.length - shown.length} more</button> : null}
    </div>
  );
}

function Group({ g, now, scrub }: { g: LaneGroup; now: number; scrub: Scrub }) {
  const c = g.coord, tone = c?.colour ?? SOFT;
  const [open, setOpen] = React.useState(!!c || g.running.length > 0);
  useWent([...g.running, ...g.look, ...g.later, ...g.done], () => setOpen(true));
  const name = c ? c.label.replace(/^\W+/, "").replace(/\s*\(C\d+\)\s*$/, "") : "Earlier coordinators";
  const live = c && (c.toolStatus || c.status || (c.busy && c.doing));
  return (
    <section data-lane-group={g.no ? `C${g.no}` : g.key} aria-label={scrub(name)} style={{ borderTop: `1px solid ${EDGE}`, boxShadow: `inset 3px 0 0 ${tone}` }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} style={{ ...bare, display: "flex", alignItems: "center", gap: 6, width: "100%", padding: "5px 8px" }}>
        <ChevronRight aria-hidden style={{ ...I(13), color: tone, transform: open ? "rotate(90deg)" : "none" }} />
        {g.no && name !== `C${g.no}` ? <b style={{ color: tone, flex: "none" }}>C{g.no}</b> : null}
        <b style={{ ...cut, color: INK, fontSize: 12.5 }}>{scrub(name)}</b>
        <span style={{ marginLeft: "auto", display: "inline-flex", gap: 7, flex: "none", fontWeight: 750, fontVariantNumeric: "tabular-nums" }}>
          {([["active", g.running.length, "running"], ["stopped", g.look.length, "need a look"], ["returned", g.done.length, "finished"]] as const).map(([p, n, w]) => { const Icon = PHASE_ICON[p]; return n ? <span key={p} title={`${n} ${w}`} aria-label={`${n} ${w}`} style={{ display: "inline-flex", alignItems: "center", gap: 2, color: PHASE_INK[p] }}><Icon aria-hidden style={I(11)} />{n}</span> : null; })}
        </span>
        {g.heard ? <time dateTime={new Date(g.heard).toISOString()} title="Last heard from" style={{ flex: "none", color: SOFT, fontSize: 10 }}>{ago(now - g.heard)}</time> : null}
      </button>
      {open ? <div style={{ paddingBottom: 3 }}>
        {c && live ? <div style={{ padding: "0 8px 3px 27px", color: "#cfeeff" }}><StatusLines a={c} scrub={scrub} /></div> : null}
        {c ? <><UsageKey a={c} /><Checklist a={c} scrub={scrub} /></> : null}
        {c && !g.running.length ? <div data-lane-idle="" style={{ padding: "0 8px 3px 27px", color: SOFT }}>No lanes running</div> : null}
        <Part word="Running" phase="active" rows={g.running} start g={g} now={now} scrub={scrub} />
        <Part word="Needs a look" phase="stopped" rows={g.look} start g={g} now={now} scrub={scrub} />
        <Part word="Up next" phase="queued" rows={g.later} start={false} g={g} now={now} scrub={scrub} />
        <Part word="Finished" phase="returned" rows={g.done} start={false} g={g} now={now} scrub={scrub} />
      </div> : null}
    </section>
  );
}

function Expanded({ agents, now, scrub }: { agents: LineAgent[]; now: number; scrub: Scrub }) {
  return (
    <div data-task-line-rows={agents.length} style={{ maxHeight: "min(300px, 42vh)", overflowY: "auto", overscrollBehavior: "contain", scrollbarWidth: "thin" }}>
      {groupLanes(agents, now).map((g) => <Group key={g.key} g={g} now={now} scrub={scrub} />)}
    </div>
  );
}

/* ------------------------------------------------------------ timeline: a lane per agent */

function Timeline({ agents, now, scrub }: { agents: LineAgent[]; now: number; scrub: Scrub }) {
  const all = React.useMemo(() => agents.flatMap((a) => a.events.map((e) => ({ a, e }))).sort((x, y) => x.e.at - y.e.at), [agents]);
  const s = span(all.map((x) => x.e), now);
  const [picked, setPicked] = React.useState<string | null>(null);
  const key = (x: { a: LineAgent; e: WorkEvent }) => `${x.a.code}@${x.e.iso}`;
  const hit = all.find((x) => key(x) === picked) ?? null;
  const go = (d: number) => { const i = hit ? all.indexOf(hit) : all.length; const n = all[Math.max(0, Math.min(all.length - 1, i + d))]; if (n) { setPicked(key(n)); (document.querySelector(`[data-task-line-mark="${CSS.escape(key(n))}"]`) as HTMLElement | null)?.focus(); } };
  const pct = (t: number) => `${(xAt(t, s, 1000) / 10).toFixed(2)}%`;
  const lanes = agents.filter((a) => a.events.length || a.busy);
  return (
    <div data-task-line-timeline={all.length} style={{ padding: "0 8px 5px" }} onKeyDown={(e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); go(e.key === "ArrowRight" ? 1 : -1); } else if (e.key === "Escape") setPicked(null); }}>
      <div style={{ maxHeight: 220, overflowY: "auto", overscrollBehavior: "contain", scrollbarWidth: "thin" }}>
        {lanes.map((a) => (
          <div key={a.id} data-task-line-lane={a.code} style={{ display: "grid", gridTemplateColumns: "minmax(58px, 22%) minmax(0,1fr)", alignItems: "center", gap: 6, height: 18 }}>
            <span style={{ ...cut, display: "flex", alignItems: "center", gap: 3 }}><Badge a={a} size={10.5} /></span>
            <span style={{ position: "relative", height: 14, margin: "0 8px", borderBottom: `1px dashed ${EDGE}` }}>
              {a.busy && a.since ? <i aria-hidden data-task-line-running="" style={{ position: "absolute", left: pct(a.since), right: 0, top: 5, height: 4, borderRadius: 3, background: a.colour, opacity: 0.55 }} /> : null}
              {a.events.map((e) => { const k = `${a.code}@${e.iso}`, on = picked === k, Icon = e.status === "Ready" ? PackageCheck : e.status === "Open" ? AlertTriangle : e.status === "Test" ? FlaskConical : null; return (
                <button key={k} type="button" data-task-line-mark={k} aria-pressed={on} tabIndex={on || (!picked && e === a.events[a.events.length - 1]) ? 0 : -1}
                  title={`${shownAs(a)} ${e.status} ${clock(e.at)}: ${scrub(e.detail)}`} aria-label={`${shownAs(a)} ${e.status} at ${clock(e.at)}`} onClick={() => setPicked(on ? null : k)}
                  style={{ ...bare, position: "absolute", left: pct(e.at), top: Icon ? 0 : 3, transform: "translateX(-50%)", display: "inline-flex", alignItems: "center", justifyContent: "center", width: Icon ? 14 : 8, height: Icon ? 14 : 8, borderRadius: 9, color: "#04121c", background: a.colour, outline: on ? "2px solid #fff" : 0, outlineOffset: 1 }}>
                  {Icon ? <Icon aria-hidden style={I(10)} /> : null}
                </button>
              ); })}
            </span>
          </div>
        ))}
      </div>
      <div aria-hidden style={{ position: "relative", height: 12, margin: "0 8px 0 calc(max(58px, 22%) + 14px)", color: SOFT, fontSize: 9.5, overflow: "hidden" }}>
        {ticks(s).map((t) => { const x = xAt(t, s, 1); return <span key={t} style={{ position: "absolute", left: pct(t), transform: `translateX(${x < 0.12 ? 0 : x > 0.88 ? -100 : -50}%)`, whiteSpace: "nowrap" }}>{clock(t)}</span>; })}
      </div>
      {hit ? (
        <div data-task-line-picked={key(hit)} style={{ marginTop: 3, padding: "4px 6px", borderLeft: `3px solid ${hit.a.colour}`, background: "rgba(255,255,255,.04)", borderRadius: 6, overflowWrap: "anywhere" }}>
          <Badge a={hit.a} /> <b style={{ color: PHASE_INK[hit.e.status === "Ready" ? "returned" : hit.e.status === "Open" ? "open" : hit.e.status === "Test" ? "test" : "active"] }}>{hit.e.status}</b> <time style={{ color: SOFT, fontSize: 10 }}>{clock(hit.e.at)}</time>
          <div style={{ color: "#d8e4ed" }}>{scrub(hit.e.detail)}</div>
        </div>
      ) : (
        <div data-task-line-hint="" style={{ color: SOFT, fontSize: 10.5, marginTop: 2 }}>{all.length ? `${all.length} Work lines across ${lanes.length} agents. A mark, or ← →, shows its words.` : "No Work lines yet."}</div>
      )}
    </div>
  );
}

"use client";
/**
 * THE HARNESS CONTROL CENTER: what the swarm works on first (move up, move down, keep last), who is working, what the
 * workers run on, the countdown while Claude's limit resets, a warning when it has gone quiet, the buttons to pause
 * it and to put finished lanes away, and Start New Chat: a new Opus or Fable chat started from here, with no other app open. It reads `/api/swarm`, which answers only where the Builder runs on the PC the
 * swarm runs on; anywhere else the panel says so in a line.
 *
 * `<SwarmPanel />` needs nothing and fills the width it is given (it tops the C-Panel's All-PC Lanes box). `SwarmView` is the drawing alone (tests).
 */
import * as React from "react";
import { ArrowDown, ArrowUp, Pause, Play, Plus, TriangleAlert } from "lucide-react";
import { Badge, type BadgeProps } from "@/core/ui/badge";
import { Button } from "@/core/ui/button";
import { Input } from "@/core/ui/input";
import { Segmented } from "@/core/ui/segmented";
import { Textarea } from "@/core/ui/textarea";
import { Switch } from "@/core/ui/switch";
import { atRest, onRest } from "@/core/lib/atRest";
import { useClock } from "@/core/lib/useClock";
import {
  LAUNCH_PROMPT_MAX, LAUNCH_TITLE_MAX, PHASE_WORDS, checkLaunch, keepLast, labelOf, laneWords, movePriority, phaseLine, spanWords, specLines, swarmHealth,
  type SwarmCommand, type SwarmDomain, type SwarmLaunch, type SwarmLaunched, type SwarmPhase, type SwarmPriority, type SwarmSnapshot,
} from "./swarmData";

const POLL_MS = 5000;
const TONE: Record<SwarmPhase, BadgeProps["variant"]> = { none: "default", running: "up", quota: "info", stalled: "down", pausing: "warn", paused: "warn", off: "default" };

/** What a domain is doing besides building, in words; "Idle" when nothing at all. */
function stagesOf(d: SwarmDomain): string {
  const out = [
    d.queuedLanes && `${d.queuedLanes} queued`,
    d.planning && "planning next",
    d.reviewing ? "reviewing" : d.pendingReview && `${d.pendingReview} to review`,
    d.unmergedLanes && `${d.unmergedLanes} to merge`,
  ].filter(Boolean);
  return out.length ? out.join(" · ") : d.activeWorkers ? "" : "Idle";
}

interface DomainRowProps {
  id: string; rank: number; priority: SwarmPriority;
  /** null: not read, or the swarm is closed, so nothing here is at work. */
  d: SwarmDomain | null;
  canControl: boolean;
  onOrder: (p: SwarmPriority) => void;
}

function DomainRow({ id, rank, priority, d, canControl, onOrder }: DomainRowProps) {
  const stages = d ? stagesOf(d) : "", label = labelOf(id), last = priority.strictLast.includes(id);
  const step = (by: -1 | 1) => {
    const to = canControl ? movePriority(priority, id, by) : null, way = by < 0 ? "up" : "down";
    return (
      <Button size="iconXs" variant="ghost" data-swarm-move={way} aria-label={`Move ${label} ${way}`} title={`Move ${label} ${way}`} disabled={!to} onClick={() => to && onOrder(to)}>
        {by < 0 ? <ArrowUp /> : <ArrowDown />}
      </Button>
    );
  };
  return (
    <li data-swarm-domain={id} className="flex flex-col gap-1 border-t border-border px-3 py-2">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <span className="font-medium text-fg"><span className="num text-fg-faint">#{rank}</span> {label}</span>
        {d && d.wave !== null ? <span className="text-plain text-fg-faint">wave {d.wave}</span> : null}
        {d ? <span className={`text-plain ${d.activeWorkers ? "text-up" : "text-fg-faint"}`}>{d.activeWorkers} working</span> : null}
        <span className="ml-auto flex items-center gap-1">
          <label className="flex items-center gap-1.5 whitespace-nowrap text-plain text-fg-muted" title={`Start ${label} only when everything above it is finished`}>
            Keep last
            <Switch size="sm" data-swarm-last="" aria-label={`Keep ${label} last`} checked={last} disabled={!canControl} onCheckedChange={(on) => onOrder(keepLast(priority, id, on))} />
          </label>
          {step(-1)}{step(1)}
        </span>
      </div>
      {d?.activeCodes.length ? (
        <ul className="flex flex-wrap gap-1">
          {d.activeCodes.map((c) => <li key={c} className="min-w-0 max-w-full"><Badge title={c} className="streamer-hidden block max-w-full truncate">{laneWords(c)}</Badge></li>)}
        </ul>
      ) : null}
      {stages ? <div className="text-plain text-fg-muted">{stages}</div> : null}
    </li>
  );
}

const MODEL_OPTIONS = [{ value: "opus", label: "Opus" }, { value: "fable", label: "Fable" }];
const EFFORT_OPTIONS = [{ value: "low", label: "Low" }, { value: "medium", label: "Medium" }];

/** Start New Chat: one button until pressed, then a title, what to do, and who does it. It keeps its words when a start fails. */
function LaunchForm({ busy, started, onStart }: { busy: boolean; started: string | null; onStart: (cmd: SwarmLaunch) => void }) {
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [prompt, setPrompt] = React.useState("");
  const [model, setModel] = React.useState("opus");
  const [effort, setEffort] = React.useState("low");
  const cmd = checkLaunch({ model, effort, title, prompt });
  const why = typeof cmd === "string" ? cmd : null;
  if (!open) {
    return (
      <div data-swarm-launch="closed" className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-border px-3 py-2 text-plain text-fg-muted">
        <span role="status" data-swarm-started="" className="min-w-0 flex-1">{started ?? "A new Opus or Fable chat, started from here"}</span>
        <Button size="xs" variant="primary" data-swarm-launch-open="" onClick={() => setOpen(true)}><Plus />Start New Chat</Button>
      </div>
    );
  }
  return (
    <form
      data-swarm-launch="open" aria-label="Start New Chat" className="flex flex-col gap-2 border-t border-border px-3 py-2.5"
      onSubmit={(e) => { e.preventDefault(); if (typeof cmd !== "string" && !busy) onStart(cmd); }}
    >
      <div className="text-xs font-medium text-fg">Start New Chat</div>
      <Input data-swarm-launch-title="" aria-label="Chat title" placeholder="Title, e.g. Fix the water shader" maxLength={LAUNCH_TITLE_MAX} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
      <Textarea data-swarm-launch-prompt="" aria-label="What the chat should do" placeholder="What should it do?" rows={4} maxLength={LAUNCH_PROMPT_MAX} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <Segmented size="xs" aria-label="Model" value={model} onChange={setModel} options={MODEL_OPTIONS} />
        <Segmented size="xs" aria-label="Effort" value={effort} onChange={setEffort} options={EFFORT_OPTIONS} />
        <span className="ml-auto flex items-center gap-1">
          <Button type="button" size="xs" variant="ghost" data-swarm-launch-cancel="" disabled={busy} onClick={() => setOpen(false)}>Cancel</Button>
          <Button type="submit" size="xs" variant="primary" data-swarm-launch-start="" loading={busy} disabled={why !== null} title={why ?? "Start this chat on this PC"}>Start</Button>
        </span>
      </div>
    </form>
  );
}

export interface SwarmViewProps {
  /** null: not read yet. */
  snap: SwarmSnapshot | null;
  /** Now, on the PC's clock. */
  now: number;
  busy?: boolean;
  tidying?: boolean;
  error?: string | null;
  /** What the last press did, when that needs saying. */
  note?: string | null;
  launching?: boolean;
  /** The chat just started, in words. */
  started?: string | null;
  /** Goes up with each chat started: the form closes and empties. */
  launchCount?: number;
  onAct?: (command: SwarmCommand) => void;
}

export function SwarmView({ snap, now, busy = false, tidying = false, error = null, note = null, launching = false, started = null, launchCount = 0, onAct }: SwarmViewProps) {
  const h = snap ? swarmHealth(snap, now) : null;
  const s = snap?.state ?? null;
  const live = !!h && h.phase !== "paused" && h.phase !== "off";
  const spec = s ? specLines(s) : [];
  return (
    <section data-swarm-panel={h?.phase ?? "reading"} aria-label="Harness Control Center" className="flex w-full min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-panel text-fg">
      <header className="flex flex-wrap items-center gap-2 px-3 pt-2.5">
        <h3 className="text-sm font-semibold">Harness Control Center</h3>
        {h ? <Badge dot variant={TONE[h.phase]} data-swarm-phase="">{PHASE_WORDS[h.phase]}</Badge> : null}
        {h?.stalled && h.phase !== "stalled" ? <Badge variant="down" data-swarm-stall=""><TriangleAlert className="size-3" />Stalled</Badge> : null}
        {snap && h && h.phase !== "none" ? (
          <Button
            size="sm" className="ml-auto" data-swarm-toggle={snap.stop ? "resume" : "pause"} variant={snap.stop ? "primary" : "default"} loading={busy}
            disabled={!snap.canControl || h.phase === "off" || tidying || launching}
            title={!snap.canControl ? "Only the Builder on the swarm's own PC can do this" : snap.stop ? "Let the swarm start new work" : "Finish what is running, start nothing new"}
            onClick={() => onAct?.({ action: snap.stop ? "resume" : "pause" })}
          >
            {busy ? null : snap.stop ? <Play /> : <Pause />}{snap.stop ? "Resume" : "Pause"}
          </Button>
        ) : null}
      </header>
      <p data-swarm-line="" role="status" className="px-3 pb-2.5 pt-1 text-xs text-fg-muted">
        {!snap || !h ? (error ? "Could not read the swarm." : "Reading the swarm…") : !snap.available ? "The swarm shows only in the Builder on the PC it runs on." : phaseLine(h)}
      </p>
      {h && live && h.quotaLeftMs > 0 ? (
        <div data-swarm-quota="" className="flex items-baseline justify-between border-t border-border bg-info/12 px-3 py-2 text-xs text-info">
          <span>5-hour limit resets in</span><span className="num text-sm font-semibold">{spanWords(h.quotaLeftMs)}</span>
        </div>
      ) : null}
      {error ? <p data-swarm-error="" role="alert" className="border-t border-border px-3 py-2 text-xs text-down">{error}</p> : null}
      {snap?.priority.order.length ? (
        <ol aria-label="What comes first">
          {snap.priority.order.map((id, i) => (
            <DomainRow
              key={id} id={id} rank={i + 1} priority={snap.priority} d={(live && s?.domains.find((d) => d.id === id)) || null}
              canControl={snap.canControl} onOrder={(p) => onAct?.({ action: "reorder", ...p })}
            />
          ))}
        </ol>
      ) : null}
      {spec.length ? (
        <dl data-swarm-spec="" className="flex flex-col gap-0.5 border-t border-border px-3 py-2 text-plain">
          {spec.map((l) => <div key={l.name} className="flex flex-wrap gap-x-2"><dt className="text-fg-faint">{l.name}</dt><dd className="text-fg-muted">{l.words}</dd></div>)}
        </dl>
      ) : null}
      {snap?.canControl ? <LaunchForm key={launchCount} busy={launching} started={started} onStart={(cmd) => onAct?.({ action: "launch", ...cmd })} /> : null}
      {snap?.available ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-border px-3 py-2 text-plain text-fg-muted">
          <span role="status" data-swarm-note="">{note ?? "Finished lanes"}</span>
          <Button
            size="xs" className="ml-auto" data-swarm-tidy="" loading={tidying} disabled={!snap.canControl} onClick={() => onAct?.({ action: "tidy" })}
            title="Put away lanes that finished over an hour ago. Running lanes, coordinators and open questions stay."
          >
            Tidy up
          </Button>
        </div>
      ) : null}
      {s ? (
        <footer className="flex flex-wrap gap-x-3 gap-y-0.5 border-t border-border px-3 py-2 text-plain text-fg-faint">
          <span>{s.integrated} merged</span>
          {s.dropped ? <span>{s.dropped} dropped</span> : null}
          {s.maxWorkers ? <span>up to {s.maxWorkers} at once</span> : null}
          <span>{s.perpetual ? "runs until paused" : "runs a set number of waves"}</span>
        </footer>
      ) : null}
    </section>
  );
}

type Answer = SwarmSnapshot & { error?: string; tidied?: number; launched?: SwarmLaunched };
const SILENT = "The Builder did not answer about the swarm.";

export function SwarmPanel() {
  const [got, setGot] = React.useState<{ snap: SwarmSnapshot; skew: number } | null>(null);
  const [readError, setReadError] = React.useState<string | null>(null);
  /* A press that failed says so until the next press; a good read in between must not wipe it. */
  const [pressError, setPressError] = React.useState<string | null>(null);
  const [note, setNote] = React.useState<string | null>(null);
  const [started, setStarted] = React.useState<string | null>(null);
  const [launchCount, setLaunchCount] = React.useState(0);
  const [busy, setBusy] = React.useState<SwarmCommand["action"] | null>(null);
  /** The order just pressed, shown at once and until the PC has it. */
  const [want, setWant] = React.useState<SwarmPriority | null>(null);
  const clock = useClock(1000);
  /* Only the newest request may draw: a read that left before a press must not undo it. */
  const turn = React.useRef(0);

  /** Asks, or tells. Gives back the answer, or in words why there is none. */
  const ask = React.useCallback(async (command?: SwarmCommand): Promise<Answer | string> => {
    const mine = ++turn.current;
    let out: Answer | string = SILENT;
    try {
      const res = await fetch("/api/swarm", command ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(command) } : { cache: "no-store" });
      const body = (await res.json().catch(() => null)) as Answer | null;
      out = res.ok && body ? body : body?.error ?? SILENT;
    } catch { /* silent */ }
    if (mine === turn.current) {
      if (typeof out !== "string") setGot({ snap: out, skew: out.readAt - Date.now() });
      if (!command || typeof out !== "string") setReadError(typeof out === "string" ? out : null);
    }
    return out;
  }, []);

  /* Presses go one at a time, in the order made; reads wait for them. */
  const line = React.useRef<Promise<void>>(Promise.resolve());
  const waiting = React.useRef(0);
  React.useEffect(() => {
    const read = () => { if (!document.hidden && !atRest("calm") && !waiting.current) void ask(); };
    void ask();
    const t = window.setInterval(read, POLL_MS);
    const off = onRest("calm", (rest) => { if (!rest) read(); });
    return () => { window.clearInterval(t); off(); turn.current++; };
  }, [ask]);

  const newest = React.useRef<SwarmCommand | null>(null);
  const act = (command: SwarmCommand) => {
    const { action } = command;
    if (action === "reorder") { newest.current = command; setWant({ order: command.order, strictLast: command.strictLast }); }
    else if (busy) return;
    else setBusy(action);
    setPressError(null);
    setNote(null);
    setStarted(null);
    waiting.current++;
    line.current = line.current.then(async () => {
      /* Three quick presses on Up are one write: only the last order is sent. */
      const stale = () => action === "reorder" && newest.current !== command;
      if (!stale()) {
        const out = await ask(command);
        if (typeof out === "string") setPressError(out);
        else if (action === "launch") { setStarted(`Started “${out.launched?.title ?? command.title}”. It shows under Live Running LLMs in a moment.`); setLaunchCount((n) => n + 1); }
        else if (action === "tidy") setNote(out.tidied ? `${out.tidied} finished ${out.tidied === 1 ? "lane" : "lanes"} put away` : "Nothing to put away");
      }
      waiting.current--;
      if (action !== "reorder") setBusy(null);
      else if (!stale()) setWant(null);
    });
  };

  const snap = got && want ? { ...got.snap, priority: want } : got?.snap ?? null;
  return (
    <SwarmView
      snap={snap} now={Math.max(clock + (got?.skew ?? 0), got?.snap.readAt ?? 0)} error={pressError ?? readError} note={note}
      busy={busy === "pause" || busy === "resume"} tidying={busy === "tidy"} launching={busy === "launch"} started={started} launchCount={launchCount} onAct={act}
    />
  );
}

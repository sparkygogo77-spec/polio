"use client";
/**
 * THE SWARM, live: each domain's line of work, who is working, the countdown while Claude's limit resets, a warning
 * when it has gone quiet, and one button to pause or resume it. It reads `/api/swarm`, which answers only where the
 * Builder runs on the PC the swarm runs on; anywhere else the panel says so in a line.
 *
 * `<SwarmPanel />` needs nothing and fills the width it is given (it tops the C-Panel's All-PC Lanes box). `SwarmView` is the drawing alone (tests).
 */
import * as React from "react";
import { Pause, Play, TriangleAlert } from "lucide-react";
import { Badge, type BadgeProps } from "@/core/ui/badge";
import { Button } from "@/core/ui/button";
import { atRest, onRest } from "@/core/lib/atRest";
import { useClock } from "@/core/lib/useClock";
import { PHASE_WORDS, coordWords, phaseLine, spanWords, swarmHealth, type SwarmAction, type SwarmDomain, type SwarmPhase, type SwarmSnapshot } from "./swarmData";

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

function DomainRow({ d }: { d: SwarmDomain }) {
  const stages = stagesOf(d);
  return (
    <li data-swarm-domain={d.id} className="flex flex-col gap-1 border-t border-border px-3 py-2">
      <div className="flex items-baseline gap-2 text-xs">
        <span className="font-medium text-fg">{d.label}</span>
        {d.wave !== null ? <span className="text-plain text-fg-faint">wave {d.wave}</span> : null}
        <span className={`ml-auto text-plain ${d.activeWorkers ? "text-up" : "text-fg-faint"}`}>{d.activeWorkers} working</span>
      </div>
      {d.activeCodes.length ? (
        <ul className="flex flex-wrap gap-1">
          {d.activeCodes.map((c) => <li key={c} className="min-w-0 max-w-full"><Badge title={c} className="streamer-hidden block max-w-full truncate font-mono">{c}</Badge></li>)}
        </ul>
      ) : null}
      {stages ? <div className="text-plain text-fg-muted">{stages}</div> : null}
    </li>
  );
}

export interface SwarmViewProps {
  /** null: not read yet. */
  snap: SwarmSnapshot | null;
  /** Now, on the PC's clock. */
  now: number;
  busy?: boolean;
  error?: string | null;
  onAct?: (action: SwarmAction) => void;
}

export function SwarmView({ snap, now, busy = false, error = null, onAct }: SwarmViewProps) {
  const h = snap ? swarmHealth(snap, now) : null;
  const s = snap?.state ?? null;
  const planner = coordWords(s?.coordMode ?? null);
  return (
    <section data-swarm-panel={h?.phase ?? "reading"} aria-label="Swarm" className="flex w-full min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-panel text-fg">
      <header className="flex flex-wrap items-center gap-2 px-3 pt-2.5">
        <h3 className="text-sm font-semibold">Swarm</h3>
        {h ? <Badge dot variant={TONE[h.phase]} data-swarm-phase="">{PHASE_WORDS[h.phase]}</Badge> : null}
        {h?.stalled && h.phase !== "stalled" ? <Badge variant="down" data-swarm-stall=""><TriangleAlert className="size-3" />Stalled</Badge> : null}
        {snap && h && h.phase !== "none" ? (
          <Button
            size="sm" className="ml-auto" data-swarm-toggle={snap.stop ? "resume" : "pause"} variant={snap.stop ? "primary" : "default"} loading={busy}
            disabled={!snap.canControl || h.phase === "off"}
            title={!snap.canControl ? "Only the Builder on the swarm's own PC can do this" : snap.stop ? "Let the swarm start new work" : "Finish what is running, start nothing new"}
            onClick={() => onAct?.(snap.stop ? "resume" : "pause")}
          >
            {busy ? null : snap.stop ? <Play /> : <Pause />}{snap.stop ? "Resume" : "Pause"}
          </Button>
        ) : null}
      </header>
      <p data-swarm-line="" role="status" className="px-3 pb-2.5 pt-1 text-xs text-fg-muted">
        {!snap || !h ? (error ? "Could not read the swarm." : "Reading the swarm…") : !snap.available ? "The swarm shows only in the Builder on the PC it runs on." : phaseLine(h)}
      </p>
      {h && h.quotaLeftMs > 0 && h.phase !== "paused" && h.phase !== "off" ? (
        <div data-swarm-quota="" className="flex items-baseline justify-between border-t border-border bg-info/12 px-3 py-2 text-xs text-info">
          <span>Limit resets in</span><span className="num text-sm font-semibold">{spanWords(h.quotaLeftMs)}</span>
        </div>
      ) : null}
      {error ? <p data-swarm-error="" role="alert" className="border-t border-border px-3 py-2 text-xs text-down">{error}</p> : null}
      {s && h && h.phase !== "paused" && h.phase !== "off" ? <ul>{s.domains.map((d) => <DomainRow key={d.id} d={d} />)}</ul> : null}
      {s ? (
        <footer className="flex flex-wrap gap-x-3 gap-y-0.5 border-t border-border px-3 py-2 text-plain text-fg-faint">
          <span>{s.integrated} merged</span>
          {s.dropped ? <span>{s.dropped} dropped</span> : null}
          {s.maxWorkers ? <span>up to {s.maxWorkers} at once</span> : null}
          <span>{s.perpetual ? "runs until paused" : "runs a set number of waves"}</span>
          {planner ? <span>{planner}</span> : null}
        </footer>
      ) : null}
    </section>
  );
}

export function SwarmPanel() {
  const [got, setGot] = React.useState<{ snap: SwarmSnapshot; skew: number } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const clock = useClock(1000);
  /* Only the newest request may draw: a read that left before a press must not undo it. */
  const turn = React.useRef(0);

  const ask = React.useCallback(async (action?: SwarmAction) => {
    const mine = ++turn.current;
    try {
      const res = await fetch("/api/swarm", action ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) } : { cache: "no-store" });
      const body = (await res.json().catch(() => null)) as (SwarmSnapshot & { error?: string }) | null;
      if (mine !== turn.current) return;
      if (!res.ok || !body) { setError(body?.error ?? "The Builder did not answer about the swarm."); return; }
      setGot({ snap: body, skew: body.readAt - Date.now() });
      setError(null);
    } catch {
      if (mine === turn.current) setError("The Builder did not answer about the swarm.");
    }
  }, []);

  const pressing = React.useRef(false);
  React.useEffect(() => {
    const read = () => { if (!document.hidden && !atRest("calm") && !pressing.current) void ask(); };
    void ask();
    const t = window.setInterval(read, POLL_MS);
    const off = onRest("calm", (rest) => { if (!rest) read(); });
    return () => { window.clearInterval(t); off(); turn.current++; };
  }, [ask]);

  const act = async (action: SwarmAction) => {
    if (pressing.current) return;
    pressing.current = true;
    setBusy(true);
    await ask(action);
    pressing.current = false;
    setBusy(false);
  };

  return <SwarmView snap={got?.snap ?? null} now={Math.max(clock + (got?.skew ?? 0), got?.snap.readAt ?? 0)} busy={busy} error={error} onAct={(a) => void act(a)} />;
}

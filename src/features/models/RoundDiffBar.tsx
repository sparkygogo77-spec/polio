"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { Button, Textarea, VirtualList } from "@/core/ui";
import {
  buildRoundScrapAction, diffModelVersions, rankBestPieces, scrapReasons,
  type ModelVersion, type ScrapReason, type PartHighlight, type Benchmark,
} from "./roundDiff";

type Action = ReturnType<typeof buildRoundScrapAction>;
type Card = PartHighlight | Benchmark;

export interface RoundDiffBarProps {
  roundId: string;
  prev: ModelVersion;
  next: ModelVersion;
  /** Versions preceding prev, oldest first. */
  history?: readonly ModelVersion[];
  referenceNote?: string;
  /** Preview a part in its source version without changing the active model. */
  onHighlight: (card: Card | null) => void;
  /** POST one body to /lanes/press and return the Helper result. */
  onPress: (body: Action["presses"][number]) => Promise<{ ok: boolean; error?: string }>;
}

const signed = (n: number | null) => n == null ? "—" : n > 0 ? `+${n}` : String(n);
const cardKey = (c: Card) => JSON.stringify(["kind" in c ? c.kind : "best", c.versionId, c.partId]);
const panel = "pointer-events-auto rounded-lg border border-border bg-panel p-1.5 shadow-lg text-plain";

export function RoundDiffBar(props: RoundDiffBarProps) {
  return <Overlay key={props.roundId} {...props} />;
}

function Overlay({ prev, next, history = [], onHighlight, ...props }: RoundDiffBarProps) {
  const diff = diffModelVersions(prev, next);
  const best = rankBestPieces([...history, prev, next]);
  const [selected, select] = useState<string | null>(null);

  function rail(title: string, items: Card[], side: string) {
    if (!items.length) return null;
    return (
      <section className={`${panel} absolute top-[12%] w-40 max-w-[38%] ${side}`}>
        <h3 className="px-1 pb-1 font-medium">{title} · {items.length}</h3>
        <VirtualList items={items} getKey={cardKey} estimateSize={28}
          className="h-auto max-h-[32vh]"
          renderItem={card => {
            const active = selected === cardKey(card);
            const label = "kind" in card
              ? `${card.kind} · ${card.previousId ? card.previousId + " → " : ""}${card.partId}`
              : `${card.score} ★ ${card.partId} · ${card.versionId}`;
            return (
              <Button size="xs" className="mb-1 w-full justify-start" title={label}
                aria-pressed={active} variant={active ? "primary" : "kind" in card ? "default" : "up"}
                onClick={() => {
                  select(active ? null : cardKey(card));
                  onHighlight(active ? null : card);
                }}>
                <span className="truncate">{label}</span>
              </Button>
            );
          }} />
      </section>
    );
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {rail("Changes", diff.highlights, "left-2")}
      {rail("Best pieces", best, "right-2")}
      <div className={`${panel} absolute bottom-2 left-1/2 flex max-h-[60%] w-max max-w-[96%] -translate-x-1/2 flex-col gap-1 overflow-auto`}>
        <div className="flex flex-wrap items-center justify-center gap-2 tabular-nums">
          <strong>{prev.id} → {next.id}</strong>
          <span>Boxes {signed(diff.boxCount)}</span>
          <span>Faces {signed(diff.faces)}</span>
          <span>Clips {signed(diff.clipCount)}</span>
          <span>Rating {signed(diff.rating)}</span>
        </div>
        <ScrapControls {...props} />
      </div>
    </div>
  );
}

function ScrapControls({ roundId, referenceNote, onPress }: Pick<RoundDiffBarProps, "roundId" | "referenceNote" | "onPress">) {
  const [note, setNote] = useState(referenceNote ?? "");
  const [reason, setReason] = useState<ScrapReason>("retry_new_inspo");
  const [phase, setPhase] = useState<"idle" | "edit" | "queued" | "sending" | "partial" | "done">("idle");
  const [error, setError] = useState("");
  const [action, setAction] = useState<Action | null>(null);

  async function send(request: Action, noteSaved: boolean) {
    setPhase("sending");
    setError("");
    try {
      for (const press of request.presses) {
        if (noteSaved && press.kind === "note") continue;
        const result = await onPress(press);
        if (!result.ok) throw new Error(result.error || "Helper rejected the request");
        noteSaved = true;
      }
      setPhase("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Helper unavailable");
      setPhase(noteSaved ? "partial" : "edit");
    }
  }

  // The Helper has no inverse press. Undo cancels both writes before dispatch.
  const dispatchQueued = useEffectEvent((request: Action) => void send(request, false));
  useEffect(() => {
    if (phase !== "queued" || !action) return;
    const timer = window.setTimeout(() => dispatchQueued(action), 5000);
    return () => window.clearTimeout(timer);
  }, [phase, action]);

  return (
    <div className="flex flex-wrap items-center justify-center gap-1" aria-live="polite">
      {error && <span role="alert" className="w-full text-down">{error}</span>}
      {phase === "idle" && <Button variant="danger" size="xs" onClick={() => setPhase("edit")}>Scrap Whole Round</Button>}
      {phase === "edit" && <>
        {Object.entries(scrapReasons).map(([key, name]) =>
          <Button key={key} size="xs" variant={reason === key ? "subtle" : "ghost"}
            aria-pressed={reason === key} onClick={() => setReason(key as ScrapReason)}>{name}</Button>)}
        <Textarea rows={2} aria-label="Reference note" placeholder="New reference or direction" value={note}
          onChange={e => setNote(e.target.value)} />
        <Button size="xs" onClick={() => { setError(""); setPhase("idle"); }}>Cancel</Button>
        <Button size="xs" variant="danger" onClick={() => {
          try {
            setAction(buildRoundScrapAction(roundId, reason, note));
            setError("");
            setPhase("queued");
          } catch (e) { setError(e instanceof Error ? e.message : "Invalid round"); }
        }}>Retry From New Inspo</Button>
      </>}
      {phase === "queued" && <>Sending in 5 seconds <Button size="xs" onClick={() => setPhase("edit")}>Undo</Button></>}
      {phase === "sending" && "Sending…"}
      {phase === "partial" && action && <>Note saved <Button size="xs" onClick={() => void send(action, true)}>Retry scrap</Button></>}
      {phase === "done" && "Round scrapped · Retry requested"}
    </div>
  );
}

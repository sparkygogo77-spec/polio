"use client";
/**
 * 🕹 CONSOLE part 4 (J, 27 Nov 2026: "this is where im going to need outputs graphed in the very workspace above the
 * box i drew"): a row of small graphs standing on the console's top edge, over the board.
 *
 * Starts with what the Builder already reads (the lanes feed):
 * - Context: each working chat's context use over time, sampled each time the feed is read (kept for this tab);
 * - Merges: the last merges, one tick each, coloured by state (merged, waiting, failed);
 * - Checks: the checks the chats left for J, done against waiting.
 * Each graph is also a piece J can drag into a New console (`OutputCard`).
 */
import * as React from "react";
import { readLanes, startLive, useLive } from "@/features/agents/feed";
import { STATE_COLOUR, type LaneChat, type LanesFeed } from "@/features/agents/lanes";
import { dragPiece } from "./drag";

type Sample = { t: number; pct: number };
const SAMPLE_KEY = "polio:console:context";
const MAX = 90;
const readSamples = (): Record<string, Sample[]> => { try { return JSON.parse(sessionStorage.getItem(SAMPLE_KEY) ?? "{}"); } catch { return {}; } };
const keepSamples = (s: Record<string, Sample[]>) => { try { sessionStorage.setItem(SAMPLE_KEY, JSON.stringify(s)); } catch { /* full or private */ } };

const chatsOf = (feed: LanesFeed | null): LaneChat[] => (feed?.coordinators ?? []).flatMap((c) => c.chats).filter((c) => !c.archived && !c.hidden);

function useContextSamples(feed: LanesFeed | null, readAt: number) {
  const [samples, setSamples] = React.useState<Record<string, Sample[]>>({});
  React.useEffect(() => { setSamples(readSamples()); }, []);
  React.useEffect(() => {
    if (!feed || !readAt) return;
    setSamples((was) => {
      const next = { ...was };
      for (const c of chatsOf(feed)) {
        if (typeof c.contextPct !== "number") continue;
        const row = (next[c.id] ?? []).filter((s) => s.t !== readAt);
        row.push({ t: readAt, pct: c.contextPct });
        next[c.id] = row.slice(-MAX);
      }
      keepSamples(next);
      return next;
    });
  }, [feed, readAt]);
  return samples;
}

const W = 196, H = 46;
function Line({ points, colour }: { points: Sample[]; colour: string }) {
  if (points.length < 1) return null;
  const t0 = points[0]!.t, t1 = Math.max(t0 + 1, points[points.length - 1]!.t);
  const xy = points.map((p) => `${(((p.t - t0) / (t1 - t0)) * W).toFixed(1)},${(H - (Math.min(100, p.pct) / 100) * H).toFixed(1)}`);
  if (xy.length === 1) xy.unshift(`0,${xy[0]!.split(",")[1]}`);
  return <polyline points={xy.join(" ")} fill="none" stroke={colour} strokeWidth={1.6} strokeLinejoin="round" />;
}

function Card({ name, value, children, id }: { name: string; value: string; children: React.ReactNode; id: OutputId }) {
  return (
    <div data-console-output={id} draggable onDragStart={(e) => dragPiece(e, `out:${id}`)} title="Drag into a New console to keep this graph there"
      className="pointer-events-auto flex w-[220px] cursor-grab flex-col gap-1 rounded-md border border-white/15 bg-black/75 px-2.5 py-1.5 shadow-[0_0_12px_rgba(0,0,0,0.5)]">
      <div className="flex items-baseline justify-between gap-2 text-[11px] font-semibold tracking-wide text-white/85">
        <span>{name}</span><span className="num text-white/60">{value}</span>
      </div>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="overflow-visible" aria-hidden>
        <line x1={0} x2={W} y1={H} y2={H} stroke="rgba(255,255,255,0.18)" />
        {children}
      </svg>
    </div>
  );
}

const MERGE_COLOUR = (state: string) => (/merged|done|live/i.test(state) ? "#3dffae" : /fail|red|conflict/i.test(state) ? "#ff4d4d" : "#ffb547");

export type OutputId = "context" | "merges" | "checks";
export const OUTPUTS: OutputId[] = ["context", "merges", "checks"];

function useFeed() {
  const lanes = useLive((s) => s.lanes);
  React.useEffect(() => { startLive(); void readLanes(); }, []);
  return lanes;
}

function ContextCard() {
  const lanes = useFeed();
  const samples = useContextSamples(lanes.feed, lanes.readAt);
  const chats = chatsOf(lanes.feed).filter((c) => c.state === "work" || c.state === "need").slice(0, 4);
  const top = chats.reduce((m, c) => Math.max(m, c.contextPct ?? 0), 0);
  return (
    <Card id="context" name="Chats' context" value={chats.length ? `${chats.length} working · top ${Math.round(top)}%` : "no chats read"}>
      {chats.map((c) => <Line key={c.id} points={samples[c.id] ?? []} colour={STATE_COLOUR[c.state]} />)}
    </Card>
  );
}
function MergesCard() {
  const merges = (useFeed().feed?.merges ?? []).slice(-14);
  return (
    <Card id="merges" name="Merges" value={merges.length ? `last ${merges.length}` : "none read"}>
      {merges.map((m, i) => {
        const w = W / Math.max(merges.length, 1);
        return <rect key={`${m.n}-${i}`} x={i * w + 1} y={8} width={Math.max(2, w - 3)} height={H - 8} rx={2} fill={MERGE_COLOUR(m.state)} opacity={0.85}><title>{`#${m.n} ${m.title} (${m.state})`}</title></rect>;
      })}
    </Card>
  );
}
function ChecksCard() {
  const checks = useFeed().feed?.checks ?? [];
  const done = checks.filter((c) => c.checked).length;
  return (
    <Card id="checks" name="Checks for you" value={checks.length ? `${done} of ${checks.length} looked at` : "none"}>
      {checks.length ? (
        <>
          <rect x={0} y={H / 2 - 7} width={W} height={14} rx={7} fill="rgba(255,255,255,0.12)" />
          <rect x={0} y={H / 2 - 7} width={(done / checks.length) * W} height={14} rx={7} fill="#3dffae" />
        </>
      ) : null}
    </Card>
  );
}

export function OutputCard({ id }: { id: OutputId }) {
  return id === "context" ? <ContextCard /> : id === "merges" ? <MergesCard /> : <ChecksCard />;
}

export function ConsoleOutputs({ lift = 0, only }: { lift?: number; only?: OutputId[] }) {
  const list = only ?? OUTPUTS;
  if (!list.length) return null;
  return (
    <div data-console-outputs="" className="pointer-events-none absolute bottom-full right-3 z-20 mb-2 flex items-end gap-2" style={{ transform: `translateY(${-lift}px)` }}>
      {list.map((id) => <OutputCard key={id} id={id} />)}
    </div>
  );
}

"use client";
/**
 * 🕹 CONSOLE part 4 (J, 27 Nov 2026: "this is where im going to need outputs graphed in the very workspace above the
 * box i drew"): a row of small graphs standing on the console's top edge, over the board.
 *
 * Starts with what the Builder already reads (the lanes feed):
 * - Context: each working chat's context use over time, sampled each time the feed is read (kept for this tab).
 * (🕹 CONSOLE3 P3.1, J 28 Nov 2026: the Merges and "Checks for you" graphs are gone.)
 * Each graph is also a piece J can drag into a New console (`OutputCard`).
 */
import * as React from "react";
import { readLanes, startLive, useLive } from "@/features/agents/feed";
import { type LaneChat, type LanesFeed } from "@/features/agents/lanes";
import { dragPiece } from "./drag";
import { chatColours } from "./chatColour";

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
function Line({ points, colour, id }: { points: Sample[]; colour: string; id: string }) {
  if (points.length < 1) return null;
  const t0 = points[0]!.t, t1 = Math.max(t0 + 1, points[points.length - 1]!.t);
  const xy = points.map((p) => `${(((p.t - t0) / (t1 - t0)) * W).toFixed(1)},${(H - (Math.min(100, p.pct) / 100) * H).toFixed(1)}`);
  if (xy.length === 1) xy.unshift(`0,${xy[0]!.split(",")[1]}`);
  return <polyline data-console-context-line={id} points={xy.join(" ")} fill="none" stroke={colour} strokeWidth={1.6} strokeLinejoin="round" />;
}

function Card({ name, value, children, id, keyRow }: { name: string; value: string; children: React.ReactNode; id: OutputId; keyRow?: React.ReactNode }) {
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
      {keyRow}
    </div>
  );
}

/**
 * 🕹 CONSOLE3 P3.2 (J, 28 Nov 2026): one line per chat, each in that chat's own colour, never its state's, and a key
 * of the chats' emoji under the lines, each in its line's colour. The colour comes from the chat's code word (or its
 * id), so a chat keeps it from one read to the next; two chats on the graph never share one.
 */
export type OutputId = "context";
export const OUTPUTS: OutputId[] = ["context"];

function useFeed() {
  const lanes = useLive((s) => s.lanes);
  React.useEffect(() => { const leave = startLive(); void readLanes(); return leave; }, []);
  return lanes;
}

function ContextCard() {
  const lanes = useFeed();
  const samples = useContextSamples(lanes.feed, lanes.readAt);
  const chats = chatsOf(lanes.feed).filter((c) => (c.state === "work" || c.state === "need") && typeof c.contextPct === "number").slice(0, 4);
  const colour = chatColours(chats);
  const top = chats.reduce((m, c) => Math.max(m, c.contextPct ?? 0), 0);
  return (
    <Card id="context" name="Chats' context" value={chats.length ? `${chats.length} working · top ${Math.round(top)}%` : "no chats read"}
      keyRow={chats.length ? (
        <div data-console-context-key="" className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] leading-4">
          {chats.map((c) => (
            <span key={c.id} data-console-context-chat={c.code || c.id} data-colour={colour[c.id]} title={`${c.emoji ?? ""} ${c.code || c.name}: ${Math.round(c.contextPct ?? 0)}% context`.trim()}
              className="inline-flex items-center gap-1 rounded px-1" style={{ color: colour[c.id], boxShadow: `inset 0 -2px 0 ${colour[c.id]}` }}>
              <span aria-hidden>{c.emoji || "•"}</span><span className="num">{Math.round(c.contextPct ?? 0)}%</span>
            </span>
          ))}
        </div>
      ) : null}>
      {chats.map((c) => <Line key={c.id} id={c.id} points={samples[c.id] ?? []} colour={colour[c.id]!} />)}
    </Card>
  );
}

export function OutputCard({ id }: { id: OutputId }) {
  return id === "context" ? <ContextCard /> : null;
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

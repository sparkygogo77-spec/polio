"use client";
/**
 * 📊 BENCH: the view. A ring of the possible causes on the left (sized by share, the biggest lit, one
 * plain line under it) and a task-manager list on the right (what is using the Builder and the PC,
 * each with its CPU %, RAM and GPU). Everything drawn here comes from `ring()` in probes.ts.
 *
 * Mounted only while open: it starts the sampler, looks every two seconds, and stops it on the way out.
 */
import * as React from "react";
import { cn } from "@/core/lib/cn";
import { bytes, ring, type Ring, type Row, type Segment } from "./probes";
import { startSampler, type PcState } from "./sample";
import { chatRing, type ChatRing, type ChatWho } from "./chats";
import { readLanes, useLive } from "@/features/agents/feed";
import { STATE_COLOUR } from "@/features/agents/lanes";
import type { PcNow } from "./probes";

const EVERY_MS = 2000, FIRST_MS = 700;
const R = 62, STROKE = 14, SIZE = 168, C = 2 * Math.PI * R, GAP = 3;

const one = (n: number | null) => (n === null ? "" : `${n < 10 ? n.toFixed(1) : Math.round(n)}%`);

function RingView({ segments, top }: { segments: Segment[]; top: Segment | null }) {
  const [over, setOver] = React.useState<string | null>(null);
  const shown = segments.find((s) => s.id === over) ?? top;
  let at = 0;
  return (
    <div data-bench-ring="" className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label="What could be slowing the Builder, by share">
        <g transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}>
          {segments.map((s) => {
            const len = (s.pct / 100) * C, start = at;
            at += len;
            const bright = s.lit || s.id === over;
            return (
              <circle
                key={s.id}
                data-bench-seg={s.id}
                data-pct={s.pct.toFixed(2)}
                data-lit={s.lit}
                cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none"
                stroke={s.colour}
                strokeWidth={s.lit ? STROKE + 5 : STROKE}
                strokeDasharray={`${Math.max(0.5, len - GAP)} ${C}`}
                strokeDashoffset={-start}
                opacity={bright ? 1 : top ? 0.38 : 0.6}
                style={{ transition: "stroke-dasharray .5s, stroke-dashoffset .5s, opacity .2s, stroke-width .2s", filter: s.lit ? `drop-shadow(0 0 6px ${s.colour})` : undefined, cursor: "default" }}
                onPointerEnter={() => setOver(s.id)}
                onPointerLeave={() => setOver((o) => (o === s.id ? null : o))}
              />
            );
          })}
        </g>
      </svg>
      {/* The words stay in the black middle; the colour never runs under them. */}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-9 text-center">
        <span className="text-plain font-semibold leading-tight" style={{ color: shown?.colour }}>{shown ? shown.name : "Calm"}</span>
        <span className="num text-fine leading-tight text-fg-muted">{shown ? `${Math.round(shown.share * 100)}%` : ""}</span>
      </div>
    </div>
  );
}

function Causes({ segments }: { segments: Segment[] }) {
  return (
    <ul data-bench-causes="" className="flex min-w-0 flex-1 flex-col gap-px">
      {[...segments].sort((a, b) => b.share - a.share).map((s) => (
        <li key={s.id} data-bench-cause={s.id} title={s.text} className={cn("flex items-center gap-1.5 text-fine leading-[18px]", s.lit ? "text-fg" : "text-fg-muted")}>
          <span className="size-2 shrink-0 rounded-full" style={{ background: s.colour, boxShadow: s.lit ? `0 0 6px ${s.colour}` : undefined, opacity: s.lit ? 1 : 0.7 }} />
          <span className={cn("shrink-0", s.lit && "font-semibold")}>{s.name}</span>
          <span className="min-w-0 flex-1 truncate text-fg-faint">{s.text}</span>
          <span className="num shrink-0 pl-1" style={{ color: s.lit ? s.colour : undefined }}>{Math.round(s.share * 100)}%</span>
        </li>
      ))}
    </ul>
  );
}

function ListRow({ row, memTotal }: { row: Row; memTotal: number | null }) {
  const share = row.memBytes !== null && memTotal ? (row.memBytes / memTotal) * 100 : null;
  return (
    <tr data-bench-row={row.id} className="border-t border-border/50 text-fine leading-[22px]">
      <td className="max-w-[230px] truncate pr-2 text-fg" title={row.note ? `${row.name}: ${row.note}` : row.name}>
        {row.name}
        {row.note ? <span className="pl-1.5 text-fg-faint">{row.note}</span> : null}
      </td>
      <td className="num w-12 pr-2 text-right" style={{ color: row.cpu !== null && row.cpu >= 10 ? "#ff5a4f" : undefined }}>{one(row.cpu)}</td>
      <td className="num w-[104px] pr-2 text-right" style={{ color: share !== null && share >= 15 ? "#ffd23d" : undefined }}>
        {row.memBytes === null ? "" : bytes(row.memBytes)}
        {share !== null ? <span className="pl-1 text-fg-faint">{one(share)}</span> : null}
      </td>
      <td className="num w-10 text-right text-fg-muted">{row.gpu ? one(row.gpu) : ""}</td>
    </tr>
  );
}

/* ---- 📊 BENCH2: your Claude chats, each in its colour with its emoji ---- */
const ER = 80; // where the emoji sit: just outside the ring, beside their segment

function ChatRingView({ r }: { r: ChatRing }) {
  const [over, setOver] = React.useState<string | null>(null);
  const shown = r.segs.find((s) => s.id === over) ?? null;
  let at = 0;
  return (
    <div data-bench-chat-ring="" className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label="What each Claude chat uses">
        <g transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}>
          {r.segs.map((s) => {
            const len = (s.pct / 100) * C, start = at;
            at += len;
            return (
              <circle key={s.id} data-bench-chat-seg={s.id} data-pct={s.pct.toFixed(2)} data-colour={s.colour} data-other={s.other}
                cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke={s.colour} strokeWidth={s.id === over ? STROKE + 4 : STROKE}
                strokeDasharray={`${Math.max(0.5, len - (r.segs.length > 1 ? GAP : 0))} ${C}`} strokeDashoffset={-start}
                opacity={over && s.id !== over ? 0.45 : 1}
                style={{ transition: "stroke-dasharray .5s, stroke-dashoffset .5s, opacity .2s, stroke-width .2s", filter: s.other ? undefined : `drop-shadow(0 0 4px ${s.colour})` }}
                onPointerEnter={() => setOver(s.id)} onPointerLeave={() => setOver((o) => (o === s.id ? null : o))} />
            );
          })}
        </g>
        {(() => {
          let a = 0;
          return r.segs.map((s) => {
            const mid = ((a + s.pct / 2) / 100) * 2 * Math.PI - Math.PI / 2;
            a += s.pct;
            if (!s.emoji || s.pct < 4) return null;
            return <text key={s.id} data-bench-chat-icon={s.id} x={SIZE / 2 + ER * Math.cos(mid)} y={SIZE / 2 + ER * Math.sin(mid)} textAnchor="middle" dominantBaseline="central" fontSize={12}>{s.emoji}</text>;
          });
        })()}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-9 text-center">
        {shown ? (
          <>
            <span className="text-plain font-semibold leading-tight" style={{ color: shown.colour }}>{shown.emoji} {shown.code}</span>
            <span className="num text-fine leading-tight text-fg-muted">{Math.round(shown.pct)}%</span>
          </>
        ) : r.middle ? (
          <>
            <span data-bench-chat-middle={r.middle.kind} className="num font-semibold leading-tight text-fg" style={{ fontSize: 20 }}>{Math.round(r.middle.pct)}% {r.middle.kind}</span>
            <span data-bench-chat-amount="" className="num text-fine leading-tight text-fg-muted">{r.middle.amount}</span>
          </>
        ) : <span className="text-fine text-fg-muted">No chats</span>}
      </div>
    </div>
  );
}

function ChatList({ r, memTotal }: { r: ChatRing; memTotal: number }) {
  return (
    <ul data-bench-chats="" className="flex min-w-0 flex-1 flex-col gap-px">
      <li className="flex items-center gap-1.5 text-fine leading-[18px] text-fg-faint">
        <span className="min-w-0 flex-1">Your Claude chats, with all they run</span>
        <span className="w-11 text-right">CPU</span><span className="w-[92px] text-right">RAM</span><span className="w-9 text-right">GPU</span>
      </li>
      {r.segs.map((s) => (
        <li key={s.id} data-bench-chat={s.id} className="flex items-center gap-1.5 text-fine leading-[20px] text-fg">
          <span className="size-2 shrink-0 rounded-full" style={{ background: s.colour, boxShadow: s.other ? undefined : `0 0 6px ${s.colour}` }} />
          <span className="min-w-0 flex-1 truncate" style={{ color: s.other ? "var(--color-fg-muted, #aaa)" : undefined }}>{s.emoji ? `${s.emoji} ` : ""}<b className="font-semibold">{s.code}</b>{s.count > 1 ? <span className="pl-1 text-fg-faint">×{s.count}</span> : null}</span>
          <span className="num w-11 shrink-0 text-right" style={{ color: s.cpu !== null && s.cpu >= 10 ? "#ff5a4f" : undefined }}>{one(s.cpu)}</span>
          <span className="num w-[92px] shrink-0 text-right">{bytes(s.memBytes)}{memTotal ? <span className="pl-1 text-fg-faint">{one((s.memBytes / memTotal) * 100)}</span> : null}</span>
          <span className="num w-9 shrink-0 text-right text-fg-muted">{s.gpu ? one(s.gpu) : ""}</span>
        </li>
      ))}
    </ul>
  );
}

const CHAT_NOTE = "Your Claude chats' use needs the Polio Helper update.";

function useChatWho(): (chat: string) => ChatWho | null {
  const feed = useLive((s) => s.lanes.feed);
  React.useEffect(() => { if (!feed) void readLanes(); }, [feed]);
  return React.useCallback((id: string) => {
    for (const c of feed?.coordinators ?? []) {
      const x = c.chats.find((y) => y.id === id);
      if (x) return { emoji: x.emoji ?? "", code: (x.code || x.name).toUpperCase().slice(0, 16), colour: STATE_COLOUR[x.state] };
      if (c.id === id) return { emoji: "", code: c.name.slice(0, 16), colour: STATE_COLOUR.work };
    }
    return null;
  }, [feed]);
}

function Chats({ pc, state }: { pc: PcNow | null; state: PcState | null }) {
  const who = useChatWho();
  const r = React.useMemo(() => (pc?.chats ? chatRing(pc.chats, pc.cores, pc.memTotal, who) : null), [pc, who]);
  /* No Helper at all: the one Helper line under the ring already says so for both halves. */
  if (state !== "ok" || !pc) return null;
  if (!r) return <p data-bench-chat-note="" className="text-fine text-fg-muted">{CHAT_NOTE}</p>;
  return (
    <div data-bench-chat-block="" className="flex items-center gap-3">
      <ChatRingView r={r} />
      <ChatList r={r} memTotal={pc.memTotal} />
    </div>
  );
}

const HELPER_NOTE: Record<Exclude<PcState, "ok">, string> = {
  none: "PC numbers and your Claude chats need the Polio Helper running: this is the Builder's half only.",
  old: "PC numbers and your Claude chats need the Polio Helper update: this is the Builder's half only.",
};

export function BenchPanel() {
  const [now, setNow] = React.useState<{ ring: Ring; memTotal: number | null; state: PcState | null; pc: PcNow | null } | null>(null);
  React.useEffect(() => {
    const s = startSampler();
    const look = () => { const snap = s.take(); setNow({ ring: ring(snap), memTotal: snap.pc?.memTotal ?? null, state: s.pcState(), pc: snap.pc }); };
    const first = setTimeout(look, FIRST_MS);
    const every = setInterval(look, EVERY_MS);
    return () => { clearTimeout(first); clearInterval(every); s.stop(); };
  }, []);

  const r = now?.ring;
  return (
    <div data-bench-panel="" className="flex w-[640px] max-w-[calc(100vw-32px)] flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="text-plain font-semibold text-fg">Bench</span>
        <span className="text-fine text-fg-faint">reads only, every 2 s while open</span>
      </div>
      {!r ? <div className="py-10 text-center text-fine text-fg-muted">Looking…</div> : (
        <>
          <div className="flex items-center gap-3">
            <RingView segments={r.segments} top={r.top} />
            <Causes segments={r.segments} />
          </div>
          <p data-bench-line="" className="text-plain leading-snug text-fg" style={r.top ? { borderLeft: `2px solid ${r.top.colour}`, paddingLeft: 8 } : undefined}>{r.line}</p>
          {now.state && now.state !== "ok" ? <p data-bench-helper-note="" className="text-fine text-fg-muted">{HELPER_NOTE[now.state]}</p> : null}
          <Chats pc={now.pc} state={now.state} />
          <div data-bench-list="" className="max-h-[220px] overflow-y-auto rounded-md border border-border/60 px-2">
            <table className="w-full border-collapse">
              <thead>
                <tr className="text-fine leading-[22px] text-fg-faint">
                  <th className="text-left font-normal">Using your PC and the Builder</th>
                  <th className="pr-2 text-right font-normal">CPU</th>
                  <th className="pr-2 text-right font-normal">RAM</th>
                  <th className="text-right font-normal">GPU</th>
                </tr>
              </thead>
              <tbody>{r.rows.map((row) => <ListRow key={row.id} row={row} memTotal={now.memTotal} />)}</tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

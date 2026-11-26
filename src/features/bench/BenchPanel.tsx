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

const HELPER_NOTE: Record<Exclude<PcState, "ok">, string> = {
  none: "PC numbers need the Polio Helper running: this is the Builder's half only.",
  old: "PC numbers need the Polio Helper update: this is the Builder's half only.",
};

export function BenchPanel() {
  const [now, setNow] = React.useState<{ ring: Ring; memTotal: number | null; state: PcState | null } | null>(null);
  React.useEffect(() => {
    const s = startSampler();
    const look = () => { const snap = s.take(); setNow({ ring: ring(snap), memTotal: snap.pc?.memTotal ?? null, state: s.pcState() }); };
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
          <div data-bench-list="" className="max-h-[300px] overflow-y-auto rounded-md border border-border/60 px-2">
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

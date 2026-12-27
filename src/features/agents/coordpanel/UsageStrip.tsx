"use client";
/**
 * 🧭 FABLEPANEL item 6: one slim row at the top of the coordinator chat, always there: Claude's 5-hour, weekly and Fable
 * use with when each resets, and Neon (Gemini) working or out. Red at 90%+. Read from the Helper every four seconds while shown.
 */
import * as React from "react";
import { Button } from "@/core/ui";
import { HELPER_ORIGIN } from "../context";
import { pollHelper, readSince, sinceStart } from "../since";
import { useLive } from "../feed";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { tok } from "../graph/tokenLay";
import { aggregateUsage, recentUsage, usageFeedOf, usageIndex, type UsageFeed } from "../cpages/modelUsage";
import { deskTitleOf } from "../cpages/agentchats/store";
import { compactModels, hourWords, usageTop } from "./usageTop";

const READ_MS = 4_000, RED = "#ff6b6b", INK = "#e9e4f5", DIM = "#8c85a0";

// Multiple open coordinator panels share a single Helper request.
const drawers = new Set<(data: UsageFeed) => void>();
let stop: (() => void) | null = null;
/* ⚡ ROWSONLY: 609 KB every 4 s was nearly always the same list: the Helper says so in a few bytes, and the last one stands. */
const since = sinceStart();
let latest: UsageFeed = {};
let latestAt = 0;
async function readUsage(signal: AbortSignal): Promise<boolean> {
  const j = await readSince<UsageFeed>(`${HELPER_ORIGIN}/lanes/usage`, since, { signal });
  if (!j) return false;
  if (j !== "same") latest = usageFeedOf(j);
  latestAt = Date.now();
  if (Object.keys(latest).length) for (const draw of [...drawers]) draw(latest);
  return true;
}
/** The first strip starts the reads; the last one to leave stops them and drops the one on its way. */
function watchUsage(draw: (data: UsageFeed) => void): () => void {
  drawers.add(draw);
  if (Date.now() - latestAt < 2 * READ_MS && Object.keys(latest).length) draw(latest);
  stop ??= pollHelper(readUsage, { every: READ_MS, wait: 10_000 });
  return () => { drawers.delete(draw); if (!drawers.size) { stop?.(); stop = null; } };
}
export function useUsageSnapshot() {
  const [raw, setRaw] = React.useState<UsageFeed>({});
  React.useEffect(() => {
    let snapshot: UsageFeed = {}, drawn: UsageFeed | null = null;
    const seen = new Map<string, number>();
    return watchUsage((data) => {
      const now = Date.now();
      /* The very list drawn already: its rows were seen again just now, and nothing draws. */
      if (data === drawn) { for (const id of seen.keys()) seen.set(id, now); return; }
      drawn = data;
      snapshot = recentUsage(snapshot, data, seen, now);
      setRaw(snapshot);
    });
  }, []);
  return raw;
}

export function useUsageFeed() {
  const raw = useUsageSnapshot();
  const feed = useLive(s => s.lanes.feed);
  const read = useTokenStore(s => s.read);
  const index = React.useMemo(() => {
    const records = usageIndex({ chats: raw.chats, codex: raw.codex });
    for (const group of feed?.coordinators ?? []) {
      if (group?.id) {
        const meta = records.get(group.id);
        const dt = meta?.namedAt ? undefined : deskTitleOf(group) || meta?.desktopTitle || undefined;
        if (meta || dt) {
          records.set(group.id, {
            ...meta,
            id: group.id,
            desktopTitle: dt,
            name: dt || meta?.name || group.name,
            code: group.code || meta?.code,
          });
        }
      }
      for (const lane of group.chats ?? []) {
        if (!lane?.id) continue;
        const meta = records.get(lane.id);
        /* A name J typed stands: the usage feed's desktop title does not come back over it. */
        const namedAt = lane.namedAt || meta?.namedAt || undefined;
        const dt = namedAt ? undefined : deskTitleOf(lane) || meta?.desktopTitle || undefined;
        records.set(lane.id, {
          ...meta,
          id: lane.id,
          desktopTitle: dt,
          namedAt,
          name: dt || (lane.namedAt ? lane.code || lane.name : meta?.name || lane.name),
          title: lane.title || meta?.title,
          code: lane.code || meta?.code,
          emoji: lane.emoji || meta?.emoji,
          model: meta?.model || lane.model,
          effort: meta?.effort || lane.effort,
          state: lane.state,
          contextPct: lane.contextPct ?? meta?.contextPct,
          turns: lane.turns ?? meta?.turns,
        });
      }
    }
    if (read?.ok) for (const chat of read.chats) {
      if (chat?.id) records.set(chat.id, { ...records.get(chat.id), ...chat, total: chat.total || records.get(chat.id)?.tokens || 0 });
    }
    // Apply the archive last so stale lane snapshots cannot reset completed runs.
    return raw.astraLog?.runs?.length ? usageIndex({ chats: [...records.values()], astraLog: raw.astraLog }) : records;
  }, [raw, read, feed]);
  return { raw, index };
}

export function UsageStrip({ tone }: { tone: string }) {
  useTokensLive();
  const { raw, index } = useUsageFeed();
  const top = usageTop(raw.plan, raw.neon, Date.now());
  /* The hour moves on by itself, also while the Helper's list stays the same. */
  const minute = Math.floor(Date.now() / 60_000);
  const rows = React.useMemo(() =>
    compactModels(aggregateUsage([...index.values()], Date.now(), raw.providers, "1h").rows), [raw, index, minute]);
  const runs = raw.astraLog?.runs;
  const totals = React.useMemo(() => raw.astraLog?.totals ?? (runs?.length ? {
    runs: runs.length,
    totalTokens: runs.reduce((sum, run) => sum + run.tokens, 0),
    sweetSpot: runs.filter(run => /sweet/i.test(run.workloadClass)).length,
    tooHeavy: runs.filter(run => /heavy/i.test(run.workloadClass)).length,
    tooLight: runs.filter(run => /light/i.test(run.workloadClass)).length,
  } : null), [raw.astraLog, runs]);
  const recent = React.useMemo(() => (runs ?? []).filter(run => Number.isFinite(run.tokens) && run.tokens >= 0)
    .sort((a,b) => Date.parse(a.completedAt) - Date.parse(b.completedAt)).slice(-16), [runs]);
  const peak = Math.max(1, ...recent.map(run => run.tokens));
  const [expanded, setExpanded] = React.useState(false);
  if (!top && !rows.length && !totals) return null;
  return (
    <div data-void-usage="" className="relative z-[2] min-w-0 shrink-0 text-small font-bold" data-stale={top?.stale ? "1" : undefined}
      style={{ color: INK, background: "rgba(0,0,0,.7)", boxShadow: `inset 0 -1px ${tone}33` }}>
      <Button size="xs" variant="ghost" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}
        className="flex w-full min-w-0 justify-start gap-2 px-2 tabular-nums" style={{ height: 24, minHeight: 24 }}>
        <span className="shrink-0" style={{ color: top?.stale ? "var(--warn)" : tone }}>Usage{top?.stale ? " (old)" : ""}</span>
        <span className="min-w-0 flex-1 truncate text-left">
          {top?.wins.map(w => <span key={w.label} className="mr-2" style={{ color: w.hot ? RED : INK }}>{w.short} {w.pct}%</span>)}
          {!top?.wins.length && (rows.length ? hourWords(rows, tok) : totals && "Astra, all time: " + tok(totals.totalTokens) + " tokens")}
        </span>
        {top?.neon && <span className="shrink-0" style={{ color: top.neon.out ? RED : "var(--up)" }}>Neon {top.neon.out ? "out" : "on"}</span>}
        <span aria-hidden>{expanded ? "▴" : "▾"}</span>
      </Button>
      {expanded && <div className="flex max-h-[22dvh] flex-wrap items-center gap-x-2 gap-y-1 overflow-y-auto overscroll-contain px-2 py-1 [overflow-wrap:anywhere]">
        {!!rows.length && <span className="text-fg-muted">Past hour</span>}
        {rows.map(r => (
          <span key={r.key} className="whitespace-normal tabular-nums" style={{ color: r.colour }}
            title={`${r.active} active · ${r.idle} idle · ${r.returned} returned · ${r.total.toLocaleString()} tokens in the past hour`}>
            {r.icon} {r.name} <b>{tok(r.total)}</b>{r.average !== null && (r.key === "medium" || r.key === "high") && <> · {Math.round(r.average)}% ctx</>}{r.weekly !== null ? ` · ${Math.round(r.weekly)}% wk` : r.active ? " · live" : ""}
          </span>
        ))}
        {totals && <span className="whitespace-normal text-fg-muted tabular-nums"
          title={["Astra history", totals.totalTokens.toLocaleString() + " tokens", totals.sweetSpot + " sweet", totals.tooHeavy + " heavy", totals.tooLight + " light"].join(" · ")}>
          ✦ Astra history · {totals.runs} runs · {tok(totals.totalTokens)} tokens
          {!!recent.length && <span role="img" aria-label="Tokens per completed run, newest on the right"
            className="ml-1 inline-flex h-3 items-end gap-px align-middle">
            {recent.map(run => <span key={run.id} title={[run.effort, run.tokens.toLocaleString() + " tokens",
              run.contextPct != null && run.contextPct + "% context", run.workloadClass].filter(Boolean).join(" · ")}
              className="w-1 rounded-sm bg-current" style={{height: Math.max(8, run.tokens / peak * 100) + "%",
                color: /heavy/i.test(run.workloadClass) ? "var(--down)" : /sweet/i.test(run.workloadClass) ? "var(--up)" : "var(--accent)"}}/>)}
          </span>}
        </span>}
        {top?.wins.map((w) => (
          <span key={w.label} data-usage-win={w.short} data-hot={w.hot ? "1" : undefined} title={`${w.label}: ${w.pct}% used${w.resets ? `, resets ${w.resets}` : ""}`} style={{ color: w.hot ? RED : INK, whiteSpace: "normal" }}>
            {w.short} <b style={{ fontWeight: 900 }}>{w.pct}%</b>{w.resets ? <span style={{ color: w.hot ? RED : DIM, fontWeight: 600 }}> · {w.resets}</span> : null}
          </span>
        ))}
        {top?.neon ? <span data-usage-neon={top?.neon.out ? "out" : "ok"} title={top?.neon.why} style={{ color: top?.neon.out ? RED : "#7dffb0", whiteSpace: "normal" }}>{top?.neon.words}</span> : null}
        {top?.age ? <span data-usage-age="" style={{ marginLeft: "auto", color: top?.stale ? "#ffc46b" : DIM, fontWeight: 600, whiteSpace: "normal" }}>{top?.age}</span> : null}
      </div>}
    </div>
  );
}

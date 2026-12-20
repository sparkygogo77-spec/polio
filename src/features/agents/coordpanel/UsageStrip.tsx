"use client";
/**
 * 🧭 FABLEPANEL item 6: one slim row at the top of the coordinator chat, always there: Claude's 5-hour, weekly and Fable
 * use with when each resets, and Neon (Gemini) working or out. Red at 90%+. Read from the Helper every minute while shown.
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../context";
import { useLive } from "../feed";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { tok } from "../graph/tokenLay";
import { aggregateUsage, usageIndex, type UsageFeed } from "../cpages/modelUsage";
import { compactModels, usageTop } from "./usageTop";

const READ_MS = 60_000, RED = "#ff6b6b", INK = "#e9e4f5", DIM = "#8c85a0";

// Multiple open coordinator panels share a single Helper request.
let pending: Promise<UsageFeed> | undefined;
let requested = 0;
export function useUsageFeed() {
  const [raw, setRaw] = React.useState<UsageFeed>({});
  React.useEffect(() => {
    let on = true;
    const read = async () => {
      if (document.hidden) return;
      if (!pending || Date.now() - requested >= READ_MS - 1000) {
        requested = Date.now();
        pending = fetch(`${HELPER_ORIGIN}/lanes/usage`, { cache: "no-store" })
          .then(async r => r.ok ? (await r.json()) ?? {} : {}).catch(() => ({}));
      }
      const data = await pending;
      if (on) setRaw(data);
    };
    void read();
    const t = window.setInterval(() => void read(), READ_MS);
    return () => { on = false; window.clearInterval(t); };
  }, []);
  const feed = useLive(s => s.lanes.feed);
  const read = useTokenStore(s => s.read);
  const index = React.useMemo(() => {
    const records = usageIndex(raw);
    for (const group of feed?.coordinators ?? []) for (const lane of group.chats ?? []) {
      if (!lane?.id) continue;
      const meta = records.get(lane.id);
      records.set(lane.id, { ...meta, id: lane.id, model: meta?.model || lane.model,
        effort: meta?.effort || lane.effort, state: lane.state, contextPct: lane.contextPct ?? meta?.contextPct,
        turns: lane.turns ?? meta?.turns });
    }
    if (read?.ok) for (const chat of read.chats) {
      if (chat?.id) records.set(chat.id, { ...records.get(chat.id), ...chat });
    }
    return records;
  }, [raw, read, feed]);
  return { raw, index };
}

export function UsageStrip({ tone }: { tone: string }) {
  useTokensLive();
  const { raw, index } = useUsageFeed();
  const top = usageTop(raw.plan, raw.neon, Date.now());
  const rows = React.useMemo(() =>
    compactModels(aggregateUsage([...index.values()], Date.now(), raw.providers).rows), [raw, index]);
  if (!top && !rows.length) return null;
  return (
    <div data-void-usage="" data-stale={top?.stale ? "1" : undefined} style={{ position: "relative", zIndex: 2, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px 10px", padding: "3px 12px", fontSize: 10.5, fontWeight: 700, color: INK, background: "rgba(0,0,0,.7)", borderBottom: `1px solid ${tone}33` }}>
      {rows.map(r => (
        <span key={r.key} className="whitespace-nowrap tabular-nums" style={{ color: r.colour }}
          title={`${r.active} active · ${r.idle} idle · ${r.returned} returned · ${r.total.toLocaleString()} tokens`}>
          {r.icon} {r.name} <b>{tok(r.total)}</b>{r.weekly !== null ? ` · ${Math.round(r.weekly)}% wk` : r.active ? " · live" : ""}
        </span>
      ))}
      {top?.wins.map((w) => (
        <span key={w.label} data-usage-win={w.short} data-hot={w.hot ? "1" : undefined} title={`${w.label}: ${w.pct}% used${w.resets ? `, resets ${w.resets}` : ""}`} style={{ color: w.hot ? RED : INK, whiteSpace: "nowrap" }}>
          {w.short} <b style={{ fontWeight: 900 }}>{w.pct}%</b>{w.resets ? <span style={{ color: w.hot ? RED : DIM, fontWeight: 600 }}> · {w.resets}</span> : null}
        </span>
      ))}
      {top?.neon ? <span data-usage-neon={top?.neon.out ? "out" : "ok"} title={top?.neon.why} style={{ color: top?.neon.out ? RED : "#7dffb0", whiteSpace: "nowrap" }}>{top?.neon.words}</span> : null}
      {top?.age ? <span data-usage-age="" style={{ marginLeft: "auto", color: top?.stale ? "#ffc46b" : DIM, fontWeight: 600, whiteSpace: "nowrap" }}>{top?.age}</span> : null}
    </div>
  );
}

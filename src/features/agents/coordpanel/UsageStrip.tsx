"use client";
/**
 * 🧭 FABLEPANEL item 6: one slim row at the top of the coordinator chat, always there: Claude's 5-hour, weekly and Fable
 * use with when each resets, and Neon (Gemini) working or out. Red at 90%+. Read from the Helper every minute while shown.
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../context";
import { usageTop, type UsageTop } from "./usageTop";

const READ_MS = 60_000, RED = "#ff6b6b", INK = "#e9e4f5", DIM = "#8c85a0";

export function UsageStrip({ tone }: { tone: string }) {
  const [raw, setRaw] = React.useState<{ plan: unknown; neon: unknown } | null>(null);
  const [now, setNow] = React.useState(0);
  React.useEffect(() => {
    let on = true;
    const read = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch(`${HELPER_ORIGIN}/lanes/usage`, { cache: "no-store" });
        const j = (await r.json()) as { plan?: unknown; neon?: unknown };
        if (on) { setRaw({ plan: j.plan ?? null, neon: j.neon ?? null }); setNow(Date.now()); }
      } catch { /* no Helper: the row stays away */ }
    };
    void read();
    const t = window.setInterval(() => void read(), READ_MS);
    return () => { on = false; window.clearInterval(t); };
  }, []);
  const top: UsageTop | null = raw ? usageTop(raw.plan, raw.neon, now) : null;
  if (!top) return null;
  return (
    <div data-void-usage="" data-stale={top.stale ? "1" : undefined} style={{ position: "relative", zIndex: 2, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px 10px", padding: "3px 12px", fontSize: 10.5, fontWeight: 700, color: INK, background: "rgba(0,0,0,.7)", borderBottom: `1px solid ${tone}33` }}>
      {top.wins.map((w) => (
        <span key={w.label} data-usage-win={w.short} data-hot={w.hot ? "1" : undefined} title={`${w.label}: ${w.pct}% used${w.resets ? `, resets ${w.resets}` : ""}`} style={{ color: w.hot ? RED : INK, whiteSpace: "nowrap" }}>
          {w.short} <b style={{ fontWeight: 900 }}>{w.pct}%</b>{w.resets ? <span style={{ color: w.hot ? RED : DIM, fontWeight: 600 }}> · {w.resets}</span> : null}
        </span>
      ))}
      {top.neon ? <span data-usage-neon={top.neon.out ? "out" : "ok"} title={top.neon.why} style={{ color: top.neon.out ? RED : "#7dffb0", whiteSpace: "nowrap" }}>{top.neon.words}</span> : null}
      {top.age ? <span data-usage-age="" style={{ marginLeft: "auto", color: top.stale ? "#ffc46b" : DIM, fontWeight: 600, whiteSpace: "nowrap" }}>{top.age}</span> : null}
    </div>
  );
}

"use client";
/**
 * 📈 USAGELIVE (J, 11 Dec 2026): the one usage chart, on the Usage page and under the C-Panel's head. Live is LiveChart;
 * "All time" is every past chat as a bar from the left, as long as its tokens, the newest first (📊 USAGELINES, J 12 Dec). Over both, how full the week is and which chats
 * pushed it over its last whole percents (agents/usage-week.mjs works that out on the PC; GET /lanes/usage carries it).
 */
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";
import { create } from "zustand";
import { HELPER_ORIGIN } from "../../agents/context";
import { useTokenStore, useTokensLive } from "../../agents/graph/useTokens";
import { tok } from "../../agents/graph/tokenLay";
import { useLive, usePrivate } from "../../agents/feed";
import { chartName } from "../../agents/graphs/chartName";
import { colourOfChat, type UsageChat, type UsageRead, type WeekRead } from "../../agents/graphs/model";
import { useLoadLive } from "../load";
import { LiveChart, type ChartChat } from "./LiveChart";
import { TokenBar } from "./Bars";
import { WakeStrip } from "./WakeStrip";
import { turnFacts } from "./lineStatus";
import { modelCode, weekWords, type WeekStep } from "./liveMath";

const INK = "#ece6ff", MUTED = "#b9b0d6", GRID = "rgba(190,170,255,0.16)", AMBER = "#ffc46b", WEEK = "#ff8ad8";
const READ_MS = 20_000;
/** One source gets this long (headers and body) before the next is tried. */
const READ_TIMEOUT_MS = 8_000;

/** The usage read, from the Builder on this PC, else the Helper (sticky once a source returns chats so the chart never flickers). */
let stickyUsageUrl: string | null = null;
export async function readUsage(): Promise<UsageRead> {
  const baseUrls = ["/api/lanes/usage", `${HELPER_ORIGIN}/lanes/usage`];
  const urls = stickyUsageUrl ? [stickyUsageUrl, ...baseUrls.filter((u) => u !== stickyUsageUrl)] : baseUrls;
  for (const url of urls) {
    const stop = new AbortController();
    const timeout = setTimeout(() => stop.abort(), READ_TIMEOUT_MS);
    try {
      const r = await fetch(url, { cache: "no-store", signal: stop.signal });
      const j = (await r.json().catch(() => null)) as UsageRead | null;
      if (j && j.ok) {
        if (j.chats?.length) stickyUsageUrl = url;
        return j;
      }
    } catch { /* not here, or too slow: the next door */ }
    finally { clearTimeout(timeout); }
  }
  return { ok: false, error: "Neither this PC's Builder nor the Polio Helper answered: open the Helper to see the graphs." };
}

/** One read shared by every chart on the page. */
const useUsage = create<{ chats: UsageChat[]; week: WeekRead | null; seeded: boolean }>(() => ({ chats: [], week: null, seeded: false }));
let users = 0, timer = 0, pulling = false;
const pull = async () => {
  if (pulling || document.hidden || useUsage.getState().seeded) return;
  pulling = true;
  try {
    const u = await readUsage();
    if (u.ok && !useUsage.getState().seeded) useUsage.setState({ chats: u.chats, week: u.week ?? null });
  } finally { pulling = false; }
};
function useUsageLive() {
  React.useEffect(() => {
    (window as unknown as { __usagelive?: unknown }).__usagelive = { seed: (s: { chats: UsageChat[]; week?: WeekRead | null }) => useUsage.setState({ chats: s.chats, week: s.week ?? null, seeded: true }) };
    if (++users === 1) { void pull(); timer = shownInterval(() => void pull(), READ_MS); }
    return () => { if (--users === 0) { window.clearInterval(timer); timer = 0; } };
  }, []);
  return useUsage();
}

const MODE_KEY = "polio.usage.mode";
type Named = { id: string; label: string; emoji: string; colour: string };

/** `only`: just these chats, named and coloured as the C-Panel shows them. */
export function UsageLive({ only = null, compact = false }: { only?: readonly Named[] | null; compact?: boolean }) {
  useTokensLive();
  const read = useTokenStore((s) => s.read);
  const { chats: usage, week } = useUsageLive();
  const load = useLoadLive();
  const [mode, setMode] = React.useState<"live" | "all">("live");
  React.useEffect(() => { try { if (localStorage.getItem(MODE_KEY + (compact ? ".panel" : "")) === "all") setMode("all"); } catch { /* private window */ } }, [compact]);
  const pick = (m: "live" | "all") => { setMode(m); try { localStorage.setItem(MODE_KEY + (compact ? ".panel" : ""), m); } catch { /* still switches */ } };

  const byId = React.useMemo(() => new Map(usage.map((u) => [u.id, u])), [usage]);
  const named = React.useMemo(() => (only ? new Map(only.map((n) => [n.id, n])) : null), [only]);
  const priv = usePrivate((s) => s.on), feed = useLive((s) => s.lanes.feed);
  const lanes = React.useMemo(() => new Map((feed?.coordinators ?? []).flatMap((c) => c.chats ?? []).map((x) => [x.id, x])), [feed]);
  const chats: ChartChat[] = React.useMemo(() => (read && read.ok ? read.chats : []).filter((c) => c.steps.length && (!named || named.has(c.id))).map((c) => {
    const u = byId.get(c.id), n = named?.get(c.id);
    return {
      id: c.id, label: chartName(c.id, n?.label, u, lanes.get(c.id), priv), emoji: n?.emoji || u?.emoji || "💬", colour: n?.colour || (u ? colourOfChat(u) : "#b9a7ff"),
      kind: u?.kind ?? "lane", runBy: u?.runBy ?? null, model: u?.model ?? "", effort: u?.effort ?? "", weekPct: week?.chats[c.id]?.pct ?? null, notes: u?.notes, mb: load?.by.get(c.id)?.mb ?? null,
      steps: c.steps, turns: c.turns,
    };
  }), [read, byId, named, week, load, lanes, priv]);
  const steps: WeekStep[] = React.useMemo(() => (week?.steps ?? []).map((s) => ({ pct: s.pct, at: Date.parse(s.at), id: s.id })), [week]);
  const key = (on: boolean): React.CSSProperties => ({ height: 22, padding: "0 9px", borderRadius: 7, border: `1px solid ${on ? "#cdbfff" : GRID}`, background: on ? "rgba(185,167,255,0.22)" : "transparent", color: INK, fontSize: 11.5, fontWeight: 700, cursor: "pointer" });

  return (
    <div data-usage-live={mode} style={{ color: INK }}>
      {read?.ok ? <WakeStrip chats={chats} now={read.now} compact={compact} /> : null}
      <div data-usage-live-bar="" className="flex flex-wrap items-center" style={{ gap: 6, fontSize: 12, marginBottom: 6 }}>
        <button type="button" data-usage-mode="live" aria-pressed={mode === "live"} style={key(mode === "live")} onClick={() => pick("live")}>Live</button>
        <button type="button" data-usage-mode="all" aria-pressed={mode === "all"} style={key(mode === "all")} onClick={() => pick("all")}>All time</button>
        {week ? (
          <span data-usage-week={week.now} title={week.steps.slice(-12).reverse().map((s) => `${s.pct}%  ${s.emoji} ${s.code}  ${when(s.at)}${s.measured ? "" : "  (about)"}`).join("\n") + `\nRead from the app at ${when(week.read.at)}: ${week.read.pct}%`}
            style={{ marginLeft: "auto", color: WEEK, fontWeight: 800 }}>Week {Math.floor(week.now)}%{!compact && week.steps.length ? <span style={{ color: MUTED, fontWeight: 600 }}>{" "}· last pushed over by {week.steps.slice(-3).reverse().map((s) => `${s.emoji} ${s.code} (${s.pct}%)`).join(", ")}</span> : null}</span>
        ) : null}
      </div>
      {mode === "all" ? <AllBars usage={named ? usage.filter((u) => named.has(u.id)) : usage} week={week} compact={compact} />
        : !read ? <p className="m-0" style={{ color: MUTED, fontSize: 12 }}>Reading every chat&apos;s steps…</p>
          : !read.ok ? <p className="m-0" data-usage-live-error="" style={{ color: MUTED, fontSize: 12 }}>{read.error}</p>
            : <LiveChart chats={chats} now={read.now} week={steps} compact={compact} height={compact ? 170 : 380} />}
    </div>
  );
}
const when = (iso: string) => { const d = new Date(iso); return `${d.getDate()} ${d.toLocaleString("en", { month: "short" })} ${String(d.getHours()).padStart(2, "0")} ${String(d.getMinutes()).padStart(2, "0")}`; };

/** Every chat, the newest first: its bar is its tokens; along it the model, J's turns and the wakes, the average a turn, the $ and its part of the week. */
function AllBars({ usage, week, compact }: { usage: UsageChat[]; week: WeekRead | null; compact: boolean }) {
  const byId = useTokenStore((s) => s.byId), priv = usePrivate((s) => s.on);
  const rows = React.useMemo(() => usage.map((u) => {
    const live = byId[u.id], sum = live ? live.steps.reduce((a, s) => a + s.tokens, 0) : 0;
    return { u, steps: live?.steps ?? null, turns: live ? turnFacts(live).turns : (u.turnsJ ?? 0) + (u.wakes ?? 0), tokens: Math.max(u.tokens ?? 0, sum), at: live?.steps.at(-1)?.at ?? (Date.parse(u.to || u.lastSeen || u.from || "") || 0) };
  }).filter((r) => r.tokens).sort((a, b) => b.at - a.at), [usage, byId]);
  const most = Math.max(1, ...rows.map((r) => r.tokens));
  if (!rows.length) return <p className="m-0" style={{ color: MUTED, fontSize: 12 }}>No chat has been read yet.</p>;
  return (
    <div data-usage-bars={rows.length} className="flex flex-col" style={{ gap: 4, maxHeight: compact ? 240 : 560, overflowY: "auto" }}>
      {rows.map(({ u, steps, turns, tokens }) => {
        const name = chartName(u.id, undefined, u, null, priv);
        return (
          <TokenBar key={u.id} chat={{ id: u.id, label: name, emoji: u.emoji, colour: colourOfChat(u), tokens, steps }} most={most}
            title={`${name}: ${tokens.toLocaleString()} tokens${u.from ? `, ${when(u.from)}` : ""}`}
            info={<>{turns ? `${tok(tokens / turns)} a turn · ` : ""}{u.turnsJ ?? 0} yours <span style={{ color: AMBER }}>{u.wakes ?? 0} wakes</span>{[modelCode(u.model ?? "", u.effort ?? ""), u.cost != null ? `$${u.cost.toFixed(2)}` : "", weekWords(week?.chats[u.id]?.pct)].filter(Boolean).map((w) => ` · ${w}`).join("")}</>} />
        );
      })}
    </div>
  );
}

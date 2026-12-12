"use client";
/**
 * 📈 USAGELIVE (J, 11 Dec 2026): the one usage chart, on the Usage page and under the C-Panel's head. Live is LiveChart;
 * "All time" is J's "toggle usage to see instead a row of bars that extend from left to right of token count and some
 * information … sort them in equal width": every past chat, biggest first. Over both, how full the week is and which chats
 * pushed it over its last whole percents (agents/usage-week.mjs works that out on the PC; GET /lanes/usage carries it).
 */
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";
import { create } from "zustand";
import { HELPER_ORIGIN } from "../../agents/context";
import { useTokenStore, useTokensLive } from "../../agents/graph/useTokens";
import { tok } from "../../agents/graph/tokenLay";
import { chatLabel, colourOfChat, coordLabel, type UsageChat, type UsageRead, type WeekRead } from "../../agents/graphs/model";
import { useLoadLive } from "../load";
import { LiveChart, type ChartChat } from "./LiveChart";
import { modelCode, weekWords, type WeekStep } from "./liveMath";

const INK = "#ece6ff", MUTED = "#b9b0d6", GRID = "rgba(190,170,255,0.16)", AMBER = "#ffc46b", WEEK = "#ff8ad8";
const READ_MS = 20_000;

/** The usage read, from the Builder on this PC, else the Helper. */
export async function readUsage(): Promise<UsageRead> {
  for (const url of ["/api/lanes/usage", `${HELPER_ORIGIN}/lanes/usage`]) {
    try {
      const r = await fetch(url, { cache: "no-store" });
      const j = (await r.json().catch(() => null)) as UsageRead | null;
      if (j && j.ok) return j;
    } catch { /* not here: the next door */ }
  }
  return { ok: false, error: "Neither this PC's Builder nor the Polio Helper answered: open the Helper to see the graphs." };
}

/** One read shared by every chart on the page. */
const useUsage = create<{ chats: UsageChat[]; week: WeekRead | null; seeded: boolean }>(() => ({ chats: [], week: null, seeded: false }));
let users = 0, timer = 0;
const pull = async () => { if (document.hidden || useUsage.getState().seeded) return; const u = await readUsage(); if (u.ok && !useUsage.getState().seeded) useUsage.setState({ chats: u.chats, week: u.week ?? null }); };
function useUsageLive() {
  React.useEffect(() => {
    (window as unknown as { __usagelive?: unknown }).__usagelive = { seed: (s: { chats: UsageChat[]; week?: WeekRead | null }) => useUsage.setState({ chats: s.chats, week: s.week ?? null, seeded: true }) };
    if (++users === 1) { void pull(); timer = shownInterval(() => void pull(), READ_MS); }
    return () => { if (--users === 0) window.clearInterval(timer); };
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
  const chats: ChartChat[] = React.useMemo(() => (read && read.ok ? read.chats : []).filter((c) => c.steps.length && (!named || named.has(c.id))).map((c) => {
    const u = byId.get(c.id), n = named?.get(c.id), coord = u?.kind === "coordinator";
    return {
      id: c.id, label: n?.label || (u ? (coord ? coordLabel(u) : chatLabel(u)) : c.id.slice(-5)), emoji: n?.emoji || u?.emoji || "💬", colour: n?.colour || (u ? colourOfChat(u) : "#b9a7ff"),
      kind: u?.kind ?? "lane", runBy: u?.runBy ?? null, model: u?.model ?? "", effort: u?.effort ?? "", weekPct: week?.chats[c.id]?.pct ?? null, notes: u?.notes, mb: load?.by.get(c.id)?.mb ?? null,
      steps: c.steps, turns: c.turns,
    };
  }), [read, byId, named, week, load]);
  const steps: WeekStep[] = React.useMemo(() => (week?.steps ?? []).map((s) => ({ pct: s.pct, at: Date.parse(s.at), id: s.id })), [week]);
  const key = (on: boolean): React.CSSProperties => ({ height: 22, padding: "0 9px", borderRadius: 7, border: `1px solid ${on ? "#cdbfff" : GRID}`, background: on ? "rgba(185,167,255,0.22)" : "transparent", color: INK, fontSize: 11.5, fontWeight: 700, cursor: "pointer" });

  return (
    <div data-usage-live={mode} style={{ color: INK }}>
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

/** Every chat, biggest first: its bar is its tokens; beside it the model, J's turns and the wakes, the $ and its part of the week. */
function AllBars({ usage, week, compact }: { usage: UsageChat[]; week: WeekRead | null; compact: boolean }) {
  const rows = React.useMemo(() => usage.filter((u) => u.tokens).sort((a, b) => b.tokens! - a.tokens!), [usage]);
  const most = rows[0]?.tokens ?? 1;
  if (!rows.length) return <p className="m-0" style={{ color: MUTED, fontSize: 12 }}>No chat has been read yet.</p>;
  return (
    <div data-usage-bars={rows.length} style={{ maxHeight: compact ? 170 : 472, overflowY: "auto" }}>
      {rows.map((u) => {
        const c = colourOfChat(u), name = u.kind === "coordinator" ? coordLabel(u) : chatLabel(u), w = week?.chats[u.id]?.pct;
        return (
          <div key={u.id} data-usage-bar={u.id} title={`${name}: ${u.tokens!.toLocaleString()} tokens${u.from ? `, ${when(u.from)}` : ""}`} style={{ display: "grid", gridTemplateColumns: compact ? "92px 1fr 48px" : "140px 1fr 56px 60px 118px 62px 118px", gap: 8, alignItems: "center", height: 20, fontSize: 11.5, contentVisibility: "auto", containIntrinsicSize: "auto 20px" }}>
            <b style={{ color: c, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.emoji} {name}</b>
            <span style={{ height: 10, borderRadius: 4, width: `${Math.max(0.5, (u.tokens! / most) * 100)}%`, background: c }} />
            <b style={{ textAlign: "right" }}>{tok(u.tokens!)}</b>
            {compact ? null : <>
              <span style={{ color: MUTED }}>{modelCode(u.model ?? "", u.effort ?? "")}</span>
              <span>{u.turnsJ ?? 0} yours <span style={{ color: AMBER }}>{u.wakes ?? 0} wakes</span></span>
              <span style={{ textAlign: "right" }}>{u.cost != null ? `$${u.cost.toFixed(2)}` : ""}</span>
              <span style={{ color: WEEK }}>{weekWords(w)}</span>
            </>}
          </div>
        );
      })}
    </div>
  );
}

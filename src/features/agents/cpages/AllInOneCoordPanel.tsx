"use client";
/**
 * All-in-One Coordinator Group Chat + Live Running LLM Stream + Draggable/Resizable Boxes
 * The C-Panel's own Hub page, and the top of its Start page (which hands its start cards in as `children`): one command center across every model
 * plugged into Builder (Opus 5.5, Codex/Astra, Gemini Neon, Fable 5.2, Dot).
 * Every box is drag-reorderable, collapsible, and resizable so J can organize freely, with
 * actively running LLMs pinned right at the top instead of boring inactive chat status.
 */
import { Button, VirtualList } from "@/core/ui";
import { LayoutControls, LaneSwitch } from "../coordpanel/RedundantPruner";
import { Conversation } from "./Conversation";
import { PcLanesBox } from "./PcLanesBox";
import * as React from "react";
import { COMPACT_W, SHORT_H } from "../panel/compact";
import { useUsageSnapshot } from "../coordpanel/UsageStrip";
import { classifyModel, isRunning, models, pct, valid, type Session } from "./modelUsage";
import { CoordGroupChat, useHighlightListener } from "../coordpanel/CoordGroupChat";
import { OPEN_PANEL_EVENT, withPinnedProviders } from "../coordpanel/groupChatModel";
import { useHelperWatch, watchHelper } from "@/features/home/helperWatch";
import type { Lag } from "@/features/home/helperRules";
import { displayChatTitle, secondaryCodeBadge } from "../desktopTitle";

type ProviderQuota = {
  id: string; name: string; icon: string; colour: string; model: string;
  window5hPct: number | null; weeklyPct: number | null; resetsAt: string | null;
  tokens: number; contextPct: number | null; activeCount: number; totalChats: number;
  status: string; note: string;
};
type UsageChat = Session & {
  id: string; kind: "coordinator" | "lane"; code: string; name: string; desktopTitle?: string; title?: string; emoji: string;
  colour: string; model: string; live: Session["live"]; state?:string; status?:string; tokens: number | null; contextEnd: number | null;
  to?: string; lastSeen: string; kit: string;
  /** The step it is on and how long this turn has run, from the Helper's live reading of the chat's own log. */
  statusLine?: string | null; elapsedSec?: number | null;
};
type Mode = "deck" | "studio" | "rail" | "lanes";
type BoxId = "pclanes" | "live" | "quotas" | "groupchat" | "panes";

const MODE_KEY = "polio.cpanel.allinone.mode.v1";
const ORDER_KEY = "polio.cpanel.allinone.order.v1";
const FOLD_KEY = "polio.cpanel.allinone.fold.v1";
const CHAT_VIEW_KEY = "polio.cpanel.allinone.chatview.v1";
const CHAT_H_KEY = "polio.cpanel.allinone.chath.v1";
type ChatView = "agents" | "notes";
const EmbeddedChat=React.memo(function EmbeddedChat(){return <Conversation embedded now={Date.now()}/>});
/** The live swarm card, fetched when its box is first open. If it cannot be fetched, the rest of the panel stands without it. */
const SwarmPanel = React.lazy<React.ComponentType>(() => import("../SwarmPanel").then((m) => ({ default: m.SwarmPanel }), () => ({ default: () => null })));
/** Which area a box is, for the shipped-work edge trace (`polio:highlight-target`). */
const HIGHLIGHT_OF: Record<BoxId, string> = { pclanes: "pclanes", live: "live", quotas: "usage", groupchat: "groupchat", panes: "panes" };
const DEFAULT_ORDER: BoxId[] = ["groupchat", "live", "pclanes", "quotas", "panes"];
/** The order he saved, with any box added since put after the one it follows by default. Null: not an order. */
export function savedBoxes(raw: unknown): BoxId[] | null {
  if (!Array.isArray(raw)) return null;
  const out = DEFAULT_ORDER.filter((x) => raw.includes(x)).sort((a, b) => raw.indexOf(a) - raw.indexOf(b));
  if (!out.length) return null;
  DEFAULT_ORDER.forEach((x, i) => { if (!out.includes(x)) out.splice(i ? out.indexOf(DEFAULT_ORDER[i - 1]!) + 1 : 0, 0, x); });
  return out;
}
const BOX_TITLES: Record<BoxId, string> = {
  pclanes: "All-PC Lanes",
  live: "Live Running LLMs",
  quotas: "All-Model Usage & Weekly Quotas",
  groupchat: "All Group Chat",
  panes: "All Chat Panes",
};

const fmtTok = (n: number | null | undefined) => n == null ? "—" : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n);
const agoShort = (iso?: string | null) => {
  if (!iso) return "";
  const m = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000));
  return !Number.isFinite(m) ? "" : m < 1 ? "now" : m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`;
};

/** A running turn's time: "12s", "4m 09s", "1h 05m". Empty when the Helper gave no number. */
export function elapsedWords(sec: unknown): string {
  if (typeof sec !== "number" || !Number.isFinite(sec) || sec < 0) return "";
  const s = Math.floor(sec), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), two = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}h ${two(m)}m` : m ? `${m}m ${two(s % 60)}s` : `${s}s`;
}
/** A running chat's own row for its step and its timer: the step gives way (one line, cut with …), the timer never shrinks. Nothing when neither is known. */
export function LiveStep({ statusLine, elapsedSec }: { statusLine?: string | null; elapsedSec?: number | null }) {
  const step = typeof statusLine === "string" ? statusLine.replace(/\s+/g, " ").trim() : "", time = elapsedWords(elapsedSec);
  if (!step && !time) return null;
  return (
    <div data-live-step="" className="flex items-center gap-2" style={{ fontSize: 11, minWidth: 0, color: "#cbd5e1" }}>
      <span data-live-status="" className="min-w-0 flex-1 truncate" title={step}>{step ? `▸ ${step}` : ""}</span>
      {time ? <span data-live-timer="" className="shrink-0 whitespace-nowrap tabular-nums" title="How long this turn has been running" style={{ color: "#34e3a2", fontWeight: 700 }}>⏱ {time}</span> : null}
    </div>
  );
}

type StatusRow = { id: "pushed" | "helper" | "working"; tone: "ok" | "wait" | "unknown"; text: string };
/** The checklist behind the header badge. `lag` is the Helper's look at GitHub against the live site, every 5 minutes. A look
 * that failed or has not happened is "unknown", never a tick. */
export function liveChecklist(lag: Lag | null, helper: string | null, working: readonly string[]): { badge: string; tone: StatusRow["tone"]; rows: StatusRow[] } {
  const known = !!lag && !lag.error && !!lag.live;
  const waiting = known ? lag.merges : 0;
  const since = known && typeof lag.since === "number" ? ` since ${new Date(lag.since).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : "";
  const pushed: StatusRow = !known
    ? { id: "pushed", tone: "unknown", text: lag?.error ? `Could not check the live site: ${lag.error}` : helper === "none" ? "Polio Helper is not answering, so pushed work is not checked" : "Live site not checked yet" }
    : waiting ? { id: "pushed", tone: "wait", text: `${waiting} merged ${waiting === 1 ? "update is" : "updates are"} not on the live site yet${since}${lag.vercel ? ` (Vercel: ${lag.vercel})` : ""}` }
      : { id: "pushed", tone: "ok", text: "Every merged update is on the live site" };
  const rows: StatusRow[] = [pushed];
  if (helper === "behind" || helper === "old") rows.push({ id: "helper", tone: "wait", text: "Polio Helper has an update waiting" });
  else if (helper === "current" || helper === "back") rows.push({ id: "helper", tone: "ok", text: "Polio Helper is up to date" });
  rows.push({ id: "working", tone: working.length ? "wait" : "ok", text: working.length ? `Working now: ${working.slice(0, 6).join(", ")}${working.length > 6 ? ` +${working.length - 6} more` : ""}` : "No agent is working" });
  return { badge: `${known ? waiting ? `${waiting} not live` : "Live" : "Live ?"} · ${working.length} working`, tone: pushed.tone, rows };
}
/** The least the chat box is ever given, in px: its head and writing line take about 130 of them. */
const CHAT_MIN = 320;
/** 📏 C120: is the panel round this narrow, or the window short? The same limits as `COMPACT_CSS`. */
function useTight(ref: React.RefObject<HTMLElement | null>): boolean {
  const [tight, setTight] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const shell = el.closest<HTMLElement>("[data-float-body],[data-agents-left]") ?? el;
    const look = () => {
      const w = shell.clientWidth;
      setTight(w > 0 && (w <= COMPACT_W || window.innerHeight <= SHORT_H));
    };
    look();
    const ro = new ResizeObserver(look);
    ro.observe(shell);
    window.addEventListener("resize", look);
    return () => { ro.disconnect(); window.removeEventListener("resize", look); };
  }, [ref]);
  return tight;
}
const TONE = { ok: { mark: "✓", colour: "#34e3a2" }, wait: { mark: "●", colour: "#ffcf6a" }, unknown: { mark: "?", colour: "#94a3b8" } } as const;

export function AllInOneCoordPanel({ children }: { children?: React.ReactNode }) {
  const [mode, setMode] = React.useState<Mode>("rail");
  const [order, setOrder] = React.useState<BoxId[]>(DEFAULT_ORDER);
  const [folded, setFolded] = React.useState<Record<string, boolean>>({});
  const [dragBox, setDragBox] = React.useState<BoxId | null>(null);
  const [overBox, setOverBox] = React.useState<BoxId | null>(null);
  const [showInactive, setShowInactive] = React.useState(false);
  const usage = useUsageSnapshot();
  const providers = withPinnedProviders((Array.isArray(usage.providers) ? usage.providers : []) as ProviderQuota[]);
  const chats = (Array.isArray(usage.chats) ? usage.chats : []) as UsageChat[];
  const [filter, setFilter] = React.useState("all");
  const [showStartCards, setShowStartCards] = React.useState(false);
  const [chatView, setChatView] = React.useState<ChatView>("agents");
  const [chatH, setChatH] = React.useState(620);
  const chatBox = React.useRef<HTMLDivElement>(null);
  const root = React.useRef<HTMLElement>(null);
  const tight = useTight(root);
  const [more, setMore] = React.useState(false);
  useHighlightListener();
  const lag = useHelperWatch((x) => x.lag), helper = useHelperWatch((x) => x.s?.k ?? null);
  const [showStatus, setShowStatus] = React.useState(false);
  React.useEffect(() => watchHelper(), []);
  /* Every running chat, whatever the model filter below shows. */
  const status = liveChecklist(lag, helper, chats.filter((c) => isRunning(c)).map((c) => displayChatTitle(c)));

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(MODE_KEY) as Mode | null;
      if (saved && ["deck", "studio", "rail", "lanes"].includes(saved)) setMode(saved);
      const savedOrder = savedBoxes(JSON.parse(localStorage.getItem(ORDER_KEY) || "null"));
      if (savedOrder) setOrder(savedOrder);
      const savedFold = JSON.parse(localStorage.getItem(FOLD_KEY) || "{}") as Record<string, boolean>;
      if (savedFold && typeof savedFold === "object") setFolded(savedFold);
      const savedView = localStorage.getItem(CHAT_VIEW_KEY);
      if (savedView === "agents" || savedView === "notes") setChatView(savedView);
      const savedH = Number(localStorage.getItem(CHAT_H_KEY));
      if (savedH >= CHAT_MIN && savedH <= 1600) setChatH(savedH);
    } catch { /* ignore */ }
  }, []);

  /* A shipped-work thumbnail asks for its panel: unfold that box so the edge trace has something to run round. */
  React.useEffect(() => {
    const open = (e: Event) => {
      const panel = (e as CustomEvent<{ panel?: string }>).detail?.panel;
      const box: BoxId | null = panel === "usage" ? "quotas" : panel === "chat" || panel === "questions" ? "groupchat" : null;
      if (!box) return;
      setFolded((f) => {
        if (!f[box]) return f;
        const next = { ...f, [box]: false };
        try { localStorage.setItem(FOLD_KEY, JSON.stringify(next)); } catch { /* ignore */ }
        return next;
      });
      if (panel === "usage") setFilter("all");
    };
    window.addEventListener(OPEN_PANEL_EVENT, open);
    return () => window.removeEventListener(OPEN_PANEL_EVENT, open);
  }, []);
  /* The chat box keeps the height J drags it to: a drag writes plain px on the box. A small panel squeezing it is not his choice. */
  React.useEffect(() => {
    const el = chatBox.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let t = 0;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(t);
      t = window.setTimeout(() => { const h = /^[\d.]+px$/.test(el.style.height) ? Math.round(parseFloat(el.style.height)) : 0; if (h >= CHAT_MIN) { try { localStorage.setItem(CHAT_H_KEY, String(h)); } catch { /* ignore */ } } }, 300);
    });
    ro.observe(el);
    return () => { ro.disconnect(); window.clearTimeout(t); };
  }, [chatView, folded.groupchat]);
  const pickChatView = (v: ChatView) => { setChatView(v); try { localStorage.setItem(CHAT_VIEW_KEY, v); } catch { /* ignore */ } };

  const pickMode = (m: Mode) => {
    setMode(m);
    try { localStorage.setItem(MODE_KEY, m); } catch { /* ignore */ }
  };
  const saveOrder = (next: BoxId[]) => {
    setOrder(next);
    try { localStorage.setItem(ORDER_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };
  const moveBox = (id: BoxId, delta: number) => {
    const i = order.indexOf(id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j]!, next[i]!];
    saveOrder(next);
  };
  const dropOn = (target: BoxId) => {
    if (!dragBox || dragBox === target) { setDragBox(null); setOverBox(null); return; }
    const next = order.filter((x) => x !== dragBox);
    next.splice(next.indexOf(target), 0, dragBox);
    saveOrder(next);
    setDragBox(null); setOverBox(null);
  };
  const toggleFold = (id: BoxId) => {
    const next = { ...folded, [id]: !folded[id] };
    setFolded(next);
    try { localStorage.setItem(FOLD_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };

  const filteredChats = React.useMemo(() => {
    return chats.filter(c => {
      const family = classifyModel(c);
      return filter === "all" || (filter === "codex" && (family === "medium" || family === "high")) ||
        [family, models[family].name, c.model, c.code, c.desktopTitle, c.name, c.title, c.id].join(" ").toLowerCase().includes(filter.toLowerCase());
    }).sort((a, b) => Number(isRunning(b)) - Number(isRunning(a)) ||
      Number(b.kind === "coordinator") - Number(a.kind === "coordinator") ||
      (Date.parse(b.lastSeen || b.to || "") || 0) - (Date.parse(a.lastSeen || a.to || "") || 0) || a.id.localeCompare(b.id));
  }, [chats, filter]);
  const activeNow = filteredChats.filter(c => isRunning(c));
  const inactiveChats = filteredChats.filter(c => !isRunning(c));
  const value = (c: UsageChat) => c.total ?? c.tokens ?? c.contextEnd ?? 0;
  const maxTok = filteredChats.reduce((max, c) => Math.max(max, value(c)), 1);

  const renderBox = (id: BoxId) => {
    const isFolded = !!folded[id];
    const shell = (accent: string, badge: React.ReactNode, body: React.ReactNode) => (
      <div key={id} data-allinone-box={id} data-highlight-target={HIGHLIGHT_OF[id]}
        onDragOver={(e) => { if (!dragBox) return; e.preventDefault(); if (overBox !== id) setOverBox(id); }}
        onDragLeave={() => { if (overBox === id) setOverBox(null); }}
        onDrop={(e) => { if (!dragBox) return; e.preventDefault(); dropOn(id); }}
        style={{
          padding: 8, borderRadius: 12, background: "rgba(11,16,32,.92)",
          border: `1px solid ${overBox === id ? "#60a5fa" : accent}`,
          outline: overBox === id ? "2px dashed #60a5fa" : undefined,
          display: "flex", flexDirection: "column", minWidth: 0, minHeight: 0, flexShrink: 0, gap: 6,
          opacity: dragBox === id ? 0.55 : 1,
        }}>
        <div className="flex items-center gap-1.5" style={{ fontSize: 10.5, fontWeight: 800, color: "#cbd5e1", textTransform: "uppercase", letterSpacing: ".04em" }}>
          <span aria-hidden draggable title="Drag to reorder boxes" style={{ color: "#64748b", fontSize: 12, cursor: "grab", padding: 4 }}
            onDragStart={(e) => { setDragBox(id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id); }}
            onDragEnd={() => { setDragBox(null); setOverBox(null); }}>⋮⋮</span>
          <span className="min-w-0 truncate flex-1">{BOX_TITLES[id]}</span>
          {badge}
          <button type="button" data-box-move="up" onClick={() => moveBox(id, -1)} title="Move box up" style={{ border: 0, background: "transparent", color: "#94a3b8", cursor: "pointer", padding: "0 3px" }}>↑</button>
          <button type="button" data-box-move="down" onClick={() => moveBox(id, 1)} title="Move box down" style={{ border: 0, background: "transparent", color: "#94a3b8", cursor: "pointer", padding: "0 3px" }}>↓</button>
          <button type="button" onClick={() => toggleFold(id)} title={isFolded ? "Expand" : "Collapse"} style={{ border: 0, background: "transparent", color: "#94a3b8", cursor: "pointer", padding: "0 3px" }}>{isFolded ? "▸" : "▾"}</button>
        </div>
        {!isFolded ? body : null}
      </div>
    );

    /* What works on this PC: the swarm, then every lane. Folded, neither is mounted, so neither asks. */
    if (id === "pclanes") return shell("rgba(147,197,253,.35)", null, <><React.Suspense fallback={null}><SwarmPanel /></React.Suspense><PcLanesBox /></>);

    if (id === "live") {
      if (!activeNow.length) return null;
      return shell("rgba(52,227,162,.42)", <span style={{ color: "#34e3a2" }}>● {activeNow.length} running</span>, (
        <VirtualList className="h-auto max-h-[42vh]" items={activeNow} estimateSize={78} getKey={c => c.id} renderItem={c => {
            const family = models[classifyModel(c)];
            const col = c.colour || family.colour;
            const ctxPct = pct(c.contextPct) ?? (valid(c.contextEnd) && c.contextWindow && c.contextWindow > 0
              ? pct(c.contextEnd / c.contextWindow * 100) : null);
            const label = displayChatTitle(c);
            const codeBadge = secondaryCodeBadge(label, c.code);
            return (
              <div key={c.id} style={{ padding: "6px 8px", borderRadius: 9, background: `${col}14`, border: `1px solid ${col}55`, display: "flex", flexDirection: "column", gap: 3 }}>
                <div className="flex items-center justify-between gap-1.5" style={{ fontSize: 11.5, minWidth: 0 }}>
                  <span className="min-w-0 flex-1 truncate font-bold" title={label} style={{ color: col }}>
                    {c.live ? "🟢 LIVE · " : "⚡ ACTIVE · "}{c.kind === "coordinator" ? "👑 " : ""}{label}
                  </span>
                  {codeBadge ? <span className="shrink-0 rounded px-1" style={{ fontSize: 9.5, background: "rgba(255,255,255,.08)", color: "#cbd5e1" }}>{codeBadge}</span> : null}
                  <span className="shrink-0" style={{ fontSize: 10, color: "#e2e8f0", fontWeight: 700 }}>{family === models.other ? c.model || family.name : family.name} · {agoShort(c.lastSeen || c.to)}</span>
                </div>
                <div className="flex items-center justify-between gap-2" style={{ fontSize: 11, color: "#e2e8f0" }}>
                  <span className="truncate" title={c.kit || label}>{c.kit || (c.name && c.name !== label ? c.name : "")}</span>
                  <span className="shrink-0 tabular-nums" style={{ color: "#93c5fd" }}>{fmtTok(c.total ?? c.tokens)} tok{ctxPct != null ? ` · ${Math.round(ctxPct)}% ctx` : ""}</span>
                </div>
                <LiveStep statusLine={c.statusLine} elapsedSec={c.elapsedSec} />
              </div>
            );
          }} />
      ));
    }

    if (id === "quotas") {
      return shell("rgba(96,165,250,.3)", (
        <button type="button" onClick={() => setFilter("all")} style={{ background: "transparent", border: 0, color: filter === "all" ? "#34e3a2" : "#94a3b8", cursor: "pointer", fontSize: 10, fontWeight: 800 }}>
          {filter === "all" ? `${providers.length} models` : `Filter: ${filter} ×`}
        </button>
      ), (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 135px), 1fr))", gap: 5 }}>
            {providers.map((p) => {
              const used = pct(p.weeklyPct) ?? pct(p.window5hPct) ?? 0;
              const warn = used >= 85;
              return (
                <button key={p.id} type="button" onClick={() => setFilter(filter === p.id ? "all" : p.id)}
                  style={{ textAlign: "left", padding: "6px 7px", borderRadius: 9, background: filter === p.id ? "rgba(59,130,246,.22)" : "rgba(255,255,255,.04)", border: `1px solid ${warn ? "#f97316" : p.colour}66`, color: "#eef2ff", cursor: "pointer" }}>
                  <div className="flex items-center justify-between gap-1" style={{ fontSize: 11, fontWeight: 800 }}>
                    <span className="break-words">{p.icon} {p.name}</span>
                    <span style={{ color: warn ? "#fb923c" : p.colour }}>{pct(p.weeklyPct) !== null ? `${used}%` : p.status}</span>
                  </div>
                  <div style={{ height: 4, borderRadius: 99, background: "rgba(255,255,255,.1)", overflow: "hidden", margin: "4px 0 3px" }}>
                    <div style={{ width: `${used}%`, height: "100%", background: warn ? "#f97316" : p.colour }} />
                  </div>
                  <div className="truncate" style={{ fontSize: 10, color: "#9aa6be" }}>{p.note}</div>
                </button>
              );
            })}
          </div>
          {filteredChats.length > 0 && (
            <VirtualList className="h-auto max-h-[35vh]" items={filteredChats} estimateSize={34} getKey={c => c.id} renderItem={c => {
              const family = models[classifyModel(c)];
              const width = Math.min(100, Math.max(0, value(c) / maxTok * 100));
              const label = displayChatTitle(c);
              const codeBadge = secondaryCodeBadge(label, c.code);
              return (
                <div className="py-1 text-plain tabular-nums">
                  <div className="flex items-center justify-between gap-x-2" style={{ minWidth: 0 }}>
                    <span className="min-w-0 flex-1 truncate" title={label}>{label}</span>
                    {codeBadge ? <span className="shrink-0 rounded px-1" style={{ fontSize: 9.5, background: "rgba(255,255,255,.08)", color: "#94a3b8" }}>{codeBadge}</span> : null}
                    <span className="shrink-0" style={{ color: family.colour }}>{family === models.other ? c.model || family.name : family.name} &middot; {fmtTok(value(c))} {c.total == null && c.tokens == null ? "ctx" : "tok"}</span>
                  </div>
                  <div className="h-1 rounded-full bg-white/10">
                    <div className="h-full rounded-full" style={{ width: width + "%", background: family.colour }} />
                  </div>
                </div>
              );
            }} />
          )}
        </>
      ));
    }

    if (id === "groupchat") {
      const views = ([["agents", "✦ Agents"], ["notes", "✎ Notes"]] as const);
      return shell("rgba(96,165,250,.32)", (
        <span className="flex gap-1" style={{ textTransform: "none", letterSpacing: 0 }}>
          {views.map(([v, label]) => <button key={v} type="button" data-chat-view={v} aria-pressed={chatView === v} onClick={() => pickChatView(v)}
            title={v === "agents" ? "Coordinator & agent messages: colours, effort, shipped previews, Code/Doc tabs, threads" : "Your notes to Neon/Astra and their replies"}
            style={{ padding: "1px 7px", borderRadius: 999, fontSize: 10, fontWeight: 800, cursor: "pointer", border: `1px solid ${chatView === v ? "#60a5fa" : "rgba(255,255,255,.15)"}`, background: chatView === v ? "rgba(37,99,235,.35)" : "transparent", color: chatView === v ? "#fff" : "#94a3b8" }}>
            {label}</button>)}
        </span>
      ), (
        /* A definite, draggable height, never more than the panel has (100cqh is the panel's scrolling body, PanePolish; the window's height says nothing about a floating panel): the feed inside fills it and scrolls to its very last question. */
        <div ref={chatBox} data-allinone-chatbox={chatView} style={{ display: "flex", flexDirection: "column", flex: "0 1 auto", minWidth: 0, minHeight: CHAT_MIN, height: `min(${chatH}px, max(${CHAT_MIN}px, calc(100cqh / var(--cp-body, 1) - 48px)))`, maxHeight: `max(${CHAT_MIN}px, calc(100cqh / var(--cp-body, 1) - 8px))`, resize: "vertical", overflow: "hidden" }}>
          {chatView === "agents" ? <CoordGroupChat fill /> : <EmbeddedChat />}
        </div>
      ));
    }

    // "panes"
    if (!filteredChats.length || (!showInactive && !activeNow.length)) return null;
    return shell("rgba(255,255,255,.15)", (
      !!inactiveChats.length && <button type="button" onClick={() => setShowInactive(!showInactive)} style={{ border: 0, background: "transparent", color: "#94a3b8", cursor: "pointer", fontSize: 10 }}>
        {showInactive ? "Hide idle" : `Show idle (${inactiveChats.length})`}
      </button>
    ), (
      <div style={{ display: "flex", flexDirection: "column", gap: 4, height: mode === "lanes" ? 190 : 140, minHeight: 80, maxHeight: 380, resize: "vertical", overflowY: "auto" }}>
        {(showInactive ? [...activeNow, ...inactiveChats] : activeNow).map((c) => {
          const col = c.colour || (/astra|codex|gpt/i.test(c.model) ? "#34e3a2" : /neon|gemini/i.test(c.model) ? "#4da3ff" : /fable/i.test(c.model) ? "#ffd447" : "#ff8562");
          const ctxPct = c.contextEnd ? Math.min(100, Math.round((c.contextEnd / 258400) * 100)) : null;
          const label = displayChatTitle(c);
          const codeBadge = secondaryCodeBadge(label, c.code);
          return (
            <div key={c.id} style={{ padding: "5px 7px", borderRadius: 8, background: "rgba(255,255,255,.04)", borderLeft: `3px solid ${col}`, display: "flex", flexDirection: "column", gap: 2 }}>
              <div className="flex items-center justify-between gap-1.5" style={{ fontSize: 11.5, minWidth: 0 }}>
                <span className="min-w-0 flex-1 truncate font-bold" title={label} style={{ color: col }}>
                  {c.live ? "● " : ""}{c.kind === "coordinator" ? "👑 " : ""}{label}
                </span>
                {codeBadge ? <span className="shrink-0 rounded px-1" style={{ fontSize: 9.5, background: "rgba(255,255,255,.08)", color: "#94a3b8" }}>{codeBadge}</span> : null}
                <span className="shrink-0" style={{ fontSize: 10, color: "#94a3b8" }}>{c.model || "Agent"} · {agoShort(c.lastSeen)}</span>
              </div>
              <div className="flex items-center justify-between gap-2" style={{ fontSize: 10.5, color: "#cbd5e1" }}>
                <span className="truncate" title={c.kit || label}>{c.kit || (c.name && c.name !== label ? c.name : "")}</span>
                <span className="shrink-0 tabular-nums" style={{ color: "#93c5fd" }}>{fmtTok(c.tokens)} tok{ctxPct != null ? ` · ${ctxPct}% ctx` : ""}</span>
              </div>
            </div>
          );
        })}
      </div>
    ));
  };

  return (
    <section ref={root} data-allinone-cpanel={mode} className="flex min-h-0 min-w-0 flex-col gap-2" style={{ font: "12px/1.4 Inter, system-ui, sans-serif", color: "#eef2ff", paddingBottom: 40, scrollPaddingBottom: 40 }}>
      {/* An open full report gets room to read in; shut, the box is back at the height J gave it. */}
      <style>{"[data-allinone-chatbox]:has([data-report-body]){min-height:640px!important;max-height:none!important}"}</style>
      {/* Layout switcher (A-D) + drag hint */}
      <div data-cp-top="" className="flex flex-wrap items-center gap-1" style={{ padding: "4px 6px", borderRadius: 10, background: "rgba(10,14,28,.85)", border: "1px solid rgba(255,255,255,.14)" }}>
        <div data-cp-title="" className="flex items-center gap-1" style={{ flexBasis: "100%" }}>
          <b style={{ fontSize: 11.5, marginRight: 4, color: "#7dd3fc" }}>Command Hub</b>
          <button type="button" data-live-status={status.tone} aria-expanded={showStatus} onClick={() => setShowStatus(!showStatus)} title="Live status: what is on the live site and who is working"
            className="tabular-nums" style={{ marginLeft: "auto", padding: "2px 7px", borderRadius: 999, border: `1px solid ${TONE[status.tone].colour}66`, background: `${TONE[status.tone].colour}1c`, color: TONE[status.tone].colour, fontSize: 10.5, fontWeight: 800, whiteSpace: "nowrap", cursor: "pointer" }}>
            <span aria-hidden>{TONE[status.tone].mark}</span> {status.badge}
          </button>
        </div>
        {showStatus && <ul data-live-checklist="" aria-label="Live status" style={{ flexBasis: "100%", margin: 0, padding: "3px 2px 1px", listStyle: "none", fontSize: 11, color: "#e2e8f0" }}>
          {status.rows.map((r) => <li key={r.id} data-live-row={r.id} data-tone={r.tone} className="[overflow-wrap:anywhere]">
            <span aria-hidden style={{ display: "inline-block", width: 14, fontWeight: 900, color: TONE[r.tone].colour }}>{TONE[r.tone].mark}</span>{r.text}
          </li>)}
        </ul>}
        {!activeNow.length && !!inactiveChats.length && !showInactive && <Button size="xs" variant="ghost" onClick={()=>setShowInactive(true)}>Show idle ({inactiveChats.length})</Button>}
        {/* 📏 C120: with little room the layout controls fold behind ⚙; with room they stand open and ⚙ is away. */}
        <details data-cp-more="" open={!tight || more} style={{ flex: tight && !more ? "none" : "1 1 100%", minWidth: 0, marginLeft: tight && !more ? "auto" : undefined }}>
          <summary aria-label="Layout controls" title="Layout: zoom, A to D, box order, start cards" hidden={!tight} onClick={(e) => { e.preventDefault(); setMore((m) => !m); }}
            style={{ listStyle: "none", width: "fit-content", marginLeft: "auto", padding: "2px 7px", borderRadius: 7, border: "1px solid rgba(255,255,255,.18)", background: more ? "#2563eb" : "transparent", color: "#fff", fontSize: 12, lineHeight: "16px", cursor: "pointer" }}>⚙</summary>
          <div className="flex min-w-0 flex-wrap items-center gap-1" style={{ paddingTop: tight ? 4 : 0 }}>
            {/* The page's one lanes switch: it stood on a row of its own above these keys as well as in the chat. */}
            <LaneSwitch/>
            <LayoutControls/>
            {([
              ["deck", "A · Deck"],
              ["studio", "B · Chart"],
              ["rail", "C · Fit"],
              ["lanes", "D · Lanes"],
            ] as const).map(([id, lbl]) => (
              <button key={id} type="button" onClick={() => pickMode(id)} aria-pressed={mode === id}
                style={{ padding: "2px 7px", borderRadius: 999, border: `1px solid ${mode === id ? "#60a5fa" : "rgba(255,255,255,.15)"}`, background: mode === id ? "#2563eb" : "rgba(255,255,255,.05)", color: "#fff", fontSize: 10.5, fontWeight: 800, cursor: "pointer" }}>
                {lbl}
              </button>
            ))}
            <button type="button" onClick={() => saveOrder(DEFAULT_ORDER)} title="Reset box order" style={{ padding: "2px 6px", borderRadius: 7, border: "1px solid rgba(255,255,255,.14)", background: "transparent", color: "#94a3b8", fontSize: 10, cursor: "pointer" }}>
              Reset
            </button>
            {children ? <button type="button" onClick={() => setShowStartCards(!showStartCards)} style={{ marginLeft: "auto", padding: "2px 7px", borderRadius: 7, border: "1px solid rgba(255,255,255,.18)", background: "transparent", color: "#cbd5e1", fontSize: 10.5, cursor: "pointer" }}>
              {showStartCards ? "Hide Start" : "Start Cards"}
            </button> : null}
          </div>
        </details>
      </div>

      {order.map(renderBox)}
      {showStartCards ? children : null}
      {/* Room under the last box, so it scrolls clear of the line and keys floating over the panel's foot. */}
      <div aria-hidden data-dock-clear="" style={{ flex: "none", height: "calc(16px + env(safe-area-inset-bottom, 0px))" }} />
    </section>
  );
}

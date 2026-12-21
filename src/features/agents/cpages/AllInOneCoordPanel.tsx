"use client";
/**
 * All-in-One Coordinator Group Chat + Live Running LLM Stream + Draggable/Resizable Boxes
 * Replaces the C-Panel's "+" Start page with one unified command center across every model
 * plugged into Builder (Opus 5.5, Codex/Astra, Gemini Neon, Fable 5.2, Dot).
 * Every box is drag-reorderable, collapsible, and resizable so J can organize freely, with
 * actively running LLMs pinned right at the top instead of boring inactive chat status.
 */
import { Button } from "@/core/ui";
import { LayoutControls, LaneSwitch } from "../coordpanel/RedundantPruner";
import { Conversation } from "./Conversation";
import * as React from "react";
import { HELPER_ORIGIN } from "../context";

type ProviderQuota = {
  id: string; name: string; icon: string; colour: string; model: string;
  window5hPct: number | null; weeklyPct: number | null; resetsAt: string | null;
  tokens: number; contextPct: number | null; activeCount: number; totalChats: number;
  status: string; note: string;
};
type UsageChat = {
  id: string; kind: "coordinator" | "lane"; code: string; name: string; emoji: string;
  colour: string; model: string; live: boolean; state?:string; status?:string; tokens: number | null; contextEnd: number | null;
  lastSeen: string; kit: string;
};
type Mode = "deck" | "studio" | "rail" | "lanes";
type BoxId = "live" | "quotas" | "groupchat" | "panes";

const MODE_KEY = "polio.cpanel.allinone.mode.v1";
const ORDER_KEY = "polio.cpanel.allinone.order.v1";
const FOLD_KEY = "polio.cpanel.allinone.fold.v1";
const EmbeddedChat=React.memo(function EmbeddedChat(){return <Conversation embedded now={Date.now()}/>});
const DEFAULT_ORDER: BoxId[] = ["groupchat", "live", "quotas", "panes"];
const BOX_TITLES: Record<BoxId, string> = {
  live: "Live Running LLMs",
  quotas: "All-Model Usage & Weekly Quotas",
  groupchat: "All Group Chat",
  panes: "All Chat Panes",
};

const fmtTok = (n: number | null | undefined) => !n ? "—" : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n);
const agoShort = (iso?: string | null) => {
  if (!iso) return "";
  const m = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000));
  return !Number.isFinite(m) ? "" : m < 1 ? "now" : m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`;
};

export function AllInOneCoordPanel({ children }: { children?: React.ReactNode }) {
  const [mode, setMode] = React.useState<Mode>("rail");
  const [order, setOrder] = React.useState<BoxId[]>(DEFAULT_ORDER);
  const [folded, setFolded] = React.useState<Record<string, boolean>>({});
  const [dragBox, setDragBox] = React.useState<BoxId | null>(null);
  const [overBox, setOverBox] = React.useState<BoxId | null>(null);
  const [showInactive, setShowInactive] = React.useState(false);
  const [providers, setProviders] = React.useState<ProviderQuota[]>([]);
  const [chats, setChats] = React.useState<UsageChat[]>([]);
  const [filter, setFilter] = React.useState("all");
  const [showStartCards, setShowStartCards] = React.useState(false);

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(MODE_KEY) as Mode | null;
      if (saved && ["deck", "studio", "rail", "lanes"].includes(saved)) setMode(saved);
      const savedOrder = JSON.parse(localStorage.getItem(ORDER_KEY) || "null") as BoxId[] | null;
      if (Array.isArray(savedOrder) && savedOrder.length === DEFAULT_ORDER.length && DEFAULT_ORDER.every((x) => savedOrder.includes(x))) setOrder(savedOrder);
      const savedFold = JSON.parse(localStorage.getItem(FOLD_KEY) || "{}") as Record<string, boolean>;
      if (savedFold && typeof savedFold === "object") setFolded(savedFold);
    } catch { /* ignore */ }
  }, []);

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

  const refresh = React.useCallback(async () => {
    try {
      const ur = await fetch(`${HELPER_ORIGIN}/lanes/usage`, { cache: "no-store" });
      if (ur.ok) {
        const u = (await ur.json()) as { providers?: ProviderQuota[]; chats?: UsageChat[] };
        if (Array.isArray(u.providers)) setProviders(u.providers);
        if (Array.isArray(u.chats)) setChats(u.chats.filter(c => c?.id));
      }
    } catch { /* helper offline */ }
  }, []);

  React.useEffect(() => {
    void refresh();
    const t = window.setInterval(() => { if (!document.hidden) void refresh(); }, 4000);
    return () => window.clearInterval(t);
  }, [refresh]);

  const filteredChats = React.useMemo(() => {
    return [...chats]
      .filter((c) => filter === "all" || (c.model + " " + c.code + " " + c.name + " " + c.id).toLowerCase().includes(filter))
      .sort((a, b) => Number(b.live) - Number(a.live) || Number(b.kind === "coordinator") - Number(a.kind === "coordinator") || (Date.parse(b.lastSeen || "") || 0) - (Date.parse(a.lastSeen || "") || 0));
  }, [chats, filter]);

  const activeNow = React.useMemo(() => {
    return filteredChats.filter(c=>c.live || /^(running|busy|work)$/i.test(c.state??c.status??""));
  }, [filteredChats]);
  const inactiveChats = React.useMemo(() => filteredChats.filter((c) => !activeNow.some((a) => a.id === c.id)).slice(0, 14), [filteredChats, activeNow]);

  const maxTok = Math.max(1, ...filteredChats.slice(0, 12).map((c) => c.tokens ?? c.contextEnd ?? 0));

  const renderBox = (id: BoxId) => {
    const isFolded = !!folded[id];
    const shell = (accent: string, badge: React.ReactNode, body: React.ReactNode) => (
      <div key={id} data-allinone-box={id}
        onDragOver={(e) => { if (!dragBox) return; e.preventDefault(); if (overBox !== id) setOverBox(id); }}
        onDragLeave={() => { if (overBox === id) setOverBox(null); }}
        onDrop={(e) => { if (!dragBox) return; e.preventDefault(); dropOn(id); }}
        style={{
          padding: 8, borderRadius: 12, background: "rgba(11,16,32,.92)",
          border: `1px solid ${overBox === id ? "#60a5fa" : accent}`,
          outline: overBox === id ? "2px dashed #60a5fa" : undefined,
          display: "flex", flexDirection: "column", minHeight: 0, flexShrink: 0, gap: 6,
          opacity: dragBox === id ? 0.55 : 1,
        }}>
        <div className="flex items-center gap-1.5" style={{ fontSize: 10.5, fontWeight: 800, color: "#cbd5e1", textTransform: "uppercase", letterSpacing: ".04em" }}>
          <span aria-hidden draggable title="Drag to reorder boxes" style={{ color: "#64748b", fontSize: 12, cursor: "grab", padding: 4 }}
            onDragStart={(e) => { setDragBox(id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id); }}
            onDragEnd={() => { setDragBox(null); setOverBox(null); }}>⋮⋮</span>
          <span className="truncate flex-1">{BOX_TITLES[id]}</span>
          {badge}
          <button type="button" onClick={() => moveBox(id, -1)} title="Move box up" style={{ border: 0, background: "transparent", color: "#94a3b8", cursor: "pointer", padding: "0 3px" }}>↑</button>
          <button type="button" onClick={() => moveBox(id, 1)} title="Move box down" style={{ border: 0, background: "transparent", color: "#94a3b8", cursor: "pointer", padding: "0 3px" }}>↓</button>
          <button type="button" onClick={() => toggleFold(id)} title={isFolded ? "Expand" : "Collapse"} style={{ border: 0, background: "transparent", color: "#94a3b8", cursor: "pointer", padding: "0 3px" }}>{isFolded ? "▸" : "▾"}</button>
        </div>
        {!isFolded ? body : null}
      </div>
    );

    if (id === "live") {
      if (!activeNow.length) return null;
      return shell("rgba(52,227,162,.42)", <span style={{ color: "#34e3a2" }}>● {activeNow.length} running</span>, (
        <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
          {activeNow.map((c) => {
            const col = c.colour || (/astra|codex|gpt/i.test(c.model) ? "#34e3a2" : /neon|gemini/i.test(c.model) ? "#4da3ff" : /fable/i.test(c.model) ? "#ffd447" : "#ff8562");
            const ctxPct = c.contextEnd ? Math.min(100, Math.round((c.contextEnd / 258400) * 100)) : null;
            return (
              <div key={c.id} style={{ padding: "6px 8px", borderRadius: 9, background: `${col}14`, border: `1px solid ${col}55`, display: "flex", flexDirection: "column", gap: 3 }}>
                <div className="flex items-center justify-between gap-1.5" style={{ fontSize: 11.5 }}>
                  <span className="truncate font-bold" style={{ color: col }}>
                    {c.live ? "🟢 LIVE · " : "⚡ ACTIVE · "}{c.kind === "coordinator" ? "👑 " : ""}{c.code || c.name}
                  </span>
                  <span className="shrink-0" style={{ fontSize: 10, color: "#e2e8f0", fontWeight: 700 }}>{c.model || "LLM"} · {agoShort(c.lastSeen)}</span>
                </div>
                <div className="flex items-center justify-between gap-2" style={{ fontSize: 11, color: "#e2e8f0" }}>
                  <span className="truncate">{c.kit || c.name}</span>
                  <span className="shrink-0 tabular-nums" style={{ color: "#93c5fd" }}>{fmtTok(c.tokens)} tok{ctxPct != null ? ` · ${ctxPct}% ctx` : ""}</span>
                </div>
              </div>
            );
          })}
        </div>
      ));
    }

    if (id === "quotas") {
      return shell("rgba(96,165,250,.3)", (
        <button type="button" onClick={() => setFilter("all")} style={{ background: "transparent", border: 0, color: filter === "all" ? "#34e3a2" : "#94a3b8", cursor: "pointer", fontSize: 10, fontWeight: 800 }}>
          {filter === "all" ? `${providers.length} models` : `Filter: ${filter} ×`}
        </button>
      ), (
        <>
          <div style={{ display: "grid", gridTemplateColumns: mode === "rail" ? "repeat(2, minmax(0, 1fr))" : "repeat(auto-fit, minmax(110px, 1fr))", gap: 5 }}>
            {providers.map((p) => {
              const pct = p.weeklyPct ?? p.window5hPct ?? 0;
              const warn = pct >= 85;
              return (
                <button key={p.id} type="button" onClick={() => setFilter(filter === p.id ? "all" : p.id)}
                  style={{ textAlign: "left", padding: "6px 7px", borderRadius: 9, background: filter === p.id ? "rgba(59,130,246,.22)" : "rgba(255,255,255,.04)", border: `1px solid ${warn ? "#f97316" : p.colour}66`, color: "#eef2ff", cursor: "pointer" }}>
                  <div className="flex items-center justify-between gap-1" style={{ fontSize: 11, fontWeight: 800 }}>
                    <span className="truncate">{p.icon} {p.name}</span>
                    <span style={{ color: warn ? "#fb923c" : p.colour }}>{p.weeklyPct != null ? `${p.weeklyPct}%` : p.status}</span>
                  </div>
                  <div style={{ height: 4, borderRadius: 99, background: "rgba(255,255,255,.1)", overflow: "hidden", margin: "4px 0 3px" }}>
                    <div style={{ width: `${Math.min(100, Math.max(4, pct))}%`, height: "100%", background: warn ? "#f97316" : p.colour }} />
                  </div>
                  <div className="truncate" style={{ fontSize: 10, color: "#9aa6be" }}>{p.note}</div>
                </button>
              );
            })}
          </div>
          {filteredChats.length > 0 && (
            <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: mode === "studio" ? 54 : 30, padding: "4px 4px 2px", borderRadius: 8, background: "rgba(4,7,16,.65)", border: "1px solid rgba(255,255,255,.07)" }} title="Live token & context burn per recent chat across Opus, Codex/Astra, Neon, Fable">
              {filteredChats.slice(0, 12).map((c) => {
                const v = c.tokens ?? c.contextEnd ?? 1000;
                const h = Math.max(16, Math.round((v / maxTok) * 100));
                const col = /astra|codex|gpt/i.test(c.model) ? "#34e3a2" : /neon|gemini/i.test(c.model) ? "#4da3ff" : /fable/i.test(c.model) ? "#ffd447" : "#ff8562";
                return (
                  <div key={c.id} title={`${c.code || c.name} (${c.model}) · ${fmtTok(c.tokens)} tok · ctx ${fmtTok(c.contextEnd)}`}
                    style={{ flex: 1, height: `${h}%`, borderRadius: "3px 3px 1px 1px", background: col, opacity: c.live ? 1 : 0.65, boxShadow: c.live ? `0 0 8px ${col}` : undefined }} />
                );
              })}
            </div>
          )}
        </>
      ));
    }

    if (id === "groupchat") {
      return shell("rgba(96,165,250,.32)", null, <EmbeddedChat/>);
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
          return (
            <div key={c.id} style={{ padding: "5px 7px", borderRadius: 8, background: "rgba(255,255,255,.04)", borderLeft: `3px solid ${col}`, display: "flex", flexDirection: "column", gap: 2 }}>
              <div className="flex items-center justify-between gap-1.5" style={{ fontSize: 11.5 }}>
                <span className="truncate font-bold" style={{ color: col }}>
                  {c.live ? "● " : ""}{c.kind === "coordinator" ? "👑 " : ""}{c.code || c.name}
                </span>
                <span className="shrink-0" style={{ fontSize: 10, color: "#94a3b8" }}>{c.model || "Agent"} · {agoShort(c.lastSeen)}</span>
              </div>
              <div className="flex items-center justify-between gap-2" style={{ fontSize: 10.5, color: "#cbd5e1" }}>
                <span className="truncate">{c.kit || c.name}</span>
                <span className="shrink-0 tabular-nums" style={{ color: "#93c5fd" }}>{fmtTok(c.tokens)} tok{ctxPct != null ? ` · ${ctxPct}% ctx` : ""}</span>
              </div>
            </div>
          );
        })}
      </div>
    ));
  };

  return (
    <section data-allinone-cpanel={mode} className="flex flex-col gap-2" style={{ font: "12px/1.4 Inter, system-ui, sans-serif", color: "#eef2ff" }}>
      {/* Layout switcher (A-D) + drag hint */}
      <div data-cp-top="" className="flex flex-wrap items-center gap-1" style={{ padding: "4px 6px", borderRadius: 10, background: "rgba(10,14,28,.85)", border: "1px solid rgba(255,255,255,.14)" }}>
        <b style={{ fontSize: 11.5, marginRight: 4, color: "#7dd3fc" }}>Command Hub</b>
        <LaneSwitch/><LayoutControls/>
        {!activeNow.length && !!inactiveChats.length && !showInactive && <Button size="xs" variant="ghost" onClick={()=>setShowInactive(true)}>Show idle ({inactiveChats.length})</Button>}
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
        <button type="button" onClick={() => setShowStartCards(!showStartCards)} style={{ marginLeft: "auto", padding: "2px 7px", borderRadius: 7, border: "1px solid rgba(255,255,255,.18)", background: "transparent", color: "#cbd5e1", fontSize: 10.5, cursor: "pointer" }}>
          {showStartCards ? "Hide Start" : "Start Cards"}
        </button>
      </div>

      {order.map(renderBox)}
      {showStartCards ? children : null}
    </section>
  );
}

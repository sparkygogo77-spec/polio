"use client";
/**
 * 🏮 LANTERNWALL part 4: the small floating coordinator tab. It comes up the moment a model is marked (right-click on
 * its card), and is the same coordinator panel's terminal, nothing else: the line (`MessageVoid`, bare) aimed at the
 * current coordinator (the green seat, `currentOf(columnsOf(feed))`), its messages above it when expanded. The line
 * starts with the marked models' names, so a send is the same press the Builder's line makes (`/lanes/press`).
 */
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { create } from "zustand";
import { MessageVoid, withWholeLines } from "@/features/agents/panel";
import { columnsOf, coordLabel, currentOf } from "@/features/agents/manager";
import { readLanes, useLive } from "@/features/agents/feed";
import { promptStart, toggleMark, type Marked } from "./marks";

export const useMarks = create<{ mod: string; modName: string; list: Marked[]; big: boolean }>()(() => ({ mod: "", modName: "", list: [], big: false }));
/** Right-click on a model card: mark or unmark it, and put the caret in the tab's line at once. */
export const markModel = (mod: string, m: Marked, modName?: string) => useMarks.setState((s) => ({ mod, modName: modName ?? (s.mod === mod ? s.modName : mod), list: toggleMark(s.mod === mod ? s.list : [], m) }));
export const clearMarks = () => useMarks.setState({ list: [], big: false });

const INK = "#f6f1ff", DIM = "#a9b6c8", SANS = "Inter, system-ui, sans-serif";

export function PromptTab() {
  const { mod, modName, list, big } = useMarks();
  const read = useLive((s) => s.lanes.feed);
  const tab = React.useRef<HTMLDivElement>(null);
  const wrote = React.useRef("");
  const on = list.length > 0;
  React.useEffect(() => {
    if (!on) return;
    void readLanes();
    const t = shownInterval(() => void readLanes(), 5000);
    return () => window.clearInterval(t);
  }, [on]);
  const col = React.useMemo(() => currentOf(columnsOf(read ?? null)), [read]);
  const start = promptStart(modName || mod, list);
  /* The line's start follows the marks; whatever J typed after it stays. */
  React.useEffect(() => {
    if (!on) { wrote.current = ""; return; }
    let tries = 20, timerId = 0, cancelled = false;
    const put = () => {
      if (cancelled) return;
      const line = tab.current?.querySelector<HTMLTextAreaElement>("textarea[data-void-text-input]");
      if (!line) { if (tries-- > 0) timerId = window.setTimeout(put, 80); return; }
      const was = line.value;
      const rest = wrote.current && was.startsWith(wrote.current) ? was.slice(wrote.current.length) : was.trim() ? ` ${was}` : "";
      const next = start + rest.replace(/^\s+/, "");
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(line, next);
      line.dispatchEvent(new Event("input", { bubbles: true }));
      line.focus();
      line.setSelectionRange(next.length, next.length);
      wrote.current = start;
    };
    put();
    return () => { cancelled = true; window.clearTimeout(timerId); };
  }, [start, on, col?.id]);
  if (!on || typeof document === "undefined") return null;
  const tone = col?.colours.outer ?? "#2fd27a";
  return createPortal(
    <div ref={tab} data-prompt-tab="" data-big={big ? "" : undefined} data-to={col?.id ?? ""} role="dialog" aria-label="Prompt the coordinator about the marked models"
      onContextMenu={(e) => e.stopPropagation()}
      style={{ position: "fixed", right: 18, bottom: 18, zIndex: 60, width: big ? 520 : 400, height: big ? "min(560px, 70vh)" : "auto", display: "flex", flexDirection: "column", borderRadius: 12, overflow: "hidden", background: "#000", border: `1px solid ${tone}`, boxShadow: `0 0 14px ${tone}55, 0 18px 50px rgba(0,0,0,.6)` }}>
      <div data-prompt-head="" style={{ display: "flex", alignItems: "center", gap: 6, padding: "5px 6px 5px 10px", flexWrap: "wrap", borderBottom: "1px solid rgba(255,255,255,.08)" }}>
        <span style={{ color: tone, font: `800 11px ${SANS}`, whiteSpace: "nowrap" }}>{col ? coordLabel(col) : "Coordinator"}</span>
        {list.map((m) => (
          <button key={m.id} type="button" data-prompt-chip={m.id} title={`Unmark ${m.name}`} onClick={() => markModel(mod, m)}
            style={{ display: "flex", alignItems: "center", gap: 3, height: 20, padding: "0 6px", borderRadius: 10, border: "1px solid #ffb45488", background: "#ffb4541c", color: INK, font: `700 11px ${SANS}`, cursor: "pointer" }}>{m.name}<X size={10} /></button>
        ))}
        <span style={{ marginLeft: "auto", display: "flex", gap: 2 }}>
          <button type="button" data-prompt-expand="" aria-expanded={big} title={big ? "Just the line" : "Open the terminal: the coordinator's messages above the line"} aria-label={big ? "Just the line" : "Open the terminal: the coordinator's messages above the line"} onClick={() => useMarks.setState({ big: !big })}
            style={{ display: "grid", placeItems: "center", width: 22, height: 22, borderRadius: 6, border: 0, background: "transparent", color: DIM, cursor: "pointer" }}>{big ? <ChevronDown size={14} /> : <ChevronUp size={14} />}</button>
          <button type="button" data-prompt-close="" title="Unmark all and put the tab away" aria-label="Unmark all and put the tab away" onClick={clearMarks}
            style={{ display: "grid", placeItems: "center", width: 22, height: 22, borderRadius: 6, border: 0, background: "transparent", color: DIM, cursor: "pointer" }}><X size={14} /></button>
        </span>
      </div>
      <div style={{ position: "relative", display: "flex", flexDirection: "column", flex: big ? 1 : "0 0 auto", minHeight: 0 }}>
        <MessageVoid bare open={big} onEscape={() => useMarks.setState({ big: false })} lineH={32}
          coord={col?.coord ? withWholeLines(col.coord, col.coord.whole ?? null) : null} feed={read ?? null} colour={col?.colours ?? { outer: tone, inner: "#b8ffd8", block: "verdant", turn: 0, fill: "rgba(10,92,52,.5)" }} priv={false}
          name={col ? coordLabel(col) : undefined} style={{ flex: big ? 1 : "0 0 auto", minHeight: 0 }} />
      </div>
    </div>,
    document.body,
  );
}

if (typeof window !== "undefined") (window as unknown as { __promptTab?: unknown }).__promptTab = { state: () => ({ ...useMarks.getState(), line: document.querySelector<HTMLTextAreaElement>("[data-prompt-tab] textarea")?.value ?? null }) };

"use client";
/**
 * 🏠 HOMEFIX item 3: the same small Delete on every question and round wherever it shows, and one Undo bar for what was
 * just deleted (`dismiss.ts#deleteQuestion`: hidden at once, the press goes after a few seconds unless undone).
 */
import * as React from "react";
import { deleteQuestion, undoDismiss, useDismissed } from "./dismiss";

export function DeleteQuestion({ id, title = "", what = "question", label = "✕", style }: { id: string; title?: string; what?: string; label?: string; style?: React.CSSProperties }) {
  return (
    <button type="button" data-question-delete={id} aria-label={`Delete this ${what}`} title={`Delete this ${what}: Undo for a few seconds, then the coordinator closes it`}
      onClick={(e) => { e.stopPropagation(); e.preventDefault(); deleteQuestion(id, title); }}
      style={{ flex: "none", height: 22, minWidth: 22, padding: "0 6px", borderRadius: 6, fontSize: 11, fontWeight: 900, color: "#ffd0d0", background: "rgba(0,0,0,.4)", border: "1px solid rgba(255,140,140,.6)", cursor: "pointer", textShadow: "none", ...style }}>
      {label}
    </button>
  );
}

/** What was just deleted, each with Undo while it can still come back. */
export function UndoDeletes() {
  const waiting = useDismissed((s) => s.waiting);
  const titles = useDismissed((s) => s.titles);
  const ids = Object.keys(waiting);
  if (!ids.length) return null;
  return (
    <div data-undo-deletes={ids.length} role="status" style={{ position: "fixed", left: "50%", bottom: 18, translate: "-50% 0", zIndex: 90, display: "flex", flexDirection: "column", gap: 6, pointerEvents: "none" }}>
      {ids.map((id) => (
        <div key={id} data-undo-delete={id} style={{ pointerEvents: "auto", display: "flex", alignItems: "center", gap: 10, padding: "7px 10px 7px 14px", borderRadius: 10, background: "rgba(14,10,26,.94)", border: "1px solid rgba(255,140,140,.5)", color: "#f6f1ff", font: "600 12.5px Inter, system-ui, sans-serif", boxShadow: "0 8px 30px rgba(0,0,0,.5)" }}>
          <span style={{ maxWidth: 360, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>Deleted{titles[id] ? ` “${titles[id]}”` : " a question"}</span>
          <button type="button" data-undo-delete-key={id} onClick={() => undoDismiss(id)} style={{ height: 24, padding: "0 10px", borderRadius: 7, border: "1px solid rgba(255,255,255,.3)", background: "rgba(255,255,255,.14)", color: "#fff", font: "800 12px Inter, system-ui, sans-serif", cursor: "pointer" }}>Undo</button>
        </div>
      ))}
    </div>
  );
}

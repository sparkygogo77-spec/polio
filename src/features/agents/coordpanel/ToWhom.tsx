"use client";
/**
 * 🧭 FABLEPANEL (J, 16 Dec 2026), the coordinator chat as the one panel:
 *   · ToWhom: who the box writes to. The coordinator first, then each chat it runs as one small chip (emoji and code word,
 *     a dot in its state's colour); the working ones show, the rest wait in the ⋯ menu. A press picks it; Send goes there.
 *   · NotesRound: saved notes from this browser, including those still waiting in another seat.
 */
import * as React from "react";
import { ChevronDown, ChevronRight, MoreHorizontal, NotebookPen } from "lucide-react";
import type { ToChat } from "./allChats";
import { hasLeadingIcon, secondaryCodeBadge, withSingleEmoji } from "../desktopTitle";

const STATE_DOT: Record<string, string> = { coordinator: "#21ff5a", work: "#35c8ff", need: "#ff8f8f", done: "rgba(255,255,255,.45)", park: "#ffc46b", rest: "rgba(255,255,255,.3)" };
const SHOWN = 6;

export function ToWhom({ list, pick, onPick, tone }: { list: ToChat[]; pick: string | null; onPick: (id: string | null) => void; tone: string }) {
  const [more, setMore] = React.useState(false);
  if (list.length < 2) return null;
  const head = list[0]!, rest = list.slice(1);
  const live = rest.filter((c) => c.state === "work" || c.state === "need" || c.coordinator || c.id === pick)
    .sort((a, b) => Number(b.id === pick) - Number(a.id === pick) || Number(b.coordinator) - Number(a.coordinator));
  const shown = [head, ...live.slice(0, SHOWN)], hidden = list.filter((c) => !shown.includes(c));
  const on = pick ?? head.id;
  const chip = (c: ToChat) => {
    const label = c.desktopTitle || c.code;
    const codeBadge = secondaryCodeBadge(label, c.code);
    const fullTip = withSingleEmoji(c.emoji, label) + (codeBadge ? ` (${codeBadge})` : "") + (c.coordinator ? " (the coordinator)" : "");
    const showEmoji = !!c.emoji && !hasLeadingIcon(label);
    return (
      <button key={c.id} type="button" data-void-to-chat={c.id} aria-pressed={on === c.id} title={`Write to ${fullTip}`}
        onClick={() => { onPick(c.id === head.id ? null : c.id); setMore(false); }}
        style={{ display: "inline-flex", alignItems: "center", gap: 3, maxWidth: 220, flexShrink: 0, height: 20, padding: "0 6px", borderRadius: 6, fontSize: 10.5, fontWeight: 800, whiteSpace: "nowrap", cursor: "pointer",
          color: on === c.id ? "#000" : "#e9e4f5", background: on === c.id ? tone : "rgba(255,255,255,.06)", border: `1px solid ${on === c.id ? tone : "rgba(255,255,255,.16)"}` }}>
        <span aria-hidden style={{ width: 6, height: 6, flexShrink: 0, borderRadius: 3, background: STATE_DOT[c.state] ?? "rgba(255,255,255,.4)" }} />
        {showEmoji ? <span aria-hidden className="shrink-0">{c.emoji}</span> : null}<span className="min-w-0 truncate">{label}</span>
      </button>
    );
  };
  return (
    <div data-void-to-whom={list.length} style={{ position: "relative", display: "flex", minWidth: 0, maxWidth: "100%", alignItems: "center", gap: 4 }}>
      <span style={{ fontSize: 10.5, color: "#8c85a0", fontWeight: 700 }}>To</span>
      <div className="flex min-w-0 gap-1 overflow-x-auto [scrollbar-width:none]">{shown.map(chip)}</div>
      {hidden.length ? (
        <button type="button" data-void-to-more={hidden.length} aria-expanded={more} title={`${hidden.length} more chats`} onClick={() => setMore((v) => !v)}
          style={{ display: "inline-flex", alignItems: "center", gap: 2, height: 20, padding: "0 5px", borderRadius: 6, fontSize: 10.5, fontWeight: 800, color: "#e9e4f5", background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.16)", cursor: "pointer" }}>
          <MoreHorizontal aria-hidden style={{ width: 12, height: 12 }} />{hidden.length}
        </button>
      ) : null}
      {more ? (
        <div data-void-to-menu="" role="menu" style={{ position: "absolute", bottom: 24, left: 0, zIndex: 5, display: "flex", flexWrap: "wrap", gap: 4, width: "100%", maxWidth: "min(360px, calc(100vw - 24px))", maxHeight: "min(180px, 40dvh)", overflowY: "auto", padding: 6, borderRadius: 8, background: "rgba(8,4,16,.97)", border: "1px solid rgba(255,255,255,.2)", boxShadow: "0 8px 24px rgba(0,0,0,.6)" }}>
          {hidden.map(chip)}
        </div>
      ) : null}
    </div>
  );
}

type Folded = { id: string; at: string; text: string; to?: { id: string; label: string }; replyNumber?: number };

export function NotesRound({ notes, open, onToggle, tone, hide }: { notes: Folded[]; open: boolean; onToggle: () => void; tone: string; hide: (s: string) => string }) {
  if (!notes.length) return null;
  return (
    <li data-void-notes-round={notes.length} data-open={open ? "1" : "0"} style={{ listStyle: "none", border: `1px solid ${tone}55`, borderRadius: 9, background: "rgba(255,255,255,.03)" }}>
      <button type="button" onClick={onToggle} aria-expanded={open} style={{ display: "flex", alignItems: "center", gap: 5, width: "100%", padding: "4px 8px", border: 0, background: "transparent", color: tone, fontSize: 11.5, fontWeight: 800, cursor: "pointer", textAlign: "left" }}>
        {open ? <ChevronDown aria-hidden style={{ width: 13, height: 13 }} /> : <ChevronRight aria-hidden style={{ width: 13, height: 13 }} />}
        <NotebookPen aria-hidden style={{ width: 12, height: 12 }} />Saved notes · {notes.length}
      </button>
      {open ? (
        <ol data-void-notes-list="" style={{ margin: 0, padding: "0 10px 6px 28px", display: "flex", flexDirection: "column", gap: 3, fontSize: 11.5, color: "#d9d3ea", maxHeight: 220, overflowY: "auto" }}>
          {[...notes].reverse().map((n) => (
            <li key={n.id} data-void-folded-note={n.id} style={{ overflowWrap: "anywhere" }}>
              <span style={{ color: "#b6b0c6" }}>{new Date(n.at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}{n.to ? ` · ${hide(n.to.label)}` : ""}{n.replyNumber ? ` · #${n.replyNumber}` : ""} · </span>{hide(n.text)}
            </li>
          ))}
        </ol>
      ) : null}
    </li>
  );
}

/** The corner key: how many notes are folded; a press goes to the round and opens it. */
export function NotesJump({ count, tone, onJump }: { count: number; tone: string; onJump: () => void }) {
  if (!count) return null;
  return (
    <button type="button" data-void-notes-jump={count} title={`Show saved notes in this browser (${count})`} onClick={onJump}
      style={{ position: "absolute", zIndex: 3, top: 6, right: 8, display: "inline-flex", alignItems: "center", gap: 3, height: 20, padding: "0 6px", borderRadius: 6, fontSize: 10.5, fontWeight: 800, color: "#000", background: tone, border: 0, cursor: "pointer", boxShadow: "0 0 8px rgba(0,0,0,.6)" }}>
      <NotebookPen aria-hidden style={{ width: 11, height: 11 }} />{count}
    </button>
  );
}

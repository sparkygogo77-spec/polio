"use client";
/**
 * 💬 COORDCHAT (J, 11 Dec 2026: "indicate somehow if my notesare read live by the coordinator in my coordinator panel
 * notes and coordinator chat"): one tick once a note is sent, two lit ticks once the coordinator read it, then the chat
 * that took it, by its icon (a press shows that chat). On each note over the line and on J's own lines in the chat.
 */
import * as React from "react";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { useLive } from "../feed";
import { iconOf } from "../chatLook";
import { jumpToPane } from "../panel/PointAnswer";
import { noteWhere, whereWords, type NoteRead } from "./coordLive";

const READ = "#6fd3ff";
const clock = (at: string) => { const d = new Date(at); return Number.isFinite(d.getTime()) ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : ""; };
const bare = (s: string | undefined) => (s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/** `names`: the takers' code words beside their icons (in the chat, where there is room). */
export function NoteTicks({ at, names = false }: { at: string; names?: boolean }) {
  useTokensLive();
  const notes = useTokenStore((s) => (s.read?.ok ? (s.read as { notes?: NoteRead[] }).notes : undefined));
  const feed = useLive((s) => s.lanes.feed);
  const w = noteWhere(at, notes);
  const chats = React.useMemo(() => (w.took.length ? feed?.coordinators.flatMap((c) => c.chats) ?? [] : []), [feed, w.took.length]);
  const read = !!w.readAt || w.took.length > 0;
  return (
    <span data-note-ticks={w.stage} data-note-took={w.took.join(" ") || undefined} title={whereWords(w, clock)} aria-label={whereWords(w, clock)}
      style={{ flex: "none", display: "inline-flex", alignItems: "center", gap: 3, fontSize: 10.5, lineHeight: "14px", whiteSpace: "nowrap", textShadow: "none" }}>
      <svg key={read ? "read" : "sent"} aria-hidden width={14} height={9} viewBox="0 0 14 9" fill="none" stroke={read ? READ : "#8f899e"} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" style={read ? { filter: `drop-shadow(0 0 3px ${READ})` } : undefined}>
        <path d="M1 5 3.5 7.5 8.5 1.5" />{read ? <path d="M6.5 7.2 7 7.5 12.5 1.5" /> : null}
      </svg>
      {w.took.slice(0, names ? 6 : 2).map((code) => {
        const x = chats.find((c) => bare(c.code) === bare(code));
        const face = <>{iconOf(x?.emoji || "💬")}{names ? ` ${code}` : ""}</>;
        const look: React.CSSProperties = { padding: 0, border: 0, background: "transparent", font: "inherit", color: "#cfc6e6" };
        return x && !x.id.startsWith("pending:")
          ? <button key={code} type="button" data-note-taker={code} title={`${code} took it: show that chat`} onClick={(e) => { e.stopPropagation(); jumpToPane(x.id); }} style={{ ...look, cursor: "pointer" }}>{face}</button>
          : <span key={code} data-note-taker={code} title={`${code} took it`} style={look}>{face}</span>;
      })}
      {!names && w.took.length > 2 ? <span style={{ color: "#8f899e" }}>+{w.took.length - 2}</span> : null}
    </span>
  );
}

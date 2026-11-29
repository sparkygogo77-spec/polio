"use client";
/**
 * 💬 QHUB6 (J, 29 Nov 18:58: "my controls to swap between the questions should be relevant in the console control box,
 * give it another layer of slim buttons including a question cycler that switches between chats questions indicated by
 * the coolor of the console bar or a part of it with the button being the icon of the chat and color pane matched as
 * well"): one slim row of buttons, one per chat with an open question, each that chat's icon in its own colour. A press
 * shows that chat's question; pressed again, its next one. The row's left strip takes the colour of the chat whose
 * question is shown (`useAskTone` gives the same colour to the bar around it).
 */
import * as React from "react";
import { chipOf, nextAskId } from "./askRow";
import { useAsks, wantAsk } from "./askStore";
import { DiffNote } from "./DiffNote";

/** The colour of the chat whose question is shown, or null when none is. */
export function useAskTone(): string | null {
  const chips = useAsks((s) => s.chips), on = useAsks((s) => s.on);
  return chipOf(chips, on)?.tone ?? null;
}

export function QuestionRow({ style }: { style?: React.CSSProperties }) {
  const chips = useAsks((s) => s.chips), on = useAsks((s) => s.on);
  if (!chips.length) return null;
  const now = chipOf(chips, on);
  return (
    <div data-question-row={chips.length} data-question-row-on={now?.chat ?? ""} role="group" aria-label="Questions from the chats" onPointerDown={(e) => e.stopPropagation()}
      style={{ display: "flex", alignItems: "center", gap: 4, minWidth: 0, flexWrap: "wrap", paddingLeft: 7, borderLeft: `3px solid ${now?.tone ?? "rgba(255,255,255,.25)"}`, ...style }}>
      <span style={{ fontSize: 10.5, fontWeight: 700, color: "#a9b6c8", marginRight: 2, whiteSpace: "nowrap" }}>Questions</span>
      {chips.map((c) => {
        const lit = now?.chat === c.chat;
        const at = lit && on ? c.ids.indexOf(on) : -1;
        const words = `${c.code}: ${c.ids.length} open ${c.ids.length === 1 ? "question" : "questions"}${lit ? (c.ids.length > 1 ? ` (showing ${at + 1}; press for the next)` : " (shown now)") : ". Press to show it"}`;
        return (
          <button key={c.chat} type="button" data-question-chip={c.code} data-question-chip-tone={c.tone} aria-pressed={lit} title={words} aria-label={words}
            onClick={(e) => { e.stopPropagation(); const id = nextAskId(c, on); if (id) wantAsk(id); }}
            className="tactile inline-flex shrink-0 items-center gap-1 rounded-md"
            style={{ height: 22, padding: "0 6px 0 3px", fontSize: 11, fontWeight: 800, color: lit ? "#04121c" : "#fff", background: lit ? c.tone : `${c.tone}26`, border: `1px solid ${c.tone}`, boxShadow: lit ? `0 0 8px ${c.tone}aa` : "none", cursor: "pointer" }}>
            <span aria-hidden style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 17, height: 17, fontSize: 12, lineHeight: 1, borderRadius: 5, background: "rgba(255,255,255,.88)" }}>{c.icon}</span>
            {c.code}{c.ids.length > 1 ? <span style={{ opacity: 0.75 }}>{lit ? ` ${at + 1}/${c.ids.length}` : ` ·${c.ids.length}`}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

const bare = (s: string) => s.replace(/\.(glb|gltf)$/i, "").trim().toLowerCase();
/** 💬 QHUB6: in the model view, the take in view's differences from the question's other takes, glowing (J, 19:02). */
export function TakeDiff({ name, style }: { name: string; style?: React.CSSProperties }) {
  const takes = useAsks((s) => s.takes);
  const t = takes.find((x) => bare(x.model) === bare(name));
  if (!t || !t.says.length) return null;
  return <DiffNote key={t.key} what={t.key.toUpperCase()} says={t.says} attrs={{ "data-model-take-diff": t.key }} style={{ marginTop: 0, fontSize: 11.5, padding: "2px 8px", ...style }} />;
}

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
import { useAskAnswer, useAsks, wantAsk } from "./askStore";
import { tweakAnswer } from "./askRow";
import { DiffNote } from "./DiffNote";

/** The colour of the chat whose question is shown, or null when none is. */
export function useAskTone(): string | null {
  const chips = useAsks((s) => s.chips), on = useAsks((s) => s.on);
  return chipOf(chips, on)?.tone ?? null;
}

export function QuestionRow({ style, line = false }: { style?: React.CSSProperties; /** ⭐ RATEPLUS: one line that slides sideways, so many chats never push the view down. */ line?: boolean }) {
  const chips = useAsks((s) => s.chips), on = useAsks((s) => s.on);
  const row = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { if (!line) return; const el = row.current, lit = el?.querySelector<HTMLElement>("[aria-pressed=true]"); if (el && lit) el.scrollLeft = Math.max(0, lit.offsetLeft - el.offsetLeft - 80); }, [line, on, chips.length]);
  if (!chips.length) return null;
  const now = chipOf(chips, on);
  return (
    <div ref={row} data-question-row-line={line ? "" : undefined} onWheel={line ? (e) => { e.currentTarget.scrollLeft += e.deltaY || e.deltaX; } : undefined} data-question-row={chips.length} data-question-row-on={now?.chat ?? ""} role="group" aria-label="Questions from the chats" tabIndex={line ? 0 : undefined}
      onKeyDown={line ? (e) => {
        if (e.target !== e.currentTarget || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.scrollLeft += e.key === "ArrowLeft" ? -160 : 160;
      } : undefined}
      title={line ? "Scroll sideways with the wheel or focus this row and use the arrow keys" : undefined} onPointerDown={(e) => e.stopPropagation()}
      style={{ display: "flex", alignItems: "center", gap: 4, minWidth: 0, ...(line ? { flexWrap: "nowrap" as const, overflowX: "auto" as const, scrollbarWidth: "none" as const, flex: "none" } : { flexWrap: "wrap" as const }), paddingLeft: 7, borderLeft: `3px solid ${now?.tone ?? "rgba(255,255,255,.25)"}`, ...style }}>
      <span style={{ fontSize: 10.5, fontWeight: 700, color: "#a9b6c8", marginRight: 2, whiteSpace: "nowrap" }}>Questions{line && chips.length > 1 ? <span aria-hidden> ↔</span> : null}</span>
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

/**
 * 💬 QHUB6 Part 5 (J: tweak "from the workspace" too): the take in the model view that belongs to the question shown has
 * its own Tweak: the words are saved as that question's answer, naming the take ("Tweak P1 (label): …").
 */
export function TakeTweak({ name }: { name: string }) {
  const takes = useAsks((s) => s.takes), on = useAsks((s) => s.on);
  const answer = useAskAnswer((s) => s.answer);
  const [open, setOpen] = React.useState(false);
  const [words, setWords] = React.useState("");
  const [said, setSaid] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const t = takes.find((x) => bare(x.model) === bare(name));
  if (!t || !on || !answer) return null;
  const send = async () => {
    const w = words.trim();
    if (!w || busy) return;
    setBusy(true);
    const r = await answer(on, tweakAnswer(t.key, t.label, w));
    setBusy(false);
    if (r) { setSaid(r); return; }
    setWords(""); setOpen(false); setSaid(`Tweak for ${t.key.toUpperCase()} saved as your answer.`);
  };
  const look: React.CSSProperties = { height: 24, padding: "0 8px", borderRadius: 6, fontSize: 11.5, fontWeight: 800, color: "#fff", background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)", cursor: "pointer" };
  return (
    <span data-model-take-tweak={t.key} style={{ display: "inline-flex", alignItems: "center", gap: 4, minWidth: 0 }} onPointerDown={(e) => e.stopPropagation()}>
      {open ? (
        <form style={{ display: "inline-flex", minWidth: 0, gap: 4 }} onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <input data-model-take-tweak-words="" autoFocus aria-label={`Tweak ${t.key.toUpperCase()}`} placeholder={`Tweak ${t.key.toUpperCase()}: what to change…`} value={words} onChange={(e) => setWords(e.target.value)} onKeyDown={(e) => e.stopPropagation()}
            style={{ minWidth: 0, flex: "1 1 120px", maxWidth: 220, height: 24, padding: "0 8px", borderRadius: 6, border: "1px solid rgba(255,255,255,.3)", background: "rgba(0,0,0,.6)", color: "#fff", fontSize: 11.5 }} />
          <button type="submit" data-model-take-tweak-send="" disabled={busy || !words.trim()} style={{ ...look, opacity: busy || !words.trim() ? 0.5 : 1 }}>Send</button>
        </form>
      ) : <button type="button" data-model-take-tweak-open="" title={`Tweak ${t.key.toUpperCase()}: your words are saved as the answer`} onClick={() => setOpen(true)} style={look}>Tweak {t.key.toUpperCase()}</button>}
      {said ? <span data-model-take-tweak-said="" role="status" style={{ fontSize: 11, color: /^Not/.test(said) ? "#ffc9c9" : "#b8f5c8" }}>{said}</span> : null}
    </span>
  );
}

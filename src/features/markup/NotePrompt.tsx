"use client";
/**
 * 🪟 BEZEL, part 2 (J, 23 Nov 2026: "These notes chats should all be managed and typed within the console terminal so i
 * can see my full prompt being typed up"): every mark J has drawn and not sent is one line of the prompt in the
 * coordinator's bottom box, in drawing order, "1 (circle): his words", each line his to read and edit there. The
 * floating note card on the board is gone; the number badge on the board stays.
 *
 * A note with `^` or "next line" in it points at the next mark he draws: the line shows "1 → 2" (edits.ts `nextOf`),
 * and the board draws a thin dotted link between the two badges (MarkupLayer).
 *
 * Where a note starts: a key J types while marking (MarkupLayer), a press on a board badge's list row ("+ note"), or a
 * click on the line itself. `useNoteAsk` carries the ask; the panel opens its box and this puts the caret in the line.
 */
import * as React from "react";
import { chipColour, chipKind } from "./Chip";
import { markWord, nextOf, rowWords, type Edit } from "./edits";
import { setEdits, useKept } from "./kept";
import { noteAsked, useNoteAsk } from "./store";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const DIM = "#9aa6b8";

/** The tag's colour: a move, swap or rename keeps its chip colour; a drawn mark takes the panel's. */
const tagOf = (e: Edit, tone: string) => (chipKind(e) === "mark" ? tone : chipColour(chipKind(e)));

export function NotePrompt({ tone }: { tone: string }) {
  const edits = useKept((s) => s.edits);
  const ask = useNoteAsk();
  const inputs = React.useRef(new Map<number, HTMLInputElement>());
  /* An ask for a line: the caret goes to its end, with the key J pressed on the board already in it. */
  React.useEffect(() => {
    if (ask.id === null) return;
    const id = ask.id, first = ask.first;
    let tries = 0;
    const go = () => {
      const el = inputs.current.get(id);
      if (!el) { if (tries++ < 30) t = window.setTimeout(go, 50); return; }
      if (first) setEdits((all) => all.map((x) => (x.id === id ? { ...x, note: x.note + first } : x)));
      el.focus();
      requestAnimationFrame(() => { const n = el.value.length; el.setSelectionRange(n, n); });
      noteAsked();
    };
    let t = window.setTimeout(go, 0);
    return () => window.clearTimeout(t);
  }, [ask.id, ask.at, ask.first]);
  if (!edits.length) return null;
  const nOf = (id: number) => edits.findIndex((e) => e.id === id) + 1;
  return (
    <ol data-note-prompt={edits.length} aria-label="Your marks, one line each: type a note on any of them"
      style={{ listStyle: "none", margin: 0, padding: "2px 0", display: "flex", flexDirection: "column", gap: 2, fontFamily: mono, fontSize: 12, lineHeight: 1.35 }}>
      {edits.map((e, i) => {
        const n = i + 1, c = tagOf(e, tone), linked = nextOf(e, edits);
        return (
          <li key={e.id} data-note-line={n} data-note-id={e.id} data-note-next={linked !== undefined ? nOf(linked) : undefined} title={rowWords(e)}
            style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
            <span data-note-tag={n} aria-hidden style={{ flex: "none", minWidth: 18, height: 18, padding: "0 4px", borderRadius: 9, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 10.5, fontWeight: 800, color: "#04121c", background: c, boxShadow: `0 0 6px ${c}66` }}>{n}</span>
            <span data-note-kind="" style={{ flex: "none", color: DIM }}>({markWord(e)}){linked !== undefined ? <b data-note-link={`${n}→${nOf(linked)}`} style={{ color: c, marginLeft: 4 }}>{n} → {nOf(linked)}</b> : null}:</span>
            <input data-note-input={n} ref={(el) => { if (el) inputs.current.set(e.id, el); else inputs.current.delete(e.id); }}
              aria-label={`Note on mark ${n}, the ${markWord(e)}`} value={e.note} placeholder={linked === undefined && i === edits.length - 1 ? "what to change here (^ links it to your next mark)" : "what to change here"}
              onChange={(ev) => { const v = ev.target.value; setEdits((all) => all.map((x) => (x.id === e.id ? { ...x, note: v } : x))); }}
              onKeyDown={(ev) => {
                ev.stopPropagation();
                /* Enter or ↓: the next line; ↑: the one before; the last line's Enter goes to the message box under it. */
                const to = ev.key === "ArrowUp" ? i - 1 : ev.key === "ArrowDown" || ev.key === "Enter" ? i + 1 : null;
                if (to === null) return;
                ev.preventDefault();
                const next = edits[to] ? inputs.current.get(edits[to]!.id) : null;
                if (next) next.focus();
                else if (to >= edits.length) ev.currentTarget.closest("[data-void-input]")?.querySelector<HTMLTextAreaElement>("[data-void-text-input]")?.focus();
              }}
              onKeyUp={(ev) => ev.stopPropagation()}
              style={{ flex: "1 1 auto", minWidth: 0, height: 20, padding: "0 4px", border: 0, borderBottom: `1px solid ${c}55`, background: "transparent", color: "#fff", font: `12px ${mono}`, outline: "none" }} />
          </li>
        );
      })}
    </ol>
  );
}

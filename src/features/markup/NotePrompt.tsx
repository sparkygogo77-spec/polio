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
import { removeKept, setEdits, useKept } from "./kept";
import { noteAsked, pointStack, useEditStack, useNoteAsk } from "./store";
import { pressKeyProps } from "@/features/agents/panel/PanePolish";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const DIM = "#9aa6b8";

/** The tag's colour: a move, swap or rename keeps its chip colour; a drawn mark takes the panel's. */
const tagOf = (e: Edit, tone: string) => (chipKind(e) === "mark" ? tone : chipColour(chipKind(e)));

/**
 * 🪟 BEZEL part 3: the one key at the left of the panel's line for every edit waiting, "+N". Pointed at, the edits
 * stack up from the line; pressed, they stay until it is pressed again.
 */
export function EditsButton({ tone }: { tone: string }) {
  const n = useKept((s) => s.edits.length);
  const pinned = useEditStack((s) => s.pinned);
  const open = useEditStack((s) => s.hover || s.pinned);
  if (!n) return null;
  const words = `${n} ${n === 1 ? "edit" : "edits"} waiting: point to see ${n === 1 ? "it" : "them"}, press to keep ${n === 1 ? "it" : "them"} open`;
  return (
    <button type="button" data-line-edits={n} data-press-key="" aria-expanded={open} aria-pressed={pinned} title={words} aria-label={words} {...pressKeyProps<HTMLButtonElement>()}
      onPointerEnter={() => pointStack(true)} onPointerLeave={() => pointStack(false)} onClick={() => useEditStack.setState((s) => ({ pinned: !s.pinned }))}
      style={{ flex: "none", alignSelf: "flex-end", height: 22, minWidth: 28, margin: "5px 0", padding: "0 6px", borderRadius: 6, fontSize: 11.5, fontWeight: 800, fontFamily: mono, color: open ? "#04121c" : tone, background: open ? tone : `${tone}26`, border: `1px solid ${tone}aa`, boxShadow: `0 1px 0 ${tone}44, inset 0 1px 0 rgba(255,255,255,.14)` }}>
      +{n}
    </button>
  );
}

export function NotePrompt({ tone, stacked = false }: { tone: string; stacked?: boolean }) {
  const edits = useKept((s) => s.edits);
  const ask = useNoteAsk();
  const shown = useEditStack((s) => s.hover || s.pinned);
  const inputs = React.useRef(new Map<number, HTMLInputElement>());
  /* An ask for a line: the caret goes to its end, with the key J pressed on the board already in it. */
  React.useEffect(() => {
    if (ask.id === null) return;
    if (stacked) useEditStack.setState({ pinned: true });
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
  }, [ask.id, ask.at, ask.first, stacked]);
  React.useEffect(() => { if (!edits.length) useEditStack.setState({ pinned: false, hover: false }); }, [edits.length]);
  if (!edits.length || (stacked && !shown)) return null;
  const nOf = (id: number) => edits.findIndex((e) => e.id === id) + 1;
  return (
    <ol data-note-prompt={edits.length} data-edit-stack={stacked ? "" : undefined} aria-label="Your marks, one line each: type a note on any of them"
      onPointerEnter={stacked ? () => pointStack(true) : undefined} onPointerLeave={stacked ? () => pointStack(false) : undefined}
      style={{ listStyle: "none", margin: 0, padding: stacked ? "6px 10px 4px 0" : "2px 0", display: "flex", flexDirection: "column", gap: 2, fontFamily: mono, fontSize: 12, lineHeight: 1.35, ...(stacked ? { maxHeight: 220, overflowY: "auto", borderBottom: `1px solid ${tone}33` } : {}) }}>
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
            {stacked ? <span data-note-words="" style={{ flex: "0 1 auto", maxWidth: "38%", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: DIM, fontSize: 10.5 }}>{rowWords(e)}</span> : null}
            {stacked ? <button type="button" data-note-remove={n} aria-label={`Drop mark ${n}`} title="Drop this edit" onClick={() => removeKept(e.id)} style={{ flex: "none", width: 18, height: 18, borderRadius: 4, color: DIM, fontWeight: 900, lineHeight: "16px" }}>×</button> : null}
          </li>
        );
      })}
    </ol>
  );
}

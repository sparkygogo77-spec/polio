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
import { picSrc, readPicture } from "@/features/agents/park/park";
import { LinePicture } from "@/features/agents/panel/LinePicture";
import { CHIP, chipKind, MoveChip, ChipMark } from "./Chip";
import { markWord, nextOf, rowWords, type Edit } from "./edits";
import { removeKept, setEdits, shownN, useKept } from "./kept";
import { noteAsked, pointStack, useEditStack, useNoteAsk } from "./store";
import { pressKeyProps } from "@/features/agents/panel/PanePolish";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const DIM = "#9aa6b8";

/** 🪟 BEZEL item 14 (J, 23 Nov): the number's colour says the kind: blue a move or an edit, red a drawing, green the rest. */
export const tagOf = (e: Edit) => (e.kind === "move" || e.kind === "swap" || e.kind === "rename" ? CHIP.blue : e.kind === "stroke" ? CHIP.red : CHIP.green);

/**
 * 🪟 BEZEL part 3: the one key at the left of the panel's line for every edit waiting, "+N". Pointed at, the edits
 * stack up from the line; pressed, they stay until it is pressed again.
 */
export function EditsButton({ tone }: { tone: string }) {
  const n = useKept((s) => s.edits.length);
  /* 🏮 MODELBOARD 2 (J: "I want the file to popup with a little design icon"): the newest line from a model shows its cube on the key. */
  const model = useKept((s) => [...s.edits].reverse().find((e) => e.model) ?? null);
  const pinned = useEditStack((s) => s.pinned);
  const open = useEditStack((s) => s.hover || s.pinned);
  if (!n) return null;
  const words = `${n} ${n === 1 ? "edit" : "edits"} waiting: point to see ${n === 1 ? "it" : "them"}, press to keep ${n === 1 ? "it" : "them"} open`;
  return (
    <button type="button" data-line-edits={n} data-press-key="" aria-expanded={open} aria-pressed={pinned} title={words} aria-label={words} {...pressKeyProps<HTMLButtonElement>()}
      onPointerEnter={() => pointStack(true)} onPointerLeave={() => pointStack(false)} onClick={() => useEditStack.setState((s) => ({ pinned: !s.pinned }))}
      style={{ flex: "none", alignSelf: "flex-end", height: 22, minWidth: 28, margin: "5px 0", padding: "0 6px", borderRadius: 6, fontSize: 11.5, fontWeight: 800, fontFamily: mono, color: open ? "#04121c" : tone, background: open ? tone : `${tone}26`, border: `1px solid ${tone}aa`, boxShadow: `0 1px 0 ${tone}44, inset 0 1px 0 rgba(255,255,255,.14)` }}>
      {model ? <span data-line-edits-cube={model.model} style={{ display: "inline-flex", verticalAlign: "-2px", marginRight: 3 }}><ChipMark edit={model} size={13} /></span> : null}+{n}
    </button>
  );
}

/** 🖼 PROMPTPICS2 (J, 7 Dec: "images that i paste into the note lines … look like the little expandable on hover preview"):
 *  a note line takes a pasted or dropped picture itself, so it never becomes a floating layer. */
export function noteShotField(id: number) {
  const take = async (list: FileList) => {
    for (const f of [...list]) {
      const p = f.type.startsWith("image/") ? await readPicture(f) : null;
      if (p) setEdits((all) => all.map((x) => (x.id === id ? { ...x, shots: [...(x.shots ?? []), { mime: p.mime, data: p.data }] } : x)));
    }
  };
  const has = (list: FileList) => [...list].some((f) => f.type.startsWith("image/"));
  return {
    onPaste: (e: React.ClipboardEvent) => { if (has(e.clipboardData.files)) { e.preventDefault(); void take(e.clipboardData.files); } },
    onDragOver: (e: React.DragEvent) => { if ([...e.dataTransfer.types].includes("Files")) e.preventDefault(); },
    onDrop: (e: React.DragEvent) => { if (has(e.dataTransfer.files)) { e.preventDefault(); e.stopPropagation(); void take(e.dataTransfer.files); } },
  };
}

export function NotePrompt({ tone, stacked = false }: { tone: string; stacked?: boolean }) {
  const edits = useKept((s) => s.edits);
  const pics = useKept((s) => s.pics);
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
  const nOf = (id: number) => shownN(edits.findIndex((e) => e.id === id));
  return (
    <ol data-note-prompt={edits.length} data-edit-stack={stacked ? "" : undefined} aria-label="Your marks, one line each: type a note on any of them"
      onPointerEnter={stacked ? () => pointStack(true) : undefined} onPointerLeave={stacked ? () => pointStack(false) : undefined}
      style={{ listStyle: "none", margin: 0, padding: stacked ? "6px 10px 4px 0" : "2px 0", display: "flex", flexDirection: "column", gap: 4, fontFamily: mono, fontSize: 12.5, lineHeight: 1.4, ...(stacked ? { maxHeight: 220, overflowY: "auto", borderBottom: `1px solid ${tone}33` } : {}) }}>
      {edits.map((e, i) => {
        const n = shownN(i), c = tagOf(e), linked = nextOf(e, edits);
        return (
          <li key={e.id} data-note-line={n} data-note-id={e.id} data-note-next={linked !== undefined ? nOf(linked) : undefined} title={`${markWord(e)}: ${rowWords(e)}`}
            style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
            {/* 🪟 BEZEL item 14: the number alone, larger, in its kind's colour on no ground; no "(area)" word (the kind is on hover). */}
            <span data-note-tag={n} data-note-kind={e.kind} aria-hidden style={{ flex: "none", minWidth: 16, textAlign: "right", fontSize: 15, fontWeight: 900, lineHeight: 1, color: c, background: "transparent" }}>{n}</span>
            {/* 🖍️ PICKMARK 3 (J's pick "blue 2"): a move wears its chip here, the part in a blue ring with four arrowheads. */}
            {chipKind(e) === "move" ? <span style={{ flex: "none", display: "inline-flex" }}><MoveChip src={pics[e.id]?.chip ?? null} size={20} /></span> : null}
            {/* 🏮 MODELBOARD 2 (J: "give it the cube"): a line from a model wears the cube, Blender orange for a .blend. */}
            {e.model ? <span data-note-cube={e.model} style={{ flex: "none", display: "inline-flex" }}><ChipMark edit={e} size={16} /></span> : null}
            {linked !== undefined ? <b data-note-link={`${n}→${nOf(linked)}`} style={{ flex: "none", color: c, fontSize: 11 }}>→ {nOf(linked)}</b> : null}
            {/* 🖍️ PICKMARK: a change made on the board says itself (what changed, which chat and question it reaches); its note stays beside it. */}
            {e.said ? <span data-note-said={n} title={e.said} style={{ flex: "3 1 0", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#fff", fontSize: 12 }}>{rowWords(e)}</span> : null}
            <input data-note-input={n} {...noteShotField(e.id)} ref={(el) => { if (el) inputs.current.set(e.id, el); else inputs.current.delete(e.id); }}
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
              style={{ flex: "1 1 auto", minWidth: 0, height: 24, padding: "0 4px", border: 0, borderBottom: `1px solid ${c}55`, background: "transparent", color: "#fff", font: `12px ${mono}`, outline: "none" }} />
            {e.shots?.map((s, j) => <LinePicture key={j} src={picSrc(s)} n={j + 1} edge={c} onDelete={() => setEdits((all) => all.map((x) => (x.id === e.id ? { ...x, shots: x.shots?.filter((_, k) => k !== j) } : x)))} />)}
            {stacked ? <button type="button" data-note-remove={n} aria-label={`Drop mark ${n}`} title="Drop this edit" onClick={() => removeKept(e.id)} style={{ flex: "none", width: 18, height: 18, borderRadius: 4, color: DIM, fontWeight: 900, lineHeight: "16px" }}>×</button> : null}
          </li>
        );
      })}
    </ol>
  );
}

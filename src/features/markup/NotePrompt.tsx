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
import { createPortal } from "react-dom";
import { CHIP, chipKind, MoveChip, ChipMark } from "./Chip";
import { GRIP_TITLE, INDENT, useRowDrag } from "@/features/editbatch/useRowDrag";
import { markWord, nextOf, rowWords, type Edit } from "./edits";
import { removeKept, setEdits, shownN, useKept } from "./kept";
import { noteAsked, useEditStack, useNoteAsk } from "./store";
import { pressKeyProps } from "@/features/agents/panel/PanePolish";
import { useNoteAbc } from "@/features/agents/panel/ChatText";
import { noteLabel } from "@/features/agents/park/lines";
import { noteInk } from "./noteInks";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const DIM = "#9aa6b8";

/** 🪟 BEZEL item 14 (J, 23 Nov): the number's colour says the kind: blue a move or an edit, red a drawing, green the rest. */
export const tagOf = (e: Edit) => (e.kind === "move" || e.kind === "swap" || e.kind === "rename" ? CHIP.blue : e.kind === "stroke" ? CHIP.red : CHIP.green);

/** 🌈 NOTELINES (J, 7 Dec: "all the notes have a different color and number"): each note's own colour, by its number. */
/** 📝 NOTES (J, 10 Dec): every note wears its letter's colour from one A-Z set J can change (noteInks). */
export const noteTint = (n: number) => noteInk(n - 1);

/**
 * 🪟 BEZEL part 3: the one key at the left of the panel's line for every edit waiting, "+N".
 * 🌈 NOTELINES (J, 7 Dec: "the notes should only open above my most recent prompt if i toggle the left button"): only a
 * press opens the stack and only a press shuts it; pointing at the key does nothing (that opening and shutting under
 * the pointer was part of the notes moving about).
 */
export function EditsButton({ tone }: { tone: string }) {
  const n = useKept((s) => s.edits.length);
  /* 🏮 MODELBOARD 2 (J: "I want the file to popup with a little design icon"): the newest line from a model shows its cube on the key. */
  const model = useKept((s) => [...s.edits].reverse().find((e) => e.model) ?? null);
  const open = useEditStack((s) => s.pinned);
  if (!n) return null;
  const words = `${n} ${n === 1 ? "note" : "notes"} not sent yet: press to ${open ? "fold" : "show"} ${n === 1 ? "it" : "them"} above the line`;
  return (
    <button type="button" data-line-edits={n} data-press-key="" aria-expanded={open} aria-pressed={open} title={words} aria-label={words} {...pressKeyProps<HTMLButtonElement>()}
      onClick={() => useEditStack.setState((s) => ({ pinned: !s.pinned }))}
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


/**
 * 🌈 NOTELINES (J, 7 Dec: "i want my colored prompts to extend upward as many as there are up to the green cpanel top,
 * but without the pitch black background … the bottom line of the builder should always stay the black line"): with
 * the send screen shut, the stack floats over the chats from the top of the black line up to the top of the panel's
 * stage, on no ground, newest at the bottom by the line. Where it stands is measured from the line and the stage only,
 * so nothing else that comes and goes in the panel moves it.
 */
export function useFloatBox(anchor: React.RefObject<HTMLSpanElement | null>, on: boolean) {
  const [box, setBox] = React.useState<{ host: HTMLElement; bottom: number; max: number } | null>(null);
  React.useLayoutEffect(() => {
    const el = anchor.current;
    if (!on || !el) { setBox(null); return; }
    const host = el.closest<HTMLElement>("[data-docked-stage]"), slot = el.closest<HTMLElement>("[data-panel-slot]");
    if (!host || !slot) { setBox(null); return; }
    const measure = () => {
      const h = host.getBoundingClientRect(), t = slot.getBoundingClientRect();
      const bottom = Math.round(h.bottom - t.top), max = Math.max(0, Math.round(t.top - h.top - 4));
      setBox((b) => (b && b.host === host && b.bottom === bottom && b.max === max ? b : { host, bottom, max }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(host); ro.observe(slot);
    window.addEventListener("resize", measure);
    return () => { ro.disconnect(); window.removeEventListener("resize", measure); };
  }, [anchor, on]);
  return box;
}

export function NotePrompt({ tone, stacked = false, floating = false }: { tone: string; stacked?: boolean; floating?: boolean }) {
  const edits = useKept((s) => s.edits);
  const pics = useKept((s) => s.pics);
  const ask = useNoteAsk();
  const shown = useEditStack((s) => s.pinned);
  const abc = useNoteAbc();
  const inputs = React.useRef(new Map<number, HTMLInputElement>());
  const anchor = React.useRef<HTMLSpanElement>(null);
  const list = React.useRef<HTMLOListElement>(null);
  /* 🧮 EDITBATCH: the same list J drags into order, an edit that builds on another under it. */
  const rowDrag = useRowDrag(list);
  const float = useFloatBox(anchor, stacked && floating && edits.length > 0);
  /* 🌈 NOTELINES ("the notes move a lot and dont stick with where i originally put them"): the list keeps where J scrolled
     it. It goes to the newest line only when it opens or a note is added while he was already at the bottom. */
  const atEnd = React.useRef(true);
  const count = React.useRef(0);
  React.useLayoutEffect(() => {
    const el = list.current;
    if (!el || !shown) { count.current = 0; return; }
    if (!count.current || (edits.length > count.current && atEnd.current)) el.scrollTop = el.scrollHeight;
    count.current = edits.length;
  }, [shown, edits.length, float]);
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
  const anchorEl = stacked && floating ? <span ref={anchor} aria-hidden data-note-anchor="" style={{ display: "block", height: 0 }} /> : null;
  if (!edits.length || (stacked && !floating && !shown)) return anchorEl;
  const nOf = (id: number) => shownN(edits.findIndex((e) => e.id === id));
  const floats = stacked && floating;
  if (floats && !float) return anchorEl;
  /* On no ground the words keep a dark edge so they read over whatever chat is behind them. */
  const edge = floats ? "0 0 3px #000, 0 0 6px #000, 0 1px 1px #000" : undefined;
  const ol = (
    <ol ref={list} data-note-prompt={edits.length} data-edit-stack={stacked ? "" : undefined} data-note-float={floats ? "" : undefined} data-note-labels={abc ? "abc" : "123"}
      aria-label="Your marks, one line each: type a note on any of them" aria-hidden={floats && !shown ? true : undefined}
      onScroll={(ev) => { const el = ev.currentTarget; atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 6; }}
      style={{ listStyle: "none", margin: 0, ...(floats ? {} : { padding: stacked ? "6px 10px 4px 0" : "2px 0" }), display: "flex", flexDirection: "column", gap: 4, fontFamily: mono, fontSize: 12.5, lineHeight: 1.4,
        ...(floats ? { position: "absolute", zIndex: 21, left: 0, right: 0, bottom: float!.bottom, maxHeight: float!.max, overflowY: "auto", padding: "6px 10px 4px 8px", background: "transparent", scrollbarWidth: "thin", scrollbarColor: `${tone} transparent`, visibility: shown ? "visible" : "hidden", pointerEvents: shown ? "auto" : "none" }
          : stacked ? { maxHeight: 220, overflowY: "auto", borderBottom: `1px solid ${tone}33` } : {}) }}>
      {rowDrag.rows.map(({ edit: e, depth }, i) => {
        const n = shownN(i), c = noteTint(n), linked = nextOf(e, edits);
        return (
          <li key={e.id} data-note-line={n} data-note-id={e.id} data-edit-row={e.id} data-edit-depth={depth} data-note-colour={c} data-note-next={linked !== undefined ? nOf(linked) : undefined} title={`${markWord(e)}: ${rowWords(e)}`}
            style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0, textShadow: edge, paddingLeft: depth * INDENT, opacity: rowDrag.dragging === e.id ? 0.55 : 1 }}>
            {edits.length > 1 ? <span data-note-grip={n} title={GRIP_TITLE} aria-hidden onPointerDown={(ev) => rowDrag.grip(ev, e.id)} style={{ flex: "none", cursor: "grab", userSelect: "none", touchAction: "none", color: DIM, fontSize: 12, lineHeight: 1, marginRight: -2 }}>⠿</span> : null}
            {/* 🌈 NOTELINES: the number (or letter) in the note's own colour; the kind's colour is a small dot beside it. */}
            <span data-note-tag={n} data-note-label={noteLabel(n, abc)} data-note-kind={e.kind} aria-hidden style={{ flex: "none", minWidth: 16, textAlign: "right", fontSize: 15, fontWeight: 900, lineHeight: 1, color: c, background: "transparent" }}>{noteLabel(n, abc)}</span>
            <span data-note-kind-dot={e.kind} aria-hidden title={markWord(e)} style={{ flex: "none", width: 5, height: 5, borderRadius: 9, background: tagOf(e) }} />
            {/* 🖍️ PICKMARK 3 (J's pick "blue 2"): a move wears its chip here, the part in a blue ring with four arrowheads. */}
            {chipKind(e) === "move" ? <span style={{ flex: "none", display: "inline-flex" }}><MoveChip src={pics[e.id]?.chip ?? null} size={20} /></span> : null}
            {/* 🏮 MODELBOARD 2 (J: "give it the cube"): a line from a model wears the cube, Blender orange for a .blend. */}
            {e.model ? <span data-note-cube={e.model} style={{ flex: "none", display: "inline-flex" }}><ChipMark edit={e} size={16} /></span> : null}
            {linked !== undefined ? <b data-note-link={`${n}→${nOf(linked)}`} style={{ flex: "none", color: c, fontSize: 11 }}>→ {noteLabel(nOf(linked), abc)}</b> : null}
            {/* 🖍️ PICKMARK: a change made on the board says itself (what changed, which chat and question it reaches); its note stays beside it. */}
            {e.said ? <span data-note-said={n} title={e.said} style={{ flex: "3 1 0", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "#fff", fontSize: 12 }}>{rowWords(e)}</span> : null}
            <input data-note-input={n} {...noteShotField(e.id)} ref={(el) => { if (el) inputs.current.set(e.id, el); else inputs.current.delete(e.id); }}
              aria-label={`Note on mark ${noteLabel(n, abc)}, the ${markWord(e)}`} value={e.note} placeholder={linked === undefined && i === edits.length - 1 ? "what to change here (^ links it to your next mark)" : "what to change here"}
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
              style={{ flex: "1 1 auto", minWidth: 0, height: 24, padding: "0 4px", border: 0, borderBottom: `1px solid ${c}${floats ? "99" : "55"}`, background: "transparent", color: floats ? c : "#fff", font: `12px ${mono}`, outline: "none", textShadow: edge }} />
            {e.shots?.map((s, j) => <LinePicture key={j} src={picSrc(s)} n={j + 1} edge={c} onDelete={() => setEdits((all) => all.map((x) => (x.id === e.id ? { ...x, shots: x.shots?.filter((_, k) => k !== j) } : x)))} />)}
            {stacked ? <button type="button" data-note-remove={n} aria-label={`Drop mark ${n}`} title="Drop this edit" onClick={() => removeKept(e.id)} style={{ flex: "none", width: 18, height: 18, borderRadius: 4, color: DIM, fontWeight: 900, lineHeight: "16px" }}>×</button> : null}
          </li>
        );
      })}
    </ol>
  );
  return floats ? <>{anchorEl}{createPortal(ol, float!.host)}</> : ol;
}

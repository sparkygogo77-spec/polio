"use client";
/**
 * 📝 NOTES (J, 10 Dec 2026): J's notes as coloured A-Z prompts stacked above the C-Panel's terminal line.
 *
 * - "the prompt box shouldnt be split up it should extend in a box upward but in a way where the font isnt in the typing
 *   box but its right above it perfectly legible and just as thick"; "it should only ever contain one prompt now lines
 *   that are not being typed rest fully visual above the terminator line": the line holds only the prompt being typed;
 *   every other line J typed (Shift+Enter) sits above it, whole, in the same font, with its letter.
 * - "these two prompts shoulnt be categorized seperately anymore": the Builder's mark-up notes and the notes on a model
 *   are prompts of the same stack, lettered on from each other (marks, then model notes, then typed lines).
 * - "they need to look exactly like the prompts im typing right now but just above the black box … over an empty
 *   coordinator panel (not the black pages)": with the send screen shut the stack floats over the panel on no ground;
 *   open, it sits on the black just over the line.
 * - "whenever i click the terminator panel i want the text of the notes to quickly be typed in … each note loads itself
 *   and finishes at the same time, different speeds but all finishing in like .8s": a press on the line types every
 *   note in again, each at its own speed, all done at 0.8 s.
 * - "let me change the note font colors": a press on a note's letter opens the colour picker for that letter (kept).
 *
 * 📝 NOTES2 (J, 10 Dec 2026):
 * - "it should honestly save as a note instead of me sending it away into oblivion … they need to stack here and not
 *   reset on each send": every line sent from the line stays a note here (`sentNotes`), after the marks and model notes
 *   and before the lines still being written; × drops one.
 * - "the submitted note … would generate character by character in 1 second … the whole stack of notes above it is
 *   moved up all by one line at a time": a fresh note shows only what is typed so far, so the stack climbs a line each
 *   time it wraps.
 * - "when they all load in at once it should be in the same position … not affected by the ones below generating in":
 *   the typing-in on a press keeps every note's whole room; the letters not typed yet are see-through.
 * - "when clicking off the prompt box the notes should disappear": the stack shows only while the line (or the stack
 *   itself) has the focus; a mark still waiting for its words stays.
 *
 * 📝 NOTES3 (J, 11 Dec 2026):
 * - "lets not force them over chat panels lets briefly hide them while notes come up, like it pushes the chat panels up
 *   and out of view smoothly, ahead of where the font is coming up": while the notes float over the shut panel, the chat
 *   panels slide up by the notes' height and a lead (J's, in the box settings), and come back when the notes go.
 * - "let me customize the box": ⚙ on the box sets its ground colour and strength, the words' size and the lead (noteBox).
 * - "my tags are missing": each sent note wears the tag of the chat it went to, ✓ once that chat has written since.
 *
 * 📝 NOTES4 (J, 11 Dec 2026):
 * - "N1 N2 N3 because abcd could be used for codes to @": notes are named N1, N2 … (noteLetters).
 * - "a picture icon but colored red … the number on it is the picture"; "inline and shown and hoverable again and click to
 *   remove": a picture in a note is a red numbered chip (PicChip); hover shows it big, a click takes it out of the note.
 *   While a note types itself in, its chips come in whole (never as "[pic 12]").
 * - "instead of the redundant C83 mark, show … the symbols for each type of doc or file imported … research, gemini,
 *   iterations": each note shows the kinds it carries (KindIcons), a ✓ once its chat answered.
 * - "make sure that the chat is a little more clear of the notes"; "it also pushes the chats while im typing in the bottom
 *   prompt line": the chat panels move up until their bottom is a lead above the notes' top, measured, so a line that
 *   grows as J types pushes them too.
 * - "lets make the panel the notes sits on a littlebetter of a color or it should be right click customizable": a dark
 *   ground by default (noteBox v2); its colour and strength are on the notes' right-click menu too (NotesGround).
 *
 * 📝 NOTELINE (J, 11 Dec 2026; replaces "shown while the line has the focus" and the all-at-once typing-in above):
 * - the notes open only while J points at the line, and slide down and away when he points off or clicks off
 *   (`noteOpen.ts`); a mark with no words yet no longer holds them open, and their scroll never moves the chat panes.
 * - they write themselves in from the end of the last note up (`hiddenOf`), every note keeping its place.
 * - every note is edited where it stands (`EditWords`), not brought down into the line.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { GRIP_TITLE, INDENT, useRowDrag } from "@/features/editbatch/useRowDrag";
import { removeKept, setEdits, useKept } from "@/features/markup/kept";
import { rowWords, markWord, type Edit } from "@/features/markup/edits";
import { useFloatBox, noteShotField } from "@/features/markup/NotePrompt";
import { letterOf, setNoteInk, useInk, useNoteBase, useStackNotes, type StackNote } from "@/features/markup/noteInks";
import { useLiveSessions, keepKeys } from "@/features/markup/model/ModelLines";
import { ownWords } from "@/features/markup/model/correction";
import { ModelCube } from "@/features/markup/model/ModelCube";
import type { Mark3d } from "@/features/markup/model/session";
import { partsOf } from "../panel/inlineTokens";
import { usePartLook } from "../panel/partLook";
import { TokenChip, isRefToken } from "../panel/mention/TokenChip";
import { EditWords } from "./EditWords";
import { NoteTicks } from "../replies/NoteTicks";
import { pointBack } from "../replies/coordLive";
import { keepRef } from "../panel/mention/refs";
import { hiddenOf, wantsNotes, LEAVE_MS, SLIDE_MS } from "./noteOpen";
import { dropSentNote, dropNotePicture, editSentNote, withoutPic, loadSentNotes, typedCount, useSentNotes, onSentWrite, adoptBackup, TYPE_MS, type SentNote } from "./sentNotes";
import { backupNotes, readBackup, loadNotePics, useNotePics, dropNotePic, picKey } from "./noteKeep";
import { PicChip } from "./PicChip";
import { KeepInput } from "@/features/markup/model/KeepInput";
import { useFloatNotes, type FloatNote } from "../park/floatNotes";
import { cutAtChips, kindsOf } from "./noteChips";
import { Chip } from "../panel/chips/Chip";
import { ChipGlyph, CreateGlyph, GeminiGlyph, ResearchGlyph } from "../panel/chips/glyphs";
import { ModelIcon, type ModelKind } from "../icons";
import { loadNoteBox, setNoteBox, useNoteBox, groundOf, edgeOn, BOX_LIMITS } from "./noteBox";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
/** The time every note takes to type itself in, whatever its length (J: "all finishing in like .8s"). */
export const REVEAL_MS = 800;
const EDGE = "0 0 3px #000, 0 0 6px #000, 0 1px 1px #000";

/** One typed line of the box that is not the one being typed: `row` its line in the box, `n` its place among the lines with words (1 = the first). */
export interface TypedLine { row: number; n: number; text: string }

/** The model sessions whose notes stand in the stack (a moving model's notes are pins on its timeline instead). */
function useModelNotes() {
  const all = useLiveSessions();
  /* 🖍 MARKNOTES (J, 13 Dec: "every prompt comes in as notes"): a moving model's too; it kept them on its timeline only. */
  return all.filter((s) => s.corrections.length);
}

/**
 * Where each kind's letters start: Builder marks from A, then model notes, then the typed lines. Both the stack and the
 * box's own colours read it, so the line being typed wears the next letter's colour.
 */
export function useStackBase(): { marks: number; sent: number; lines: number } {
  const marks = useKept((s) => s.edits.length);
  const sessions = useModelNotes();
  const model = sessions.reduce((m, s) => Math.max(m, ...s.corrections.map((c) => c.n)), 0);
  React.useEffect(() => loadSentNotes(), []);
  const sent = useSentNotes((s) => s.list.length);
  React.useEffect(() => {
    const was = useNoteBase.getState();
    if (was.marks !== marks || was.model !== model) useNoteBase.setState({ marks, model });
  }, [marks, model]);
  return { marks, sent: marks + model, lines: marks + model + sent };
}

/** Re-renders every frame while `on`; the time now (read at each render, so it is never a stale frame's). */
function useFrames(on: boolean): number {
  const [, setNow] = React.useState(0);
  React.useEffect(() => {
    if (!on) return;
    let raf = 0;
    const tick = () => { setNow(performance.now()); raf = requestAnimationFrame(tick); };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [on]);
  return typeof performance !== "undefined" ? performance.now() : 0;
}

/**
 * 📝 NOTELINE: whether the notes stand: when they opened (performance.now(), 0 = shut), and whether they are sliding away.
 * The pointer alone decides, never the typing; an edit under way or the notes' own right-click wheel holds them.
 */
/* 🏷 CHIPSNEXT: the looks of a chip in a note hold them too. */
const HOLDS = "[data-part-look-panel='notes'],[data-chip-menu]";
const THEIRS = `[data-terminal-row],[data-note-stack],${HOLDS}`;
/* 🖍 MARKNOTES: J's words being typed in a box elsewhere: the notes stand while he types, so he sees them come in. */
const ELSEWHERE = "[data-mark-words-input],[data-mark3d-box],[data-verdict-words],[data-feed-note]";
function useNotesOpen(anchor: React.RefObject<HTMLSpanElement | null>, list: React.RefObject<HTMLOListElement | null>, hold: boolean): { at: number; leaving: boolean } {
  const [is, setIs] = React.useState({ at: 0, leaving: false });
  const now = React.useRef(is);
  const holds = React.useRef(hold), poke = React.useRef<() => void>(() => {});
  holds.current = hold;
  React.useEffect(() => { if (hold) poke.current(); }, [hold]);
  React.useEffect(() => {
    let afar = false;
    let soon: ReturnType<typeof setTimeout> | null = null, gone: ReturnType<typeof setTimeout> | null = null;
    const put = (v: { at: number; leaving: boolean }) => { now.current = v; setIs(v); };
    const stay = () => { if (soon) { clearTimeout(soon); soon = null; } };
    const leave = () => {
      stay();
      if (holds.current || afar || !now.current.at || now.current.leaving) return;
      put({ at: now.current.at, leaving: true });
      gone = setTimeout(() => { gone = null; put({ at: 0, leaving: false }); }, SLIDE_MS);
    };
    const move = (e: PointerEvent) => {
      const row = anchor.current?.closest("form")?.querySelector<HTMLElement>("[data-terminal-row]");
      const box = row?.querySelector("[data-void-type-box]");
      if (!row || !box) return;
      const open = now.current.at > 0 && !now.current.leaving;
      const held = open && (holds.current || afar || !!list.current?.contains(document.activeElement) || !!document.querySelector(HOLDS));
      if (held || wantsNotes({ x: e.clientX, y: e.clientY }, box.getBoundingClientRect(), row.getBoundingClientRect(), list.current?.getBoundingClientRect() ?? null, open)) {
        stay();
        if (open) return;
        if (gone) { clearTimeout(gone); gone = null; }
        put({ at: performance.now(), leaving: false });
      } else if (open && !soon) soon = setTimeout(leave, LEAVE_MS);
    };
    /* A press off them sends them away at once, even where the board keeps the focus from moving. */
    const press = (e: PointerEvent) => {
      if ((e.target as Element | null)?.closest?.(THEIRS)) { move(e); return; }
      const a = document.activeElement;
      if (a instanceof HTMLElement && list.current?.contains(a)) a.blur();
      leave();
    };
    const come = () => {
      stay();
      if (gone) { clearTimeout(gone); gone = null; }
      if (!now.current.at || now.current.leaving) put({ at: performance.now() - REVEAL_MS, leaving: false });
    };
    poke.current = come;
    /* After the letter is in, never before: a redraw between the key and the box's own change puts the old words back ("finer" came out "ier"). */
    const typed = (e: Event) => { if ((e.target as Element | null)?.matches?.(ELSEWHERE)) { afar = true; setTimeout(() => { if (afar) come(); }, 0); } };
    const left = (e: Event) => { if (afar && (e.target as Element | null)?.matches?.(ELSEWHERE)) { afar = false; soon ??= setTimeout(leave, LEAVE_MS * 3); } };
    document.addEventListener("input", typed, true);
    document.addEventListener("focusout", left, true);
    document.addEventListener("pointermove", move, true);
    document.addEventListener("pointerdown", press, true);
    return () => { poke.current = () => {}; document.removeEventListener("input", typed, true); document.removeEventListener("focusout", left, true); stay(); if (gone) clearTimeout(gone); document.removeEventListener("pointermove", move, true); document.removeEventListener("pointerdown", press, true); };
  }, [anchor, list]);
  return is;
}

/** 0 → 1 over REVEAL_MS from `at` (performance.now() of the press); 1 when no press is running. */
function useReveal(at: number): number {
  const [p, setP] = React.useState(1);
  React.useEffect(() => {
    if (!at) return;
    let raf = 0;
    const tick = () => {
      const k = Math.min(1, (performance.now() - at) / REVEAL_MS);
      setP(k);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [at]);
  return p;
}

/** The letter, in its colour; a press opens the colour picker for that letter. */
function Letter({ i, ink }: { i: number; ink: string }) {
  const l = letterOf(i);
  return (
    <label data-stack-letter={l} title={`Note ${l}: press to change ${l}'s colour (kept for every note ${l})`}
      style={{ position: "relative", flex: "none", minWidth: 24, textAlign: "right", fontWeight: 900, fontSize: 12.5, lineHeight: 1, color: ink, cursor: "pointer", whiteSpace: "nowrap" }}>
      {l}
      <input type="color" data-stack-letter-colour={l} aria-label={`Colour of note ${l}`} value={ink} onChange={(e) => setNoteInk(i, e.target.value)} {...keepKeys}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer", padding: 0, border: 0 }} />
    </label>
  );
}


/**
 * A typed line as the box shows it: its words, and its chips drawn as the box draws them. 📝 NOTES4: a picture is a red
 * numbered chip (`picOf` gives its picture for the hover, `onPic` takes it out of the note).
 */
export function LineWords({ text, tone, picOf, onPic }: { text: string; tone: string; picOf?: (tag: number) => string | undefined; onPic?: (tag: number) => void }) {
  return (
    <>
      {partsOf(text).map((p, k) => {
        if (p.kind === "text") return <React.Fragment key={k}>{p.text}</React.Fragment>;
        /* 📝 NOTELINE: `data-raw` is the chip's own words, read back when the note is edited in place. */
        const chip = isRefToken(p) ? <TokenChip part={p} loose />
          : p.kind === "pic" ? <PicChip n={p.tag} src={picOf?.(p.tag)} onRemove={onPic ? () => onPic(p.tag) : undefined} />
          : <Chip kind="iter" attrs={{ "data-stack-chip": p.kind }}>{`×${p.n}`}</Chip>;
        return <span key={k} data-raw={p.raw} contentEditable={false} suppressContentEditableWarning>{chip}</span>;
      })}
    </>
  );
}

function KindIcons({ text, ink }: { text: string; ink: string }) {
  const kinds = kindsOf(text);
  if (!kinds.length) return null;
  return (
    <span data-stack-kinds={kinds.join(" ")} style={{ display: "inline-flex", alignItems: "center", gap: 3, color: ink }}>
      {kinds.map((k) => {
        const [kind, a, b] = k.split(":");
        const t = { model: `Runs on ${a} · ${b}`, files: "Files you dropped in", at: "Mentions (@)", research: "Research", gemini: `Gemini ${a}`, iterations: "Iterations", pic: "Pictures", nano: "Nano Banana", ui: "A part of the Builder" }[kind!] ?? kind;
        return (
          <span key={k} data-stack-kind={kind} title={t} style={{ display: "inline-flex", alignItems: "center", font: "900 11px/1 ui-monospace, Menlo, monospace" }}>
            {kind === "model" ? <ModelIcon kind={a!.toLowerCase() as ModelKind} effort={b} size={12} />
              : kind === "files" ? <ChipGlyph kind="file" /> : kind === "at" ? "@" : kind === "research" ? <ResearchGlyph w={12} h={11} />
              : kind === "gemini" ? (a === "create" ? <CreateGlyph w={11} h={11} /> : <GeminiGlyph w={11} h={11} />)
              : kind === "iterations" ? <ChipGlyph kind="iter" /> : kind === "pic" ? null : kind === "nano" ? <ChipGlyph kind="nano" /> : kind === "ui" ? <ChipGlyph kind="ui" /> : "•"}
          </span>
        );
      })}
    </span>
  );
}

/**
 * 📝 NOTES3: the chat panels of the docked stage move up by the notes' height plus `lead` while `list` is shown (smoothly,
 * and back down when it goes). The stage clips them while they are up.
 */
function useLiftPanels(host: HTMLElement | null, list: React.RefObject<HTMLOListElement | null> | null, lead: number) {
  const [lift, setLift] = React.useState(0);
  /* 📝 NOTES4: measured: the panels' bottom (as it would be unmoved) goes a lead above the notes' top, so the notes never
     lie over a chat and a line that grows as J types pushes the chats up with it. */
  React.useLayoutEffect(() => {
    const el = list?.current;
    const body = host?.querySelector<HTMLElement>("[data-manager-column-body]");
    if (!el || !host || !body || typeof ResizeObserver === "undefined") { setLift(0); return; }
    const read = () => {
      const moved = Number(body.dataset.notesLift || 0);
      const bottom = Math.min(body.getBoundingClientRect().bottom + moved, host.getBoundingClientRect().bottom);
      const want = Math.max(0, Math.round(bottom - el.getBoundingClientRect().top + lead));
      setLift((v) => (Math.abs(v - want) < 2 ? v : want));
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el); ro.observe(host);
    const form = el.ownerDocument.querySelector<HTMLElement>("[data-docked-stage] [data-void-input]") ?? host.querySelector<HTMLElement>("[data-void-input]");
    if (form) ro.observe(form);
    window.addEventListener("resize", read);
    let soon: ReturnType<typeof setTimeout> | null = null;
    const typed = () => { soon ??= setTimeout(() => { soon = null; read(); }, 0); }; /* 🖍 MARKNOTES: after the letter is in, as above */
    document.addEventListener("input", typed, true);
    return () => { ro.disconnect(); if (soon) clearTimeout(soon); window.removeEventListener("resize", read); document.removeEventListener("input", typed, true); };
  }, [host, list, lead]);
  React.useEffect(() => {
    const body = host?.querySelector<HTMLElement>("[data-manager-column-body]");
    if (!host || !body) return;
    body.style.transition = "transform .35s cubic-bezier(.2,.8,.2,1)";
    body.style.transform = lift ? `translateY(${-lift}px)` : "";
    body.dataset.notesLift = String(lift);
    if (lift) { host.style.overflow = "hidden"; return; }
    const t = setTimeout(() => { if (body.dataset.notesLift === "0") host.style.overflow = ""; }, 400);
    return () => clearTimeout(t);
  }, [host, lift]);
  React.useEffect(() => () => {
    const body = host?.querySelector<HTMLElement>("[data-manager-column-body]");
    if (body) { body.style.transform = ""; body.dataset.notesLift = "0"; }
    if (host) host.style.overflow = "";
  }, [host]);
}

/** 📝 NOTELINE: writing itself in from its end: the start not written yet is see-through, so the note keeps its place. */
const Held = ({ words, hidden, tone, picOf }: { words: string; hidden: number; tone: string; picOf?: (tag: number) => string | undefined }) => {
  const k = hidden ? cutAtChips(words, hidden) : 0;
  return <>{k ? <span data-stack-untyped={k} style={{ visibility: "hidden" }}><LineWords text={words.slice(0, k)} tone={tone} /></span> : null}<LineWords text={words.slice(k)} tone={tone} picOf={picOf} /></>;
};

/** ⚙'s row: the box's ground colour and strength, the words' size, the lead the chat panels move ahead by. */
function BoxSettings({ tone }: { tone: string }) {
  const box = useNoteBox((s) => s.box);
  const range = (key: "solid" | "size" | "lead", step: number, label: string) => (
    <label style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>{label}
      <input type="range" data-note-box={key} min={BOX_LIMITS[key][0]} max={BOX_LIMITS[key][1]} step={step} value={box[key]} onChange={(e) => setNoteBox({ [key]: Number(e.target.value) })} {...keepKeys} style={{ width: 64, accentColor: tone }} />
    </label>
  );
  return (
    <li data-note-box-settings="" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, padding: "4px 6px", borderRadius: 6, background: "#05070dcc", border: `1px solid ${tone}66`, font: `700 10.5px/1.2 ${mono}`, color: "#c9d2e3", textShadow: "none" }}>
      <label style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>ground
        <input type="color" data-note-box="ground" value={box.ground} onChange={(e) => setNoteBox({ ground: e.target.value, paint: null })} {...keepKeys} style={{ width: 22, height: 16, padding: 0, border: 0, background: "transparent" }} />
      </label>
      {range("solid", 0.05, "solid")}
      {range("size", 0.5, "size")}
      {range("lead", 2, "lead")}
      <button type="button" data-note-box="reset" onClick={() => setNoteBox(null)} style={{ padding: "0 6px", borderRadius: 4, border: `1px solid ${tone}88`, color: "#c9d2e3", background: "transparent" }}>reset</button>
    </li>
  );
}

/** A `^` typed in note `i` is the chip of the note before it, as in the line. */
export const pointFrom = (i: number, list: readonly { i: number; words: string }[]) => (before: string, next: string, caret: number) => { const p = pointBack(before, next, caret, i, list); if (p) keepRef(p.token, p.words); return p; };

/** `onLine`: a typed line changed where it stands; `onBack`: the caret back to the line. */
export function NoteStack({ tone, floating, quiet = false, lines, onLine, onBack, draftPic, hold = false }: { /** 🖍 MARKNOTES: the line being typed is longer than its box: the notes stand, it among them. */ hold?: boolean; tone: string; floating: boolean; /** 💬 COORDCHAT: the chat is open, its notes are the mass in it (replies/NoteMass); nothing stands over its words. */ quiet?: boolean; lines: TypedLine[]; onLine: (row: number, text: string) => void; onBack: () => void; draftPic?: (tag: number) => string | undefined }) {
  const ol$ = React.useRef<HTMLOListElement>(null);
  /* 🧮 EDITBATCH: the marks in the order to do them; J drags them by ⠿, and one that builds on another sits under it. */
  const rowDrag = useRowDrag(ol$), marks = rowDrag.rows;
  const sessions = useModelNotes();
  const base = useStackBase();
  const ink = useInk();
  const sent = useSentNotes((s) => s.list);
  const typing = useSentNotes((s) => s.typing);
  const anchor = React.useRef<HTMLSpanElement>(null);
  const { at: openAt, leaving } = useNotesOpen(anchor, ol$, hold);
  const floats = useFloatNotes((s) => s.list);
  const p = useReveal(openAt);
  React.useEffect(() => loadNoteBox(), []);
  /* 📝 NOTES4: the second copy of the notes and their pictures, in the browser's big store. */
  React.useEffect(() => {
    loadNotePics();
    onSentWrite((list) => backupNotes(list));
    void readBackup().then((b) => adoptBackup(b));
    return () => onSentWrite(null);
  }, []);
  const notePics = useNotePics((s) => s.pics);
  const box = useNoteBox((s) => s.box);
  const [tuning, setTuning] = React.useState(false);
  const items = React.useMemo(() => {
    const out: ({ i: number; kind: "mark"; e: Edit; depth: number } | { i: number; kind: "model"; s: Mark3d; n: number; words: string } | { i: number; kind: "sent"; note: SentNote } | { i: number; kind: "line"; row: number; text: string } | { i: number; kind: "float"; f: FloatNote })[] = [];
    marks.forEach((m, k) => out.push({ i: k, kind: "mark", e: m.edit, depth: m.depth }));
    for (const s of sessions) for (const c of s.corrections) out.push({ i: base.marks + c.n - 1, kind: "model", s, n: c.n, words: ownWords(c) });
    sent.forEach((note, k) => out.push({ i: base.sent + k, kind: "sent", note }));
    lines.forEach((l) => out.push({ i: base.lines + l.n - 1, kind: "line", row: l.row, text: l.text }));
    /* the line being typed has the number after its own; the boxes elsewhere come after it */
    const past = Math.max(lines.length, ...lines.map((l) => l.n)) + 1;
    floats.forEach((f, k) => out.push({ i: base.lines + past + k, kind: "float", f }));
    return out;
  }, [marks, sessions, sent, lines, floats, base.marks, base.sent, base.lines]);
  /* A fresh sent note types itself in: frames run until the last one is done. */
  const typingUntil = Object.values(typing).reduce((m, t) => Math.max(m, t + TYPE_MS), 0);
  const now = useFrames(typingUntil > (typeof performance !== "undefined" ? performance.now() : 0));
  const fresh = typingUntil > now;
  const visible = openAt > 0;
  /* The newest note sits on the line: the list stays at its bottom while one types in or one is added. */
  React.useLayoutEffect(() => { const el = ol$.current; if (el) el.scrollTop = el.scrollHeight; }, [sent.length, visible, fresh ? now : 0]);
  /* What `@` offers: the stack as it stands, by letter. */
  React.useEffect(() => {
    const list: StackNote[] = items.map((x) => ({ i: x.i, kind: x.kind === "sent" || x.kind === "float" ? "line" : x.kind, words: x.kind === "mark" ? (x.e.note || rowWords(x.e)) : x.kind === "model" ? x.words : x.kind === "sent" ? x.note.text : x.kind === "float" ? x.f.words : x.text }));
    useStackNotes.setState({ list });
  }, [items]);
  React.useEffect(() => () => useStackNotes.setState({ list: [] }), []);
  const float = useFloatBox(anchor, floating && items.length > 0);
  /* 📝 NOTES3: floating over the shut panel, the chat panels move up out of the notes' way, a lead ahead of the words. */
  const lifted = floating && !!float && items.length > 0 && visible && !leaving;
  useLiftPanels(float?.host ?? null, lifted ? ol$ : null, box.lead);
  /* 🔤 PANELFONT (J, 10 Dec: "tried to right click the font of the notes above the terminal line"; 18:50: "thicker font
     options i want when my right click wheel begins working on that text"): the notes are one part, "notes": a
     right-click on them opens the look menu, and its face, thickness and size reach every note (each keeps its ink). */
  const look = usePartLook("notes");
  const face: React.CSSProperties = { fontFamily: look.fontFamily, fontWeight: look.fontWeight, fontSize: look.fontSize, WebkitTextStroke: look.WebkitTextStroke, paintOrder: look.paintOrder };
  for (const k of Object.keys(face) as (keyof React.CSSProperties)[]) if (face[k] === undefined) delete face[k];
  const anchorEl = <span ref={anchor} aria-hidden data-note-anchor="" style={{ display: "block", height: 0 }} />;
  if (quiet || !items.length || !visible) return anchorEl;
  const wordsOf = (x: (typeof items)[number]) => (x.kind === "mark" ? x.e.note : x.kind === "model" ? x.words : x.kind === "sent" ? x.note.text : x.kind === "float" ? x.f.words : x.text) || "";
  const hidden = hiddenOf(items.map((x) => wordsOf(x).length), p);
  if (floating && !float) return anchorEl;
  const font = `600 ${box.size}px/1.35 ${mono}`;
  const field: React.CSSProperties = { flex: "1 1 auto", minWidth: 0, padding: 0, border: 0, background: "transparent", font, ...face, outline: "none", textShadow: floating && edgeOn(box) ? EDGE : undefined };
  const ol = (
    <ol ref={ol$} tabIndex={-1} data-part-look="notes"
      /* A press on a note's keys (×, a typed line) leaves the focus in the line, so the stack does not shut under it. */
      onMouseDown={(e) => { if (!(e.target as Element).closest("input,[data-stack-edit]")) e.preventDefault(); }}
      data-note-stack={items.length} data-note-stack-fresh={fresh ? "" : undefined} data-note-stack-float={floating ? "" : undefined} data-note-stack-reveal={p < 1 ? "" : undefined} aria-label="Your notes, N1, N2 …, above the line"
      style={{ listStyle: "none", margin: 0, display: "flex", flexDirection: "column", gap: 3, font, background: groundOf(box), overscrollBehavior: "contain",
        /* Sliding down, what is past the line is cut off, so they go behind it and never over it. */
        transform: leaving ? "translateY(100%)" : "none", clipPath: leaving ? "inset(0 0 100% 0)" : "inset(0)", transition: leaving ? `transform ${SLIDE_MS}ms ease-in, clip-path ${SLIDE_MS}ms ease-in` : "none", pointerEvents: leaving ? "none" : undefined,
        ...(floating && float ? { position: "absolute", zIndex: 21, left: 0, right: 0, bottom: float.bottom, maxHeight: Math.max(0, float.max), overflowY: "auto", padding: "6px 10px 6px 8px", scrollbarWidth: "thin", scrollbarColor: `${tone} transparent` }
          : { maxHeight: 240, overflowY: "auto", padding: "4px 10px 4px 0" }) }}>
      <li data-note-box-head="" style={{ display: "flex", justifyContent: "flex-end", height: 16 }}>
        <button type="button" data-note-box-open="" aria-expanded={tuning} title="The box: its ground, the words' size, how far ahead the chat panels move" onClick={() => setTuning((v) => !v)}
          style={{ width: 16, height: 16, padding: 0, border: 0, borderRadius: 4, fontSize: 11, lineHeight: "16px", color: tuning ? tone : "#9aa6b8", background: "transparent", textShadow: EDGE, opacity: tuning ? 1 : 0.7 }}>⚙</button>
      </li>
      {tuning ? <BoxSettings tone={tone} /> : null}
      {items.map((x, at) => {
        const c = ink(x.i), l = letterOf(x.i);
        const words = wordsOf(x);
        /* A sent note still typing in: only what is typed so far (the stack climbs as it wraps); not started yet, not shown. */
        const start = x.kind === "sent" ? typing[x.note.id] : undefined;
        const typed = start === undefined ? -1 : typedCount(words.length, now - start);
        if (typed === 0) return null;
        const growing = typed > 0 && typed < words.length;
        /* A note's picture: kept with the sent note, or still in the line's draft. */
        const picOf = (tag: number) => (x.kind === "sent" ? notePics[picKey(x.note.id, tag)] : undefined) ?? draftPic?.(tag);
        return (
          <li data-led-row="" key={x.kind === "mark" ? `m${x.e.id}` : x.kind === "model" ? `s${x.n}:${x.s.model?.name ?? ""}` : x.kind === "sent" ? `n${x.note.id}` : x.kind === "float" ? `f${x.f.key}` : `l${x.row}`} data-stack-note={l} data-stack-kind={x.kind} data-stack-ink={c} data-stack-sent={x.kind === "sent" ? x.note.id : undefined} data-stack-growing={growing ? "" : undefined} data-edit-row={x.kind === "mark" ? x.e.id : undefined} data-edit-depth={x.kind === "mark" ? x.depth : undefined}
            style={{ display: "flex", flexDirection: "column", minWidth: 0, ...(x.kind === "mark" ? { paddingLeft: x.depth * INDENT, opacity: rowDrag.dragging === x.e.id ? 0.55 : 1 } : {}) }}>
            <span style={{ display: "flex", alignItems: "baseline", gap: 7, minWidth: 0, color: c }}>
              {x.kind === "mark" && marks.length > 1 ? <span data-note-grip={l} aria-hidden title={GRIP_TITLE} onPointerDown={(ev) => rowDrag.grip(ev, x.e.id)} style={{ flex: "none", alignSelf: "center", cursor: "grab", userSelect: "none", touchAction: "none", color: "#9aa6b8", fontSize: 12, lineHeight: 1 }}>⠿</span> : null}
            <Letter i={x.i} ink={c} />
            {x.kind === "model" ? <button type="button" data-stack-cube={x.n} aria-label={`Note ${l} on ${x.s.model?.name ?? "the model"}: show it`} onClick={() => x.s.select(x.n)} style={{ flex: "none", alignSelf: "center", display: "inline-flex", padding: 0, border: 0, background: "transparent" }}><ModelCube size={14} /></button> : null}
            {x.kind === "mark" ? <span aria-hidden title={markWord(x.e)} style={{ flex: "none", alignSelf: "center", width: 5, height: 5, borderRadius: 9, background: c, opacity: 0.7 }} /> : null}
            {growing ? (
              <span data-stack-typing="" style={{ ...field, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}><LineWords text={words.slice(0, cutAtChips(words, typed))} tone={tone} picOf={picOf} /></span>
            ) : p < 1 ? (
              <span data-stack-typing="" style={{ ...field, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}><Held words={words} hidden={hidden[at]!} tone={tone} picOf={picOf} /></span>
            ) : x.kind === "sent" ? (
              <EditWords data-stack-sent-words="" label={`Note ${l}: press to change it here`} lines text={x.note.text} onText={(t) => editSentNote(x.note.id, t)} onDone={onBack} point={pointFrom(x.i, useStackNotes.getState().list)}
                style={{ ...field, whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: c, caretColor: c }}
                draw={(t) => <LineWords text={t} tone={tone} picOf={picOf} onPic={(tag) => { dropNotePicture(x.note.id, tag); dropNotePic(picKey(x.note.id, tag)); }} />} />
            ) : x.kind === "line" ? (
              /* 📝 NOTELINE: a typed line not sent yet is changed here too; the draft in the line follows. */
              <EditWords data-stack-line={x.row} label={`Note ${l}, not sent yet: press to change it here`} text={x.text} onText={(t) => onLine(x.row, t.replace(/\n/g, " "))} onDone={onBack} point={pointFrom(x.i, useStackNotes.getState().list)}
                style={{ ...field, whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: c, caretColor: c }}
                draw={(t) => <LineWords text={t} tone={tone} picOf={picOf} onPic={(tag) => onLine(x.row, withoutPic(x.text, tag))} />} />
            ) : x.kind === "float" ? (
              <KeepInput who={x.f.key} read={() => x.f.words} take={(w) => x.f.set(w)} data-stack-input={l} data-stack-float-note={x.f.key} title={x.f.where} aria-label={`Note ${l}, ${x.f.where}`} {...keepKeys} style={{ ...field, color: c, caretColor: c }} />
            ) : x.kind === "mark" ? (
              <input data-stack-input={l} {...noteShotField(x.e.id)} aria-label={`Note ${l}, on the ${markWord(x.e)}`} value={x.e.note} placeholder={`what to change here (${markWord(x.e)})`}
                onChange={(ev) => { const v = ev.target.value; setEdits((all) => all.map((y) => (y.id === x.e.id ? { ...y, note: v } : y))); }}
                onKeyDown={(ev) => ev.stopPropagation()} onKeyUp={(ev) => ev.stopPropagation()}
                style={{ ...field, color: c, caretColor: c }} />
            ) : (
              <KeepInput who={x.n} read={() => x.s.get(x.n)?.words ?? ""} take={(w) => x.s.setWords(x.n, w)} data-stack-input={l} aria-label={`Note ${l}, on ${x.s.model?.name ?? "the model"}`} placeholder="what to change here" maxLength={500}
                onFocus={() => x.s.current !== x.n && x.s.select(x.n)} {...keepKeys}
                style={{ ...field, color: c, caretColor: c }} />
            )}
            {x.kind === "sent" ? (() => {
              const kinds = kindsOf(x.note.text).filter((k) => k !== "pic");
              if (!kinds.length) return null;
              /* 📝 NOTES4: what the note carries, as symbols, instead of the chat's tag (kept on hover). What it led to is the line under it. */
              return <span
                style={{ flex: "none", alignSelf: "center", display: "inline-flex", alignItems: "center", gap: 3, minHeight: 15, padding: "0 4px", borderRadius: 999, font: `800 9.5px/15px ${mono}`, whiteSpace: "nowrap", color: c, border: `1px solid ${c}88`, textShadow: "none" }}>
                <KindIcons text={x.note.text} ink={c} /></span>;
            })() : null}
            {x.kind !== "line" ? (
              <button type="button" data-stack-remove={l} aria-label={`Drop note ${l}`} title="Drop this note" onClick={() => (x.kind === "mark" ? removeKept(x.e.id) : x.kind === "sent" ? dropSentNote(x.note.id) : x.kind === "float" ? x.f.set("") : x.s.remove(x.n))}
                style={{ flex: "none", alignSelf: "center", width: 16, height: 16, padding: 0, borderRadius: 4, color: "#9aa6b8", fontWeight: 900, lineHeight: "14px", background: "transparent", border: 0, textShadow: floating ? EDGE : undefined }}>×</button>
            ) : null}
            </span>
            {/* 📝 NOTEANSWER: what the note led to, in the closing words of the chat that took it. */}
            {x.kind === "sent" && x.note.to && !growing ? <span data-stack-to={x.note.to.id} title={`Sent to ${x.note.to.label}`} style={{ display: "block", paddingLeft: 30 }}><NoteTicks at={x.note.at} id={x.note.id} kept={x.note.led} to={x.note.to.label} /></span> : null}
          </li>
        );
      })}
    </ol>
  );
  return floating && float ? <>{anchorEl}{createPortal(ol, float.host)}</> : ol;
}

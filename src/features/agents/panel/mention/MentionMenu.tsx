"use client";
/**
 * 📎 NOTEAT (J, 7 Dec 20:26: "Add cpanel ability to @ and reference notes"; "make each note @ able as a mention and
 * lines as well"): typing `@` in any prompt box of the Builder opens a short list over that box: J's notes (number and
 * colour, newest first) and each chat's status line (emoji and code word). More letters narrow it (`@12`, `@hub`,
 * `@line`); ↑ ↓ choose, Enter or Tab or a click puts the chip in place of the `@word`, Esc shuts it. The chip's words
 * are kept (`refs.ts`) so Send spells them out for the chat.
 *
 * One listener for the whole page (mounted once by the C-Panel's keys): it reads the box being typed in, so every
 * prompt box gets it without changing that box.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { useLive } from "../../feed";
import { mentionAt, putMention, tokensIn } from "../inlineTokens";
import { noteMenu, openOptions, type NoteMenuOption as MentionOption } from "./options";
import { rankAtSuggestions } from "../../park/voicePrompt";
import { useWorkspacePages } from "@/core/shell/workspacePages";
import { noteInk, useStackNotes } from "@/features/markup/noteInks";
import { changeBox, watchPromptFocus } from "./focus";
import { keepRef } from "./refs";
import { pictureUrl, pictureKind } from "../../lanes";
import { useFloatModels } from "@/features/models/float/store";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const PIC_RED = "#ff4d5e";

interface Open { box: HTMLTextAreaElement; from: number; query: string; list: MentionOption[]; at: number; rect: DOMRect }

let mounted = 0;

export function MentionMenu() {
  const [open, setOpen] = React.useState<Open | null>(null);
  const openRef = React.useRef<Open | null>(null); openRef.current = open;
  const [mine, setMine] = React.useState(false);

  React.useEffect(() => {
    /* One host per page, however many C-Panels draw the keys. */
    if (mounted++) return () => { mounted--; };
    setMine(true);
    watchPromptFocus();
    const look = (box: HTMLTextAreaElement) => {
      const m = box.selectionStart === box.selectionEnd ? mentionAt(box.value, box.selectionStart ?? 0) : null;
      if (!m) { if (openRef.current) setOpen(null); return; }
      /* 📝 NOTES: the A-Z notes standing in the stack, then the open questions, newest as 1. */
      const questions = useLive.getState().lanes.feed?.questions ?? [];
      /* 📝 NOTES4: the pictures already in this prompt, P1 P2 by their number, to name again with `@p2`. */
      const pics = tokensIn(box.value).flatMap((t) => (t.kind === "pic" ? [{ tag: t.tag }] : []));
      /* 🎚 RATESEND2: the open picture rounds, newest first (R1 R2 …), by name with a picture. */
      const tabs = useWorkspacePages.getState().tabs.map(tab => ({ name: tab.title }));
      const workspace = [...useFloatModels.getState().models, ...tabs];
      const stack = useStackNotes.getState().list;
      const rounds = useLive.getState().lanes.feed?.rounds ?? [];
      // Keep explicit chip lookups exact. Search workspace names before limiting the menu,
      // excluding the shared "open in my workspace" wording added on insertion.
      const limit = 12;
      let list: MentionOption[];
      if (/^w\d*$/i.test(m.query)) {
        list = noteMenu(stack, questions, m.query, limit, pics, rounds, workspace);
      } else {
        const others = noteMenu(stack, questions, m.query, limit, pics, rounds);
        // A numbered shortcut like N1 shouldn't fuzzy-match "Gun 1". Keep literal names like P90.
        const numbered = /^[npr]?\d+$/i.test(m.query);
        const opens = openOptions(workspace).filter(o => !numbered || o.words.toLowerCase().includes(m.query.toLowerCase()));
        const candidates = [...opens, ...others].map(option => ({
          kind: option.kind, label: option.label, words: option.words, option,
        }));
        list = rankAtSuggestions(m.query, candidates, []).slice(0, limit).map(item => item.option);
      }
      const was = openRef.current;
      setOpen({ box, from: m.from, query: m.query, list, at: was && was.box === box && was.from === m.from ? Math.min(was.at, Math.max(0, list.length - 1)) : 0, rect: box.getBoundingClientRect() });
    };
    const onInput = (e: Event) => { const t = e.target; if (t instanceof HTMLTextAreaElement && !t.readOnly) look(t); };
    const onKey = (e: KeyboardEvent) => {
      const o = openRef.current;
      if (!o || e.target !== o.box) return;
      const stop = () => { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); };
      if (e.key === "Escape") { stop(); setOpen(null); return; }
      if (!o.list.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { stop(); setOpen({ ...o, at: (o.at + (e.key === "ArrowDown" ? 1 : o.list.length - 1)) % o.list.length }); return; }
      if ((e.key === "Enter" && !e.shiftKey) || e.key === "Tab") { stop(); pickRef.current(o, o.list[o.at]!); }
    };
    const onCaret = (e: Event) => { const o = openRef.current; if (o && e.target === o.box) look(o.box); };
    const onDown = (e: PointerEvent) => { const o = openRef.current; if (o && e.target !== o.box && !(e.target as Element | null)?.closest?.("[data-noteat-menu]")) setOpen(null); };
    document.addEventListener("input", onInput, true);
    window.addEventListener("keydown", onKey, true);
    const onSelect = () => { const a = document.activeElement; if (a instanceof HTMLTextAreaElement) onCaret({ target: a } as unknown as Event); };
    document.addEventListener("selectionchange", onSelect);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      mounted--;
      document.removeEventListener("input", onInput, true);
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("selectionchange", onSelect);
    };
  }, []);

  const pick = (o: Open, opt: MentionOption) => {
    keepRef(opt.token, opt.words);
    setOpen(null);
    changeBox(o.box, (text, caret) => putMention(text, o.from, Math.max(o.from, caret), opt.token));
  };
  const pickRef = React.useRef(pick); pickRef.current = pick;

  if (!mine || !open || typeof document === "undefined") return null;
  const { rect, list } = open;
  const width = Math.max(240, Math.min(420, rect.width));
  const left = Math.max(6, Math.min(rect.left, window.innerWidth - width - 6));
  const bottom = Math.max(6, window.innerHeight - rect.top + 4);
  return createPortal(
    <div data-noteat-menu={list.length} role="listbox" aria-label="Open models and tabs (W1, W2 …), notes (N1, N2 …), pictures (P1 …), rounds (R1 …) and questions"
      style={{ position: "fixed", left, bottom, width, zIndex: 2147483000, maxHeight: 280, overflowY: "auto", padding: 4, borderRadius: 8, background: "rgba(8,6,16,.97)", border: "1px solid rgba(255,255,255,.22)", boxShadow: "0 6px 24px rgba(0,0,0,.6)", font: `12px/1.3 ${mono}`, color: "#f6f1ff" }}>
      {list.length ? list.map((o, i) => (
        <div key={o.token} role="option" aria-selected={i === open.at} data-noteat-option={o.token} title={o.words}
          onPointerDown={(e) => { e.preventDefault(); pick(open, o); }}
          onPointerEnter={() => setOpen({ ...open, at: i })}
          style={{ display: "flex", alignItems: "center", gap: 7, padding: "4px 6px", borderRadius: 6, cursor: "pointer", background: i === open.at ? "rgba(255,255,255,.12)" : "transparent" }}>
          <span style={{ flex: "none", minWidth: 26, padding: "1px 5px", borderRadius: 4, textAlign: "center", fontSize: 10.5, fontWeight: 900, color: o.kind === "picture" ? "#fff" : "#04121c", background: o.kind === "note" ? noteInk(o.n) : o.kind === "picture" ? PIC_RED : o.kind === "round" ? "#ffe08a" : o.kind === "open" ? "#7cf0c8" : "#ffd0d0" }}>{o.kind === "question" ? `? ${o.label}` : o.label}</span>
          {o.kind === "round" && o.picture && pictureKind(o.picture) === "image" ? <img data-noteat-round-pic="" src={pictureUrl(useLive.getState().lanes.base, o.picture)} alt="" style={{ flex: "none", width: 36, height: 24, objectFit: "cover", borderRadius: 3, background: "#000" }} /> : null}
          <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: o.kind === "note" ? noteInk(o.n) : "#c9d4e4" }}>{o.words}</span>
        </div>
      )) : <div data-noteat-none="" style={{ padding: "4px 6px", color: "#9aa6b8" }}>{useStackNotes.getState().list.length ? `No note or question matches “${open.query}”.` : "No notes above the line yet: each line you write with Shift+Enter is one (N1, N2, N3 …)."}</div>}
    </div>,
    document.body,
  );
}

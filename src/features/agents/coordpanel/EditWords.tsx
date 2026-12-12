"use client";
/**
 * 📝 NOTELINE (J, 11 Dec 2026: "i should be able to edit the notes inthe place they are instead of bringing them back down
 * to the prompt line"): a note's words, edited where they stand. A click puts the caret there; its chips (pictures, the
 * model …) stay chips and go whole. Enter or a click elsewhere finishes; Shift+Enter is a new line where one is allowed.
 *
 * The browser owns the words while J types: what React drew stays untouched until he is done, then it is drawn afresh.
 */
import * as React from "react";

/** The words of an edited note, each chip back as its own `[…]`. */
export function wordsIn(node: Node): string {
  let out = "";
  node.childNodes.forEach((n) => {
    if (n.nodeType === 3) { out += n.nodeValue ?? ""; return; }
    if (!(n instanceof HTMLElement)) return;
    if (n.dataset.raw !== undefined) { out += n.dataset.raw; return; }
    if (n.tagName === "BR") { out += "\n"; return; }
    if (/^(DIV|P)$/.test(n.tagName) && out && !out.endsWith("\n")) out += "\n";
    out += wordsIn(n);
  });
  return out.replace(/[​ ]/g, (c) => (c === "​" ? "" : " "));
}

/** 📝 NOTEANSWER: the caret's place in the words (chips counted as their `[…]`), and the caret put back at one. */
export function caretIn(root: HTMLElement): number {
  const s = window.getSelection();
  if (!s?.rangeCount || !root.contains(s.focusNode)) return wordsIn(root).length;
  const r = document.createRange();
  r.setStart(root, 0); r.setEnd(s.focusNode!, s.focusOffset);
  return wordsIn(r.cloneContents()).length;
}
export function caretTo(root: HTMLElement, at: number) {
  let left = at;
  const r = document.createRange();
  r.selectNodeContents(root); r.collapse(false);
  for (const n of [...root.childNodes]) {
    const len = n.nodeType === 3 ? (n.nodeValue ?? "").length : n instanceof HTMLElement ? (n.dataset.raw ?? wordsIn(n)).length : 0;
    if (n.nodeType === 3 && left <= len) { r.setStart(n, left); r.collapse(true); break; }
    left -= len;
    if (left <= 0 && n.nextSibling?.nodeType !== 3) { r.setStartAfter(n); r.collapse(true); break; }
  }
  const s = window.getSelection();
  s?.removeAllRanges(); s?.addRange(r);
}

export function EditWords({ text, draw, onText, onDone, point, lines = false, label, style, ...rest }: {
  text: string; draw: (text: string) => React.ReactNode; onText: (text: string) => void; onDone?: () => void;
  /** 📝 NOTEANSWER (J, 12 Dec: "this only works if i put chips in my prompt box instead of directly in my notes"): what a typed `^` turns into, as in the line. */ point?: (before: string, next: string, caret: number) => { text: string; caret: number } | null;
  /** Shift+Enter makes a new line. */ lines?: boolean; label: string; style?: React.CSSProperties;
} & Omit<React.HTMLAttributes<HTMLSpanElement>, "onInput">) {
  const now = React.useRef(text);
  const touched = React.useRef(false);
  const drawn = React.useRef<React.ReactElement | null>(null);
  const [seed, setSeed] = React.useState(0);
  const last = React.useRef(text); if (!touched.current) last.current = text;
  /* Changed from outside (a picture clicked out of it): drawn afresh. */
  React.useEffect(() => { if (text === now.current) return; now.current = text; touched.current = false; setSeed((k) => k + 1); }, [text]);
  const act = React.useRef({ onText, onDone }); act.current = { onText, onDone };
  const me = React.useRef<HTMLSpanElement>(null);
  const put = React.useRef<number | null>(null);
  /* A chip put in while J types: the words are drawn afresh, and his caret goes after it. */
  React.useLayoutEffect(() => { const el = me.current; if (put.current === null || !el) return; el.focus(); caretTo(el, put.current); put.current = null; }, [seed]);
  const finish = () => {
    if (!touched.current) return;
    touched.current = false;
    /* Emptied: its words come back (the × is what drops a note). */
    if (!now.current.trim()) { now.current = last.current; act.current.onText(last.current); }
    setSeed((k) => k + 1);
  };
  const el = (
    <span key={seed} ref={me} {...rest} data-stack-edit="" role="textbox" aria-multiline={lines} aria-label={label} contentEditable="plaintext-only" suppressContentEditableWarning spellCheck={false}
      onInput={(e) => { const was = now.current, v = wordsIn(e.currentTarget), chip = point?.(was, v, caretIn(e.currentTarget)) ?? null;
        if (chip) { put.current = chip.caret; now.current = chip.text; touched.current = false; act.current.onText(chip.text); setSeed((k) => k + 1); return; }
        touched.current = true; now.current = v; if (v.trim()) act.current.onText(v); }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Enter" && e.shiftKey && lines) return;
        if (e.key === "Enter" || e.key === "Escape") { e.preventDefault(); e.currentTarget.blur(); act.current.onDone?.(); }
      }}
      onKeyUp={(e) => e.stopPropagation()} onBlur={finish}
      style={{ ...style, cursor: "text" }}>{draw(now.current === text || !touched.current ? text : now.current)}</span>
  );
  /* While J types, the same element goes back to React, so it leaves the words alone. */
  if (!touched.current || !drawn.current) drawn.current = el;
  return drawn.current;
}

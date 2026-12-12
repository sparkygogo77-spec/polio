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

export function EditWords({ text, draw, onText, onDone, lines = false, label, style, ...rest }: {
  text: string; draw: (text: string) => React.ReactNode; onText: (text: string) => void; onDone?: () => void;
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
  const finish = () => {
    if (!touched.current) return;
    touched.current = false;
    /* Emptied: its words come back (the × is what drops a note). */
    if (!now.current.trim()) { now.current = last.current; act.current.onText(last.current); }
    setSeed((k) => k + 1);
  };
  const el = (
    <span key={seed} {...rest} data-stack-edit="" role="textbox" aria-multiline={lines} aria-label={label} contentEditable="plaintext-only" suppressContentEditableWarning spellCheck={false}
      onInput={(e) => { touched.current = true; const v = wordsIn(e.currentTarget); now.current = v; if (v.trim()) act.current.onText(v); }}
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

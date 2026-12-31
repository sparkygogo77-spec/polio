"use client";
/**
 * 📖 TERMTABS: a message with its new words marked. `TermWords` wraps one message and hands its drawing a `mark`: give
 * it each piece of plain text, in reading order, and it gives the same words back with the new ones marked, each once a
 * message. Call it in the function itself, not in a component inside it: it remembers what it has marked, and React may
 * draw a component twice. In the strip look `mark` changes nothing and the words stand in one line under the message.
 */
import * as React from "react";
import { findTerms } from "./match";
import { dueIn, useTerms, type View } from "./store";
import { TermMark } from "./TermTab";

export type Mark = (text: string) => React.ReactNode;
export const PLAIN: Mark = (text) => text;

function markFor(view: View): Mark {
  const { mode } = view.terms;
  if (!view.ready || mode === "off" || mode === "strip") return PLAIN;
  const due = dueIn(view), seen = new Set<string>();
  return (text) => {
    const spans = findTerms(text, due, seen);
    if (!spans.length) return text;
    const out: React.ReactNode[] = [];
    let at = 0;
    /* Keyed by the word, so an open tab stays put when another word before it stops being marked. */
    for (const s of spans) {
      if (s.start > at) out.push(<React.Fragment key={`before-${s.term.id}`}>{text.slice(at, s.start)}</React.Fragment>);
      out.push(<TermMark key={s.term.id} term={s.term} hover={mode === "inline"}>{text.slice(s.start, s.end)}</TermMark>);
      at = s.end;
    }
    if (at < text.length) out.push(<React.Fragment key="rest">{text.slice(at)}</React.Fragment>);
    return out;
  };
}

function Strip({ text, view }: { text: string; view: View }) {
  const [open, setOpen] = React.useState(false);
  const spans = React.useMemo(() => findTerms(text, dueIn(view)), [text, view]);
  if (!spans.length) return null;
  return (
    <span data-term-strip={spans.length} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 5, whiteSpace: "normal" }}>
      <button type="button" data-term-strip-key="" aria-expanded={open} onClick={(e) => { e.stopPropagation(); setOpen((v) => !v); }} className="outline-none hover:underline focus-visible:underline"
        style={{ padding: 0, border: 0, background: "transparent", color: "var(--accent)", fontSize: 12, fontWeight: 700, lineHeight: "18px", cursor: "pointer" }}>New words: {spans.length}</button>
      {open ? spans.map((s) => <TermMark key={s.term.id} term={s.term} hover chip>{s.term.word}</TermMark>) : null}
    </span>
  );
}

/** `linked`: the message is drawn as links, which cannot hold a second press, so its words always go in the strip. */
export function TermWords({ text, linked = false, children }: { text: string; linked?: boolean; children: (mark: Mark) => React.ReactNode }) {
  const view = useTerms();
  const { mode } = view.terms;
  const body = linked ? PLAIN : markFor(view);
  return <>{children(body)}{view.ready && (mode === "strip" || (linked && mode !== "off")) ? <Strip text={text} view={view} /> : null}</>;
}

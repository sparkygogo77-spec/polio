"use client";
/**
 * ♊ NEONFIX (J, 10 Dec 2026 06:20: "use neon to get its evaluations on our builder from your folders you gave it,
 * implement fixes immmediately, queue tasks , (give me a button for it here inthe terminal with my grid of other
 * buttons"; 06:12, on Gemini's Create menu over a research report: "gemini having this create from research is great …
 * i would use the button if i had it"). Two squares in the C-Panel line's grid, working as Research does: a press puts
 * the chip at the caret of the box J is typing in, a second press takes it out, and Send turns it into the ask
 * (inlineTokens' GEMINI_ASK). With nothing else typed the chip is the whole message. Neon is Gemini.
 *
 *   audit   Gemini evaluates the Builder's code again; the serious findings are fixed at once, the rest queued.
 *   create  Gemini researches the words from the folders, then its Create makes a web page (or what the words name).
 */
import * as React from "react";
import { setGemini, tokensIn, type GeminiJob } from "../inlineTokens";
import { changeBox, targetBox, watchPromptFocus } from "./focus";
import { CreateGlyph, GeminiGlyph } from "./TokenChip";
import { cellStyle } from "../LineGrid";

const has = (el: HTMLTextAreaElement | null, job: GeminiJob) => !!el && tokensIn(el.value).some((t) => t.kind === "gemini" && t.job === job);

type KeyJob = Exclude<GeminiJob, "icons">;
const SAYS: Record<KeyJob, { off: string; on: string; label: string }> = {
  audit: {
    label: "Gemini audit",
    off: "Gemini audit: puts a chip where you are typing; Send asks for Gemini (Neon) to evaluate the Builder again, the serious findings fixed at once and the rest queued",
    on: "Gemini audit: on. Send asks for Gemini to evaluate the Builder again, fix the serious findings and queue the rest. Press to take it out.",
  },
  create: {
    label: "Gemini create",
    off: "Gemini create: puts a chip where you are typing; Send asks for Gemini to research those words from the folders, then Create a web page from its report",
    on: "Gemini create: on. Send asks for Gemini's research on these words and a web page (or the kind you name) made from it. Press to take it out.",
  },
};

export function GeminiKey({ job, square }: { job: KeyJob; square: number }) {
  const [on, setOn] = React.useState(false);
  React.useEffect(() => {
    watchPromptFocus();
    const look = () => setOn(has(targetBox(), job));
    document.addEventListener("input", look);
    document.addEventListener("focusin", look);
    return () => { document.removeEventListener("input", look); document.removeEventListener("focusin", look); };
  }, [job]);
  const press = () => {
    const box = targetBox();
    if (!box) return;
    const want = !has(box, job);
    changeBox(box, (text, caret) => setGemini(text, caret, job, want));
    setOn(has(box, job));
  };
  const cell = job === "audit" ? "gemini" : "create";
  const g = square - 4;
  return (
    <button type="button" data-gemini-key={job} data-gemini-on={on ? "on" : "off"} aria-pressed={on} aria-label={on ? SAYS[job].on : SAYS[job].off} title={on ? SAYS[job].on : SAYS[job].off}
      onPointerDown={(e) => e.preventDefault()} onClick={press} style={cellStyle(cell, square, on)}>
      {job === "audit" ? <GeminiGlyph w={g} h={g} /> : <CreateGlyph w={g} h={g} />}
    </button>
  );
}

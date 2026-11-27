"use client";
/**
 * 🖍️ PICKMARK 2: THE WORDS OF A PICKED PART, CHANGED IN PLACE (J, 26 Nov 2026: "i want to edit the text but in a way
 * that it is obviously edited text and it hasnt yet been sent to the prompter").
 *
 * A double-click on a part that is a run of words opens its words right on it. Enter (or a click away) keeps them:
 * the piece shows the new words with an "edited" mark until they are sent (`realParts.ts`); Esc leaves them.
 * Typing the code's own words again puts the part back as it was.
 */
import * as React from "react";
import { partWords, setPartWords, watchRealParts } from "./realParts";

type Open = { id: string; was: string; words: string; box: { x: number; y: number; w: number; h: number } };

export function PartWords() {
  React.useEffect(() => watchRealParts(), []);
  const [open, setOpen] = React.useState<Open | null>(null);
  const field = React.useRef<HTMLTextAreaElement>(null);
  React.useEffect(() => {
    const on = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.("[data-node-id]") as HTMLElement | null;
      if (!el || (e.target as Element).closest("[data-part-words]")) return;
      const id = el.getAttribute("data-node-id")!;
      const r = el.getBoundingClientRect();
      void partWords(id).then((got) => { if (got) setOpen({ id, was: got.was, words: got.words, box: { x: r.left, y: r.top, w: r.width, h: r.height } }); });
    };
    window.addEventListener("dblclick", on, true);
    return () => window.removeEventListener("dblclick", on, true);
  }, []);
  React.useEffect(() => { if (open) { const el = field.current; el?.focus(); el?.select(); } }, [open?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  const keep = () => { setPartWords(open.id, field.current?.value ?? open.words, open.was); setOpen(null); };
  const w = Math.max(160, open.box.w), h = Math.max(26, open.box.h);
  return (
    <textarea ref={field} data-part-words={open.id} data-dissect-ui="" aria-label={`The words of this part (were: ${open.was})`} defaultValue={open.words} rows={1}
      onBlur={keep}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); keep(); }
        else if (e.key === "Escape") { e.preventDefault(); setOpen(null); }
      }}
      onKeyUp={(e) => e.stopPropagation()}
      style={{ position: "fixed", zIndex: 2147483000, left: Math.max(4, Math.min(open.box.x, window.innerWidth - w - 4)), top: open.box.y, width: w, height: h, minHeight: 26, margin: 0, padding: "3px 6px", resize: "none", overflow: "hidden",
        font: "600 13px/1.35 ui-monospace, Menlo, Consolas, monospace", color: "#fff", background: "#07050d", border: "1px solid #ffd24a", borderRadius: 6, boxShadow: "0 0 10px rgba(255,210,74,.45)", outline: "none" }} />
  );
}

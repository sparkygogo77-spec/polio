"use client";
/**
 * 📎 NOTEAT: a note, line or research chip as the box draws it over its own letters (same width, so the caret never
 * jumps), the way ✏ MARKPROMPT draws a picture or the Iterations chip: a note is its number in its colour, a line the
 * chat's code word, research a magnifier.
 *
 * 📝 NOTES (J, 10 Dec): a note is its letter (A-Z) in its letter's colour; the model chip is the model's icon and effort;
 * Nano Banana a banana; a dropped file or folder its name; a question its number.
 */
import * as React from "react";
import { letterFor, type Token } from "../inlineTokens";
import { useInk } from "@/features/markup/noteInks";
import { ModelIcon, type ModelKind } from "../../icons";
import { readRefs } from "./refs";

export type RefToken = Extract<Token, { kind: "note" | "line" | "research" | "model" | "nano" | "files" | "question" }>;
export const isRefToken = (t: Token): t is RefToken => t.kind === "note" || t.kind === "line" || t.kind === "research" || t.kind === "model" || t.kind === "nano" || t.kind === "files" || t.kind === "question";

export function ResearchGlyph({ w = 14, h = 12 }: { w?: number; h?: number }) {
  return (
    <svg aria-hidden data-research-glyph="" width={w} height={h} viewBox="0 0 14 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      <circle cx="5.5" cy="5" r="3.6" />
      <path d="M8.2 7.7 L12 11.2" />
    </svg>
  );
}

/** What a dropped file or folder is called on its chip (kept beside its words by the drop). */
export const filesNameKey = (raw: string) => `${raw}#name`;

export function TokenChip({ part, tone }: { part: RefToken; tone: string }) {
  const ink = useInk();
  const bg = part.kind === "note" ? ink(part.n - 1) : part.kind === "line" ? "#e8edf5" : part.kind === "model" ? "#1b1530" : part.kind === "nano" ? "#ffe066" : part.kind === "files" ? "#cfe8ff" : part.kind === "question" ? "#ffd0d0" : tone;
  const filesName = part.kind === "files" ? readRefs()[filesNameKey(part.raw)] ?? `files ${part.n}` : "";
  return (
    <span data-void-inline={part.kind} data-void-inline-ref={part.kind === "note" ? letterFor(part.n) : part.kind === "line" ? part.code : part.kind === "model" ? `${part.model} ${part.effort}` : part.kind === "files" || part.kind === "question" ? part.n : ""} title={part.raw}
      style={{ position: "relative", color: "transparent" }}>
      {part.raw}
      <span style={{ position: "absolute", inset: "0 1px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 3, borderRadius: 4, overflow: "hidden", whiteSpace: "nowrap", fontSize: 10.5, fontWeight: 800, color: part.kind === "model" ? "#fff" : "#04121c", background: bg, ...(part.kind === "model" ? { border: "1px solid rgba(255,255,255,.3)" } : {}) }}>
        {part.kind === "note" ? <>note {letterFor(part.n)}</>
          : part.kind === "line" ? <>@{part.code}</>
          : part.kind === "model" ? <><ModelIcon kind={part.model.toLowerCase() as ModelKind} effort={part.effort} size={12} />{part.model} {part.effort}</>
          : part.kind === "nano" ? <>🍌 Nano Banana</>
          : part.kind === "files" ? <>📁 {filesName}</>
          : part.kind === "question" ? <>? {part.n}</>
          : <><ResearchGlyph />research</>}
      </span>
    </span>
  );
}

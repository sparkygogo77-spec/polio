"use client";
/**
 * 📎 NOTEAT: a note, line or research chip as the box draws it over its own letters (same width, so the caret never
 * jumps), the way ✏ MARKPROMPT draws a picture or the Iterations chip: a note is its number in its colour, a line the
 * chat's code word, research a magnifier.
 */
import * as React from "react";
import { lineColour } from "../textPrefs";
import type { Token } from "../inlineTokens";

export type RefToken = Extract<Token, { kind: "note" | "line" | "research" }>;
export const isRefToken = (t: Token): t is RefToken => t.kind === "note" || t.kind === "line" || t.kind === "research";

export function ResearchGlyph({ w = 14, h = 12 }: { w?: number; h?: number }) {
  return (
    <svg aria-hidden data-research-glyph="" width={w} height={h} viewBox="0 0 14 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      <circle cx="5.5" cy="5" r="3.6" />
      <path d="M8.2 7.7 L12 11.2" />
    </svg>
  );
}

export function TokenChip({ part, tone }: { part: RefToken; tone: string }) {
  const bg = part.kind === "note" ? lineColour(part.n - 1) : part.kind === "line" ? "#e8edf5" : tone;
  return (
    <span data-void-inline={part.kind} data-void-inline-ref={part.kind === "note" ? part.n : part.kind === "line" ? part.code : ""} title={part.raw}
      style={{ position: "relative", color: "transparent" }}>
      {part.raw}
      <span style={{ position: "absolute", inset: "0 1px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 3, borderRadius: 4, overflow: "hidden", whiteSpace: "nowrap", fontSize: 10.5, fontWeight: 800, color: "#04121c", background: bg }}>
        {part.kind === "note" ? <>note {part.n}</> : part.kind === "line" ? <>@{part.code}</> : <><ResearchGlyph />research</>}
      </span>
    </span>
  );
}

"use client";
/**
 * 📎 NOTEAT: a note, line or research chip as the box draws it over its own letters (same width, so the caret never
 * jumps), the way ✏ MARKPROMPT draws a picture or the Iterations chip: a note is its number in its colour, a line the
 * chat's code word, research a magnifier.
 */
import * as React from "react";
import { lineColour } from "../textPrefs";
import type { Token } from "../inlineTokens";

export type RefToken = Extract<Token, { kind: "note" | "line" | "research" | "gemini" }>;
export const isRefToken = (t: Token): t is RefToken => t.kind === "note" || t.kind === "line" || t.kind === "research" || t.kind === "gemini";

/** ♊ NEONFIX: Gemini's four-point spark, for its two keys and their chips. */
export function GeminiGlyph({ w = 12, h = 12 }: { w?: number; h?: number }) {
  return (
    <svg aria-hidden data-gemini-glyph="" width={w} height={h} viewBox="0 0 12 12" fill="currentColor">
      <path d="M6 .6c.5 2.9 2.5 4.9 5.4 5.4C8.500 6.500 6.500 8.500 6 11.400 5.500 8.500 3.500 6.500.6 6 3.500 5.500 5.500 3.500 6 .6z" />
    </svg>
  );
}
/** ♊ NEONFIX: Create from research: a page with the spark on it. */
export function CreateGlyph({ w = 12, h = 12 }: { w?: number; h?: number }) {
  return (
    <svg aria-hidden data-create-glyph="" width={w} height={h} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round">
      <path d="M2.2 1.2h5.2l2.4 2.4v7.200H2.200z" />
      <path d="M6 4.300c.25 1.300 1 2.050 2.300 2.300C7 6.850 6.250 7.600 6 8.900 5.750 7.600 5 6.850 3.700 6.600 5 6.350 5.750 5.600 6 4.300z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function ResearchGlyph({ w = 14, h = 12 }: { w?: number; h?: number }) {
  return (
    <svg aria-hidden data-research-glyph="" width={w} height={h} viewBox="0 0 14 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      <circle cx="5.5" cy="5" r="3.6" />
      <path d="M8.2 7.7 L12 11.2" />
    </svg>
  );
}

export function TokenChip({ part, tone }: { part: RefToken; tone: string }) {
  const bg = part.kind === "note" ? lineColour(part.n - 1) : part.kind === "line" ? "#e8edf5" : part.kind === "gemini" ? (part.job === "create" ? "#ff6b6b" : "#5b8cff") : tone;
  return (
    <span data-void-inline={part.kind} data-void-inline-ref={part.kind === "note" ? part.n : part.kind === "line" ? part.code : part.kind === "gemini" ? part.job : ""} title={part.raw}
      style={{ position: "relative", color: "transparent" }}>
      {part.raw}
      <span style={{ position: "absolute", inset: "0 1px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 3, borderRadius: 4, overflow: "hidden", whiteSpace: "nowrap", fontSize: 10.5, fontWeight: 800, color: "#04121c", background: bg }}>
        {part.kind === "note" ? <>note {part.n}</> : part.kind === "line" ? <>@{part.code}</> : part.kind === "gemini" ? (part.job === "create" ? <><CreateGlyph w={10} h={10} />gemini create</> : <><GeminiGlyph w={10} h={10} />gemini {part.job}</>) : <><ResearchGlyph />research</>}
      </span>
    </span>
  );
}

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
import { ChipFace } from "@/features/studio/interface/pick/ChipLayer";
import { DocGlyph } from "../../coordpanel/files/DocOver";

export type RefToken = Extract<Token, { kind: "note" | "line" | "research" | "model" | "nano" | "files" | "question" | "gemini" | "ui" }>;
export const isRefToken = (t: Token): t is RefToken => t.kind === "note" || t.kind === "line" || t.kind === "research" || t.kind === "model" || t.kind === "nano" || t.kind === "files" || t.kind === "question" || t.kind === "gemini" || t.kind === "ui";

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

/** What a dropped file or folder is called on its chip (kept beside its words by the drop). */
export const filesNameKey = (raw: string) => `${raw}#name`;

export function TokenChip({ part, tone }: { part: RefToken; tone: string }) {
  const ink = useInk();
  const bg = part.kind === "note" ? ink(part.n - 1) : part.kind === "line" ? "#e8edf5" : part.kind === "model" ? "#1b1530" : part.kind === "nano" ? "#ffe066" : part.kind === "files" ? "#cfe8ff" : part.kind === "question" ? "#ffd0d0" : part.kind === "gemini" ? (part.job === "create" ? "#ff6b6b" : "#5b8cff") : part.kind === "ui" ? "#9fe3ff" : tone;
  const filesName = part.kind === "files" ? readRefs()[filesNameKey(part.raw)] ?? `files ${part.n}` : "";
  return (
    <span data-void-inline={part.kind} data-void-inline-ref={part.kind === "note" ? letterFor(part.n) : part.kind === "line" ? part.code : part.kind === "model" ? `${part.model} ${part.effort}` : part.kind === "files" || part.kind === "question" ? part.n : part.kind === "gemini" ? part.job : part.kind === "ui" ? part.n : ""} title={part.kind === "ui" ? (readRefs()[part.raw] ? `${part.name}: ${readRefs()[part.raw]}` : part.name || part.raw) : part.raw}
      style={{ position: "relative", color: "transparent" }}>
      {part.raw}
      <span style={{ position: "absolute", inset: "0 1px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 3, borderRadius: 4, overflow: "hidden", whiteSpace: "nowrap", fontSize: 10.5, fontWeight: 800, color: part.kind === "model" ? "#fff" : "#04121c", background: bg, ...(part.kind === "model" ? { border: "1px solid rgba(255,255,255,.3)" } : {}) }}>
        {part.kind === "note" ? <>{letterFor(part.n)}</>
          : part.kind === "line" ? <>@{part.code}</>
          : part.kind === "model" ? <><ModelIcon kind={part.model.toLowerCase() as ModelKind} effort={part.effort} size={12} />{part.model} {part.effort}</>
          : part.kind === "nano" ? <>🍌 Nano Banana</>
          : part.kind === "files" ? <><DocGlyph />{filesName}</>
          : part.kind === "question" ? <>? {part.n}</>
          : part.kind === "ui" ? <ChipFace token={part.raw} name={part.name} n={part.n} />
          : part.kind === "gemini" ? (part.job === "create" ? <><CreateGlyph w={10} h={10} />gemini create</> : <><GeminiGlyph w={10} h={10} />gemini {part.job}</>)
          : <><ResearchGlyph />research</>}
      </span>
    </span>
  );
}

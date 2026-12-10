"use client";
/**
 * ♊ NEONFIX2: every icon of the library as it shipped, by slot, for the shelf (Library → Icons) to show "as shipped"
 * and its six variations. The drawings stay where they are drawn for real (the head's and the model marks in
 * `index.tsx`, the keys' glyphs with their keys); this only gathers them. A key's glyph is drawn in its key's colour.
 */
import * as React from "react";
import { Crosshair, PenLine } from "lucide-react";
import { BUILT, BUILT_MODEL, BuiltLibrary } from "./index";
import type { SlotId } from "./iconRules";
import { CELL_COLOUR, type GridCell } from "../panel/cpanelBits";
import { NotesGlyph, PlusGlyph } from "../panel/LineGrid";
import { CreateGlyph, GeminiGlyph, ResearchGlyph } from "../panel/mention/TokenChip";

type P = { size?: number; title?: string; style?: React.CSSProperties };
const key = (cell: GridCell, draw: (size: number) => React.ReactNode) => function KeyIcon({ size = 24, title, style }: P) {
  return <span data-icon={`key-${cell}`} role={title ? "img" : undefined} aria-label={title} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: size, height: size, color: CELL_COLOUR[cell], ...style }}>{draw(Math.round(size * 0.8))}</span>;
};

export const ALL_BUILT: Record<SlotId, React.ComponentType<P>> = {
  ...BUILT,
  library: BuiltLibrary,
  "model-opus": BUILT_MODEL.opus,
  "model-sonnet": BUILT_MODEL.sonnet,
  "model-fable": BUILT_MODEL.fable,
  "model-haiku": BUILT_MODEL.haiku,
  "key-gemini": key("gemini", (s) => <GeminiGlyph w={s} h={s} />),
  "key-create": key("create", (s) => <CreateGlyph w={s} h={s} />),
  "key-crosshair": key("crosshair", (s) => <Crosshair style={{ width: s, height: s }} />),
  "key-markup": key("markup", (s) => <PenLine style={{ width: s, height: s }} />),
  "key-notes": key("notes", (s) => <NotesGlyph size={s} />),
  "key-research": key("research", (s) => <ResearchGlyph w={s} h={Math.round(s * 0.86)} />),
  "key-plus": key("plus", (s) => <PlusGlyph size={s} />),
};

"use client";
/**
 * 📎 NOTEAT: a note, line or research chip as the box draws it over its own letters (same width, so the caret never
 * jumps), the way ✏ MARKPROMPT draws a picture or the Iterations chip.
 * 📝 NOTES (J, 10 Dec): a note is its number in its own colour; the model chip is the model's icon and effort; a dropped
 * file or folder its name; a question its number.
 * 🏷 CHIPSNEXT (J, 12 Dec): all of them are the one chip (`panel/chips/Chip.tsx`). In a prompt box it lies over its letters; in
 * a note (`loose`) there are none to cover, so it is only as wide as its word.
 */
import { InspoWikiCard } from "../../inspo/InspoCard";
import { letterFor, type Token } from "../inlineTokens";
import { useInk } from "@/features/markup/noteInks";
import { readRefs } from "./refs";
import { ChipFace } from "@/features/studio/interface/pick/ChipLayer";
import { Chip, glyphOf } from "../chips/Chip";
import { chipOfToken } from "../chips/sentChips";

export { CreateGlyph, GeminiGlyph, ResearchGlyph } from "../chips/glyphs";

export type RefToken = Extract<Token, { kind: "note" | "line" | "research" | "model" | "nano" | "files" | "question" | "gemini" | "ui" | "round" }>;
export const isRefToken = (t: Token): t is RefToken => t.kind === "note" || t.kind === "line" || t.kind === "research" || t.kind === "model" || t.kind === "nano" || t.kind === "files" || t.kind === "question" || t.kind === "gemini" || t.kind === "ui" || t.kind === "round";

/** What a dropped file or folder is called on its chip (kept beside its words by the drop). */
export const filesNameKey = (raw: string) => `${raw}#name`;

export function TokenChip({ part, loose = false }: { part: RefToken; loose?: boolean }) {
  const ink = useInk();
  const chip = chipOfToken(part)!;
  const said = readRefs()[part.raw];
  /* A question's letters are longer than its number: the room left says which question. */
  const word = part.kind === "files" ? readRefs()[filesNameKey(part.raw)] ?? chip.word : part.kind === "question" && said && !loose ? `${chip.word} ${said}` : part.kind === "round" ? `round ${said || part.id}` : chip.word;
  const ref = part.kind === "note" ? letterFor(part.n) : part.kind === "line" ? part.code : part.kind === "model" ? `${part.model} ${part.effort}` : part.kind === "files" || part.kind === "question" || part.kind === "ui" ? part.n : part.kind === "gemini" ? part.job : part.kind === "round" ? part.id : "";
  return (
    <InspoWikiCard modelId={word+" "+(said??"")+" "+ref}><span data-void-inline={part.kind} data-void-inline-ref={ref} data-chip-raw={part.raw} title={said ? `${word}: ${said}` : part.kind === "ui" ? word : part.raw} style={loose ? undefined : { position: "relative", color: "transparent" }}>
      {loose ? null : part.raw}
      <Chip kind={chip.kind} over={!loose} glyph={glyphOf(chip)} ink={part.kind === "note" ? ink(part.n - 1) : undefined}>
        {part.kind === "ui" ? <ChipFace token={part.raw} name={part.name} n={part.n} /> : word}
      </Chip>
    </span></InspoWikiCard>
  );
}

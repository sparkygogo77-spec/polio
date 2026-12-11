/**
 * 📝 NOTES4: two plain helpers of the note stack (no React), so tests/notes4.mjs runs them under Node.
 */
import { tokensIn } from "../panel/inlineTokens";

/** Where a typed-so-far cut lands: never inside a chip (a chip comes in whole, never as "[pic 12]"). */
export function cutAtChips(text: string, k: number): number {
  for (const t of tokensIn(text)) if (t.at < k && k < t.at + t.raw.length) return t.at + t.raw.length;
  return k;
}

/**
 * The kinds a note carries, each once, as the stack shows their symbols (J, 11 Dec 07:46: "the symbols for each type of
 * doc or file imported in the chat like an @ or a file or model or anything, research, gemini, iterations"): the model it
 * runs on (`model:Opus:high`), files, `at` for any @ mention, research, Gemini's job, iterations, pictures, a Builder part.
 */
export function kindsOf(text: string): string[] {
  const out: string[] = [];
  for (const t of tokensIn(text)) {
    const k = t.kind === "model" ? `model:${t.model}:${t.effort}` : t.kind === "note" || t.kind === "line" || t.kind === "question" ? "at" : t.kind === "gemini" ? `gemini:${t.job}` : t.kind;
    if (!out.includes(k)) out.push(k);
  }
  return out;
}

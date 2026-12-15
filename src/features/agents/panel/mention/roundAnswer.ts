/**
 * 🎚 RATESEND2 (J, 13 Dec: "@ offers rounds … he names the option or score in the line and his Send records the prompt as
 * that round's answer"). Reads a prompt line that holds `[round <id>]`: `B 8` scores B, `B` or `pick B` alone makes B a
 * 10 (the pick), `8` alone scores a one-option round; the rest of the words go with it as his note. Pure, no imports:
 * tests/ratesend2.mjs runs it under Node.
 */
export interface RoundAnswer { id: string; scores: Record<string, number>; note: string }

const ROUND = /\[round ([A-Za-z0-9._-]{1,60})\]/g;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Each round named in the words, with the scores the words give its options. `keysOf` lists a round's option keys. */
export function roundAnswers(text: string, keysOf: (id: string) => readonly string[]): RoundAnswer[] {
  const ids = [...new Set([...String(text ?? "").matchAll(ROUND)].map((m) => m[1]!))];
  let rest = String(text ?? "").replace(ROUND, " ");
  const out: RoundAnswer[] = [];
  for (const id of ids) {
    const keys = [...keysOf(id)].sort((a, b) => b.length - a.length);
    const scores: Record<string, number> = {};
    for (const k of keys) {
      /* A letter key counts only in capitals ("a" is a word); a longer key in any case. */
      const flags = k.length === 1 && /[a-z]/i.test(k) ? "g" : "gi";
      const name = k.length === 1 && /[a-z]/i.test(k) ? esc(k.toUpperCase()) : esc(k);
      const scored = new RegExp(`(^|[^\\w])${name}\\s*[:=]?\\s*(10|[1-9])(?![\\w.])`, flags);
      rest = rest.replace(scored, (_all, pre: string, n: string) => { scores[k] = Number(n); return pre; });
      if (scores[k] == null) {
        const picked = new RegExp(`(^|[^\\w])(?:pick\\s+)?${name}(?![\\w])`, flags);
        rest = rest.replace(picked, (all, pre: string) => { if (scores[k] != null) return all; scores[k] = 10; return pre; });
      }
    }
    if (!Object.keys(scores).length && keys.length === 1) rest = rest.replace(/(^|[^\w])(10|[1-9])(?![\w.])/, (_a, pre: string, n: string) => { scores[keys[0]!] = Number(n); return pre; });
    out.push({ id, scores, note: "" });
  }
  const note = rest.replace(/\bpick\b\s*$/i, "").replace(/\s+/g, " ").replace(/^[\s,.;:·-]+|[\s,;:·-]+$/g, "").trim();
  for (const a of out) a.note = note;
  return out;
}

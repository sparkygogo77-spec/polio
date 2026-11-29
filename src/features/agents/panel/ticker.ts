/**
 * 📟 TICKER (J, 29 Nov 2026, Builder send 05:39): what each chat pane says, worked out with no imports so a node test
 * can run it straight (`tests/ticker-*.mjs`).
 *  - `timersOf`: the two timers at the right end of the info line: how long the chat has run, and the time since its
 *    most recent message ("the 2minute count is good move that furhtest align right on the chat aside another timer
 *    of its most recent message").
 *  - `tokenParts`: the one token picture on hover ("on hover of one icon should i be shown the token count context and
 *    input output and total token cache read all that one infograph on hover per chat"), replacing "wrote".
 */

export interface SpentParts { total: number; out: number; in?: number; cacheRead?: number; cacheMade?: number }
export interface TimerRow { begun?: number; lastSeen?: string; messages?: { at: string }[] }

/** "45s", "4m", "2h", "3d": the same short span the line used before. */
export function span(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 48 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

/** When the chat last said something: its newest message, else its last step. */
export function lastSaidAt(row: TimerRow): number | null {
  const ts = (row.messages ?? []).map((m) => Date.parse(m.at)).filter(Number.isFinite);
  if (ts.length) return Math.max(...ts);
  const seen = Date.parse(row.lastSeen ?? "");
  return Number.isFinite(seen) ? seen : null;
}

/** The two timers, each null when the row cannot say it. */
export function timersOf(row: TimerRow, now: number): { ran: string | null; since: string | null } {
  const ran = typeof row.begun === "number" && row.begun > 0 && row.begun <= now ? span(now - row.begun) : null;
  const at = lastSaidAt(row);
  return { ran, since: at !== null && at <= now + 60_000 ? span(Math.max(0, now - at)) : null };
}

export interface TokenPart { key: "input" | "cacheMade" | "cacheRead" | "output"; words: string; n: number; colour: string }
export interface TokenPicture { total: number; parts: TokenPart[]; context: { n: number | null; pct: number | null }; known: boolean }

/** The four kinds of tokens the total is made of, and the context now. `known`: the Helper said the parts (newer Helper). */
export function tokenParts(spent: SpentParts | null, ctx: { contextTokens?: number; contextPct?: number }): TokenPicture {
  const total = spent?.total ?? 0, out = spent?.out ?? 0;
  const known = typeof spent?.in === "number" || typeof spent?.cacheRead === "number" || typeof spent?.cacheMade === "number";
  const parts: TokenPart[] = known
    ? [
        { key: "input", words: "Input (new words read)", n: spent!.in ?? 0, colour: "#7fd6ff" },
        { key: "cacheMade", words: "Cache written", n: spent!.cacheMade ?? 0, colour: "#c79bff" },
        { key: "cacheRead", words: "Cache read (re-read)", n: spent!.cacheRead ?? 0, colour: "#5f7ea8" },
        { key: "output", words: "Output (it wrote)", n: out, colour: "#3dffae" },
      ]
    : [
        { key: "input", words: "Input and cache (read)", n: Math.max(0, total - out), colour: "#7fd6ff" },
        { key: "output", words: "Output (it wrote)", n: out, colour: "#3dffae" },
      ];
  const pct = typeof ctx.contextPct === "number" ? Math.round(ctx.contextPct) : null;
  return { total, parts, context: { n: typeof ctx.contextTokens === "number" ? ctx.contextTokens : null, pct }, known };
}

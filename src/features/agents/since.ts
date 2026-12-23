/**
 * ⚡ ROWSONLY: a read asked for every few seconds that is nearly always the same (the usage list, 609 KB; the group chat,
 * 88 KB). The page says which answer it holds (`?have=`), and the Helper answers `{"same":true}` while that still stands.
 * A Helper from before this ignores the question and sends no tag, so it is read whole every time, as before.
 */
export type Since = { tag: string };
/** The longest one read may stay on its way before it is given up. */
export const READ_WAIT_MS = 15_000;
export const sinceStart = (): Since => ({ tag: "" });
/** The answer, "same" when the one already held still stands, or null when there was none. */
export async function readSince<T extends object>(url: string, held: Since, init: RequestInit = {}): Promise<T | "same" | null> {
  const signal = init.signal ?? AbortSignal.timeout(READ_WAIT_MS);
  const r = await fetch(`${url}?have=${held.tag || "new"}`, { cache: "no-store", ...init, signal });
  if (!r.ok) return null;
  const j = (await r.json()) as (T & { same?: unknown; tag?: unknown }) | null;
  /* An answer that is not an object of fields (words, a bare list) holds nothing to read. */
  if (!j || typeof j !== "object" || Array.isArray(j)) return null;
  /* Given up while it was read: nobody takes this answer, so its tag is not held either. */
  if (signal.aborted) return null;
  if (j.same === true) return "same";
  held.tag = typeof j.tag === "string" ? j.tag : "";
  return j;
}

/** The wait before the next read: its own pace while it is answered, twice as long after each miss in a row, up to `max`. */
export const backoffMs = (every: number, misses: number, max = 60_000): number => Math.max(every, Math.min(max, every * 2 ** Math.min(misses, 16)));

const asleep = new Set<() => void>();
/** The Helper is back (feed.ts saw it answer): every read that had slowed down asks now, at its own pace again. */
export const wakeHelperPolls = (): void => { for (const go of [...asleep]) go(); };

/**
 * 🧯 C123: one repeated read of the Helper, for as long as something shows it. Never two on their way at once (an interval
 * went on asking while the PC was silent, so 16 reads hung at a time), none while the tab is hidden, slower after each miss,
 * and the returned stop drops the one on its way. `read` answers false (or throws) for a miss. `signal` ends on the stop
 * and after `wait`; a read that ended by it changes nothing on the page.
 */
export function pollHelper(read: (signal: AbortSignal) => Promise<unknown>, { every, max = 60_000, wait = READ_WAIT_MS }: { every: number | (() => number); max?: number; wait?: number }): () => void {
  let live = true, misses = 0, flying: AbortController | null = null, timer: ReturnType<typeof setTimeout> | null = null;
  const hidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";
  const plan = () => { if (live) timer = setTimeout(() => void go(), backoffMs(typeof every === "function" ? every() : every, misses, max)); };
  const go = async () => {
    if (!live || flying) return;
    if (timer) { clearTimeout(timer); timer = null; }
    if (hidden()) return plan();
    const mine = (flying = new AbortController()), late = setTimeout(() => mine.abort(), wait);
    let ok = false;
    try { ok = (await read(mine.signal)) !== false; } catch { /* a miss */ }
    clearTimeout(late); flying = null;
    misses = ok ? 0 : misses + 1;
    plan();
  };
  const wake = () => { misses = 0; void go(); };
  const shown = () => { if (!hidden()) void go(); };
  asleep.add(wake);
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", shown);
  void go();
  return () => {
    live = false;
    asleep.delete(wake);
    if (typeof document !== "undefined") document.removeEventListener("visibilitychange", shown);
    if (timer) clearTimeout(timer);
    flying?.abort();
  };
}

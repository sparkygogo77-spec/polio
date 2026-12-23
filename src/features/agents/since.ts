/**
 * ⚡ ROWSONLY: a read asked for every few seconds that is nearly always the same (the usage list, 609 KB; the group chat,
 * 88 KB). The page says which answer it holds (`?have=`), and the Helper answers `{"same":true}` while that still stands.
 * A Helper from before this ignores the question and sends no tag, so it is read whole every time, as before.
 */
export type Since = { tag: string };
export const sinceStart = (): Since => ({ tag: "" });
/** The answer, "same" when the one already held still stands, or null when there was none. */
export async function readSince<T extends object>(url: string, held: Since, init: RequestInit = {}): Promise<T | "same" | null> {
  const r = await fetch(`${url}?have=${held.tag || "new"}`, { cache: "no-store", ...init });
  if (!r.ok) return null;
  const j = (await r.json()) as (T & { same?: unknown; tag?: unknown }) | null;
  /* An answer that is not an object of fields (words, a bare list) holds nothing to read. */
  if (!j || typeof j !== "object" || Array.isArray(j)) return null;
  if (j.same === true) return "same";
  held.tag = typeof j.tag === "string" ? j.tag : "";
  return j;
}

/**
 * 🔎 The one rule of the hub's search boxes (Add a model, Home → Projects): every word typed is somewhere in the text,
 * in any order, and a name written together or apart is the same name ("gun 1911", "gun1911", "Gun_1911").
 * Import-free: a Node test reads it.
 */
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function finds(query: string, ...texts: readonly (string | null | undefined)[]): boolean {
  const q = plain(query);
  if (!q) return true;
  const text = plain(texts.filter(Boolean).join(" ")), tight = text.replace(/ /g, "");
  return q.split(" ").every((w) => text.includes(w)) || tight.includes(q.replace(/ /g, ""));
}

/**
 * What the add list shows for a search: a model whose own name or folder matches, whole; else its takes that match, each
 * as itself (typing "deagle" finds the Desert Eagles inside Gunrefine2). At most `most` takes of one model.
 */
export function findTakes<T extends { name: string; path: string }>(query: string, own: readonly string[], takes: readonly T[], most = 8): { whole: boolean; takes: T[]; more: number } {
  if (finds(query, ...own)) return { whole: true, takes: [], more: 0 };
  const hit = takes.filter((t) => finds(query, ...own, t.name));
  return { whole: false, takes: hit.slice(0, most), more: Math.max(0, hit.length - most) };
}

/** Home → Projects: the projects that match, the ones found by their own name before the ones found by what they are. */
export function findProjects<T extends { name: string; what: string; hint: string }>(query: string, list: readonly T[]): T[] {
  if (!plain(query)) return [...list];
  const named = list.filter((p) => finds(query, p.name));
  return [...named, ...list.filter((p) => !named.includes(p) && finds(query, p.name, p.what, p.hint))];
}

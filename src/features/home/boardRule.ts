/**
 * 📑 PROPERPAGES 2: the plain rules behind `boardShows.ts`, with no store and no page, so `tests/screensgate-rules.mjs`
 * runs them under Node.
 */
export type LastUsed =
  | { kind: "page"; path: string }
  | { kind: "model"; id: string; name: string; url?: string; project?: { id: string; name: string; colour: string }; ext?: "blend" | "glb" };

/** Nothing but the board could be in front. */
export const isWorkspaceFree = (w: { home: boolean; who: string | null; columns: number; pages: boolean }): boolean => !w.home && w.who === null && w.columns === 0 && !w.pages;

/** Opening this build puts J on its board even while it is empty: a website, or an Interface made since `known` was read. */
export const staysEmpty = (id: string | null, kind: string, known: ReadonlySet<string>): boolean => !!id && (kind === "site" || (kind === "interface" && !known.has(id)));

/** The sandbox used last: the newest kept scene that still names its model's address. */
export function newestSandbox<T extends { at: number; main: string }>(list: readonly T[]): T | null {
  return list.filter((s) => /^https?:/.test(s.main)).reduce<T | null>((a, s) => (!a || s.at > a.at ? s : a), null);
}

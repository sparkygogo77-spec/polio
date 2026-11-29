/**
 * 💬 CARDLINE item 2 (J, 29 Nov 2026: "this little folder button doesnt do anything but it should open in the panel that
 * direct folder its making things FOR which are the projects here"): which project a chat makes things for.
 *
 * How it is found, in order:
 *  1. a project whose name shares a word (4+ letters) with the chat's area, title or job words, e.g. "LanternLive
 *     movement" → the Lanterns model project, a Builder project named "Shop" → a chat whose area says shop;
 *  2. a modelling chat (kit modelling-lane, or area/title about Blender, models, Lantern) → the first model project;
 *  3. otherwise none: the panel opens on every project, so J picks.
 * The folders are the C-Panel's Files folders (`projectFolders`), so the press lands in the same place his blue folder does.
 */
export type ChatHints = { kit?: string; area?: string; title?: string; job?: string; lane?: string };
export type ProjectFolder = { id: string; name: string; kind: "models" | "builds" };

const MODELLING = /\b(blender|model|models|modelling|modeling|lantern\w*|webswing|swing|construct\w*|animation\w*)\b/i;
/** Words too common to tie a chat to a project. */
const COMMON = new Set(["builder", "polio", "pleo", "chat", "chats", "panel", "lane", "work", "with", "from", "into", "the", "and", "files", "file", "project", "projects", "sites", "interfaces", "buttons", "models", "model"]);

const wordsOf = (s: string) => (s.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((w) => !COMMON.has(w));
/** "lanterns" and "lanternlive" share "lantern": two words match when one starts the other (4+ letters). */
const near = (a: string, b: string) => a.startsWith(b) || b.startsWith(a) || (a.length >= 6 && b.length >= 6 && a.slice(0, 6) === b.slice(0, 6));

export function projectFor(chat: ChatHints, folders: readonly ProjectFolder[]): string | null {
  const said = wordsOf([chat.area, chat.title, chat.job, chat.lane].filter(Boolean).join(" "));
  let best: { id: string; score: number } | null = null;
  for (const f of folders) {
    if (f.id.startsWith("kind:")) continue; /* the loose-builds shelves are not a project */
    const score = wordsOf(f.name).filter((w) => said.some((s) => near(s, w))).length;
    if (score && (!best || score > best.score)) best = { id: f.id, score };
  }
  if (best) return best.id;
  const modelling = /modelling/.test(chat.kit ?? "") || MODELLING.test([chat.area, chat.title].filter(Boolean).join(" "));
  if (modelling) return folders.find((f) => f.kind === "models")?.id ?? null;
  return null;
}

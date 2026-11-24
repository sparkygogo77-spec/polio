/**
 * 🏷️ KINDS (J, 22 Nov: "categorize the helper install as a script … this is how we should be categorizing work and
 * installs … the builder recognizing the type of program maybe or the agent identifying it").
 *
 * Every finished thing a chat makes (a `products[]` entry on its row, a file on its Download list) has a kind. The
 * chat that made it says so (`kind`, and `ways`: every way it can be run or installed, each a label and the exact
 * line or action); when it didn't, the Builder reads the file type. Pure: no React, no store, so node tests and
 * `lanes.ts` load it directly.
 */

export const KINDS = ["script", "installer", "page", "picture", "folder", "guide", "model", "data"] as const;
export type Kind = (typeof KINDS)[number];
/** Not a kind: nothing said and no file to read. Shown plainly as not sorted, never guessed. */
export type KindOrNone = Kind | "unsorted";

export const KIND_WORDS: Record<KindOrNone, { one: string; many: string; says: string }> = {
  script: { one: "Script", many: "Scripts", says: "a file of commands you run" },
  installer: { one: "Installer program", many: "Installer programs", says: "a program that installs something" },
  page: { one: "Page", many: "Pages", says: "a page you open in a browser" },
  picture: { one: "Picture", many: "Pictures", says: "an image" },
  folder: { one: "Folder", many: "Folders", says: "a folder or a zip of files" },
  guide: { one: "Guide", many: "Guides", says: "words to read" },
  model: { one: "Model", many: "Models", says: "a 3D model" },
  data: { one: "Data", many: "Data", says: "a file of values" },
  unsorted: { one: "Not sorted yet", many: "Not sorted yet", says: "the chat named no kind and there is no file to read" },
};

/** What chats have written for a kind, and the Download list's older words (`installer`, `zip`, `model`, `file`). */
const SAID: Record<string, Kind> = {
  script: "script", installer: "installer", "installer program": "installer", program: "installer", page: "page", picture: "picture", image: "picture",
  folder: "folder", zip: "folder", guide: "guide", doc: "guide", model: "model", "3d": "model", data: "data",
};
const BY_TYPE: [RegExp, Kind][] = [
  [/\.(cmd|bat|ps1|mjs|cjs|js|ts|sh|py)$/i, "script"],
  [/\.(exe|msi)$/i, "installer"],
  [/\.html?$/i, "page"],
  [/\.(png|jpe?g|gif|webp|svg)$/i, "picture"],
  [/\.(md|txt|pdf)$/i, "guide"],
  [/\.(glb|gltf|blend|fbx|obj)$/i, "model"],
  [/\.(json|csv|ya?ml)$/i, "data"],
  [/\.zip$/i, "folder"],
];

/** The kind a file type says: its extension; a path with none is a folder; a type not known is data. */
export function kindOfPath(path: string): Kind {
  const name = path.replace(/[?#].*$/, "").replace(/[\\/]+$/, "").split(/[\\/]/).pop() ?? "";
  for (const [re, k] of BY_TYPE) if (re.test(name)) return k;
  return /\.[a-z0-9]{1,8}$/i.test(name) ? "data" : "folder";
}

/**
 * A thing's kind: what its chat said, else what its file type says, else not sorted. `file` (the Download list's
 * word for "no kind given") counts as nothing said. A said kind wins over the file type: the Helper's installer is
 * a `.cmd` and a script because J said so, and a chat may call an `.html` a guide.
 */
export function kindOf(thing: { kind?: unknown; path?: unknown }): KindOrNone {
  const said = typeof thing.kind === "string" ? SAID[thing.kind.trim().toLowerCase()] : undefined;
  if (said) return said;
  const path = typeof thing.path === "string" ? thing.path.trim() : "";
  return path ? kindOfPath(path) : "unsorted";
}

/** One way to run or install a thing: what J reads, and the exact line to paste or action to take. */
export interface Way { label: string; line: string }
const MAX_WAYS = 12, MAX_LABEL = 120, MAX_LINE = 2000;
export function readWays(raw: unknown): Way[] {
  if (!Array.isArray(raw)) return [];
  const out: Way[] = [];
  for (const w of raw as unknown[]) {
    if (out.length >= MAX_WAYS) break;
    if (typeof w === "string" && w.trim()) { out.push({ label: w.trim().slice(0, MAX_LABEL), line: "" }); continue; }
    if (!w || typeof w !== "object") continue;
    const x = w as Record<string, unknown>;
    const label = typeof x.label === "string" ? x.label.trim().slice(0, MAX_LABEL) : "";
    const line = typeof x.line === "string" ? x.line.trim().slice(0, MAX_LINE) : typeof x.action === "string" ? x.action.trim().slice(0, MAX_LINE) : "";
    if (label || line) out.push({ label: label || line, line: label ? line : "" });
  }
  return out;
}

/** What a row's entry carries about its kind, for `readProducts` and `readFiles` to spread on: only what was written. */
export function kindFields(x: Record<string, unknown>): { kind?: string; path?: string; ways?: Way[] } {
  const ways = readWays(x.ways);
  return {
    ...(typeof x.kind === "string" && x.kind.trim() ? { kind: x.kind.trim() } : {}),
    ...(typeof x.path === "string" && x.path.trim() ? { path: x.path.trim() } : {}),
    ...(ways.length ? { ways } : {}),
  };
}

/** One finished thing, from a chat's products or its Download list. */
export interface Made { id: string; name: string; kind: KindOrNone; ways: Way[]; from: "product" | "file"; chat: string; badge: string; path: string; at: string }

interface ChatLike {
  id: string; name?: string; code?: string; emoji?: string; runBy?: string; lastSeen?: string;
  products?: { code: string; emoji: string; title: string; at: string; kind?: string; path?: string; ways?: Way[] }[];
  files?: { path: string; label: string; kind: string; version: number | null; ways?: Way[] }[];
}
interface FeedLike { coordinators?: { chats?: ChatLike[] }[] }

/**
 * Everything the chats under a coordinator made (every chat's when `coord` is null): each product, and each file by
 * its label (the newest version). Newest first.
 */
export function madeBy(feed: FeedLike | null, coord: { id: string } | null): Made[] {
  const out: Made[] = [];
  for (const c of feed?.coordinators ?? []) for (const x of c.chats ?? []) {
    if (coord && x.runBy !== coord.id && x.id !== coord.id) continue;
    const badge = `${x.emoji ?? ""} ${(x.code ?? "").toUpperCase()}`.trim();
    (x.products ?? []).forEach((p, i) => out.push({
      id: `${x.id}:p${i}`, name: p.title || p.code, kind: kindOf(p), ways: p.ways ?? [], from: "product", chat: x.id,
      badge: `${p.emoji} ${p.code.toUpperCase()}`.trim() || badge, path: p.path ?? "", at: p.at,
    }));
    const newest = new Map<string, NonNullable<ChatLike["files"]>[number]>();
    for (const f of x.files ?? []) { const had = newest.get(f.label); if (!had || (f.version ?? 0) >= (had.version ?? 0)) newest.set(f.label, f); }
    for (const f of newest.values()) out.push({ id: `${x.id}:f:${f.path}`, name: f.label, kind: kindOf(f), ways: f.ways ?? [], from: "file", chat: x.id, badge, path: f.path, at: x.lastSeen ?? "" });
  }
  return out.sort((a, b) => (b.at || "").localeCompare(a.at || ""));
}

/** How many of each kind, in the list's own order, kinds with none left out; not sorted last. */
export function countKinds(things: readonly { kind: KindOrNone }[]): { kind: KindOrNone; count: number }[] {
  return ([...KINDS, "unsorted"] as KindOrNone[]).map((kind) => ({ kind, count: things.filter((t) => t.kind === kind).length })).filter((k) => k.count > 0);
}

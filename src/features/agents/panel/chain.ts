/**
 * 🖥 CPANEL7 (J, 7 Dec 01:50 Mark up: "the lines i drew should be how status lines should go when it is because of a
 * result of the previous one, like reading into testing running then editing a file shows a train of thought … within
 * like the lines i drew like its a sub file … file links and names … condensed … little icons … at the end"): status
 * lines as CHAINS.
 *
 * The Helper's feed has no cause field, so the chain is built from what is there: the order, each step's tool kind, the
 * file it names and the helper it started (the spec for the fields a Helper lane should add is
 * `handovers/open/cpanel7-helper-spec.md`). A step is drawn under the one that led to it:
 *   read -> edit of what it read (a child) -> test / build / run of that edit (a child of the edit);
 *   a test that fails and sends it back to read -> that read (a child of the test);
 *   a helper or a server it started -> a child of the step that started it;
 *   a message, a line of J's, a question, a merge, a picture, "done" or a long quiet gap ends a chain; the next step starts a new one.
 * At the end of a chain, what changed in it is counted by kind: documents, models, animations, interfaces.
 *
 * Import-free (types only), so node runs it in `tests/cpanel7c.mjs`.
 */
import type { FeedLine } from "./oneFeed.ts";

export const MAX_DEPTH = 3;
/** Quiet this long between two steps ends a chain. */
export const GAP_MS = 10 * 60_000;
const BOUNDARY = new Set(["message", "you", "ask", "merge", "picture", "done", "helperDone"]);

const FILE = /([A-Za-z0-9_.\-/\\]+\.(?:tsx?|mjs|cjs|js|json|md|css|html|py|ps1|glb|gltf|blend|png|webp|jpe?g|svg|txt|log|anim))\b/;
/** The file a line names, as written (null when it names none). */
export function fileIn(words: string): string | null { return FILE.exec(words)?.[1] ?? null; }
/** The short name of a path: no folders. */
export const shortFile = (p: string) => p.replace(/\\/g, "/").split("/").pop() ?? p;

export type Change = "document" | "model" | "animation" | "interface";
export const CHANGE_KINDS: readonly Change[] = ["document", "model", "animation", "interface"];
/** Which kind of thing a changed file is: a model, an animation, an interface (a component or style), else a document. */
export function changeOf(path: string): Change {
  const p = path.replace(/\\/g, "/").toLowerCase();
  if (/\.(glb|gltf|blend|obj|fbx)$/.test(p)) return "model";
  if (/\.anim$|(^|[/_.-])(anim|animation|clip|clips|rig)[a-z0-9_-]*\.[a-z]+$|\/anim[a-z]*\//.test(p)) return "animation";
  if (/\.(tsx|css|html)$/.test(p)) return "interface";
  return "document";
}

export type Chained = FeedLine & {
  /** Which step it follows from: that line's key (null for the start of a chain). */
  cause: string | null;
  /** True for the last line of a chain. */
  last: boolean;
  /** The last line of a chain: what changed in it, the files by kind. */
  ends?: Record<Change, string[]>;
  /** The file it names, whole and short (for a link). */
  file?: { path: string; name: string };
};

/** Give every line its place in a chain: its depth, its cause, its file, and (on a chain's last line) what the chain changed. */
export function chainOf(lines: readonly FeedLine[]): Chained[] {
  const out: Chained[] = [];
  let chain: Chained[] = [];
  const close = () => {
    if (!chain.length) return;
    const by: Record<Change, Set<string>> = { document: new Set(), model: new Set(), animation: new Set(), interface: new Set() };
    for (const l of chain) if (l.kind === "edit" && l.file) by[changeOf(l.file.path)].add(l.file.path);
    const tail = chain[chain.length - 1]!;
    tail.last = true;
    if (CHANGE_KINDS.some((k) => by[k].size)) tail.ends = Object.fromEntries(CHANGE_KINDS.map((k) => [k, [...by[k]]])) as Record<Change, string[]>;
    chain = [];
  };
  for (const l of lines) {
    const f = fileIn(l.words) ?? fileIn(l.hover.split("\n").find((x) => x.startsWith("Where: "))?.slice(7) ?? "");
    const base: Chained = { ...l, cause: null, last: false, ...(f ? { file: { path: f, name: shortFile(f) } } : {}) };
    if (BOUNDARY.has(l.kind)) { close(); out.push({ ...base, depth: 0 as FeedLine["depth"] }); continue; }
    const prev = chain[chain.length - 1];
    if (prev && l.at - prev.at > GAP_MS) close();
    const p = chain[chain.length - 1];
    let parent: Chained | null = null;
    if (p) {
      if (l.kind === "helper" || l.kind === "server") parent = p;
      else if (l.kind === "edit") parent = p.kind === "read" || p.kind === "plan" ? p : p.kind === "edit" ? (chain.find((c) => c.key === p.cause) ?? null) : p.kind === "test" || p.kind === "build" || p.kind === "run" ? p : null;
      else if (l.kind === "test" || l.kind === "build" || l.kind === "run") parent = p.kind === "edit" ? p : p.kind === "test" || p.kind === "build" || p.kind === "run" ? (chain.find((c) => c.key === p.cause) ?? null) : null;
      else if (l.kind === "read") parent = p.kind === "test" || p.kind === "build" || p.kind === "run" ? p : null;
      else if (l.kind === "plan" || l.kind === "work" || l.kind === "lock") parent = chain.find((c) => c.key === p.cause) ?? null;
      /* a same-file edit follows the read of that file wherever it was in the chain */
      if (l.kind === "edit" && f) { const src = [...chain].reverse().find((c) => c.kind === "read" && c.file?.path === f); if (src && !parent) parent = src; }
    }
    const min = l.kind === "helper" || l.kind === "server" ? 1 : 0;
    const depth = Math.min(MAX_DEPTH, Math.max(min, parent ? parent.depth + 1 : 0)) as FeedLine["depth"];
    const row: Chained = { ...base, depth, cause: parent?.key ?? null };
    chain.push(row); out.push(row);
  }
  close();
  return out;
}

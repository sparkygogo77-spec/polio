/**
 * 🎛 STUDIO, the Live pane (J, 10 Dec: "i need to see Why an gent is debugging my browser live form the builder ... a live
 * pane option that gives me every new anything from the builder in sequential timeline feed order in the coordinator part
 * of the panel, i need to see every command ran by every chat shown there dynamically").
 * What the pane shows, from the Helper's GET /lanes/timeline (helper/server/timeline.ts). Import-free: `node tests/studio.mjs`.
 */

export type TimelineKind = "run" | "edit" | "chat" | "browser" | "say";
export type TimelineEntry = { at: number; chat: string; kind: TimelineKind; text: string };
/** One row as drawn: `why` is, for a browser step, what that chat last said it was doing (its last command or message). */
export type TimelineRow = TimelineEntry & { key: string; why: string };
export type TimelineFilter = "all" | "run" | "browser" | "edit" | "say";

export const POLL_OPEN_MS = 2_000;
export const KEEP_ROWS = 600;
/** A browser step's "why" is the chat's last command or message within this long before it. */
export const WHY_WITHIN_MS = 15 * 60_000;

const KINDS = new Set<TimelineKind>(["run", "edit", "chat", "browser", "say"]);

export function entriesOf(body: unknown): TimelineEntry[] {
  const list = body && typeof body === "object" ? (body as { entries?: unknown }).entries : null;
  const out: TimelineEntry[] = [];
  for (const x of Array.isArray(list) ? list : []) {
    if (!x || typeof x !== "object") continue;
    const r = x as Record<string, unknown>;
    if (typeof r.at !== "number" || !Number.isFinite(r.at) || typeof r.chat !== "string" || typeof r.text !== "string") continue;
    const kind = (KINDS.has(r.kind as TimelineKind) ? r.kind : "run") as TimelineKind;
    out.push({ at: r.at, chat: r.chat.slice(0, 80), kind, text: r.text.slice(0, 240) });
  }
  return out;
}

/** Adds new entries to what the pane holds: no doubles, time order, the newest KEEP_ROWS. */
export function merge(have: TimelineRow[], fresh: TimelineEntry[]): TimelineRow[] {
  const seen = new Set(have.map((r) => r.key));
  const all = [...have];
  for (const e of fresh) {
    const key = `${e.at}|${e.chat}|${e.kind}|${e.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    all.push({ ...e, key, why: "" });
  }
  all.sort((a, b) => a.at - b.at);
  const kept = all.slice(-KEEP_ROWS);
  /* A browser step says why: the same chat's last command or message before it. */
  const last = new Map<string, TimelineRow>();
  for (const r of kept) {
    if (r.kind === "browser") { const w = last.get(r.chat); r.why = w && r.at - w.at <= WHY_WITHIN_MS ? w.text : ""; }
    else if (r.kind === "run" || r.kind === "say") last.set(r.chat, r);
  }
  return kept;
}

export const shown = (rows: TimelineRow[], f: TimelineFilter): TimelineRow[] => (f === "all" ? rows : rows.filter((r) => (f === "edit" ? r.kind === "edit" || r.kind === "chat" : r.kind === f)));

/** Where the next read starts: the newest time held. */
export const afterOf = (rows: TimelineRow[]): number => rows.at(-1)?.at ?? 0;

export const clock = (ms: number) => { const d = new Date(ms); return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":"); };

export const KIND_MARK: Record<TimelineKind, string> = { run: "▶", edit: "✎", chat: "↗", browser: "🌐", say: "💬" };
export const FILTERS: { id: TimelineFilter; label: string }[] = [
  { id: "all", label: "All" }, { id: "run", label: "Commands" }, { id: "browser", label: "Browser" }, { id: "edit", label: "Edits" }, { id: "say", label: "Messages" },
];

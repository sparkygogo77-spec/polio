/**
 * 📈 GRAPHS (J, 28 Nov 2026: "a 3d x y graph that shows the peaks of coordinator chat lengths as its own trendline …
 * then … bar graphs of its chats and how many tokens those used"): what the graphs page reads, read-only.
 *
 * `handovers/usage.json` (the Stop hook refreshes it per chat, 📊 METER) gives each chat's numbers; `lanes.json` adds
 * the colour J gave a chat and the live context the hooks write on a row that usage.json has not caught yet. Only
 * names, codes, emoji, colours, times and token sums leave this PC: no transcript path, no `cli` id, no notes, no
 * "ate" breakdown, nothing shaped like a key. Both doors use it: the Builder's `/api/lanes/usage` where it runs on
 * this PC and the helper's `GET /lanes/usage` for the live Builder.
 *
 * 📈 USAGELIVE (J, 11 Dec 2026: "i want to see live how the coordinator delegates my notes into the chats in the usage
 * graph"; "i need the weekly usage difference logged for each change in %"): also J's turns and the wakes, the $, the first
 * words of each note of J's in the chat's brief, and `usage-week.json`.
 */
import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { liveNumbersOf } from "./lanes.ts";

export type UsageChat = {
  id: string; kind: "coordinator" | "lane"; n: number | null; code: string; name: string; emoji: string; colour: string;
  runBy: string | null; from: string | null; to: string | null;
  /** Context at the chat's end (tokens), as usage.json measured it. */
  contextEnd: number | null;
  /** The highest context it reached, when recorded (`contextPeak`); null when it is not. */
  contextPeak: number | null;
  compactions: number; tokens: number | null; live: boolean;
  /** 📊 USAGEVIEW4: the kit(s) its lanes.json row names ("builder-lane + drawing-loop"); "" when it is not on the list. */
  kit: string;
  /** 📊 USAGEKITS: the model its row names ("Opus 5.5"), its effort ("medium"), and when it last did a step (ISO); "" when the row has none. */
  model: string; effort: string; lastSeen: string;
  turnsJ: number; wakes: number; cost: number | null; notes: Note[];
};
export type Note = { at: string; words: string };
export type UsageRead = { ok: true; updated: string | null; chats: UsageChat[]; week: unknown; /** 🧭 FABLEPANEL: Claude's windows (handovers/usage-plan.json) and Neon's state (agents/ext/nano/usage.json). */ plan?: unknown; neon?: unknown } | { ok: false; error: string };

const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 120) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
const KEYISH = /(sk-[a-z0-9_-]{8,}|[A-Za-z0-9_-]{32,})/;
const clean = (s: string) => (KEYISH.test(s) ? "" : s);

/** A row's model and effort: "Opus 5.5 medium" is split, an `effort` field wins; the note after a bracket ("(J, 24 Nov)") is dropped. */
export function meta(row: Record<string, unknown>): { model: string; effort: string; lastSeen: string } {
  const words = clean(str(row.model)).replace(/\s*\(.*$/, "").trim();
  const m = /^(.*?)(?:\s+(low|medium|high|xhigh|max))?$/i.exec(words);
  const seen = str(row.lastSeen);
  return { model: (m?.[1] ?? words).trim(), effort: clean(str(row.effort)).toLowerCase() || (m?.[2] ?? "").toLowerCase(), lastSeen: Number.isFinite(Date.parse(seen)) ? seen : "" };
}

export const usageFilesFor = (handovers: string) => ({ usage: join(handovers, "usage.json"), lanes: join(handovers, "lanes.json") });

/** J's notes in a brief: "Mark up (2026-12-11T19:20:15.360Z):" or "Said (…):", then his words on "> " lines. The first words of each. */
export function notesOf(brief: string): Note[] {
  const out: Note[] = [];
  for (const m of brief.matchAll(/^(?:Mark up|Said) \((\d{4}-\d\d-\d\dT[\d:.]+Z)\):\s*\n((?:>.*\n?)+)/gm)) {
    const words = m[2]!.replace(/^> ?/gm, "").replace(/\[(?:picture|the Builder's part)[^\]]*\]/g, " ").replace(/\s+/g, " ").trim();
    if (words) out.push({ at: m[1]!, words: words.length > 90 ? words.slice(0, 89).trimEnd() + "…" : words });
  }
  return out;
}
/* A brief is read once for as long as it is unchanged; only chats of the last two days have theirs read. */
const briefs = new Map<string, { m: number; notes: Note[] }>();
const NOTES_MS = 2 * 86_400_000;
function briefNotes(handovers: string, brief: unknown, since: string): Note[] {
  const b = /^handovers\/(open\/[\w.-]+\.md)$/.exec(str(brief))?.[1];
  if (!b || !(Date.now() - Date.parse(since) < NOTES_MS)) return [];
  try {
    const f = join(handovers, b), m = statSync(f).mtimeMs, was = briefs.get(f);
    if (was?.m === m) return was.notes;
    const notes = notesOf(readFileSync(f, "utf8").replace(/\r\n/g, "\n")).map((n) => ({ ...n, words: n.words.split(" ").map((w) => clean(w) || "…").join(" ") }));
    briefs.set(f, { m, notes });
    return notes;
  } catch { return []; }
}

// Two large inputs are shared by all open usage views. Recheck both files on every
// read. Keep live session numbers, account readings and sanitisation per request.
const snapshots = new Map<string, { stamp: string; value: unknown }>();
function snapshot(file: string) {
  const stat = statSync(file, { bigint: true });
  const stamp = [stat.dev, stat.ino, stat.size, stat.mtimeNs, stat.ctimeNs].join("/");
  const hit = snapshots.get(file);
  if (hit?.stamp === stamp) return hit.value;
  const value: unknown = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
  if (stat.size >= 65536n) {
    if (snapshots.size >= 2 && !hit) snapshots.clear();
    snapshots.set(file, { stamp, value });
  }
  return value;
}

export function readUsage(handovers: string): UsageRead {
  const at = usageFilesFor(handovers);
  let u: { updated?: unknown; chats?: Record<string, Record<string, unknown>> };
  try { u = snapshot(at.usage) as typeof u; } catch { return { ok: false, error: "no usage.json on this PC yet" }; }
  /* lanes.json rows: a colour J picked, and the live context of a chat usage.json has not read yet. */
  const rows = new Map<string, Record<string, unknown>>();
  try {
    const l = snapshot(at.lanes) as { coordinators?: { id?: string; colour?: unknown; chats?: Record<string, unknown>[] }[] };
    for (const c of l.coordinators ?? []) {
      if (c.id) rows.set(c.id, { ...(rows.get(c.id) ?? {}), colour: c.colour, kind: "coordinator" });
      for (const x of c.chats ?? []) if (typeof x.id === "string") rows.set(x.id, { ...x, runBy: x.runBy ?? c.id });
    }
  } catch { /* no lanes.json: usage.json alone */ }
  /* 🧺 SWEEPUP: a live chat's context from the hooks' session file first; the row's copy can lag. */
  for (const [id, n] of liveNumbersOf(join(dirname(handovers), "agents", "hooks", "sessions"))) {
    const r = rows.get(id);
    if (r && n.contextTokens !== undefined) rows.set(id, { ...r, contextTokens: n.contextTokens });
  }
  const chats: UsageChat[] = [];
  const seen = new Set<string>();
  for (const c of Object.values(u.chats ?? {})) {
    const id = str(c.id);
    if (!id.startsWith("local_") && !id.startsWith("antigravity-")) continue;
    seen.add(id);
    const row = rows.get(id) ?? {};
    const t = c.tokens as { total?: unknown } | undefined;
    /* The model and effort its calls really ran win over what its row asked for. */
    const asked = meta(row), seenMeta = { ...asked, model: clean(str(c.model)) || asked.model, effort: clean(str(c.effortUsed)) || asked.effort };
    chats.push({
      id, kind: c.kind === "coordinator" ? "coordinator" : "lane", n: num(c.n), code: clean(str(c.code)), name: clean(str(c.name)), emoji: str(c.emoji).slice(0, 8),
      colour: str(row.colour) || str(c.colour), runBy: str(c.runBy) || str(row.runBy) || null, from: str(c.from) || null, to: str(c.to) || null,
      contextEnd: num(c.contextEnd), contextPeak: num(c.contextPeak), compactions: num(c.compactions) ?? 0, tokens: num(t?.total), live: false, kit: clean(str(row.kit)), ...seenMeta,
      turnsJ: num(c.jMessages) ?? 0, wakes: num((c.wakes as { total?: unknown } | undefined)?.total) ?? 0, cost: num((c.cost as { total?: unknown } | undefined)?.total), notes: briefNotes(handovers, row.brief, str(c.to)),
    });
  }
  /* A chat on lanes.json that usage.json has not read yet: its live context only (no spend measured). */
  for (const [id, r] of rows) {
    if (seen.has(id) || (!id.startsWith("local_") && !id.startsWith("antigravity-")) || num(r.contextTokens) === null) continue;
    chats.push({
      id, kind: r.kind === "coordinator" ? "coordinator" : "lane", n: num(r.num), code: clean(str(r.code)), name: clean(str(r.name)), emoji: str(r.emoji).slice(0, 8),
      colour: str(r.colour), runBy: str(r.runBy) || null, from: null, to: null, contextEnd: num(r.contextTokens), contextPeak: null, compactions: 0, tokens: null, live: true, kit: clean(str(r.kit)), ...meta(r),
      turnsJ: 0, wakes: 0, cost: null, notes: briefNotes(handovers, r.brief, str(r.lastSeen) || str(r.started)),
    });
  }
  let week: unknown = null;
  try { week = JSON.parse(readFileSync(join(handovers, "usage-week.json"), "utf8")); } catch { /* no reading of the weekly % yet */ }
  /* 🧭 FABLEPANEL (J, 16 Dec: "make sure our weekly is in the builder panel"): the coordinator's get_usage reading and Neon's state. */
  const json = (p: string): unknown => { try { return JSON.parse(readFileSync(p, "utf8").replace(/^\uFEFF/, "")); } catch { return null; } };
  const plan = json(join(handovers, "usage-plan.json")), neon = json(join(handovers, "..", "agents", "ext", "nano", "usage.json"));
  return { ok: true, updated: str(u.updated) || null, chats, week, plan, neon };
}

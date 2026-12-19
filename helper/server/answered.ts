/**
 * ❓ QFIX item 7 (J, 2 Dec ~02:05: "i picked answers for questions still here"): J's answers to picture rounds reach
 * console-presses.json (a `choose` press, a Pick `verdict`, or the "Pick: X" note an older Helper takes instead), but
 * only a coordinator writes them back onto the round's `chosen` in lanes.json, so the round kept saying "waiting for you"
 * everywhere until it did. The feed the Builder reads is the one source of truth: when it is read, J's own answer
 * presses are folded into it (never written to lanes.json):
 *
 *   a round (iterations[])    with no `chosen` yet: `chosen` = the keys J picked, in order ("A, D, C"); a several-set
 *                             round answered per set ("round/set") gets `{ set: "keys" }`;
 *   a question (decisions[])  with no `answer` yet: `answer` = the same keys;
 *   a `delete` press          the round leaves the feed; the question is `closed`.
 *
 * What a coordinator wrote always wins: an answer already there is left as it is. Plain, no imports, so Node tests it
 * (tests/qfix-answered.mjs).
 */

type Row = Record<string, unknown>;
const NOTE_PICK = /^Pick: ([A-Za-z0-9][\w-]{0,23})(?=[.,\s]|$)/;

/** The option a press answers with, or null when it is not an answer (Bad attempt, Try again, a plain note). */
export function answerOfPress(p: Row): string | null {
  if (p.kind === "choose" && typeof p.option === "string") return p.option.trim() || null;
  if (p.kind === "verdict" && p.level === "pick" && typeof p.option === "string") return p.option.trim() || null;
  if (p.kind === "note" && typeof p.text === "string") return NOTE_PICK.exec(p.text.trim())?.[1] ?? null;
  return null;
}

const empty = (c: unknown) => c == null || (typeof c === "string" && !c.trim()) || (Array.isArray(c) && !c.length) || (typeof c === "object" && !Array.isArray(c) && !Object.keys(c as object).length);
/** A key written as the option has it (J's "a" is the round's "A"). */
const keyAs = (key: string, options: unknown): string => {
  const keys = Array.isArray(options) ? options.map((o) => (o && typeof o === "object" ? (o as Row).key : null)).filter((k): k is string => typeof k === "string") : [];
  return keys.find((k) => k.toLowerCase() === key.toLowerCase()) ?? key;
};

/** J's answers by target, keys in the order he gave them, each once; and the targets he deleted. */
export function answersOf(presses: readonly unknown[]): { picks: Map<string, string[]>; deleted: Set<string> } {
  const picks = new Map<string, string[]>(), deleted = new Set<string>();
  for (const x of presses) {
    if (!x || typeof x !== "object") continue;
    const p = x as Row;
    if (typeof p.target !== "string" || !p.target) continue;
    if (p.kind === "delete") { deleted.add(p.target); continue; }
    /* 🎚 RATESEND: Take it back (verdict/draftRules.ts TOOK_BACK): what he gave before it is no answer. */
    if (p.kind === "note" && typeof p.text === "string" && p.text.startsWith("Took back:")) { for (const t of [...picks.keys()]) if (t === p.target || t.startsWith(`${p.target}/`)) picks.delete(t); continue; }
    const k = answerOfPress(p);
    if (!k) continue;
    const list = picks.get(p.target) ?? [];
    if (!list.some((y) => y.toLowerCase() === k.toLowerCase())) list.push(k);
    picks.set(p.target, list);
  }
  return { picks, deleted };
}

export interface SyncedVerdict { level: "pick" | "bad" | "again"; words: string; at: string; score?: number }
export type SyncedVerdicts = Record<string, Record<string, SyncedVerdict>>;

const RATED_LEAD = /^Rated\s+(10|[1-9])\/10(?:\s*\([^)]*\))?(?:\s*[:.-]\s*|\s*$)/i;

/**
 * Reconstructs J's latest 1–10 ratings & verdict words per (round/question, option) from console-presses.json,
 * so ratings saved on a local Builder (e.g. 127.0.0.1:39883) automatically hydrate on the online Builder
 * (polio-two.vercel.app) and vice versa through Polio Helper.
 */
export function verdictsOf(presses: readonly unknown[]): SyncedVerdicts {
  const out: SyncedVerdicts = {};
  for (const x of presses) {
    if (!x || typeof x !== "object") continue;
    const p = x as Row;
    const target = typeof p.target === "string" ? p.target.trim() : "";
    if (!target) continue;
    if (p.kind === "note" && typeof p.text === "string" && p.text.startsWith("Took back:")) {
      for (const k of Object.keys(out)) if (k === target || k.startsWith(`${target}/`)) delete out[k];
      continue;
    }
    if (p.kind !== "verdict") continue;
    const option = typeof p.option === "string" ? p.option.trim() : "";
    if (!option) continue;
    const rawText = typeof p.text === "string" ? p.text.trim() : "";
    const lead = RATED_LEAD.exec(rawText);
    const numScore = typeof p.score === "number" && Number.isInteger(p.score) && p.score >= 1 && p.score <= 10
      ? p.score
      : lead ? Number(lead[1]) : undefined;
    const level: "pick" | "bad" | "again" =
      p.level === "pick" || p.level === "bad" || p.level === "again"
        ? p.level
        : numScore != null && numScore <= 4 ? "bad" : "again";
    const words = (lead ? rawText.slice(lead[0].length) : rawText).trim();
    const at = typeof p.at === "string" ? p.at : "";
    const mine = (out[target] ??= {});
    const prev = mine[option];
    const score = numScore ?? (level === "pick" ? prev?.score : undefined);
    if (level === "pick" && p.several !== true) {
      for (const [k, v] of Object.entries(mine)) {
        if (k !== option && v.level === "pick") {
          if (v.score != null) mine[k] = { ...v, level: v.score <= 4 ? "bad" : "again" };
          else delete mine[k];
        }
      }
    }
    mine[option] = { level, words, at, ...(score != null ? { score } : {}) };
  }
  return out;
}

/** The feed with J's answer presses folded in (a new object; the feed passed in is not changed). */
export function foldAnswers<F>(feed: F, presses: readonly unknown[]): F {
  if (!feed || typeof feed !== "object" || !presses.length) return feed;
  const f = feed as Row;
  const { picks, deleted } = answersOf(presses);
  if (!picks.size && !deleted.size) return feed;
  const out: Row = { ...f };
  if (Array.isArray(f.iterations)) {
    out.iterations = (f.iterations as unknown[]).filter((r) => !(r && typeof r === "object" && deleted.has((r as Row).id as string))).map((r) => {
      if (!r || typeof r !== "object") return r;
      const row = r as Row, id = row.id as string;
      const whole = picks.get(id);
      if (whole && empty(row.chosen)) return { ...row, chosen: whole.map((k) => keyAs(k, row.options)).join(", "), chosenBy: "J" };
      /* several sets, answered one set at a time ("round/set") */
      const perSet = [...picks.entries()].filter(([t]) => t.startsWith(`${id}/`));
      if (!perSet.length || (!empty(row.chosen) && (typeof row.chosen !== "object" || Array.isArray(row.chosen)))) return row;
      const was = (empty(row.chosen) ? {} : row.chosen) as Row;
      const add = Object.fromEntries(perSet.map(([t, keys]) => [t.slice(id.length + 1), keys.map((k) => keyAs(k, row.options)).join(", ")]).filter(([s]) => empty(was[s as string])));
      return Object.keys(add).length ? { ...row, chosen: { ...was, ...add }, chosenBy: "J" } : row;
    });
  }
  if (Array.isArray(f.decisions)) {
    out.decisions = (f.decisions as unknown[]).map((d) => {
      if (!d || typeof d !== "object") return d;
      const row = d as Row, id = row.id as string;
      if (deleted.has(id) && !row.closed) return { ...row, closed: true };
      const keys = picks.get(id);
      if (keys && empty(row.answer)) return { ...row, answer: keys.map((k) => keyAs(k, row.options)).join(", "), answeredBy: "J" };
      return row;
    });
  }
  return out as F;
}

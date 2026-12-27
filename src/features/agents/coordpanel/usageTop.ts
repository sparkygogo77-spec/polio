/**
 * 🧭 FABLEPANEL item 6 (J, 16 Dec 2026: "you should have realized neon is out of usage right now, make sure our weekly is in
 * the builder panel"): what the top of the coordinator chat says about usage, pure so tests read it with no page.
 * Claude's windows come from `handovers/usage-plan.json` (the coordinator writes it from get_usage each turn), Neon's
 * state from `agents/ext/nano/usage.json`; both through the Helper's GET /lanes/usage (`plan`, `neon`).
 */
export interface Win { label: string; short: string; pct: number; resets: string; hot: boolean }
export interface UsageTop { wins: Win[]; neon: { out: boolean; words: string; why: string } | null; age: string; stale: boolean }

/** Red from here. */
export const HOT_PCT = 90;
/** A reading older than this is said to be old. */
export const STALE_MIN = 60;

const shortOf = (label: string) => (/5.?hour/i.test(label) ? "5h" : /fable/i.test(label) ? "Fable" : /week/i.test(label) ? "Week" : label);

/** "in 3 h 52 min", "Sat 22:00". */
export function resetWords(iso: string, now: number): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const m = Math.round((t - now) / 60_000);
  if (m <= 0) return "now";
  if (m < 60) return `in ${m} min`;
  if (m < 24 * 60) return `in ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
  const d = new Date(t);
  return `${d.toLocaleDateString("en-GB", { weekday: "short" })} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function ageWords(iso: string | null | undefined, now: number): string {
  const t = Date.parse(iso ?? "");
  if (!Number.isFinite(t)) return "";
  const m = Math.max(0, Math.round((now - t) / 60_000));
  return m < 1 ? "read just now" : m < 120 ? `read ${m} min ago` : `read ${Math.round(m / 60)} h ago`;
}

export function usageTop(plan: unknown, neon: unknown, now: number): UsageTop | null {
  const p = plan as { at?: string; windows?: { label?: string; pct?: number; resetsAt?: string }[] } | null;
  const n = neon as { state?: string; until?: string | null; why?: string; checkedAt?: string } | null;
  const wins: Win[] = (Array.isArray(p?.windows) ? p.windows : []).filter((w) => Number.isFinite(w?.pct) && typeof w?.label === "string" && w.label).map((w) => ({ label: w.label!, short: shortOf(w.label!), pct: Math.round(w.pct!), resets: resetWords(w.resetsAt ?? "", now), hot: w.pct! >= HOT_PCT }));
  const ne = n && (n.state === "out" || n.state === "ok")
    ? { out: n.state === "out", words: n.state === "ok" ? "Neon working" : n.until ? `Neon out until ${resetWords(n.until, now).replace(/^in /, "")}` : "Neon out of usage", why: typeof n.why === "string" ? n.why : "" }
    : null;
  if (!wins.length && !ne) return null;
  const t = Date.parse(p?.at ?? "");
  return { wins, neon: ne, age: ageWords(p?.at, now), stale: Number.isFinite(t) && now - t > STALE_MIN * 60_000 };
}

/** Preserve the original window/reset line even when no model exposes a quota. */
/** The strip's one line of models: what each used in the past hour, the most first; the ones that used nothing are left out. */
export function hourWords(rows: readonly { name: string; total: number }[], say: (n: number) => string): string {
  const used = rows.filter(r => r.total > 0).sort((a, b) => b.total - a.total);
  return used.length ? "Past hour: " + used.map(r => r.name + " " + say(r.total)).join(" · ") : "Nothing used in the past hour";
}

export function compactModels(rows: ReturnType<typeof import("../cpages/modelUsage").aggregateUsage>["rows"]) {
  return rows.filter(r => r.total || r.active || r.idle || r.returned || (r.weekly !== null && r.key !== "high"));
}

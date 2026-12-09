/**
 * 📊 USAGEKITS (J, 6 Dec 2026: "the usage page needs to include the model information and uptime of each chat and kits it
 * uses"): the words a Usage row says about one chat besides its tokens. Pure, so tests/usagekits.mjs reads them.
 */
import { uptimeWords } from "./cost.ts";

/** "Opus 5.5 · medium", "Sonnet 5.5"; "model not recorded" when the row names none. */
export function modelWords(model?: string, effort?: string): string {
  const m = (model ?? "").trim(), e = (effort ?? "").trim();
  if (!m) return "model not recorded";
  return e ? `${m} · ${e}` : m;
}

/** Time since the chat's last step: "3 min ago", "2 h 5 ago"; "—" when the row has none. */
export function sinceWords(lastSeen: string | undefined, now = Date.now()): string {
  const t = Date.parse(lastSeen ?? "");
  if (!Number.isFinite(t)) return "—";
  const ms = Math.max(0, now - t);
  return ms < 60_000 ? "just now" : `${uptimeWords(ms)} ago`;
}

/**
 * 🦖 MODELGRID job 4 (J, 8 Dec 2026 17:50: "we should have the models very easily of every chat used?"): each stack says
 * which models its chats ran, in one line under its name, and each chat's model is a tinted chip by family.
 */
export function modelsUsed(bars: readonly { model?: string }[]): { model: string; n: number }[] {
  const count = new Map<string, number>();
  for (const b of bars) { const m = (b.model ?? "").trim(); if (m) count.set(m, (count.get(m) ?? 0) + 1); }
  return [...count].map(([model, n]) => ({ model, n })).sort((p, q) => q.n - p.n || p.model.localeCompare(q.model));
}
/** "Opus 5.5 ×6 · Sonnet 5.5 ×2 · 3 not recorded"; "" when there are no chats. */
export function modelsLine(bars: readonly { model?: string }[]): string {
  const used = modelsUsed(bars), none = bars.filter((b) => !(b.model ?? "").trim()).length;
  const parts = used.map((u) => (u.n > 1 ? `${u.model} ×${u.n}` : u.model));
  if (none) parts.push(`${none} not recorded`);
  return parts.join(" · ");
}
/** A model family's tint: Opus violet, Sonnet blue, Haiku green, Fable amber; grey when unknown. */
export function modelTint(model?: string): string {
  const m = (model ?? "").toLowerCase();
  return m.includes("opus") ? "#c59bff" : m.includes("sonnet") ? "#7fc8ff" : m.includes("haiku") ? "#86f0a8" : m.includes("fable") ? "#ffc56b" : "#8a93a6";
}

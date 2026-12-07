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

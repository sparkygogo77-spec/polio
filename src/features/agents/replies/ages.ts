/** 💬 COORDCHAT: "now", "12m", "3h", "2d": how long ago, as short as a chat pane says it; "" when unknown. */
export function ageWords(at: number, now = Date.now()): string {
  if (!Number.isFinite(at) || at <= 0) return "";
  const m = Math.max(0, Math.floor((now - at) / 60_000));
  return m < 1 ? "now" : m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`;
}

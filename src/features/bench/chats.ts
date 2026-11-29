/**
 * 📊 BENCH2 (J, 26 Nov 2026: "claude chat process usage with every chat being an associated chat color and icon showing
 * and the middle being the % of my CPU or ram or whatever is most intensive at the time and the amount under it"):
 * the second ring. One segment per Claude chat program (everything under it summed by the Helper), in that chat's state
 * colour with its emoji; programs no chat owns are one grey "other Claude" segment.
 *
 * The middle names whichever of CPU or RAM the chats use more of, as a share of the whole PC, with the amount under it;
 * the segments are sized by that same measure, so the ring and its middle always speak of one thing.
 *
 * Pure: no DOM, no React. `tests/bench.mjs` reads this file as it is.
 */

/** One chat program as the Helper's `GET /bench` sums it: chat null is "other Claude". */
export type PcChat = { chat: string | null; name: string; count: number; cpu: number | null; memBytes: number; gpu: number | null };
/** A chat as the Builder knows it from the lanes board: its badge and its state colour. */
export type ChatWho = { emoji: string; code: string; colour: string };

export type ChatSeg = { id: string; emoji: string; code: string; colour: string; cpu: number | null; memBytes: number; gpu: number | null; count: number; /** Its part of the ring, 0–100; all add to 100. */ pct: number; other: boolean };
export type ChatMiddle = { kind: "CPU" | "RAM"; pct: number; amount: string };
export type ChatRing = { segs: ChatSeg[]; middle: ChatMiddle | null };

export const OTHER_COLOUR = "#8b8b96";
/** A chat program the lanes board doesn't know yet: a working chat's blue. */
export const UNKNOWN_COLOUR = "#35c8ff";
const GB = 2 ** 30, MB = 2 ** 20;
const bytes = (n: number) => (n >= GB ? `${(n / GB).toFixed(1)} GB` : `${Math.round(n / MB)} MB`);

const SHADES = [-0.28, 0.32, -0.45, 0.5];
/** #rrggbb a step toward black (u < 0) or white (u > 0). */
export function shade(hex: string, u: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const v = parseInt(m[1]!, 16), to = u < 0 ? 0 : 255, k = Math.abs(u);
  const c = [v >> 16, (v >> 8) & 255, v & 255].map((x) => Math.round(x + (to - x) * k));
  return `#${c.map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

/** "📊 BENCH2: A ring of …" → 📊 and BENCH2, when the board has no row for it yet. */
export function badgeFromName(name: string): { emoji: string; code: string } {
  const m = /^\s*([\p{Extended_Pictographic}‍️]+)?\s*([A-Z][A-Z0-9]{1,15})\b/u.exec(name);
  return { emoji: m?.[1] ?? "", code: m?.[2] ?? (name.trim().split(/[\s:]+/)[0] ?? "").slice(0, 14) };
}

export function chatRing(chats: PcChat[], cores: number, memTotal: number, who: (chat: string) => ChatWho | null): ChatRing {
  if (!chats.length) return { segs: [], middle: null };
  const cpuAll = chats.reduce((n, c) => n + (c.cpu ?? 0), 0);
  const memAll = chats.reduce((n, c) => n + c.memBytes, 0);
  const haveCpu = chats.some((c) => c.cpu !== null);
  const ramPct = memTotal > 0 ? (memAll / memTotal) * 100 : 0;
  const kind: "CPU" | "RAM" = haveCpu && cpuAll > ramPct ? "CPU" : "RAM";
  const of = (c: PcChat) => (kind === "CPU" ? c.cpu ?? 0 : c.memBytes);
  const all = chats.reduce((n, c) => n + of(c), 0);
  const segs: ChatSeg[] = chats.map((c, i) => {
    const w = c.chat ? who(c.chat) : null;
    const b = c.chat ? (w ?? { ...badgeFromName(c.name), colour: UNKNOWN_COLOUR }) : { emoji: "", code: "other Claude", colour: OTHER_COLOUR };
    return { id: c.chat ?? `other-${i}`, emoji: b.emoji, code: b.code, colour: b.colour, cpu: c.cpu, memBytes: c.memBytes, gpu: c.gpu, count: c.count, pct: all > 0 ? (of(c) / all) * 100 : 100 / chats.length, other: !c.chat };
  });
  /* The biggest first round the ring (clockwise from the top); other Claude always last. */
  segs.sort((a, b) => (a.other !== b.other ? (a.other ? 1 : -1) : b.pct - a.pct));
  /* Chats in the same state share a colour; each next one is a step lighter or darker so neighbours stay apart. */
  const seen = new Map<string, number>();
  for (const s of segs) {
    if (s.other) continue;
    const n = seen.get(s.colour) ?? 0;
    seen.set(s.colour, n + 1);
    if (n) s.colour = shade(s.colour, SHADES[(n - 1) % SHADES.length]!);
  }
  const middle: ChatMiddle = kind === "CPU"
    ? { kind, pct: Math.min(100, cpuAll), amount: `${((cpuAll / 100) * Math.max(1, cores)).toFixed(1)} of ${cores} cores` }
    : { kind, pct: Math.min(100, ramPct), amount: bytes(memAll) };
  return { segs, middle };
}

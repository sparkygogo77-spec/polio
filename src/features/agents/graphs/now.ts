/**
 * 📈 USAGEVIEW (J, 29 Nov 2026: "a more concurrent one that shows all the sub chats under the cooridnator mark as bars on
 * the exact same graph with color coordinated chats and the bars from front to back smallest to largest with ofcourse
 * the latest stack being the active coordinators … the information from "running on this pc" on the graph for the
 * respective chats … the skills trees and on hover itll show what chats use it and they will already be marked with
 * the skill icons each").
 *
 * Pure, so tests/usageview.mjs reads it without a page. One stack per coordinator (oldest left, newest right: the
 * newest stack is the live coordinators'), each stack its chats as bars on one shared token scale, ordered front to
 * back from smallest to largest so no small bar hides behind a big one. A chat with a program on this PC carries that
 * program's line (state, memory, when it stops); every bar carries its kit ids.
 */
import { chatLabel, colourOfChat, coordLabel, type UsageChat } from "./model.ts";

/** What "Running on this PC" knows about one chat program (running.ts's RunChat, the parts the bar shows). */
export type RunInfo = { status: string; idleMin: number; mb: number; stopsAt: number | null; running: string[] };
export type NowBar = { id: string; label: string; emoji: string; colour: string; tokens: number; measured: boolean; kits: string[]; run: RunInfo | null; uptime: number | null; model: string; effort: string; lastSeen: string };
export type NowStack = { id: string; label: string; emoji: string; colour: string; live: boolean; tokens: number; bars: NowBar[] };

/** How many coordinators the graph holds at most: the newest ones (the live ones are always among them). */
export const STACKS_MAX = 6;

/**
 * Stacks oldest to newest; inside each, bars smallest (front) to largest (back). A coordinator's own chat is a bar in
 * its stack too. Chats not read for tokens yet stand at 0 (`measured: false`) so a running one still shows.
 */
export function nowStacks(chats: UsageChat[], o: { kits?: (id: string, coordinator: boolean) => string[]; run?: Map<string, RunInfo>; max?: number; uptime?: (id: string) => number | null } = {}): NowStack[] {
  const kits = o.kits ?? (() => []), run = o.run ?? new Map<string, RunInfo>(), uptime = o.uptime ?? (() => null);
  const at = (c: UsageChat) => Date.parse(c.from ?? "") || 0;
  const coords = chats.filter((c) => c.kind === "coordinator").sort((p, q) => at(p) - at(q));
  const bar = (c: UsageChat): NowBar => ({
    id: c.id, label: c.kind === "coordinator" ? coordLabel(c) : chatLabel(c), emoji: c.emoji, colour: colourOfChat(c),
    tokens: c.tokens ?? 0, measured: c.tokens !== null, kits: kits(c.id, c.kind === "coordinator"), run: run.get(c.id) ?? null, uptime: uptime(c.id), model: c.model ?? "", effort: c.effort ?? "", lastSeen: c.lastSeen ?? "",
  });
  const stacks = coords.map((k): NowStack => {
    const bars = [k, ...chats.filter((c) => c.kind === "lane" && c.runBy === k.id)].map(bar).sort((p, q) => p.tokens - q.tokens);
    const live = k.live || bars.some((b) => b.run !== null);
    return { id: k.id, label: coordLabel(k), emoji: k.emoji, colour: colourOfChat(k), live, tokens: bars.reduce((s, b) => s + b.tokens, 0), bars };
  });
  const max = o.max ?? STACKS_MAX;
  /* The newest `max`, but never drop a live one for an older dead one. */
  const keep = new Set(stacks.slice(-max).map((s) => s.id));
  for (const s of stacks) if (s.live && !keep.has(s.id)) keep.add(s.id);
  return stacks.filter((s) => keep.has(s.id));
}

/** The line a bar carries when its chat has a program on this PC: "idle 7 min · 344 MB · stops in 2 min". */
export function runLine(r: RunInfo, now = Date.now()): string {
  const state = r.status === "idle" ? `idle ${r.idleMin} min` : r.status;
  const mb = r.mb >= 1000 ? `${(r.mb / 1024).toFixed(1)} GB` : `${Math.round(r.mb)} MB`;
  const left = r.stopsAt !== null && r.status === "idle" ? Math.max(0, Math.round((r.stopsAt - now) / 60_000)) : null;
  return [state, mb, left !== null ? `stops in ${left} min` : "", r.running.length ? `running ${r.running.length}` : ""].filter(Boolean).join(" · ");
}

/** Which bars use a kit (for the hover over a kit): their ids, in graph order. */
export function barsUsing(stacks: NowStack[], kit: string): string[] {
  return stacks.flatMap((s) => s.bars.filter((b) => b.kits.includes(kit)).map((b) => b.id));
}

/** Every kit the graph's bars wear, most-used first (ties by id), for the strip under the graph. */
export function kitsOnGraph(stacks: NowStack[]): { id: string; count: number }[] {
  const n = new Map<string, number>();
  for (const s of stacks) for (const b of s.bars) for (const k of b.kits) n.set(k, (n.get(k) ?? 0) + 1);
  return [...n].map(([id, count]) => ({ id, count })).sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
}

/**
 * ❓ SANDQ (J, 10 Dec, on the round page: "questions need to be seperated from animations at all times, everything should
 * be as an animation provided in one place for me to see and things only go out when i finalize them or check them for
 * testing which should indicate around the animations … as unfinished unchecked … like a red glow on hover indicating no
 * checkmark on a box that appears on hover"; and "when i like an attempt i cant even click pick because it sends
 * immediately … and takes away the question … bring this question back to me if it does mark with only one pick").
 *
 * The sandbox's Questions holds J's answers here (a Pick, a 1-10 rating) until he ticks the take's check box; only a
 * tick sends. A round he has started stays in the sandbox (kept as a copy) until every take of it is ticked, even when
 * the Builder's feed drops it after one pick. Pure: no React, no browser (tests/sandq.mjs reads it in Node).
 */

export type HeldLevel = "pick" | "bad" | "again";
/** One take's answer, kept in this browser until ticked. */
export type Held = { level?: HeldLevel; score?: number; /** when J ticked it (finished, or checked for testing) */ checked?: number; /** the tick's answer reached the coordinator */ sent?: boolean };
export type SnapTake = { key: string; label: string; name: string; url: string; clip?: string; desc?: string; /** the key its verdict is kept under (a several-set round: per set) */ vkey: string };
/** A question or round as the sandbox last saw it: what it asks, whose it is, and its model / animation takes. */
export type Snap = { id: string; kind: "round" | "question"; title: string; who: string; emoji: string; at: number; takes: SnapTake[] };
export type HoldState = { held: Record<string, Held>; snaps: Record<string, Snap> };

export const HOLD_KEY = "polio.sandbox.questions.held.v1";
const KEEP_DAYS = 14;

export const holdKey = (slide: string, option: string) => `${slide}\u0001${option}`;

/** The kept state, read safely (a bad or missing part falls back to empty). */
export function readHold(raw: string | null): HoldState {
  try {
    const v = JSON.parse(raw ?? "null") as Partial<HoldState> | null;
    const held: Record<string, Held> = {}, snaps: Record<string, Snap> = {};
    if (v && typeof v.held === "object" && v.held) for (const [k, h] of Object.entries(v.held)) if (h && typeof h === "object") held[k] = cleanHeld(h);
    if (v && typeof v.snaps === "object" && v.snaps) for (const [k, s] of Object.entries(v.snaps)) if (s && typeof s === "object" && typeof s.id === "string" && Array.isArray(s.takes)) snaps[k] = s;
    return { held, snaps };
  } catch { return { held: {}, snaps: {} }; }
}
function cleanHeld(h: Held): Held {
  const out: Held = {};
  if (h.level === "pick" || h.level === "bad" || h.level === "again") out.level = h.level;
  if (typeof h.score === "number" && h.score >= 1 && h.score <= 10) out.score = Math.round(h.score);
  if (typeof h.checked === "number") out.checked = h.checked;
  if (h.sent === true) out.sent = true;
  return out;
}

/** A rating's level, as the verdict buttons read one (1-4 bad attempt, 5-10 try again). */
export const levelOfRating = (n: number): HeldLevel => (n <= 4 ? "bad" : "again");

/** Pick flips; a rating replaces the take's last answer. A ticked take is not changed (untick first). */
export function hold(s: HoldState, slide: string, option: string, a: { pick: true } | { score: number }): HoldState {
  const k = holdKey(slide, option), was = s.held[k] ?? {};
  if (was.checked) return s;
  const now: Held = "pick" in a
    ? (was.level === "pick" ? { ...(was.score ? { score: was.score, level: levelOfRating(was.score) } : {}) } : { level: "pick", ...(was.score ? { score: was.score } : {}) })
    : { /* 🎚 RATESEND: a 10 is the pick */ level: a.score >= 10 ? "pick" : levelOfRating(a.score), score: Math.max(1, Math.min(10, Math.round(a.score))) };
  return { ...s, held: { ...s.held, [k]: now } };
}

/** The tick (or untick) on a take: the only thing that lets its answer go. */
export function tick(s: HoldState, slide: string, option: string, on: boolean, at: number): HoldState {
  const k = holdKey(slide, option), was = s.held[k] ?? {};
  const next: Held = on ? { ...was, checked: at } : { ...(was.level ? { level: was.level } : {}), ...(was.score ? { score: was.score } : {}) };
  return { ...s, held: { ...s.held, [k]: next } };
}
export const markSent = (s: HoldState, slide: string, option: string): HoldState => {
  const k = holdKey(slide, option);
  return { ...s, held: { ...s.held, [k]: { ...(s.held[k] ?? {}), sent: true } } };
};

/** Keeps the sandbox's copy of what it shows now (the newest words win). */
export function remember(s: HoldState, snaps: readonly Snap[], now = 0): HoldState {
  let changed = false;
  const next = { ...s.snaps };
  for (const fresh of snaps) {
    const was = next[fresh.id];
    /* one with no time of its own keeps the time the sandbox first saw it */
    const n = fresh.at ? fresh : { ...fresh, at: was?.at || now };
    if (was && JSON.stringify(was) === JSON.stringify(n)) continue;
    next[n.id] = n; changed = true;
  }
  return changed ? { ...s, snaps: next } : s;
}

export const isTicked = (s: HoldState, slide: string, option: string) => !!s.held[holdKey(slide, option)]?.checked;
/** Has J touched this round here (an answer held or a take ticked)? */
export const touched = (s: HoldState, snap: Snap) => snap.takes.some((t) => { const h = s.held[holdKey(snap.id, t.key)]; return !!(h && (h.level || h.score || h.checked)); });
export const finished = (s: HoldState, snap: Snap) => snap.takes.length > 0 && snap.takes.every((t) => isTicked(s, snap.id, t.key));

/**
 * What the sandbox lists: the live ones in the feed's order, then the ones the feed dropped that J started here and has
 * not finished ("bring this question back to me"), newest first. A finished one leaves the waiting list.
 */
export function shown(s: HoldState, live: readonly Snap[], now: number): { snap: Snap; back: boolean }[] {
  const ids = new Set(live.map((x) => x.id));
  const back = Object.values(s.snaps)
    .filter((x) => !ids.has(x.id) && touched(s, x) && !finished(s, x) && now - x.at < KEEP_DAYS * 86_400_000)
    .sort((a, b) => b.at - a.at);
  return [...live.filter((x) => !finished(s, x)).map((snap) => ({ snap, back: false })), ...back.map((snap) => ({ snap, back: true }))];
}

/** The ones J has finished (every take ticked), newest first, for "Finished". */
export const done = (s: HoldState, now: number): Snap[] => Object.values(s.snaps).filter((x) => finished(s, x) && now - x.at < KEEP_DAYS * 86_400_000).sort((a, b) => b.at - a.at);

/** The picked takes that close the round once every take is ticked (a several-set round: each set's own). */
export function picksOf(s: HoldState, snap: Snap): SnapTake[] {
  return snap.takes.filter((t) => s.held[holdKey(snap.id, t.key)]?.level === "pick");
}

/** The words a ticked take with no answer held sends: J checked it for testing. */
export const checkedNote = (snap: Snap, t: SnapTake) => `Checked for testing in the sandbox: ${t.key.toUpperCase()} ${t.label} (${t.name}) of "${snap.title}". Finished: no answer beyond the tick.`;

/** The chip line a question puts in the sandbox's prompt (its chat's icon first). */
export const chipWhat = (snap: Snap) => `${snap.who}: ${snap.title}`;
export const chipLine = (snap: Snap, take?: SnapTake) => `About the open question ${snap.emoji ? `${snap.emoji} ` : ""}${snap.who} (${snap.id}): "${snap.title}"${take ? `, take ${take.key.toUpperCase()} ${take.label}` : ""}`;

/** How many takes still wait for a tick, across what is listed. */
export const unticked = (s: HoldState, list: readonly { snap: Snap }[]) => list.reduce((n, x) => n + x.snap.takes.filter((t) => !isTicked(s, x.snap.id, t.key)).length, 0);

export type MagneticEdge = "left" | "right" | "bottom" | "free";
type Slot = { left: number; top: number };
export type AvoidRect = { left: number; right: number; top: number; bottom: number };
export const BUTTON_SIZE = 40;
const LABEL_PAD = 18;
const pitch = BUTTON_SIZE + 8;

const labelSide = (labelH: number) => labelH ? 30 : 0;
const hitsAvoid = (s: Slot, avoid: readonly AvoidRect[], pad = 10, labelH = LABEL_PAD) =>
  avoid.some((a) => s.left - labelSide(labelH) < a.right + pad && a.left - pad < s.left + BUTTON_SIZE + labelSide(labelH) && s.top < a.bottom + pad && a.top - pad < s.top + BUTTON_SIZE + labelH);

/** 🟢 C128: the nearest place to `p` a whole pitch clear of every other button and any active HUD rect (`avoid`, e.g. Play hotbar). */
function clearOf(p: Slot, box: { w: number; h: number }, occupied: readonly Slot[], avoid: readonly AvoidRect[] = [], labelH = LABEL_PAD): Slot {
  const free = (s: Slot) => occupied.every(o => Math.abs(o.left - s.left) >= pitch || Math.abs(o.top - s.top) >= pitch) && !hitsAvoid(s, avoid, 10, labelH);
  if (free(p)) return p;
  const right = Math.max(0, box.w - BUTTON_SIZE), bottom = Math.max(0, box.h - BUTTON_SIZE - (avoid.length ? labelH : 0));
  const rail = Math.min(48, p.left); // never pushed in under the panel strip
  const lefts = [
    p.left,
    ...occupied.flatMap(o => [o.left - pitch, o.left + pitch]),
    ...avoid.flatMap(a => [a.left - BUTTON_SIZE - labelSide(labelH) - 12, a.right + labelSide(labelH) + 12]),
  ].filter(x => x >= rail && x <= right);
  const tops = [
    p.top,
    ...occupied.flatMap(o => [o.top - pitch, o.top + pitch]),
    ...avoid.flatMap(a => [a.top - BUTTON_SIZE - labelH - 12, a.bottom + 12]),
  ].filter(y => y >= 48 && y <= bottom || (!avoid.length && y >= 0 && y <= bottom));
  const away = (s: Slot) => Math.hypot(s.left - p.left, s.top - p.top);
  let best: Slot | null = null;
  for (const left of lefts) for (const top of tops) {
    const s = { left, top };
    if ((!best || away(s) < away(best)) && free(s)) best = s;
  }
  return best ?? p;
}

/** Stored shortcuts keep their magnetic slot even when the folder hides them. Pinned ones settle first, then docked, then floating: a later one moves aside.
 *  Optional `avoid` keeps non-pinned floating badges (e.g. `⭐ Doom`) cleanly clear of the Play hotbar. */
export function buttonSlots<T extends { x: number; y: number; pinned?: boolean; inFolder?: boolean; docked?: boolean; edge?: MagneticEdge }>(
  buttons: readonly T[], box: { w: number; h: number }, avoid: readonly AvoidRect[] = [],
) {
  const occupied: Slot[] = [];
  const visible = [...buttons].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || Number(!!b.docked) - Number(!!a.docked)).flatMap(b => {
    const x = Number.isFinite(b.x) ? b.x : 0.5, y = Number.isFinite(b.y) ? b.y : 0.5;
    const raw = snapMagneticEdge({ left: x * box.w - BUTTON_SIZE / 2, top: y * box.h - BUTTON_SIZE / 2 },
      box, occupied, b.docked ? b.edge ?? "left" : "free");
    const pos = !b.pinned && !b.inFolder && avoid.length && hitsAvoid(raw, avoid, 10, b.docked ? 0 : LABEL_PAD)
      ? { ...raw, ...clearOf(raw, box, occupied, avoid, b.docked ? 0 : LABEL_PAD) }
      : raw;
    if (pos.docked || !b.inFolder) occupied.push(pos);
    return b.inFolder ? [] : [{ b, pos }];
  });
  return { occupied, visible };
}

/** Pixel coordinates in the sandbox. Reserve the panel strip and the edit tab.
 * A saved edge stays attached through resizes. Only a new drop chooses an edge. */
export function snapMagneticEdge(
  point: Slot, box: { w: number; h: number }, occupied: readonly Slot[] = [], saved?: MagneticEdge,
) {
  const right = Math.max(0, box.w - BUTTON_SIZE);
  const rail = Math.min(48, right);
  const bottom = Math.max(0, box.h - BUTTON_SIZE);
  const x = Math.max(0, Math.min(right, point.left));
  const y = Math.max(0, Math.min(bottom, point.top));
  const distance = Math.min(x - rail, right - x, bottom - y);
  const edge = saved ?? (distance > 28 ? "free" : distance === x - rail ? "left" : distance === right - x ? "right" : "bottom");
  if (edge === "free") return { ...clearOf({ left: x, top: y }, box, occupied), edge, docked: false };

  const horizontal = edge === "bottom";
  const start = horizontal ? Math.min(right, rail + 104) : Math.min(44, bottom);
  const end = horizontal ? right : Math.max(start, bottom - pitch);
  const target = Math.max(start, Math.min(end, horizontal ? x : y));
  // Search nearest gaps first, then wrap inward when a rail fills.
  for (let offset = 0; offset <= (horizontal ? bottom : right - rail); offset += pitch) {
    const lane = horizontal ? bottom - offset : edge === "left" ? rail + offset : right - offset;
    const candidates = [target, start, end];
    for (const p of occupied) {
      const at = horizontal ? p.left : p.top;
      candidates.push(at + pitch, at - pitch);
    }
    candidates.sort((a, b) => Math.abs(a - target) - Math.abs(b - target));
    for (const at of candidates) {
      if (at < start || at > end) continue;
      const left = horizontal ? at : lane, top = horizontal ? lane : at;
      if (occupied.every(p => Math.abs(p.left - left) >= pitch || Math.abs(p.top - top) >= pitch))
        return { left, top, edge, docked: true };
    }
  }
  return { ...clearOf({ left: x, top: y }, box, occupied), edge: "free" as const, docked: false };
}

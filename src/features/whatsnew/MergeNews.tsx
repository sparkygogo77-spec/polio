"use client";
/**
 * What changed since you last looked, on the Builder itself.
 *
 * J (18 Nov 2026): "a feature pop up everytime for everything that is added
 * and removed in one single clickable disappearing of those updates that are
 * visually shown". On load, every merge newer than the one this browser has
 * seen (`merges.ts`) is shown:
 *   - each added part that is on screen gets a soft glow and a small "new" tag
 *     where it sits;
 *   - each removed thing whose old neighbour is on screen shows as a faint
 *     dashed ghost of where it was, which fades away;
 *   - one small card lists the rest (parts not on screen, and what went), and
 *     one press anywhere on it, "Got it" or Escape clears everything at once
 *     with a short fade and marks those merges seen.
 * The glows and ghosts arrive one after another in a quick sweep (about 1 s
 * for all). With reduced motion there is no sweep and nothing on the parts:
 * just the card.
 *
 * Everything is a fixed layer over the app that takes no presses (the card
 * aside), so nothing on the board moves. The top bar's ⋯ "What's new" sends
 * `studio:whats-new` to show the last few merges again.
 *
 * Mounted once, in `StudioPage`.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { VOID } from "@/core/ui/void";
import { onScreen } from "./registry";
import { autoAllowed } from "./store";
import { ghostBox, lastFew, rangeWords, readSeen, unseen, writeSeen, type MergeEntry, type Removed } from "./merges";

export const MERGE_NEWS_EVENT = "studio:whats-new";
const START_MS = 1200;
const LOOK_MS = 400;
const SWEEP_MS = 1000;
const FADE_MS = 280;

let showing = false;
/** Whether the merge card is up (the older one-tip-at-a-time pointer waits while it is). */
export function mergeNewsShowing(): boolean { return showing; }

interface Item { key: string; kind: "added" | "removed"; words: string; merge: number; where?: string; removed?: Removed }
interface Box { left: number; top: number; width: number; height: number }
interface Placed { item: Item; box: Box; order: number }

function itemsOf(list: MergeEntry[]): Item[] {
  const out: Item[] = [];
  for (const m of list) {
    m.added.forEach((a, i) => out.push({ key: `${m.merge}+${i}`, kind: "added", words: a.words, merge: m.merge, where: a.where }));
    m.removed.forEach((r, i) => out.push({ key: `${m.merge}-${i}`, kind: "removed", words: r.words, merge: m.merge, where: r.where, removed: r }));
  }
  return out;
}

function inView(b: Box): boolean {
  return b.width >= 1 && b.height >= 1 && b.left + b.width > 0 && b.top + b.height > 0 && b.left < window.innerWidth && b.top < window.innerHeight;
}

/** Where this item is drawn now, or null when it has no place on screen. */
function boxOf(it: Item): Box | null {
  if (it.kind === "added") {
    if (!it.where) return null;
    const el = onScreen({ find: it.where });
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  }
  const r = it.removed;
  if (!r?.near) return null;
  const el = onScreen({ find: r.near });
  if (!el) return null;
  const b = ghostBox(r, el.getBoundingClientRect());
  return inView(b) ? b : null;
}

function prefersReduced(): boolean {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; }
}

const CSS = `
@keyframes mn-in { from { opacity: 0; transform: scale(1.08); } to { opacity: 1; transform: none; } }
@keyframes mn-pulse {
  0%, 100% { box-shadow: 0 0 0 2px var(--accent), 0 0 12px 2px color-mix(in oklch, var(--accent) 45%, transparent); }
  50% { box-shadow: 0 0 0 2px var(--accent), 0 0 24px 7px color-mix(in oklch, var(--accent) 35%, transparent); }
}
@keyframes mn-ghost { 0% { opacity: 0; } 12% { opacity: 0.9; } 55% { opacity: 0.55; } 100% { opacity: 0; } }
[data-merge-news-glow] { animation: mn-in 260ms ease-out both, mn-pulse 2.4s ease-in-out infinite; }
[data-merge-news-ghost] { animation: mn-ghost 5s ease-in both; }
@media (prefers-reduced-motion: reduce) { [data-merge-news-glow], [data-merge-news-ghost] { animation: none; } }
`;

export function MergeNews() {
  const [run, setRun] = React.useState<{ list: MergeEntry[]; replay: boolean } | null>(null);
  const [placed, setPlaced] = React.useState<Placed[]>([]);
  const [rest, setRest] = React.useState<Item[]>([]);
  const [leaving, setLeaving] = React.useState(false);
  const reduced = React.useMemo(() => (typeof window === "undefined" ? false : prefersReduced()), []);

  /* On load: whatever this browser has not seen. A test browser stays clear unless it asks (`polio.whatsnew.auto`). */
  React.useEffect(() => {
    if (!autoAllowed()) return;
    const t = window.setTimeout(() => {
      const list = unseen(readSeen());
      if (list.length) setRun({ list, replay: false });
    }, START_MS);
    return () => window.clearTimeout(t);
  }, []);

  /* The ⋯ "What's new" press: the last few again. */
  React.useEffect(() => {
    const go = () => { setLeaving(false); setRun({ list: lastFew(3), replay: true }); };
    window.addEventListener(MERGE_NEWS_EVENT, go);
    return () => window.removeEventListener(MERGE_NEWS_EVENT, go);
  }, []);

  /* Which items have a place on screen is decided once, as the run starts; their boxes then follow the screen. */
  React.useEffect(() => {
    showing = !!run;
    if (!run) { setPlaced([]); setRest([]); return; }
    const items = itemsOf(run.list);
    const there = reduced ? [] : items.filter((it) => boxOf(it));
    const thereKeys = new Set(there.map((it) => it.key));
    /* The card: parts not on screen, and everything that went (its ghost fades, its line stays until cleared). */
    setRest(items.filter((it) => !thereKeys.has(it.key) || it.kind === "removed"));
    const look = () => {
      const now: Placed[] = [];
      there.forEach((item, order) => { const box = boxOf(item); if (box) now.push({ item, box, order }); });
      setPlaced((was) => (JSON.stringify(was) === JSON.stringify(now) ? was : now));
    };
    look();
    const t = window.setInterval(look, LOOK_MS);
    window.addEventListener("scroll", look, true);
    window.addEventListener("resize", look);
    return () => { window.clearInterval(t); window.removeEventListener("scroll", look, true); window.removeEventListener("resize", look); };
  }, [run, reduced]);

  React.useEffect(() => () => { showing = false; }, []);

  const clear = React.useCallback(() => {
    if (!run || leaving) return;
    const top = Math.max(...run.list.map((m) => m.merge));
    writeSeen(top);
    setLeaving(true);
    window.setTimeout(() => { setRun(null); setLeaving(false); }, reduced ? 0 : FADE_MS);
  }, [run, leaving, reduced]);

  React.useEffect(() => {
    if (!run) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") clear(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [run, clear]);

  if (!run || typeof document === "undefined") return null;
  const count = itemsOf(run.list).length;
  const step = reduced ? 0 : Math.min(160, SWEEP_MS / Math.max(1, placed.length));
  const added = rest.filter((it) => it.kind === "added");
  const removed = rest.filter((it) => it.kind === "removed");
  const lit = placed.filter((p) => p.item.kind === "added").length;

  return createPortal(
    <div
      data-merge-news=""
      data-merge-news-leaving={leaving ? "1" : "0"}
      style={{ opacity: leaving ? 0 : 1, transition: reduced ? undefined : `opacity ${FADE_MS}ms ease-out` }}
    >
      <style>{CSS}</style>
      {placed.map((p) =>
        p.item.kind === "added" ? (
          <div
            key={p.item.key}
            data-merge-news-glow={p.item.key}
            aria-hidden
            className="pointer-events-none fixed z-[95] rounded-md"
            style={{ left: p.box.left - 3, top: p.box.top - 3, width: p.box.width + 6, height: p.box.height + 6, animationDelay: `${p.order * step}ms, ${p.order * step}ms` }}
          >
            <span
              className="absolute -top-2 -right-2 rounded-full px-1.5 text-fine font-semibold leading-4"
              style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
            >
              new
            </span>
          </div>
        ) : (
          <div
            key={p.item.key}
            data-merge-news-ghost={p.item.key}
            aria-hidden
            title={p.item.words}
            className="pointer-events-none fixed z-[95] flex items-center justify-center overflow-hidden rounded-md border border-dashed text-fine"
            style={{ left: p.box.left, top: p.box.top, width: p.box.width, height: p.box.height, borderColor: VOID.muted, color: VOID.muted, background: "color-mix(in oklch, var(--bg, #000) 30%, transparent)", animationDelay: `${p.order * step}ms` }}
          >
            <span className="truncate px-1 line-through">{p.item.words}</span>
          </div>
        ),
      )}
      <div
        data-merge-news-card=""
        role="status"
        aria-label="What's new: press to clear"
        onClick={clear}
        className="fixed bottom-4 right-4 z-[97] flex max-h-[50vh] w-[300px] cursor-pointer flex-col gap-1.5 overflow-auto rounded-md border p-2.5 text-small"
        style={{ background: VOID.face, borderColor: VOID.rim, color: VOID.text, boxShadow: VOID.drop, animation: reduced ? undefined : "mn-in 220ms ease-out both" }}
      >
        <span className="font-medium">
          What&apos;s new · {rangeWords(run.list)}
        </span>
        {lit ? <span data-merge-news-lit={lit} style={{ color: VOID.muted }}>{lit} new {lit === 1 ? "part glows" : "parts glow"} where {lit === 1 ? "it sits" : "they sit"}.</span> : null}
        {added.length ? (
          <ul className="flex flex-col gap-0.5">
            {added.map((it) => (
              <li key={it.key} data-merge-news-item={it.key} data-kind="added">
                <span style={{ color: "var(--accent)" }}>+ </span>{it.words}
              </li>
            ))}
          </ul>
        ) : null}
        {removed.length ? (
          <ul className="flex flex-col gap-0.5">
            {removed.map((it) => (
              <li key={it.key} data-merge-news-item={it.key} data-kind="removed" style={{ color: VOID.muted }}>
                − <span className="line-through">{it.words}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <span className="flex items-center gap-2">
          <span className="flex-1 text-fine" style={{ color: VOID.muted }}>{count} {count === 1 ? "change" : "changes"} · press anywhere here</span>
          <button
            type="button"
            data-merge-news-got=""
            className="tactile rounded px-2 py-0.5 font-medium"
            style={{ background: "var(--accent)", color: "var(--accent-fg)" }}
            onClick={(e) => { e.stopPropagation(); clear(); }}
          >
            Got it
          </button>
        </span>
      </div>
    </div>,
    document.body,
  );
}

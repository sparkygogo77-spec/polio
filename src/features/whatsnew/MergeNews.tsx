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
import { MERGES, ghostBox, lastFew, rangeWords, readSeen, unseen, writeSeen, type MergeEntry, type Removed, type Show } from "./merges";
import { drawn, runPath, tipSpot } from "./show";
import { STEPS, followIn, homeFor, isHomeLine, placeReached, resetReached, runSteps, undoSteps, until, walkingIn } from "./open";
import { FixLine } from "./FixLine";
import { shouldFoldNewsNow, useFoldForPanel, useNewsSpot } from "./corner";
import { useWorkspacePages } from "@/core/shell/workspacePages";
import { ALL_LIMIT, MERGE_CARD_EVENT, countUpdates, updatesLabel, withOlder } from "./summary";

export const MERGE_NEWS_EVENT = "studio:whats-new";
const START_MS = 1200;
const LOOK_MS = 400;
const SWEEP_MS = 1000;
const FADE_MS = 280;

let showing = false;
/** Whether the merge card is up (the older one-tip-at-a-time pointer waits while it is). */
export function mergeNewsShowing(): boolean { return showing; }

interface Item extends Show { key: string; kind: "added" | "removed"; words: string; merge: number; where?: string; removed?: Removed; /** 🧩 CPANELLEFT: the entry file it came from (names the lane that made it). */ entry?: string }
interface Box { left: number; top: number; width: number; height: number }
interface Placed { item: Item; box: Box; order: number }

function itemsOf(list: MergeEntry[]): Item[] {
  const out: Item[] = [];
  for (const m of list) {
    m.added.forEach((a, i) => out.push({ key: `${m.merge}+${i}`, kind: "added", words: a.words, merge: m.merge, entry: m.id, where: a.where, explain: a.explain, path: a.path, in: a.in, open: a.open, demo: a.demo }));
    m.removed.forEach((r, i) => out.push({ key: `${m.merge}-${i}`, kind: "removed", words: r.words, merge: m.merge, entry: m.id, where: r.where, removed: r, explain: r.explain, path: r.path, in: r.in, open: r.open, demo: r.demo }));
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
  if (!r?.near || r.gone) return null;
  const el = onScreen({ find: r.near });
  if (!el) return null;
  const b = ghostBox(r, el.getBoundingClientRect());
  return inView(b) ? b : null;
}

/** Where a hovered item is drawn, even scrolled away (`drawn`), with the element to scroll to; null when it is not drawn at all. */
function spotOf(it: Item): { el: Element; box: Box } | null {
  const sel = it.kind === "added" ? it.where : it.removed?.gone ? undefined : it.removed?.near;
  const el = drawn(sel);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const near = { left: r.left, top: r.top, width: r.width, height: r.height };
  return { el, box: it.kind === "added" ? near : it.removed ? ghostBox(it.removed, near) : near };
}

/** Whether pressing the line has somewhere to take you. */
/* 💬 QHUB7: every line with a part to show can be pressed; with no steps, the press follows its `in` words. */
const canGo = (it: Item) => !!((it.kind === "added" ? it.where : it.removed?.near) && (it.open?.length || it.path?.length || it.in || it.kind === "added")) || canOpen(it);
/* 🖼 PASTEPIC (J, 11 Dec: "take me to every example"): a line with no part to outline still opens the place its words name. */
const canOpen = (it: Item) => it.kind === "added" && !it.where && !!(it.in || it.open?.length);

/** The one line a hovered item says when its part is not on screen. `missed`: a press found nothing to show. */
function whereWords(it: Item, going: boolean, missed: boolean): string {
  if (going) return "Going there…";
  /* A removed thing with nothing left beside it: say so plainly (J: "says plainly that it is gone"). */
  if (it.kind === "removed" && (it.removed?.gone || !it.removed?.near)) return `Gone now: taken out in merge ${it.merge}, nothing of it is left to show`;
  /* 🎚 RATESEND (J, 13 Dec: the made-up card "is broken and is another card for no reason"): an empty place is opened and said so. */
  if (missed) return `Nothing there right now${it.in ? `: it shows in ${it.in}` : ""}. ${isHomeLine(it) ? "Home" : "The C-Panel"} is open`;
  const place = it.in ? `In ${it.in}` : "Not on this screen";
  return canGo(it) ? `${place} · press to go there` : place;
}

const TIP_W = 240;
const TIP_H = 72;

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
[data-merge-news-item] { cursor: pointer; border-radius: 4px; padding: 1px 4px; margin: 0 -4px; outline: none; }
[data-merge-news-item]:hover, [data-merge-news-item]:focus-visible, [data-merge-news-item][data-focus="1"] { background: color-mix(in oklch, var(--accent) 18%, transparent); }
@media (prefers-reduced-motion: reduce) { [data-merge-news-glow], [data-merge-news-ghost] { animation: none; } }
`;

export function MergeNews() {
  const [run, setRun] = React.useState<{ list: MergeEntry[]; replay: boolean } | null>(null);
  const [placed, setPlaced] = React.useState<Placed[]>([]);
  const [rest, setRest] = React.useState<Item[]>([]);
  const [leaving, setLeaving] = React.useState(false);
  /* Hover (or keyboard focus) on a card line: its part outlined, the rest dimmed, a small tip beside it. */
  const [focus, setFocus] = React.useState<string | null>(null);
  const [going, setGoing] = React.useState<string | null>(null);
  const [spot, setSpot] = React.useState<{ key: string; box: Box; near?: boolean } | null>(null);
  /* Lines whose press found their place empty. */
  const [missed, setMissed] = React.useState<string[]>([]);
  /* 🖼 PASTEPIC: lines with no part to outline whose place a press opened. */
  const [opened, setOpened] = React.useState<string[]>([]);
  /* 🖼 PASTEPIC: a line whose own part is not on this PC ends at the nearest place it lives (how far its press got). */
  const nearEl = React.useRef(new Map<string, Element>());
  /* After a press the card's lines shift under a still pointer; the pressed line keeps the focus until the pointer really moves. */
  const stick = React.useRef(false);
  const reduced = React.useMemo(() => (typeof window === "undefined" ? false : prefersReduced()), []);
  /* ✨ W23 SUMMARY: the card folded to its one "What's New (N updates)" pill (nothing is marked seen until Got it). */
  const [folded, setFolded] = React.useState(false);
  const corner = React.useRef<HTMLElement | null>(null);
  /* The fade-out's timer: stopped when the card is asked for again mid-fade, or goes away. */
  const closeTimer = React.useRef<number | null>(null);
  const stopClose = React.useCallback(() => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }, []);
  React.useEffect(() => stopClose, [stopClose]);
  const place = useNewsSpot(corner, !!run, folded ? "pill" : "card");
  /* A line J pressed may itself open the panel: the card stays while it goes there. */
  useFoldForPanel(!!run, () => { if (!going) setFolded(true); });

  /* On load: whatever this browser has not seen. A test browser stays clear unless it asks (`polio.whatsnew.auto`). */
  React.useEffect(() => {
    if (!autoAllowed()) return;
    const t = window.setTimeout(() => {
      const list = unseen(readSeen());
      const ws = useWorkspacePages.getState();
      const wsPage = ws.shown ? ws.active : null;
      const path = typeof window !== "undefined" ? window.location.pathname : "";
      if (list.length) { setFolded(shouldFoldNewsNow(path, wsPage)); setRun({ list, replay: false }); }
    }, START_MS);
    return () => window.clearTimeout(t);
  }, []);

  /* The ⋯ "What's new" press: the last few again. */
  React.useEffect(() => {
    /* 📰 WHATSNEW: `detail.merge` (a test, or a link) asks for that one merge instead of the last few. */
    const go = (e: Event) => {
      const d = (e as CustomEvent<{ merge?: number; list?: MergeEntry[] } | null>).detail;
      const want = d?.merge;
      /* 🖼 PASTEPIC2: a test may hand the card its own made-up entries. */
      const one = Array.isArray(d?.list) && d.list.length ? d.list : want == null ? [] : MERGES.filter((m) => m.merge === want);
      stopClose();
      setLeaving(false);
      setRun({ list: one.length ? one : lastFew(3), replay: true });
    };
    window.addEventListener(MERGE_NEWS_EVENT, go);
    return () => window.removeEventListener(MERGE_NEWS_EVENT, go);
  }, [stopClose]);

  /* Which items have a place on screen is decided once, as the run starts; their boxes then follow the screen. */
  React.useEffect(() => {
    showing = !!run;
    /* ✨ W23 SUMMARY: the small tip list steps aside while this card is up (they sat on the same corner). */
    try { window.dispatchEvent(new CustomEvent(MERGE_CARD_EVENT, { detail: !!run })); } catch { /* old browser */ }
    if (!run) { setPlaced([]); setRest([]); setFolded(false); return; }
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

  React.useEffect(() => () => { showing = false; try { window.dispatchEvent(new CustomEvent(MERGE_CARD_EVENT, { detail: false })); } catch { /* old browser */ } }, []);

  /* The hovered line's part: scrolled into view once, then its box follows the screen. Nothing is pressed here. */
  React.useEffect(() => {
    if (!run || !focus) { setSpot(null); return; }
    const it = itemsOf(run.list).find((x) => x.key === focus);
    if (!it) { setSpot(null); return; }
    let scrolled = false;
    const look = () => {
      const own = spotOf(it);
      const nearAt = own ? null : nearEl.current.get(it.key) ?? null;
      const nr = nearAt?.isConnected ? nearAt.getBoundingClientRect() : null;
      const s = own ?? (nearAt && nr && nr.width >= 1 && nr.height >= 1 ? { el: nearAt, box: { left: nr.left, top: nr.top, width: nr.width, height: nr.height } } : null);
      if (!s) { setSpot(null); return; }
      if (!scrolled) {
        scrolled = true;
        if (!inView(s.box)) { try { s.el.scrollIntoView({ block: "center", inline: "nearest", behavior: reduced ? "auto" : "smooth" }); } catch { /* old browser */ } }
      }
      const b = s.box;
      setSpot((was) => (was && was.key === it.key && !!was.near === !own && JSON.stringify(was.box) === JSON.stringify(b) ? was : { key: it.key, box: b, near: !own }));
    };
    look();
    const t = window.setInterval(look, 120);
    window.addEventListener("scroll", look, true);
    return () => { window.clearInterval(t); window.removeEventListener("scroll", look, true); };
  }, [run, focus, going, reduced]);

  /* A press on a line: take me there. Runs the line's path (open the panel, the tab...), then the hover outlines it. */
  /* ✨ NEWSGO: open what shows it (`open`), else the old `path`; 🎚 RATESEND: never a made-up one. An empty place is opened and says so. */
  const go = React.useCallback(async (it: Item) => {
    setFocus(it.key);
    stick.current = true;
    const target = it.kind === "added" ? it.where : it.removed?.near;
    if (!canGo(it) || going) return;
    setGoing(it.key);
    setMissed((m) => m.filter((k) => k !== it.key));
    setOpened((m) => m.filter((k) => k !== it.key));
    try {
      resetReached();
      nearEl.current.delete(it.key);
      /* 🖼 PASTEPIC: Home up for a Home line, away for every other (its veil hides the board and the models). */
      if (isHomeLine(it) || !target || !drawn(target)) await homeFor(it);
      if (!target) {
        let did = it.open?.length ? await runSteps(it.open) : false;
        if (it.in) did = (await followIn(it.in, undefined)) || did;
        if (did) setOpened((m) => [...m, it.key]); else setMissed((m) => [...m, it.key]);
        return;
      }
      let ok = !!drawn(target);
      /* 💬 QHUB7: a first step that is a button not on screen (🕷 Creatures before Play is open) would only wait; the
         line's own words go first then, and the steps run after them. */
      const stuck = !!it.open?.length && !STEPS[it.open[0]!] && !drawn(it.open[0]);
      if (!ok && it.in && stuck) ok = await followIn(it.in, target);
      if (!ok && it.open?.length) ok = (await runSteps(it.open)) && !!(await until(target, 2500));
      if (!ok && it.path?.length) ok = !!(await runPath(target, it.path));
      if (!ok && it.in && !stuck) ok = await followIn(it.in, target);
      if (!ok) {
        const home = isHomeLine(it);
        if (!home) await STEPS.agents!({ demo: false });
        const place = home ? placeReached() : document.querySelector("[data-agents-left]") ?? placeReached();
        if (place && !place.closest("[data-merge-news]")) nearEl.current.set(it.key, place);
        setMissed((m) => [...m, it.key]);
      }
    } finally { setGoing(null); }
  }, [going]);

  const clear = React.useCallback(() => {
    if (!run || leaving) return;
    writeSeen(run.list);
    undoSteps();
    setMissed([]); setOpened([]); nearEl.current.clear();
    setLeaving(true);
    setFocus(null);
    stopClose();
    closeTimer.current = window.setTimeout(() => { closeTimer.current = null; setRun(null); setLeaving(false); }, reduced ? 0 : FADE_MS);
  }, [run, leaving, reduced, stopClose]);

  React.useEffect(() => {
    if (!run) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !walkingIn()) clear(); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [run, clear]);

  if (!run || typeof document === "undefined") return null;
  const count = countUpdates(run.list);
  if (folded) return createPortal(
    <div data-merge-news="" data-merge-news-folded="">
      <button ref={(e) => { corner.current = e; }} type="button" data-corner-avoid="" data-merge-news-pill="" aria-label={`${updatesLabel(count)}: open the full list`} title="Open the full list of what's new"
        className="tactile fixed z-[97] rounded-full px-3 py-1.5 text-small font-semibold"
        style={{ ...place, background: "var(--accent)", color: "var(--accent-fg)", boxShadow: VOID.drop }}
        onClick={() => setFolded(false)}>
        ✨ {updatesLabel(count)}
      </button>
    </div>,
    document.body,
  );
  const step = reduced ? 0 : Math.min(160, SWEEP_MS / Math.max(1, placed.length));
  /* Every added line is on the card now (the glowing ones too), so each can be hovered to see where it sits. */
  const all = itemsOf(run.list);
  const restKeys = new Set(rest.map((it) => it.key));
  const added = all.filter((it) => it.kind === "added");
  const removed = rest.filter((it) => it.kind === "removed");
  const focused = focus ? all.find((it) => it.key === focus) ?? null : null;
  const lineProps = (it: Item) => ({
    "data-merge-news-item": it.key,
    "data-kind": it.kind,
    "data-focus": focus === it.key ? "1" : "0",
    "data-path": it.path?.length ? "1" : "0",
    tabIndex: 0,
    role: "button" as const,
    "aria-label": `${it.words}. ${it.explain ?? ""} ${it.path?.length ? "Press to go there." : ""}`.trim(),
    onMouseEnter: () => { if (!stick.current) setFocus(it.key); },
    onMouseLeave: () => { if (!stick.current) setFocus((f) => (f === it.key ? null : f)); },
    onPointerMove: (e: React.PointerEvent) => { if (stick.current && (e.movementX || e.movementY)) { stick.current = false; setFocus(it.key); } },
    onFocus: () => setFocus(it.key),
    onBlur: () => setFocus((f) => (f === it.key ? null : f)),
    onClick: (e: React.MouseEvent) => { e.stopPropagation(); void go(it); },
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); void go(it); } },
  });
  const whereLine = (it: Item) =>
    focus === it.key && (!spot || spot.key !== it.key) ? (
      <span data-merge-news-where={it.key} data-merge-news-opened={opened.includes(it.key) ? "1" : undefined} className="block text-fine" style={{ color: VOID.muted }}>{opened.includes(it.key) && going !== it.key ? `Opened: ${it.in ?? "its place"}. This one has no single part to outline` : whereWords(it, going === it.key, missed.includes(it.key))}</span>
    ) : null;
  const tip = spot && focused && spot.key === focused.key && typeof window !== "undefined"
    ? tipSpot(spot.box, TIP_W, TIP_H, window.innerWidth, window.innerHeight)
    : null;
  const lit = placed.filter((p) => p.item.kind === "added").length;
  return createPortal(
    <div
      data-merge-news=""
      data-merge-news-leaving={leaving ? "1" : "0"}
      style={{ opacity: leaving ? 0 : 1, transition: reduced ? undefined : `opacity ${FADE_MS}ms ease-out` }}
    >
      <style>{CSS}</style>
      {spot && focused ? (
        <div
          data-merge-news-spot={spot.near ? undefined : spot.key}
          data-merge-news-near={spot.near ? spot.key : undefined}
          aria-hidden
          className="pointer-events-none fixed z-[96] rounded-md"
          style={{ left: spot.box.left - 4, top: spot.box.top - 4, width: spot.box.width + 8, height: spot.box.height + 8, outline: spot.near ? "3px dashed var(--accent)" : "3px solid var(--accent)", boxShadow: "0 0 0 9999px rgba(0,0,0,0.55)", transition: reduced ? undefined : "left 120ms, top 120ms, width 120ms, height 120ms" }}
        />
      ) : null}
      {tip && focused ? (
        <div
          data-merge-news-tip={focused.key}
          role="tooltip"
          className="pointer-events-none fixed z-[98] rounded-md border p-2 text-small"
          style={{ left: tip.left, top: tip.top, width: TIP_W, background: VOID.face, borderColor: "var(--accent)", color: VOID.text, boxShadow: VOID.drop }}
        >
          {spot?.near ? <><b data-merge-news-near-words="" style={{ color: "var(--accent)" }}>Nothing there right now.</b> This is where it shows{focused.in ? `: it shows in ${focused.in}` : ""}.</> : focused.explain ?? focused.words}
        </div>
      ) : null}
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
        ref={(e) => { corner.current = e; }}
        data-merge-news-card=""
        role="status"
        aria-label="What's new: press to clear"
        onClick={clear}
        className="fixed z-[97] flex max-h-[50vh] w-[300px] cursor-pointer flex-col gap-1.5 overflow-auto rounded-md border p-2.5 text-small"
        style={{ ...place, maxHeight: place.maxHeight ? `min(50vh, ${place.maxHeight}px)` : undefined, background: VOID.face, borderColor: VOID.rim, color: VOID.text, boxShadow: VOID.drop, animation: reduced ? undefined : "mn-in 220ms ease-out both" }}
      >
        <span data-merge-news-summary={count} className="flex items-center gap-2">
          <b className="flex-1 font-semibold">✨ {updatesLabel(count)}</b>
          <button type="button" data-merge-news-fold="" title="Fold to one small button: nothing is marked seen" className="tactile rounded px-1.5 text-fine"
            style={{ color: VOID.muted, border: `1px solid ${VOID.rim}` }} onClick={(e) => { e.stopPropagation(); setFocus(null); setFolded(true); }}>Hide</button>
        </span>
        <span className="text-fine" style={{ color: VOID.muted }}>
          {rangeWords(run.list)} · every change is listed here
          {run.list.length < ALL_LIMIT && MERGES.length > run.list.length ? (
            <> · <button type="button" data-merge-news-older="" className="tactile underline" style={{ color: VOID.text }}
              onClick={(e) => { e.stopPropagation(); setRun((r) => (r ? { list: withOlder(r.list, MERGES), replay: r.replay } : r)); }}>Older updates</button></>
          ) : null}
        </span>
        {lit ? <span data-merge-news-lit={lit} style={{ color: VOID.muted }}>{lit} new {lit === 1 ? "part glows" : "parts glow"} where {lit === 1 ? "it sits" : "they sit"}.</span> : null}
        {added.length ? (
          <ul className="flex flex-col gap-0.5">
            {added.map((it) => (
              <li key={it.key} {...lineProps(it)} data-lit={restKeys.has(it.key) ? "0" : "1"}>
                <span style={{ color: "var(--accent)" }}>+ </span>{it.words}
                <FixLine entry={it.entry} line={it.words} />
                {whereLine(it)}
              </li>
            ))}
          </ul>
        ) : null}
        {removed.length ? (
          <ul className="flex flex-col gap-0.5">
            {removed.map((it) => (
              <li key={it.key} {...lineProps(it)} style={{ color: VOID.muted }}>
                − <span className="line-through">{it.words}</span>
                <FixLine entry={it.entry} line={`Taken away: ${it.words}`} />
                {whereLine(it)}
              </li>
            ))}
          </ul>
        ) : null}
        <span className="flex items-center gap-2">
          <span className="flex-1 text-fine" style={{ color: VOID.muted }}>{count} {count === 1 ? "change" : "changes"} · hover a line to see it, press it to go there</span>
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

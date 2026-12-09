"use client";
/**
 * 📡 FEEDLINE (J, 26 Nov): the running line every chat card shows, folded or open, and the checklist of what every
 * chat card shows. The words come from ./feedWords (pure).
 *
 * The pick is kept in this browser (`polio.feeds`) and holds for every chat card. It is not on the Helper yet: the
 * Helper has no place for Builder picks like this, and a Helper change waits for J (handovers/open/feedline.md).
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Activity, CircleCheck, Hand, ListChecks, Pause, X } from "lucide-react";
import { create } from "zustand";
import type { LaneChat } from "../lanes";
import { scrub } from "../privacy";
import { useWatch } from "../watch/store";
import { jobsOf } from "../watch/watch";
import { DEFAULT_PICKS, FEEDS, LEFT_OUT, LINE_JOIN, extrasOf, moreOf, readPicks, runningLine, type FeedKey, type FeedPicks } from "./feedWords";
import { readMarkSet, type MarkSet } from "./InfoLine";
import { inkOf, inkStyle, skillsOf } from "./skills";
import { KitText } from "../skilltree/KitText";
import { pickedOnce } from "../picks";
import { NEWS_INK, NEWS_WORDS, newsSeconds, type NewsItem } from "./ticker";

export const FEEDS_KEY = "polio.feeds";
export const FEEDS_SEEN_KEY = "polio.feeds.seen";
const INK = "#f6f1ff", SOFT = "#d9d0ee", DIM = "#a9b6c8";
const SANS = "'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif";
/** The tracker's height: the head's thick bar (18) and a little more, never the thin line. */
export const TRACK_H = 20;

const load = (): { picks: FeedPicks; seen: boolean } => {
  /* 🎛 CPANELBAR (J, 8 Dec 03:25: model icons on every chat): the model mark is on once, over a saved pick from before. */
  try { const picks = readPicks(JSON.parse(localStorage.getItem(FEEDS_KEY) ?? "null")); if (pickedOnce("cpanelbar-model-on")) picks.model = true; return { picks, seen: localStorage.getItem(FEEDS_SEEN_KEY) === "1" }; } catch { return { picks: { ...DEFAULT_PICKS }, seen: false }; }
};

interface FeedState { picks: FeedPicks; seen: boolean; loaded: boolean; /** 📊 INFOLINE: which set of model marks is drawn (J's picture round; "p4" until he picks). */ marks: MarkSet; set: (k: FeedKey, on: boolean) => void; saw: () => void; load: () => void }
export const useFeeds = create<FeedState>((setState, get) => ({
  picks: { ...DEFAULT_PICKS }, seen: false, loaded: false, marks: "r1",
  load: () => { if (!get().loaded && typeof window !== "undefined") setState({ ...load(), marks: readMarkSet(), loaded: true }); },
  set: (k, on) => {
    const picks = { ...get().picks, [k]: on };
    setState({ picks });
    try { localStorage.setItem(FEEDS_KEY, JSON.stringify(picks)); } catch { /* private window: this page still has it */ }
  },
  saw: () => { setState({ seen: true }); try { localStorage.setItem(FEEDS_SEEN_KEY, "1"); } catch { /* as above */ } },
}));

/** Every chat card's picks (read from this browser once, after the page is up). */
export function useFeedPicks(): FeedPicks {
  const picks = useFeeds((s) => s.picks);
  React.useEffect(() => { useFeeds.getState().load(); }, []);
  return picks;
}

const STATE_ICON: Record<string, { Icon: typeof Activity; tint: string; words: string }> = {
  work: { Icon: Activity, tint: "#3dffae", words: "working" },
  need: { Icon: Hand, tint: "#ff8a8a", words: "waits on you" },
  done: { Icon: CircleCheck, tint: "#9fe3ff", words: "finished" },
  park: { Icon: Pause, tint: "#b8c0d0", words: "parked" },
  /* ⏹️ AUTOEND part 2: marked working, but no tool call in two minutes. */
  rest: { Icon: Pause, tint: "#ffb547", words: "idle" },
};

/**
 * The tracker: one good, thick line on every chat card, folded or open, running or not (📡 FEEDLINE 2, J 26 Nov:
 * "One good line at all times is always a must"). Left, the chat's state as an icon in its colour; then its running
 * line, newest words at the right end, older words slipping off the left under a fade (the whole line on hover). A
 * chat that has written nothing yet still gets the line: its state and how long since it last moved.
 */
export function FeedLine({ chat, priv = false, age = "", say, act = false, tail, open, onOpen, news }: { chat: LaneChat; priv?: boolean; age?: string; /** 📊 INFOLINE: other words than the running line (given, even empty, they replace it). */ say?: string; /** They are something J must act on. */ act?: boolean; /** The info line, at the pill's right end. */ tail?: React.ReactNode; /** 📊 STATUSLINE part 2: the full list is dropped down under it; a press flips it. */ open?: boolean; onOpen?: () => void; /** 📟 TICKER2: the rotating news line (need line first), scrolling left, coloured by kind. */ news?: NewsItem[] }) {
  const own = React.useMemo(() => runningLine(chat), [chat]);
  const words = say ?? own;
  const st = act ? STATE_ICON.need! : STATE_ICON[chat.state] ?? STATE_ICON.park!;
  const said = words ? scrub(priv, words) : "";
  const parts = said ? said.split(LINE_JOIN) : [];
  const idle = [st.words, age ? `last moved ${age}` : ""].filter(Boolean).join(" · ");
  /* 📊 STATUSLINE part 2 (J, 28 Nov: "make it one updating line based on what its doign now and if i click on it THEN
     make it drop down how it currently is"): only what it is doing now, replaced in place (a soft fade as it changes);
     a press drops the full list down under it. Part 3: the words in the chat's skill colours. */
  const now = parts[parts.length - 1] ?? "";
  const ink = inkStyle(inkOf(skillsOf(chat)));
  return (
    <div data-feed-line={chat.id} data-feed-act={act ? "1" : undefined} data-feed-empty={said ? undefined : "1"} data-feed-open={onOpen ? (open ? "1" : "0") : undefined} title={said || idle}
      role={onOpen ? "button" : undefined} tabIndex={onOpen ? 0 : undefined} aria-expanded={onOpen ? !!open : undefined}
      onClick={(e) => { e.stopPropagation(); onOpen?.(); }} onKeyDown={(e) => { if (onOpen && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); onOpen(); } }}
      className="flex min-w-0 shrink-0 items-center overflow-hidden whitespace-nowrap"
      style={{ height: TRACK_H, boxSizing: "border-box", gap: 6, padding: "0 9px 0 5px", borderRadius: 999, background: "rgba(4,6,12,.74)", border: "1px solid rgba(255,255,255,.34)", textShadow: "none", fontFamily: `var(--pane-font, ${SANS})`, fontSize: "calc(11px * var(--pane-scale, 1))", fontWeight: 700, lineHeight: 1 }}>
      <span data-feed-state={chat.state} role="img" aria-label={st.words} className="inline-flex shrink-0 items-center justify-center rounded-full" style={{ width: 14, height: 14, color: st.tint }}>
        <st.Icon style={{ width: 13, height: 13 }} strokeWidth={2.4} />
      </span>
      {/* 📊 INFOLINE: words J must act on read from their start (a question cut at its end, never at its beginning). */}
      {news && news.length ? <NewsTicker items={news} /> : act && said ? <span data-feed-line-words="" data-feed-newest="" className="min-w-0 flex-1 truncate" style={{ color: "#ffc9c9" }}>{said}</span> : now ? (
        <span key={now} data-feed-line-words="" data-feed-newest="" data-feed-count={parts.length} className="min-w-0 flex-1 truncate" style={{ color: INK, ...ink, animation: "polio-feed-in .35s ease-out" }}><KitText text={now} /></span>
      ) : <span data-feed-idle="" className="min-w-0 flex-1 truncate" style={{ color: DIM }}>{idle}</span>}
      {tail}
      {onOpen ? <span aria-hidden data-feed-caret="" style={{ color: DIM, fontSize: 9, flexShrink: 0, transform: open ? "rotate(180deg)" : undefined, transition: "transform .15s" }}>▾</span> : null}
      <style>{"@keyframes polio-feed-in{from{opacity:0;transform:translateY(3px)}to{opacity:1;transform:none}}@keyframes polio-news-left{from{transform:translateX(0)}to{transform:translateX(-50%)}}[data-news-run]:hover{animation-play-state:paused!important}@media (prefers-reduced-motion: reduce){[data-news-run]{animation:none!important}}"}</style>
    </div>
  );
}

/**
 * 📟 TICKER2 item 5: the news line. Every item in its kind's colour (red a question for J, white edits or thinking,
 * blue working on what J sent, green done), joined by dots, running to the left in a loop (two copies, so it never
 * jumps); a hover holds it still. The first item is the newest (the need line when there is one).
 */
export function NewsTicker({ items }: { items: NewsItem[] }) {
  const secs = newsSeconds(items);
  const run = (copy: boolean) => items.map((it, i) => (
    <React.Fragment key={`${copy ? "b" : "a"}${i}`}>
      <span data-news-item={copy ? undefined : it.kind} data-feed-newest={!copy && i === 0 ? "" : undefined} title={copy ? undefined : NEWS_WORDS[it.kind]} style={{ color: NEWS_INK[it.kind] }}>{it.words}</span>
      <span aria-hidden style={{ color: DIM, padding: "0 10px" }}>•</span>
    </React.Fragment>
  ));
  return (
    <span data-feed-line-words="" data-news-line={items.length} className="relative min-w-0 flex-1 overflow-hidden" style={{ maskImage: "linear-gradient(90deg, transparent, #000 10px, #000 calc(100% - 14px), transparent)" }}>
      <span data-news-run={secs} className="inline-flex whitespace-nowrap" style={{ animation: `polio-news-left ${secs}s linear infinite` }}>
        <span className="inline-flex">{run(false)}</span>
        <span aria-hidden className="inline-flex">{run(true)}</span>
      </span>
    </span>
  );
}

/** The feeds J ticked on that the card did not show before, as one small row. */
export function FeedExtras({ chat, coordName, now, askedAt }: { chat: LaneChat; coordName?: (id: string) => string; now?: number; askedAt?: (string | number)[] }) {
  const picks = useFeedPicks();
  const mine = useWatch((s) => s.read?.chats[chat.id] ?? null);
  const read = useWatch((s) => s.read);
  /* 📊 INFOLINE: the newer facts J ticked, after the older ones. */
  const list = [...extrasOf(chat, picks, coordName), ...moreOf(chat, picks, { now, askedAt, spent: mine?.spent ?? null, helpers: (mine?.helpers ?? []).filter((h) => !h.finished).length, jobs: jobsOf(read, chat).length })];
  if (!list.length) return null;
  return (
    <div data-feed-extras={list.length} className="flex flex-wrap items-center gap-x-1.5" style={{ fontSize: 10.5, lineHeight: "15px", color: DIM }}>
      {list.map((x, i) => <React.Fragment key={x.key}>{i ? <span aria-hidden>·</span> : null}<span data-feed-extra={x.key}>{x.words}</span></React.Fragment>)}
    </div>
  );
}

/** The checklist's key: a small icon on the column head. A dot until it is first opened; nothing opens on its own. */
export function FeedKey({ tone = INK }: { tone?: string }) {
  const [open, setOpen] = React.useState(false);
  const [at, setAt] = React.useState<{ x: number; y: number } | null>(null);
  const seen = useFeeds((s) => s.seen);
  const picks = useFeedPicks();
  const btn = React.useRef<HTMLButtonElement>(null);
  const flip = () => {
    const r = btn.current?.getBoundingClientRect();
    if (r) setAt({ x: r.left, y: r.bottom + 6 });
    setOpen((o) => !o);
    if (!seen) useFeeds.getState().saw();
  };
  React.useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);
  return (
    <>
      <button ref={btn} type="button" data-feed-key="" data-feed-seen={seen ? "1" : "0"} aria-expanded={open} aria-label="What every chat card shows" title="What every chat card shows"
        onClick={(e) => { e.stopPropagation(); flip(); }} className="relative inline-flex shrink-0 items-center justify-center rounded" style={{ width: 22, height: 22, color: tone, background: open ? "rgba(255,255,255,.16)" : "rgba(0,0,0,.35)", border: "1px solid rgba(255,255,255,.22)" }}>
        <ListChecks style={{ width: 13, height: 13 }} />
        {!seen ? <span aria-hidden data-feed-new="" className="absolute rounded-full" style={{ top: -2, right: -2, width: 6, height: 6, background: "#7fd6ff", boxShadow: "0 0 6px #7fd6ff" }} /> : null}
      </button>
      {open && at && typeof document !== "undefined" ? createPortal(
        <div data-feed-list="" role="dialog" aria-label="What every chat card shows" onClick={(e) => e.stopPropagation()}
          className="fixed z-[90] flex flex-col" style={{ left: at.x, top: at.y, width: 284, maxHeight: "min(560px, 80vh)", overflowY: "auto", background: "rgba(8,10,18,.97)", border: "1px solid rgba(255,255,255,.28)", borderRadius: 8, padding: "8px 10px", boxShadow: "0 6px 20px rgba(0,0,0,.6)", color: INK, fontSize: 12 }}>
          <div className="flex items-center" style={{ marginBottom: 4 }}>
            <b className="flex-1" style={{ fontSize: 12.5 }}>Every chat card shows</b>
            <button type="button" data-feed-close="" aria-label="Close" onClick={() => setOpen(false)} style={{ color: SOFT }}><X style={{ width: 14, height: 14 }} /></button>
          </div>
          <ul className="m-0 flex list-none flex-col p-0" style={{ gap: 1 }}>
            {FEEDS.map((f) => (
              <li key={f.key}>
                <label className="flex cursor-pointer items-center gap-2 rounded" style={{ padding: "2px 3px", lineHeight: 1.3 }}>
                  <input type="checkbox" data-feed-tick={f.key} checked={picks[f.key]} onChange={(e) => useFeeds.getState().set(f.key, e.target.checked)} style={{ accentColor: "#7fd6ff" }} />
                  <span style={{ color: picks[f.key] ? INK : DIM }}>{f.words}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="m-0" style={{ marginTop: 6, fontSize: 10.5, color: DIM }}>Not readable yet: {LEFT_OUT.map((l) => l.words.toLowerCase()).join(", ")}.</p>
        </div>, document.body) : null}
    </>
  );
}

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
import { ListChecks, X } from "lucide-react";
import { create } from "zustand";
import type { LaneChat } from "../lanes";
import { scrub } from "../privacy";
import { DEFAULT_PICKS, FEEDS, LEFT_OUT, LINE_JOIN, extrasOf, readPicks, runningLine, type FeedKey, type FeedPicks } from "./feedWords";

export const FEEDS_KEY = "polio.feeds";
export const FEEDS_SEEN_KEY = "polio.feeds.seen";
const INK = "#f6f1ff", SOFT = "#d9d0ee", DIM = "#a9b6c8";

const load = (): { picks: FeedPicks; seen: boolean } => {
  try { return { picks: readPicks(JSON.parse(localStorage.getItem(FEEDS_KEY) ?? "null")), seen: localStorage.getItem(FEEDS_SEEN_KEY) === "1" }; } catch { return { picks: { ...DEFAULT_PICKS }, seen: false }; }
};

interface FeedState { picks: FeedPicks; seen: boolean; loaded: boolean; set: (k: FeedKey, on: boolean) => void; saw: () => void; load: () => void }
export const useFeeds = create<FeedState>((setState, get) => ({
  picks: { ...DEFAULT_PICKS }, seen: false, loaded: false,
  load: () => { if (!get().loaded && typeof window !== "undefined") setState({ ...load(), loaded: true }); },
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

/**
 * The running line: one line, newest words at the right end; older words slip off the left under a fade. The whole
 * line on hover. Nothing shows until the chat has written something.
 */
export function FeedLine({ chat, priv = false }: { chat: LaneChat; priv?: boolean }) {
  const picks = useFeedPicks();
  const words = React.useMemo(() => runningLine(chat), [chat]);
  if (!picks.line || !words) return null;
  const said = scrub(priv, words);
  const parts = said.split(LINE_JOIN);
  return (
    <div data-feed-line={chat.id} title={said} className="flex min-w-0 justify-end overflow-hidden whitespace-nowrap"
      style={{ fontSize: 11, lineHeight: "16px", color: DIM, WebkitMaskImage: "linear-gradient(to right, transparent 0, #000 22px)", maskImage: "linear-gradient(to right, transparent 0, #000 22px)" }}>
      <span data-feed-line-words="" className="shrink-0">
        {parts.map((p, i) => (
          <React.Fragment key={i}>
            {i ? <span style={{ color: "rgba(169,182,200,.55)" }}>{LINE_JOIN}</span> : null}
            <span data-feed-newest={i === parts.length - 1 ? "" : undefined} style={i === parts.length - 1 ? { color: INK } : undefined}>{p}</span>
          </React.Fragment>
        ))}
      </span>
    </div>
  );
}

/** The feeds J ticked on that the card did not show before, as one small row. */
export function FeedExtras({ chat, coordName }: { chat: LaneChat; coordName?: (id: string) => string }) {
  const picks = useFeedPicks();
  const list = extrasOf(chat, picks, coordName);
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
          className="fixed z-[90] flex flex-col" style={{ left: at.x, top: at.y, width: 268, maxHeight: "min(440px, 70vh)", overflowY: "auto", background: "rgba(8,10,18,.97)", border: "1px solid rgba(255,255,255,.28)", borderRadius: 8, padding: "8px 10px", boxShadow: "0 6px 20px rgba(0,0,0,.6)", color: INK, fontSize: 12 }}>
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

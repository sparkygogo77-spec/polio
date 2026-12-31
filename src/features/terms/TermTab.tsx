"use client";
/**
 * 📖 TERMTABS: a new word in a message, and the small tab that explains it (J: "info tabs that i can close out and on
 * hover a rate bar comes out … bars along the side so it looks seamless but not too small").
 *
 * The tab opens above its word, so the message box below is never under it. The rail stands in its own room at the
 * tab's right side and slides out from behind it; that room takes no presses while the rail is in.
 */
import * as React from "react";
import { X } from "lucide-react";
import { Popover } from "@/core/ui/popover";
import { openPage } from "@/core/shell/workspacePages";
import { TOPIC_NAMES, type Term } from "./glossary";
import { RATE_WORDS, type Rating } from "./rules";
import { openTerm, rateTerm, showWords, shutTerm, useTerms } from "./store";

const RATINGS: readonly Rating[] = [1, 2, 3, 4, 5];
const TAB_W = 264, RAIL_W = 134, BAR_W = 20, BAR_H = 76;
const OPEN_MS = 220, SHUT_MS = 280;
const stop = (e: React.SyntheticEvent) => e.stopPropagation();

/** What his rating did, said back to him in the tab. */
function outcome(t: Term, r: Rating, known: boolean, days: number, level: number, was: number): string {
  if (level > was) return `Got it. Your ${TOPIC_NAMES[t.topic]} level is now ${level}, so easier words stop showing.`;
  if (r <= 2) return "Got it. This word won't be marked again.";
  if (r === 3) return "Good. It stays marked for now.";
  return known ? "You know this one now." : `It comes back in ${days} day${days === 1 ? "" : "s"}.`;
}

function RateBars({ out, rating, onRate }: { out: boolean; rating?: Rating; onRate: (n: Rating) => void }) {
  const [over, setOver] = React.useState<Rating | null>(null);
  const at = over ?? rating ?? 0;
  return (
    <div data-term-rail={out ? "out" : "in"} style={{ width: RAIL_W, alignSelf: "stretch", overflow: "hidden", pointerEvents: out ? "auto" : "none" }}>
      <div role="group" aria-label="How useful was this, 1 to 5" onPointerLeave={() => setOver(null)}
        className="flex h-full flex-col justify-end transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none"
        style={{ boxSizing: "border-box", padding: "10px 8px 8px 12px", gap: 6, borderRadius: "0 10px 10px 0", background: "rgba(16,13,36,.98)", border: "1px solid color-mix(in oklab, var(--accent) 45%, transparent)", borderLeft: 0, transform: out ? "none" : "translateX(-102%)", opacity: out ? 1 : 0 }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 2 }}>
          {RATINGS.map((n) => {
            const lit = n <= at;
            return (
              <button key={n} type="button" data-term-rate={n} aria-pressed={rating === n} aria-label={`${n} of 5: ${RATE_WORDS[n]}`} title={`${n} · ${RATE_WORDS[n]}`}
                onPointerEnter={() => setOver(n)} onFocus={() => setOver(n)} onBlur={() => setOver(null)} onClick={() => onRate(n)}
                className="outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
                style={{ width: BAR_W, height: BAR_H, padding: 0, border: 0, borderRadius: 4, background: "transparent", display: "flex", alignItems: "flex-end", cursor: "pointer" }}>
                <i aria-hidden className="transition-colors duration-100" style={{ display: "block", width: "100%", height: 28 + (n - 1) * 12, borderRadius: 4, background: lit ? "var(--accent)" : "rgba(255,255,255,.13)", boxShadow: rating === n ? "0 0 0 1.5px #fff" : undefined }} />
              </button>
            );
          })}
        </div>
        <span data-term-rate-word="" style={{ fontSize: 12, fontWeight: 700, lineHeight: "16px", color: at ? "#fff" : "#b9b3cc", whiteSpace: "nowrap" }}>{at ? RATE_WORDS[at as Rating] : "Rate it"}</span>
      </div>
    </div>
  );
}

export function TermTab({ term, onClose, onRated, pinned }: { term: Term; onClose: () => void; onRated: () => void; pinned: boolean }) {
  const { terms } = useTerms();
  const row = terms.rows[term.id], level = terms.levels[term.topic];
  const [over, setOver] = React.useState(false), [inside, setInside] = React.useState(false);
  const [was] = React.useState(level);
  const [said, setSaid] = React.useState<Rating | null>(null);
  const put = (n: Rating) => { rateTerm(term.id, n); setSaid(n); onRated(); };
  const days = Math.max(1, Math.round(((row?.next ?? 0) - Date.now()) / 86_400_000));
  return (
    <div data-term-tab={term.id} data-term-pinned={pinned ? "" : undefined} role="dialog" aria-label={`${term.word}: what it means`} tabIndex={-1}
      onPointerEnter={() => setOver(true)} onPointerLeave={() => setOver(false)} onFocus={() => setInside(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setInside(false); }}
      onKeyDown={(e) => { const n = Number(e.key); if (n >= 1 && n <= 5 && !e.altKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); put(n as Rating); } }}
      style={{ display: "flex", outline: "none", pointerEvents: "none" }}>
      <div style={{ position: "relative", zIndex: 1, width: TAB_W, boxSizing: "border-box", padding: "10px 12px 11px", borderRadius: 10, pointerEvents: "auto", background: "rgba(10,8,26,.98)", border: "1px solid color-mix(in oklab, var(--accent) 45%, transparent)", boxShadow: "0 0 16px color-mix(in oklab, var(--accent) 18%, transparent)", color: "#f6f1ff", fontSize: 13, lineHeight: 1.45, whiteSpace: "normal", textAlign: "left" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <b data-term-word="" style={{ minWidth: 0, flex: "1 1 auto", fontSize: 15, lineHeight: 1.25, overflowWrap: "anywhere" }}>{term.word}</b>
          <button type="button" data-term-close="" aria-label="Close" title="Close" onClick={onClose} className="rounded outline-none hover:bg-white/15 focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
            style={{ flex: "none", width: 24, height: 24, display: "grid", placeItems: "center", border: 0, color: "#d9d3ea", cursor: "pointer" }}><X size={15} aria-hidden /></button>
        </div>
        <div data-term-level={term.level} style={{ fontSize: 12, color: "#b9b3cc", marginBottom: 6 }}>{TOPIC_NAMES[term.topic]} · level {term.level} of 5</div>
        <div data-term-plain="">{term.plain}</div>
        {term.yours ? <div data-term-yours="" style={{ marginTop: 6, color: "color-mix(in oklab, var(--accent) 70%, #fff)" }}>In yours: {term.yours}</div> : null}
        {said ? <div role="status" data-term-said="" style={{ marginTop: 7, fontSize: 12, fontWeight: 700 }}>{outcome(term, said, !!row?.known, days, level, was)}</div> : null}
        <button type="button" data-term-more="" onClick={() => { showWords(true); openPage("/learn"); onClose(); }} className="outline-none hover:underline focus-visible:underline"
          style={{ marginTop: 7, padding: 0, border: 0, background: "transparent", color: "#b9b3cc", fontSize: 12, cursor: "pointer" }}>My words →</button>
      </div>
      <RateBars out={over || inside} rating={row?.r} onRate={put} />
    </div>
  );
}

/** One marked word. `chip`: drawn as a chip of the strip instead of an underline in the text. */
export function TermMark({ term, children, hover, chip = false }: { term: Term; children: React.ReactNode; hover: boolean; chip?: boolean }) {
  const [open, setOpen] = React.useState<"" | "peek" | "pinned">("");
  const rated = React.useRef(false), byKey = React.useRef(false), now = React.useRef(open);
  now.current = open;
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const wait = (f: (() => void) | null, ms = 0) => { if (timer.current) clearTimeout(timer.current); timer.current = f ? setTimeout(f, ms) : null; };
  const show = (how: "peek" | "pinned") => { wait(null); if (!now.current) { rated.current = false; openTerm(term.id); } setOpen(how); };
  const hide = (counts: boolean) => { wait(null); if (!now.current) return; now.current = ""; setOpen(""); shutTerm(term.id, rated.current, counts); };
  /* The message left the screen with the tab open: let its word go. */
  React.useEffect(() => () => { if (timer.current) clearTimeout(timer.current); if (now.current) shutTerm(term.id, true, false); }, [term.id]);
  const leave = (e: React.PointerEvent) => { if (e.pointerType !== "touch" && now.current !== "pinned") wait(() => hide(false), SHUT_MS); };
  const press = (e: React.SyntheticEvent) => { e.preventDefault(); e.stopPropagation(); if (now.current === "pinned") hide(true); else show("pinned"); };
  return (
    <Popover open={!!open} onOpenChange={(v) => { if (!v) hide(now.current === "pinned"); }} side="top" align="start"
      /* The tab draws its own card, so the shared frame is only its anchor. */
      className="w-auto max-w-none overflow-visible rounded-none border-0 bg-transparent! bg-none! p-0 shadow-none! [backdrop-filter:none]! [-webkit-backdrop-filter:none]! pointer-events-none"
      contentProps={{
        onPointerEnter: () => wait(null), onPointerLeave: leave,
        onClick: stop, onPointerDown: stop, onPointerUp: stop, onDoubleClick: stop, onKeyDown: stop, onKeyUp: stop,
        /* Pointing at a word must never take the caret out of the message box: only a press moves the focus. */
        onOpenAutoFocus: (e) => { e.preventDefault(); if (now.current === "pinned") (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>("[data-term-tab]")?.focus({ preventScroll: true }); },
        onCloseAutoFocus: (e) => { if (!byKey.current) e.preventDefault(); byKey.current = false; },
        onEscapeKeyDown: (e) => { e.stopPropagation(); byKey.current = now.current === "pinned"; now.current = now.current ? "pinned" : ""; },
      }}
      content={<TermTab term={term} pinned={open === "pinned"} onClose={() => hide(true)} onRated={() => { rated.current = true; }} />}>
      <span role="button" tabIndex={0} data-term={term.id} data-term-open={open || undefined} aria-label={`${term.word}: what it means`}
        onPointerEnter={(e) => { if (e.pointerType === "touch") return; if (now.current) wait(null); else if (hover) wait(() => show("peek"), OPEN_MS); }} onPointerLeave={leave}
        onPointerDown={stop} onClick={press} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") press(e); }}
        className="outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
        style={chip
          ? { display: "inline-block", padding: "2px 9px", borderRadius: 999, fontSize: 12, fontWeight: 700, lineHeight: "18px", cursor: "pointer", color: "#f6f1ff", border: "1px solid color-mix(in oklab, var(--accent) 55%, transparent)", background: open ? "color-mix(in oklab, var(--accent) 28%, transparent)" : "transparent" }
          : { borderRadius: 2, cursor: "help", textDecorationLine: "underline", textDecorationStyle: "dotted", textDecorationColor: "var(--accent)", textDecorationThickness: 2, textUnderlineOffset: 3, background: open ? "color-mix(in oklab, var(--accent) 22%, transparent)" : undefined }}>
        {children}
      </span>
    </Popover>
  );
}

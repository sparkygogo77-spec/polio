"use client";
/**
 * 🪟 PANEPOLISH (J, 29 Nov 2026: "especially whats on the rotating news line the information is alright but I think
 * that the thinking Im viewing could be more educational for me"): the news line of a pane, in the look the pane wears.
 *
 * "ticker" is today's line untouched (`feed`, the pane's own FeedLine). Every other mode reads the same steps and adds
 * what `teach.ts` knows: the kind of each step, in its colour, and why a chat does that kind of step.
 */
import * as React from "react";
import { create } from "zustand";
import type { NewsItem } from "./ticker";
import { NEWS_INK, newsSeconds } from "./ticker";
import { TEACH_INK, TEACH_VERB, TEACH_WHY, learnedOf, mixOf, teachOf, type Teach } from "./teach";
import { pickedOnce } from "@/features/agents/picks";
import { DEFAULT_HEAD_LOOK, DEFAULT_PANE_LOOK, HEAD_LOOK_KEY, PANE_LOOK_KEY, headLookOf, newsModeOf, paneLookOf, readLook, type HeadLook, type PaneLook } from "./paneLook";

const SANS = "'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif";
const DIM = "#a59fb8";

/** The looks in use, read once from this browser and changed from anywhere (a pick, a test). */
export const useLooks = create<{ pane: PaneLook; head: HeadLook; ready: boolean }>(() => ({ pane: paneLookOf(null), head: headLookOf(null), ready: false }));
export function usePaneLooks(): { pane: PaneLook; head: HeadLook } {
  const s = useLooks();
  React.useEffect(() => {
    /* J's picks land once over a look this browser kept from before them (`pickedOnce`); his switching after is kept. */
    try {
      if (pickedOnce("panepolish-1")) window.localStorage.setItem(PANE_LOOK_KEY, DEFAULT_PANE_LOOK);
      if (pickedOnce("panepolish-2")) window.localStorage.setItem(HEAD_LOOK_KEY, DEFAULT_HEAD_LOOK);
    } catch { /* storage shut: the defaults show anyway */ }
    const read = () => useLooks.setState({ pane: readLook(PANE_LOOK_KEY, paneLookOf), head: readLook(HEAD_LOOK_KEY, headLookOf), ready: true });
    if (!useLooks.getState().ready) read();
    /* Another tab, or a page that wrote the keys itself, says so with this event. */
    window.addEventListener("polio:looks", read);
    window.addEventListener("storage", read);
    return () => { window.removeEventListener("polio:looks", read); window.removeEventListener("storage", read); };
  }, []);
  return s;
}
export function setLooks(next: { pane?: PaneLook; head?: HeadLook }) {
  useLooks.setState({ ...next, ready: true });
  try { if (next.pane) window.localStorage.setItem(PANE_LOOK_KEY, next.pane); if (next.head) window.localStorage.setItem(HEAD_LOOK_KEY, next.head); } catch { /* shown, not kept */ }
}

const pill: React.CSSProperties = { boxSizing: "border-box", borderRadius: 10, background: "rgba(4,6,12,.74)", border: "1px solid rgba(255,255,255,.34)", textShadow: "none", font: `700 11px/1.25 ${SANS}`, minWidth: 0 };

function Chip({ t }: { t: Teach }) {
  return <span data-teach-chip={t.kind} style={{ background: TEACH_INK[t.kind] }}>{t.verb}</span>;
}

/** The rolling line, each step led by its kind and followed by why. */
function TeachTicker({ items, bar }: { items: { t: Teach; ink: string }[]; bar?: React.ReactNode }) {
  const secs = Math.max(10, newsSeconds(items.map((i) => ({ kind: "edit" as const, words: `${i.t.verb} ${i.t.what} ${i.t.why}` }))));
  const run = (copy: boolean) => items.map((it, i) => (
    <React.Fragment key={`${copy ? "b" : "a"}${i}`}>
      <span data-teach-item={copy ? undefined : it.t.kind} className="inline-flex items-center" style={{ gap: 5 }}>
        <b style={{ color: TEACH_INK[it.t.kind] }}>{it.t.verb}</b>
        <span style={{ color: it.ink }}>{it.t.what}</span>
        {it.t.why ? <i data-teach-why="" style={{ color: DIM, fontWeight: 600 }}>why: {it.t.why}</i> : null}
      </span>
      <span aria-hidden style={{ color: DIM, padding: "0 10px" }}>•</span>
    </React.Fragment>
  ));
  return (
    <div data-pane-news="teach" className="flex min-w-0 shrink-0 flex-col" style={{ ...pill, borderRadius: 999, padding: "0 9px", justifyContent: "center", minHeight: 20, overflow: "hidden" }}>
      <span className="relative block min-w-0 overflow-hidden whitespace-nowrap" style={{ maskImage: "linear-gradient(90deg, transparent, #000 10px, #000 calc(100% - 14px), transparent)" }}>
        <span data-news-run={secs} className="inline-flex whitespace-nowrap" style={{ animation: `polio-news-left ${secs}s linear infinite` }}>
          <span className="inline-flex">{run(false)}</span>
          <span aria-hidden className="inline-flex">{run(true)}</span>
        </span>
      </span>
      {bar}
    </div>
  );
}

export function PaneNews({ look, feed, news, steps, onOpen }: {
  look: PaneLook;
  /** Today's line (the pane's FeedLine), drawn as it is in "ticker" and above the extra line in "learned" and "mix". */
  feed: React.ReactNode;
  /** The news items (need line first), as the ticker shows them. */
  news: NewsItem[];
  /** The chat's steps, oldest first. */
  steps: readonly { at: number | string; text: string }[];
  onOpen?: () => void;
}) {
  const mode = newsModeOf(look);
  const items = React.useMemo(() => news.map((n) => ({ t: teachOf(n.words), ink: NEWS_INK[n.kind], kind: n.kind })).map((i) => (i.kind === "ask" || i.kind === "done" ? { ...i, t: { ...i.t, kind: i.kind, verb: TEACH_VERB[i.kind], why: TEACH_WHY[i.kind] } } : i)), [news]);
  if (mode === "ticker" || !items.length) return <>{feed}</>;
  const now = items[0]!;
  const press = { role: onOpen ? "button" as const : undefined, tabIndex: onOpen ? 0 : undefined, onClick: (e: React.MouseEvent) => { e.stopPropagation(); onOpen?.(); } };

  if (mode === "teach") return <span {...press} data-pane-news-wrap="teach" className="block min-w-0"><TeachTicker items={items} /></span>;

  if (mode === "why") {
    return (
      <div {...press} data-pane-news="why" key={now.t.what} data-teach-in="" className="flex min-w-0 shrink-0 flex-col" style={{ ...pill, padding: "4px 8px", gap: 2 }} title={now.t.what}>
        <span className="flex min-w-0 items-center" style={{ gap: 6 }}><Chip t={now.t} /><span data-teach-what="" className="min-w-0 flex-1 truncate" style={{ color: now.ink }}>{now.t.what}</span></span>
        {now.t.why ? <span data-teach-why="" className="min-w-0" style={{ color: DIM, fontWeight: 600, fontSize: 10.5, lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>Why: {now.t.why}.</span> : null}
      </div>
    );
  }

  if (mode === "ladder") {
    return (
      <ol {...press} data-pane-news="ladder" className="m-0 flex min-w-0 shrink-0 list-none flex-col" style={{ ...pill, padding: "4px 8px", gap: 3 }}>
        {items.slice(0, 3).map((it, i) => (
          <li key={it.t.what} data-teach-step={it.t.kind} data-teach-in={i === 0 ? "" : undefined} className="flex min-w-0 items-center" style={{ gap: 6, opacity: i === 0 ? 1 : i === 1 ? 0.72 : 0.5 }} title={it.t.why ? `${it.t.verb}: ${it.t.why}` : it.t.verb}>
            <span aria-hidden className="shrink-0 rounded-full" style={{ width: 7, height: 7, background: TEACH_INK[it.t.kind], boxShadow: i === 0 ? `0 0 6px ${TEACH_INK[it.t.kind]}` : undefined }} />
            <b className="shrink-0" style={{ color: TEACH_INK[it.t.kind], fontSize: 10, width: 54 }}>{it.t.verb}</b>
            <span className="min-w-0 flex-1 truncate" style={{ color: it.ink, fontWeight: i === 0 ? 700 : 600 }}>{it.t.what}</span>
          </li>
        ))}
      </ol>
    );
  }

  if (mode === "learned") {
    const learned = learnedOf(steps);
    const line = learned || (now.t.why ? `${now.t.verb}: ${now.t.why}` : "");
    return (
      <>
        {feed}
        {line ? (
          <div data-pane-news="learned" data-learned={learned ? "found" : "why"} className="flex min-w-0 shrink-0 items-start" style={{ ...pill, padding: "3px 8px", gap: 6, borderColor: learned ? "rgba(255,214,102,.6)" : "rgba(255,255,255,.22)" }} title={line}>
            <b className="shrink-0" style={{ color: learned ? "#ffd666" : TEACH_INK[now.t.kind], fontSize: 10 }}>{learned ? "Learned" : "Why"}</b>
            <span className="min-w-0 flex-1" style={{ color: "#efeaff", fontWeight: 600, fontSize: 10.5, lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{learned ? line : now.t.why}</span>
          </div>
        ) : null}
      </>
    );
  }

  if (mode === "chip") {
    return (
      <div {...press} data-pane-news="chip" key={now.t.what} data-teach-in="" className="flex min-w-0 shrink-0 items-center" style={{ ...pill, borderRadius: 999, height: 20, padding: "0 9px 0 4px", gap: 6 }} title={now.t.why ? `${now.t.what}\nWhy: ${now.t.why}.` : now.t.what}>
        <Chip t={now.t} /><span data-teach-what="" className="min-w-0 flex-1 truncate" style={{ color: now.ink }}>{now.t.what}</span>
      </div>
    );
  }

  /* mix */
  const mix = mixOf(steps.slice(-12)).filter((m) => m.kind !== "work");
  const top = mix[0];
  return (
    <TeachTicker items={items} bar={mix.length ? (
      <span data-teach-mix={mix.map((m) => `${m.kind}:${m.n}`).join(" ")} className="flex min-w-0 items-center" style={{ gap: 6, padding: "1px 0 4px" }} title={mix.map((m) => `${TEACH_VERB[m.kind]} ${Math.round(m.share * 100)}%`).join(" · ")}>
        <span className="flex min-w-0 flex-1 overflow-hidden" style={{ height: 4, borderRadius: 2, background: "rgba(255,255,255,.12)" }}>
          {mix.map((m) => <i key={m.kind} style={{ flex: `${m.n} 0 0`, background: TEACH_INK[m.kind] }} />)}
        </span>
        {top ? <span className="shrink-0" style={{ color: TEACH_INK[top.kind], fontSize: 9.5 }}>mostly {TEACH_VERB[top.kind].toLowerCase()}</span> : null}
      </span>
    ) : undefined} />
  );
}

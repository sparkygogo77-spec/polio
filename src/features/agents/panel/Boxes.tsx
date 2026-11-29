"use client";
/**
 * 🪐 SKY (J's Mark up, 18 Nov 2026, edit 13): "all of these should be clearly connected as 3 equal boxes that will
 * represent where question images / iterations of all types will show up instead of on the board; say they are all
 * big" (his words were cut there; GUESS: always three, side by side, as wide as the box).
 *
 * Three equal big boxes above the message box, always there. What fills them, in order: Mark up's kept edits (each
 * its chip, × drops it), then the open picture questions and rounds (their first picture; a press opens them). More
 * than three: the third says how many more wait. An empty box says what lands in it.
 *
 * 🎞️ STRIP (J, 18 Nov 2026): the strip is the one place rounds show (no picture per chat). Newest first, left to
 * right; more than fit page three at a time (no "+n", no scroll bar: 🪟 PANEPOLISH). Each picture wears its chat's pane border (state colour, pane frame)
 * and nothing else, with the chat's icon in its top-left corner; under it the round's title, cut short, whole on hover.
 */
import * as React from "react";
import { BoxChip } from "@/features/markup/Chip";
import { rowWords, type Edit } from "@/features/markup/edits";
import { shownN } from "@/features/markup/kept";

const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
export const BOX_COUNT = 3;
export const BOX_H = 76;

/** A picture question or round, as a box shows it: its picture (an image URL, or "" for none) and its title. */
export interface BoxPicture {
  id: string; kind: "question" | "round"; title: string; src: string;
  /** 🎞️ STRIP: the chat that made it: its pane's border colour, its icon and name. Left out: the plain frame. */
  frame?: string; icon?: string; who?: string;
}
/** 🎞️ STRIP: the border every chat pane wears (manager RING.pane, RING.paneRadius). */
export const PANE_BORDER = 2, PANE_RADIUS = 8;

export type BoxItem = { kind: "edit"; edit: Edit; n: number; picture?: string | null } | { kind: "picture"; p: BoxPicture };

/** What the three boxes hold, in order: the kept edits first, then the pictures. */
export function boxItems(edits: Edit[], pics: Record<string, { chip?: string | null } | undefined>, pictures: BoxPicture[]): BoxItem[] {
  return [
    ...edits.map((edit, i) => ({ kind: "edit" as const, edit, n: shownN(i), picture: pics[edit.id]?.chip ?? null })),
    ...pictures.map((p) => ({ kind: "picture" as const, p })),
  ];
}

export function Boxes({ items, colour, failed, onRemove, onOpenEdit, onOpenPicture, wrap = false }: {
  items: BoxItem[];
  colour: { inner: string; outer: string };
  failed?: boolean;
  onRemove: (id: Edit["id"]) => void;
  onOpenEdit: () => void;
  onOpenPicture?: (id: string) => void;
  /** 🎛️ PANEL2: at the foot of the conversation: rows of three, no sideways scroll, no empty boxes. */
  wrap?: boolean;
}) {
  const edits = items.filter((x) => x.kind === "edit").length;
  /* 🎞️ STRIP: every item gets a box, three across in view; past three the strip scrolls sideways. */
  const slots = wrap ? items.length : Math.max(BOX_COUNT, items.length);
  /* 🪟 PANEPOLISH (J, 29 Nov: "i dont like the scroll bars in the c panel especially that horizontal one"): the strip
     pages three at a time (‹ ›, the wheel, or a swipe); no scroll bar under it. Every box stays in the strip. */
  const strip = React.useRef<HTMLDivElement>(null);
  const pages = wrap ? 1 : Math.ceil(slots / BOX_COUNT);
  const [page, setPage] = React.useState(0);
  const at = Math.min(page, pages - 1);
  const go = React.useCallback((to: number) => {
    const el = strip.current, n = Math.max(0, Math.min(pages - 1, to));
    setPage(n);
    if (el) el.scrollTo({ left: n * (el.clientWidth + 6), behavior: "smooth" });
  }, [pages]);
  const wheelAt = React.useRef(0);
  const pageKey = (side: "left" | "right"): React.CSSProperties => ({ position: "absolute", [side]: -2, top: 2, height: BOX_H, width: 16, zIndex: 3, display: "flex", alignItems: "center", justifyContent: "center", border: 0, padding: 0, borderRadius: 6, cursor: "pointer", color: "#fff", fontSize: 15, fontWeight: 900, lineHeight: 1, background: `linear-gradient(${side === "left" ? 90 : 270}deg, rgba(0,0,0,.82), rgba(0,0,0,0))`, textShadow: `0 0 6px ${colour.inner}` });
  return (
    <div data-void-strip="" data-void-pages={pages} data-void-page={at + 1} style={{ position: "relative" }}>
    {pages > 1 && at > 0 ? <button type="button" data-void-page-key="back" aria-label="The three before" title="The three before" onClick={(e) => { e.stopPropagation(); go(at - 1); }} style={pageKey("left")}>‹</button> : null}
    {pages > 1 && at < pages - 1 ? <button type="button" data-void-page-key="on" aria-label={`The next three (${at + 1} of ${pages})`} title={`The next three (${at + 1} of ${pages})`} onClick={(e) => { e.stopPropagation(); go(at + 1); }} style={pageKey("right")}>›</button> : null}
    {pages > 1 ? <span data-void-page-dots="" aria-hidden style={{ position: "absolute", left: 0, right: 0, bottom: -3, zIndex: 3, display: "flex", justifyContent: "center", gap: 4, pointerEvents: "none" }}>{Array.from({ length: pages }, (_, i) => <i key={i} style={{ width: i === at ? 10 : 4, height: 3, borderRadius: 2, background: i === at ? colour.inner : "rgba(255,255,255,.4)", transition: "width .15s" }} />)}</span> : null}
    <div ref={strip} data-void-boxes={items.length} data-void-chips={edits || undefined} data-void-chips-failed={failed && edits ? "" : undefined}
      onWheel={(e) => { const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX; if (pages > 1 && Math.abs(d) > 4 && e.timeStamp - wheelAt.current > 260) { wheelAt.current = e.timeStamp; go(at + (d > 0 ? 1 : -1)); } }}
      style={wrap ? { display: "grid", gridTemplateColumns: `repeat(${BOX_COUNT}, minmax(0, 1fr))`, gap: 6, padding: "2px 0 4px" } : { display: "grid", gridAutoFlow: "column", gridAutoColumns: `calc((100% - ${(BOX_COUNT - 1) * 6}px) / ${BOX_COUNT})`, gap: 6, overflowX: "hidden", overflowY: "hidden", padding: "2px 0 4px", scrollbarWidth: "none" }}>
      {Array.from({ length: slots }, (_, i) => {
        const it = items[i];
        const frame: React.CSSProperties = { position: "relative", boxSizing: "border-box", height: BOX_H, minWidth: 0, borderRadius: 9, overflow: "hidden", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, padding: 5, fontFamily: mono };
        if (!it) {
          return (
            <div key={`empty:${i}`} data-void-box={i + 1} data-void-box-kind="empty" style={{ ...frame, border: `1px dashed ${colour.outer}66`, background: "rgba(0,0,0,.25)", color: "#8f899e", fontSize: 9.5, textAlign: "center", lineHeight: 1.3 }}>
              {i === 0 ? "Mark ups, question pictures and rounds land here" : ""}
            </div>
          );
        }
        if (it.kind === "edit") {
          return (
            <div key={it.edit.id} data-void-box={i + 1} data-void-box-kind="edit" style={{ ...frame, border: `1px solid ${colour.inner}`, background: "rgba(0,0,0,.55)", boxShadow: `0 0 8px ${colour.outer}55` }}>
              <BoxChip n={it.n} edit={it.edit} picture={it.picture} words={rowWords(it.edit)} onRemove={() => onRemove(it.edit.id)} onOpen={onOpenEdit} />
              <span style={{ maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 9.5, color: "#c9c6d6" }}>{rowWords(it.edit)}</span>
            </div>
          );
        }
        const p = it.p;
        const edge = p.frame ?? (p.kind === "round" ? "#9fe3ff" : "#ff8a8a");
        return (
          <button key={p.id} type="button" data-void-box={i + 1} data-void-box-kind={p.kind} data-void-box-id={p.id} data-void-box-who={p.who ?? undefined} title={p.who ? `${p.title} (${p.who})` : p.title} onClick={() => onOpenPicture?.(p.id)}
            style={{ ...frame, borderRadius: p.frame ? PANE_RADIUS : 9, border: `${p.frame ? PANE_BORDER : 1}px solid ${edge}`, background: "#000", color: "#fff", cursor: onOpenPicture ? "pointer" : "default" }}>
            {p.src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.src} alt="" loading="lazy" draggable={false} onError={(e) => { e.currentTarget.style.display = "none"; }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.85 }} />
            ) : null}
            {p.icon ? <span data-void-box-icon="" aria-hidden style={{ position: "absolute", left: 3, top: 3, zIndex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12, lineHeight: 1, padding: "2px 3px", borderRadius: 5, background: "rgba(255,255,255,.86)", boxShadow: "0 0 0 1px rgba(0,0,0,.3)" }}>{p.icon}</span> : null}
            <span data-void-box-label="" style={{ position: "relative", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 9.5, fontWeight: 800, padding: "1px 4px", borderRadius: 4, background: "rgba(0,0,0,.6)", alignSelf: "stretch", textAlign: "center", marginTop: "auto" }}>
              {p.kind === "round" ? "" : "Question · "}{p.title}
            </span>
          </button>
        );
      })}
    </div>
    </div>
  );
}


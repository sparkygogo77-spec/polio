"use client";
/** 🧭 The foot of a long list (Lanterns → Questions and Feed): how much of it is out, Show more, Show all. */
import * as React from "react";
import { rowWindow, ROWS } from "./rowWindow";
import type { FeedView } from "@/features/feed/FeedView";

const DIM = "#a9b6c8", INK = "#f6f1ff", EDGE = "rgba(190,200,255,0.16)", SANS = "Inter, system-ui, sans-serif";
const key: React.CSSProperties = { cursor: "pointer", height: 30, padding: "0 12px", borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(255,255,255,.06)", color: INK, font: `700 12px ${SANS}` };

export function MoreRows({ shown, more, total, onShow }: { shown: number; more: number; total: number; onShow: (n: number) => void }) {
  if (!more) return null;
  return (
    <div data-more-rows={total - shown} style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "4px 0" }}>
      <span aria-live="polite" style={{ color: DIM, font: `600 12px ${SANS}` }}>{shown} of {total}</span>
      <button type="button" data-more-rows-next="" className="tactile" onClick={() => onShow(shown + more)} style={key}>Show {more} more</button>
      {total - shown > more ? <button type="button" data-more-rows-all="" className="tactile" onClick={() => onShow(total)} style={{ ...key, background: "transparent", color: DIM }}>Show all</button> : null}
    </div>
  );
}

type El = React.ReactElement<{ children?: React.ReactNode; "data-feed-list"?: string }>;
/** The Feed's tree with only its first cards: the others are cut before React ever mounts them. */
export function cutFeed(tree: React.ReactElement, asked: number, onShow: (n: number) => void): React.ReactElement {
  const root = tree as El;
  const parts = React.Children.toArray(root.props.children);
  const i = parts.findIndex((p) => React.isValidElement(p) && (p as El).props["data-feed-list"] !== undefined);
  const list = parts[i] as El | undefined, cards = list?.props.children;
  if (!list || !Array.isArray(cards)) return tree;
  const { shown, more } = rowWindow(asked, cards.length);
  if (!more) return tree;
  parts[i] = React.cloneElement(list, {}, cards.slice(0, shown));
  parts.splice(i + 1, 0, <MoreRows key="more-rows" shown={shown} more={more} total={cards.length} onShow={onShow} />);
  return React.cloneElement(root, {}, parts);
}

/** The Feed (features/feed), windowed. It is called, not mounted, so its list can be cut; its hooks run as this component's own. */
export function windowed(view: typeof FeedView): typeof FeedView {
  return function WindowedFeed(props) {
    const [asked, setAsked] = React.useState(ROWS);
    return cutFeed(view(props), asked, setAsked);
  };
}

"use client";
/**
 * 📑 PROPERPAGES: a page's thumbnail, drawn live from what the page holds (never a stock icon): the chats as panes in
 * their own colours with their state on the edge, the notes as lines with the answered ones lit, the questions as cards
 * with their first picture, the start cards with their play mark, the usage as the last hour's line. It fills its box.
 */
import * as React from "react";
import { STATE_COLOUR, type LaneChat } from "../lanes";
import { paneFill } from "../panel/paneFill";
import { AskPic } from "@/features/rounds/AskPic";
import { PAGE, linePoints, type PageId } from "./pages";

export interface ThumbFacts {
  chats: readonly { id: string; state: LaneChat["state"]; tone: string }[];
  notes: readonly { len: number; done: boolean }[];
  asks: readonly { id: string; tone: string; pic?: string }[];
  start: number;
  usage: readonly number[];
  /** 📖 The All chats page: its newest chats, who started each and how it stands. */
  agents: readonly { id: string; tone: string; edge: string }[];
}

/** How many a thumbnail draws at most; the count beside it says the rest. */
const MOST = 6;
const cell: React.CSSProperties = { minWidth: 0, minHeight: 0, borderRadius: 2, overflow: "hidden" };
const grid = (n: number, cols: number): React.CSSProperties => ({ display: "grid", width: "100%", height: "100%", gap: 2, gridTemplateColumns: `repeat(${Math.min(cols, Math.max(1, n))}, minmax(0, 1fr))`, gridAutoRows: "minmax(0, 1fr)" });

export function Thumb({ page, facts }: { page: PageId; facts: ThumbFacts }) {
  const c = PAGE[page].colour;
  const none = <span aria-hidden data-thumb-empty="" style={{ display: "block", width: "100%", height: "100%", borderRadius: 2, border: `1px dashed ${c}66` }} />;
  if (page === "chats") {
    const list = facts.chats.slice(0, MOST);
    return !list.length ? none : <span aria-hidden style={grid(list.length, 3)}>{list.map((x) => <i key={x.id} style={{ ...cell, background: paneFill(x.tone), border: `1px solid ${STATE_COLOUR[x.state]}`, borderLeftWidth: 3 }} />)}</span>;
  }
  if (page === "agents") {
    /* The page in small: its list down the left, a chat's words at the right. */
    const list = facts.agents.slice(0, 4);
    return !list.length ? none : <span aria-hidden style={{ display: "flex", gap: 3, width: "100%", height: "100%" }}>
      <span style={{ flex: "0 0 38%", display: "flex", flexDirection: "column", gap: 2 }}>{list.map((x) => <i key={x.id} style={{ ...cell, flex: "1 1 0", maxHeight: 9, background: paneFill(x.tone), borderLeft: `3px solid ${x.edge}` }} />)}</span>
      <span style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "space-evenly", paddingLeft: 3, borderLeft: `1px solid ${c}66` }}>{[92, 70, 84, 46].map((w) => <i key={w} style={{ height: 2, borderRadius: 1, width: `${w}%`, background: c }} />)}</span>
    </span>;
  }
  if (page === "hub") {
    /* The page in small: who is working along the top, the group chat's lines under them. */
    const live = facts.chats.filter((x) => x.state === "work").slice(0, 4);
    return <span aria-hidden style={{ display: "flex", flexDirection: "column", gap: 3, width: "100%", height: "100%" }}>
      <span style={{ flex: "0 0 38%", display: "flex", gap: 2 }}>{live.length ? live.map((x) => <i key={x.id} style={{ ...cell, flex: "1 1 0", background: paneFill(x.tone), borderBottom: `2px solid ${STATE_COLOUR.work}` }} />) : <i style={{ ...cell, flex: "1 1 0", border: `1px dashed ${c}66` }} />}</span>
      <span style={{ flex: "1 1 0", minHeight: 0, display: "flex", flexDirection: "column", justifyContent: "space-evenly" }}>{[[0, 64], [30, 70], [0, 48]].map(([x, w], i) => <i key={i} style={{ height: 2, borderRadius: 1, marginLeft: `${x}%`, width: `${w}%`, background: c }} />)}</span>
    </span>;
  }
  if (page === "notes") {
    const list = facts.notes.slice(0, 5);
    return !list.length ? none : <span aria-hidden style={{ display: "flex", flexDirection: "column", justifyContent: "space-evenly", width: "100%", height: "100%" }}>{list.map((n, i) => <i key={i} style={{ height: 2, borderRadius: 1, width: `${Math.max(22, Math.min(100, n.len * 1.4))}%`, background: c, opacity: n.done ? 1 : 0.42 }} />)}</span>;
  }
  if (page === "questions") {
    const list = facts.asks.slice(0, 3);
    return !list.length ? none : <span aria-hidden style={grid(list.length, 3)}>{list.map((a) => <i key={a.id} className="grid place-items-center" style={{ ...cell, background: paneFill(a.tone), border: `1px solid ${a.tone}`, color: "#fff", font: "900 10px/1 Inter, system-ui, sans-serif" }}>{a.pic ? <AskPic src={a.pic} style={{ width: "100%", height: "100%" }} /> : "?"}</i>)}</span>;
  }
  if (page === "start") {
    const n = Math.min(MOST, facts.start);
    return !n ? none : <span aria-hidden style={grid(n, 3)}>{Array.from({ length: n }, (_, i) => <i key={i} className="grid place-items-center" style={{ ...cell, background: paneFill(c, 0.34), border: `1px solid ${c}` }}><svg viewBox="0 0 8 8" style={{ height: "62%", maxHeight: 12 }}><path d="M2 1l5 3-5 3z" fill="#fff" /></svg></i>)}</span>;
  }
  if (!facts.usage.some((v) => v > 0)) return none;
  const pts = linePoints(facts.usage, 60, 22);
  return (
    <svg aria-hidden viewBox="0 -1 60 24" preserveAspectRatio="none" style={{ display: "block", width: "100%", height: "100%" }}>
      <polygon points={`0,23 ${pts} 60,23`} fill={c} opacity={0.22} />
      <polyline points={pts} fill="none" stroke={c} strokeWidth={1.6} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

"use client";
/**
 * 📑 PROPERPAGES, the Usage page: the live chart (📈 USAGELIVE's own, moved here from under the head), then one small
 * row per chat, the biggest spender first: its line, what it spent in all and in the last 10 minutes. A press opens the
 * chat's whole card right of the panel, as a pane's token line does.
 */
import * as React from "react";
import { cardFacts, cardSpark } from "../../usage/cardFacts";
import { openUsage } from "../../usage/UsageStrip";
import { ColumnGraph } from "../graphs/ColumnGraph";
import { tok } from "../graph/tokenLay";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { DIM, List, Quiet, rowLook } from "./parts";

export interface UsageChat { id: string; label: string; emoji: string; colour: string }

export function UsagePage({ chats, tone, now }: { chats: readonly UsageChat[]; tone: string; now: number }) {
  useTokensLive();
  const byId = useTokenStore((s) => s.byId);
  const read = useTokenStore((s) => s.read);
  const rows = chats.map((c) => ({ c, f: cardFacts(byId[c.id], null, now) })).sort((a, b) => b.f.total - a.f.total);
  return (
    <List name="usage">
      <ColumnGraph chats={chats} tone={tone} />
      {read && !read.ok ? <Quiet>Start the Polio Helper on this PC to see each chat&apos;s tokens.</Quiet> : null}
      {rows.map(({ c, f }) => (
        <button key={c.id} type="button" data-cpage-usage={c.id} title={`${c.label}: open its whole card`} onClick={() => openUsage(c.id)} className="flex shrink-0 items-center text-left" style={{ ...rowLook(c.colour), gap: 8, cursor: "pointer" }}>
          <span className="min-w-0 truncate" style={{ flex: "1 1 80px", fontWeight: 700 }}>{c.label}</span>
          <svg aria-hidden viewBox="0 -1 70 20" preserveAspectRatio="none" style={{ flex: "1 1 60px", minWidth: 30, height: 18 }}><polyline points={cardSpark(byId[c.id], 70, 18).line} fill="none" stroke={c.colour} strokeWidth={1.5} vectorEffect="non-scaling-stroke" /></svg>
          <span style={{ flex: "none", minWidth: 62, textAlign: "right" }}><b style={{ color: c.colour }}>{f.has ? tok(f.total) : "–"}</b><span style={{ display: "block", fontSize: 10, lineHeight: "12px", color: f.spiking ? "#ff9a7d" : DIM }}>{f.recent ? `+${tok(f.recent)} in 10m` : "quiet"}</span></span>
        </button>
      ))}
      {!rows.length ? <Quiet>No chat in this panel.</Quiet> : null}
    </List>
  );
}

"use client";
/**
 * 📑 PROPERPAGES, the Usage page: the live chart (📈 USAGELIVE's own, moved here from under the head), then one small
 * bar per chat (📊 USAGELINES, J 12 Dec: "sized from the left based on token count and listed by recency"): as long as its
 * tokens, in its colour, the newest first, its turns and the average along it. A press opens the chat's whole card right of
 * the panel, as a pane's token line does; ▾ opens what it did, in order.
 */
import * as React from "react";
import { cardFacts } from "../../usage/cardFacts";
import { TokenBar } from "../../usage/live/Bars";
import { openUsage } from "../../usage/UsageStrip";
import { ColumnGraph } from "../graphs/ColumnGraph";
import { tok } from "../graph/tokenLay";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { List, Quiet } from "./parts";

export interface UsageChat { id: string; label: string; emoji: string; colour: string }

export function UsagePage({ chats, tone, now }: { chats: readonly UsageChat[]; tone: string; now: number }) {
  useTokensLive();
  const byId = useTokenStore((s) => s.byId);
  const read = useTokenStore((s) => s.read);
  const rows = chats.map((c) => ({ c, f: cardFacts(byId[c.id], null, now) })).sort((a, b) => (byId[b.c.id]?.steps.at(-1)?.at ?? 0) - (byId[a.c.id]?.steps.at(-1)?.at ?? 0));
  const most = Math.max(1, ...rows.map((r) => r.f.total));
  return (
    <List name="usage">
      <ColumnGraph chats={chats} tone={tone} />
      {read && !read.ok ? <Quiet>Start the Polio Helper on this PC to see each chat&apos;s tokens.</Quiet> : null}
      {rows.map(({ c, f }) => (
        <TokenBar key={c.id} chat={{ ...c, tokens: f.total, steps: byId[c.id]?.steps ?? null }} most={most} press={c.id} title={`${c.label}: open its whole card`} onCard={() => openUsage(c.id)}
          info={f.has ? <>{f.turns} turn{f.turns === 1 ? "" : "s"} · {tok(f.turns ? f.total / f.turns : 0)} a turn · <span style={{ color: f.spiking ? "#ff9a7d" : undefined }}>{f.recent ? `+${tok(f.recent)} in 10m` : "quiet"}</span></> : "no step in the last day"} />
      ))}
      {!rows.length ? <Quiet>No chat in this panel.</Quiet> : null}
    </List>
  );
}

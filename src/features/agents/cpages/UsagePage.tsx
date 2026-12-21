"use client";
/**
 * 📑 PROPERPAGES, the Usage page: the live chart (📈 USAGELIVE's own, moved here from under the head), then one small
 * bar per chat (📊 USAGELINES, J 12 Dec: "sized from the left based on token count and listed by recency"): as long as its
 * tokens, in its colour, the newest first, its turns and the average along it. A press opens the chat's whole card right of
 * the panel, as a pane's token line does; ▾ opens what it did, in order.
 */
import { useState } from "react";
import { Button, VirtualList } from "@/core/ui";
import { useUsageFeed } from "../coordpanel/UsageStrip";
import { aggregateUsage, classifyModel, filters, matchesFilter, models, type Filter, type Session } from "./modelUsage";
import { cardFacts } from "../../usage/cardFacts";
import { TokenBar } from "../../usage/live/Bars";
import { openUsage } from "../../usage/UsageStrip";
import { ColumnGraph } from "../graphs/ColumnGraph";
import { tok, type TokenChat } from "../graph/tokenLay";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { List, Quiet, rowLook, SOFT, DIM } from "./parts";

export interface UsageChat { id: string; label: string; emoji: string; colour: string }

export function mergeUsageChats(
  chats: readonly UsageChat[], index: ReadonlyMap<string, Session>,
  byId: Record<string, TokenChat>, now: number,
) {
  const merged = new Map<string, UsageChat>();
  for (const c of chats) if (typeof c?.id === "string" && c.id.trim()) merged.set(c.id, c);
  for (const [id, session] of index) {
    if (merged.has(id)) continue;
    const { icon, colour } = models[classifyModel(session)];
    const meta = session as Session & { sessionName?: string; name?: string; code?: string };
    const name = [meta.sessionName, meta.name, meta.code].find(v => typeof v === "string" && v.trim())?.trim();
    merged.set(id, { id, label: name || id, emoji: icon, colour });
  }
  return Array.from(merged.values(), c => {
    const session: Session = index.get(c.id) ?? byId[c.id] ?? { id: c.id };
    const f = cardFacts(byId[c.id], null, now);
    return { c, session, f, tokens: session.total ?? session.tokens ?? f.total };
  });
}

const percent = (value: number | null) => value === null ? "—" : Math.round(value) + "%";
const amount = (value: number | null) => value === null ? "—" : tok(value);

function Comparison({ data, tone }: { data: ReturnType<typeof aggregateUsage>; tone: string }) {
  const max = Math.max(1, ...data.rows.map(r => r.total));
  return (
    <section aria-label="Cross-model comparison" className="tabular-nums" style={rowLook(tone)}>
      <div className="flex justify-between gap-2">
        <b>Cross-model comparison</b><b title={data.total.toLocaleString()}>{tok(data.total)} tokens</b>
      </div>
      <div className="my-2 flex h-2 overflow-hidden rounded-full bg-white/10">
        {data.rows.map(r => <span key={r.key} title={r.name + " · " + percent(r.share)}
          style={{ width: r.share + "%", background: r.colour }} />)}
      </div>
      {data.rows.map(r => (
        <div key={r.key} data-model-usage={r.key} className="py-0.5 text-plain"
          title={`${r.active} active · ${r.idle} idle · ${r.returned} returned\n${amount(r.input)} input incl. cache · ${amount(r.out)} output · ${amount(r.perActive)} per active chat\n${tok(r.recent)} in 10 min · ${percent(r.peak)} peak context`}>
          <div className="flex flex-wrap items-center gap-1.5">
            <b className="flex w-28 shrink-0 items-center gap-1 whitespace-nowrap" style={{ color: r.colour }}>
              <span aria-hidden className="size-1.5 rounded-full bg-current" />{r.icon} {r.name}
            </b>
            <span className="rounded-full px-1.5 text-small" style={{ color: r.active ? r.colour : DIM, background: r.colour + "18" }}>{r.active ? "live" : "idle"}</span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full" style={{ background: r.colour, width: r.total / max * 100 + "%" }} />
            </div>
            <b title={r.total.toLocaleString() + " tokens"}>{tok(r.total)}</b>
            <span className="w-8 text-right" style={{ color: SOFT }}>{percent(r.share)}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-1 text-small" style={{ color: SOFT }}>
            <span>{percent(r.outputShare)} out</span><span>{r.turns} turns</span><span>{amount(r.perTurn)}/turn</span>
            <span>+{tok(r.recent)}/10m</span>
            <span className="rounded bg-white/5 px-1">ctx {percent(r.average)} · wk {percent(r.weekly)}</span>
          </div>
        </div>
      ))}
    </section>
  );
}

export function UsagePage({ chats, tone, now }: { chats: readonly UsageChat[]; tone: string; now: number }) {
  useTokensLive();
  const byId = useTokenStore((s) => s.byId);
  const read = useTokenStore((s) => s.read);
  const [filter, setFilter] = useState<Filter>("All");
  const { raw, index } = useUsageFeed();
  const all = mergeUsageChats(chats, index, byId, now);
  const data = aggregateUsage(all.map(r => r.session), now, raw.providers);
  const rows = all.filter(r => matchesFilter(classifyModel(r.session), filter))
    .sort((a, b) => (byId[b.c.id]?.steps.at(-1)?.at ?? 0) - (byId[a.c.id]?.steps.at(-1)?.at ?? 0) || a.c.id.localeCompare(b.c.id));
  const most = rows.reduce((max, r) => Math.max(max, r.tokens), 1);
  return (
    <List name="usage">
      <Comparison data={data} tone={tone} />
      <div role="group" aria-label="Filter chats by model" className="flex flex-wrap gap-1">
        {filters.map(name => <Button key={name} size="xs" variant={name === filter ? "primary" : "ghost"}
          aria-pressed={name === filter} onClick={() => setFilter(name)}>{name}</Button>)}
      </div>
      <div className="min-w-0 overflow-x-auto">
        <ColumnGraph chats={rows.map(r => r.c)} tone={tone} />
      </div>
      {read && !read.ok ? <Quiet>Start the Polio Helper on this PC to see each chat&apos;s tokens.</Quiet> : null}
      <VirtualList className="h-auto max-h-[55vh]" items={rows} getKey={r => r.c.id} renderItem={({ c, f, tokens }) => (
        <TokenBar key={c.id} chat={{ ...c, tokens, steps: byId[c.id]?.steps ?? null }} most={most} press={c.id} title={`${c.label}: open its whole card`} onCard={() => openUsage(c.id)}
          info={f.has ? <>{f.turns} turn{f.turns === 1 ? "" : "s"} · {tok(f.turns ? f.total / f.turns : 0)} a turn · <span style={{ color: f.spiking ? "#ff9a7d" : undefined }}>{f.recent ? `+${tok(f.recent)} in 10m` : "quiet"}</span></> : tokens ? "No step detail" : "no step in the last day"} />
      )} />
      {!rows.length ? <Quiet>{filter === "All" ? "No chat in this panel." : `No ${filter} chats in this panel.`}</Quiet> : null}
    </List>
  );
}

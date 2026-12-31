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
import { displayChatTitle, isRawChatId } from "../desktopTitle";
import { NO_NAME } from "./agentchats/rules";
import { aggregateUsage, classifyModel, comparison, filters, matchesFilter, models, talkRows, usageWindows, type UsageWindow, type Filter, type Session, type UsageFeed } from "./modelUsage";
import { cardFacts } from "../../usage/cardFacts";
import { TokenBar } from "../../usage/live/Bars";
import { openUsage } from "../../usage/UsageStrip";
import { ColumnGraph } from "../graphs/ColumnGraph";
import { tok, type TokenChat } from "../graph/tokenLay";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { List, Quiet, rowLook, SOFT } from "./parts";

export interface UsageChat { id: string; label: string; emoji: string; colour: string }

const PICTURE = String.raw`(?:\p{RI}{2}|[\p{Extended_Pictographic}✦✸●](?:\uFE0F|\p{EMod})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{EMod})?)*)`;
const LEAD = new RegExp(`^(?:${PICTURE}\\s*)+`, "u"), FIRST = new RegExp(PICTURE, "u");
/** One icon a row: a chat's name often starts with the same emoji its icon is, and the icon itself can come doubled. */
export function oneIcon<T extends UsageChat>(c: T): T {
  const lead = LEAD.exec(c.label)?.[0] ?? "", emoji = FIRST.exec(c.emoji)?.[0] ?? (c.emoji.trim() || FIRST.exec(lead)?.[0] || "");
  return { ...c, emoji, label: c.label.slice(lead.length).trim() || c.id };
}
/** A row's facts as whole phrases, so none of them splits: "3 turns", "19.3k a turn", "quiet". */
export function usageFacts(f: { turns: number; total: number; recent: number }): { turns: string; average: string; status: string } {
  return { turns: `${f.turns} ${f.turns === 1 ? "turn" : "turns"}`, average: `${tok(f.turns ? f.total / f.turns : 0)} a turn`, status: f.recent ? `+${tok(f.recent)} in 10m` : "quiet" };
}

export function mergeUsageChats(
  chats: readonly UsageChat[], index: ReadonlyMap<string, Session>,
  byId: Record<string, TokenChat>, now: number,
) {
  const merged = new Map<string, UsageChat>();
  for (const c of chats) if (typeof c?.id === "string" && c.id.trim()) merged.set(c.id, c);
  const panelIds = new Set(merged.keys());
  for (const [id, session] of index) {
    if (merged.has(id)) continue;
    const { icon, colour } = models[classifyModel(session)];
    const name = displayChatTitle(session, id);
    merged.set(id, { id, label: isRawChatId(name) ? NO_NAME : name, emoji: icon, colour });
  }
  return Array.from(merged.values(), c => {
    const live = byId[c.id], summary = index.get(c.id);
    const session: Session = { ...(summary ?? live ?? { id: c.id }), inPanel: panelIds.has(c.id),
      steps: live?.steps?.length ? live.steps : summary?.steps };
    const f = cardFacts(byId[c.id], null, now);
    return { c, session, f, tokens: session.total ?? session.tokens ?? f.total };
  });
}

const percent = (value: number | null) => value === null ? "—" : Math.round(value) + "%";
function Comparison({ data, tone, period, select }: {
  data: ReturnType<typeof aggregateUsage>; tone: string; period: UsageWindow; select: (value: UsageWindow) => void;
}) {
  const [expanded, setExpanded] = useState(comparison.open);
  const [showIdle, setShowIdle] = useState(false);
  const idle = data.rows.filter(r => !r.total).length;
  return (
    <section aria-label="Cross-model comparison" className="shrink-0 tabular-nums" style={rowLook(tone)}>
      <Button size="xs" variant="ghost" aria-expanded={expanded} onClick={() => { comparison.open = !expanded; setExpanded(!expanded); }}
        className="w-full justify-between gap-1 px-0 text-plain" title={data.total.toLocaleString() + " tokens"}>
        <span className="truncate">{expanded ? "▾" : "▸"} Cross-model comparison</span>
        <b className="shrink-0">{!expanded && period + " · "}{tok(data.total)} tokens</b>
      </Button>
      {expanded && <>
        <div role="group" aria-label="Comparison time window" className="my-1 flex items-center gap-0.5 overflow-x-auto">
          {usageWindows.map(value => <Button key={value} size="xs" variant={value === period ? "primary" : "ghost"}
            className="h-5 shrink-0 px-1.5 text-small" aria-pressed={period === value}
            title={value === "Session" ? "Session totals or chats in this panel" : undefined}
            onClick={() => select(value)}>{value}</Button>)}
          {!!idle && <Button size="xs" variant="ghost" className="ml-auto h-5 shrink-0 px-1 text-small"
            aria-pressed={showIdle} onClick={() => setShowIdle(!showIdle)}>
            {showIdle ? "Hide" : "Show"} idle ({idle})
          </Button>}
        </div>
        {!data.total && !showIdle && <div className="text-small" style={{ color: SOFT }}>No recorded usage in this window</div>}
        {data.rows.filter(r => showIdle || r.total > 0).map(r => (
          <div key={r.key} data-model-usage={r.key} className="flex h-5 items-center gap-1 whitespace-nowrap text-plain"
            title={r.name + " · " + r.total.toLocaleString() + " tokens · " + r.active + " active · " + percent(r.average) + " context · " + percent(r.weekly) + " weekly"}>
            <b className="w-26 truncate" style={{ color: r.colour }}>{r.icon} {r.name}</b>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-fg/10">
              <div className="h-full rounded-full" style={{ background: r.colour, width: r.share + "%" }} />
            </div>
            <b className="w-11 shrink-0 text-right">{tok(r.total)}</b>
            <span className="w-8 shrink-0 text-right" style={{ color: SOFT }}>{percent(r.share)}</span>
          </div>
        ))}
      </>}
    </section>
  );
}

/** Voice, notes and typed side by side: the middle turn of each. The call's own voice is not in any record on this PC, and it says so. */
function TalkCosts({ talk, tone }: { talk: UsageFeed["talk"]; tone: string }) {
  const rows = talkRows(talk);
  if (!rows.length) return null;
  return (
    <section aria-label="Voice, notes and typed" data-talk-costs="" className="shrink-0 tabular-nums" style={rowLook(tone)}>
      <b className="text-plain">A usual turn, by how you asked</b>
      {rows.map(r => (
        <div key={r.via} data-talk={r.via} className="flex min-h-5 items-center gap-1 whitespace-nowrap text-plain"
          title={`${r.asks.toLocaleString()} ${r.asks === 1 ? "ask" : "asks"} in ${r.turns.toLocaleString()} ${r.turns === 1 ? "turn" : "turns"}, ${tok(r.tokens)} tokens in all. Usual turn: ${r.midCalls} steps, about $${r.midCost.toFixed(2)} at list price.`}>
          <b className="w-12 shrink-0" style={{ color: r.colour }}>{r.name}</b>
          <div className="h-1 min-w-4 flex-1 overflow-hidden rounded-full bg-fg/10">
            <div className="h-full rounded-full" style={{ background: r.colour, width: r.share + "%" }} />
          </div>
          <b className="w-11 shrink-0 text-right">{tok(r.midTokens)}</b>
          <span className="w-24 shrink-0 text-right text-small" style={{ color: SOFT }}>{r.asks.toLocaleString()} {r.asks === 1 ? "ask" : "asks"}{r.few ? " · few" : ""}</span>
        </div>
      ))}
      {rows.some(r => r.via === "voice") && <div className="text-small" style={{ color: SOFT }}>Voice leaves out the call itself.</div>}
      {rows.some(r => r.via === "notes") && <div className="text-small" style={{ color: SOFT }}>Notes are read and answered here, not built.</div>}
      <div className="text-small" style={{ color: SOFT }}>Later follow-ups and helper work are not counted.</div>
    </section>
  );
}

export function UsagePage({ chats, tone, now }: { chats: readonly UsageChat[]; tone: string; now: number }) {
  useTokensLive();
  const byId = useTokenStore((s) => s.byId);
  const read = useTokenStore((s) => s.read);
  const [period, setPeriod] = useState<UsageWindow>("1h");
  const [filter, setFilter] = useState<Filter>("All");
  const { raw, index } = useUsageFeed();
  const all = mergeUsageChats(chats, index, byId, now).map(r => ({ ...r, c: oneIcon(r.c) }));
  const data = aggregateUsage(all.map(r => r.session), now, raw.providers, period);
  const rows = all.filter(r => matchesFilter(classifyModel(r.session), filter))
    .sort((a, b) => (byId[b.c.id]?.steps.at(-1)?.at ?? 0) - (byId[a.c.id]?.steps.at(-1)?.at ?? 0) || a.c.id.localeCompare(b.c.id));
  const most = rows.reduce((max, r) => Math.max(max, r.tokens), 1);
  return (
    <List name="usage">
      <Comparison data={data} tone={tone} period={period} select={setPeriod} />
      <TalkCosts talk={raw.talk} tone={tone} />
      <div role="group" aria-label="Filter chats by model" className="flex min-w-0 shrink-0 gap-0.5 overflow-x-auto">
        {filters.map(name => <Button key={name} size="xs" variant={name === filter ? "primary" : "ghost"}
          className="h-5 shrink-0 rounded-full px-1.5 text-small" aria-pressed={name === filter} onClick={() => setFilter(name)}>{name}</Button>)}
      </div>
      <div className="min-w-0 shrink-0 overflow-x-auto" data-panel-usage-chart="">
        <style>{`
          [data-panel-usage-chart] :is([data-live-era] > span, [data-live-font-key]) { display: none; }
        `}</style>
        <ColumnGraph chats={rows.map(r => r.c)} tone={tone} />
      </div>
      {read && !read.ok ? <Quiet>Start the Polio Helper on this PC to see each chat&apos;s tokens.</Quiet> : null}
      <VirtualList className="h-auto max-h-[55vh]" items={rows} getKey={r => r.c.id} renderItem={({ c, f, tokens }) => {
        const facts = usageFacts(f);
        return (
        <TokenBar key={c.id} chat={{ ...c, tokens, steps: byId[c.id]?.steps ?? null }} most={most} press={c.id} title={`${c.label}: open its whole card`} onCard={() => openUsage(c.id)}
          info={<span data-usage-facts="" style={{ paddingRight: 8 }}>{f.has
            ? <>{`${facts.turns} · ${facts.average} · `}<span style={{ color: f.spiking ? "#ff9a7d" : undefined }}>{facts.status}</span></>
            : tokens ? "No step detail" : "no step in the last day"}{" "}</span>} />
        );
      }} />
      {!rows.length ? <Quiet>{filter === "All" ? "No chat in this panel." : `No ${filter} chats in this panel.`}</Quiet> : null}
    </List>
  );
}

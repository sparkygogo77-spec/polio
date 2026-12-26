"use client";
/**
 * 📊 USAGEPANES (J, 9 Dec 2026: "condense all the information onto single panels and assign them to each chat pane
 * associately and a one button in the c panel that shows all of their usage at once extending out to the right of
 * the c panel").
 *
 * One usage card per chat: its tokens and the line they climbed, what it spent in the last 10 minutes, its turns (J's
 * and wakes), how long it has worked, its memory and CPU on this PC, and what it did last. A press on a pane's token
 * line opens that pane's card in the space right of the C-Panel; the chart key in the C-Panel's head opens every
 * chat's card there at once. Hovering a card lights its pane's name; a press on a card's name brings its pane into
 * view. "Charts" opens the full Usage page (the race, the live graph, who woke whom). One view at a time in that
 * space: Questions, Pictures, Library or the Usage page close it, and it closes them.
 */
import * as React from "react";
import { shownInterval } from "@/core/lib/atRest";
import { create } from "zustand";
import { ChartLine, Gauge, X } from "lucide-react";
import { useTokenStore, useTokensLive } from "../agents/graph/useTokens";
import { tok, type TokenChat } from "../agents/graph/tokenLay";
import { colourFor } from "../agents/livework/live";
import { displayChatTitle, withSingleEmoji } from "../agents/desktopTitle";
import { STATE_COLOUR, type LaneChat } from "../agents/lanes";
import { closeInbox, useInbox } from "../agents/inbox/store";
import { Stage } from "../agents/inbox/HeadButtons";
import { openGraphs, useGraphs } from "../agents/graphs/GraphsPage";
import { useLoadLive } from "./load";
import { cpuWords, memWords } from "./riseMath";
import { WhatItDid } from "./live/Bars";
import { cardFacts, cardOrder, cardSpark, spanWords, type CardFacts } from "./cardFacts";

const INK = "#f6f1ff", DIM = "#a9b6c8", HOT = "#ff7a59";
const SANS = "Inter, system-ui, sans-serif";

/** Which cards are out: every chat's ("all"), one chat's (its id), or none. */
/** `owner`: the coordinator whose column pressed "all" (several columns can be docked; only that one shows its cards). */
export const useUsageStrip = create<{ open: string | null; owner: string }>(() => ({ open: null, owner: "" }));
export function openUsage(which: string | null, owner = useUsageStrip.getState().owner) {
  if (which) { closeInbox(); openGraphs(false); }
  useUsageStrip.setState({ open: which, owner });
}
/** The C-Panel's key: every chat's card, or shut when they are out. */
export const toggleUsageAll = (owner: string) => { const s = useUsageStrip.getState(); openUsage(s.open === "all" && s.owner === owner ? null : "all", owner); };
/** A pane's token line: that chat's card, or shut when it was the one out. */
export const toggleUsageOne = (id: string) => openUsage(useUsageStrip.getState().open === id ? null : id);

/** J's one button in the C-Panel's head: every chat's card at once, right of the panel; lit while they are out. */
export function UsageAllKey({ lit, owner }: { lit: (on: boolean) => React.CSSProperties; owner: string }) {
  const on = useUsageStrip((s) => s.open === "all" && s.owner === owner);
  return (
    <button type="button" data-panel-icon="usage-all" data-usage-all-key={on ? "on" : "off"} aria-pressed={on} style={lit(on)} aria-label="Every chat's usage"
      title="Every chat's usage at once: tokens, memory, turns, right of the panel" onClick={() => toggleUsageAll(owner)}>
      <Gauge style={{ width: 14, height: 14 }} />
    </button>
  );
}

export function UsageStrip({ chats, tone, owner }: { chats: LaneChat[]; tone: string; owner: string }) {
  const open = useUsageStrip((s) => (s.open === "all" ? (s.owner === owner ? "all" : null) : s.open && chats.some((c) => c.id === s.open) ? s.open : null));
  const inbox = useInbox((s) => s.open || s.folder);
  const graphs = useGraphs((s) => s.open);
  /* One view at a time: another view opening puts the cards away. */
  React.useEffect(() => { if (inbox || graphs) useUsageStrip.setState({ open: null }); }, [inbox, graphs]);
  React.useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !(e.target as HTMLElement)?.closest?.("input,textarea")) { e.preventDefault(); e.stopImmediatePropagation(); openUsage(null); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [open]);
  if (!open) return null;
  return <Cards open={open} chats={chats} tone={tone} />;
}

function Cards({ open, chats, tone }: { open: string; chats: LaneChat[]; tone: string }) {
  useTokensLive();
  const byId = useTokenStore((s) => s.byId);
  const read = useTokenStore((s) => s.read);
  const load = useLoadLive();
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => { const t = shownInterval(() => setNow(Date.now()), 5_000); return () => window.clearInterval(t); }, []);
  const one = open === "all" ? null : open;
  const shown = cardOrder(chats, one);
  const facts = shown.map((c) => ({ c, f: cardFacts(byId[c.id], load?.by.get(c.id) ?? null, now) }));
  const sum = facts.reduce((a, x) => a + x.f.total, 0), recent = facts.reduce((a, x) => a + x.f.recent, 0);
  const title = one ? `Usage · ${shown[0] ? nameOf(shown[0]) : "this chat"}` : `Usage · every chat (${shown.length})`;
  return (
    <Stage>
      <section data-usage-strip={open === "all" ? "all" : "one"} aria-label={title} className="flex h-full flex-col" style={{ background: "rgba(10,6,20,.94)", color: INK, fontFamily: SANS, borderLeft: `2px solid ${tone}` }}>
        <header className="flex shrink-0 flex-wrap items-center gap-2" style={{ padding: "10px 12px", borderBottom: `1px solid ${tone}55` }}>
          <ChartLine style={{ width: 16, height: 16, color: tone }} />
          <b data-usage-strip-title="" className="min-w-0 truncate" style={{ fontSize: 15, color: "#fff" }}>{title}</b>
          {!one ? <span data-usage-strip-sum="" style={{ fontSize: 12, color: DIM }}>{tok(sum)} tokens · {recent ? `+${tok(recent)} in 10 min` : "quiet for 10 min"}</span> : null}
          <span className="flex-1" />
          {one ? <button type="button" data-usage-strip-all="" onClick={() => openUsage("all")} style={pill(tone)} title="Every chat's card at once">All chats</button> : null}
          <button type="button" data-usage-strip-charts="" onClick={() => { openUsage(null); openGraphs(true); }} style={pill(tone)} title="The full Usage page: the race, the live graph, who woke whom">Charts</button>
          <button type="button" data-usage-strip-close="" aria-label="Close (Esc)" title="Close (Esc): the board comes back" onClick={() => openUsage(null)}
            className="inline-flex items-center justify-center rounded-md" style={{ width: 30, height: 28, color: INK, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.3)" }}><X style={{ width: 16, height: 16 }} /></button>
        </header>
        {!read ? <p data-usage-strip-wait="" style={{ margin: 12, fontSize: 12.5, color: DIM }}>Reading every chat's steps…</p> : null}
        {read && !read.ok ? <p data-usage-strip-wait="" style={{ margin: 12, fontSize: 12.5, color: DIM }}>Start the Polio Helper on this PC to see each chat's tokens.</p> : null}
        <div data-usage-cards={facts.length} className="min-h-0 flex-1 overflow-auto" style={{ padding: 10, display: "grid", gridTemplateColumns: one ? "minmax(0, 520px)" : "repeat(auto-fill, minmax(260px, 1fr))", gap: 8, alignContent: "start" }}>
          {facts.map(({ c, f }) => <Card key={c.id} chat={c} f={f} tc={byId[c.id] ?? null} big={!!one} />)}
          {!facts.length ? <p style={{ fontSize: 12.5, color: DIM }}>No chat in this panel.</p> : null}
        </div>
      </section>
    </Stage>
  );
}

const pill = (tone: string): React.CSSProperties => ({ height: 26, padding: "0 10px", borderRadius: 999, fontSize: 12, fontWeight: 800, color: INK, background: "rgba(255,255,255,.1)", border: `1px solid ${tone}99`, cursor: "pointer" });
const nameOf = (c: LaneChat) => withSingleEmoji(c.emoji, displayChatTitle(c));

/** Light the pane this card belongs to (its name in the C-Panel), while the card is hovered. */
function lightPane(id: string | null, colour: string, from?: string) {
  let s = document.querySelector<HTMLStyleElement>("style[data-usage-card-light]");
  /* A card that leaves puts out its own light only, never the one another card just lit. */
  if (!id) { if (!from || s?.dataset.usageCardLight === from) s?.remove(); return; }
  if (!s) { s = document.createElement("style"); document.head.append(s); }
  s.setAttribute("data-usage-card-light", id);
  s.textContent = `[data-part-look="head:${CSS.escape(id)}"]{outline:2px solid ${colour};outline-offset:2px;border-radius:4px}`;
}

function Card({ chat, f, tc, big }: { chat: LaneChat; f: CardFacts; tc: TokenChat | null; big: boolean }) {
  const colour = colourFor(chat.id, chat.colour);
  const W = big ? 480 : 236, H = big ? 70 : 38;
  const sp = React.useMemo(() => cardSpark(tc, W, H), [tc, W, H]);
  React.useEffect(() => () => lightPane(null, "", chat.id), [chat.id]);
  const bring = () => document.querySelector(`[data-part-look="head:${CSS.escape(chat.id)}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  const chips: [string, string][] = f.has ? [
    ["recent", f.recent ? `+${tok(f.recent)} in 10 min` : f.quiet ? `quiet ${spanWords(f.idleMs)}` : "working"],
    ["turns", `${f.turns} turn${f.turns === 1 ? "" : "s"} · ${f.steps} steps`],
    ["avg", `${tok(f.turns ? f.total / f.turns : 0)} a turn`],
    ["who", `you ${f.byJ} · woke ${f.woke}`],
    ["up", `worked ${spanWords(f.upMs)}`],
  ] : [];
  if (f.mb !== null) chips.push(["mem", `${memWords(f.mb)}${f.cpu !== null ? ` · ${cpuWords(f.cpu)}` : ""}`]);
  return (
    <article data-usage-card={chat.id} data-usage-spiking={f.spiking ? "1" : "0"} onMouseEnter={() => lightPane(chat.id, colour)} onMouseLeave={() => lightPane(null, "", chat.id)}
      style={{ minWidth: 0, padding: "8px 10px", borderRadius: 10, background: "rgba(255,255,255,.05)", border: `1px solid ${f.spiking ? HOT : `${colour}66`}`, boxShadow: f.spiking ? `0 0 14px ${HOT}66` : undefined }}>
      <div className="flex items-center gap-2" style={{ minWidth: 0 }}>
        <span title={chat.state} style={{ flex: "0 0 auto", width: 9, height: 9, borderRadius: 9, background: STATE_COLOUR[chat.state] ?? DIM }} />
        <button type="button" data-usage-card-name="" onClick={bring} title={nameOf(chat)} className="min-w-0 truncate text-left" style={{ fontSize: 13.5, fontWeight: 800, color: "#fff", background: "transparent", border: 0, padding: 0, cursor: "pointer" }}>{nameOf(chat)}</button>
        <span className="flex-1" />
        <b data-usage-card-total={f.total} style={{ fontSize: big ? 20 : 16, color: colour, whiteSpace: "nowrap" }}>{f.has ? tok(f.total) : "–"}</b>
      </div>
      {f.has ? (
        <svg data-usage-card-line="" width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden style={{ display: "block", marginTop: 4 }}>
          {sp.turnXs.map((x, i) => <line key={i} x1={x} x2={x} y1={0} y2={H} stroke={colour} strokeOpacity={0.18} />)}
          <polyline points={sp.line} fill="none" stroke={colour} strokeWidth={1.6} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          {big ? sp.thinkPts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.8} fill="#fff" opacity={0.85} />) : null}
        </svg>
      ) : <div style={{ fontSize: 11.5, color: DIM, marginTop: 4 }}>No step in the last day.</div>}
      {chips.length ? (
        <div className="flex flex-wrap" style={{ gap: 4, marginTop: 5 }}>
          {chips.map(([k, w]) => <span key={k} data-usage-card-chip={k} style={{ fontSize: 11, padding: "1px 6px", borderRadius: 999, background: k === "recent" && f.spiking ? `${HOT}33` : "rgba(255,255,255,.08)", color: k === "recent" && f.spiking ? "#ffd2c4" : INK, whiteSpace: "nowrap" }}>{w}</span>)}
        </div>
      ) : null}
      {f.last ? <div data-usage-card-last="" title={f.last} className="truncate" style={{ fontSize: 11, color: DIM, marginTop: 4 }}>Last: {f.last}</div> : null}
      {big && tc?.steps.length ? <WhatItDid steps={tc.steps} height={420} /> : null}
    </article>
  );
}

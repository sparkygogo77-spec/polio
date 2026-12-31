"use client";
/**
 * 📖 C129PAGE, the All chats page (J, 23 Dec 2026: "i cant read them well enough anywhere which is wher i want you to fix up
 * the c panel too"): every chat of the last two days, whoever started it, and the one pressed beside it to read. Wide:
 * side by side. Narrow: one at a time, with Back.
 */
import * as React from "react";
import { DIM, INK, SANS, SOFT, rowLook, smallKey } from "../parts";
import { PAGE } from "../pages";
import { ChatReader, Facts } from "./ChatReader";
import { FILTERS, FILTER_COLOUR, FILTER_NAME, STATE_TONE, emptyWords, finds, nameOf, passes, starterColour, statusOf, troubleWords, type AgentChat, type PanelName } from "./rules";
import { useAgentChats, useChatsLive } from "./store";

const FIRST = 60, WIDE = 700;
/* The look settings (`--cp-*`, on the panel's root) with this page's own values where none is set. */
const CSS = `
[data-ac-root]{container:acpage/inline-size;flex:1 1 0;min-height:240px;min-width:0;display:flex}
[data-ac-two]{flex:1 1 0;min-width:0;min-height:0;display:flex;gap:10px}
[data-ac-list],[data-ac-reader],[data-ac-pick]{min-width:0;min-height:0;display:flex;flex-direction:column}
[data-ac-list]{flex:0 0 clamp(270px,36%,400px);gap:7px}
[data-ac-reader],[data-ac-pick]{flex:1 1 0;gap:8px}
[data-ac-pick]{align-items:center;justify-content:center;border:1px dashed rgba(167,139,250,.35);border-radius:9px}
[data-ac-rows]{flex:1 1 0;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:5px}
[data-ac-head]{flex:none;max-height:45%;overflow-y:auto;display:flex;flex-direction:column;gap:5px}
[data-ac-back]{display:none}
[data-ac-foot]{flex:none}
[data-ac-scroll]{flex:1 1 0;min-height:0;overflow-y:auto;overflow-anchor:none;border-radius:9px;border:1px solid rgba(167,139,250,.3);background:rgba(5,7,16,.72)}
[data-ac-inner]{display:flex;flex-direction:column;gap:var(--cp-gap,14px);max-width:var(--cp-width,none);margin:0 auto;padding:12px 14px;font-size:var(--cp-font,14px);line-height:var(--cp-line,1.55);user-select:text}
[data-ac-inner]>*{min-width:0;flex:none}
[data-ac-inner] header{margin-bottom:4px;font-size:12px;line-height:16px;color:${DIM}}
[data-ac-inner] header b{color:inherit;font-weight:800;margin-right:6px}
[data-cp-item]{overflow-wrap:anywhere}
[data-cp-item="agent"]{color:var(--cp-agent,#f1eefb)}
[data-cp-item="prompt"]{color:var(--cp-prompt,#ffe3bd);padding:8px 11px;border-radius:9px;background:rgba(255,190,110,.09);border:1px solid rgba(255,190,110,.24)}
[data-cp-item="tool"]{color:var(--cp-tool,#9fb3cc)}
[data-cp-item="tool"] summary{cursor:pointer;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
[data-cp-item="tool"] summary b{font-weight:700}
[data-cp-item="tool"] pre{margin:5px 0 0;padding:8px 10px;max-height:340px;overflow:auto;border-radius:7px;background:rgba(0,0,0,.45);font-family:ui-monospace,Menlo,Consolas,monospace;font-size:1em;line-height:1.45;white-space:pre-wrap}
[data-cp-item][data-failed]{color:#ff9d9d}
[data-ac-words]{display:flex;flex-direction:column;gap:.7em;min-width:0}
[data-ac-words]>*{min-width:0}
[data-ac-words] [role="heading"]{font-size:1.08em!important}
[data-ac-words] [role="heading"][aria-level="3"]{font-size:1.3em!important}
[data-ac-words] [role="heading"][aria-level="4"]{font-size:1.18em!important}
[data-ac-words] pre,[data-ac-words] table{font-size:1em!important}
[data-ac-words] code{font-size:1em!important}
@container acpage (max-width:${WIDE - 1}px){
[data-ac-list]{flex:1 1 0}
[data-ac-back]{display:block}
[data-ac-pick],[data-ac-two="open"]>[data-ac-list]{display:none}
}`;

const Row = React.memo(function Row({ c, name, on, priv, now, onOpen }: { c: AgentChat; name: string; on: boolean; priv: boolean; now: number; onOpen: (id: string) => void }) {
  const live = priv ? null : statusOf(c);
  const edge = on ? "#fff" : `${STATE_TONE[c.state]}99`;
  return (
    <button type="button" data-ac-row={c.id} aria-pressed={on} onClick={() => onOpen(c.id)} className="flex w-full shrink-0 flex-col text-left"
      style={{ ...rowLook(starterColour(c)), border: undefined, borderStyle: "solid", borderWidth: "1px 1px 1px 3px", borderColor: `${edge} ${edge} ${edge} ${STATE_TONE[c.state]}`, gap: 3, padding: "8px 10px", cursor: "pointer" }}>
      <b data-ac-title="" title={name} style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere", fontSize: 15, lineHeight: "20px", fontWeight: 800, color: "#fff" }}>{name}</b>
      <Facts chat={c} now={now} />
      {live ? <span data-ac-status="" className="flex min-w-0 items-center" style={{ gap: 8, fontSize: 12.5, lineHeight: "17px", color: c.state === "working" ? INK : SOFT }}>
        <span className="min-w-0 flex-1 truncate" title={live.words}>{live.words ? `▸ ${live.words}` : ""}</span>
        {live.time ? <span data-ac-elapsed="" className="shrink-0 whitespace-nowrap tabular-nums" title="How long this turn has been running" style={{ color: STATE_TONE.working, fontWeight: 700 }}>{live.time}</span> : null}
      </span> : null}
    </button>
  );
});

/** `typed`: the names J typed in the panel. `priv`: a private screen, where no title or word is shown. */
/** `shown`: false while something else lies over the page; it keeps its place and stops asking the Helper. */
export function AgentChatsPage({ typed, priv, now, shown }: { typed: readonly PanelName[]; priv: boolean; now: number; shown: boolean }) {
  useChatsLive(shown);
  const { chats, trouble, open, filter, working, search } = useAgentChats();
  const [most, setMost] = React.useState(FIRST);
  const all = chats ?? [];
  const show = (c: AgentChat) => (priv ? c.code ?? "A chat" : nameOf(c, typed));
  const mine = all.filter((c) => passes(c, filter)), list = mine.filter((c) => (!working || c.state === "working") && finds(c, search, show(c)));
  /* An open chat that left the list (older than two days now) stays open until he goes back. */
  const last = React.useRef<AgentChat | null>(null);
  const found = open ? all.find((c) => c.id === open) ?? (last.current?.id === open ? last.current : null) : null;
  React.useEffect(() => { last.current = found; }, [found]);
  const pick = React.useCallback((id: string) => useAgentChats.setState({ open: id }), []);
  const tone = PAGE.agents.colour, busy = mine.filter((c) => c.state === "working").length;
  const chip = (on: boolean, c: string): React.CSSProperties => ({ ...smallKey(c, on), fontSize: 12.5, minHeight: 26 });
  return (
    <div data-cpage-page="agents" data-ac-root="" style={{ fontFamily: SANS, color: INK }}>
      <style>{CSS}</style>
      <div data-ac-two={found ? "open" : "list"}>
        <div data-ac-list="">
          <input data-ac-search="" type="search" aria-label="Search the chats" placeholder="Search the chats" value={search} onChange={(e) => useAgentChats.setState({ search: e.target.value })} onKeyDown={(e) => e.stopPropagation()}
            className="w-full shrink-0" style={{ minWidth: 0, height: 32, padding: "0 10px", borderRadius: 8, fontFamily: SANS, fontSize: 14, color: INK, background: "rgba(5,7,16,.72)", border: `1px solid ${tone}88` }} />
          <div className="flex shrink-0 flex-wrap" role="group" aria-label="Which chats" style={{ gap: 5 }}>
            {FILTERS.map((f) => <button key={f} type="button" data-ac-filter={f} aria-pressed={filter === f} onClick={() => useAgentChats.setState({ filter: f })} style={chip(filter === f, FILTER_COLOUR[f])}>{FILTER_NAME[f]}</button>)}
            <button type="button" data-ac-working="" aria-pressed={working} onClick={() => useAgentChats.setState({ working: !working })} style={chip(working, STATE_TONE.working)}>Working now{busy ? ` ${busy}` : ""}</button>
          </div>
          {trouble ? <p data-ac-trouble={trouble.k} role="status" className="m-0 shrink-0" style={{ padding: "8px 10px", borderRadius: 8, fontSize: 14, lineHeight: 1.45, color: "#ffe3a3", background: "rgba(255,200,61,.1)", border: "1px solid rgba(255,200,61,.4)" }}>{troubleWords(trouble)}</p> : null}
          <div data-ac-rows="">
            {list.slice(0, most).map((c) => <Row key={c.id} c={c} name={show(c)} on={c.id === open} priv={priv} now={now} onOpen={pick} />)}
            {list.length > most ? <button type="button" data-ac-more="" onClick={() => setMost(most + FIRST)} style={{ ...smallKey(tone), flex: "none", alignSelf: "center" }}>Show {Math.min(FIRST, list.length - most)} more</button> : null}
            {!list.length && (chats || !trouble) ? <p data-ac-empty="" className="m-0" style={{ padding: "8px 4px", fontSize: 14, lineHeight: 1.45, color: SOFT }}>{chats ? emptyWords(all.length, filter, working, search) : "Reading your chats…"}</p> : null}
          </div>
        </div>
        {!found ? <div data-ac-pick=""><p className="m-0" style={{ padding: 12, fontSize: 14, color: SOFT }}>Press a chat to read it here.</p></div>
          : priv ? <section data-ac-reader={found.id}><button type="button" data-ac-back="" onClick={() => useAgentChats.setState({ open: null })} style={{ ...smallKey(tone), alignSelf: "flex-start" }}>◂ Back</button><p className="m-0" style={{ fontSize: 14, color: SOFT }}>This screen is private, so the words stay hidden.</p></section>
            : <ChatReader key={found.id} chat={found} name={show(found)} now={now} shown={shown} onBack={() => useAgentChats.setState({ open: null })} />}
      </div>
    </div>
  );
}

"use client";
/**
 * 🛰 WORKPEEK (J, 13 Dec 2026, on the app's Background tasks list: "I like watching the backgrounds task implement it"):
 * a chat's background work in its own scrolling box: each workflow with its line, its minutes, every phase with its dots
 * and count, every agent with what it does now, what is next, and the commands below. A press on an agent opens its last
 * words and its result under it. Reading only.
 */
import * as React from "react";
import { ChevronRight } from "lucide-react";
import { doingWords, elapsed } from "../../replies/coordLive";
import { useSecond } from "../../replies/LiveReply";
import { phaseCount, runWords, STATE_INK, STATE_WORD, type PeekAgent, type PeekCommand, type PeekPhase, type PeekRun } from "./peek";
import { useAgentWords, usePeeking } from "./store";

const CSS = `
@keyframes workpeek-beat { 0%, 100% { opacity: 1 } 50% { opacity: .35 } }
[data-peek-dot="running"] { animation: workpeek-beat 1.4s ease-in-out infinite }
[data-work-box] button:focus-visible { outline: 2px solid #4da3ff; outline-offset: 1px }
[data-work-box] [data-peek-agent]:hover, [data-work-box] [data-peek-fold]:hover { background: #ffffff14 }
@media (prefers-reduced-motion: reduce) { [data-peek-dot] { animation: none !important } }
`;
const SOFT = "#b9b3c6";
const cut: React.CSSProperties = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };
const bare: React.CSSProperties = { display: "flex", alignItems: "center", gap: 6, width: "100%", minWidth: 0, padding: "2px 4px", border: 0, borderRadius: 5, background: "transparent", color: "inherit", font: "inherit", textAlign: "left", cursor: "pointer" };
const num: React.CSSProperties = { flex: "none", marginLeft: "auto", fontVariantNumeric: "tabular-nums" };
type Scrub = (s: string) => string;

/** Its own second, so only the time redraws. */
function Took({ from, to }: { from: number; to?: number }) {
  const now = useSecond(!to);
  return <span data-peek-time="" style={{ ...num, color: SOFT }}>{elapsed((to ?? now) - from)}</span>;
}
const Turn = ({ open }: { open: boolean }) => <ChevronRight aria-hidden style={{ width: 12, height: 12, flex: "none", transform: open ? "rotate(90deg)" : "none", transition: "transform .15s" }} />;

function Words({ chat, agent, scrub }: { chat: string; agent: PeekAgent; scrub: Scrub }) {
  const v = useAgentWords(chat, agent.id, agent.at);
  const part = (head: string, text: string, key: string) => (text ? <div data-peek-words={key}><b style={{ color: "#fff" }}>{head}</b><div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: "#e4dff0" }}>{scrub(text)}</div></div> : null);
  return (
    <div data-peek-open={agent.id} style={{ margin: "2px 4px 6px 12px", padding: "6px 8px", borderLeft: `2px solid ${STATE_INK[agent.state]}`, background: "#00000066", maxHeight: 200, overflowY: "auto", overscrollBehavior: "contain", scrollbarWidth: "thin", display: "flex", flexDirection: "column", gap: 6 }}>
      {v === null ? "Reading…" : v === "none" ? "Its record could not be read." : v.words || v.result ? <>{part("Result", v.result, "result")}{part("Last words", v.words, "words")}</> : "It has said nothing yet."}
    </div>
  );
}

function Agent({ chat, a, scrub }: { chat: string; a: PeekAgent; scrub: Scrub }) {
  const [open, setOpen] = React.useState(false);
  const doing = a.state === "running" ? doingWords(a.doing) || "Thinking" : "";
  return (
    <li>
      <button type="button" data-peek-agent={a.id} data-state={a.state} aria-expanded={open} title={open ? "Fold it" : "Its last words and its result"} onClick={() => setOpen((o) => !o)} style={{ ...bare, padding: "2px 4px 2px 12px" }}>
        <span style={{ ...cut, flex: "0 1 auto", color: "#fff" }}>{scrub(a.label)}</span>
        <span data-peek-doing="" style={{ ...cut, flex: "1 1 0", color: SOFT }}>{scrub(doing)}</span>
        <span style={{ ...num, color: STATE_INK[a.state] }}>{STATE_WORD[a.state]}</span>
      </button>
      {open ? <Words chat={chat} agent={a} scrub={scrub} /> : null}
    </li>
  );
}

function Phase({ chat, p, scrub }: { chat: string; p: PeekPhase; scrub: Scrub }) {
  const [open, setOpen] = React.useState(true);
  return (
    <div data-peek-phase={p.title}>
      {p.title ? <button type="button" data-peek-fold="" aria-expanded={open} onClick={() => setOpen((o) => !o)} style={bare}><b style={{ ...cut, fontWeight: 600 }}>{scrub(p.title)}</b><Turn open={open} /><span data-peek-count="" style={{ ...num, color: SOFT }}>{phaseCount(p)}</span></button> : null}
      <div aria-hidden style={{ display: "flex", flexWrap: "wrap", gap: 3, padding: "1px 4px 3px" }}>{p.agents.map((a) => <i key={a.id} data-peek-dot={a.state} style={{ width: 7, height: 7, borderRadius: 9, background: STATE_INK[a.state] }} />)}</div>
      {open ? <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>{p.agents.map((a) => <Agent key={a.id} chat={chat} a={a} scrub={scrub} />)}</ul> : null}
    </div>
  );
}

const card: React.CSSProperties = { borderRadius: 8, background: "#ffffff0d", padding: "5px 6px" };
function Run({ chat, r, scrub }: { chat: string; r: PeekRun; scrub: Scrub }) {
  /* What runs stands open; what is over is one line until pressed. */
  const [pressed, setPressed] = React.useState<boolean | null>(null);
  const open = pressed ?? r.state === "running";
  return (
    <li data-peek-run={r.id} data-state={r.state} style={card}>
      <button type="button" data-peek-fold="" aria-expanded={open} onClick={() => setPressed(!open)} style={bare}><b style={{ ...cut, color: "#fff" }}>{scrub(r.name)}</b><Turn open={open} /><Took from={r.started} to={r.ended} /></button>
      {r.line ? <div data-peek-line="" title={scrub(r.line)} style={{ ...cut, padding: "0 4px", color: SOFT }}>{scrub(r.line)}</div> : null}
      <div data-peek-total="" style={{ padding: "0 4px 2px", color: STATE_INK[r.state] }}>{runWords(r)}</div>
      {open ? r.phases.map((p) => <Phase key={p.title} chat={chat} p={p} scrub={scrub} />) : null}
      {r.next.length ? <div data-peek-next="" style={{ margin: "4px 4px 1px", paddingTop: 4, borderTop: "1px solid #ffffff22", color: SOFT }}>Up next: {scrub(r.next.join(", "))}</div> : null}
    </li>
  );
}
const Command = ({ c, scrub }: { c: PeekCommand; scrub: Scrub }) => (
  <li data-peek-command={c.id} data-state={c.state} title={`${scrub(c.words)}: ${STATE_WORD[c.state].toLowerCase()}`} style={{ ...card, display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
    <i aria-hidden data-peek-dot={c.state} style={{ width: 7, height: 7, borderRadius: 9, flex: "none", background: STATE_INK[c.state] }} />
    <span style={{ ...cut, color: "#fff" }}>{scrub(c.words)}</span>
    <Took from={c.started} to={c.state === "running" ? undefined : c.ended ?? c.started} />
  </li>
);

/** `quiet`: never asked for by a press, so with nothing to show it takes no room. */
export function WorkBox({ chat, scrub, quiet }: { chat: string; scrub: Scrub; quiet: boolean }) {
  const got = usePeeking(chat), r = got?.read;
  const empty = !r || (!r.runs.length && !r.commands.length);
  if (empty && quiet) return null;
  return (
    <div data-work-box={chat} role="group" aria-label="Its background work" onClick={(e) => e.stopPropagation()} style={{ marginTop: 6, padding: 5, borderRadius: 9, background: "rgba(0,0,0,.72)", color: "#e4dff0", fontSize: 11.5, lineHeight: "16px", maxHeight: 300, overflowY: "auto", overscrollBehavior: "contain", scrollbarWidth: "thin", cursor: "default" }}>
      <style>{CSS}</style>
      {empty ? <div data-work-empty={got?.none ? "none" : got ? "quiet" : "reading"} style={{ padding: "2px 5px", color: SOFT }}>{!got ? "Reading…" : got.none ? "Shows once the Helper on your PC is on and updated." : "Nothing runs in the background."}</div>
        : <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 5 }}>{r.runs.map((x) => <Run key={x.id} chat={chat} r={x} scrub={scrub} />)}{r.commands.map((c) => <Command key={c.id} c={c} scrub={scrub} />)}</ul>}
    </div>
  );
}

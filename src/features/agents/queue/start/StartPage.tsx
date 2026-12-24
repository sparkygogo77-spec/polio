"use client";
import { useChoices, removed, QueueChoice } from "../choices";
import * as React from "react";
import { ModelIcon } from "../../icons";
import { HELPER_ORIGIN } from "../../context";
import { readyMerges, type MergeLike } from "../../coordpanel/taskDots";
import { PANE_DEEP, paneFill } from "../../panel/paneFill";
import { InfoTip } from "../InfoTip";
import { StartCard, go } from "../QueueLine";
import { codeOf, modelKind, preparedOf, startCardsOf, type QueueFeed } from "../queue";
import { neonBrief } from "../neonRoute";
import { BriefPreview, NeonStatus, queueNeon } from "../Neon";
import { setStartSwap } from "./swap";
import { AllInOneCoordPanel } from "../../cpages/AllInOneCoordPanel";

const SAID_MS = 20_000;
function useSaid(): [string, (w: string) => void] {
  const [said, setSaid] = React.useState("");
  React.useEffect(() => { if (!said) return; const t = setTimeout(() => setSaid(""), SAID_MS); return () => clearTimeout(t); }, [said]);
  return [said, setSaid];
}

const key: React.CSSProperties = { ...go, height: 24, padding: "0 9px", fontSize: 11.5, display: "inline-flex", alignItems: "center", gap: 5 };

function Standing({ name, emoji, tone, words, said, children }: { name: string; emoji: string; tone: string; words: string; said: string; children: React.ReactNode }) {
  return (
    <div data-start-standing={name} className="flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1.5"
      style={{ padding: "9px 9px", borderRadius: 12, background: paneFill(null, PANE_DEEP), border: `1px solid ${tone}`, color: "#f6f1ff", textShadow: "0 1px 2px rgba(0,0,0,.95)" }}>
      <span aria-hidden style={{ fontSize: 17, lineHeight: 1 }}>{emoji}</span>
      <span className="flex min-w-0 flex-col" style={{ flex: "1 1 130px" }}>
        <b style={{ fontSize: 13.5, fontWeight: 800, color: tone }}>{name}</b>
        <span data-start-says={said ? "said" : "about"} role="status" style={{ fontSize: 11, color: said ? "#ffd86b" : "#d9d4ee" }}>{said || words}</span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-1.5" style={{ marginLeft: "auto" }}>{children}</span>
    </div>
  );
}

function CoordinatorCard() {
  const [said, setSaid] = useSaid();
  const [effort, setEffort] = React.useState("medium");
  const brief = neonBrief([], "Review the latest unresolved Builder requests in Astra96/requests/register.json. Return a scoped plan with owners and evidence for one useful batch. Leave older waiting requests paused.", effort);
  return <>
    <Standing name="Neon → Opus 5.5" emoji="🧭" tone="#8ddfd4" said={said} words="Review the latest requests and plan one batch">
      <select aria-label="Opus effort" value={effort} onChange={e => { setEffort(e.target.value); setSaid(""); }} style={{ color: "#eef", background: "#16172a", fontSize: 12 }}>
        <option value="medium">Medium</option><option value="high">High</option>
      </select>
      <button type="button" data-start-coordinator="neon" onClick={() => void queueNeon(brief).then(r => setSaid(r.words))} style={key}>Queue review</button>
    </Standing>
    <BriefPreview text={brief} />
  </>;
}

function MergeCard({ merges }: { merges: readonly MergeLike[] | undefined }) {
  const [said, setSaid] = useSaid();
  const n = readyMerges(merges).length;
  const brief = neonBrief([], "Review ready merges against current production, resolve overlaps in isolation and test the combined result. Return the exact candidate, failures and rollback point for review.");
  return <>
    <Standing name="Merge review" emoji="🔀" tone="#ffd86b" said={said} words={n ? n + " ready · test together" : "Check for ready work"}>
      <button type="button" data-start-merge={n} onClick={() => void queueNeon(brief).then(r => setSaid(r.words))} style={key}>Queue review</button>
    </Standing>
    <BriefPreview text={brief} />
  </>;
}

/** One coordinator's first turn: J's notes it gave no chat and no card (agents/queue/missed.mjs writes them). */
interface Missed { code: string; model: string; missed: string[] }
const readMissed = (raw: unknown): Missed[] => {
  const list = (raw as { list?: unknown } | null)?.list;
  return Array.isArray(list) ? (list as Partial<Missed>[]).flatMap((x) => (typeof x?.code === "string" && Array.isArray(x.missed) ? [{ code: x.code, model: typeof x.model === "string" ? x.model : "", missed: x.missed.filter((m): m is string => typeof m === "string") }] : [])) : [];
};

/** "We will test the capability difference by having fable coordinate after opus to see how many notes it missed": the last four, newest first. */
function MissedNotes() {
  const [list, setList] = React.useState<Missed[]>([]);
  React.useEffect(() => {
    let on = true;
    const ac = new AbortController(), t = window.setTimeout(() => ac.abort(), 10_000);
    fetch(`${HELPER_ORIGIN}/lanes/file/open/research/coordinator-misses.json`, { cache: "no-store", signal: ac.signal }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (on) setList(readMissed(j).slice(-4).reverse()); }, () => { /* no Helper, or no answer in 10 s: no counts */ }).finally(() => window.clearTimeout(t));
    return () => { on = false; window.clearTimeout(t); ac.abort(); };
  }, []);
  if (!list.length) return null;
  return (
    <div data-missed-notes={list.length} className="flex shrink-0 flex-wrap items-center gap-x-2.5 gap-y-1" style={{ padding: "0 4px 2px", fontSize: 11, color: "#d9d4ee", textShadow: "0 1px 2px rgba(0,0,0,.95)" }}>
      <span>Notes missed</span>
      {list.map((x) => (
        <InfoTip key={x.code} words={[`${x.code}${x.model ? ` · ${x.model}` : ""}: ${x.missed.length ? "first turn left out" : "left out nothing"}`, ...x.missed].join("\n")}>
          <span data-missed={x.code} tabIndex={0} className="inline-flex items-center gap-1">{x.model ? <ModelIcon kind={modelKind(x.model)} size={13} /> : null}{x.code}<b style={{ color: x.missed.length ? "#ffd86b" : "#7dffb0" }}>{x.missed.length}</b></span>
        </InfoTip>
      ))}
    </div>
  );
}

export function StartPage({ feed }: { feed: (QueueFeed & { merges?: readonly MergeLike[] }) | null; coordId?: string }) {
  const prefs=useChoices();
  const all = React.useMemo(() => startCardsOf(preparedOf(feed)), [feed]);
  const cards = all.filter(x=>!removed(x,prefs)), hidden=all.filter(x=>removed(x,prefs));
  const [said, setSaid] = React.useState<Record<string, string>>({});
  return (
    <div data-start-page={cards.length} className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between" style={{ padding: "0 2px", color: "#f6f1ff", fontSize: 12.5, textShadow: "0 1px 2px rgba(0,0,0,.95)" }}>
        <b>💬 Command Hub &amp; Group Chat</b>
        <button type="button" data-start-page-back="" onClick={() => setStartSwap(false)} style={{ height: 22, padding: "0 8px", borderRadius: 7, fontSize: 11, fontWeight: 800, color: "#f6f1ff", background: "transparent", border: "1px solid rgba(255,255,255,.3)", cursor: "pointer" }}>◂ Chats</button>
      </div>
      <AllInOneCoordPanel>
        <div data-queue-guide="" style={{font:"12px/1.45 system-ui",color:"#cbd9f1",background:"#142238",padding:10,borderRadius:10,whiteSpace:"normal"}}>
          <b style={{color:"#7debd5"}}>{cards.length} prepared · {hidden.length} removed</b>
          <NeonStatus />
          <div>Queue saves a request for Neon in Antigravity. It does not open an app or start Opus. Check the worker report for a session ID. Remove hides a card in this browser.</div>
          {hidden.length>0&&<details data-queue-removed=""><summary style={{cursor:"pointer"}}>Removed cards</summary>{hidden.map(x=><div key={x.id}><strong>{codeOf(x)}</strong> {x.title}<QueueChoice x={x}/></div>)}</details>}
        </div>
        <CoordinatorCard />
        <MissedNotes />
        <MergeCard merges={feed?.merges} />
        {cards.map((x) => <div key={x.id} style={{background:"#101729a8",borderRadius:12}}><StartCard x={x} said={said[codeOf(x)]} onSaid={(c, w) => setSaid((m) => ({ ...m, [c]: w }))} /><QueueChoice x={x}/></div>)}
        {cards.length ? null : <span data-start-page-empty="" style={{ padding: "6px 4px", fontSize: 11.5, color: "#d9d4ee", textShadow: "0 1px 2px rgba(0,0,0,.9)" }}>No chats prepared. A coordinator prepares them here.</span>}
      </AllInOneCoordPanel>
    </div>
  );
}

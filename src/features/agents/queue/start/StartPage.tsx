"use client";
import { useChoices, removed, QueueChoice } from "../choices";
/**
 * 🚀 STARTPAGE (J, 11 Dec 2026: "put all my start cards in its own page away from chat panes andwith the coordinator
 * start at the top"; "make sure my coordinator is an immediate start card, merge too which should refresh as a card every
 * turn its been used"): the page that stands in the chats' place. Start coordinator first (Fable starts at once; Opus
 * opens its two efforts: "it should be a one click fable or opus option with opus asking for a difference"), then the
 * merge card, which needs no prepared row and so is always there, then every prepared chat, newest at the bottom.
 *
 * Every press opens the app's own new-chat link with the words typed in (J presses Send). The link cannot set the model
 * (read in the app, 11 Dec), so a pressed card says which one to pick. On a phone every Start copies its words and opens
 * the coordinator's chat (`phone.ts`).
 */
import * as React from "react";
import { ModelIcon } from "../../icons";
import { HELPER_ORIGIN } from "../../context";
import { readyMerges, type MergeLike } from "../../coordpanel/taskDots";
import { PANE_DEEP, paneFill } from "../../panel/paneFill";
import { InfoTip } from "../InfoTip";
import { StartCard, go } from "../QueueLine";
import { appLink, codeOf, mergePrompt, modelKind, modelWords, pickWords, preparedOf, startCardsOf, startCoordinatorPrompt, type QueueFeed } from "../queue";
import { onPhone, readDoor, startOnPhone } from "./phone";
import { setStartSwap } from "./swap";

const FABLE = { model: "Fable 5.2", effort: "medium" }, OPUS = "Opus 5.5";
const MERGE = { model: OPUS, effort: "medium" };
/** How long a used card says what to do before it is a fresh card again. */
const SAID_MS = 20_000;

/** Opens the app's new chat; on a phone, the coordinator's with `word` copied. Returns what the card says. */
async function open(prompt: string, run: { model: string; effort: string }, word: string, note = ""): Promise<string> {
  if (!onPhone()) { window.location.href = appLink(prompt); return pickWords(run.model, run.effort); }
  return startOnPhone([word], note);
}

/** What a card that is never used up says after a press; it clears itself, so the card is fresh again. */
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
  const [asking, setAsking] = React.useState(false);
  const [said, setSaid] = useSaid();
  const start = (model: string, effort: string) => {
    setAsking(false);
    const prompt = startCoordinatorPrompt({ model, effort });
    void open(prompt, { model, effort }, "COORDINATOR", `on ${model} ${effort}`).then(setSaid);
  };
  return (
    <Standing name="Start coordinator" emoji="🧭" tone="#7dffb0" said={said} words="New, not tied to the last one">
      {asking ? (
        <>
          {["medium", "high"].map((e) => <button key={e} type="button" data-start-coordinator={`opus-${e}`} onClick={() => start(OPUS, e)} style={key}><ModelIcon kind="opus" effort={e} size={15} />{e}</button>)}
          <button type="button" data-start-coordinator-back="" aria-label="Back to Fable or Opus" onClick={() => setAsking(false)} style={{ ...key, padding: "0 7px", color: "#f6f1ff", background: "transparent", border: "1px solid rgba(255,255,255,.3)" }}>×</button>
        </>
      ) : (
        <>
          <InfoTip words={`${modelWords(FABLE.model, FABLE.effort)}\nReads your Builder notes and starts the first 5 solid chats`}>
            <button type="button" data-start-coordinator="fable" onClick={() => start(FABLE.model, FABLE.effort)} style={key}><ModelIcon kind="fable" effort={FABLE.effort} size={15} />Fable</button>
          </InfoTip>
          <InfoTip words="Opus 5.5: press, then medium or high">
            <button type="button" data-start-coordinator="opus" aria-expanded={false} onClick={() => setAsking(true)} style={key}><ModelIcon kind="opus" size={15} />Opus</button>
          </InfoTip>
        </>
      )}
    </Standing>
  );
}

function MergeCard({ merges }: { merges: readonly MergeLike[] | undefined }) {
  const [said, setSaid] = useSaid();
  const n = readyMerges(merges).length;
  return (
    <Standing name="Merge everything" emoji="🔀" tone="#ffd86b" said={said} words={n ? `${n} ready` : "It finds what is ready and decides"}>
      <InfoTip words={`${modelWords(MERGE.model, MERGE.effort)}\nMerges everything green, then checks the live site`}>
        <button type="button" data-start-merge={n} onClick={() => void open(mergePrompt(MERGE), MERGE, "MERGE").then(setSaid)} style={key}>
          <ModelIcon kind={modelKind(MERGE.model)} effort={MERGE.effort} size={15} />▶ Start
        </button>
      </InfoTip>
    </Standing>
  );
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
    fetch(`${HELPER_ORIGIN}/lanes/file/open/research/coordinator-misses.json`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (on) setList(readMissed(j).slice(-4).reverse()); }, () => { /* no Helper: no counts */ });
    return () => { on = false; };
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
  const [phone, setPhone] = React.useState(false);
  React.useEffect(() => { if (onPhone()) { setPhone(true); void readDoor(HELPER_ORIGIN); } }, []);
  const some = cards.flatMap((x) => (x.cardNo ? [x.cardNo] : [])).slice(0, 3).join(" ");
  return (
    <div data-start-page={cards.length} className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between" style={{ padding: "0 2px", color: "#f6f1ff", fontSize: 12.5, textShadow: "0 1px 2px rgba(0,0,0,.95)" }}>
        <b>🚀 Start</b>
        <button type="button" data-start-page-back="" onClick={() => setStartSwap(false)} style={{ height: 22, padding: "0 8px", borderRadius: 7, fontSize: 11, fontWeight: 800, color: "#f6f1ff", background: "transparent", border: "1px solid rgba(255,255,255,.3)", cursor: "pointer" }}>◂ Chats</button>
      </div>
      {phone && some ? <span data-start-by-number="" style={{ padding: "0 4px", fontSize: 13, color: "#ffd86b", textShadow: "0 1px 2px rgba(0,0,0,.95)" }}>Or write to the coordinator: start {some}</span> : null}
      <div data-queue-guide="" style={{font:"12px/1.45 system-ui",color:"#cbd9f1",background:"#142238",padding:10,borderRadius:10,whiteSpace:"normal"}}>
        <b style={{color:"#7debd5"}}>{cards.length} prepared · {hidden.length} removed</b>
        <div>Start opens a draft. Check the model and effort, then send it in the app. Instructions travel with the draft. Remove hides a card here and on the model buttons in this browser. It leaves saved work intact.</div>
        {hidden.length>0&&<details data-queue-removed=""><summary style={{cursor:"pointer"}}>Removed cards</summary>{hidden.map(x=><div key={x.id}><strong>{codeOf(x)}</strong> {x.title}<QueueChoice x={x}/></div>)}</details>}
      </div>
      <CoordinatorCard />
      <MissedNotes />
      <MergeCard merges={feed?.merges} />
      {cards.map((x) => <div key={x.id} style={{background:"#101729a8",borderRadius:12}}><StartCard x={x} said={said[codeOf(x)]} onSaid={(c, w) => setSaid((m) => ({ ...m, [c]: w }))} /><QueueChoice x={x}/></div>)}
      {cards.length ? null : <span data-start-page-empty="" style={{ padding: "6px 4px", fontSize: 11.5, color: "#d9d4ee", textShadow: "0 1px 2px rgba(0,0,0,.9)" }}>No chats prepared. A coordinator prepares them here.</span>}
    </div>
  );
}

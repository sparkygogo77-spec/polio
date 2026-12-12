"use client";
/**
 * 📑 PROPERPAGES, the Questions page (J: "all the qeustions … are far too big make them small like chat panes"): every
 * open question and picture round, newest first, each one row the size of a chat pane. A question opens in place, one
 * at a time, with its answers as small keys; a picture round opens on the board, where its pictures are big.
 */
import * as React from "react";
import { ANSWER_URL } from "../Decisions";
import type { Decision } from "../lanes";
import type { AllAsk } from "../panel/PaneQuestionAll";
import { post } from "../panel/MessageVoid";
import { AskPic } from "@/features/rounds/AskPic";
import { ChatDone } from "@/features/rounds/ChatDone";
import { KindChip } from "@/features/rounds/KindChip";
import { KIND, kindCounts, type Kind } from "@/features/rounds/rateRules";
import { hasRates } from "@/features/rounds/rateRules";
import { ratesOf, useRates } from "@/features/rounds/rates";
import { useVerdicts } from "@/features/verdict/verdictStore";
import { PAGE, ago } from "./pages";
import { DIM, INK, List, Quiet, rowLook, smallKey } from "./parts";

function Answers({ d, tone, onDone }: { d: Decision; tone: string; onDone: () => void }) {
  const [picks, setPicks] = React.useState<string[]>([]);
  const [own, setOwn] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const multi = d.multi !== false;
  const send = async (answer: string) => {
    if (busy || !answer.trim()) return;
    setBusy(true); setSaid("");
    const r = await post(ANSWER_URL, { id: d.id, answer });
    setBusy(false);
    if (r.ok) onDone(); else setSaid(r.says);
  };
  const all = [...picks, own.trim()].filter(Boolean).join(", ");
  return (
    <div data-cpage-answers={d.id} className="flex flex-col" style={{ gap: 4, marginTop: 6 }}>
      {d.why ? <div style={{ fontSize: 11, color: DIM, overflowWrap: "anywhere" }}>{d.why}</div> : null}
      {d.options.map((o) => {
        const on = picks.includes(o.key);
        return <button key={o.key} type="button" data-cpage-option={o.key} aria-pressed={multi ? on : undefined} title={o.desc || undefined} disabled={busy} onClick={() => (multi ? setPicks((p) => (on ? p.filter((k) => k !== o.key) : [...p, o.key])) : void send(o.key))} style={smallKey(tone, on)}>{o.key} · {o.label}{o.pick ? " ★" : ""}</button>;
      })}
      <div className="flex" style={{ gap: 4 }}>
        <input data-cpage-own="" aria-label="Your own words" placeholder="or your own words" value={own} onChange={(e) => setOwn(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") void send(all); }}
          className="min-w-0 flex-1" style={{ height: 24, padding: "0 7px", borderRadius: 6, fontSize: 11.5, color: INK, background: "#05030a", border: "1px solid rgba(255,255,255,.24)", outline: "none" }} />
        <button type="button" data-cpage-send="" disabled={!all || busy} onClick={() => void send(all)} style={{ ...smallKey(tone, !!all), opacity: all ? 1 : 0.5 }}>Send</button>
      </div>
      {said ? <div role="status" style={{ fontSize: 11, color: "#ffd86b" }}>{said}</div> : null}
    </div>
  );
}

export function QuestionsPage({ asks, decisionOf, now, onRound, onAnswered }: { asks: readonly AllAsk[]; decisionOf: (id: string) => Decision | undefined; now: number; onRound: (id: string) => void; onAnswered: () => void }) {
  const [openId, setOpenId] = React.useState<string | null>(null);
  /* ⭐ RATEPLUS (J, 12 Dec: "i want questions to specify more what type of question it is"; "put an indicator of how many of the
     questions of a chat are answered"): one kind at a time with a press, and each chat's questions together under its count. */
  const verdicts = useVerdicts((s) => s.all), rates = useRates((s) => s.all);
  const ratedOf = (a: AllAsk) => (a.options ?? []).filter(([q, o]) => verdicts[q]?.[o]?.score || hasRates(ratesOf(rates, q, o))).length;
  const [only, setOnly] = React.useState<Kind | null>(null);
  const kinds = kindCounts(asks.map((a) => a.about ?? "words")), on = only && kinds.some((k) => k.kind === only) ? only : null;
  const list = [...asks].filter((a) => !on || (a.about ?? "words") === on).sort((a, b) => b.at - a.at);
  const chats = [...new Set(list.map((a) => a.code))].map((code) => { const mine = list.filter((a) => a.code === code); const d = mine[0]!.chatDone; /* one he rated counts as answered: it stays here until its chat closes it */ return { code, mine, done: d ? { done: d.done + asks.filter((a) => a.code === code && ratedOf(a)).length, of: d.of } : undefined, tone: mine[0]!.tone }; });
  if (!list.length) return <List name="questions"><Quiet>Nothing waits for you.</Quiet></List>;
  return (
    <List name="questions">
      {kinds.length > 1 ? (
        <div data-cpage-kinds="" role="group" aria-label="Kinds of question" className="flex shrink-0 flex-wrap" style={{ gap: 4 }}>
          <button type="button" data-cpage-kind="all" aria-pressed={!on} onClick={() => setOnly(null)} style={smallKey(PAGE.questions.colour, !on)}>All {asks.length}</button>
          {kinds.map(({ kind, n }) => <button key={kind} type="button" data-cpage-kind={kind} aria-pressed={on === kind} title={`Only ${KIND[kind].many.toLowerCase()}`} onClick={() => setOnly(on === kind ? null : kind)} style={smallKey(KIND[kind].colour, on === kind)}>{KIND[kind].icon} {KIND[kind].many} {n}</button>)}
        </div>
      ) : null}
      {chats.map((c) => (<React.Fragment key={c.code}>
      {c.done ? (
        <div data-cpage-chat={c.code} data-answered={`${c.done.done}/${c.done.of}`} className="flex shrink-0 items-center" title={`${c.code}: ${c.done.done} of its ${c.done.of} questions answered (picked, replied or rated)`} style={{ gap: 7, padding: "4px 2px 0", fontSize: 12, fontWeight: 800, color: c.tone }}>
          <span className="min-w-0 truncate">{c.code || "?"}</span>
          <ChatDone done={c.done.done} of={c.done.of} tone={c.tone} />
          <span style={{ color: DIM, fontWeight: 600, fontSize: 11 }}>answered</span>
        </div>
      ) : null}
      {c.mine.map((a) => {
        const d = a.kind === "question" ? decisionOf(a.id) : undefined;
        const open = openId === a.id && !!d, rated = ratedOf(a), of = a.options?.length ?? 0;
        return (
          <div key={a.id} data-cpage-ask={a.id} data-kind={a.kind} data-open={open ? "1" : "0"} className="shrink-0" style={rowLook(a.tone || PAGE.questions.colour)}>
            <button type="button" aria-expanded={d ? open : undefined} onClick={() => (d ? setOpenId(open ? null : a.id) : onRound(a.id))} className="flex w-full min-w-0 items-center text-left" style={{ gap: 8, padding: 0, background: "transparent", border: 0, color: INK, cursor: "pointer" }}>
              {a.pic || a.kind === "round" ? <AskPic src={a.pic} kind={a.about} style={{ flex: "none", width: 40, height: 28, borderRadius: 5 }} /> : null}
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline" style={{ gap: 6, fontSize: 10.5, fontWeight: 800, color: a.tone }}>{a.chatDone ? null : <span className="min-w-0 truncate">{a.code || "?"}</span>}{a.about && a.about !== "words" ? <KindChip kind={a.about} small style={{ alignSelf: "center" }} /> : null}{rated ? <span data-cpage-rated={`${rated}/${of}`} title={`You rated ${rated} of its ${of}`} style={{ color: "#ffd23f" }}>★ {rated}/{of}</span> : null}<span style={{ color: DIM, fontWeight: 600 }}>{a.kind === "round" ? "pictures ↗" : open ? "▾" : "▸"}</span><span style={{ marginLeft: "auto", color: DIM, fontWeight: 600 }}>{ago(a.at, now)}</span></span>
                <span style={open ? { overflowWrap: "anywhere" } : { display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere" }}>{a.title}</span>
              </span>
            </button>
            {open ? <Answers key={d.id} d={d} tone={a.tone} onDone={() => { setOpenId(null); onAnswered(); }} /> : null}
          </div>
        );
      })}
      </React.Fragment>))}
    </List>
  );
}

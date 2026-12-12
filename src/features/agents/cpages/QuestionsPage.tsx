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
  const list = [...asks].sort((a, b) => b.at - a.at);
  if (!list.length) return <List name="questions"><Quiet>Nothing waits for you.</Quiet></List>;
  return (
    <List name="questions">
      {list.map((a) => {
        const d = a.kind === "question" ? decisionOf(a.id) : undefined;
        const open = openId === a.id && !!d;
        return (
          <div key={a.id} data-cpage-ask={a.id} data-kind={a.kind} data-open={open ? "1" : "0"} className="shrink-0" style={rowLook(a.tone || PAGE.questions.colour)}>
            <button type="button" aria-expanded={d ? open : undefined} onClick={() => (d ? setOpenId(open ? null : a.id) : onRound(a.id))} className="flex w-full min-w-0 items-center text-left" style={{ gap: 8, padding: 0, background: "transparent", border: 0, color: INK, cursor: "pointer" }}>
              {a.pic ? <img src={a.pic} alt="" loading="lazy" draggable={false} style={{ flex: "none", width: 40, height: 28, borderRadius: 5, objectFit: "cover" }} /> : null}
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline" style={{ gap: 6, fontSize: 10.5, fontWeight: 800, color: a.tone }}><span className="min-w-0 truncate">{a.code || "?"}</span><span style={{ color: DIM, fontWeight: 600 }}>{a.kind === "round" ? "pictures ↗" : open ? "▾" : "▸"}</span><span style={{ marginLeft: "auto", color: DIM, fontWeight: 600 }}>{ago(a.at, now)}</span></span>
                <span style={open ? { overflowWrap: "anywhere" } : { display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere" }}>{a.title}</span>
              </span>
            </button>
            {open ? <Answers key={d.id} d={d} tone={a.tone} onDone={() => { setOpenId(null); onAnswered(); }} /> : null}
          </div>
        );
      })}
    </List>
  );
}

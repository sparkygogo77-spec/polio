"use client";
/**
 * ❓ PANEQ (J, 8 Dec 02:03: "get rid of this questions page of the coordinator and sorted by newest, instead lets put
 * these questions fit into each chat pane just like this but without some things in the next line"): one box per open
 * question or round, inside the pane of the chat that asked, newest first. No head row, no "+ line", no "Mark answered".
 * The box ends in one terminal line (the question's words are its placeholder; type an answer there), with Send and
 * Scrap all as icons at its right. A press on an option picks it (several OK); 🧊 opens a model take.
 */
import * as React from "react";
import { SendHorizontal, Trash2 } from "lucide-react";
import { sendPicturesAfter, useDraft, usePromptPictures } from "@/features/agents/park/promptPictures";
import { useBoardLook } from "../inbox/BoardLookBar";
import { sizesOf } from "../inbox/qboardLook";
import { SHOWN_OPTIONS, flipPick, judgedOf, picksWords, scrapWords, type Judge, type Judged } from "../../hub/askState";
import { useVerdicts } from "../../verdict/verdictStore";
import { VerdictButtons } from "../../verdict/VerdictButtons";
import { sameFile, spawnAsk, useSpawn } from "../../models/spawn";

export type QOption = { key: string; label: string; desc: string; still: string; take: { name: string; url: string } | null; /** 🦶 GROUNDUP: the clip this option shows. */ clip?: string };
/** ❓ QFIX2: `old` when its chat is over (done, archived, or its coordinator retired): it folds under "Old chats". */
export type QBox = { id: string; kind: "question" | "round"; title: string; chat: string; code: string; icon: string; tone: string; at: number; multi: boolean; old?: boolean; options: QOption[] };

const INK = "#f6f1ff", SOFT = "#cfc6e6", PICKED = "#3dffae";
/* ❓ QFIX2 item 8: a take's judgement, as the model view and the round view gave it. */
const JUDGE: Record<Judge, { mark: string; word: string; tone: string }> = { pick: { mark: "✓", word: "Pick", tone: "#3dffae" }, bad: { mark: "✗", word: "Bad", tone: "#ff8a8a" }, again: { mark: "↻", word: "Try again", tone: "#ffd166" } };

/**
 * ❓ QFIX2 (J, 2 Dec 03:14: "every one i hover over changes my answer and clicking does nothing … too many options and
 * i can only select one and it doesnt even let me click to select one or multiple at all"): pointing at an option only
 * previews it (its row lights, its picture grows); a press anywhere on the row (its picture, its letter, its words)
 * picks it or un-picks it, several at once on every question; Send sends them all as one answer ("B, D"). Four options
 * show; any more fold under "More (n)". Scrap all (03:19: "I didnt like any of them, it should be a scrap all") closes
 * it with "none of these, try again" and J's optional why.
 */
function Box({ b, j, hot, open, onHot, onOpenOne, onChoose, onScrap }: { b: QBox; /** ❓ QFIX2 item 8: its takes' judgements from the one store. */ j: Judged; hot: boolean; open: boolean; onHot: (on: boolean) => void; onOpenOne: (key: string) => void; onChoose: (answer: string) => Promise<string>; onScrap: (why: string) => Promise<string> }) {
  const [at, setAt] = React.useState<string | null>(null);
  const [picks, setPicks] = React.useState<string[]>([]);
  const [more, setMore] = React.useState(false);
  const [own, setOwn] = useDraft(`qbox:${b.id}`);
  /* 🖼 PROMPTPICS3: pictures pasted on the answer line go after the answer to the chat that asked. */
  const pp = usePromptPictures(own, setOwn, `qbox:${b.id}`);
  const [scrap, setScrap] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const z = sizesOf(useBoardLook());
  const keys = b.options.map((x) => x.key);
  const extra = Math.max(0, b.options.length - SHOWN_OPTIONS);
  const shown = more ? b.options : b.options.slice(0, SHOWN_OPTIONS);
  const send = async (go: () => Promise<string>, done: string) => {
    if (busy) return;
    setBusy(true);
    const r = await go();
    setBusy(false);
    setSaid(r || done);
    if (!r) { setPicks([]); setOwn(""); setScrap(null); }
  };
  const pick = (key: string) => setPicks((p) => flipPick(p, key, keys));
  const btn = (on: boolean): React.CSSProperties => ({ height: Math.round(z.fs(24)), padding: "0 9px", borderRadius: 6, fontSize: z.fs(11.5), fontWeight: 800, color: on ? "#04121c" : INK, background: on ? "#fff" : "rgba(255,255,255,.1)", border: `1px solid ${on ? "#fff" : "rgba(255,255,255,.26)"}`, cursor: "pointer", textShadow: "none" });
  const answer = picksWords(picks.map((k) => k.toUpperCase()));
  return (
    <div data-qbox={b.id} data-qbox-kind={b.kind} data-qbox-chat={b.code} data-qbox-hot={hot ? "1" : "0"} data-qbox-open={open ? "1" : "0"} data-qbox-at={at ?? ""} data-qbox-picks={picks.join(",")} data-qbox-old={b.old ? "1" : "0"}
      title={b.title} onMouseEnter={() => onHot(true)} onMouseLeave={() => { onHot(false); setAt(null); }}
      className="flex flex-col gap-1.5 rounded-lg" style={{ padding: 8, background: "rgba(0,0,0,.38)", border: `1px solid ${open ? b.tone : hot ? `${b.tone}aa` : "rgba(255,255,255,.16)"}`, boxShadow: open ? `0 0 10px ${b.tone}66` : "none" }}>
      {/* A question with no options has only its words to show. */}
      {b.options.length ? null : <span data-qbox-words="" style={{ fontSize: 12, lineHeight: 1.3, color: "#fff", fontWeight: 700 }}>{b.title}</span>}
      {j.done ? <span data-qbox-done="" role="status" style={{ fontSize: 11.5, fontWeight: 800, color: PICKED }}>Done: waiting for the chat to make the next grid.</span> : null}
      <ul data-qbox-lines={b.options.length} data-qbox-shown={shown.length} className="m-0 flex list-none flex-col gap-1 p-0">
        {shown.map((x) => {
          const on = picks.includes(x.key), lit = at === x.key;
          return (
            <li key={x.key} data-qbox-option={x.key} data-qbox-picked={on ? "1" : "0"} data-qbox-pos={lit ? "mid" : "off"} role="checkbox" aria-checked={on} tabIndex={0}
              aria-label={`${on ? "Picked" : "Pick"} ${x.key.toUpperCase()} ${x.label}`} title={`${x.key.toUpperCase()} ${x.label}${x.desc ? `: ${x.desc}` : ""}. Press to ${on ? "un-pick" : "pick"} it (several OK).`}
              onMouseEnter={() => setAt(x.key)} onClick={() => pick(x.key)}
              onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); e.stopPropagation(); pick(x.key); } }}
              className="flex cursor-pointer select-none items-center gap-2 rounded-md"
              style={{ padding: "3px 5px", background: on ? "rgba(61,255,174,.16)" : lit ? "rgba(255,255,255,.08)" : "transparent", border: `1px solid ${on ? PICKED : "transparent"}` }}>
              <span aria-hidden data-qbox-tick={x.key} className="grid shrink-0 place-items-center rounded" style={{ width: 16, height: 16, fontSize: 11, fontWeight: 900, color: "#04140b", background: on ? PICKED : "transparent", border: `1.5px solid ${on ? PICKED : "rgba(255,255,255,.45)"}` }}>{on ? "✓" : ""}</span>
              {x.still || x.take ? (
                <span data-qbox-thumb={x.key} className="relative shrink-0 overflow-hidden rounded" style={{ width: Math.round(z.fs(56)), height: Math.round(z.fs(35)), border: `1px solid ${on ? PICKED : "rgba(255,255,255,.25)"}`, background: "#000" }}>
                  {x.still ? <img data-qbox-still={x.key} src={x.still} alt="" draggable={false} style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} /> : null}
                </span>
              ) : null}
              <span className="min-w-0 flex-1 truncate" style={{ fontSize: z.fs(12), color: SOFT }}><b data-qbox-letter={x.key} style={{ color: "#fff" }}>{x.key.toUpperCase()}</b> {x.label}</span>
              {j.marks[x.key] ? <span data-qbox-judged={j.marks[x.key]} title={`You judged it: ${JUDGE[j.marks[x.key]!].word}`} className="shrink-0 rounded" style={{ padding: "1px 5px", fontSize: 10.5, fontWeight: 900, color: "#04140b", background: JUDGE[j.marks[x.key]!].tone }}>{JUDGE[j.marks[x.key]!].mark} {JUDGE[j.marks[x.key]!].word}</span> : null}
              {/* 🦶 GROUNDUP (J: "force the crab to do one of the questions or spawn in a model starting with the animation i clicked on"). */}
              {x.take && x.clip ? <SpawnButton take={x.take} clip={x.clip} k={x.key} label={x.label} style={btn(false)} onOpen={() => onOpenOne(x.key)} /> : null}
              {x.take ? <button type="button" data-qbox-one={x.key} title={`Open ${x.key.toUpperCase()} alone in the workspace`} aria-label={`Open ${x.key.toUpperCase()} ${x.label} alone in the workspace`}
                onClick={(e) => { e.stopPropagation(); onOpenOne(x.key); }} style={{ ...btn(false), width: 26, padding: 0, flexShrink: 0 }}>🧊</button> : null}
            </li>
          );
        })}
      </ul>
      {at ? (
        <div data-qbox-judge={at} className="flex flex-wrap items-center gap-1" style={{ fontSize: 11, color: SOFT }} onClick={(e) => e.stopPropagation()}>
          <span>Judge <b style={{ color: "#fff" }}>{at.toUpperCase()}</b>:</span>
          <VerdictButtons question={b.id} option={at} answer={false} size="tiny" subject={`${b.title} ${b.options.find((x) => x.key === at)?.label ?? ""}`} />
        </div>
      ) : null}
      {extra ? <button type="button" data-qbox-more={extra} aria-expanded={more} onClick={() => setMore((m) => !m)} style={{ ...btn(false), alignSelf: "flex-start" }}>{more ? "Fewer" : `More (${extra})`}</button> : null}
      <form data-qbox-controls="" className="flex min-w-0 items-center gap-1" onSubmit={(e) => { e.preventDefault(); if (own.trim()) { const w = own.trim(); void send(async () => (await onChoose(w)) || (await sendPicturesAfter(pp, b.chat, `Pictures with J's answer to "${b.title}": ${w}`)), "Answered in your words."); } else if (picks.length) void send(() => onChoose(answer), `Sent ${answer}.`); }}>
        <span data-qbox-terminal="" className="flex min-w-0 flex-1 items-center gap-1 rounded-md" style={{ height: 26, padding: "0 8px", border: "1px solid rgba(255,255,255,.22)", background: "rgba(0,0,0,.55)", fontFamily: "ui-monospace, Consolas, monospace" }}>
          <span aria-hidden style={{ color: PICKED, fontSize: 12, fontWeight: 900 }}>›</span>
          <input data-qbox-own-words="" aria-label={`Or type your answer to: ${b.title}`} placeholder={b.title} value={own} onChange={(e) => setOwn(e.target.value)} onKeyDown={(e) => e.stopPropagation()} {...pp.field}
            style={{ flex: 1, minWidth: 0, border: 0, outline: "none", background: "transparent", color: "#fff", fontSize: 11 }} />
        </span>
        <button type="submit" data-qbox-choose={answer} disabled={busy || (!picks.length && !own.trim())} title={own.trim() ? "Send your words as the answer" : picks.length ? `Send ${answer}` : "Press options to pick, or type an answer"} aria-label={own.trim() || !picks.length ? "Send your answer" : `Send ${answer}`}
          className="grid shrink-0 place-items-center" style={{ ...btn(!!picks.length || !!own.trim()), width: 28, height: 26, padding: 0, opacity: picks.length || own.trim() ? 1 : 0.5 }}><SendHorizontal size={14} /></button>
        <button type="button" data-qbox-scrap="" aria-expanded={scrap !== null} title="Scrap all: none of these, close it and ask for new ones" aria-label="Scrap all: none of these" onClick={() => setScrap((s) => (s === null ? "" : null))}
          className="grid shrink-0 place-items-center" style={{ ...btn(false), width: 28, height: 26, padding: 0, color: "#ffc9c9", borderColor: "rgba(255,140,140,.45)" }}><Trash2 size={14} /></button>
      </form>
      {pp.row}
      {scrap !== null ? (
        <form data-qbox-scrap-form="" className="flex min-w-0 flex-wrap items-center gap-1" onSubmit={(e) => { e.preventDefault(); void send(() => onScrap(scrap), "Scrapped: its chat will try again."); }}>
          <input data-qbox-scrap-why="" aria-label="Why none of these (optional)" placeholder="Why none of these? (optional)" value={scrap} onChange={(e) => setScrap(e.target.value)} onKeyDown={(e) => e.stopPropagation()} autoFocus
            style={{ flex: "1 1 150px", minWidth: 0, height: 24, padding: "0 8px", borderRadius: 6, border: "1px solid rgba(255,140,140,.45)", background: "rgba(0,0,0,.55)", color: "#fff", fontSize: 11 }} />
          <button type="submit" data-qbox-scrap-send={scrapWords(scrap)} disabled={busy} style={{ ...btn(true), background: "#ff8c8c", borderColor: "#ff8c8c" }}>Scrap it</button>
          <button type="button" onClick={() => setScrap(null)} style={btn(false)}>Keep</button>
        </form>
      ) : null}
      {said ? <span data-qbox-said="" role="status" style={{ fontSize: 11, color: /^Not/.test(said) ? "#ffc9c9" : "#b8f5c8" }}>{said}</span> : null}
    </div>
  );
}

/** 🦶 GROUNDUP: "Spawn" adds the option's model to the sandbox starting on its clip; "Do it" when that model is already there. */
function SpawnButton({ take, clip, k, label, style, onOpen }: { take: { name: string; url: string }; clip: string; k: string; label: string; style: React.CSSProperties; onOpen: () => void }) {
  const here = useSpawn((s) => s.here.some((u) => sameFile(u, take.url)));
  const word = here ? "Do it" : "Spawn";
  return (
    <button type="button" data-qbox-spawn={k} data-spawn-clip={clip} title={here ? `The ${take.name} in the sandbox does ${label} now` : `Add ${take.name} to the sandbox, starting on ${label}; then it lives like any added model`}
      onClick={(e) => { e.stopPropagation(); spawnAsk(take, clip); const at = useSpawn.getState().ask?.at; /* no model view took it: the take opens alone and starts on the clip */ window.setTimeout(() => { if (at && useSpawn.getState().ask?.at === at) onOpen(); }, 600); }} style={{ ...style, padding: "0 6px", flexShrink: 0, whiteSpace: "nowrap" }}>{word}</button>
  );
}

export function QuestionStack({ boxes, open, onOpenOne, onChoose, onScrap }: { boxes: QBox[]; open: string | null; /** 🔍 ONE TAKE: a 🧊 on an option opens that one take only. */ onOpenOne: (id: string, key: string) => void; onChoose: (id: string, answer: string) => Promise<string>; /** ❓ QFIX2: none of these, try again. */ onScrap: (id: string, why: string) => Promise<string> }) {
  const verdicts = useVerdicts((s) => s.all);
  const [hot, setHot] = React.useState<string | null>(null);
  if (!boxes.length) return null;
  return (
    <div data-question-stack={boxes.length} className="flex flex-col gap-2">
      {/* ❓ QFIX item 2: pointing at an option's picture only makes it bigger, in place. */}
      <style>{"[data-qbox-thumb]{transition:transform 140ms ease;transform-origin:left center}[data-qbox-option]:hover [data-qbox-thumb]{transform:scale(2.4);z-index:5;box-shadow:0 8px 28px rgba(0,0,0,.75)}"}</style>
      {[...boxes].sort((a, b) => b.at - a.at).map((b) => (
        <Box key={b.id} b={b} j={judgedOf(b.id, b.options.map((x) => x.key), verdicts)} hot={hot === b.id} open={open === b.id}
          onHot={(on) => setHot(on ? b.id : null)} onOpenOne={(key) => onOpenOne(b.id, key)} onChoose={(a) => onChoose(b.id, a)} onScrap={(why) => onScrap(b.id, why)} />
      ))}
    </div>
  );
}

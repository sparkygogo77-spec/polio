"use client";
/**
 * 💬 QHUB6 Part 3 (J, 29 Nov ~19:50, on a chat's "To look at": "hovering over the question shouldnt automatically force it
 * open it should ONLY open on hover unless clicked not open permanently … put questions stacked vertically here and make
 * each box one question all the same size with the slideshows being the options, and full controls under each box open
 * should be just clicking on the image no need for a button, delete, maybe a button to sort questions by chat or
 * recency, I WANT MODEL glb views not these pictures").
 *
 * One box per question or round, stacked, every box the same size. Inside each, its options as a slideshow (the one J
 * is on in the middle, its neighbours peeking in). Pointing at a box previews it (and only while pointing); a press on
 * the picture opens it for good (a model-take question in the model view, all its takes side by side), a press again
 * closes it. Under each box: its letters, Choose (or Pick for several), + line, and a line to type an answer. No Open
 * and no Delete button. A model-take option plays as a live model in the box, but only in the box pointed at or opened,
 * and only the one in the middle: every other one is its still picture (J's PC runs at 100%).
 */
import * as React from "react";
import { useDraft } from "@/features/agents/park/promptPictures";
import { sortAsks, type AskSort } from "../askRow";
import { useBoardLook } from "../inbox/BoardLookBar";
import { sizesOf } from "../inbox/qboardLook";
import { SHOWN_OPTIONS, flipPick, judgedOf, picksWords, scrapWords, stackOrder, type Judge, type Judged } from "../../hub/askState";
import { useVerdicts } from "../../verdict/verdictStore";
import { VerdictButtons } from "../../verdict/VerdictButtons";
import { DeleteQuestion } from "../inbox/DeleteQuestion";
import { sameFile, spawnAsk, useSpawn } from "../../models/spawn";

export type QOption = { key: string; label: string; desc: string; still: string; take: { name: string; url: string } | null; /** 🦶 GROUNDUP: the clip this option shows. */ clip?: string };
/** ❓ QFIX2: `old` when its chat is over (done, archived, or its coordinator retired): it folds under "Old chats". */
export type QBox = { id: string; kind: "question" | "round"; title: string; chat: string; code: string; icon: string; tone: string; at: number; multi: boolean; old?: boolean; options: QOption[] };

const SORT_KEY = "polio.manager.questionSort";
const readSort = (): AskSort => { try { return localStorage.getItem(SORT_KEY) === "chat" ? "chat" : "recent"; } catch { return "recent"; } };
const keepSort = (s: AskSort) => { try { localStorage.setItem(SORT_KEY, s); } catch { /* this visit only */ } };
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
function Box({ b, j, hot, open, onHot, onOpen, onOpenOne, onChoose, onScrap, onMark, onLine }: { b: QBox; /** ❓ QFIX2 item 8: its takes' judgements from the one store. */ j: Judged; hot: boolean; open: boolean; onHot: (on: boolean) => void; onOpen: () => void; onOpenOne: (key: string) => void; onChoose: (answer: string) => Promise<string>; onScrap: (why: string) => Promise<string>; onMark: () => Promise<string>; onLine: () => void }) {
  const [at, setAt] = React.useState<string | null>(null);
  const [picks, setPicks] = React.useState<string[]>([]);
  const [more, setMore] = React.useState(false);
  const [own, setOwn] = useDraft(`qbox:${b.id}`);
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
      onMouseEnter={() => onHot(true)} onMouseLeave={() => { onHot(false); setAt(null); }}
      className="flex flex-col gap-1.5 rounded-lg" style={{ padding: 8, background: "rgba(0,0,0,.38)", border: `1px solid ${open ? b.tone : hot ? `${b.tone}aa` : "rgba(255,255,255,.16)"}`, boxShadow: open ? `0 0 10px ${b.tone}66` : "none" }}>
      <div data-qbox-head="" className="flex items-center gap-1.5" style={{ minHeight: 34, minWidth: 0 }}>
        <span aria-hidden style={{ flexShrink: 0, fontSize: 12, lineHeight: 1, padding: "2px 3px", borderRadius: 5, background: "rgba(255,255,255,.86)" }}>{b.icon}</span>
        <b style={{ flexShrink: 0, fontSize: 11.5, color: b.tone }}>{b.code}</b>
        <span title={b.title} style={{ minWidth: 0, fontSize: 12, lineHeight: 1.3, color: "#fff", fontWeight: 700, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{b.title}</span>
        <span className="flex-1" />
        {j.judged ? <span data-qbox-judged-count={`${j.judged}/${j.of}`} title="Takes you judged (Pick, Bad attempt, Try again), here or in the model view" style={{ flexShrink: 0, fontSize: 11, fontWeight: 800, color: j.judged === j.of ? PICKED : SOFT }}>{j.judged} of {j.of} judged</span> : null}
        <button type="button" data-qbox-open-cube="" aria-pressed={open} title={open ? "Close it" : "Open it in the workspace"} aria-label={open ? `Close ${b.title}` : `Open ${b.title} in the workspace`} onClick={onOpen} style={{ ...btn(open), flexShrink: 0 }}>🧊 {open ? "Close" : "Open"}</button>
        <DeleteQuestion id={b.id} title={b.title} what={b.kind === "round" ? "picture round" : "question"} />
      </div>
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
      <div data-qbox-controls="" className="flex flex-wrap items-center gap-1">
        <button type="button" data-qbox-choose={answer} disabled={busy || !picks.length} onClick={() => void send(() => onChoose(answer), `Sent ${answer}.`)}
          style={{ ...btn(!!picks.length), opacity: picks.length ? 1 : 0.5 }}>{picks.length ? `Send ${answer}` : "Press options to pick"}</button>
        <button type="button" data-qbox-line="" title="Type a line about this one, for its chat" onClick={onLine} style={btn(false)}>+ line</button>
        <button type="button" data-qbox-mark="" title="You already answered this somewhere: close it here and tell its chat" onClick={() => void send(onMark, "Marked answered.")} style={btn(false)}>Mark answered</button>
        <button type="button" data-qbox-scrap="" aria-expanded={scrap !== null} title="None of these: close it and ask for new ones" onClick={() => setScrap((s) => (s === null ? "" : null))} style={{ ...btn(false), color: "#ffc9c9", borderColor: "rgba(255,140,140,.45)" }}>Scrap all: none of these</button>
        <form data-qbox-own="" className="flex min-w-0 gap-1" style={{ flex: "1 1 150px" }} onSubmit={(e) => { e.preventDefault(); if (own.trim()) void send(() => onChoose(own.trim()), "Answered in your words."); }}>
          <input data-qbox-own-words="" aria-label={`Or type your answer to: ${b.title}`} placeholder="Or type your answer…" value={own} onChange={(e) => setOwn(e.target.value)} onKeyDown={(e) => e.stopPropagation()}
            style={{ flex: 1, minWidth: 0, height: 24, padding: "0 8px", borderRadius: 6, border: "1px solid rgba(255,255,255,.22)", background: "rgba(0,0,0,.55)", color: "#fff", fontSize: 11 }} />
          <button type="submit" disabled={busy || !own.trim()} style={{ ...btn(!!own.trim()), opacity: own.trim() ? 1 : 0.5 }}>Answer</button>
        </form>
      </div>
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

export function QuestionStack({ boxes, open, onPreview, onOpen, onOpenOne, onChoose, onScrap, onMark, onLine }: { boxes: QBox[]; open: string | null; onPreview: (id: string | null) => void; onOpen: (id: string) => void; /** 🔍 ONE TAKE: a 🧊 on an option opens that one take only. */ onOpenOne?: (id: string, key: string) => void; onChoose: (id: string, answer: string) => Promise<string>; /** ❓ QFIX2: none of these, try again. */ onScrap: (id: string, why: string) => Promise<string>; /** ❓ QFIX2 item 8: closed by hand. */ onMark: (id: string) => Promise<string>; onLine: (id: string) => void }) {
  const verdicts = useVerdicts((s) => s.all);
  const [sort, setSort] = React.useState<AskSort>(readSort);
  const [hot, setHot] = React.useState<string | null>(null);
  const [showOld, setShowOld] = React.useState(false);
  /* ❓ QFIX2 item 3: newest first; boxes of chats that are over sit in their own folded group at the bottom. */
  const { live, old } = React.useMemo(() => { const g = stackOrder(boxes.map((b) => ({ ...b, old: !!b.old }))); return { live: sortAsks(g.live, sort), old: sortAsks(g.old, sort) }; }, [boxes, sort]);
  if (!boxes.length) return null;
  const flip = () => { const s: AskSort = sort === "recent" ? "chat" : "recent"; setSort(s); keepSort(s); };
  const box = (b: QBox) => (
    <Box key={b.id} b={b} j={judgedOf(b.id, b.options.map((x) => x.key), verdicts)} hot={hot === b.id} open={open === b.id}
      /* ❓ QFIX item 3: pointing at a box only lights it; the workspace changes on a press (🧊 Open), never on hover. */
      onHot={(on) => { setHot(on ? b.id : null); void onPreview; }}
      onOpen={() => onOpen(b.id)} onOpenOne={(key) => (onOpenOne ? onOpenOne(b.id, key) : onOpen(b.id))} onChoose={(a) => onChoose(b.id, a)} onScrap={(why) => onScrap(b.id, why)} onMark={() => onMark(b.id)} onLine={() => onLine(b.id)} />
  );
  return (
    <div data-question-stack={boxes.length} data-question-sort={sort} className="flex flex-col gap-2">
      {/* ❓ QFIX item 2: pointing at an option's picture only makes it bigger, in place. */}
      <style>{"[data-qbox-thumb]{transition:transform 140ms ease;transform-origin:left center}[data-qbox-option]:hover [data-qbox-thumb]{transform:scale(2.4);z-index:5;box-shadow:0 8px 28px rgba(0,0,0,.75)}"}</style>
      <div className="flex items-center gap-2" style={{ fontSize: 11.5, color: SOFT }}>
        <span>{live.length} waiting · press options to pick (several OK), then Send</span>
        <span className="flex-1" />
        <button type="button" data-question-sort-key={sort} onClick={flip} title="Sort by chat or by when each was asked"
          style={{ height: 22, padding: "0 9px", borderRadius: 6, fontSize: 11, fontWeight: 800, color: INK, background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.26)", cursor: "pointer" }}>Sort: {sort === "recent" ? "newest first" : "by chat"}</button>
      </div>
      {live.map(box)}
      {old.length ? (
        <div data-question-old={old.length} className="flex flex-col gap-2">
          <button type="button" data-question-old-fold="" aria-expanded={showOld} onClick={() => setShowOld((v) => !v)} title="Questions from chats that are finished, archived or retired"
            style={{ alignSelf: "flex-start", height: 24, padding: "0 10px", borderRadius: 6, fontSize: 11.5, fontWeight: 800, color: SOFT, background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.2)", cursor: "pointer" }}>{showOld ? "▾" : "▸"} Old chats ({old.length})</button>
          {showOld ? old.map(box) : null}
        </div>
      ) : null}
    </div>
  );
}

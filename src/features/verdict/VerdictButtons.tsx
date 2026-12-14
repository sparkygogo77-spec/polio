"use client";
/**
 * 👍 VERDICT, ⭐ RATE10, 🎚 RATESEND: what every option of a round carries: its 1 to 10, Why (scales, reasons, parts), words
 * and tags. J, 13 Dec 2026: "it never should have gone in the first place without me sending it, remove the pick buttons,
 * lets go to ratings, 10 is a pick". So nothing here sends: each press is a draft (drafts.ts) until Send on the round
 * (SendRound.tsx). This replaces "one press sends" (6 Dec) and "a rating sends at once" (11 Dec).
 * A plain word question (`words`) has no rating: it keeps its answer key, which only marks the answer for Send.
 */
import * as React from "react";
import { biomeOf, biomeTag, roundKind, scoreColour, SCORE_FACE, type Level, type Tag } from "./verdictRules";
import { RateTen } from "./RateTen";
import { GrowNote } from "./GrowNote";
import { TagChips } from "./TagChips";
import { SendRound } from "./SendRound";
import { pictureKey, waitPictures, type RoundSend } from "./roundSend";
import { setDraft, touchDraft, useDrafts } from "./drafts";
import { sendIterate, setTicked as keepTicked, tickedOf, useTicked, useVerdicts, useVerdictLog } from "./verdictStore";
import { usePromptPictures } from "@/features/agents/park/promptPictures";
import { answerWithPictures } from "@/features/agents/panel/inlineTokens";
import { postPress } from "@/features/markup/MarkupLayer";
import { useFloatNote } from "@/features/agents/park/floatNotes";
import { RateScales } from "@/features/rounds/RateScales";
import { hasRates, kindOf } from "@/features/rounds/rateRules";
import { ratesOf, useRates } from "@/features/rounds/rates";

export const LEVEL_COLOUR: Record<Level, string> = { pick: "#3dffae", bad: "#ff8a8a", again: "#ffd166" };

export interface VerdictButtonsProps {
  /** The question or round (or `round/set`) the option belongs to. */
  question: string;
  option: string;
  disabled?: boolean;
  size?: "small" | "tiny";
  /** 🗂 SHELF: the model's own words (name, folder), read for its biome tag. */
  subject?: string;
  /** 🧺 LEFTOVERS: the line opens above the buttons (a fixed bottom strip). */
  up?: boolean;
  /** ⭐ RATEPLUS: beside the vertical rating (RateRail) only the words and the tags. */
  bare?: boolean;
  /** ⭐ RATEPLUS: where the card has no room for the scales, its Why key opens them elsewhere. */
  onWhy?: () => void;
  /** A plain word question: an answer key in place of the rating. */
  words?: boolean;
  /** The round's Send, drawn here when this is the only thing rated (else the caller draws one SendRound for the round). */
  send?: RoundSend;
}

export function VerdictButtons({ question, option, disabled, size = "small", subject = "", up = false, bare = false, onWhy, words: plain = false, send }: VerdictButtonsProps) {
  const went = useVerdicts((s) => s.all[question]?.[option]);
  const draft = useDrafts((s) => s.all[question]?.[option]);
  const score = draft?.score ?? went?.score, text = draft?.words ?? went?.words ?? "";
  const [open, setOpen] = React.useState(false);
  const setWords = React.useCallback((v: string) => setDraft(question, option, { words: v }), [question, option]);
  /* 🖍 MARKNOTES: words not sent yet stand in the C-Panel's note list too. */
  useFloatNote(`rate:${question}:${option}`, `on ${option.toUpperCase()}`, draft?.words ?? "", setWords);
  const pp = usePromptPictures(text, setWords, `verdict:${question}:${option}`);
  /* 🖼 PROMPTPICS: pictures on the words wait for Send like the words; they go ahead of it as a note on the option. */
  const now = React.useRef({ pp, text });
  now.current = { pp, text };
  React.useEffect(() => {
    waitPictures(pictureKey(question, option), pp.count ? async () => {
      const { pp: p, text: t } = now.current;
      const bad = await postPress(p.press({ kind: "note", target: "coordinator", text: `Pictures for my rating of ${option.toUpperCase()} of ${question}: ${t}` }) as never);
      if (bad) return `Not sent: the pictures did not go (${bad}).`;
      setDraft(question, option, { words: answerWithPictures(t) });
      p.clear();
      return "";
    } : null);
  }, [pp.count, question, option]);
  const ticked = useTicked((s) => tickedOf(s.all, question, option));
  const setTicked = (t: Tag[]) => { keepTicked(question, option, t); touchDraft(question, option); };
  const [said, setSaid] = React.useState("");
  const [iterated, setIterated] = React.useState(false);
  /* ⭐ RATEPLUS: concept, execution, detail, the checklist and the parts, one press away on every card. */
  const [scales, setScales] = React.useState(false);
  const scored = useRates((s) => hasRates(ratesOf(s.all, question, option)));
  /* 🎯 ROUNDS3: hover of the card this sits in (or focus inside it) brings the tag row up. */
  const root = React.useRef<HTMLSpanElement>(null);
  const [hot, setHot] = React.useState(bare);
  React.useEffect(() => {
    const el = root.current?.parentElement ?? root.current;
    if (!el) return;
    /* ⭐ RATE10: the pointer leaving never hides a tag he is typing (focus still inside keeps the row up). */
    const on = () => setHot(true), off = (e: Event) => {
      if (e.type === "focusout") { const to = (e as FocusEvent).relatedTarget as Node | null; if ((to && el.contains(to)) || el.matches(":hover")) return; } // focus leaving while the pointer is still on the card keeps the row
      else if (el.contains(document.activeElement) && (document.activeElement as HTMLElement).tagName === "INPUT") return;
      if (!bare) setHot(false);
    };
    el.addEventListener("pointerenter", on); el.addEventListener("pointerleave", off); el.addEventListener("focusin", on); el.addEventListener("focusout", off);
    return () => { el.removeEventListener("pointerenter", on); el.removeEventListener("pointerleave", off); el.removeEventListener("focusin", on); el.removeEventListener("focusout", off); };
  }, [bare]);
  const field = React.useRef<HTMLTextAreaElement>(null);
  React.useEffect(() => { setSaid(""); setIterated(false); setOpen(false); }, [question, option]);
  const waiting = useVerdictLog((s) => s.outbox.filter((o) => o.question === question && o.option === option).length);
  /* 🗂 SHELF (J: "make it automatic the biome type it is"): the biome read off the model, ticked for him when a line opens. */
  const kind = React.useMemo(() => roundKind(`${subject} ${question}`), [subject, question]);
  const auto = React.useMemo(() => { if (kind !== "mob") return null; const b = biomeOf(`${subject} ${question} ${option}`); return b ? biomeTag(b) : null; }, [kind, subject, question, option]);
  React.useEffect(() => { if (open) field.current?.focus(); }, [open]);
  const pad = size === "tiny" ? "2px 6px" : "4px 9px", font = size === "tiny" ? 10.5 : 11.5;
  const picked = draft ? !!draft.pick || draft.score === 10 : went?.level === "pick", GREEN = LEVEL_COLOUR.pick;
  return (
    <span ref={root} data-verdict={option} data-verdict-for={question} data-verdict-level={draft ? "draft" : went?.level ?? ""} className={`flex min-w-0 ${up ? "flex-col-reverse" : "flex-col"} gap-1`} onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}>
      {bare ? null : (
        <span className="flex flex-wrap items-center gap-1.5">
          {plain ? (
            <button type="button" data-answer-key={option} aria-pressed={picked} disabled={disabled} title={`${option.toUpperCase()} is your answer (it goes when you press Send)`} onClick={() => setDraft(question, option, draft?.pick ? null : { pick: true, at: Date.now() })} className="shrink-0 rounded-md font-black"
              style={{ padding: pad, fontSize: font, whiteSpace: "nowrap", cursor: "pointer", color: picked ? "#04121c" : GREEN, background: picked ? GREEN : "rgba(255,255,255,.07)", border: `1px solid ${GREEN}` }}>{picked ? "✓ " : ""}Answer {option.toUpperCase()}</button>
          ) : <RateTen score={score} onRate={(n) => setDraft(question, option, { score: n, at: Date.now() })} disabled={disabled} size={size} label={option.toUpperCase()} />}
          {/* 🎚 RATESEND job 3: always in its place; a key that came with the pointer moved the ones beside it. */}
          {plain ? null : <button type="button" data-rate-more={option} aria-expanded={scales} title="Concept, execution, detail, a checklist of reasons, and each part on its own" onClick={() => (onWhy ? onWhy() : setScales((v) => !v))} className="shrink-0 rounded-md font-black"
            style={{ padding: pad, fontSize: font, whiteSpace: "nowrap", cursor: "pointer", color: scored ? "#04121c" : "#cfd6ff", background: scored ? "#8fd0ff" : "rgba(255,255,255,.07)", border: "1px solid #8fd0ff88" }}>{scales ? "Why ▴" : "Why ▾"}</button>}
        </span>
      )}
      {scales && !bare ? <RateScales question={question} option={option} label={subject} kind={kindOf({ id: question, title: subject, options: [{ picture: "x" }] })} /> : null}
      {open ? (
        <span className="flex flex-col gap-1">
          <span data-verdict-line="" className="flex gap-1">
            <GrowNote ref={field} data-verdict-words="" aria-label={`Words about ${option.toUpperCase()}`} placeholder="Why? (kept until you press Send)" value={text} onChange={setWords} pictures={pp.field} font={font} onEscape={() => setOpen(false)} />
            <button type="button" data-verdict-close="" aria-label="Close this line" title="Close this line: your words stay until you send" onClick={() => setOpen(false)} className="shrink-0 rounded-md font-black" style={{ padding: pad, fontSize: font, color: "#fff", background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.3)" }}>×</button>
          </span>
          {pp.row}
        </span>
      ) : draft || went || bare ? (
        <span data-verdict-said="" className="flex flex-wrap items-center gap-1.5" style={{ fontSize: font - 0.5, color: score ? scoreColour(score) : GREEN }}>
          {text ? <span className="min-w-0">{score ? `${SCORE_FACE[score]?.face ?? ""} ${score}/10: ` : ""}{text}</span> : null}
          <button type="button" data-verdict-why={option} onClick={() => setOpen(true)} className="shrink-0 rounded" style={{ padding: "0 5px", fontSize: font - 1, color: "#fff", background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.25)" }}>＋ say why</button>
          {!draft && went?.level === "pick" && !plain ? <button type="button" data-verdict-iterate={option} title="One press: the round's chat makes a new round, this one polished plus 3 new types" onClick={() => void sendIterate(question, option, ticked).then((why) => { if (why) setSaid(why); else setIterated(true); })} className="shrink-0 rounded font-black" style={{ padding: "0 6px", fontSize: font - 0.5, color: "#04121c", background: iterated ? "#b8f5c8" : "#ffd479", border: 0 }}>{iterated ? "✓ 3 new + polish asked" : "3 new + polish this"}</button> : null}
        </span>
      ) : null}
      {waiting ? <span role="status" data-verdict-waiting={waiting} style={{ fontSize: font - 0.5, color: "#ffc9c9", fontWeight: 800 }}>Sent: it arrives when the Helper on your PC is back.</span> : said ? <span role="status" data-verdict-error="" style={{ fontSize: font - 0.5, color: "#ffc9c9" }}>{said}</span> : null}
      {/* 🎯 ROUNDS3: tags only on hover (the chosen ones stay). 🎚 RATESEND job 3: the row keeps one line of its own, and lies
          over what is under it when it needs more, so pointing at a card never moves anything in it. */}
      {plain ? null : bare ? <span data-verdict-tags="hover" className="block min-w-0"><TagChips ticked={ticked} onTicked={setTicked} font={font - 1} auto={auto} kind={kind} /></span> : (
        <span data-verdict-tags={hot ? "hover" : ticked.length ? "chosen" : "hidden"} className="relative block min-w-0" style={{ height: 22 }}>
          {hot || ticked.length ? (
            <span className="absolute block" style={{ left: 0, right: 0, top: 0, borderRadius: 8, ...(hot ? { zIndex: 7, background: "rgba(10,8,26,.97)" } : { height: 22, overflow: "hidden" }) }}>
              <TagChips ticked={ticked} onTicked={setTicked} font={font - 1} auto={auto} kind={kind} only={!hot} />
            </span>
          ) : null}
        </span>
      )}
      {send ? <SendRound {...send} /> : null}
    </span>
  );
}

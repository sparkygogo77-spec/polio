"use client";
/**
 * 👍 VERDICT: the three buttons every option J is shown carries (Pick, Bad attempt, Try again), one shared piece so they
 * look, close and send the same everywhere. The option's verdict stays lit.
 *
 * 🎯 ROUNDS3 (J, 6 Dec 2026: "I should be able to one click select for each choice, and if I WANT to add the tags I can,
 * they should only show up on hover"): one press IS the answer: it sends at once (with the tags he had chosen), and the
 * undo stays beside it. The words box is optional and opens only from "＋ say why" after a Bad attempt or Try again. The
 * tag row shows on hover of the card (off hover only the chosen tags stay), and only the tags that fit the round's kind.
 * A picked option also gets "3 new + polish this" (one press: the original polished plus 3 new types).
 *
 * ⭐ RATE10 (J, 11 Dec 2026: "give me a new way to rate instead of pick bad or try again, let me give it a 1/10 rating
 * each in a fun and interactive way each option"): Bad attempt and Try again are a 1 to 10 rating now (RateTen); Pick
 * stays beside it, the one press that chooses. A rating sends at once, like the old buttons. "make sure my tags save for
 * each option when i add them": the ticked tags are kept per option (verdictStore's useTicked), never cleared by a press
 * or by another option coming up, and when the option is already rated or picked a change of tags goes to the chat too.
 */
import * as React from "react";
import { biomeOf, biomeTag, roundKind, levelOfScore, LEVEL_ASK, LEVEL_WORDS, scoreColour, SCORE_FACE, type Level, type Tag } from "./verdictRules";
import { RateTen } from "./RateTen";
import { GrowNote } from "./GrowNote";
import { TagChips } from "./TagChips";
import { sendIterate, sendVerdict, setTicked as keepTicked, tickedOf, useTicked, useVerdicts, useVerdictLog } from "./verdictStore";
import { useDraft, usePromptPictures } from "@/features/agents/park/promptPictures";
import { answerWithPictures } from "@/features/agents/panel/inlineTokens";
import { postPress } from "@/features/markup/MarkupLayer";
import { noteSent } from "@/features/markup/model/noteWords";
import { useFloatNote } from "@/features/agents/park/floatNotes";
import { RateScales } from "@/features/rounds/RateScales";
import { hasRates, kindOf } from "@/features/rounds/rateRules";
import { ratesOf, useRates } from "@/features/rounds/rates";

export const LEVEL_COLOUR: Record<Level, string> = { pick: "#3dffae", bad: "#ff8a8a", again: "#ffd166" };

export interface VerdictButtonsProps {
  /** The question or round the option belongs to (one Pick per question). */
  question: string;
  /** The option's key. */
  option: string;
  /** False for a round's take, whose pick does not answer a question by itself. */
  answer?: boolean;
  disabled?: boolean;
  /** Called after a verdict went to the Helper. */
  onSent?: (level: Level, words: string, tags: Tag[]) => void;
  /** Extra attributes for the Pick button (older tests and callers find it by them). */
  pickAttrs?: Record<string, string>;
  /** 📄 PAPERVIEW2: on a question that takes several, Pick only adds or takes off this option; the caller sends them all together. */
  toggle?: { on: boolean; flip: () => void };
  size?: "small" | "tiny";
  /** 🗂 SHELF: the model's own words (name, folder), read for its biome tag. */
  subject?: string;
  /** 🧺 LEFTOVERS: the line opens above the buttons (a fixed bottom strip, like the swap view's). */
  up?: boolean;
  /** ⭐ RATEPLUS: beside the vertical rating (RateRail) only the words, the tags and what was sent: the numbers and Pick are drawn there. */
  bare?: boolean;
  /** ⭐ RATEPLUS: where the card has no room for the scales, its Why key opens them elsewhere (the big view's rail). */
  onWhy?: () => void;
}

export function VerdictButtons({ question, option, answer, disabled, onSent, pickAttrs, size = "small", subject = "", up = false, toggle, bare = false, onWhy }: VerdictButtonsProps) {
  const mine = useVerdicts((s) => s.all[question]?.[option]);
  const [open, setOpen] = useDraft<Level | null>(`verdict:${question}:${option}:open`, null);
  const [words, setWords] = useDraft(`verdict:${question}:${option}`);
  const pp = usePromptPictures(words, setWords, `verdict:${question}:${option}`);
  const ticked = useTicked((s) => tickedOf(s.all, question, option));
  /* A change of tags on an option already rated or picked goes to the chat after a short pause (several presses, one row). */
  const resend = React.useRef<{ timer: ReturnType<typeof setTimeout>; go: () => void } | null>(null);
  const setTicked = (t: Tag[]) => {
    keepTicked(question, option, t);
    if (resend.current) clearTimeout(resend.current.timer);
    resend.current = null;
    const m = useVerdicts.getState().all[question]?.[option];
    if (!m) return;
    const go = () => { resend.current = null; void sendVerdict(question, option, m.level, m.words, { answer: false, tags: t, score: m.score }).then((why) => { if (why) { setSaid(why); setWent("kept"); } else setWent("sent"); }); };
    resend.current = { timer: setTimeout(go, 2000), go };
  };
  React.useEffect(() => () => { const r = resend.current; if (r) { clearTimeout(r.timer); r.go(); } }, [question, option]);
  const [busy, setBusy] = React.useState(false);
  const [said, setSaid] = React.useState("");
  /* ❓ QFIX item 6: what the last press did, said plainly until the next one, and the day's list one press away. */
  const [went, setWent] = React.useState<"" | "sent" | "kept">("");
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
  /* One piece serves several options in turn (a question page): what was ticked or typed for one never rides on to the next. */
  React.useEffect(() => { setWent(""); setSaid(""); setIterated(false); }, [question, option]);
  const waiting = useVerdictLog((s) => s.outbox.filter((o) => o.question === question && o.option === option).length);
  const field = React.useRef<HTMLTextAreaElement>(null);
  /* 🗂 SHELF (J: "make it automatic the biome type it is"): the biome read off the model, ticked for him when a line opens. */
  const kind = React.useMemo(() => roundKind(`${subject} ${question}`), [subject, question]);
  const auto = React.useMemo(() => { if (kind !== "mob") return null; const b = biomeOf(`${subject} ${question} ${option}`); return b ? biomeTag(b) : null; }, [kind, subject, question, option]);
  React.useEffect(() => { if (open) field.current?.focus(); }, [open]);

  useFloatNote(`rate:${question}:${option}`, `on ${option.toUpperCase()}`, open ? words : "", setWords);
  const send = async (level: Level, text = words, fromBox = false, score?: number) => {
    if (busy) return;
    setBusy(true); setSaid("");
    /* 🖼 PROMPTPICS: pictures on the words go ahead as a note on the option (the terminal line's way); the verdict names them. */
    const pics = fromBox && pp.count;
    if (pics) {
      const bad = await postPress(pp.press({ kind: "note", target: "coordinator", text: `Pictures for my ${LEVEL_WORDS[level]} on ${option.toUpperCase()} of ${question}: ${text}` }) as never);
      if (bad) { setBusy(false); setSaid(`Not sent: the pictures did not go (${bad}).`); setWent("kept"); return; }
      text = answerWithPictures(text);
    }
    const why = await sendVerdict(question, option, level, text, { answer, tags: ticked, score });
    if (pics) pp.clear();
    setBusy(false);
    if (why) { setSaid(why); setWent("kept"); if (fromBox) { setOpen(null); setWords(""); } return; }
    setWent("sent");
    if (fromBox) noteSent([text]);
    /* A press that sent at once must not close a words box he opened meanwhile. */
    if (fromBox) { setOpen(null); setWords(""); }
    onSent?.(level, text.trim(), ticked);
  };
  /* One press is the answer: it goes at once. */
  const press = (level: Level) => { setOpen(null); setWent(""); void send(level, ""); };
  /* ⭐ RATE10: a rating is the answer too; words he gave the option before stay with it. */
  const rate = (n: number) => { setOpen(null); setWent(""); void send(levelOfScore(n), mine && mine.level !== "pick" ? mine.words : "", false, n); };
  const boxScore = open && open !== "pick" ? mine?.score : undefined;
  const iterate = async () => {
    if (busy) return;
    setBusy(true); setSaid("");
    const why = await sendIterate(question, option, ticked);
    setBusy(false);
    if (why) setSaid(why); else setIterated(true);
  };
  const pad = size === "tiny" ? "2px 6px" : "4px 9px", font = size === "tiny" ? 10.5 : 11.5;
  return (
    <span ref={root} data-verdict={option} data-verdict-for={question} data-verdict-level={mine?.level ?? ""} className={`flex min-w-0 ${up ? "flex-col-reverse" : "flex-col"} gap-1`} onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}>
      {bare ? null : <span className="flex flex-wrap items-center gap-1.5">
        <RateTen score={mine?.score} onRate={rate} disabled={disabled || busy} size={size} label={option.toUpperCase()} />
        {(["pick"] as const).map((l) => {
          const picks = l === "pick" ? toggle : undefined;
          const lit = picks ? picks.on : mine?.level === l, on = open === l;
          return (
            <button
              key={l}
              type="button"
              data-verdict-button={l}
              aria-pressed={lit}
              disabled={disabled || busy}
              title={lit && mine?.words ? `${LEVEL_WORDS[l]}: ${mine.words}` : `${LEVEL_WORDS[l]} ${option.toUpperCase()}: one press sends it`}
              onClick={() => (picks ? picks.flip() : press(l))}
              {...(l === "pick" ? pickAttrs : undefined)}
              className="shrink-0 rounded-md font-black"
              style={{ padding: pad, fontSize: font, whiteSpace: "nowrap", cursor: "pointer", color: lit || on ? "#04121c" : LEVEL_COLOUR[l], background: lit ? LEVEL_COLOUR[l] : on ? "#fff" : "rgba(255,255,255,.07)", border: `1px solid ${LEVEL_COLOUR[l]}` }}
            >
              {picks?.on ? "✓ Picked" : LEVEL_WORDS[l]}
            </button>
          );
        })}
        {hot || scored || scales ? <button type="button" data-rate-more={option} aria-expanded={scales} title="Concept, execution, detail, a checklist of reasons, and each part on its own" onClick={() => (onWhy ? onWhy() : setScales((v) => !v))} className="shrink-0 rounded-md font-black"
          style={{ padding: pad, fontSize: font, whiteSpace: "nowrap", cursor: "pointer", color: scored ? "#04121c" : "#cfd6ff", background: scored ? "#8fd0ff" : "rgba(255,255,255,.07)", border: "1px solid #8fd0ff88" }}>{scales ? "Why ▴" : "Why ▾"}</button> : null}
      </span>}
      {scales && !bare ? <RateScales question={question} option={option} label={subject} kind={kindOf({ id: question, title: subject, options: [{ picture: "x" }] })} /> : null}
      {open ? (
        <span className="flex flex-col gap-1">{/* 🎛 CPANELBAR (J, 8 Dec 20:35: "i dont have to press it twice to send the note right it auto saves?"): words typed here save on their own when he clicks away or presses Esc; Add is only the quick way. */}<form data-verdict-line={open} data-verdict-autosave="" className="flex gap-1" onSubmit={(e) => { e.preventDefault(); void send(open, words, true, boxScore); }}
          onBlur={(e) => { if (e.currentTarget.contains(e.relatedTarget as Node | null)) return; if (words.trim() && !busy) void send(open, words, true, boxScore); }}>
          {/* 🗂 SHELF (J, 21:51: "this textbox … should be able to float and expand a little over its surrounding menu so I can see the whole prompt"). */}
          <GrowNote
            ref={field}
            data-verdict-words=""
            aria-label={`${LEVEL_WORDS[open]} ${option.toUpperCase()}: ${LEVEL_ASK[open]}`}
            placeholder={LEVEL_ASK[open]}
            value={words}
            onChange={setWords}
            pictures={pp.field}
            font={font}
            onEscape={() => { if (words.trim() && !busy) void send(open, words, true, boxScore); else setOpen(null); }}
          />
          <button type="submit" data-verdict-send={open} disabled={busy} className="shrink-0 rounded-md font-black" style={{ padding: pad, fontSize: font, color: "#04121c", background: boxScore ? scoreColour(boxScore) : LEVEL_COLOUR[open] }}>
            {busy ? "…" : "Add"}
          </button>
          {/* 🔠 QBOARD (J, 1 Dec 18:31: "i should be able to delete my line here"): × closes the line, words and all. */}
          <button type="button" data-verdict-close={open} aria-label="Close this line" title="Close this line (Esc)" onClick={() => { setOpen(null); setWords(""); setTicked([]); }}
            className="shrink-0 rounded-md font-black" style={{ padding: pad, fontSize: font, color: "#fff", background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.3)" }}>×</button>
        </form>
        {pp.row}
        </span>
      ) : mine ? <span data-verdict-said="" className="flex items-center gap-1.5" style={{ fontSize: font - 0.5, color: mine.score && mine.level !== "pick" ? scoreColour(mine.score) : LEVEL_COLOUR[mine.level] }}>
        {mine.words ? <span className="min-w-0">{mine.score && mine.level !== "pick" ? `${SCORE_FACE[mine.score]?.face ?? ""} ${mine.score}/10` : LEVEL_WORDS[mine.level]}: {mine.words}</span> : null}
        {/* 🎯 ROUNDS3: the words box is optional and only comes from here, after a Bad attempt or Try again. */}
        {mine.level !== "pick" ? <button type="button" data-verdict-why={option} onClick={() => { setOpen(mine.level); setWords((w) => w || mine.words); }} className="shrink-0 rounded" style={{ padding: "0 5px", fontSize: font - 1, color: "#fff", background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.25)" }}>＋ say why</button> : null}
        {mine.level === "pick" && !toggle ? <button type="button" data-verdict-iterate={option} disabled={busy} title="One press: the round's chat makes a new round, this one polished plus 3 new types" onClick={() => void iterate()} className="shrink-0 rounded font-black" style={{ padding: "0 6px", fontSize: font - 0.5, color: "#04121c", background: iterated ? "#b8f5c8" : "#ffd479", border: 0 }}>{iterated ? "✓ 3 new + polish asked" : "3 new + polish this"}</button> : null}
        {/* 🗳 ROUNDTIDY2 (J, 10 Dec, drag mode: Remove "Take back Bad attempt on C"): no take-back button; a new press changes it. */}
      </span> : null}
      {went === "sent" && !waiting && !up ? <span role="status" data-verdict-sent="" style={{ fontSize: font - 0.5, color: "#b8f5c8", fontWeight: 800 }}>Sent: the coordinator has it</span> : null}
      {waiting ? <span role="status" data-verdict-error="" data-verdict-waiting={waiting} style={{ fontSize: font - 0.5, color: "#ffc9c9", fontWeight: 800 }}>Not sent yet{said ? `: ${said.replace(/^Not sent( yet)?: /, "")}` : ": kept here, it goes again on its own."}</span> : said && went !== "kept" ? <span role="status" data-verdict-error="" style={{ fontSize: font - 0.5, color: "#ffc9c9" }}>{said}</span> : null}
      {/* 🗳 ROUNDTIDY2 (J, 10 Dec, drag mode: Remove "Sent today · 48 ▾", twice): the day's list is gone from here. */}
      {/* 🎯 ROUNDS3: tags only on hover (the chosen ones stay), and only the tags that fit this round. */}
      <span data-verdict-tags={hot ? "hover" : ticked.length ? "chosen" : "hidden"} className="block min-w-0">
        {hot || ticked.length ? <TagChips ticked={ticked} onTicked={setTicked} font={font - 1} auto={auto} kind={kind} only={!hot} /> : null}
      </span>
    </span>
  );
}

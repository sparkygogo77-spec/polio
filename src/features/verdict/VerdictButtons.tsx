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
 */
import * as React from "react";
import { biomeOf, biomeTag, roundKind, LEVELS, LEVEL_ASK, LEVEL_WORDS, type Level, type Tag } from "./verdictRules";
import { GrowNote } from "./GrowNote";
import { TagChips } from "./TagChips";
import { sendIterate, sendVerdict, useVerdicts, clearVerdict, useVerdictLog } from "./verdictStore";
import { sentToday } from "./outbox";
import { useDraft, usePromptPictures } from "@/features/agents/park/promptPictures";
import { answerWithPictures } from "@/features/agents/panel/inlineTokens";
import { postPress } from "@/features/markup/MarkupLayer";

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
}

export function VerdictButtons({ question, option, answer, disabled, onSent, pickAttrs, size = "small", subject = "", up = false, toggle }: VerdictButtonsProps) {
  const mine = useVerdicts((s) => s.all[question]?.[option]);
  const [open, setOpen] = useDraft<Level | null>(`verdict:${question}:${option}:open`, null);
  const [words, setWords] = useDraft(`verdict:${question}:${option}`);
  const pp = usePromptPictures(words, setWords, `verdict:${question}:${option}`);
  const [ticked, setTicked] = React.useState<Tag[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [said, setSaid] = React.useState("");
  /* ❓ QFIX item 6: what the last press did, said plainly until the next one, and the day's list one press away. */
  const [went, setWent] = React.useState<"" | "sent" | "kept">("");
  const [iterated, setIterated] = React.useState(false);
  /* 🎯 ROUNDS3: hover of the card this sits in (or focus inside it) brings the tag row up. */
  const root = React.useRef<HTMLSpanElement>(null);
  const [hot, setHot] = React.useState(false);
  React.useEffect(() => {
    const el = root.current?.parentElement ?? root.current;
    if (!el) return;
    const on = () => setHot(true), off = () => setHot(false);
    el.addEventListener("pointerenter", on); el.addEventListener("pointerleave", off); el.addEventListener("focusin", on); el.addEventListener("focusout", off);
    return () => { el.removeEventListener("pointerenter", on); el.removeEventListener("pointerleave", off); el.removeEventListener("focusin", on); el.removeEventListener("focusout", off); };
  }, []);
  /* One piece serves several options in turn (a question page): what was ticked or typed for one never rides on to the next. */
  React.useEffect(() => { setTicked([]); setWent(""); setSaid(""); setIterated(false); }, [question, option]); // eslint-disable-line react-hooks/exhaustive-deps
  const [list, setList] = React.useState(false);
  const waiting = useVerdictLog((s) => s.outbox.filter((o) => o.question === question && o.option === option).length);
  const sentRows = useVerdictLog((s) => s.sent);
  const field = React.useRef<HTMLTextAreaElement>(null);
  /* 🗂 SHELF (J: "make it automatic the biome type it is"): the biome read off the model, ticked for him when a line opens. */
  const kind = React.useMemo(() => roundKind(`${subject} ${question}`), [subject, question]);
  const auto = React.useMemo(() => { if (kind !== "mob") return null; const b = biomeOf(`${subject} ${question} ${option}`); return b ? biomeTag(b) : null; }, [kind, subject, question, option]);
  React.useEffect(() => { if (open) field.current?.focus(); }, [open]);

  const send = async (level: Level, text = words, fromBox = false) => {
    if (busy) return;
    setBusy(true); setSaid("");
    /* 🖼 PROMPTPICS: pictures on the words go ahead as a note on the option (the terminal line's way); the verdict names them. */
    const pics = fromBox && pp.count;
    if (pics) {
      const bad = await postPress(pp.press({ kind: "note", target: "coordinator", text: `Pictures for my ${LEVEL_WORDS[level]} on ${option.toUpperCase()} of ${question}: ${text}` }) as never);
      if (bad) { setBusy(false); setSaid(`Not sent: the pictures did not go (${bad}).`); setWent("kept"); return; }
      text = answerWithPictures(text);
    }
    const why = await sendVerdict(question, option, level, text, { answer, tags: ticked });
    if (pics) pp.clear();
    setBusy(false);
    if (why) { setSaid(why); setWent("kept"); if (fromBox) { setOpen(null); setWords(""); } setTicked([]); return; }
    setWent("sent");
    /* A press that sent at once must not close a words box he opened meanwhile. */
    if (fromBox) { setOpen(null); setWords(""); }
    setTicked([]);
    onSent?.(level, text.trim(), ticked);
  };
  /* One press is the answer: it goes at once. */
  const press = (level: Level) => { setOpen(null); setWent(""); void send(level, ""); };
  const iterate = async () => {
    if (busy) return;
    setBusy(true); setSaid("");
    const why = await sendIterate(question, option, ticked);
    setBusy(false);
    if (why) setSaid(why); else setIterated(true);
    setTicked([]);
  };
  const pad = size === "tiny" ? "2px 6px" : "4px 9px", font = size === "tiny" ? 10.5 : 11.5;
  return (
    <span ref={root} data-verdict={option} data-verdict-for={question} data-verdict-level={mine?.level ?? ""} className={`flex min-w-0 ${up ? "flex-col-reverse" : "flex-col"} gap-1`} onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}>
      <span className="flex flex-wrap gap-1">
        {LEVELS.map((l) => {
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
      </span>
      {open ? (
        <span className="flex flex-col gap-1">{/* 🎛 CPANELBAR (J, 8 Dec 20:35: "i dont have to press it twice to send the note right it auto saves?"): words typed here save on their own when he clicks away or presses Esc; Add is only the quick way. */}<form data-verdict-line={open} data-verdict-autosave="" className="flex gap-1" onSubmit={(e) => { e.preventDefault(); void send(open, words, true); }}
          onBlur={(e) => { if (e.currentTarget.contains(e.relatedTarget as Node | null)) return; if (words.trim() && !busy) void send(open, words, true); }}>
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
            onEscape={() => { if (words.trim() && !busy) void send(open, words, true); else setOpen(null); }}
          />
          <button type="submit" data-verdict-send={open} disabled={busy} className="shrink-0 rounded-md font-black" style={{ padding: pad, fontSize: font, color: "#04121c", background: LEVEL_COLOUR[open] }}>
            {busy ? "…" : "Add"}
          </button>
          {/* 🔠 QBOARD (J, 1 Dec 18:31: "i should be able to delete my line here"): × closes the line, words and all. */}
          <button type="button" data-verdict-close={open} aria-label="Close this line" title="Close this line (Esc)" onClick={() => { setOpen(null); setWords(""); setTicked([]); }}
            className="shrink-0 rounded-md font-black" style={{ padding: pad, fontSize: font, color: "#fff", background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.3)" }}>×</button>
        </form>
        {pp.row}
        </span>
      ) : mine ? <span data-verdict-said="" className="flex items-center gap-1.5" style={{ fontSize: font - 0.5, color: LEVEL_COLOUR[mine.level] }}>
        {mine.words ? <span className="min-w-0">{LEVEL_WORDS[mine.level]}: {mine.words}</span> : null}
        {/* 🎯 ROUNDS3: the words box is optional and only comes from here, after a Bad attempt or Try again. */}
        {mine.level !== "pick" ? <button type="button" data-verdict-why={option} onClick={() => { setOpen(mine.level); setWords((w) => w || mine.words); }} className="shrink-0 rounded" style={{ padding: "0 5px", fontSize: font - 1, color: "#fff", background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.25)" }}>＋ say why</button> : null}
        {mine.level === "pick" && !toggle ? <button type="button" data-verdict-iterate={option} disabled={busy} title="One press: the round's chat makes a new round, this one polished plus 3 new types" onClick={() => void iterate()} className="shrink-0 rounded font-black" style={{ padding: "0 6px", fontSize: font - 0.5, color: "#04121c", background: iterated ? "#b8f5c8" : "#ffd479", border: 0 }}>{iterated ? "✓ 3 new + polish asked" : "3 new + polish this"}</button> : null}
        {/* …and a verdict already given comes off again here (this browser; the chat keeps what it was sent). */}
        <button type="button" data-verdict-clear={option} aria-label={`Take back ${LEVEL_WORDS[mine.level]} on ${option.toUpperCase()}`} title={`Take back ${LEVEL_WORDS[mine.level]}`} onClick={() => clearVerdict(question, option)}
          className="shrink-0 rounded" style={{ padding: "0 5px", fontSize: font - 1, color: "#fff", background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.25)" }}>× {mine.words ? "delete" : `undo ${LEVEL_WORDS[mine.level]}`}</button>
      </span> : null}
      {went === "sent" && !waiting ? <span role="status" data-verdict-sent="" style={{ fontSize: font - 0.5, color: "#b8f5c8", fontWeight: 800 }}>Sent: the coordinator has it</span> : null}
      {waiting ? <span role="status" data-verdict-error="" data-verdict-waiting={waiting} style={{ fontSize: font - 0.5, color: "#ffc9c9", fontWeight: 800 }}>Not sent yet{said ? `: ${said.replace(/^Not sent( yet)?: /, "")}` : ": kept here, it goes again on its own."}</span> : said && went !== "kept" ? <span role="status" data-verdict-error="" style={{ fontSize: font - 0.5, color: "#ffc9c9" }}>{said}</span> : null}
      {went || waiting || mine ? (
        <span className="flex flex-col gap-0.5">
          <button type="button" data-verdict-today={question} aria-expanded={list} onClick={() => setList(!list)} className="self-start rounded" style={{ padding: "0 6px", fontSize: font - 1, color: "#fff", background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.22)" }}>Sent today · {sentToday(sentRows, Date.now()).length}{list ? " ▴" : " ▾"}</button>
          {list ? (
            <ul data-verdict-today-list="" className="m-0 flex list-none flex-col p-0" style={{ gap: 1, maxHeight: 160, overflowY: "auto", fontSize: font - 1, color: "#d9d0ee" }}>
              {sentToday(sentRows, Date.now()).map((r) => (
                <li key={r.id} data-verdict-today-row={r.how}>{new Date(r.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · <b style={{ color: LEVEL_COLOUR[r.level] }}>{LEVEL_WORDS[r.level]}</b> {r.option.toUpperCase()} on {r.question}{r.words ? `: ${r.words}` : ""}{r.how === "note" ? " (as a note)" : ""}</li>
              ))}
              {!sentToday(sentRows, Date.now()).length ? <li>Nothing has landed today yet.</li> : null}
            </ul>
          ) : null}
        </span>
      ) : null}
      {/* 🎯 ROUNDS3: tags only on hover (the chosen ones stay), and only the tags that fit this round. */}
      <span data-verdict-tags={hot ? "hover" : ticked.length ? "chosen" : "hidden"} className="block min-w-0">
        {hot || ticked.length ? <TagChips ticked={ticked} onTicked={setTicked} font={font - 1} auto={auto} kind={kind} only={!hot} /> : null}
      </span>
    </span>
  );
}

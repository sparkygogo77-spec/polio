"use client";
/**
 * 👍 VERDICT: the three buttons every option J is shown carries (Pick, Bad attempt, Try again), one shared piece so they
 * look, close and send the same everywhere. A press opens a small prompt line for his words (optional): Enter or Send
 * sends it, pressing the same button again sends it with no words, Esc closes the line. The option's verdict stays lit.
 */
import * as React from "react";
import { biomeOf, biomeTag, LEVELS, LEVEL_ASK, LEVEL_WORDS, type Level, type Tag } from "./verdictRules";
import { GrowNote } from "./GrowNote";
import { TagChips } from "./TagChips";
import { sendVerdict, useVerdicts, clearVerdict } from "./verdictStore";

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
  size?: "small" | "tiny";
  /** 🗂 SHELF: the model's own words (name, folder), read for its biome tag. */
  subject?: string;
}

export function VerdictButtons({ question, option, answer, disabled, onSent, pickAttrs, size = "small", subject = "" }: VerdictButtonsProps) {
  const mine = useVerdicts((s) => s.all[question]?.[option]);
  const [open, setOpen] = React.useState<Level | null>(null);
  const [words, setWords] = React.useState("");
  const [ticked, setTicked] = React.useState<Tag[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const field = React.useRef<HTMLTextAreaElement>(null);
  /* 🗂 SHELF (J: "make it automatic the biome type it is"): the biome read off the model, ticked for him when a line opens. */
  const auto = React.useMemo(() => { const b = biomeOf(`${subject} ${question} ${option}`); return b ? biomeTag(b) : null; }, [subject, question, option]);
  React.useEffect(() => { if (open) field.current?.focus(); }, [open]);

  const send = async (level: Level) => {
    if (busy) return;
    setBusy(true); setSaid("");
    const why = await sendVerdict(question, option, level, words, { answer, tags: ticked });
    setBusy(false);
    if (why) { setSaid(why); return; }
    setOpen(null); setWords(""); setTicked([]);
    onSent?.(level, words.trim(), ticked);
  };
  const press = (level: Level) => {
    if (open === level) { void send(level); return; }
    setOpen(level); setSaid("");
    if (!open && auto) setTicked((t) => (t.some((x) => x.name === auto.name) ? t : [auto, ...t]));
  };
  const pad = size === "tiny" ? "2px 6px" : "4px 9px", font = size === "tiny" ? 10.5 : 11.5;
  return (
    <span data-verdict={option} data-verdict-for={question} data-verdict-level={mine?.level ?? ""} className="flex min-w-0 flex-col gap-1" onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}>
      <span className="flex flex-wrap gap-1">
        {LEVELS.map((l) => {
          const lit = mine?.level === l, on = open === l;
          return (
            <button
              key={l}
              type="button"
              data-verdict-button={l}
              aria-pressed={lit}
              disabled={disabled || busy}
              title={lit && mine?.words ? `${LEVEL_WORDS[l]}: ${mine.words}` : `${LEVEL_WORDS[l]} ${option.toUpperCase()}${on ? " (press again to send with no words)" : ""}`}
              onClick={() => press(l)}
              {...(l === "pick" ? pickAttrs : undefined)}
              className="shrink-0 rounded-md font-black"
              style={{ padding: pad, fontSize: font, whiteSpace: "nowrap", cursor: "pointer", color: lit || on ? "#04121c" : LEVEL_COLOUR[l], background: lit ? LEVEL_COLOUR[l] : on ? "#fff" : "rgba(255,255,255,.07)", border: `1px solid ${LEVEL_COLOUR[l]}` }}
            >
              {LEVEL_WORDS[l]}
            </button>
          );
        })}
      </span>
      {open ? (
        <span className="flex flex-col gap-1"><form data-verdict-line={open} className="flex gap-1" onSubmit={(e) => { e.preventDefault(); void send(open); }}>
          {/* 🗂 SHELF (J, 21:51: "this textbox … should be able to float and expand a little over its surrounding menu so I can see the whole prompt"). */}
          <GrowNote
            ref={field}
            data-verdict-words=""
            aria-label={`${LEVEL_WORDS[open]} ${option.toUpperCase()}: ${LEVEL_ASK[open]}`}
            placeholder={LEVEL_ASK[open]}
            value={words}
            onChange={setWords}
            font={font}
            onEscape={() => setOpen(null)}
          />
          <button type="submit" data-verdict-send={open} disabled={busy} className="shrink-0 rounded-md font-black" style={{ padding: pad, fontSize: font, color: "#04121c", background: LEVEL_COLOUR[open] }}>
            {busy ? "…" : `${LEVEL_WORDS[open]} ${option.toUpperCase()}`}
          </button>
          {/* 🔠 QBOARD (J, 1 Dec 18:31: "i should be able to delete my line here"): × closes the line, words and all. */}
          <button type="button" data-verdict-close={open} aria-label="Close this line" title="Close this line (Esc)" onClick={() => { setOpen(null); setWords(""); setTicked([]); }}
            className="shrink-0 rounded-md font-black" style={{ padding: pad, fontSize: font, color: "#fff", background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.3)" }}>×</button>
        </form>
        <TagChips ticked={ticked} onTicked={setTicked} font={font - 1} auto={auto} /></span>
      ) : mine ? <span data-verdict-said="" className="flex items-center gap-1.5" style={{ fontSize: font - 0.5, color: LEVEL_COLOUR[mine.level] }}>
        {mine.words ? <span className="min-w-0">{LEVEL_WORDS[mine.level]}: {mine.words}</span> : null}
        {/* …and a verdict already given comes off again here (this browser; the chat keeps what it was sent). */}
        <button type="button" data-verdict-clear={option} aria-label={`Take back ${LEVEL_WORDS[mine.level]} on ${option.toUpperCase()}`} title={`Take back ${LEVEL_WORDS[mine.level]}`} onClick={() => clearVerdict(question, option)}
          className="shrink-0 rounded" style={{ padding: "0 5px", fontSize: font - 1, color: "#fff", background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.25)" }}>× {mine.words ? "delete" : `undo ${LEVEL_WORDS[mine.level]}`}</button>
      </span> : null}
      {said ? <span role="status" data-verdict-error="" style={{ fontSize: font - 0.5, color: "#ffc9c9" }}>{said}</span> : null}
    </span>
  );
}

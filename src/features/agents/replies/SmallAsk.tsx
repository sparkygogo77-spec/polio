"use client";
/**
 * 💬 COORDCHAT (J, 12 Dec 2026: "all the qeustions in the red dashes thing and in the coordinator chat are far too big
 * make them small like chat panes"): one question in the coordinator's chat, two short lines: who asks and the question,
 * then its answers as keys. A press on the question opens it in place: the rest of its words, J's own answer, Skip.
 *
 * J, 11 Dec: "the option should … be customizable": ✎ on an answer puts its words in the answer line
 * to change before it goes. Its words can be selected and commented on like any reply (`QuoteComposer`).
 */
import * as React from "react";
import { create } from "zustand";
import { sendPicturesAfter, useDraft, usePromptPictures } from "../park/promptPictures";
import { ageWords } from "./ages";

const INK = "#f3eefc", DIM = "#a09ba8", GO = "#46e08a";

export interface AskChoice { key: string; /** What the key says. */ label: string; desc?: string; /** The chat's own pick. */ pick?: boolean }
export interface SmallAskProps {
  id: string; chat?: string; who: string; tone: string; /** Opens the asking chat in the Claude app. */ link?: string;
  title: string; /** The rest of its words, shown open. */ more?: string; at: number;
  options: AskChoice[];
  /** True: a press on an answer sends it. False: presses are picks (shown on the board), then one Send. */
  instant?: boolean; multi?: boolean;
  disabled?: boolean; says?: string;
  onSee?: (key: string | null) => void;
  /** "" when it went, else why not. */
  onAnswer: (answer: string, own: boolean) => Promise<string>;
  onSkip?: () => Promise<string>;
  extra?: React.ReactNode;
  /** What ✎ puts in the answer line for an option. */
  editWords?: (o: AskChoice) => string;
  attrs?: Record<string, string | undefined>; optionAttrs?: (o: AskChoice) => Record<string, string | undefined>;
}

/** A question asked for from elsewhere in the Builder (a chat's cube, the board): its row opens and comes into view. */
export const useAskWanted = create<{ id: string; n: number }>(() => ({ id: "", n: 0 }));
export const wantSmallAsk = (id: string) => useAskWanted.setState((s) => ({ id, n: s.n + 1 }));

const key = (on: boolean, tone = "#fff"): React.CSSProperties => ({ height: 19, maxWidth: 170, padding: "0 7px", borderRadius: 5, fontSize: 10.5, fontWeight: 700, lineHeight: "17px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", cursor: "pointer", color: on ? "#04121c" : INK, background: on ? tone : "#ffffff0d", border: `1px solid ${on ? tone : "#ffffff2e"}` });
/** ⭐ RATEPANEL (J, 15 Dec, notes 15 and 22: "the questions being listed like this … is a headache"; "make questions look
 *  better"): a label that repeats its letter ("A · Tall dominoes" on key A) loses it; folded, an answer is its letter alone. */
export const bareChoice = (key: string, label: string) => label.replace(new RegExp(`^\\s*${key.replace(/[^A-Za-z0-9]/g, "")}\\s*[·:.)\\-]\\s*`, "i"), "").trim() || label;
const letter = (on: boolean, tone: string): React.CSSProperties => ({ width: 22, height: 22, padding: 0, borderRadius: 6, fontSize: 11, fontWeight: 900, lineHeight: "20px", textAlign: "center", cursor: "pointer", color: on ? "#04121c" : tone, background: on ? tone : `${tone}14`, border: `1px solid ${tone}66` });
const quiet: React.CSSProperties = { padding: 0, border: 0, background: "transparent", font: "inherit", fontSize: 10.5, color: DIM, cursor: "pointer" };

export function SmallAsk({ id, chat, who, tone, link, title, more, at, options, instant = false, multi = false, disabled = false, says: told, onSee, onAnswer, onSkip, extra, editWords = (o) => o.label, attrs, optionAttrs }: SmallAskProps) {
  const [open, setOpen] = React.useState(false);
  const [picks, setPicks] = React.useState<string[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const [own, setOwn] = useDraft(`chatq:${id}`);
  const pp = usePromptPictures(own, setOwn, `chatq:${id}`);
  const field = React.useRef<HTMLInputElement>(null), box = React.useRef<HTMLDivElement>(null);
  /* One focus timer for ✎ and answer…: a new press replaces the last, and unmounting cancels it. */
  const focusTimer = React.useRef<number | null>(null);
  const clearFocusTimer = () => {
    if (focusTimer.current !== null) window.clearTimeout(focusTimer.current);
    focusTimer.current = null;
  };
  const focusSoon = (focus: () => void) => {
    clearFocusTimer();
    focusTimer.current = window.setTimeout(focus, 40);
  };
  React.useEffect(() => clearFocusTimer, []);
  const want = useAskWanted((s) => (s.id === id ? s.n : 0));
  React.useEffect(() => { if (!want) return; setOpen(true); const t = setTimeout(() => box.current?.scrollIntoView({ block: "center", behavior: "smooth" }), 250); return () => clearTimeout(t); }, [want]);
  const off = busy || disabled;
  const answer = async (words: string, isOwn: boolean) => {
    if (off || !words.trim()) return;
    setBusy(true);
    let r = await onAnswer(words, isOwn);
    if (!r && isOwn && chat) r = await sendPicturesAfter(pp, chat, `Pictures with J's answer to "${title}": ${words}`);
    setBusy(false);
    setSaid(r || "Answered.");
    if (!r) { setPicks([]); if (isOwn) setOwn(""); }
  };
  const press = (o: AskChoice) => {
    if (instant) { void answer(o.label, false); return; }
    onSee?.(o.key);
    setPicks((p) => (p.includes(o.key) ? p.filter((k) => k !== o.key) : multi ? [...p, o.key] : [o.key]));
  };
  const edit = (o: AskChoice) => { setOpen(true); setOwn(editWords(o)); focusSoon(() => { const f = field.current; f?.focus(); f?.setSelectionRange(f.value.length, f.value.length); }); };
  const chosen = options.map((o) => o.key).filter((k) => picks.includes(k)).join(", ");
  return (
    <div ref={box} {...attrs} data-small-ask={id} data-small-ask-chat={chat} data-open={open ? "1" : "0"} role="group" aria-label={`${who} asks`}
      style={{ display: "flex", flexDirection: "column", gap: 5, padding: "6px 9px 7px", borderRadius: 9, background: `linear-gradient(90deg, ${tone}1f, #ffffff08 60%)`, border: "1px solid #ffffff17", borderLeft: `3px solid ${tone}`, color: INK, fontSize: 11.5, lineHeight: "16px", minWidth: 0 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 6, minWidth: 0 }}>
        {link ? <a data-small-ask-who="" href={link} title="Open this chat in the Claude app: an answer there reaches it at once" style={{ flex: "none", color: tone, fontWeight: 700, textDecoration: "none" }}>{who}</a> : <b data-small-ask-who="" style={{ flex: "none", color: tone }}>{who}</b>}
        <span data-small-ask-title="" role="button" tabIndex={0} aria-expanded={open} title={open ? "Fold it" : title} onClick={() => { if (window.getSelection()?.toString()) return; setOpen((v) => !v); }} onKeyDown={(e) => { if (e.key === "Enter") setOpen((v) => !v); }}
          style={{ flex: "1 1 auto", minWidth: 0, cursor: "pointer", ...(open ? { whiteSpace: "pre-wrap", overflowWrap: "anywhere" } : { display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden", overflowWrap: "anywhere", fontWeight: 600 }) }}>{title}</span>
        <span style={{ flex: "none", color: DIM, fontSize: 10 }}>{ageWords(at)}</span>
      </div>
      {open && more ? <div data-small-ask-more="" style={{ color: DIM, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{more}</div> : null}
      {open ? options.filter((o) => !instant || (o.desc && o.desc !== o.label)).map((o) => <div key={o.key} data-small-ask-line={o.key} style={{ color: DIM, overflowWrap: "anywhere" }}><b style={{ color: tone }}>{instant ? o.label : o.key.toUpperCase()}</b> {instant ? "" : <span style={{ color: INK }}>{bareChoice(o.key, o.label)}</span>}{o.desc && o.desc !== o.label ? ` · ${o.desc}` : ""}</div>) : null}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4, minWidth: 0 }}>
        {options.map((o) => {
          const on = picks.includes(o.key);
          return (
            <span key={o.key} style={{ display: "inline-flex", alignItems: "center", gap: 1, minWidth: 22, flex: "0 1 auto" }}>
              <button type="button" {...optionAttrs?.(o)} data-small-ask-option={o.key} data-pick={o.pick ? "" : undefined} aria-pressed={instant ? undefined : on} disabled={off} title={`${o.key.toUpperCase()} · ${[bareChoice(o.key, o.label), o.desc].filter(Boolean).join(": ")}`}
                onClick={() => press(o)} style={{ ...(instant ? key(on || !!o.pick, on ? "#fff" : tone) : letter(on, tone)), opacity: off ? 0.5 : 1 }}>
                {instant ? o.label : o.key.toUpperCase()}
              </button>
              {open ? <button type="button" data-small-ask-edit={o.key} aria-label={`Change "${o.label}" before it goes`} title="Change it before it goes" onClick={() => edit(o)} style={{ ...quiet, width: 16 }}>✎</button> : null}
            </span>
          );
        })}
        {chosen ? <button type="button" data-small-ask-send={chosen} disabled={off} onClick={() => void answer(chosen, false)} style={{ ...key(true, GO), flex: "none" }}>Send {chosen.toUpperCase()}</button> : null}
        {!open ? <button type="button" data-small-ask-own-open="" title="Answer in your own words" onClick={() => { setOpen(true); focusSoon(() => field.current?.focus()); }} style={{ ...quiet, flex: "none", marginLeft: "auto" }}>answer…</button> : null}
      </div>
      {open ? (
        <form style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }} onSubmit={(e) => { e.preventDefault(); void answer(own.trim(), true); }}>
          <input ref={field} data-small-ask-own="" aria-label="Your answer in your own words" placeholder="your own answer" value={own} onChange={(e) => setOwn(e.target.value)} onKeyDown={(e) => e.stopPropagation()} onKeyUp={(e) => e.stopPropagation()} {...pp.field}
            style={{ flex: "1 1 auto", minWidth: 0, height: 21, padding: "0 7px", borderRadius: 5, border: "1px solid #ffffff2e", background: "#000", color: "#fff", fontSize: 11 }} />
          <button type="submit" data-small-ask-own-send="" disabled={off || !own.trim()} style={{ ...key(!!own.trim(), GO), opacity: own.trim() ? 1 : 0.5 }}>Send</button>
          {onSkip ? <button type="button" data-small-ask-skip="" disabled={off} title="Don't answer it: the chat is told you skipped it" onClick={() => { setBusy(true); void onSkip().then((r) => { setBusy(false); setSaid(r || "Skipped."); }); }} style={quiet}>skip</button> : null}
          {extra}
        </form>
      ) : null}
      {open ? pp.row : null}
      {told || said ? <span data-small-ask-says="" role="status" style={{ color: DIM, fontSize: 10.5 }}>{told || said}</span> : null}
    </div>
  );
}

"use client";
import { Button } from "@/core/ui";
import { useLive, usePrivate } from "../feed";
import React from "react";
import { sendPicturesAfter, useDraft, usePromptPictures } from "@/features/agents/park/promptPictures";
import { useTextZoom } from "../inbox/BoardLookBar";
import type { Slide } from "../manager";
import { isRated, pickPicture, optionsOf, rateKey, sendOf } from "../RoundSwap";
import { oldHelperSkip, useShownOption } from "../shownOption";
import { openChatLink } from "../panel/TurnAsk";
import { post } from "../panel/MessageVoid";
import { ANSWER_URL } from "../Decisions";
import { HELPER_ORIGIN } from "../context";
import { iconOf } from "../chatLook";
import { askerLabel, askerName, chatName, labelWithIcon } from "./senderName";
import { suggestAnswer, tweakAnswer, type AskFill } from "../askRow";
import { answerIn, emptyBox, fillBox, replyBox, sentBox, typeBox, unfillBox, type AnswerBox } from "./groupChatModel";
import { DRAFT_KEY, boxOf, draftOf, landedLater, readDraft, recipientStill, stillAsOpened, type GroupBox, type KeptDraft } from "./groupDraft";
import { restoreSmall, saveSmall } from "@/core/keepSmall";
import { chooseIn } from "@/features/hub/sandui/Questions";
import { SideBox, sideSpot, type SideSpot } from "../panel/SideBox";
import { useChatColour } from "../chatTone";
import { DeleteQuestion } from "../inbox/DeleteQuestion";
import { VerdictButtons } from "@/features/verdict/VerdictButtons";
import { SendRound } from "@/features/verdict/SendRound";

export interface QuestionInChatProps {
  slides: Slide[];
  /** The slide open on the board now, or null (the card then shows the newest). */
  openAt: number | null;
  tone: string;
  /** Open slide `at` on the board, showing option `key` big (null: as it opens). */
  onShow: (at: number, key: string | null) => void;
  onChoose: (s: Slide, key: string) => Promise<string>;
  /** Open slide `at` and put the typing in the line, which talks to the asking chat about it. */
  onTweak: (at: number) => void;
  /** After the last one: shut the board's question. */
  onDone: () => void;
  /** 💬 QHUB4: drawn inside the typing box: no box of its own, a thin top rule in `tone`. */
  inLine?: boolean;
  /** The group chat: a letter puts its answer in J's message box to edit, a press only unfolds the card, and pointing at it
   * shows it whole over the workspace. `filled` is the suggestion standing in the box now. */
  onFill?: (s: Slide, fill: AskFill) => void;
  filled?: AskFill | null;
}

/** J's own words as the answer: a question takes them as its answer, a round as a note to its chat. "" when it was saved. */
export async function answerInWords(s: Slide, w: string, onChoose: QuestionInChatProps["onChoose"]): Promise<string> {
  if (s.kind === "question") return onChoose(s, w);
  const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "note", target: s.id, text: `J's answer to "${s.title}": ${w}` }, true);
  return r.ok ? "" : r.says;
}

/**
 * J's message box, shared by the group chat and the main chat: a letter on a question puts its answer in the line to edit,
 * Send answers that question, and words meant for something else wait their turn. The rules are pure, in askRow.ts.
 */
export function useAnswerBox<R>() {
  const [box, setBox] = React.useState<AnswerBox<Slide, R>>(emptyBox);
  const setDraft = React.useCallback((next: React.SetStateAction<string>) => setBox((b) => typeBox(b, typeof next === "function" ? next(b.text) : next)), []);
  return {
    box, setBox, setDraft, draft: box.text, answering: box.on, replyTo: box.reply,
    fill: (s: Slide, fill: AskFill) => setBox((b) => fillBox(b, s, fill)),
    reply: (to: R | null) => setBox((b) => (to === null ? { ...b, reply: null } : replyBox(b, to))),
    unfill: () => setBox((b) => unfillBox(b)),
    sent: () => setBox((b) => sentBox(b, box)),
  };
}

/** The chat on the page now, for a message that lands after the panel it was sent from was shut. */
let onPage: ((sent: GroupBox<unknown>) => void) | null = null;

/** Keeps the box over a tab switch, a closed panel and a reload. Gives what to call with the box that went out. */
export function useKeptDraft<S>({ box, setBox, to, setTo, people }: {
  box: GroupBox<S>; setBox: React.Dispatch<React.SetStateAction<GroupBox<S>>>; to: string; setTo: React.Dispatch<React.SetStateAction<string>>; people: readonly { id: string }[];
}): (sent: GroupBox<S>) => void {
  const now = React.useRef({ box, to });
  React.useEffect(() => { now.current = { box, to }; });
  const [loaded, ready] = React.useState(false);
  const [check, setCheck] = React.useState<string | null>(null);
  const saved = React.useRef("");
  React.useEffect(() => {
    let here = true, raw = "";
    const put = (k: KeptDraft) => { setBox(boxOf(k)); setTo(k.to); setCheck(k.to); };
    try { raw = window.localStorage.getItem(DRAFT_KEY) ?? ""; } catch { /* storage is shut */ }
    const first = readDraft(raw);
    if (first) put(first);
    saved.current = first ? draftOf(boxOf(first), first.to) : "";
    restoreSmall(DRAFT_KEY, (text) => {
      const late = readDraft(text);
      if (here && late && stillAsOpened(now.current.box, now.current.to, first)) put(late);
    });
    ready(true);
    const land = (sent: GroupBox<unknown>) => setBox((b) => landedLater(b, sent as GroupBox<S>));
    onPage = land;
    return () => { here = false; if (onPage === land) onPage = null; };
  }, [setBox, setTo]);
  /* Not before the first read, or the empty box would wipe the kept words; and nothing is written until something changed. */
  React.useEffect(() => {
    const text = loaded ? draftOf(box, to) : saved.current;
    if (text === saved.current) return;
    saved.current = text;
    saveSmall(DRAFT_KEY, text);
  }, [box, to, loaded]);
  React.useEffect(() => {
    if (check === null || !people.length) return;
    setCheck(null);
    setTo((cur) => (cur === check ? recipientStill(cur, people.map((p) => p.id)) : cur));
  }, [check, people, setTo]);
  const open = React.useRef(false);
  React.useEffect(() => { open.current = true; return () => { open.current = false; }; }, []);
  return React.useCallback((sent) => {
    if (open.current) return setBox((b) => sentBox(b, sent));
    if (onPage) return onPage(sent as GroupBox<unknown>);
    try {
      const kept = readDraft(window.localStorage.getItem(DRAFT_KEY));
      if (kept) saveSmall(DRAFT_KEY, draftOf(landedLater(boxOf<S>(kept), sent), kept.to));
    } catch { /* storage is shut */ }
  }, [setBox]);
}

/** Sends the box as the answer to its question. "" when it was saved, else what to tell J. */
export async function sendAnswer({ s, fill }: { s: Slide; fill: AskFill }, draft: string): Promise<string> {
  const a = answerIn(draft, fill);
  if (!a) return "Say what to change first.";
  return ("key" in a ? chooseIn(s, a.key) : answerInWords(s, a.words, chooseIn)).catch(() => "Not saved. Your answer is still in the box.");
}

/** Which question the box answers, and what waits. On a private screen (`priv`) the asker goes by its code; `hide` takes paths and ids out of the words. */
export function AnswerBar({ box, onUnfill, priv = false, hide = (t) => t }: { box: AnswerBox<Slide, unknown>; onUnfill: () => void; priv?: boolean; hide?: (text: string) => string }) {
  const row: React.CSSProperties = { display: "flex", justifyContent: "space-between", gap: 6, fontSize: 10.5, padding: "2px 6px", borderRadius: 6 };
  const key: React.CSSProperties = { background: "none", border: 0, color: "#fff", cursor: "pointer", flexShrink: 0 };
  const waits = box.aside.at(-1);
  return <>
    {box.on ? <div data-gc-answering={box.on.s.id} style={{ ...row, color: "#86efac", background: "rgba(52,227,162,.12)" }}>
      <span className="truncate" title={hide(box.on.s.title)}>Answering {askerName(box.on.s, priv)}: {hide(box.on.s.title)}</span>
      <button type="button" aria-label="Don't send this as the answer" title="Don't send this as the answer: your own words are kept" onClick={onUnfill} style={key}>✕</button>
    </div> : null}
    {waits ? <div data-gc-aside={box.aside.length} style={{ ...row, color: "#cbd5e1", background: "rgba(255,255,255,.07)" }}>
      <span className="truncate" title={hide(waits.text)}>Put aside{box.aside.length > 1 ? ` (${box.aside.length})` : ""}: {hide(waits.text)}</span>
      {box.on ? null : <button type="button" onClick={onUnfill} style={key}>Bring back</button>}
    </div> : null}
  </>;
}

/** Three rows at least, six at most, sized by the words themselves (wrapped lines too) where the browser can. */
export const LINE_BOX = { fieldSizing: "content", minHeight: "calc(3lh + 14px)", maxHeight: "calc(6lh + 14px)" } as React.CSSProperties;

const btn = (tone: string, on = false): React.CSSProperties => ({
  height: 24, padding: "0 9px", borderRadius: 6, fontSize: 11, fontWeight: 700, cursor: "pointer",
  color: on ? "#06130a" : "#f3eefc", background: on ? tone : "rgba(255,255,255,.08)", border: `1px solid ${on ? tone : "rgba(255,255,255,.22)"}`,
});

/**
 * 💬 QHUB5 (J, 29 Nov: "The cycling is useless since every question is from the individual chat"): no ‹ 1 of 1 › and
 * no ‹ › around the letters; every question of the chat shows, one under the other. Pointing at a letter shows that
 * option big in the workspace, with the console over it saying what the chat wants to know; a press on the card opens it.
 */
export function QuestionInChat({ slides, openAt, ...rest }: QuestionInChatProps) {
  if (!slides.length) return null;
  return (
    <div data-chat-questions={slides.length} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      {slides.map((s, i) => <OneQuestion key={s.id} s={s} at={i} onBoard={openAt === i} {...rest} />)}
    </div>
  );
}

/** 🔠 J: "questions still small?" The whole question, wrapped: these undo the two-line cut of its class. */
const WHOLE_TITLE: React.CSSProperties = { display: "block", overflow: "visible", WebkitLineClamp: "none", overflowWrap: "anywhere" };

export function CompactQuestion({ title, badge, src, onOpen, onTitle = onOpen, children, hint }: {
  title: string; badge: React.ReactNode; src?: string; onOpen: () => void; /** A press on its words, when that is not Open. */ onTitle?: () => void;
  children: React.ReactNode; hint?: string;
}) {
  return <div data-compact-question="" className="flex w-full min-w-0 items-center gap-2 rounded-lg bg-panel px-2 py-1 text-fg">
    {src && <img key={src} alt="" src={src} width={28} height={28} style={{width:28,height:28}} className="shrink-0 rounded object-cover"
      onError={e => { e.currentTarget.hidden = true; }} />}
    <div className="min-w-0 flex-1">
      {/* In a narrow panel the question takes a line of its own under who asks, and the choices wrap below it. */}
      <div className="flex flex-wrap items-center gap-1 text-plain">
        <span className="max-w-[42%] truncate rounded bg-accent-soft px-1 text-accent">{badge}</span>
        <Button size="xs" variant="ghost" data-chat-question-title="" title={title} onClick={onTitle} style={{ fontSize: 15, lineHeight: 1.3, flex: "1 1 180px", justifyContent: "flex-start" }} className="min-w-0 !h-auto !whitespace-normal !px-0 text-left">
          <span style={WHOLE_TITLE} className="line-clamp-2 break-words">{title}</span>
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-1 [&_button]:max-w-full [&_button]:!whitespace-normal [&_button]:shrink-0 [&_button]:!h-auto [&_button]:!rounded-full [&_button]:!px-2">
        {children}
        <Button size="xs" variant="outline" title={hint || title} onClick={onOpen}>Open ↗</Button>
      </div>
    </div>
  </div>;
}

/** How long the pointer may be between a question and its card. */
const CROSS_MS = 260;
/** Opens the card on the way in; on the way out waits, so the pointer can cross to the card, which sits inside its opener for React. */
function useSideSpot() {
  const [spot, setSpot] = React.useState<SideSpot | null>(null), timer = React.useRef(0);
  const stay = () => { window.clearTimeout(timer.current); };
  React.useEffect(() => stay, []);
  return { spot, enter: (el: Element) => { stay(); setSpot((was) => was ?? sideSpot(el)); }, leave: () => { stay(); timer.current = window.setTimeout(() => setSpot(null), CROSS_MS); } };
}

function OneQuestion({ s, at, onBoard, tone, onShow, onChoose, onTweak, onDone, inLine = false, onFill, filled }: Omit<QuestionInChatProps, "slides" | "openAt"> & { s: Slide; at: number; onBoard: boolean }) {
  /* 🔠 QBOARD 2: J's text size from the Questions board. */
  const zoom = useTextZoom();
  const base = useLive(x => x.lanes.base);
  const [expanded, expand] = React.useState(false);
  const shown = useShownOption((x) => x.shown);
  const [says, setSays] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  /* 💬 QHUB5 Part 2: the letter pressed here (a question with no pictures has no big view to say which one is in view), and J's own words as the answer. */
  const [sel, setSel] = React.useState<string | null>(null);
  const [own, setOwn] = useDraft(`chatq:${s.id}`);
  /* 🖼 PROMPTPICS3: pictures pasted on the line go after the answer, to the chat that asked. */
  const pp = usePromptPictures(own, setOwn, `chatq:${s.id}`);
  const [tweakOn, setTweakOn] = React.useState(false);
  const ownRef = React.useRef<HTMLInputElement>(null);
  /* One focus timer for Reply and Tweak: a new press replaces the last, and unmounting cancels it. */
  const focusTimer = React.useRef<number | null>(null);
  const clearFocusTimer = () => {
    if (focusTimer.current !== null) window.clearTimeout(focusTimer.current);
    focusTimer.current = null;
  };
  const focusOwn = () => {
    clearFocusTimer();
    focusTimer.current = window.setTimeout(() => ownRef.current?.focus(), 60);
  };
  React.useEffect(() => clearFocusTimer, []);
  React.useEffect(() => { setSays(""); }, [s?.id]);
  const tones = useChatColour(s.chat ?? null);
  const options = optionsOf(s);
  const { spot, enter, leave } = useSideSpot();
  const active = onFill ? (filled?.id === s.id ? sel : null) : onBoard && shown && shown.id === s.id ? shown.key : sel;
  const chat = s.chat;
  /* 🎨 CHATLOOK: who asks, by its own icon (a colour emoji) and in its own colour. */
  const called = chatName(chat) || s.who;
  const priv = usePrivate((p) => p.on);
  const from = askerLabel(s, priv, chat?.emoji && called ? `${iconOf(chat.emoji)} ${called}` : labelWithIcon(chat?.id ?? s.who, called, chat?.model));
  const fromTone = tones ?? "#ffd479";
  const link = chat ? openChatLink(chat.id) : "";
  const letter = (k: number) => { const o = options[k]; if (o) onShow(at, o.key); };
  /* 💬 QHUB6 Part 2: J's own words as the answer: a question takes them as its answer, a round as a note to its chat. */
  /* 💬 QHUB6 Part 5 (J, 30 Nov 00:56: "i already answered this question with a tweak why am i still seeing it"): Tweak
     turns the line into "Tweak C (label): …", saved as the answer like any other, so the question leaves. */
  const answerOwn = async (raw: string): Promise<string> => {
    const on = tweakOn && active ? options.find((x) => x.key === active) : null;
    const w = tweakOn ? tweakAnswer(on?.key ?? "", on?.label ?? "", raw) : raw;
    return answerInWords(s, w, onChoose);
  };
  /* 💬 QHUB4 (J, 29 Nov 05:44): Skip tells the coordinator J chose not to answer: `skipped` on the question, and a press it reads at turn start. */
  const skip = async () => {
    if (busy) return;
    setBusy(true);
    /* 💬 QHUB4 Part 3 (J saw "Not sent: it is {id, answer}, both words."): the press goes first, as every Helper takes
       it; a Helper older than the skip field refuses that part, and the coordinator is still told. */
    const told = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "note", target: s.id, text: `Skipped: J chose not to answer "${s.title}"` }, true);
    const r = await post(ANSWER_URL, { id: s.id, skip: true });
    setBusy(false);
    if (!r.ok && !(told.ok && oldHelperSkip(r.says))) { setSays(r.says); return; }
    if (onBoard) onDone();
  };
  return (
    <div data-chat-question={s.id} data-text-zoom={zoom} data-chat-question-in-line={inLine ? "1" : "0"} data-chat-question-on-board={onBoard ? "1" : "0"} title={onFill ? undefined : "Open it big in the workspace"}
      onMouseEnter={onFill && ((e) => enter(e.currentTarget))} onMouseLeave={onFill && leave}
      onClick={(e) => { if ((e.target as HTMLElement).closest("button, a, input")) return; if (onFill) expand(true); else onShow(at, null); }}
      style={{ zoom, minWidth: 0 }}>
      <CompactQuestion title={s.title} src={pickPicture(s, base)} onOpen={() => { expand(true); onShow(at, active ?? null); }} onTitle={onFill && (() => expand(true))}
        badge={link
          ? <a data-chat-question-from={chat!.id} href={link} title={from} style={{color:fromTone}}>{from}</a>
          : <span data-chat-question-from="">{from || "Agent"}</span>}>
        {options.map((o,k) => <Button key={o.key} size="xs" variant={active===o.key?"primary":"outline"}
          data-chat-question-letter={o.key} aria-pressed={active===o.key} title={[o.label,o.desc].filter(Boolean).join(": ")}
          onClick={() => { setSel(o.key); if (onFill) onFill(s, suggestAnswer(s.id, o.key, o.label)); else { expand(true); letter(k); } }}>{o.key.toUpperCase()}</Button>)}
        <Button size="xs" onClick={() => { expand(true); setTweakOn(false); focusOwn(); }}>Reply</Button>
      </CompactQuestion>
      {spot ? <SideBox hold at={spot} edge={fromTone} data-chat-question-over={s.id}>
        <div style={{ fontSize: 11, color: fromTone, fontWeight: 700 }}>{from || "Agent"}</div>
        <b style={{ display: "block", fontSize: 14, lineHeight: 1.3, margin: "3px 0 6px", overflowWrap: "anywhere" }}>{s.title}</b>
        {s.kind === "question" && s.d.what ? <p style={{ margin: "0 0 6px", fontSize: 12, lineHeight: 1.4, color: "#d9cfe8", overflowWrap: "anywhere" }}>{s.d.what}</p> : null}
        {options.map((o) => <div key={o.key} style={{ marginTop: 4, fontSize: 12.5, lineHeight: 1.4, overflowWrap: "anywhere" }}>
          <b style={{ color: fromTone }}>{o.key.toUpperCase()}</b> {o.label}{o.desc ? <span style={{ color: "#d9cfe8" }}>: {o.desc}</span> : null}
        </div>)}
      </SideBox> : null}
      {(expanded || onBoard) && <div className="flex flex-wrap items-center gap-1 py-1">
        <Button size="xs" onClick={() => { expand(false); if (onBoard) onDone(); }}>Close</Button>
        <DeleteQuestion id={s.id} title={s.title} what={s.kind === "round" ? "picture round" : "question"} />
        {active ? <VerdictButtons question={rateKey(s, options.find((x) => x.key === active) ?? {})} option={active} words={!isRated(s)} disabled={busy} size="tiny" subject={`${s.title} ${options.find((x) => x.key === active)?.label ?? ""}`} /> : null}
        <SendRound {...sendOf(s, onChoose)} />
        <button type="button" data-chat-question-tweak="" title={`Type in the line: it goes to ${from} with this question${active ? ` and ${active.toUpperCase()}` : ""}`} onClick={() => { if (onFill) { onFill(s, { id: s.id, key: "", text: tweakAnswer(active ?? "", options.find((x) => x.key === active)?.label ?? "", "").trim() }); return; } setTweakOn((t) => !t); if (!tweakOn) { onTweak(at); focusOwn(); } }} style={btn(tone)}>Tweak</button>
        <button type="button" data-chat-question-skip="" disabled={busy} title={`Don't answer it: ${chat?.code || "the coordinator"} is told you skipped it`} onClick={() => void skip()} style={btn(tone)}>Skip</button>
        {/* 💬 QHUB6 Part 2 (J, 29 Nov 19:19: "i dont have the type answer option for the other question? I should always"):
            every card has it, a picture round's too; a round's words go to its chat as a note (a round has no free answer field). */}
        {s ? (
          <form data-chat-question-own={s.kind} style={{ display: "flex", gap: 4, flex: "1 1 160px", minWidth: 0 }} onSubmit={(e) => { e.preventDefault(); const w = own.trim(); if (!w || busy) return; setBusy(true); void answerOwn(w).then(async (r) => { r = r || (await sendPicturesAfter(pp, chat?.id ?? s.id, `Pictures with J's answer to "${s.title}": ${w}`)); setBusy(false); if (!r) setOwn(""); setSays(r || `Answered in your words. ${chat?.code || "The chat"} hears it next.`); }); }}>
            <input data-chat-question-own-words="" aria-label="Your answer in your own words" ref={ownRef} placeholder={tweakOn ? `Tweak ${active ? active.toUpperCase() : ""}: what to change…` : "Or type your answer…"} value={own} onChange={(e) => setOwn(e.target.value)} onKeyDown={(e) => e.stopPropagation()} {...pp.field}
              style={{ flex: 1, minWidth: 0, height: 24, padding: "0 8px", borderRadius: 6, border: "1px solid rgba(255,255,255,.22)", background: "rgba(0,0,0,.55)", color: "#fff", fontSize: 11 }} />
            <button type="submit" data-chat-question-own-send="" disabled={!own.trim() || busy} style={{ ...btn("#46e08a", !!own.trim()), opacity: own.trim() ? 1 : 0.5 }}>Answer</button>
          </form>
        ) : null}
        {s ? pp.row : null}
        {says ? <span data-chat-question-says="" role="status" style={{ color: "#cfc6e6", fontSize: 10.5 }}>{says}</span> : null}
      </div>}
    </div>
  );
}

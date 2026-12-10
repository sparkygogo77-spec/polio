"use client";
/**
 * 📋 QHUB2 (J, 29 Nov 05:27, look B of round qhub-look-1: "when questions come up i want them routed here into the chat
 * with my main coordinator, I want the coordinator to start referencing the chats individually linked in this chat here
 * in the builder"). One card in the green coordinator's chat, just over its line: the open question, the chat that asked
 * it (a link that opens that chat), its options as letters that swap the one on the board, Choose, Tweak and Skip, and
 * Previous / Next through every open question, one at a time. The board shows the option big (the strip across it).
 */
import React from "react";
import { sendPicturesAfter, useDraft, usePromptPictures } from "@/features/agents/park/promptPictures";
import { useTextZoom } from "../inbox/BoardLookBar";
import type { Slide } from "../manager";
import { optionsOf } from "../RoundSwap";
import { clearPicks, flipPick, oldHelperSkip, picksAnswer, usePicks, useShownOption } from "../shownOption";
import { openChatLink } from "../panel/TurnAsk";
import { post } from "../panel/MessageVoid";
import { ANSWER_URL } from "../Decisions";
import { HELPER_ORIGIN } from "../context";
import { iconOf } from "../chatLook";
import { tweakAnswer } from "../askRow";
import { useChatColour } from "../chatTone";
import { DeleteQuestion } from "../inbox/DeleteQuestion";
import { VerdictButtons } from "@/features/verdict/VerdictButtons";
import { pickAnswer } from "@/features/verdict/verdictRules";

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
}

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

function OneQuestion({ s, at, onBoard, tone, onShow, onChoose, onTweak, onDone, inLine = false }: Omit<QuestionInChatProps, "slides" | "openAt"> & { s: Slide; at: number; onBoard: boolean }) {
  /* 🔠 QBOARD 2: J's text size from the Questions board. */
  const zoom = useTextZoom();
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
  /* 💬 QHUB4 Part 2 (J, 29 Nov: "make it multi selectable"): a question takes more than one pick; Send answers with all. */
  const held = usePicks();
  const picks = s && held.id === s.id ? held.keys : [];
  React.useEffect(() => { setSays(""); }, [s?.id]);
  const tones = useChatColour(s.chat ?? null);
  const options = optionsOf(s);
  const active = onBoard && shown && shown.id === s.id ? shown.key : sel;
  const chat = s.chat;
  /* 🎨 CHATLOOK: who asks, by its own icon (a colour emoji) and in its own colour. */
  const from = chat ? [chat.emoji ? iconOf(chat.emoji) : "", chat.code || chat.name].filter(Boolean).join(" ") : s.who;
  const fromTone = tones ?? "#ffd479";
  const link = chat ? openChatLink(chat.id) : "";
  const letter = (k: number) => { const o = options[k]; if (o) onShow(at, o.key); };
  const multi = s.kind === "question" && s.d.multi !== false;
  const keys = options.map((o) => o.key);
  const sendPicks = async () => {
    if (!picks.length || busy) return;
    const answer = picksAnswer(picks, keys);
    setBusy(true);
    const r = await onChoose(s, answer);
    setBusy(false);
    /* ♊ NEONFIX: the picks stay when the answer was not taken (`r` says why), so J can send them again. */
    if (!r) clearPicks();
    setSays(r || `Chose ${answer.toUpperCase()}. ${chat?.code || "The chat"} hears it next.`);
  };
  const choose = async () => {
    if (!active || busy) return;
    setBusy(true);
    const r = await onChoose(s, active);
    setBusy(false);
    setSays(r || `Chose ${active.toUpperCase()}. ${chat?.code || "The chat"} hears it next.`);
  };
  /* 💬 QHUB6 Part 2: J's own words as the answer: a question takes them as its answer, a round as a note to its chat. */
  /* 💬 QHUB6 Part 5 (J, 30 Nov 00:56: "i already answered this question with a tweak why am i still seeing it"): Tweak
     turns the line into "Tweak C (label): …", saved as the answer like any other, so the question leaves. */
  const answerOwn = async (raw: string): Promise<string> => {
    const on = tweakOn && active ? options.find((x) => x.key === active) : null;
    const w = tweakOn ? tweakAnswer(on?.key ?? "", on?.label ?? "", raw) : raw;
    if (s.kind === "question") return onChoose(s, w);
    const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "note", target: s.id, text: `J's answer to "${s.title}": ${w}` }, true);
    return r.ok ? "" : r.says;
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
    <div data-chat-question={s.id} data-text-zoom={zoom} data-chat-question-in-line={inLine ? "1" : "0"} data-chat-question-on-board={onBoard ? "1" : "0"} title="Open it big in the workspace"
      onClick={(e) => { if (!(e.target as HTMLElement).closest("button, a, input")) onShow(at, null); }}
      style={{ zoom, cursor: "pointer", position: "relative", zIndex: 1, ...(inLine ? { margin: "2px 10px 2px 0", padding: "6px 0 4px", borderTop: `1px solid ${tone}88` } : { margin: "6px 10px 4px", padding: "8px 10px", borderRadius: 9, border: `1px solid ${tone}`, background: "rgba(20,14,4,.92)", boxShadow: `0 0 8px ${tone}44` }), display: "flex", flexDirection: "column", gap: 6, fontSize: 11.5, color: "#f3eefc" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
        <span style={{ color: tone, fontWeight: 700 }}>Question</span>
        {link
          ? <a data-chat-question-from={chat!.id} href={link} title={`Open ${from}'s chat`} data-chat-tone={fromTone} style={{ color: fromTone, fontWeight: 700, textDecoration: "underline", textUnderlineOffset: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{from}</a>
          : <span data-chat-question-from="" data-chat-tone={fromTone} style={{ color: fromTone, fontWeight: 700 }}>{from}</span>}
        <DeleteQuestion id={s.id} title={s.title} what={s.kind === "round" ? "picture round" : "question"} style={{ marginLeft: "auto" }} />
      </div>
      <button type="button" data-chat-question-title="" title="Open it big in the workspace" onClick={() => onShow(at, null)}
        style={{ all: "unset", cursor: "pointer", fontWeight: 700, fontSize: 16, lineHeight: 1.3, overflowWrap: "anywhere" }}>{s.title}</button>
      {options.length ? (
        <div style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
          {options.map((o, k) => (
            <button key={o.key} type="button" data-chat-question-letter={o.key} aria-pressed={active === o.key} title={o.desc ? `${o.label}: ${o.desc}` : o.label} onClick={() => { setSel(o.key); letter(k); }}
              style={{ ...btn("#fff", active === o.key), minWidth: 28 }}>{multi && picks.includes(o.key) ? "✓" : ""}{o.key.toUpperCase()}{active === o.key && o.label && o.label !== o.key ? ` · ${o.label.slice(0, 18)}` : ""}</button>
          ))}
        </div>
      ) : null}
      <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
        {/* 🧺 LEFTOVERS (👍 VERDICT's next piece): the option in view gets Pick · Bad attempt · Try again, like every
            other place; a Pick answers through the old Choose path. Several picks keep their own ＋ Pick. */}
        {active && !multi ? (
          <VerdictButtons question={s.id} option={active} answer={false} disabled={busy} size="tiny" subject={`${s.title} ${options.find((x) => x.key === active)?.label ?? ""}`}
            pickAttrs={{ "data-chat-question-choose": active }}
            onSent={(l, w) => { if (l === "pick") void onChoose(s, s.kind === "question" ? pickAnswer(active, w) : active).then((r) => setSays(r || `Chose ${active.toUpperCase()}. ${chat?.code || "The chat"} hears it next.`)); }} />
        ) : active && multi && !picks.includes(active) ? null : (
          <button type="button" data-chat-question-choose={active ?? ""} disabled={!active || busy} title={active ? `Pick ${active.toUpperCase()}` : "Press a letter first: it shows on the board"} onClick={() => (multi ? active && flipPick(s.id, active) : void choose())}
            style={{ ...btn("#46e08a", !!active), opacity: active ? 1 : 0.5 }}>{active ? `${picks.includes(active) ? "− Unpick" : "＋ Pick"} ${active.toUpperCase()}` : "Pick"}</button>
        )}
        {active && multi ? <VerdictButtons question={s.id} option={active} answer={false} disabled={busy} size="tiny" subject={`${s.title} ${options.find((x) => x.key === active)?.label ?? ""}`} onSent={(l) => { if (l === "pick" && !picks.includes(active)) flipPick(s.id, active); }} /> : null}
        {multi && picks.length ? <button type="button" data-chat-question-picks={picksAnswer(picks, keys)} disabled={busy} title="Send every pick as the answer" onClick={() => void sendPicks()} style={btn("#46e08a", true)}>Choose {picksAnswer(picks, keys).toUpperCase()}</button> : null}
        <button type="button" data-chat-question-tweak="" title={`Type in the line: it goes to ${from} with this question${active ? ` and ${active.toUpperCase()}` : ""}`} onClick={() => { setTweakOn((t) => !t); if (!tweakOn) { onTweak(at); setTimeout(() => ownRef.current?.focus(), 60); } }} style={btn(tone)}>Tweak</button>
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
      </div>
    </div>
  );
}

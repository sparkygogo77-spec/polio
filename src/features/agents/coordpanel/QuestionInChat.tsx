"use client";
/**
 * 📋 QHUB2 (J, 29 Nov 05:27, look B of round qhub-look-1: "when questions come up i want them routed here into the chat
 * with my main coordinator, I want the coordinator to start referencing the chats individually linked in this chat here
 * in the builder"). One card in the green coordinator's chat, just over its line: the open question, the chat that asked
 * it (a link that opens that chat), its options as letters that swap the one on the board, Choose, Tweak and Skip, and
 * Previous / Next through every open question, one at a time. The board shows the option big (the strip across it).
 */
import React from "react";
import type { Slide } from "../manager";
import { optionsOf, swapStep } from "../RoundSwap";
import { clearPicks, flipPick, oldHelperSkip, picksAnswer, usePicks, useShownOption } from "../shownOption";
import { openChatLink } from "../panel/TurnAsk";
import { post } from "../panel/MessageVoid";
import { ANSWER_URL } from "../Decisions";
import { HELPER_ORIGIN } from "../context";
import { iconOf } from "../chatLook";
import { useChatColour } from "../chatTone";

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

export function QuestionInChat({ slides, openAt, tone, onShow, onChoose, onTweak, onDone, inLine = false }: QuestionInChatProps) {
  const shown = useShownOption((s) => s.shown);
  const [says, setSays] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const n = slides.length;
  const at = openAt !== null ? Math.min(openAt, n - 1) : 0;
  const s = slides[at];
  /* 💬 QHUB4 Part 2 (J, 29 Nov: "make it multi selectable"): a question takes more than one pick; Send answers with all. */
  const held = usePicks();
  const picks = s && held.id === s.id ? held.keys : [];
  React.useEffect(() => { setSays(""); }, [s?.id]);
  const tones = useChatColour(s?.chat ?? null);
  if (!s) return null;
  const options = optionsOf(s);
  const onBoard = openAt !== null;
  const active = onBoard && shown && shown.id === s.id ? shown.key : null;
  const activeAt = active ? options.findIndex((o) => o.key === active) : -1;
  const chat = s.chat;
  /* 🎨 CHATLOOK: who asks, by its own icon (a colour emoji) and in its own colour. */
  const from = chat ? [chat.emoji ? iconOf(chat.emoji) : "", chat.code || chat.name].filter(Boolean).join(" ") : s.who;
  const fromTone = tones ?? "#ffd479";
  const link = chat ? openChatLink(chat.id) : "";
  const step = (by: number) => { const to = at + by; if (to >= 0 && to < n) onShow(to, null); };
  const letter = (k: number) => { const o = options[k]; if (o) onShow(at, o.key); };
  const multi = s.kind === "question" && s.d.multi !== false;
  const keys = options.map((o) => o.key);
  const sendPicks = async () => {
    if (!picks.length || busy) return;
    const answer = picksAnswer(picks, keys);
    setBusy(true);
    const r = await onChoose(s, answer);
    setBusy(false);
    clearPicks();
    setSays(r || `Chose ${answer.toUpperCase()}. ${chat?.code || "The chat"} hears it next.`);
  };
  const choose = async () => {
    if (!active || busy) return;
    setBusy(true);
    const r = await onChoose(s, active);
    setBusy(false);
    setSays(r || `Chose ${active.toUpperCase()}. ${chat?.code || "The chat"} hears it next.`);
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
    if (at < n - 1) onShow(at + 1, null); else onDone();
  };
  return (
    <div data-chat-question={s.id} data-chat-question-in-line={inLine ? "1" : "0"} data-chat-question-at={at} data-chat-question-count={n} data-chat-question-on-board={onBoard ? "1" : "0"}
      style={{ position: "relative", zIndex: 1, ...(inLine ? { margin: "2px 10px 2px 0", padding: "6px 0 4px", borderTop: `1px solid ${tone}88` } : { margin: "6px 10px 4px", padding: "8px 10px", borderRadius: 9, border: `1px solid ${tone}`, background: "rgba(20,14,4,.92)", boxShadow: `0 0 8px ${tone}44` }), display: "flex", flexDirection: "column", gap: 6, fontSize: 11.5, color: "#f3eefc" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
        <span style={{ color: tone, fontWeight: 700 }}>Question</span>
        {link
          ? <a data-chat-question-from={chat!.id} href={link} title={`Open ${from}'s chat`} data-chat-tone={fromTone} style={{ color: fromTone, fontWeight: 700, textDecoration: "underline", textUnderlineOffset: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{from}</a>
          : <span data-chat-question-from="" data-chat-tone={fromTone} style={{ color: fromTone, fontWeight: 700 }}>{from}</span>}
        <span style={{ flex: 1 }} />
        <button type="button" data-chat-question-step="prev" aria-label="Previous question" disabled={at <= 0} onClick={() => step(-1)} style={{ ...btn(tone), opacity: at <= 0 ? 0.4 : 1 }}>‹</button>
        <span data-chat-question-of="" style={{ whiteSpace: "nowrap", color: "#cfc6e6" }}>{at + 1} of {n}</span>
        <button type="button" data-chat-question-step="next" aria-label="Next question" disabled={at >= n - 1} onClick={() => step(1)} style={{ ...btn(tone), opacity: at >= n - 1 ? 0.4 : 1 }}>›</button>
      </div>
      <button type="button" data-chat-question-title="" title="Show it on the board" onClick={() => onShow(at, null)}
        style={{ all: "unset", cursor: "pointer", fontWeight: 700, fontSize: 16, lineHeight: 1.3, overflowWrap: "anywhere" }}>{s.title}</button>
      {options.length ? (
        <div style={{ display: "flex", alignItems: "center", gap: 4, flexWrap: "wrap" }}>
          <button type="button" data-chat-question-swap="prev" aria-label="Previous option" onClick={() => letter(activeAt < 0 ? options.length - 1 : swapStep(activeAt, -1, options.length))} style={btn(tone)}>‹</button>
          {options.map((o, k) => (
            <button key={o.key} type="button" data-chat-question-letter={o.key} aria-pressed={active === o.key} title={o.label} onClick={() => letter(k)}
              style={{ ...btn("#fff", active === o.key), minWidth: 28 }}>{multi && picks.includes(o.key) ? "✓" : ""}{o.key.toUpperCase()}{active === o.key && o.label && o.label !== o.key ? ` · ${o.label.slice(0, 18)}` : ""}</button>
          ))}
          <button type="button" data-chat-question-swap="next" aria-label="Next option" onClick={() => letter(activeAt < 0 ? 0 : swapStep(activeAt, 1, options.length))} style={btn(tone)}>›</button>
        </div>
      ) : null}
      <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
        <button type="button" data-chat-question-choose={active ?? ""} disabled={!active || busy} title={active ? `Choose ${active.toUpperCase()}` : "Press a letter first: it shows on the board"} onClick={() => (multi ? active && flipPick(s.id, active) : void choose())}
          style={{ ...btn("#46e08a", !!active), opacity: active ? 1 : 0.5 }}>{active ? (multi ? `${picks.includes(active) ? "− Unpick" : "＋ Pick"} ${active.toUpperCase()}` : `Choose ${active.toUpperCase()}`) : multi ? "Pick" : "Choose"}</button>
        {multi && picks.length ? <button type="button" data-chat-question-picks={picksAnswer(picks, keys)} disabled={busy} title="Send every pick as the answer" onClick={() => void sendPicks()} style={btn("#46e08a", true)}>Choose {picksAnswer(picks, keys).toUpperCase()}</button> : null}
        <button type="button" data-chat-question-tweak="" title={`Type in the line: it goes to ${from} with this question${active ? ` and ${active.toUpperCase()}` : ""}`} onClick={() => onTweak(at)} style={btn(tone)}>Tweak</button>
        <button type="button" data-chat-question-skip="" disabled={busy} title={`Don't answer it: ${chat?.code || "the coordinator"} is told you skipped it`} onClick={() => void skip()} style={btn(tone)}>Skip</button>
        {says ? <span data-chat-question-says="" role="status" style={{ color: "#cfc6e6", fontSize: 10.5 }}>{says}</span> : null}
      </div>
    </div>
  );
}

"use client";
/**
 * 💬 COORDCHAT (J, 12 Dec 2026: "take the questions out the coordinator panel"; "queue it or ask the question live in the
 * coordinator chat"): every open question and picture round of the coordinator and its chats, the ended ones' too, as
 * small rows in the coordinator's chat and nowhere else in the panel. The newest few show; the rest are one press away.
 * A letter shows that option on the board, as it did on the chats' panes.
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../context";
import { ANSWER_URL } from "../Decisions";
import { iconOf } from "../chatLook";
import { ChatColours } from "../chatTone";
import { tweakAnswer } from "../askRow";
import { DeleteQuestion } from "../inbox/DeleteQuestion";
import type { LaneChat } from "../lanes";
import { askerWords, type Slide } from "../manager";
import { withSingleEmoji } from "../desktopTitle";
import { usePrivate } from "../feed";
import { openChatLink } from "../panel/TurnAsk";
import { post } from "../panel/MessageVoid";
import { optionsOf } from "../RoundSwap";
import { oldHelperSkip } from "../shownOption";
import { SmallAsk, useAskWanted } from "./SmallAsk";

const SHOWN = 4;
const timeOf = (s: Slide) => Date.parse(s.kind === "question" ? s.d.askedAt || s.d.asked : s.r.at ?? "") || 0;

export interface SmallQuestionsProps {
  slides: Slide[];
  /** Questions of chats that ended, by id: each can go on in a new chat. */
  ended: ReadonlyMap<string, LaneChat>;
  onShow: (s: Slide, key: string | null) => void;
  onChoose: (s: Slide, answer: string) => Promise<string>;
  onContinue: (s: Slide) => Promise<string>;
}

export function SmallQuestions({ slides, ended, onShow, onChoose, onContinue }: SmallQuestionsProps) {
  const tones = React.useContext(ChatColours);
  const [all, setAll] = React.useState(false);
  const list = React.useMemo(() => [...slides].sort((a, b) => timeOf(b) - timeOf(a)), [slides]);
  const want = useAskWanted();
  React.useEffect(() => { if (want.n && list.findIndex((s) => s.id === want.id) >= SHOWN) setAll(true); }, [want]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!list.length) return null;
  return (
    <div data-small-questions={list.length} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      {(all ? list : list.slice(0, SHOWN)).map((s) => <Row key={s.id} s={s} tone={(s.chat && tones.get(s.chat.id)) || "#ffd479"} from={ended.get(s.id)} onShow={onShow} onChoose={onChoose} onContinue={onContinue} />)}
      {list.length > SHOWN ? <button type="button" data-small-questions-more={list.length - SHOWN} onClick={() => setAll((v) => !v)} style={{ alignSelf: "flex-start", padding: 0, border: 0, background: "transparent", font: "inherit", fontSize: 11, color: "#a09ba8", cursor: "pointer" }}>{all ? "fewer" : `${list.length - SHOWN} more`}</button> : null}
    </div>
  );
}

function Row({ s, tone, from, onShow, onChoose, onContinue }: { s: Slide; tone: string; from?: LaneChat } & Pick<SmallQuestionsProps, "onShow" | "onChoose" | "onContinue">) {
  const chat = from ?? s.chat;
  const [went, setWent] = React.useState("");
  const priv = usePrivate((x) => x.on);
  const who = chat ? withSingleEmoji(iconOf(chat.emoji || "💬"), askerWords(chat, priv)) : s.who || "Question";
  const more = s.kind === "question" ? [s.d.what, s.d.why, s.d.how, s.d.context].filter((w) => w?.trim() && w.trim() !== s.title.trim()).join("\n\n") : s.r.note ?? "";
  const answer = async (words: string, own: boolean) => {
    if (s.kind === "question" || !own) return onChoose(s, words);
    /* A round has no free answer field: J's words go to its chat as a note. */
    const r = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "note", target: s.id, text: `J's answer to "${s.title}": ${words}` }, true);
    return r.ok ? "" : r.says;
  };
  const skip = async () => {
    const told = await post(`${HELPER_ORIGIN}/lanes/press`, { kind: "note", target: s.id, text: `Skipped: J chose not to answer "${s.title}"` }, true);
    const r = await post(ANSWER_URL, { id: s.id, skip: true });
    return r.ok || (told.ok && oldHelperSkip(r.says)) ? "" : r.says;
  };
  return (
    <SmallAsk id={s.id} chat={chat?.id} who={who} tone={tone} link={chat ? openChatLink(chat.id) : ""} title={s.title} more={more} at={timeOf(s)}
      options={optionsOf(s).map((o) => ({ key: o.key, label: o.label, desc: o.desc, pick: !!o.pick }))}
      multi={s.kind === "question" && s.d.multi !== false} says={went}
      onSee={(k) => onShow(s, k)} onAnswer={answer} onSkip={skip} editWords={(o) => tweakAnswer(o.key, o.label, " ").trimEnd() + " "}
      attrs={{ "data-small-question": s.kind, "data-small-question-ended": from ? "" : undefined }}
      extra={<>
        {from && s.kind === "question" ? <button type="button" data-small-question-continue={s.id} title="Its chat has ended: carry the question on in a new chat" onClick={() => void onContinue(s).then(setWent)} style={{ padding: 0, border: 0, background: "transparent", color: "#a09ba8", fontSize: 10.5, whiteSpace: "nowrap", cursor: "pointer" }}>new chat</button> : null}
        <DeleteQuestion id={s.id} title={s.title} what={s.kind === "round" ? "picture round" : "question"} />
      </>} />
  );
}

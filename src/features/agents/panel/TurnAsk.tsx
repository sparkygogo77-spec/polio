"use client";
/**
 * 🔤 CHATTEXT Part 2, P2.1 (J, 27 Nov 2026: "can i put these buttons in the builder terminal that gives me all the
 * options of answers?"): the question a chat ended its turn on, in the coordinator's terminal, with every answer as a
 * button. A press sends that answer to the chat the way the Send box does; his own answer is typed in the box below.
 *
 * The question comes from the Helper's watch read (`ask`, read from the chat's transcript): the coordinator's own and
 * those of the chats it runs, newest first. A pressed question folds away here at once (kept in this browser) and
 * leaves the read when the chat gets the answer.
 */
import * as React from "react";
import { MessageCircleQuestion } from "lucide-react";
import { useWatch, useWatching } from "../watch/store";
import type { TurnAsk } from "../watch/watch";

const INK = "#f6f1ff", DIM = "#9aa6b8";
export const ANSWERED_KEY = "polio.turnAsk.answered.v1";
const readAnswered = (): string[] => { try { const v = JSON.parse(localStorage.getItem(ANSWERED_KEY) ?? "[]") as unknown; return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; } catch { return []; } };
const keyOf = (id: string, a: TurnAsk) => `${id}@${a.at}:${a.ask.slice(0, 40)}`;

export interface AskWho { id: string; label: string }
/** The open questions of these chats (the coordinator first), newest first, those not yet answered here. */
export function openAsks(chats: Record<string, { ask?: TurnAsk | null }> | undefined, who: readonly AskWho[], answered: readonly string[]): { who: AskWho; ask: TurnAsk; key: string }[] {
  if (!chats) return [];
  return who.flatMap((w) => {
    const a = chats[w.id]?.ask;
    if (!a || !a.ask) return [];
    const key = keyOf(w.id, a);
    return answered.includes(key) ? [] : [{ who: w, ask: a, key }];
  }).sort((x, y) => y.ask.at - x.ask.at);
}

export function TurnAsks({ who, tone, onAnswer, max = 3 }: { who: readonly AskWho[]; tone: string; onAnswer: (id: string, words: string) => Promise<string | null>; max?: number }) {
  useWatching();
  const chats = useWatch((s) => s.read?.chats);
  const [answered, setAnswered] = React.useState<string[]>([]);
  React.useEffect(() => setAnswered(readAnswered()), []);
  const [says, setSays] = React.useState<Record<string, string>>({});
  const [busy, setBusy] = React.useState("");
  const list = openAsks(chats, who, answered).slice(0, max);
  if (!list.length) return null;
  const press = async (key: string, id: string, words: string) => {
    if (busy) return;
    setBusy(key);
    const fail = await onAnswer(id, words);
    setBusy("");
    if (fail) { setSays((s) => ({ ...s, [key]: fail })); return; }
    const next = [...readAnswered(), key].slice(-80);
    try { localStorage.setItem(ANSWERED_KEY, JSON.stringify(next)); } catch { /* folded this time only */ }
    setAnswered(next);
  };
  return (
    <div data-turn-asks={list.length} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      {list.map(({ who: w, ask, key }) => (
        <div key={key} data-turn-ask={w.id} role="group" aria-label={`${w.label} asks`}
          style={{ display: "flex", flexDirection: "column", gap: 5, padding: "7px 9px", borderRadius: 9, background: "rgba(255,255,255,.05)", border: `1px solid ${tone}88`, boxShadow: `0 0 10px ${tone}33`, color: INK, fontSize: 12, lineHeight: 1.35 }}>
          <span style={{ display: "flex", alignItems: "flex-start", gap: 6 }}>
            <MessageCircleQuestion aria-hidden style={{ width: 14, height: 14, flexShrink: 0, marginTop: 1, color: tone }} />
            <span style={{ minWidth: 0 }}>
              <b data-turn-ask-who="" style={{ color: tone, marginRight: 6 }}>{w.label}</b>
              <span data-turn-ask-question="" style={{ fontWeight: 700 }}>{ask.ask}</span>
              {ask.recap ? <span data-turn-ask-recap="" title={ask.recap} style={{ display: "block", marginTop: 2, fontSize: 11, color: DIM, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ask.recap}</span> : null}
            </span>
          </span>
          <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 5 }}>
            {ask.options.map((o, i) => (
              <button key={o} type="button" data-turn-ask-option={o} disabled={!!busy} onClick={() => void press(key, w.id, o)}
                style={{ height: 24, padding: "0 10px", borderRadius: 7, fontSize: 11.5, fontWeight: 800, cursor: "pointer", color: i === 0 ? "#04121c" : INK, background: i === 0 ? tone : "transparent", border: `1px solid ${i === 0 ? tone : "rgba(255,255,255,.3)"}`, opacity: busy && busy !== key ? 0.5 : 1 }}>
                {o}
              </button>
            ))}
            <span style={{ fontSize: 10.5, color: DIM }}>{says[key] || (ask.options.length ? "or type your own answer below" : "type your answer below")}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

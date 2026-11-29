"use client";

import { useState, type ComponentType } from "react";
import { CornerDownRight, Send, X } from "lucide-react";
import type { RouteProps } from "@/core/types";
import { LOOKS, WAYS, fruit, names } from "./logic";
import { FruitArt, hueVar, type Answer, type WayProps } from "./parts";
import { Compare, Fan, Focus } from "./ways-a";
import { Blend, DuelWay, Swipe } from "./ways-b";
import { Board, Chat, Shelf } from "./ways-c";
import { QCards, QLines, QOne } from "./questions";
import "./choices.css";

const VIEW: Record<string, ComponentType<WayProps>> = { compare: Compare, fan: Fan, focus: Focus, swipe: Swipe, duel: DuelWay, blend: Blend, board: Board, shelf: Shelf, chat: Chat, "q-cards": QCards, "q-one": QOne, "q-lines": QLines };
/* The nine ways to pick, then the three looks for the whole questions list (they answer from the question itself: no answer bar). */
const TABS = [...WAYS, ...LOOKS];
const OWN = new Set(["chat", ...LOOKS.map((l) => l.id)]);
const NONE: Answer = { picks: [] };

/**
 * The choices lab: nine ways to see options and pick from them, each on the
 * same six example options (fruits). Every way keeps its own answer, so one
 * can be tried, left and come back to.
 */
export function ChoicesLab({ params }: RouteProps) {
  const [at, setAt] = useState(TABS.find((w) => w.id === params.way)?.id ?? "compare");
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [sent, setSent] = useState<Record<string, string>>({});
  const way = TABS.find((w) => w.id === at) ?? TABS[0]!;
  const answer = answers[at] ?? NONE;
  const words = (a: Answer) => a.text || names(a.picks);
  const go = (id: string) => { setAt(id); window.history.replaceState(null, "", `/choices-lab/${id}`); };
  return (
    <div className="fp-lab" data-fp-lab={at}>
      <div className="fp-tabs" role="tablist">
        {TABS.map((w) => (
          <button key={w.id} type="button" role="tab" aria-selected={w.id === at} data-fp-tab={w.id} className={`fp-tab ${w.id === at ? "fp-on" : ""} ${w.n > 9 ? "fp-tab-q" : ""}`} onClick={() => go(w.id)}>
            <b>{w.n}</b> {w.name}{answers[w.id]?.picks.length ? <i>{answers[w.id]?.picks.length}</i> : null}
          </button>
        ))}
      </div>
      <div className="fp-idea">
        <span className="fp-idea-main">{way.idea}</span>
        {(["See all", "Look close", "Pick", "Change"] as const).map((k, i) => <span key={k} className="fp-how"><b>{k}</b> {way.how[i]}</span>)}
      </div>
      <div className="fp-body">
        {TABS.map((w) => {
          const View = VIEW[w.id] ?? Compare;
          return (
            <div key={w.id} hidden={w.id !== at} className="fp-way" data-fp-way={w.id}>
              <View answer={answers[w.id] ?? NONE} setAnswer={(a) => setAnswers((all) => ({ ...all, [w.id]: a }))} sent={sent[w.id]}
                send={() => setSent((s) => ({ ...s, [w.id]: words(answers[w.id] ?? NONE) }))}
                unsend={() => setSent((s) => { const n = { ...s }; delete n[w.id]; return n; })} />
            </div>
          );
        })}
      </div>
      {OWN.has(at) ? null : (
        <div className="fp-answer" data-fp-answer>
          <span className="fp-row-label">Your answer</span>
          {sent[at] ? (
            <>
              <span className="fp-sent">Sent to Fruit chat: “{sent[at]}”</span>
              <button type="button" className="fp-mini" data-fp-unsend onClick={() => setSent((s) => { const n = { ...s }; delete n[at]; return n; })}>Take it back</button>
            </>
          ) : (
            <>
              <span className="fp-answer-chips">
                {answer.picks.map((id) => (
                  <button key={id} type="button" className="fp-side-chip fp-on" style={hueVar(fruit(id).hue)} data-fp-drop={id} title="Drop it" onClick={() => setAnswers((all) => ({ ...all, [at]: { picks: answer.picks.filter((p) => p !== id) } }))}>
                    <FruitArt id={id} size={26} /> {fruit(id).name} <X size={12} />
                  </button>
                ))}
                {!answer.picks.length ? <span className="fp-left">nothing picked yet</span> : null}
              </span>
              {answer.text ? <span className="fp-answer-text">“{answer.text}”</span> : null}
              <span className="fp-goes"><CornerDownRight size={14} /> goes to Fruit chat as your reply</span>
              <button type="button" className="fp-mini fp-mini-go" data-fp-send disabled={!answer.picks.length} onClick={() => setSent((s) => ({ ...s, [at]: words(answer) }))}><Send size={14} /> Send</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

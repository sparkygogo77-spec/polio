"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight, Undo2 } from "lucide-react";
import { QUESTIONS, costLine, fruit, replyText, toggle, type Question } from "./logic";
import { FruitArt, G, Tick, hueVar } from "./parts";

/* Three whole looks for the questions list, on a stand-in for the C-Panel's
   column: same width, black, the thin lit edge. The options are fruits. */

type Done = Record<string, string>;
function useAnswers() {
  const [picks, setPicks] = useState<Record<string, string[]>>({});
  const [done, setDone] = useState<Done>({});
  const of = (q: Question) => picks[q.id] ?? [];
  return {
    of, done,
    flip: (q: Question, id: string) => { if (!done[q.id]) setPicks((p) => ({ ...p, [q.id]: toggle(p[q.id] ?? [], id) })); },
    send: (q: Question) => { if (of(q).length) setDone((d) => ({ ...d, [q.id]: replyText(q, of(q)) })); },
    skip: (q: Question) => setDone((d) => ({ ...d, [q.id]: "Skipped" })),
    undo: (q: Question) => setDone((d) => { const n = { ...d }; delete n[q.id]; return n; }),
  };
}

function Panel({ look, children, foot, onKeyDown }: { look: string; children: ReactNode; foot?: ReactNode; onKeyDown?: (e: KeyboardEvent) => void }) {
  return (
    <div className="fp-panel-wrap">
      <div className="fp-panel" data-fp-panel={look} tabIndex={0} onKeyDown={onKeyDown}>
        <div className="fp-panel-list">{children}</div>
        {foot}
      </div>
    </div>
  );
}

const Who = ({ q }: { q: Question }) => <span className="fp-q-who" style={hueVar(q.hue)}>Question · <b>{q.chat}</b></span>;

/* 10 · Question cards: folded lines; open one, press picture tiles, one Choose on the card. */
export function QCards() {
  const a = useAnswers();
  const [open, setOpen] = useState<string | null>("home");
  const [hot, setHot] = useState<string | null>(null);
  return (
    <Panel look="q-cards">
      {QUESTIONS.map((q) => {
        const isOpen = open === q.id && !a.done[q.id], picks = a.of(q);
        const shown = hot && q.opts.some((o) => o.id === hot) ? fruit(hot) : null;
        return (
          <G key={q.id} hue={q.hue} on={isOpen} className="fp-qcard" data-fp-q={q.id}>
            <button type="button" className="fp-qcard-head" onClick={() => setOpen(isOpen ? null : q.id)}>
              {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              <Who q={q} />
              {a.done[q.id] ? <span className="fp-q-done"><Check size={12} strokeWidth={3} /> {a.done[q.id]}</span> : <span className="fp-left">{q.opts.length} options{picks.length ? ` · ${picks.length} picked` : ""}</span>}
            </button>
            {!isOpen ? <div className="fp-q-line">{q.text}</div> : (
              <div className="fp-qcard-body" onPointerLeave={() => setHot(null)}>
                <div className="fp-q-text">{q.text}</div>
                <div className="fp-q-tiles">
                  {q.opts.map((o) => {
                    const on = picks.includes(o.id), f = fruit(o.id);
                    return (
                      <button key={o.id} type="button" className={`fp-q-tile ${on ? "fp-on" : ""}`} style={hueVar(f.hue)} data-fp-pick={o.id} aria-pressed={on} onPointerEnter={() => setHot(o.id)} onClick={() => a.flip(q, o.id)}>
                        <span className="fp-q-key">{o.key}{q.mine === o.id ? " ★" : ""}</span>
                        <FruitArt id={o.id} size={56} />
                        <span>{f.name}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="fp-q-facts">{shown ? <><b>{shown.name}</b> {shown.gives} <span className="fp-cost">{costLine(shown)}</span></> : <span className="fp-left">Hover an option for what it gives and costs.</span>}</div>
                <div className="fp-q-row">
                  <button type="button" className="fp-q-go" style={hueVar(q.hue)} data-fp-choose disabled={!picks.length} onClick={() => { a.send(q); setOpen(QUESTIONS.find((x) => x.id !== q.id && !a.done[x.id])?.id ?? null); }}>
                    {picks.length ? `Choose ${replyText(q, picks)}` : "Choose"}
                  </button>
                  <button type="button" className="fp-q-quiet">Tweak</button>
                  <button type="button" className="fp-q-quiet" onClick={() => a.skip(q)}>Skip</button>
                </div>
              </div>
            )}
            {a.done[q.id] ? <button type="button" className="fp-q-quiet fp-q-undo" data-fp-undo onClick={() => { a.undo(q); setOpen(q.id); }}><Undo2 size={12} /> Undo</button> : null}
          </G>
        );
      })}
    </Panel>
  );
}

/* 11 · One question at a time: one big question; the rest are steps along the top. */
export function QOne() {
  const a = useAnswers();
  const [at, setAt] = useState(0);
  const q = QUESTIONS[at] ?? QUESTIONS[0]!, picks = a.of(q);
  const next = () => setAt((i) => Math.min(QUESTIONS.length - 1, i + 1));
  return (
    <Panel look="q-one" foot={
      <div className="fp-q-foot">
        {a.done[q.id] ? (
          <button type="button" className="fp-q-go fp-q-big" style={hueVar(q.hue)} data-fp-undo onClick={() => a.undo(q)}><Undo2 size={15} /> Change this answer</button>
        ) : (
          <button type="button" className="fp-q-go fp-q-big" style={hueVar(q.hue)} data-fp-choose disabled={!picks.length} onClick={() => { a.send(q); next(); }}>
            {picks.length ? `Choose ${replyText(q, picks)}` : "Tick one or more"}
          </button>
        )}
        <button type="button" className="fp-q-quiet">Tweak</button>
        <button type="button" className="fp-q-quiet" onClick={() => { a.skip(q); next(); }}>Skip</button>
      </div>
    }>
      <div className="fp-steps">
        {QUESTIONS.map((x, i) => (
          <button key={x.id} type="button" data-fp-step={i} className={`fp-step ${i === at ? "fp-at" : ""} ${a.done[x.id] ? "fp-done" : ""}`} style={hueVar(x.hue)} onClick={() => setAt(i)}>
            <b>{a.done[x.id] ? <Check size={12} strokeWidth={3} /> : i + 1}</b> {x.chat}
          </button>
        ))}
        <span className="fp-left">{QUESTIONS.filter((x) => !a.done[x.id]).length} to answer</span>
      </div>
      <div className="fp-qone" data-fp-q={q.id}>
        <Who q={q} />
        <div className="fp-q-text fp-q-text-big">{q.text}</div>
        {a.done[q.id] ? <div className="fp-q-done fp-q-done-big"><Check size={16} strokeWidth={3} /> {a.done[q.id]}</div> : null}
        <div className="fp-q-rows">
          {q.opts.map((o) => {
            const on = picks.includes(o.id), f = fruit(o.id);
            return (
              <button key={o.id} type="button" className={`fp-q-rowopt ${on ? "fp-on" : ""}`} style={hueVar(f.hue)} data-fp-pick={o.id} aria-pressed={on} disabled={Boolean(a.done[q.id])} onClick={() => a.flip(q, o.id)}>
                <span className="fp-q-key">{o.key}{q.mine === o.id ? " ★" : ""}</span>
                <FruitArt id={o.id} size={q.opts.length > 4 ? 40 : 54} />
                <span className="fp-q-rowwords"><b>{f.name}</b><span>{f.gives}</span><span className="fp-cost">{costLine(f)}</span></span>
                <Tick on={on} />
              </button>
            );
          })}
        </div>
      </div>
    </Panel>
  );
}

/* 12 · Questions as chat lines: options inside the message; the one typing line answers the lit question. */
export function QLines() {
  const a = useAnswers();
  const [at, setAt] = useState(0);
  const [hot, setHot] = useState<string | null>(null);
  const q = QUESTIONS[at] ?? QUESTIONS[0]!, picks = a.of(q);
  const step = (d: number) => setAt((i) => Math.max(0, Math.min(QUESTIONS.length - 1, i + d)));
  const key = (e: KeyboardEvent) => {
    const n = Number(e.key);
    if (n >= 1 && n <= q.opts.length) a.flip(q, q.opts[n - 1]!.id);
    else if (e.key === "Enter" && picks.length && !a.done[q.id]) { a.send(q); step(1); }
    else if (e.key === "ArrowDown") step(1);
    else if (e.key === "ArrowUp") step(-1);
    else return;
    e.preventDefault();
  };
  return (
    <Panel look="q-lines" onKeyDown={key} foot={
      <div className="fp-term" data-fp-term>
        <span className="fp-prompt" style={{ color: `oklch(0.82 0.17 ${q.hue})` }}>{q.chat} &gt;</span>
        <span>{a.done[q.id] ? "" : replyText(q, picks)}</span><span className="fp-caret" />
        <span className="fp-left">{a.done[q.id] ? "answered · ↑ ↓ for another" : picks.length ? "Enter sends" : `1 to ${q.opts.length} picks`}</span>
      </div>
    }>
      {QUESTIONS.map((x, i) => {
        const lit = i === at, xp = a.of(x);
        return (
          <div key={x.id} className={`fp-qline ${lit ? "fp-at" : ""}`} style={hueVar(x.hue)} data-fp-q={x.id} onClick={() => setAt(i)} onPointerLeave={() => setHot(null)}>
            <Who q={x} />
            <div className="fp-q-text">{x.text}</div>
            {a.done[x.id] ? (
              <div className="fp-q-done"><Check size={12} strokeWidth={3} /> {a.done[x.id]} <button type="button" className="fp-q-quiet" data-fp-undo onClick={() => a.undo(x)}><Undo2 size={12} /> Undo</button></div>
            ) : (
              <div className="fp-strip">
                {x.opts.map((o, k) => {
                  const on = xp.includes(o.id), f = fruit(o.id);
                  return (
                    <span key={o.id} className="fp-chip-wrap" onPointerEnter={() => setHot(`${x.id}:${o.id}`)}>
                      <button type="button" className={`fp-chip ${on ? "fp-on" : ""}`} style={hueVar(f.hue)} data-fp-pick={o.id} aria-pressed={on} onClick={() => a.flip(x, o.id)}>
                        {lit ? <kbd>{k + 1}</kbd> : null}<FruitArt id={o.id} size={20} /> {o.key} {f.name}{x.mine === o.id ? " ★" : ""}
                      </button>
                      {hot === `${x.id}:${o.id}` ? (
                        <G hue={f.hue} on={on} className={`fp-pop ${k > 2 ? "fp-pop-r" : ""}`}><div className="fp-pop-in"><FruitArt id={o.id} size={64} /><div><div className="fp-gives">{f.gives}</div><div className="fp-cost">{costLine(f)}</div></div></div></G>
                      ) : null}
                    </span>
                  );
                })}
                <button type="button" className="fp-q-quiet" onClick={() => a.skip(x)}>Skip</button>
              </div>
            )}
          </div>
        );
      })}
    </Panel>
  );
}

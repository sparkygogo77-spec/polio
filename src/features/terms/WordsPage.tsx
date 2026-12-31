"use client";
/**
 * 📖 TERMTABS: the Words side of the Learning Studio. The level check comes first, once; then J's index (a bar a topic),
 * a recall round of words he rated helpful, and what comes back next. Every number is worked out in `rules.ts`.
 */
import * as React from "react";
import { CHECK_IDS, LEVEL_NAMES, TERMS, TOPICS, TOPIC_NAMES, termOf, type Level, type Term } from "./glossary";
import { choicesFor, comingBack, indexOf, recallPicks, type Answer } from "./rules";
import { answerRecall, finishCheck, resetTerms, termsNow, useTerms } from "./store";
import { ModePick } from "./WordsKey";

const DIM = "#b9b3cc";
const CARD: React.CSSProperties = { padding: "16px 18px", borderRadius: 12, background: "rgba(10,8,26,.72)", border: "1px solid rgba(190,200,255,.2)", minWidth: 0 };
const KEY: React.CSSProperties = { minHeight: 36, padding: "7px 14px", borderRadius: 8, border: "1px solid rgba(190,200,255,.32)", background: "rgba(255,255,255,.05)", color: "#f6f1ff", fontSize: 14, fontWeight: 700, cursor: "pointer" };
const MAIN: React.CSSProperties = { ...KEY, background: "var(--accent)", borderColor: "var(--accent)", color: "#04121c" };
const H: React.CSSProperties = { margin: "0 0 10px", fontSize: 16, fontWeight: 800, color: "#fff" };
const LINK: React.CSSProperties = { padding: 0, border: 0, background: "transparent", color: DIM, fontSize: 13, textDecoration: "underline", cursor: "pointer" };

const ANSWERS: readonly [Answer, string][] = [["explain", "I could explain this"], ["heard", "Heard of it"], ["new", "New to me"]];

function LevelCheck({ again, onDone }: { again: boolean; onDone: () => void }) {
  const [got, setGot] = React.useState<Record<string, Answer>>({});
  const [at, setAt] = React.useState(0);
  const t = termOf(CHECK_IDS[at]!)!;
  const say = (a: Answer) => {
    const all = { ...got, [t.id]: a };
    setGot(all);
    if (at + 1 < CHECK_IDS.length) setAt(at + 1); else { finishCheck(all); onDone(); }
  };
  return (
    <section data-words-check={at + 1} style={{ ...CARD, maxWidth: 620, margin: "0 auto", padding: "22px 24px" }}
      onKeyDown={(e) => { const a = ANSWERS[Number(e.key) - 1]; if (a) { e.preventDefault(); say(a[0]); } }}>
      <h2 style={{ ...H, fontSize: 20, marginBottom: 4 }}>Find your level</h2>
      <p style={{ margin: "0 0 14px", color: DIM, fontSize: 14 }}>24 words, under two minutes. New is a fine answer: it decides which words get explained to you.</p>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={CHECK_IDS.length} aria-valuenow={at} style={{ height: 6, borderRadius: 3, background: "rgba(255,255,255,.12)", overflow: "hidden" }}>
        <i style={{ display: "block", height: "100%", width: `${(at / CHECK_IDS.length) * 100}%`, background: "var(--accent)" }} />
      </div>
      <div aria-live="polite" style={{ margin: "26px 0", textAlign: "center" }}>
        <b data-words-check-word={t.id} style={{ display: "block", fontSize: 30, lineHeight: 1.2, color: "#fff" }}>{t.word}</b>
        <span style={{ color: DIM, fontSize: 13 }}>{TOPIC_NAMES[t.topic]} · {at + 1} of {CHECK_IDS.length}</span>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
        {ANSWERS.map(([a, words], i) => <button key={a} type="button" data-words-answer={a} title={`Key ${i + 1}`} onClick={() => say(a)} style={KEY}>{words}</button>)}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 18 }}>
        <button type="button" disabled={!at} onClick={() => setAt(at - 1)} style={{ ...LINK, opacity: at ? 1 : 0.35 }}>Back one</button>
        <button type="button" data-words-check-skip="" onClick={onDone} style={LINK}>{again ? "Keep my level" : "Skip for now"}</button>
      </div>
    </section>
  );
}

function Recall({ onDone }: { onDone: () => void }) {
  const [round] = React.useState<{ term: Term; choices: Term[] }[]>(() => { const n = Math.floor(Date.now() / 86_400_000); return recallPicks(termsNow()).map((term) => ({ term, choices: choicesFor(term, n) })); });
  const [at, setAt] = React.useState(0), [picked, setPicked] = React.useState<string | null>(null), [right, setRight] = React.useState(0);
  const q = round[at];
  if (!q) return (
    <section data-words-recall="done" style={CARD}>
      <h3 style={H}>{right} of {round.length} right</h3>
      <p style={{ margin: "0 0 12px", color: DIM, fontSize: 14 }}>{right === round.length ? "Those words are on their way to known." : "The missed ones get marked in your chats again."}</p>
      <button type="button" onClick={onDone} style={KEY}>Done</button>
    </section>
  );
  return (
    <section data-words-recall={q.term.id} style={CARD}>
      <h3 style={H}>What does <span style={{ color: "var(--accent)" }}>{q.term.word}</span> mean?</h3>
      <div style={{ display: "grid", gap: 8 }}>
        {q.choices.map((c) => {
          const shown = picked && (c.id === q.term.id ? "#4ff08f" : c.id === picked ? "#ff7a8a" : null);
          return <button key={c.id} type="button" data-words-choice={c.id} disabled={!!picked} onClick={() => { const ok = c.id === q.term.id; setPicked(c.id); if (ok) setRight(right + 1); answerRecall(q.term.id, ok); }}
            style={{ ...KEY, textAlign: "left", fontWeight: 500, color: "#f6f1ff", cursor: picked ? "default" : "pointer", ...(shown ? { borderColor: shown, boxShadow: `inset 0 0 0 1px ${shown}` } : {}) }}>{c.plain}</button>;
        })}
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, minHeight: 38, marginTop: 10 }}>
        <span role="status" data-words-recall-said="" style={{ fontSize: 14, fontWeight: 700 }}>{picked ? (picked === q.term.id ? "Right." : "Not that one. The green one is it.") : <span style={{ color: DIM, fontWeight: 500 }}>{at + 1} of {round.length}</span>}</span>
        {picked ? <button type="button" data-words-next="" autoFocus onClick={() => { setPicked(null); setAt(at + 1); }} style={MAIN}>Next</button> : null}
      </div>
    </section>
  );
}

const when = (at: number) => { const d = Math.ceil((at - Date.now()) / 86_400_000); return d <= 1 ? "tomorrow" : `in ${d} days`; };

export function WordsPage() {
  const view = useTerms(), s = view.terms;
  const [checking, setChecking] = React.useState(false), [skipped, setSkipped] = React.useState(false);
  const [playing, setPlaying] = React.useState(false), [sure, setSure] = React.useState(false);
  if (!view.ready) return null;
  if (checking || (!s.checked && !skipped)) return <div data-words-page=""><LevelCheck again={!!s.checked} onDone={() => { setChecking(false); setSkipped(true); }} /></div>;
  const { count, overall } = indexOf(s), back = comingBack(s, Date.now()), ready = recallPicks(s).length;
  return (
    <div data-words-page="" style={{ display: "grid", gap: 14, color: "#f6f1ff", fontSize: 14, lineHeight: 1.5 }}>
      <section style={CARD}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "4px 12px", marginBottom: 12 }}>
          <h2 style={{ ...H, margin: 0, fontSize: 20 }}>Your word level</h2>
          <b data-words-overall={overall} style={{ fontSize: 20, color: "var(--accent)" }}>{overall} of 5</b>
          <span style={{ color: DIM }}>{LEVEL_NAMES[Math.max(1, Math.floor(overall)) as Level]}</span>
          <span style={{ flex: "1 1 auto" }} />
          <button type="button" data-words-retake="" onClick={() => setChecking(true)} style={KEY}>{s.checked ? "Take the check again" : "Take the level check"}</button>
        </div>
        <div style={{ display: "grid", gap: 8 }}>
          {TOPICS.map((t) => (
            <div key={t} data-words-topic={t} data-words-topic-level={s.levels[t]} style={{ display: "grid", gridTemplateColumns: "minmax(80px, 190px) minmax(40px, 1fr) 118px", alignItems: "center", gap: 12 }}>
              <span>{TOPIC_NAMES[t]}</span>
              <span role="meter" aria-label={TOPIC_NAMES[t]} aria-valuemin={1} aria-valuemax={5} aria-valuenow={s.levels[t]} style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 3 }}>
                {[1, 2, 3, 4, 5].map((n) => <i key={n} style={{ height: 12, borderRadius: 3, background: n <= s.levels[t] ? "var(--accent)" : "rgba(255,255,255,.12)" }} />)}
              </span>
              <span style={{ color: DIM }}>{s.levels[t]} · {LEVEL_NAMES[s.levels[t]]}</span>
            </div>
          ))}
        </div>
        <p data-words-counts={`${count.known}/${count.learning}/${count.new}`} style={{ margin: "14px 0 0", color: DIM }}>
          <b style={{ color: "#fff" }}>{count.known}</b> known · <b style={{ color: "#fff" }}>{count.learning}</b> learning · <b style={{ color: "#fff" }}>{count.new}</b> new, of {TERMS.length} words
        </p>
      </section>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))", gap: 14, alignItems: "start" }}>
        {playing ? <Recall onDone={() => setPlaying(false)} /> : (
          <section style={CARD}>
            <h3 style={H}>Recall round</h3>
            <p style={{ margin: "0 0 12px", color: DIM }}>{ready ? `${ready} word${ready === 1 ? "" : "s"} you found helpful. Pick the right meaning.` : "Rate a word Helpful in a chat and it lands here to practise."}</p>
            <button type="button" data-words-play="" disabled={!ready} onClick={() => setPlaying(true)} style={{ ...MAIN, opacity: ready ? 1 : 0.4, cursor: ready ? "pointer" : "default" }}>Start</button>
          </section>
        )}
        <section style={CARD}>
          <h3 style={H}>Coming back next</h3>
          {back.length ? <ol data-words-back={back.length} style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 4 }}>
            {back.map(({ term, at }) => <li key={term.id} title={term.plain} style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><b>{term.word}</b><span style={{ color: DIM }}>{when(at)}</span></li>)}
          </ol> : <p style={{ margin: 0, color: DIM }}>Nothing is waiting to come back yet.</p>}
        </section>
        <section style={CARD}>
          <h3 style={H}>In your chats</h3>
          <ModePick />
        </section>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, minHeight: 38 }}>
        {sure ? <>
          <span>Forget your level and every word rating?</span>
          <button type="button" data-words-reset-yes="" onClick={() => { resetTerms(); setSure(false); setSkipped(false); }} style={{ ...KEY, borderColor: "#ff7a8a" }}>Yes, start over</button>
          <button type="button" autoFocus onClick={() => setSure(false)} style={KEY}>Keep them</button>
        </> : <button type="button" data-words-reset="" onClick={() => setSure(true)} style={LINK}>Start over</button>}
      </div>
    </div>
  );
}

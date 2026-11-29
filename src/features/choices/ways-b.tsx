"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowLeft, ArrowRight, Undo2 } from "lucide-react";
import { FRUITS, blend, duelPair, duelPress, duelStart, duelText, fruit, type Duel } from "./logic";
import { FruitArt, G, Lines, hueVar, type WayProps } from "./parts";

/* 4 · Swipe: one at a time; right keeps, left passes. */
export function Swipe({ answer, setAnswer }: WayProps) {
  const [passed, setPassed] = useState<string[]>([]);
  const [dx, setDx] = useState(0);
  const from = useRef<number | null>(null);
  const pile = FRUITS.filter((f) => !answer.picks.includes(f.id) && !passed.includes(f.id));
  const top = pile[0];
  const decide = (keep: boolean) => {
    if (!top) return;
    if (keep) setAnswer({ picks: [...answer.picks, top.id] }); else setPassed((p) => [...p, top.id]);
    setDx(0);
  };
  const down = (e: PointerEvent<HTMLDivElement>) => { from.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { if (from.current !== null) setDx(e.clientX - from.current); };
  const up = () => { if (from.current === null) return; from.current = null; if (Math.abs(dx) > 110) decide(dx > 0); else setDx(0); };
  const key = (e: KeyboardEvent) => { if (e.key === "ArrowRight") decide(true); else if (e.key === "ArrowLeft") decide(false); };
  const back = (id: string) => { setPassed((p) => p.filter((x) => x !== id)); if (answer.picks.includes(id)) setAnswer({ picks: answer.picks.filter((x) => x !== id) }); };
  const lean = Math.max(-1, Math.min(1, dx / 110));
  return (
    <div className="fp-swipe" tabIndex={0} onKeyDown={key}>
      <Side title="Passed" ids={passed} onBack={back} />
      <div className="fp-swipe-mid">
        <div className="fp-pile">
          {pile.slice(1, 3).reverse().map((f, i, a) => <G key={f.id} className="fp-pile-under" style={{ transform: `translateY(${(a.length - i) * 10}px) scale(${1 - (a.length - i) * 0.04})` }}><div /></G>)}
          {top ? (
            <div className="fp-pile-top" data-fp-top={top.id} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
              style={{ transform: `translateX(${dx}px) rotate(${dx / 22}deg)`, transition: from.current === null ? "transform 160ms" : "none" }}>
              <G hue={top.hue} on={lean > 0.35}>
                <div className="fp-swipe-card">
                  <FruitArt id={top.id} size={170} />
                  <Lines f={top} note />
                  <span className="fp-stamp fp-stamp-keep" style={{ opacity: Math.max(0, lean) }}>Keep</span>
                  <span className="fp-stamp fp-stamp-pass" style={{ opacity: Math.max(0, -lean) }}>Pass</span>
                </div>
              </G>
            </div>
          ) : <div className="fp-pile-done">All six seen.<br />Press one on either side to see it again.</div>}
        </div>
        <div className="fp-swipe-keys">
          <button type="button" className="fp-mini" data-fp-pass onClick={() => decide(false)} disabled={!top}><ArrowLeft size={14} /> Pass</button>
          <span className="fp-left">{pile.length} left</span>
          <button type="button" className="fp-mini fp-mini-go" data-fp-keep onClick={() => decide(true)} disabled={!top}>Keep <ArrowRight size={14} /></button>
        </div>
      </div>
      <Side title="Kept" ids={answer.picks} onBack={back} kept />
    </div>
  );
}

function Side({ title, ids, onBack, kept = false }: { title: string; ids: string[]; onBack: (id: string) => void; kept?: boolean }) {
  return (
    <div className="fp-side">
      <div className="fp-row-label">{title} · {ids.length}</div>
      {ids.map((id) => (
        <button key={id} type="button" className={`fp-side-chip ${kept ? "fp-on" : ""}`} style={hueVar(fruit(id).hue)} data-fp-back={id} onClick={() => onBack(id)} title="Put it back on the pile">
          <FruitArt id={id} size={34} /> {fruit(id).name}
        </button>
      ))}
    </div>
  );
}

/* 5 · Two at a time: only ever "which of these two"; the ladder builds itself. */
export function DuelWay({ setAnswer }: WayProps) {
  const [steps, setSteps] = useState<Duel[]>([duelStart(FRUITS.map((f) => f.id))]);
  const [keep, setKeep] = useState(2);
  const d = steps[steps.length - 1]!, pair = duelPair(d);
  const publish = (dd: Duel, n: number) => setAnswer(dd.rest.length ? { picks: [] } : { picks: dd.ranked.slice(0, n), text: duelText(dd.ranked, n) });
  const press = (id: string) => { const next = duelPress(d, id); setSteps([...steps, next]); publish(next, keep); };
  const undo = () => { const s = steps.slice(0, -1); setSteps(s); publish(s[s.length - 1]!, keep); };
  return (
    <div className="fp-duel">
      <div className="fp-duel-ring">
        {pair ? (
          <>
            <div className="fp-duel-q">Which of these two? <span className="fp-left">press {steps.length} of about 9</span></div>
            <div className="fp-duel-pair">
              {pair.map((id, i) => (
                <div key={id} style={{ display: "contents" }}>
                  {i === 1 ? <span className="fp-vs">or</span> : null}
                  <G hue={fruit(id).hue} className="fp-duel-card" data-fp-pick={id} role="button" onClick={() => press(id)}>
                    <div className="fp-duel-in"><FruitArt id={id} size={170} /><Lines f={fruit(id)} note /></div>
                  </G>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="fp-duel-done">
            <div className="fp-duel-q">Your order is on the right. Keep the top</div>
            <div className="fp-keepn">
              {[1, 2, 3].map((n) => <button key={n} type="button" className={`fp-mini ${keep === n ? "fp-mini-go" : ""}`} data-fp-keepn={n} onClick={() => { setKeep(n); publish(d, n); }}>{n}</button>)}
            </div>
          </div>
        )}
        <button type="button" className="fp-mini" data-fp-undo onClick={undo} disabled={steps.length < 2}><Undo2 size={14} /> Undo the last press</button>
      </div>
      <div className="fp-ladder">
        <div className="fp-row-label">Your order so far</div>
        {d.ranked.map((id, i) => (
          <div key={id} className={`fp-rung ${!pair && i < keep ? "fp-on" : ""} ${pair?.[1] === id ? "fp-hot" : ""}`} style={hueVar(fruit(id).hue)}>
            <span className="fp-rank">{i + 1}</span><FruitArt id={id} size={34} /> {fruit(id).name}
          </div>
        ))}
        {d.rest.length ? <div className="fp-left">{d.rest.length} still to place</div> : null}
      </div>
    </div>
  );
}

/* 6 · Blend two: a base, one to mix in, and how much of each. */
export function Blend({ answer, setAnswer }: WayProps) {
  const [share, setShare] = useState(30);
  const a = answer.picks[0] ?? "mango", b = answer.picks[1];
  const put = (na: string, nb: string | undefined, t: number) => { setShare(t); setAnswer({ picks: nb && nb !== na ? [na, nb] : [na], text: blend(na, nb, t).text }); };
  const mix = blend(a, b, share);
  const A = fruit(a), B = b ? fruit(b) : null;
  return (
    <div className="fp-blend">
      <Row title="Start from" at={a} attr="a" onPick={(id) => put(id, b === id ? undefined : b, share)} />
      <div className="fp-blend-mid">
        <div className="fp-blend-art">
          <FruitArt id={a} size={210} className="fp-blend-a" />
          {B ? <span style={{ opacity: share / 100, transform: `scale(${0.55 + share / 220})` }} className="fp-blend-b"><FruitArt id={B.id} size={210} /></span> : null}
        </div>
        <div className="fp-blend-words">
          <div className="fp-name">{mix.text}</div>
          <div className="fp-gives">{B && share > 0 && share < 100 ? `${A.gives.split(":")[0]!}, with some of: ${B.gives.split(":")[0]!.toLowerCase()}.` : (share === 100 && B ? B.gives : A.gives)}</div>
          <div className="fp-cost">about {mix.mins} min{B && share > 0 && share < 100 ? " · 5 of them to join the two" : ""}</div>
          <label className="fp-slide" style={{ ["--fa" as string]: A.hue, ["--fb" as string]: (B ?? A).hue }}>
            <span>{A.name}</span>
            <input type="range" min={0} max={100} step={5} value={B ? share : 0} disabled={!B} data-fp-slide onChange={(e) => put(a, b, Number(e.target.value))} />
            <span>{B ? B.name : "pick one below to mix in"}</span>
          </label>
        </div>
      </div>
      <Row title="Mix in" at={b} attr="b" skip={a} onPick={(id) => put(a, b === id ? undefined : id, share || 30)} />
    </div>
  );
}

function Row({ title, at, attr, skip, onPick }: { title: string; at?: string; attr: string; skip?: string; onPick: (id: string) => void }) {
  return (
    <div className="fp-blend-row">
      <div className="fp-row-label">{title}</div>
      {FRUITS.map((f) => (
        <button key={f.id} type="button" disabled={f.id === skip} className={`fp-side-chip ${at === f.id ? "fp-on" : ""}`} style={hueVar(f.hue)} {...{ [`data-fp-${attr}`]: f.id }} onClick={() => onPick(f.id)}>
          <FruitArt id={f.id} size={34} /> {f.name}
        </button>
      ))}
    </div>
  );
}

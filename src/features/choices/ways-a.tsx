"use client";

import { useState, type KeyboardEvent } from "react";
import { FRUITS, costLine, fruit, toggle } from "./logic";
import { FruitArt, G, Lines, Tick, hueVar, type WayProps } from "./parts";

/* 1 · Side by side: every option a column, every fact a row. */
export function Compare({ answer, setAnswer }: WayProps) {
  const [hot, setHot] = useState<string | null>(null);
  const [keptOnly, setKeptOnly] = useState(false);
  const cols = keptOnly && answer.picks.length ? FRUITS.filter((f) => answer.picks.includes(f.id)) : FRUITS;
  const rows: [string, (id: string) => string][] = [
    ["Gives", (id) => fruit(id).gives],
    ["Costs", (id) => costLine(fruit(id))],
    ["Good to know", (id) => fruit(id).note],
  ];
  return (
    <div className="fp-compare" onPointerLeave={() => setHot(null)}>
      <div className="fp-compare-grid" style={{ gridTemplateColumns: `92px repeat(${cols.length}, minmax(0, 1fr))` }}>
        <button type="button" className="fp-mini" data-fp-kept-only onClick={() => setKeptOnly((v) => !v)} disabled={!answer.picks.length}>
          {keptOnly ? "Show all six" : "Kept only"}
        </button>
        {cols.map((f) => {
          const on = answer.picks.includes(f.id);
          return (
            <button key={f.id} type="button" data-fp-pick={f.id} aria-pressed={on} style={hueVar(f.hue)}
              className={`fp-col-head ${on ? "fp-on" : ""} ${hot && hot !== f.id ? "fp-dim" : ""}`}
              onPointerEnter={() => setHot(f.id)} onClick={() => setAnswer({ picks: toggle(answer.picks, f.id) })}>
              <FruitArt id={f.id} size={keptOnly ? 150 : 112} />
              <span className="fp-name">{f.name}</span>
              <span className="fp-keepline"><Tick on={on} /> {on ? "Kept" : "Keep"}</span>
            </button>
          );
        })}
        {rows.map(([label, cell]) => (
          <div key={label} className="fp-compare-row" style={{ display: "contents" }}>
            <div className="fp-row-label">{label}</div>
            {cols.map((f) => (
              <div key={f.id} style={hueVar(f.hue)} onPointerEnter={() => setHot(f.id)}
                className={`fp-cell ${answer.picks.includes(f.id) ? "fp-on" : ""} ${hot === f.id ? "fp-hot" : ""} ${hot && hot !== f.id ? "fp-dim" : ""}`}>
                {cell(f.id)}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/* 2 · Hand of cards: fanned; lift one to read it, push it up to keep it. */
export function Fan({ answer, setAnswer }: WayProps) {
  const [hot, setHot] = useState<number | null>(null);
  const mid = (FRUITS.length - 1) / 2;
  const key = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") setHot((h) => Math.min(FRUITS.length - 1, (h ?? -1) + 1));
    else if (e.key === "ArrowLeft") setHot((h) => Math.max(0, (h ?? FRUITS.length) - 1));
    else if ((e.key === " " || e.key === "Enter") && hot !== null) setAnswer({ picks: toggle(answer.picks, FRUITS[hot]!.id) });
    else return;
    e.preventDefault();
  };
  return (
    <div className="fp-fan" tabIndex={0} onKeyDown={key} onPointerLeave={() => setHot(null)}>
      {FRUITS.map((f, i) => {
        const on = answer.picks.includes(f.id), up = hot === i;
        const turn = (i - mid) * 12;
        return (
          <div key={f.id} className={`fp-fan-card ${up ? "fp-up" : ""}`} data-fp-pick={f.id} role="button" aria-pressed={on}
            style={{ transform: `translateX(-50%) rotate(${up ? turn * 0.55 : turn}deg) translateY(${(on ? -64 : 0) + (up ? -34 : 0)}px) scale(${up ? 1.14 : 1})`, zIndex: up ? 20 : i }}
            onPointerEnter={() => setHot(i)} onClick={() => setAnswer({ picks: toggle(answer.picks, f.id) })}>
            <G hue={f.hue} on={on}>
              <div className="fp-fan-in">
                <div className="fp-fan-top"><FruitArt id={f.id} size={92} /><Tick on={on} /></div>
                <Lines f={f} note={up} small />
              </div>
            </G>
          </div>
        );
      })}
      <div className="fp-hint">← → to move along the hand · Space keeps the lifted card</div>
    </div>
  );
}

/* 3 · Big focus: one option fills the stage, the rest are tiles beside it. */
export function Focus({ answer, setAnswer }: WayProps) {
  const [at, setAt] = useState("apple");
  const f = fruit(at), on = answer.picks.includes(at);
  return (
    <div className="fp-focus">
      <G hue={f.hue} on={on} className="fp-stage">
        <div className="fp-stage-in">
          <FruitArt id={f.id} size={250} className="fp-stage-art" />
          <div className="fp-stage-words">
            <Lines f={f} note />
            <button type="button" className={`fp-big ${on ? "fp-on" : ""}`} style={hueVar(f.hue)} data-fp-keep onClick={() => setAnswer({ picks: toggle(answer.picks, at) })}>
              <Tick on={on} /> {on ? `${f.name} is kept · press to drop` : `Keep ${f.name}`}
            </button>
          </div>
        </div>
      </G>
      <div className="fp-tiles">
        {FRUITS.map((t) => {
          const kept = answer.picks.includes(t.id);
          return (
            <G key={t.id} hue={t.hue} on={kept} className={`fp-tile ${t.id === at ? "fp-at" : ""}`} data-fp-pick={t.id} role="button" aria-pressed={kept}
              onPointerEnter={() => setAt(t.id)} onClick={() => { setAt(t.id); setAnswer({ picks: toggle(answer.picks, t.id) }); }}>
              <div className="fp-tile-in"><FruitArt id={t.id} size={64} /><span className="fp-name">{t.name}</span><Tick on={kept} /></div>
            </G>
          );
        })}
      </div>
    </div>
  );
}

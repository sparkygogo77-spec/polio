"use client";

import { useState, type KeyboardEvent } from "react";
import { FRUITS, boardText, costLine, fruit, names, nextColumn, toggle, type Column } from "./logic";
import { FruitArt, G, Lines, Tick, hueVar, type WayProps } from "./parts";

/* 7 · Sorting board: drag each option into Keep, Maybe or No. */
const HEAD: Record<Column, string> = { new: "To sort", keep: "Keep", maybe: "Maybe", no: "No" };

export function Board({ answer, setAnswer }: WayProps) {
  const [other, setOther] = useState<Record<string, "maybe" | "no">>({});
  const [over, setOver] = useState<Column | null>(null);
  const where = (id: string): Column => (answer.picks.includes(id) ? "keep" : other[id] ?? "new");
  const move = (id: string, to: Column) => {
    const o = { ...other };
    if (to === "maybe" || to === "no") o[id] = to; else delete o[id];
    const keep = to === "keep" ? [...answer.picks.filter((p) => p !== id), id] : answer.picks.filter((p) => p !== id);
    setOther(o);
    setAnswer({ picks: keep, text: boardText(keep, FRUITS.filter((f) => o[f.id] === "maybe").map((f) => f.id)) });
  };
  return (
    <div className="fp-board">
      {(["new", "keep", "maybe", "no"] as Column[]).map((c) => {
        const here = c === "keep" ? answer.picks : FRUITS.filter((f) => where(f.id) === c).map((f) => f.id);
        return (
          <div key={c} className={`fp-lane fp-lane-${c} ${over === c ? "fp-over" : ""}`} data-fp-lane={c}
            onDragOver={(e) => { e.preventDefault(); setOver(c); }} onDragLeave={() => setOver(null)}
            onDrop={(e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData("text/plain"); if (id) move(id, c); }}>
            <div className="fp-lane-head">{HEAD[c]} <span className="fp-left">{here.length}</span></div>
            {here.map((id) => {
              const f = fruit(id);
              return (
                <G key={id} hue={f.hue} on={c === "keep"} className="fp-board-card" draggable data-fp-pick={id} title={f.note}
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", id)} onClick={() => move(id, nextColumn(c))}>
                  <div className="fp-board-in"><FruitArt id={id} size={46} /><Lines f={f} small /></div>
                </G>
              );
            })}
            {!here.length ? <div className="fp-drop">drop here</div> : null}
          </div>
        );
      })}
    </div>
  );
}

/* 8 · Shelf: the options stand in space; take what you want into the basket. */
export function Shelf({ answer, setAnswer }: WayProps) {
  const [hot, setHot] = useState<string | null>(null);
  const shown = hot ? fruit(hot) : null;
  return (
    <div className="fp-shelfway">
      <div className="fp-scene" onPointerLeave={() => setHot(null)}>
        <div className="fp-shelf">
          {[FRUITS.slice(0, 3), FRUITS.slice(3)].map((row, r) => (
            <div key={r} className="fp-plank">
              {row.map((f) => {
                const gone = answer.picks.includes(f.id);
                return (
                  <button key={f.id} type="button" data-fp-pick={f.id} aria-pressed={gone} style={hueVar(f.hue)}
                    className={`fp-stand ${gone ? "fp-gone" : ""} ${hot === f.id ? "fp-hot" : ""}`}
                    onPointerEnter={() => setHot(f.id)} onClick={() => setAnswer({ picks: toggle(answer.picks, f.id) })}>
                    <FruitArt id={f.id} size={120} />
                    <span className="fp-plate">{f.name}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="fp-shelf-side">
        <G hue={shown?.hue} on={Boolean(shown && answer.picks.includes(shown.id))} className="fp-shelf-card">
          <div className="fp-shelf-card-in">{shown ? <Lines f={shown} note /> : <div className="fp-left">Hover a fruit: it comes forward and its plate opens here.</div>}</div>
        </G>
        <div className="fp-basket">
          <div className="fp-row-label">Basket · {answer.picks.length}</div>
          <div className="fp-basket-in">
            {answer.picks.map((id) => (
              <button key={id} type="button" className="fp-in-basket" data-fp-back={id} title="Back on the shelf" onClick={() => setAnswer({ picks: toggle(answer.picks, id) })}>
                <FruitArt id={id} size={58} />
              </button>
            ))}
            {!answer.picks.length ? <span className="fp-left">empty: press a fruit on the shelf</span> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

/* 9 · In the chat: the options sit in the question's own line; the answer is your typing line. */
export function Chat({ answer, setAnswer, sent, send, unsend }: WayProps) {
  const [hot, setHot] = useState<string | null>(null);
  const flip = (id: string) => { if (!sent) setAnswer({ picks: toggle(answer.picks, id) }); };
  const key = (e: KeyboardEvent) => {
    const n = Number(e.key);
    if (n >= 1 && n <= FRUITS.length) flip(FRUITS[n - 1]!.id);
    else if (e.key === "Enter" && answer.picks.length) send();
    else if (e.key === "Backspace" && answer.picks.length) setAnswer({ picks: answer.picks.slice(0, -1) });
  };
  return (
    <div className="fp-chat" tabIndex={0} onKeyDown={key} onPointerLeave={() => setHot(null)}>
      <div className="fp-msg">
        <span className="fp-who">Fruit chat</span>
        <span>Which fruit goes on the home page? Any number.</span>
        <span className="fp-strip">
          {FRUITS.map((f, i) => {
            const on = answer.picks.includes(f.id);
            return (
              <span key={f.id} className="fp-chip-wrap" onPointerEnter={() => setHot(f.id)}>
                <button type="button" className={`fp-chip ${on ? "fp-on" : ""}`} style={hueVar(f.hue)} data-fp-pick={f.id} aria-pressed={on} onClick={() => flip(f.id)}>
                  <kbd>{i + 1}</kbd><FruitArt id={f.id} size={22} /> {f.name} {on ? <Tick on /> : null}
                </button>
                {hot === f.id ? (
                  <G hue={f.hue} on={on} className="fp-pop"><div className="fp-pop-in"><FruitArt id={f.id} size={72} /><div><div className="fp-gives">{f.gives}</div><div className="fp-cost">{costLine(f)}</div><div className="fp-note">{f.note}</div></div></div></G>
                ) : null}
              </span>
            );
          })}
        </span>
      </div>
      {sent ? (
        <div className="fp-msg fp-mine">
          <span className="fp-who">You</span><span>{sent}</span>
          <button type="button" className="fp-mini" data-fp-unsend onClick={unsend}>Take it back</button>
        </div>
      ) : null}
      <div className="fp-term" data-fp-term>
        <span className="fp-prompt">&gt;</span>
        <span>{sent ? "" : names(answer.picks)}</span><span className="fp-caret" />
        {!sent ? <span className="fp-left">{answer.picks.length ? "Enter sends · Backspace drops the last" : "press 1 to 6, or the chips above"}</span> : null}
      </div>
    </div>
  );
}

"use client";
/**
 * 📏 SIZECHART: the apex chart, beside the sizes: who kills whom, as a grid (a row's side of each meeting) and as a
 * ladder. Faint is a guess from sizes, weapons and numbers; solid is J's own pick, which no new size ever changes.
 * Pointing at a cell shows the two side by side at size; pressing it keeps them there to change.
 */
import * as React from "react";
import { CELLS, cellOf, everyone, ladder, pairKey, traitsOf, type Cell } from "./chart";
import { Lineup, type Figure } from "./lineup";
import { setPick, useChart } from "./store";
import { figureAgain } from "./useMobs";
import { CELL, DIM, EDGE, GOLD, INK, SANS, box, key, tap } from "./look";

export function ApexChart({ project, onStand }: { project: string | null; onStand: (a: string, b: string) => void }) {
  const chart = useChart((s) => s.chart), changes = useChart((s) => s.changes);
  const [way, setWay] = React.useState<"grid" | "ladder">("grid");
  const [held, setHeld] = React.useState<[string, string] | null>(null);
  const [over, setOver] = React.useState<[string, string] | null>(null);
  const all = React.useMemo(() => everyone(chart).sort((a, b) => b.dims.h - a.dims.h), [chart]);
  const name = React.useMemo(() => new Map(all.map((m) => [m.id, m.name])), [all]);
  const flipped = React.useMemo(() => new Set(changes.filter((c) => !c.yours).map((c) => pairKey(c.a, c.b))), [changes]);
  const pair = over ?? held;
  const live = pair && name.has(pair[0]) && name.has(pair[1]) ? pair : null;
  const mine = Object.keys(chart.picks).length;
  /* the squares fill the room there is, never smaller than a finger can hit */
  const body = React.useRef<HTMLDivElement>(null), [room, setRoom] = React.useState<[number, number]>([0, 0]);
  React.useEffect(() => { const el = body.current; if (!el) return; const seen = new ResizeObserver(() => setRoom([el.clientWidth, el.clientHeight])); seen.observe(el); return () => seen.disconnect(); }, []);
  const sq = Math.max(17, Math.min(34, Math.floor(Math.min((room[0] - 122) / Math.max(1, all.length), (room[1] - 92) / Math.max(1, all.length))) - 1));
  const told = [...changes].sort((a, b) => Number(a.yours) - Number(b.yours));

  return (
    <section data-sizechart-panel="apex" style={{ ...box, display: "flex", flexDirection: "column", minHeight: 0, minWidth: 0 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, padding: "8px 10px", flex: "none" }}>
        <b style={{ font: `800 14px ${SANS}`, marginRight: 4 }}>Who kills whom</b>
        {(["grid", "ladder"] as const).map((w) => <button type="button" key={w} data-apex-way={w} aria-pressed={way === w} onClick={() => setWay(w)} {...tap} style={key(way === w)}>{w === "grid" ? "Grid" : "Ladder"}</button>)}
        <span style={{ color: DIM, marginLeft: "auto" }} title="Faint letters are guesses from size, weapons and numbers. Solid ones are yours: a new size never changes them">faint: a guess · solid: yours{mine ? ` (${mine})` : ""}</span>
      </div>

      <div ref={body} data-apex-body={way} style={{ flex: 1, minHeight: 190, overflow: "auto", padding: "0 10px 8px" }} onPointerLeave={() => setOver(null)}>
        {way === "grid" ? (
          <table data-apex-grid={all.length} style={{ borderCollapse: "separate", borderSpacing: 1, font: `700 10.5px ${SANS}` }}>
            <thead>
              <tr><th />{all.map((b) => <th key={b.id} scope="col" style={{ height: 74, width: sq, padding: 0, verticalAlign: "bottom", color: live?.[1] === b.id ? GOLD : DIM }}><span style={{ display: "block", width: sq, writingMode: "vertical-rl", transform: "rotate(180deg)", whiteSpace: "nowrap", lineHeight: `${sq}px` }}>{b.name}</span></th>)}</tr>
            </thead>
            <tbody>
              {all.map((a) => (
                <tr key={a.id}>
                  <th scope="row" style={{ textAlign: "right", paddingRight: 6, whiteSpace: "nowrap", color: live?.[0] === a.id ? GOLD : INK }}>{a.name}</th>
                  {all.map((b) => {
                    const c = cellOf(chart, a.id, b.id);
                    if (!c) return <td key={b.id} style={{ background: "rgba(190,200,255,.05)", borderRadius: 3 }} />;
                    const k = CELL[c.is], on = live?.[0] === a.id && live[1] === b.id, you = c.by === "you";
                    return (
                      <td key={b.id} style={{ padding: 0 }}>
                        <button type="button" data-apex-cell={`${a.id}>${b.id}`} data-is={c.is} data-by={c.by} data-flipped={flipped.has(pairKey(a.id, b.id)) || undefined} data-differs={c.now ? "" : undefined} aria-label={`${a.name} ${k.word} ${b.name}`} aria-pressed={held?.[0] === a.id && held[1] === b.id}
                          onPointerEnter={() => setOver([a.id, b.id])} onFocus={() => setOver([a.id, b.id])} onClick={() => { setHeld([a.id, b.id]); setOver(null); }}
                          style={{ display: "block", width: sq, height: sq, boxSizing: "border-box", borderRadius: 3, cursor: "pointer", font: `800 ${sq > 24 ? 12 : 10}px/${sq - 2}px ${SANS}`, padding: 0, color: you ? "#0a0714" : k.colour, background: you ? k.colour : `${k.colour}1f`, border: `1px solid ${on ? "#fff" : flipped.has(pairKey(a.id, b.id)) ? GOLD : "transparent"}`, boxShadow: c.now ? "inset 0 -3px 0 #0a0714" : undefined }}>{k.letter}</button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        ) : <Ladder onPick={(a, b) => setHeld([a, b])} />}
      </div>

      {told.length ? (
        <div data-apex-changes={told.length} style={{ display: "flex", flexWrap: "wrap", gap: 5, alignItems: "center", padding: "6px 10px", borderTop: `1px solid ${EDGE}`, maxHeight: 64, overflowY: "auto", flex: "none" }}>
          <span style={{ color: DIM }}>The new size says:</span>
          {told.slice(0, 12).map((c) => (
            <button type="button" key={c.a + c.b} data-apex-change={`${c.a}>${c.b}`} data-yours={c.yours || undefined} onClick={() => setHeld([c.a, c.b])} {...tap} title={c.yours ? "You picked this one: it stays as you said" : "A guess that changed with the size"}
              style={{ ...key(), height: 22, padding: "0 7px", color: CELL[c.to].colour }}>{name.get(c.a)} {c.to === "depends" ? "or" : CELL[c.to].word} {name.get(c.b)}{c.to === "depends" ? ": either way" : ""}{c.yours ? " (yours stays)" : ""}</button>
          ))}
          {told.length > 12 ? <span style={{ color: DIM }}>and {told.length - 12} more, outlined in the grid</span> : null}
        </div>
      ) : null}

      <PairCard project={project} pair={live} held={!!live && !over} name={name} onStand={onStand} />
    </section>
  );
}

function Ladder({ onPick }: { onPick: (a: string, b: string) => void }) {
  const chart = useChart((s) => s.chart), rungs = React.useMemo(() => ladder(chart), [chart]);
  const ids = new Map(everyone(chart).map((m) => [m.name, m.id]));
  return (
    <ol data-apex-ladder={rungs.length} style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 3 }}>
      {rungs.map((r, i) => (
        <li key={r.score} data-apex-rung={r.score} style={{ display: "grid", gridTemplateColumns: "22px minmax(0, 1fr)", gap: 8, alignItems: "start", borderTop: `2px solid ${EDGE}`, paddingTop: 4 }}>
          <b style={{ color: GOLD, textAlign: "right", font: `800 14px ${SANS}` }}>{i + 1}</b>
          <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
            {r.mobs.map((m) => (
              <div key={m.id} data-apex-on={m.id} style={{ lineHeight: "18px" }}>
                <b style={{ fontSize: 13 }}>{m.name}</b> <span style={{ color: DIM }}>{m.kills.length ? `kills ${m.kills.length} of the ${m.meets} it can meet: ` : `kills none of the ${m.meets} it can meet`}</span>
                {m.kills.map((k, j) => <React.Fragment key={k}>{j ? <span style={{ color: DIM }}>, </span> : null}<button type="button" onClick={() => onPick(m.id, ids.get(k)!)} style={{ border: 0, background: "none", padding: 0, color: CELL.kills.colour, cursor: "pointer", font: `600 12px ${SANS}` }}>{k}</button></React.Fragment>)}
              </div>
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** The two of a cell at size, what is said of them, and J's say. */
function PairCard({ project, pair, held, name, onStand }: { project: string | null; pair: [string, string] | null; held: boolean; name: Map<string, string>; onStand: (a: string, b: string) => void }) {
  const chart = useChart((s) => s.chart);
  const a = pair?.[0] ?? "", b = pair?.[1] ?? "", c = pair ? cellOf(chart, a, b) : null;
  const pick = (is: Cell) => setPick(a, b, { is, why: c?.by === "you" ? c.why : "" });
  const both = !!chart.mobs[a] && !!chart.mobs[b];
  return (
    <div data-apex-pair={pair ? `${a}>${b}` : ""} data-held={held || undefined} style={{ display: "grid", gridTemplateColumns: "minmax(150px, 0.85fr) minmax(0, 1fr)", height: 218, flex: "none", borderTop: `1px solid ${EDGE}` }}>
      <PairPicture project={project} a={a} b={b} />
      <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "8px 10px", minWidth: 0, borderLeft: `1px solid ${EDGE}`, overflowY: "auto" }}>
        {c ? (
          <>
            <div data-apex-says="" style={{ font: `800 14px/18px ${SANS}` }}>{name.get(a)} <span style={{ color: CELL[c.is].colour }}>{CELL[c.is].word}</span> {name.get(b)}</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
              {CELLS.map((x) => <button type="button" key={x} data-apex-set={x} aria-pressed={c.by === "you" && c.is === x} onClick={() => pick(x)} {...tap} style={{ ...key(), height: 25, padding: "0 8px", ...(c.is === x ? c.by === "you" ? { background: CELL[x].colour, color: "#0a0714" } : { border: `1px solid ${CELL[x].colour}`, color: CELL[x].colour } : {}) }}>{x === "depends" ? "Depends" : x[0]!.toUpperCase() + x.slice(1)}</button>)}
            </div>
            <Why key={`${a}>${b}`} text={c.by === "you" ? c.why : ""} hint={c.by === "you" ? "Say why" : `Guess: ${c.why}`} onSay={(why) => setPick(a, b, { is: c.is, why })} />
            {c.now ? <div data-apex-differs="" style={{ color: DIM }}>The sizes now say it {CELL[c.now.is].word === "could go either way with" ? "could go either way" : `${CELL[c.now.is].word} it`}</div> : null}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: "auto" }}>
              {both ? <button type="button" data-apex-stand="" title="Both in the sandbox, side by side at these sizes" onClick={() => onStand(a, b)} {...tap} style={key()}>Stand them in the sandbox</button> : null}
              {c.by === "you" ? <button type="button" data-apex-unpick="" title="Let the sizes decide this one again" onClick={() => setPick(a, b, null)} {...tap} style={key()}>Back to the guess</button> : null}
            </div>
          </>
        ) : <span style={{ color: DIM }}>Point at a square to see the two side by side. Press it to change who wins.</span>}
      </div>
    </div>
  );
}

function Why({ text, hint, onSay }: { text: string; hint: string; onSay: (why: string) => void }) {
  const [v, setV] = React.useState(text), was = React.useRef(text);
  React.useEffect(() => { setV(text); was.current = text; }, [text]);
  const send = () => { const t = v.trim(); if (t !== was.current.trim()) { was.current = t; onSay(t); } };
  return (
    <textarea data-apex-why="" aria-label="Why" rows={2} value={v} placeholder={hint} title={hint} onChange={(e) => setV(e.target.value)} onBlur={send}
      onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.blur(); } else if (e.key === "Escape") { e.stopPropagation(); setV(was.current); } }}
      style={{ width: "100%", boxSizing: "border-box", resize: "none", borderRadius: 7, border: `1px solid ${EDGE}`, background: "#100b1e", color: INK, padding: "5px 7px", font: `500 12px/16px ${SANS}` }} />
  );
}

function PairPicture({ project, a, b }: { project: string | null; a: string; b: string }) {
  const host = React.useRef<HTMLDivElement>(null), cv = React.useRef<HTMLCanvasElement>(null), line = React.useRef<Lineup | null>(null);
  const had = React.useRef(new Map<string, Figure>());
  const chart = useChart((s) => s.chart), [shown, setShown] = React.useState("");
  React.useEffect(() => {
    const el = host.current, c = cv.current;
    if (!el || !c) return;
    let l: Lineup;
    try { l = new Lineup(c); } catch { return; }
    line.current = l;
    const seen = new ResizeObserver(() => { l.size(el.clientWidth, el.clientHeight); l.fit(16); });
    seen.observe(el);
    return () => { seen.disconnect(); l.dispose(); line.current = null; };
  }, []);
  const fa = chart.mobs[a]?.file ?? a, fb = chart.mobs[b]?.file ?? b, ha = chart.mobs[a]?.height, hb = chart.mobs[b]?.height;
  React.useEffect(() => {
    if (!a || !b) { line.current?.set([], true); setShown(""); return; }
    let off = false;
    const get = async (id: string, file: string) => {
      const was = had.current.get(`${id}|${file}`);
      if (was) return was;
      if (!project && chart.mobs[id]) return null;
      const f = await figureAgain(project ?? "", id).catch(() => null);
      if (f) had.current.set(`${id}|${file}`, f);
      return f;
    };
    void Promise.all([get(a, fa), get(b, fb)]).then((two) => {
      const l = line.current;
      if (off || !l) return;
      const list = two.filter((x): x is Figure => !!x);
      for (const f of list) f.k = (chart.mobs[f.id]?.height ?? f.came.h) / f.came.h;
      l.set(list, true); l.fit(16);
      setShown(list.map((f) => f.id).join(">"));
    });
    return () => { off = true; };
  }, [a, b, fa, fb, ha, hb, project]); // eslint-disable-line react-hooks/exhaustive-deps
  const tall = (id: string) => everyone(chart).find((m) => m.id === id)?.dims.h;
  return (
    <div ref={host} data-apex-picture={shown} style={{ position: "relative", minWidth: 0, overflow: "hidden" }}>
      <canvas ref={cv} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }} />
      {a && b ? <span style={{ position: "absolute", left: 8, right: 8, bottom: 6, display: "flex", justifyContent: "space-between", font: `700 11px ${SANS}`, color: DIM }} title={`${traitsOf(a).arm} against ${traitsOf(b).arm}`}><span>{tall(a)} tall</span><span>{tall(b)} tall</span></span> : null}
    </div>
  );
}

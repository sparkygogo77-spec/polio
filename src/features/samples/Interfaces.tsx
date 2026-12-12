"use client";
import * as React from "react";
import doc from "./data/doc.json";
import { DIM, EDGE, Key, MADE, MONO, PIC, Row, SANS, bigPic, copyWord, fill, useCopy } from "./ui";

/* ---------------- code ---------------- */
interface Hunk { id: string; say: string; was: string[]; now: string[] }
const HUNKS: Hunk[] = [
  { id: "lamps", say: "Light the windows after dark", was: ["  const window = \"#2b2a3a\";"], now: ["  const dark = hour < 6 || hour >= 18;", "  const window = dark ? \"#ffc45e\" : \"#2b2a3a\";"] },
  { id: "guard", say: "Put a guard on the roof", was: ["  const roof = [];"], now: ["  const roof = [{ who: \"guard\", facing: \"cave\" }];"] },
  { id: "door", say: "Shut the door at night", was: ["  const door = \"open\";"], now: ["  const door = hour >= 20 ? \"shut\" : \"open\";"] },
];
export function CodeChange() {
  const [keep, setKeep] = React.useState<Record<string, boolean>>({ lamps: true, guard: true, door: true });
  const line = (mark: string, text: string, c: string, i: number) => <div key={mark + i} style={{ background: c, whiteSpace: "pre", padding: "1px 8px" }}><span style={{ display: "inline-block", width: 16 }}>{mark}</span>{text}</div>;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 250px), 1fr))", gap: 14 }}>
      <div style={{ gridColumn: "span 1", minWidth: 0, font: `500 12.5px/1.6 ${MONO}`, overflowX: "auto" }}>
        {line(" ", "function tower(hour) {", "transparent", 0)}
        {HUNKS.map((h) => { const k = keep[h.id]!; return (
          <div key={h.id} data-sample-hunk={h.id} style={{ margin: "6px 0" }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", font: `600 12.5px ${SANS}`, padding: "2px 0 4px" }}><span style={{ marginRight: "auto" }}>{h.say}</span><Key on={k} colour="#7dff8a" onClick={() => setKeep((s) => ({ ...s, [h.id]: true }))}>Keep</Key><Key on={!k} colour="#ff8a8a" onClick={() => setKeep((s) => ({ ...s, [h.id]: false }))}>Drop</Key></div>
            {k ? <>{h.was.map((t, i) => line("-", t, "rgba(255,90,90,.2)", i))}{h.now.map((t, i) => line("+", t, "rgba(90,255,140,.17)", i))}</> : h.was.map((t, i) => line(" ", t, "transparent", i))}
          </div>
        ); })}
        {line(" ", "  return { window, roof, door };", "transparent", 1)}{line(" ", "}", "transparent", 2)}
      </div>
      <svg viewBox="0 0 220 220" role="img" aria-label={`The tower at nine at night: windows ${keep.lamps ? "lit" : "dark"}, ${keep.guard ? "a guard on the roof" : "nobody on the roof"}, door ${keep.door ? "shut" : "open"}`} style={{ width: "100%", maxHeight: 300, borderRadius: 8, background: "linear-gradient(#0a1030,#2a2a5c)" }}>
        <path d="M0 190H220V220H0Z" fill="#8d7c4e" /><path d="M70 60V46H86V60H102V46H118V60H134V46H150V190H70Z" fill="#b29a5d" /><path d="M150 46L166 54V190H150Z" fill="#85713f" />
        {[[86, 84], [122, 84]].map(([x, y]) => <g key={x}>{keep.lamps ? <circle cx={x! + 6} cy={y! + 8} r="22" fill="#ffc45e" opacity=".25" /> : null}<rect x={x} y={y} width="13" height="16" fill={keep.lamps ? "#ffc45e" : "#2b2a3a"} /></g>)}
        {keep.guard ? <g><rect x="104" y="20" width="12" height="12" fill="#c99a74" /><rect x="102" y="32" width="16" height="20" fill="#3f6fb0" /><path d="M122 14V56" stroke="#d8dbe6" strokeWidth="2.5" /></g> : null}
        {keep.door ? <g><rect x="98" y="152" width="24" height="38" fill="#6b4426" /><rect x="116" y="170" width="3" height="4" fill="#ffd98a" /></g> : <g><rect x="98" y="152" width="24" height="38" fill="#1c1a24" /><path d="M98 152L88 158V196L98 190Z" fill="#6b4426" /></g>}
      </svg>
    </div>
  );
}

export function Commands() {
  const [done, copy] = useCopy();
  const all = MADE.commands.join("\n");
  return (<>
    <pre tabIndex={0} style={{ margin: 0, maxHeight: 250, overflow: "auto", font: `500 12.5px/1.6 ${MONO}` }}>{all}</pre>
    <Row><Key colour="#7dff8a" onClick={() => copy("all", all)}>{copyWord(done, "all", `Copy all ${MADE.commands.length - 1}`)}</Key><span style={{ font: `500 12.5px ${SANS}`, color: DIM }}>Written from the picture, not run in the game yet</span></Row>
  </>);
}

/* ---------------- interfaces: samples, so a press here changes only this page ---------------- */
type Job = { id: string; icon: string; name: string; why: string; time: string; state: "next" | "going" | "later" };
const JOBS: Job[] = [
  { id: "guard", icon: "🛡", name: "Guard the middle tower", why: "The spider's line ends there", time: "20 min", state: "next" },
  { id: "roof", icon: "🧱", name: "Thicken the cave roof", why: "Only a few blocks hold the village up", time: "45 min", state: "next" },
  { id: "well", icon: "💧", name: "Dig a second well", why: "All the water is at the far right", time: "1 h", state: "next" },
];
const STATE = { going: { word: "Going", colour: "#6cb8ff" }, next: { word: "Next", colour: "#ffd84d" }, later: { word: "Later", colour: "#b58cff" } };
export function Tasks() {
  const [jobs, setJobs] = React.useState(JOBS);
  const set = (id: string, state: Job["state"]) => setJobs((j) => j.map((x) => (x.id === id ? { ...x, state: x.state === state ? "next" : state } : x)));
  return (<>
    {(["going", "next", "later"] as const).flatMap((s) => jobs.filter((j) => j.state === s)).map((j) => (
      <div key={j.id} data-sample-job={j.id} data-state={j.state} style={{ border: `1px solid ${STATE[j.state].colour}`, borderRadius: 10, padding: "9px 11px", display: "grid", gap: 7, font: `500 13px ${SANS}` }}>
        <div style={{ display: "flex", gap: 9, alignItems: "center" }}><span style={{ fontSize: 20 }} aria-hidden>{j.icon}</span><span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block" }}>{j.name}</b><span style={{ color: DIM }}>{j.why}</span></span><span style={{ textAlign: "right" }}><b style={{ display: "block", color: STATE[j.state].colour }}>{STATE[j.state].word}</b><span style={{ color: DIM }}>{j.time}</span></span></div>
        <Row><Key colour="#6cb8ff" onClick={() => set(j.id, "going")}>{j.state === "going" ? "Stop" : "Start"}</Key><Key colour="#b58cff" onClick={() => set(j.id, "later")}>{j.state === "later" ? "Back to next" : "Later"}</Key><Key colour="#ff8a8a" onClick={() => setJobs((x) => x.filter((y) => y.id !== j.id))}>Drop</Key></Row>
      </div>
    ))}
    {jobs.length < JOBS.length ? <Row><Key onClick={() => setJobs(JOBS)}>Bring them back</Key></Row> : null}
  </>);
}

const ANSWERS = [["roof", "Through the cave roof", "Shortest, and loud"], ["well", "Up the well", "Quiet, and slow"], ["cliff", "Round the open cliff", "Seen from every tower"], ["wait", "It waits for night", "Nobody sees it come"]] as const;
export function Question() {
  const [picks, setPicks] = React.useState<string[]>([]);
  const [sent, setSent] = React.useState(false);
  return (<>
    <h3 style={{ margin: 0, font: `800 19px/1.25 ${SANS}` }}>How does the spider reach the village?</h3>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
      {ANSWERS.map(([id, name, why]) => <Key key={id} on={picks.includes(id)} colour="#ffd84d" onClick={() => { setSent(false); setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])); }} style={{ textAlign: "left", padding: "10px 12px", lineHeight: 1.35 }}><span style={{ display: "block", fontSize: 14 }}>{name}</span><span style={{ fontWeight: 500, color: DIM }}>{why}</span></Key>)}
    </div>
    <Row><Key disabled={!picks.length} on={sent} colour="#7dff8a" onClick={() => setSent(true)}>{sent ? "Answered" : picks.length > 1 ? `Answer with ${picks.length}` : "Answer"}</Key></Row>
  </>);
}

const LOOKS = [["night", "Night"], ["sunset", "Sunset"], ["winter", "Winter"], ["storm", "Sandstorm"]] as const;
export function Round() {
  const [i, setI] = React.useState(0);
  const [pick, setPick] = React.useState("");
  const go = (d: number) => setI((x) => (x + d + LOOKS.length) % LOOKS.length), [id, name] = LOOKS[i]!;
  return (<>
    <div tabIndex={0} aria-label={`Look ${i + 1} of 4: ${name}. Left and right arrows swap`} onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1); else return; e.preventDefault(); }} style={bigPic}>{LOOKS.map(([k]) => <img key={k} src={`/samples/${k}.webp`} alt="" style={{ ...fill, visibility: k === id ? "visible" : "hidden" }} />)}</div>
    <Row><Key onClick={() => go(-1)}>‹</Key>{LOOKS.map(([k, n], j) => <Key key={k} on={j === i} colour="#ffd84d" onClick={() => setI(j)}>{pick === k ? "✓ " : ""}{n}</Key>)}<Key onClick={() => go(1)}>›</Key><Key data-sample-pick={pick} on={pick === id} colour="#7dff8a" onClick={() => setPick((p) => (p === id ? "" : id))} style={{ marginLeft: "auto" }}>{pick === id ? `${name} picked` : `Pick ${name}`}</Key></Row>
  </>);
}

export function Checklist() {
  const [done, setDone] = React.useState<number[]>([0, 1]);
  const n = doc.plan.length;
  return (<>
    <div role="progressbar" aria-valuenow={done.length} aria-valuemax={n} aria-label="Built" style={{ height: 6, borderRadius: 3, background: "rgba(140,160,255,.18)" }}><i style={{ display: "block", height: "100%", borderRadius: 3, width: `${(done.length / n) * 100}%`, background: "#7dff8a", transition: "width .2s" }} /></div>
    {doc.plan.map((t, i) => <label key={t} style={{ display: "flex", gap: 10, alignItems: "center", cursor: "pointer", font: `600 13.5px/1.4 ${SANS}`, minHeight: 28, opacity: done.includes(i) ? 0.7 : 1 }}><input type="checkbox" checked={done.includes(i)} onChange={() => setDone((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} style={{ width: 18, height: 18, accentColor: "#7dff8a" }} /><span style={{ textDecoration: done.includes(i) ? "line-through" : "none" }}>{t}</span></label>)}
  </>);
}

const STEPS = [["think", "Reading the picture: three towers, one cave", 0], ["draw", "Drawing the land in shapes", 2], ["model", "Building it in blocks, one part at a time", 5], ["code", "Writing the page around it", 11], ["check", "Looking at every sample", 19], ["done", "Done: ready for your rating", 22]] as const;
const KINDS = { think: "#b58cff", draw: "#ff9d5c", model: "#ffbf7a", code: "#7dff8a", check: "#6cb8ff", done: "#5ce1d0" };
/** Shows an example of the look: the minutes are made up. */
export function StatusLine() {
  const total = STEPS.reduce((a, s) => a + s[1].length + 14, 0);
  const [at, setAt] = React.useState(total);
  const going = at < total;
  React.useEffect(() => { if (!going) return; const t = setInterval(() => setAt((a) => Math.min(total, a + 2)), 28); return () => clearInterval(t); }, [going, total]);
  let left = at;
  return (<>
    <div style={{ display: "grid", gap: 6, minHeight: 168, alignContent: "start", font: `600 13px/1.5 ${MONO}` }}>
      {STEPS.map(([k, words, min]) => { const n = Math.min(words.length, Math.max(0, left)); left -= words.length + 14; return n > 0 ? <div key={k} style={{ display: "flex", gap: 10, color: KINDS[k] }}><span style={{ flex: 1, minWidth: 0 }}>{words.slice(0, n)}{n < words.length ? "▌" : ""}</span><span style={{ color: DIM }}>{min}m</span></div> : null; })}
    </div>
    <Row><Key disabled={going} onClick={() => setAt(0)}>Play it back</Key><span style={{ font: `500 12.5px ${SANS}`, color: DIM }}>An example: the minutes are made up</span></Row>
  </>);
}

type Pin = { id: number; x: number; y: number; words: string };
export function Pins() {
  const [pins, setPins] = React.useState<Pin[]>([{ id: 1, x: 49, y: 69, words: "The spider is here" }, { id: 2, x: 63, y: 40, words: "Guard this tower first" }]);
  const [open, setOpen] = React.useState(2);
  const box = React.useRef<HTMLDivElement>(null), drag = React.useRef<number | null>(null), n = React.useRef(3);
  const where = (e: React.PointerEvent | React.MouseEvent) => { const b = box.current!.getBoundingClientRect(), c = (v: number) => Math.min(97, Math.max(3, v)); return { x: c(((e.clientX - b.left) / b.width) * 100), y: c(((e.clientY - b.top) / b.height) * 100) }; };
  const now = pins.find((p) => p.id === open);
  return (<>
    <div ref={box} data-sample-pins={pins.length} onClick={(e) => { if ((e.target as HTMLElement).closest("button")) return; const id = n.current++; setPins((p) => [...p, { id, ...where(e), words: "" }]); setOpen(id); }} style={{ ...bigPic, cursor: "crosshair" }}>
      <img src={PIC} alt="The picture" draggable={false} style={fill} />
      {pins.map((p, i) => <button key={p.id} type="button" aria-label={`Pin ${i + 1}: ${p.words || "no words yet"}`}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = p.id; setOpen(p.id); }} onPointerMove={(e) => { if (drag.current === p.id) { const w = where(e); setPins((x) => x.map((y) => (y.id === p.id ? { ...y, ...w } : y))); } }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onFocus={() => setOpen(p.id)}
        style={{ position: "absolute", left: `${p.x}%`, top: `${p.y}%`, transform: "translate(-50%,-50%)", width: 28, height: 28, borderRadius: 14, border: "2px solid #14101c", background: p.id === open ? "#ffd84d" : "#ff8f5c", color: "#14101c", font: `800 13px ${SANS}`, cursor: "grab", touchAction: "none", padding: 0 }}>{i + 1}</button>)}
    </div>
    {now ? <div style={{ display: "flex", gap: 8 }}><input aria-label="The pin's note" placeholder="What about this spot?" value={now.words} maxLength={120} onChange={(e) => setPins((x) => x.map((y) => (y.id === now.id ? { ...y, words: e.target.value } : y)))} style={{ flex: 1, minWidth: 0, background: "transparent", border: `1px solid ${EDGE}`, borderRadius: 8, color: "inherit", padding: "5px 10px", font: `500 13.5px ${SANS}` }} /><Key colour="#ff8a8a" onClick={() => { setPins((x) => x.filter((y) => y.id !== now.id)); setOpen(0); }}>Remove</Key></div> : null}
  </>);
}

/* # sand · = stone to dig · X hard rock · T the tower's foot */
const MAP = ["....T.......", "############", "##X###XX####", "#XX##X##X#X#", "##X#XX#X##X#", "X###X###X###", "#X#######X##"];
const START = { x: 8, y: 6 }, BEST = 12;
const MOVES = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as const;
export function Game() {
  const [me, setMe] = React.useState(START);
  const [dug, setDug] = React.useState<string[]>(["8,6"]);
  const [steps, setSteps] = React.useState(0);
  const won = MAP[me.y]![me.x] === "T";
  const go = (k: keyof typeof MOVES) => {
    if (won) return;
    const x = me.x + MOVES[k][0], y = me.y + MOVES[k][1], c = MAP[y]?.[x];
    if (!c || c === "X") return;
    setMe({ x, y }); setDug((d) => (d.includes(`${x},${y}`) ? d : [...d, `${x},${y}`])); setSteps((s) => s + 1);
  };
  return (<>
    <div data-sample-game={won ? "won" : steps} tabIndex={0} aria-label="Dig the spider up to the tower with the arrow keys" onKeyDown={(e) => { if (e.key in MOVES) { e.preventDefault(); go(e.key as keyof typeof MOVES); } }} style={{ display: "grid", gridTemplateColumns: "repeat(12, minmax(0, 1fr))", borderRadius: 8, overflow: "hidden" }}>
      {MAP.flatMap((r, y) => [...r].map((c, x) => <span key={`${x},${y}`} style={{ aspectRatio: "1", display: "grid", placeItems: "center", fontSize: 18, background: y === 0 ? "#142052" : c === "X" ? "#34323a" : dug.includes(`${x},${y}`) ? "#17131d" : y === 1 ? "#cdb778" : "#77746f", boxShadow: "inset 0 0 0 .5px rgba(0,0,0,.25)" }}>{me.x === x && me.y === y ? "🕷" : c === "T" ? "🏰" : ""}</span>))}
    </div>
    <Row>{([["ArrowLeft", "←", "Left"], ["ArrowUp", "↑", "Up"], ["ArrowDown", "↓", "Down"], ["ArrowRight", "→", "Right"]] as const).map(([k, s, n]) => <Key key={k} aria-label={n} disabled={won} onClick={() => go(k)} style={{ minWidth: 36 }}>{s}</Key>)}<Key onClick={() => { setMe(START); setDug(["8,6"]); setSteps(0); }}>Again</Key><span role="status" style={{ font: `700 12.5px ${SANS}` }}>{won ? (steps <= BEST ? `In! ${steps} steps, the fewest there are` : `In! ${steps} steps. It can be done in ${BEST}`) : `${steps} steps`}</span></Row>
  </>);
}

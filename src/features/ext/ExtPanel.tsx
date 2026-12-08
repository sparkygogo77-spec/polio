"use client";
/**
 * 🛰 EXTPANEL: one outside model's panel, drawn like a coordinator's column in its own colour: what it is doing, step n
 * of N, tokens and cost, its newest frame, its log as a stream with J's own lines in it, and one line to talk to it.
 * Folded under it: a task to give it (a brief, a $ cap, steps, Start) and ⚙ its look and settings.
 */
import * as React from "react";
import { picturesBody, useDraft, usePromptPictures } from "@/features/agents/park/promptPictures";
import {
  clock, frameUrl, KIND_MARK, lookOf, money, postExt, SIZE_W, STATE_COLOUR, STATE_WORDS, stepShare, tokens, useExt, useLooks, waitWords,
  type ExtAgent, type Look,
} from "./extData";

const INK = "#f6f1ff", SOFT = "#d9d0ee", DIM = "#a9b6c8";
const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const chip: React.CSSProperties = { height: 22, padding: "0 8px", borderRadius: 7, fontSize: 11, fontWeight: 800, color: INK, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.28)", cursor: "pointer" };
const field: React.CSSProperties = { width: "100%", boxSizing: "border-box", fontFamily: mono, fontSize: 11.5, color: INK, background: "rgba(0,0,0,.45)", border: "1px solid rgba(255,255,255,.22)", borderRadius: 6, padding: "4px 6px" };

type Stream = { at: string; kind: string; text: string; mine?: boolean };
/** The log and J's lines as one stream, oldest first. */
export function streamOf(a: Pick<ExtAgent, "log" | "inbox">): Stream[] {
  const out: Stream[] = a.log.map((l) => ({ at: l.at, kind: l.kind, text: l.text }));
  for (const m of a.inbox) out.push({ at: m.at, kind: "you", text: m.text, mine: true });
  return out.sort((x, y) => (Date.parse(x.at) || 0) - (Date.parse(y.at) || 0)).slice(-200);
}

export function ExtPanel({ a, width, onBench, onClose, fill }: { a: ExtAgent; width?: number; onBench?: () => void; onClose?: () => void; fill?: boolean }) {
  const looks = useLooks((s) => s.looks);
  const look = lookOf(looks, a);
  const [gear, setGear] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const c = look.colour;
  const share = stepShare(a);
  const waiting = waitWords(a);
  const pic = frameUrl(a);
  const w = width ?? SIZE_W[look.size];
  return (
    <section data-ext-panel={a.agent} data-ext-state={a.state} data-ext-size={look.size} aria-label={`${a.name} panel`}
      className="flex min-h-0 shrink-0 flex-col" style={{ boxSizing: "border-box", width: fill ? "100%" : w, height: fill ? "100%" : undefined, fontFamily: mono, color: INK, border: `1px solid ${c}`, borderRadius: 12, boxShadow: `0 0 14px ${c}66`, background: "rgba(6,3,14,.55)", overflow: "hidden" }}>
      <header className="flex shrink-0 items-center gap-2 px-2.5 py-1.5" style={{ borderBottom: `1px solid ${c}55` }}>
        <span aria-hidden style={{ width: 10, height: 10, borderRadius: 99, background: c, boxShadow: `0 0 8px ${c}` }} />
        <b data-ext-name="" style={{ fontSize: 14, color: "#fff" }}>{a.name}</b>
        <span data-ext-model="" title={a.model || "model not set"} className="min-w-0 truncate" style={{ fontSize: 10.5, color: DIM }}>{a.model || "no model set"}</span>
        <span data-ext-state-word={a.state} className="ml-auto shrink-0 rounded-full px-2" style={{ fontSize: 10.5, fontWeight: 800, color: "#04121c", background: STATE_COLOUR[a.state] }}>{STATE_WORDS[a.state]}</span>
        {a.state === "working" ? <button type="button" data-ext-stop="" style={{ ...chip, background: "#ef4444", borderColor: "#ef4444" }} title={`Stop ${a.name} after its step`} onClick={async () => { const r = await postExt(`/ext/${a.agent}/stop`, {}); setSaid(r.ok ? `${a.name} stops after this step.` : r.says); }}>Stop</button> : null}
        {onBench ? <button type="button" data-ext-bench-open="" style={chip} title="The benchmark: Claude, Ergo and Gemini side by side" onClick={onBench}>Bench</button> : null}
        <button type="button" data-ext-gear="" aria-pressed={gear} style={{ ...chip, padding: "0 6px" }} title="Look and settings" onClick={() => setGear((g) => !g)}>⚙</button>
        {onClose ? <button type="button" data-ext-close="" aria-label={`Close ${a.name}`} style={{ ...chip, padding: "0 6px" }} onClick={onClose}>×</button> : null}
      </header>
      {gear ? <Gear a={a} look={look} /> : null}
      {/* On the stage (fill) the frame and the log stand side by side; in a column they stack. */}
      <div data-ext-body={fill ? "wide" : "column"} className={fill ? "flex min-h-0 flex-1 flex-row gap-1" : "contents"}>
      <div className={fill ? "flex min-h-0 flex-col" : "contents"} style={fill ? { flex: "1.5 1 0", minWidth: 0 } : undefined}>
      {look.show.stats ? (
        <div data-ext-stats="" className="flex shrink-0 flex-col gap-1 px-2.5 py-1.5" style={{ fontSize: 11.5, color: SOFT }}>
          <span data-ext-task="" className="truncate" title={a.task}>{a.task ? <>On <b style={{ color: "#fff" }}>{a.task.replace(/\.md$/, "")}</b></> : "No task yet"}{a.lastMessage ? <span style={{ color: DIM }}> · {a.lastMessage}</span> : null}</span>
          <span className="flex items-center gap-2">
            <span data-ext-step={`${a.step}/${a.steps}`} className="shrink-0">step {a.step}{a.steps ? ` of ${a.steps}` : ""}</span>
            <span aria-hidden className="relative h-1.5 flex-1 overflow-hidden rounded-full" style={{ background: "rgba(255,255,255,.12)" }}>{share !== null ? <span className="absolute inset-y-0 left-0" style={{ width: `${Math.round(share * 100)}%`, background: c }} /> : null}</span>
          </span>
          <span className="flex gap-3">
            <span data-ext-tokens="" title="tokens in · out">{tokens(a.tokensIn)} in · {tokens(a.tokensOut)} out</span>
            <span data-ext-cost="" title="cost so far of its cap" style={{ color: a.capUSD && a.costUSD >= a.capUSD * 0.8 ? "#ffb020" : SOFT }}>{money(a.costUSD)}{a.capUSD ? ` of ${money(a.capUSD)}` : ""}</span>
          </span>
          {waiting ? <span data-ext-waiting="" style={{ color: "#ffb020" }}>{waiting}</span> : null}
        </div>
      ) : null}
      {look.show.frame ? (
        <div data-ext-frame={a.frameV ?? ""} className="relative mx-2.5 shrink-0 overflow-hidden rounded-lg" style={{ aspectRatio: "16 / 10", background: "#000", border: `1px solid ${c}44` }}>
          {pic ? <img src={pic} alt={`${a.name}: newest frame`} draggable={false} className="h-full w-full object-contain" /> : <span className="flex h-full items-center justify-center" style={{ fontSize: 11, color: DIM }}>no frame yet</span>}
        </div>
      ) : null}
      </div>
      <div className={fill ? "flex min-h-0 flex-col" : "contents"} style={fill ? { flex: "1 1 0", minWidth: 280 } : undefined}>
      {look.show.log ? <Log a={a} colour={c} /> : <div className="flex-1" />}
      <SayLine a={a} colour={c} onSaid={setSaid} />
      {said ? <p data-ext-said="" role="status" className="m-0 shrink-0 px-2.5 pb-1" style={{ fontSize: 11, color: SOFT }}>{said}</p> : null}
      {look.show.task ? <TaskBox a={a} colour={c} onSaid={setSaid} /> : null}
      </div>
      </div>
    </section>
  );
}

function Log({ a, colour }: { a: ExtAgent; colour: string }) {
  const lines = streamOf(a);
  const box = React.useRef<HTMLOListElement>(null);
  const stick = React.useRef(true);
  React.useLayoutEffect(() => { const b = box.current; if (b && stick.current) b.scrollTop = b.scrollHeight; }, [lines.length, lines[lines.length - 1]?.text]);
  return (
    <ol ref={box} data-ext-log={lines.length} onScroll={(e) => { const b = e.currentTarget; stick.current = b.scrollHeight - b.scrollTop - b.clientHeight < 24; }}
      className="m-0 mt-1.5 flex min-h-[120px] flex-1 list-none flex-col gap-1 overflow-y-auto px-2.5 py-1" style={{ fontSize: 11.5, lineHeight: 1.4, maxHeight: 520 }}>
      {lines.length ? lines.map((l, i) => (
        <li key={i} data-ext-line={l.kind} className="flex gap-1.5" style={{ color: l.mine ? "#fff" : l.kind === "think" ? DIM : l.kind === "tool" ? SOFT : INK, fontStyle: l.kind === "think" ? "italic" : undefined, ...(l.mine ? { background: `${colour}22`, borderLeft: `2px solid ${colour}`, paddingLeft: 6, borderRadius: 4 } : {}) }}>
          <span aria-hidden className="shrink-0">{l.mine ? "🗣" : KIND_MARK[l.kind as keyof typeof KIND_MARK] ?? "·"}</span>
          <span className="shrink-0 tabular-nums" style={{ color: DIM, fontSize: 10 }}>{clock(l.at)}</span>
          <span className="min-w-0 break-words" style={{ whiteSpace: "pre-wrap" }}>{l.text}</span>
        </li>
      )) : <li style={{ color: DIM }}>Its thinking, tools and messages run here as it works.</li>}
    </ol>
  );
}

/** One line to talk to it, like the coordinator's terminal: a blinking cursor, Enter sends. */
function SayLine({ a, colour, onSaid }: { a: ExtAgent; colour: string; onSaid: (s: string) => void }) {
  const [text, setText] = useDraft(`ext:${a.agent}`);
  /* 🖼 PROMPTPICS3: pictures pasted on the line go with it; the Helper saves them and the runner shows them to the model. */
  const pp = usePromptPictures(text, setText, `ext:${a.agent}`);
  const [busy, setBusy] = React.useState(false);
  const send = async () => {
    const t = text.trim();
    if ((!t && !pp.count) || busy) return;
    setBusy(true);
    const r = await postExt(`/ext/${a.agent}/say`, { text: t, ...(pp.count ? { pictures: picturesBody(pp.pics) } : {}) });
    setBusy(false);
    if (r.ok) { setText(""); pp.clear(); onSaid(a.state === "working" ? `${a.name} reads it before its next step.` : `${a.name} reads it when it next works.`); } else onSaid(r.says);
  };
  return (
    <label data-ext-say={a.agent} className="mx-2.5 my-1.5 flex shrink-0 items-center gap-1.5 rounded-md px-2" style={{ minHeight: 30, background: "rgba(0,0,0,.5)", border: `1px solid ${colour}66`, caretColor: colour }}>
      <span aria-hidden style={{ color: colour, fontWeight: 900 }}>›</span>
      <input data-ext-say-input="" value={text} disabled={busy} placeholder={`say to ${a.name}…`} aria-label={`Say to ${a.name}`} onChange={(e) => setText(e.target.value)} {...pp.field}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void send(); } }}
        className="min-w-0 flex-1 bg-transparent outline-none" style={{ fontFamily: mono, fontSize: 12, color: INK, border: 0 }} />
      {pp.row}
    </label>
  );
}

function TaskBox({ a, colour, onSaid }: { a: ExtAgent; colour: string; onSaid: (s: string) => void }) {
  const briefs = useExt((s) => s.briefs);
  const [pick, setPick] = React.useState("");
  const [typed, setTyped] = useDraft(`ext:${a.agent}:brief`);
  /* 🖼 PROMPTPICS3: pictures pasted on a typed brief go with the task. */
  const pp = usePromptPictures(typed, setTyped, `ext:${a.agent}:brief`);
  const [cap, setCap] = React.useState(String(a.settings.capUSD ?? 2));
  const [steps, setSteps] = React.useState(String(a.settings.steps ?? 40));
  const [busy, setBusy] = React.useState(false);
  const start = async () => {
    setBusy(true);
    const r = await postExt(`/ext/${a.agent}/start`, { ...(typed.trim() ? { brief: typed } : { briefName: pick }), ...(typed.trim() && pp.count ? { pictures: picturesBody(pp.pics) } : {}), capUSD: Number(cap), steps: Number(steps) });
    setBusy(false);
    onSaid(r.ok ? (typeof r.j.says === "string" ? r.j.says : `${a.name} starts on it.`) : r.says);
    if (r.ok) { setTyped(""); pp.clear(); }
  };
  const can = !busy && a.state !== "working" && (!!typed.trim() || !!pick);
  return (
    <details data-ext-taskbox="" className="mx-2.5 mb-2 shrink-0 rounded-md" style={{ border: "1px solid rgba(255,255,255,.18)", fontSize: 11.5 }}>
      <summary className="cursor-pointer px-2 py-1 font-bold" style={{ color: SOFT }}>Give it a task</summary>
      <div className="flex flex-col gap-1.5 px-2 pb-2">
        <select data-ext-brief="" value={pick} onChange={(e) => setPick(e.target.value)} style={field} aria-label="Pick a brief">
          <option value="">{briefs.length ? "pick a brief…" : "no saved briefs: type one"}</option>
          {briefs.map((b) => <option key={b} value={b}>{b.replace(/\.md$/, "")}</option>)}
        </select>
        <textarea data-ext-brief-typed="" value={typed} onChange={(e) => setTyped(e.target.value)} rows={3} placeholder="or type one: what to model, how it should look (paste pictures too)" style={{ ...field, resize: "vertical" }} {...pp.field} />
        {pp.row}
        <span className="flex items-center gap-2">
          <label className="flex items-center gap-1">$ cap <input data-ext-cap="" type="number" min={0.01} max={50} step={0.5} value={cap} onChange={(e) => setCap(e.target.value)} style={{ ...field, width: 64 }} /></label>
          <label className="flex items-center gap-1">steps <input data-ext-steps="" type="number" min={1} max={500} value={steps} onChange={(e) => setSteps(e.target.value)} style={{ ...field, width: 56 }} /></label>
          <button type="button" data-ext-start="" disabled={!can} className="ml-auto" style={{ ...chip, height: 26, color: "#04121c", background: can ? colour : "rgba(255,255,255,.2)", borderColor: colour, opacity: can ? 1 : 0.6 }} onClick={() => void start()}>Start</button>
        </span>
      </div>
    </details>
  );
}

function Gear({ a, look }: { a: ExtAgent; look: Look }) {
  const setLook = useLooks((s) => s.set);
  const [s, setS] = React.useState(a.settings);
  const [said, setSaid] = React.useState("");
  const save = async () => { const r = await postExt(`/ext/${a.agent}/settings`, { ...s }); setSaid(r.ok ? "Saved on your PC." : r.says); };
  const parts: [keyof Look["show"], string][] = [["stats", "Numbers"], ["frame", "Frame"], ["log", "Log"], ["task", "Task"]];
  return (
    <div data-ext-gear-open="" className="flex shrink-0 flex-col gap-1.5 px-2.5 py-2" style={{ fontSize: 11.5, borderBottom: "1px solid rgba(255,255,255,.14)", maxHeight: 360, overflowY: "auto" }}>
      <b style={{ color: "#fff" }}>Look</b>
      <span className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1">colour <input data-ext-colour="" type="color" value={look.colour} onChange={(e) => setLook(a.agent, { colour: e.target.value })} style={{ width: 28, height: 20, border: 0, background: "transparent" }} /></label>
        {(["s", "m", "l"] as const).map((z) => <button key={z} type="button" data-ext-size-pick={z} aria-pressed={look.size === z} style={{ ...chip, background: look.size === z ? look.colour : chip.background, color: look.size === z ? "#04121c" : INK }} onClick={() => setLook(a.agent, { size: z })}>{z.toUpperCase()}</button>)}
      </span>
      <span className="flex flex-wrap gap-1.5">
        {parts.map(([k, w]) => <button key={k} type="button" data-ext-part={k} aria-pressed={look.show[k]} style={{ ...chip, opacity: look.show[k] ? 1 : 0.5 }} onClick={() => setLook(a.agent, { show: { ...look.show, [k]: !look.show[k] } })}>{look.show[k] ? "✓ " : ""}{w}</button>)}
      </span>
      <b className="mt-1" style={{ color: "#fff" }}>Model <span data-ext-key={a.keySet ? "set" : "unset"} className="ml-1 rounded-full px-2" style={{ fontSize: 10.5, color: "#04121c", background: a.keySet ? "#3ef08a" : "#ffb020" }}>{a.keySet ? "key set" : "key not set"}</span></b>
      <label>model id <input data-ext-set-model="" value={s.model} placeholder={a.model || "the runner's default"} onChange={(e) => setS({ ...s, model: e.target.value })} style={field} /></label>
      <span className="flex gap-2">
        <label className="flex-1">region <input data-ext-set-region="" value={s.region} placeholder="us-east-2" onChange={(e) => setS({ ...s, region: e.target.value })} style={field} /></label>
        <label style={{ width: 70 }}>$ cap <input data-ext-set-cap="" type="number" value={s.capUSD ?? ""} onChange={(e) => setS({ ...s, capUSD: e.target.value === "" ? null : Number(e.target.value) })} style={field} /></label>
        <label style={{ width: 60 }}>steps <input data-ext-set-steps="" type="number" value={s.steps ?? ""} onChange={(e) => setS({ ...s, steps: e.target.value === "" ? null : Number(e.target.value) })} style={field} /></label>
      </span>
      <label>system prompt <textarea data-ext-set-prompt="" rows={3} value={s.systemPrompt} onChange={(e) => setS({ ...s, systemPrompt: e.target.value })} style={{ ...field, resize: "vertical" }} /></label>
      <span className="flex items-center gap-2"><button type="button" data-ext-set-save="" style={{ ...chip, height: 26, color: "#04121c", background: look.colour, borderColor: look.colour }} onClick={() => void save()}>Save</button>{said ? <span data-ext-set-said="" style={{ color: SOFT }}>{said}</span> : null}</span>
    </div>
  );
}

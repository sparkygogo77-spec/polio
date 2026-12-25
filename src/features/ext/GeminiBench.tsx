"use client";
/**
 * 🔌 GEMINIDOOR bench (J, 9 Dec: "i will want to test it for a bunch of our uses, image gen blender modelling and
 * texturing of everything retried"): our real jobs (TEXTUREPASS's textures, GENIMG25's kind of picture, the Blender
 * benchmark's briefs) rerun through one Gemini model, each row "before" beside "Gemini" with time and cost.
 * The practice model needs no key and spends nothing. A real run over $1 asks for a second press (J's yes).
 * Through the Helper's /ext/door/bench (helper/server/geminiBench.ts).
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../agents/context";
import { pollHelper } from "../agents/since";
import { picUrl } from "./extData";

const INK = "#f6f1ff", SOFT = "#d9d0ee", DIM = "#a9b6c8", TEAL = "#22d3ee";
const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const chip: React.CSSProperties = { height: 24, padding: "0 9px", borderRadius: 7, fontSize: 11.5, fontWeight: 800, color: INK, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.28)", cursor: "pointer", whiteSpace: "nowrap" };
const field: React.CSSProperties = { boxSizing: "border-box", fontFamily: mono, fontSize: 12, color: INK, background: "rgba(0,0,0,.45)", border: "1px solid rgba(255,255,255,.22)", borderRadius: 6, padding: "3px 6px" };

export const PRACTICE = "practice";
type Kind = "image" | "texture" | "modelling";
type Job = { id: string; kind: Kind; title: string; prompt: string; from: string; before: { model: string; seconds: number | null; costUSD: number | null; picture: string | null; note: string } };
type Cell = { state: "done" | "failed" | "running"; seconds: number | null; costUSD: number | null; picture: string | null; text: string; error: string };
type Run = { id: string; at: string; model: string; practice: boolean; estimateUSD: number; rows: { job: Job; now: Cell }[] };

const KIND_WORD: Record<Kind, string> = { image: "🖼 picture", texture: "🎨 texture", modelling: "🧊 Blender model" };
export const cost = (n: number | null | undefined) => (n === null || n === undefined ? "–" : n === 0 ? "$0" : n < 0.01 ? "<$0.01" : `$${n.toFixed(n < 1 ? 3 : 2)}`);
export const time = (n: number | null | undefined) => (n === null || n === undefined ? "–" : n >= 60 ? `${Math.floor(n / 60)}m ${String(Math.round(n % 60)).padStart(2, "0")}s` : `${n.toFixed(n < 10 ? 1 : 0)}s`);

async function call(body?: Record<string, unknown>, page?: AbortSignal) {
  const stop = new AbortController();
  const t = setTimeout(() => stop.abort(), body ? 15 * 60_000 : 15_000);
  try {
    const r = await fetch(`${HELPER_ORIGIN}/ext/door/bench`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal } : { cache: "no-store", signal: page ? AbortSignal.any([page, stop.signal]) : stop.signal });
    return ((await r.json().catch(() => null)) ?? { ok: false, error: `the Helper answered ${r.status}` }) as Record<string, unknown> & { ok?: boolean; error?: string };
  } catch { return { ok: false, error: "the Polio Helper isn't answering on this PC" }; } finally { clearTimeout(t); }
}

function Side({ title, model, seconds, costUSD, picture, words, bad }: { title: string; model: string; seconds: number | null; costUSD: number | null; picture: string | null; words: string; bad?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="truncate" style={{ fontSize: 10.5, color: DIM }}><b style={{ color: SOFT }}>{title}</b> {model} · {time(seconds)} · {cost(costUSD)}</span>
      {picture ? <img src={picUrl(picture)} alt={`${title}: ${model}`} className="w-full rounded" style={{ aspectRatio: "1 / 1", objectFit: "contain", background: "#000", maxHeight: 180 }} /> : null}
      {words ? <span style={{ fontSize: 11, color: bad ? "#ffb020" : SOFT, overflowWrap: "anywhere" }}>{words}</span> : null}
    </div>
  );
}

export function GeminiBench({ models, keySet }: { models: { model: string; name: string }[]; keySet: boolean }) {
  const [jobs, setJobs] = React.useState<Job[]>([]);
  const [runs, setRuns] = React.useState<Run[]>([]);
  const [off, setOff] = React.useState<string[]>([]);
  const [model, setModel] = React.useState(PRACTICE);
  const [said, setSaid] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [askYes, setAskYes] = React.useState(false);
  const aliveRef = React.useRef(true);
  /** A run is out: `busy` greys the button only after the next draw, and a second press before that would pay twice. */
  const runningRef = React.useRef(false);
  /** When the price came up: the button turns into the yes in the same place, so a double press must not be that yes. */
  const askedAtRef = React.useRef(0);
  React.useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; }; }, []);
  const read = React.useCallback(async (page?: AbortSignal) => {
    const j = await call(undefined, page);
    if (page?.aborted || !aliveRef.current) return j;
    if (j.ok) { setJobs((j.jobs as Job[]) ?? []); setRuns((j.runs as Run[]) ?? []); }
    return j;
  }, []);
  React.useEffect(() => { const ac = new AbortController(); void read(ac.signal); return () => ac.abort(); }, [read]);
  const live = busy || runs[0]?.rows.some((r) => r.now.state === "running");
  React.useEffect(() => { if (!live) return; return pollHelper(async (signal) => !!(await read(signal)).ok, { every: 3000, max: 15_000, wait: 20_000 }); }, [live, read]);
  const picked = jobs.filter((j) => !off.includes(j.id));
  const run = async () => {
    if (runningRef.current || (askYes && performance.now() - askedAtRef.current < 800)) return;
    runningRef.current = true;
    setBusy(true); setSaid(model === PRACTICE ? "Practice run: nothing is spent…" : "Running… each row fills in as it finishes.");
    let j: Awaited<ReturnType<typeof call>>;
    try { j = await call({ model, jobs: picked.map((x) => x.id), ...(askYes ? { yes: true } : {}) }); }
    finally { runningRef.current = false; if (aliveRef.current) setBusy(false); }
    if (!aliveRef.current) return;
    if (j.needsYes) { askedAtRef.current = performance.now(); setAskYes(true); setSaid(String(j.says)); return; }
    setAskYes(false);
    setSaid(j.ok ? "" : `Not run: ${j.error}.`);
    void read();
  };
  const last = runs[0];
  return (
    <div data-door-bench={jobs.length} className="flex shrink-0 flex-col gap-1.5">
      <b style={{ fontSize: 12.5, color: "#fff" }}>Rerun our jobs</b>
      <span style={{ fontSize: 10.5, color: DIM }}>Our real picture, texture and Blender jobs through one model, each beside what we used before. Practice needs no key and costs nothing; a real run over $1 asks you first.</span>
      <span className="flex flex-wrap items-center gap-2">
        <select data-door-bench-model="" value={model} onChange={(e) => { setModel(e.target.value); setAskYes(false); }} aria-label="Model for the rerun" style={{ ...field, maxWidth: 280 }}>
          <option value={PRACTICE}>practice (no key, no cost)</option>
          {keySet ? models.map((m) => <option key={m.model} value={m.model}>{m.name}</option>) : null}
        </select>
        <button type="button" data-door-bench-run="" disabled={busy || !picked.length} style={{ ...chip, color: "#04121c", background: askYes ? "#ffb020" : TEAL, borderColor: askYes ? "#ffb020" : TEAL, opacity: busy || !picked.length ? 0.55 : 1 }} onClick={() => void run()}>{busy ? "Running…" : askYes ? "Yes, run it" : `Run ${picked.length} job${picked.length === 1 ? "" : "s"}`}</button>
      </span>
      {said ? <span data-door-bench-said="" role="status" style={{ fontSize: 11.5, color: askYes ? "#ffb020" : SOFT }}>{said}</span> : null}
      <span className="flex flex-wrap gap-1.5">
        {jobs.map((j) => { const on = !off.includes(j.id); return (
          <button key={j.id} type="button" data-door-bench-job={j.id} aria-pressed={on} title={j.prompt} style={{ ...chip, height: 22, fontWeight: 700, opacity: on ? 1 : 0.45 }} onClick={() => { setOff((o) => (on ? [...o, j.id] : o.filter((x) => x !== j.id))); setAskYes(false); }}>
            {on ? "✓ " : ""}{KIND_WORD[j.kind]} · {j.title}
          </button>
        ); })}
      </span>
      {last ? (
        <div data-door-bench-run-id={last.id} className="flex flex-col gap-1.5">
          <span style={{ fontSize: 10.5, color: DIM }}>Last run: {last.practice ? "practice" : last.model} · {new Date(last.at).toLocaleString()} · total {cost(last.rows.reduce((s, r) => s + (r.now.costUSD ?? 0), 0))} now vs {cost(last.rows.reduce((s, r) => s + (r.job.before.costUSD ?? 0), 0))} before</span>
          {last.rows.map((r) => (
            <article key={r.job.id} data-door-bench-row={r.job.id} data-door-bench-state={r.now.state} className="grid gap-2 rounded-md p-2" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", background: "rgba(0,0,0,.35)", border: "1px solid rgba(255,255,255,.14)" }}>
              <span className="col-span-2 truncate" style={{ fontSize: 11.5, color: "#fff" }} title={r.job.prompt}>{KIND_WORD[r.job.kind]} · <b>{r.job.title}</b> <span style={{ color: DIM }}>from {r.job.from}</span></span>
              <Side title="Before" model={r.job.before.model} seconds={r.job.before.seconds} costUSD={r.job.before.costUSD} picture={r.job.before.picture} words={r.job.before.note} />
              <Side title={last.practice ? "Practice" : "Gemini"} model={last.practice ? "practice" : last.model} seconds={r.now.seconds} costUSD={r.now.costUSD} picture={r.now.picture}
                words={r.now.state === "running" ? r.now.text || "running…" : r.now.error || r.now.text} bad={r.now.state === "failed"} />
            </article>
          ))}
        </div>
      ) : null}
    </div>
  );
}

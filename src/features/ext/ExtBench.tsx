"use client";
/**
 * 🛰 EXTPANEL: the benchmark side by side (Claude, Ergo, Gemini on one brief): time, cost, steps, faces, errors, and
 * each one's takes as tiles J judges with his verdict buttons. A press goes to the coordinator as a pick on the
 * benchmark's round (the Helper's /lanes/press, the same door every round's pick uses). His verdict counts, not ours.
 */
import * as React from "react";
import { HELPER_ORIGIN } from "../agents/context";
import { pollHelper } from "../agents/since";
import { money, picUrl, readBench, secs, useExt, type BenchRow } from "./extData";

const INK = "#f6f1ff", SOFT = "#d9d0ee", DIM = "#a9b6c8";
const mono = "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace";
const COLOUR: Record<string, string> = { claude: "#d97757", ergo: "#ff9900", gemini: "#4f8bff" };
const VERDICTS = [["Keep", "#3ef08a"], ["Retry", "#ffb020"], ["Clarify", "#7cc8ff"]] as const;

/** How long a verdict waits on the Helper before it gives up. */
const PRESS_TIMEOUT_MS = 10_000;

/** The best in each measure gets the colour: least time, cost, steps and errors. */
export function bestOf(rows: BenchRow[], k: "seconds" | "costUSD" | "steps" | "errors"): string | null {
  const have = rows.filter((r) => typeof r[k] === "number");
  if (have.length < 2) return null;
  return have.reduce((a, b) => ((b[k] as number) < (a[k] as number) ? b : a)).agent;
}

export function ExtBench({ onClose }: { onClose?: () => void }) {
  const bench = useExt((s) => s.bench);
  const [picked, setPicked] = React.useState<Record<string, string>>({});
  const [said, setSaid] = React.useState("");
  React.useEffect(() => pollHelper((signal) => readBench(HELPER_ORIGIN, signal), { every: 15_000 }), []);
  const aliveRef = React.useRef(true);
  const inFlightRef = React.useRef<Set<string>>(new Set());
  React.useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; }; }, []);
  const rows = bench?.rows ?? [];
  const verdict = async (r: BenchRow, v: string) => {
    if (inFlightRef.current.has(r.agent)) return;
    let option = `${r.name}: ${v}`;
    if (v === "Clarify") { const line = window.prompt(`What should ${r.name} change?`); if (!line?.trim()) return; option = `${r.name}: Clarify — ${line.trim()}`; }
    inFlightRef.current.add(r.agent);
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), PRESS_TIMEOUT_MS);
    try {
      const res = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "choose", target: bench?.round ?? "extbench-1", option }), cache: "no-store", signal: ac.signal });
      // A stall while the answer is still arriving is a timeout too, not an empty answer.
      const j = await res.json().catch((e) => { if (ac.signal.aborted) throw e; return null; });
      if (!aliveRef.current) return;
      if (res.ok && j?.ok) { setPicked((p) => ({ ...p, [r.agent]: v })); setSaid(`Sent: ${option}`); } else setSaid(`Not sent: ${j?.error ?? `the Helper answered ${res.status}`}.`);
    } catch {
      if (aliveRef.current) setSaid(ac.signal.aborted ? "Not confirmed: the Polio Helper took over 10 seconds to answer." : "Not sent: the Polio Helper isn't answering on this PC.");
    } finally {
      clearTimeout(timer);
      inFlightRef.current.delete(r.agent);
    }
  };
  const cell = (r: BenchRow, k: "seconds" | "costUSD" | "steps" | "faces" | "errors", text: string) => {
    const best = k !== "faces" && bestOf(rows, k) === r.agent;
    return <td data-ext-bench-cell={k} style={{ padding: "3px 10px", color: best ? "#3ef08a" : INK, fontWeight: best ? 800 : 500, textAlign: "right" }}>{text}</td>;
  };
  return (
    <section data-ext-bench={rows.length} aria-label="Benchmark" className="flex h-full min-h-0 flex-col gap-3 overflow-auto p-3" style={{ fontFamily: mono, color: INK, fontSize: 12 }}>
      <header className="flex items-center gap-2">
        <b style={{ fontSize: 14, color: "#fff" }}>Benchmark</b>
        {bench?.task ? <span style={{ color: DIM }}>· {bench.task.replace(/\.md$/, "")}</span> : null}
        {onClose ? <button type="button" data-ext-bench-close="" className="ml-auto rounded-md px-2" style={{ color: INK, background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.28)" }} onClick={onClose}>◂ Back</button> : null}
      </header>
      {!rows.length ? <p data-ext-bench-empty="" className="m-0" style={{ color: SOFT }}>{bench ? "No benchmark run yet. When one has run, Claude, Ergo and Gemini show here side by side." : "Asking the Polio Helper…"}</p> : (
        <>
          <table data-ext-bench-table="" style={{ borderCollapse: "collapse", width: "max-content" }}>
            <thead><tr style={{ color: DIM }}>{["", "time", "cost", "steps", "faces", "errors"].map((h) => <th key={h} style={{ padding: "3px 10px", textAlign: h ? "right" : "left", fontWeight: 600 }}>{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.agent} data-ext-bench-row={r.agent} style={{ borderTop: "1px solid rgba(255,255,255,.1)" }}>
                  <td style={{ padding: "3px 10px" }}><span aria-hidden style={{ display: "inline-block", width: 8, height: 8, borderRadius: 99, background: COLOUR[r.agent] ?? "#22d3ee", marginRight: 6 }} /><b>{r.name}</b>{r.model ? <span style={{ color: DIM, fontSize: 10.5 }}> {r.model}</span> : null}</td>
                  {cell(r, "seconds", secs(r.seconds))}{cell(r, "costUSD", money(r.costUSD))}{cell(r, "steps", r.steps === null ? "–" : String(r.steps))}{cell(r, "faces", r.faces === null ? "–" : r.faces.toLocaleString())}{cell(r, "errors", r.errors === null ? "–" : String(r.errors))}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(3, rows.length)}, minmax(220px, 1fr))` }}>
            {rows.map((r) => {
              const c = COLOUR[r.agent] ?? "#22d3ee", pic = r.pictures[r.pictures.length - 1];
              return (
                <figure key={r.agent} data-ext-bench-take={r.agent} className="m-0 flex flex-col overflow-hidden rounded-xl" style={{ border: `1px solid ${c}`, boxShadow: `0 0 12px ${c}55` }}>
                  <div className="relative w-full" style={{ aspectRatio: "4 / 3", background: "#000" }}>
                    {pic ? <img src={picUrl(pic)} alt={`${r.name}'s take`} draggable={false} className="h-full w-full object-contain" /> : <span className="flex h-full items-center justify-center" style={{ color: DIM, fontSize: 11 }}>{r.error || "no picture"}</span>}
                  </div>
                  <figcaption className="flex items-center gap-1.5 px-2 py-1.5">
                    <b style={{ color: c }}>{r.name}</b>
                    <span className="ml-auto flex gap-1">
                      {VERDICTS.map(([v, vc]) => (
                        <button key={v} type="button" data-ext-verdict={`${r.agent}:${v}`} aria-pressed={picked[r.agent] === v} className="rounded-md px-2" style={{ height: 24, fontSize: 11, fontWeight: 800, color: picked[r.agent] === v ? "#04121c" : INK, background: picked[r.agent] === v ? vc : "rgba(255,255,255,.12)", border: `1px solid ${vc}` }} onClick={() => void verdict(r, v)}>{v}</button>
                      ))}
                    </span>
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </>
      )}
      {said ? <p data-ext-bench-said="" role="status" className="m-0" style={{ color: SOFT }}>{said}</p> : null}
    </section>
  );
}

"use client";
/** 🧪 MODELPIPE: the New model button (in a sandbox) and the cards of new models: round steps and the queue checklist. */
import * as React from "react";
import { BookOpen, Plus, Boxes } from "lucide-react";
import type { ModelStage } from "@/features/models/viewer";
import { useFloat } from "@/features/research/float";
import { useResearchDoc } from "@/features/research/live";
import { reportIdOf, roundPress, rounds, type NewModel, type State } from "./pipe";
import { press } from "./send";
import { keepModel, useNewModels } from "./store";

const NewOverlay = React.lazy(() => import("./NewOverlay").then((m) => ({ default: m.NewOverlay })));
const TINT: Record<State, string> = { waiting: "#ffb24d", researching: "#4fb6ff", done: "#5dffa8" };

const Step = ({ n, name, state }: { n: number; name: string; state: State }) => (
  <span data-round={n} data-state={state} style={{ color: TINT[state], fontWeight: 700 }}>{name}: {state}</span>
);

function Card({ m }: { m: NewModel }) {
  const report = reportIdOf(m.id);
  const { doc } = useResearchDoc(report);
  const r = rounds(doc, m.round2At);
  const [said, setSaid] = React.useState("");
  const deeper = async () => {
    const failed = await press(roundPress(m, 2));
    if (failed) setSaid(failed); else keepModel({ ...m, round2At: new Date().toISOString() });
  };
  const btn: React.CSSProperties = { padding: "2px 8px", borderRadius: 5, fontSize: 11, fontWeight: 700, color: "#fff", border: "1px solid rgba(255,255,255,.22)", background: "rgba(255,255,255,.08)" };
  return (
    <div data-new-model={m.id} style={{ display: "grid", gap: 4, padding: 8, borderRadius: 8, border: "1px solid rgba(160,140,255,.35)" }}>
      <b style={{ fontSize: 12.5 }}>{m.words}</b>
      <span style={{ fontSize: 11, color: "#a99fc4" }}>{m.w} × {m.h} blocks{m.realism ? " · realism" : ""}</span>
      <Step n={1} name="Research" state={r.one} />
      {r.two ? <Step n={2} name="In depth" state={r.two} /> : null}
      {r.queue.length ? (
        <ul data-queue="" style={{ margin: 0, padding: 0, listStyle: "none" }}>
          {r.queue.map((q) => <li key={q}>☐ {q}</li>)}
        </ul>
      ) : null}
      {r.one === "done" && r.extras.length ? <details><summary>Extras you can ask for ({r.extras.length})</summary>{r.extras.map((x) => <div key={x}>{x}</div>)}</details> : null}
      <span style={{ display: "flex", gap: 6 }}>
        {doc ? <button type="button" data-research-link={report} style={btn} onClick={() => useFloat.setState({ path: `/research/${report}` })}><BookOpen style={{ width: 11, height: 11, display: "inline" }} /> Research</button> : null}
        {r.one === "done" && !r.two ? <button type="button" data-round2="" style={btn} onClick={() => void deeper()}>In-depth round</button> : null}
      </span>
      {said ? <span role="status">{said}</span> : null}
    </div>
  );
}

export function NewModels({ stage, style }: { stage: () => ModelStage | null; style?: React.CSSProperties }) {
  const [drawing, setDrawing] = React.useState<ModelStage | null>(null);
  const [open, setOpen] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const list = useNewModels((s) => s.list);
  const [sandbox, setSandbox] = React.useState(false);
  React.useEffect(() => {
    const read = () => setSandbox(!!stage()?.sandboxed);
    read();
    const t = setInterval(read, 800);
    return () => clearInterval(t);
  }, [stage]);
  if (!sandbox) return null;
  return (
    <>
      <button type="button" data-new-model-start="" title="New model: draw its size or shape over this view" className="tactile inline-flex items-center gap-1" style={style}
        onClick={() => { setSaid(""); setOpen(false); setDrawing(stage()); }}><Plus style={{ width: 12, height: 12 }} />New model</button>
      {list.length ? (
        <button type="button" data-new-models={list.length} aria-expanded={open} title="Your new models and how far their research is" className="tactile inline-flex items-center gap-1" style={style}
          onClick={() => setOpen((o) => !o)}><Boxes style={{ width: 12, height: 12 }} />{list.length}</button>
      ) : null}
      {open ? (
        <div data-new-model-list="" style={{ position: "absolute", bottom: "calc(100% + 6px)", left: 0, width: 300, maxHeight: 340, overflow: "auto", display: "grid", gap: 6, padding: 8, borderRadius: 10, zIndex: 20, fontSize: 11.5, color: "#f6f1ff", background: "rgba(10,6,20,.94)", border: "1px solid rgba(160,140,255,.5)" }}>
          {list.map((m) => <Card key={m.id} m={m} />)}
        </div>
      ) : null}
      {said ? <span role="status" data-new-model-said="" style={{ fontSize: 11, color: "#5dffa8", whiteSpace: "nowrap" }}>{said}</span> : null}
      {drawing ? <React.Suspense fallback={null}><NewOverlay stage={drawing} onClose={(s) => { setDrawing(null); setSaid(s ?? ""); }} /></React.Suspense> : null}
    </>
  );
}

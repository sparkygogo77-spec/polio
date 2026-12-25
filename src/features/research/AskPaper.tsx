"use client";
import { useEffect, useRef, useState } from "react";
import { DRAFT_PREFIX, useDraft } from "@/features/agents/park/promptPictures";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { pressFor, readPicture, picSrc, type LinePic } from "@/features/agents/park/park";
import { ASKS_KEY, DRAFT_KEY, askId, askWords, readAsks, stateOfAsk, type Ask, type AskKind } from "./asks";
import type { ResearchRow } from "./disk";
import { fetchDoc } from "./live";

/** How long a send waits for the Helper before giving up. */
const SEND_MS = 10_000;
const PICS = "research:pics";
const LANDED = "polio:research-ask-landed";
/** The Helper took an ask after he left this page: it joins his list and its draft goes, as if he had stayed. A page opened again since is told. */
function landedAway(ask: Ask) {
  let cleared = false;
  try {
    localStorage.setItem(ASKS_KEY, JSON.stringify([ask, ...readAsks(localStorage.getItem(ASKS_KEY))]));
    cleared = localStorage.getItem(DRAFT_KEY) === ask.text;
    if (cleared) { localStorage.removeItem(DRAFT_KEY); localStorage.removeItem(DRAFT_PREFIX + PICS); }
  } catch { /* nothing can be kept here */ }
  window.dispatchEvent(new CustomEvent(LANDED, { detail: cleared }));
}
type Answer = { id: string; kind: string; status: string };
const COLOURS = { "not sent": "#ff8a7a", waiting: "#ffcf6a", "being written": "#7ac8ff", done: "#7be0a0" };
const field: React.CSSProperties = { background: "rgba(8,6,20,.55)", border: "1px solid var(--border)", borderRadius: 8, padding: "6px 10px", color: "var(--fg)", font: "inherit" };

/** Which report answers each ask: only reports touched since the oldest open ask are read. */
function useAnswers(asks: Ask[], rows: ResearchRow[]): Record<string, Answer> {
  const [found, setFound] = useState<Record<string, Answer>>({});
  useEffect(() => {
    if (!asks.length) return;
    let live = true;
    const since = Math.min(...asks.map((a) => a.at));
    void (async () => {
      const next: Record<string, Answer> = {};
      /* 🧺 SWEEPUP (NEONRESEARCH): the reports are read together, not one after another. */
      const docs = await Promise.all(rows.filter((x) => x.updatedAt >= since).slice(0, 20).map((r) => fetchDoc(r.id)));
      for (const d of docs) if (d?.ask) next[d.ask] = { id: d.id, kind: d.kind, status: d.status };
      if (live) setFound(next);
    })();
    return () => { live = false; };
  }, [asks, rows]);
  return found;
}

export function AskPaper({ rows }: { rows: ResearchRow[] }) {
  const [text, setText] = useState("");
  const [kind, setKind] = useState<AskKind>("paper");
  const [base, setBase] = useState("");
  const [pics, setPics] = useDraft<LinePic[]>(PICS, []);
  const [asks, setAsks] = useState<Ask[]>([]);
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);
  const answers = useAnswers(asks, rows);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    /* A send already out still goes when he leaves: `landedAway` keeps what came of it. */
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => {
    const landed = (e: Event) => {
      try { setAsks(readAsks(localStorage.getItem(ASKS_KEY))); } catch { /* nothing kept */ }
      if ((e as CustomEvent<boolean>).detail) { setText(""); setPics([]); }
    };
    window.addEventListener(LANDED, landed);
    return () => window.removeEventListener(LANDED, landed);
  }, [setPics]);
  useEffect(() => {
    try { setAsks(readAsks(localStorage.getItem(ASKS_KEY))); setText(localStorage.getItem(DRAFT_KEY) ?? ""); } catch { /* nothing kept */ }
  }, []);
  /* The draft is kept as he types, so closing the tab loses nothing. */
  const write = (v: string) => { setText(v); setSaid(""); try { localStorage.setItem(DRAFT_KEY, v); } catch { /* this visit only */ } };
  /* 🧺 SWEEPUP (NEONRESEARCH): built from the asks as they are now, not as they were when Send was pressed. */
  const keep = (next: Ask[] | ((was: Ask[]) => Ask[])) => setAsks((was) => {
    const v = typeof next === "function" ? next(was) : next;
    try { localStorage.setItem(ASKS_KEY, JSON.stringify(v)); } catch { /* this visit only */ }
    return v;
  });
  const add = async (files: Iterable<File>) => {
    for (const f of files) {
      if (!f.type.startsWith("image/")) continue;
      const p = await readPicture(f);
      if (!mounted.current) return;
      if (p) setPics((was) => [...was, p].slice(0, 8));
    }
  };
  const send = async () => {
    if (busy) return;
    if (!text.trim()) return;
    const now = Date.now();
    const ask: Ask = { id: askId(now), at: now, text, kind, base: base || undefined, pictures: pics.length, sent: false };
    const words = askWords(ask);
    const press = pics.length
      ? pressFor([{ id: ask.id, at: new Date(now).toISOString(), text: words, target: "research-ask", targetName: "Research", edits: [], pics: {}, pictures: pics }]).press
      : { kind: "note", target: "research-ask", text: words };
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), SEND_MS);
    setBusy(true);
    try {
      const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(press), signal: stop.signal });
      if (!r.ok) throw new Error("refused");
      if (!mounted.current) { landedAway({ ...ask, sent: true }); return; }
      keep((was) => [{ ...ask, sent: true }, ...was]);
      write(""); setPics([]); setBase("");
      setSaid("Sent. The coordinator reads it on its next turn.");
    } catch (e) {
      if (!mounted.current) return;
      setSaid((e as Error).message === "refused" ? "Not sent: the Helper refused it. Your note is still here." : stop.signal.aborted ? "No answer from the Helper after 10 seconds, so it may not have arrived. Your note is still here." : "Not sent: the Helper is off. Your note is still here.");
    } finally {
      clearTimeout(timer);
      if (mounted.current) setBusy(false);
    }
  };
  return (
    <section className="rs-pane" data-ask-paper="" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void add(e.dataTransfer.files); }}
      style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
      <h2 className="rs-h" style={{ fontSize: 18, margin: 0 }}>Ask for research</h2>
      <textarea data-ask-text="" aria-label="What to research" value={text} onChange={(e) => write(e.target.value)} onPaste={(e) => void add(e.clipboardData.files)}
        placeholder="What should the next paper find out? Write as much as you like; paste or drop pictures." rows={10} style={{ ...field, resize: "vertical", width: "100%", lineHeight: 1.5 }} />
      {pics.length > 0 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {pics.map((p, i) => <button key={i} type="button" data-ask-picture="" title="Take this picture off" onClick={() => setPics(pics.filter((_, n) => n !== i))} style={{ ...field, padding: 2, cursor: "pointer" }}><img src={picSrc(p)} alt={`Picture ${i + 1}`} style={{ display: "block", height: 64 }} /></button>)}
        </div>
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {(["paper", "timeline"] as const).map((k) => <button key={k} type="button" className="rs-btn" data-ask-kind={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{k === "paper" ? "Paper" : "Timeline"}</button>)}
        <select data-ask-base="" aria-label="Builds on" value={base} onChange={(e) => setBase(e.target.value)} style={{ ...field, maxWidth: 240 }}>
          <option value="">Builds on nothing</option>
          {rows.map((r) => <option key={r.id} value={r.id}>Builds on: {r.title}</option>)}
        </select>
        <label className="rs-btn" style={{ cursor: "pointer" }}>Add picture<input type="file" accept="image/*" multiple hidden onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = ""; }} /></label>
        <button type="button" className="rs-btn" data-ask-send="" aria-pressed={!!text.trim()} disabled={!text.trim() || busy} onClick={() => void send()} style={{ marginLeft: "auto", fontSize: 14, padding: "6px 18px" }}>Send</button>
      </div>
      {said && <div role="status" style={{ fontSize: 12.5 }}>{said}</div>}
      {asks.length > 0 && (
        <div style={{ display: "grid", gap: 6, maxHeight: 220, overflow: "auto" }}>
          {asks.map((a) => {
            const ans = answers[a.id];
            const state = stateOfAsk(a, ans);
            return (
              <details key={a.id} data-asked={a.id} style={{ ...field, fontSize: 13 }}>
                <summary style={{ cursor: "pointer", display: "flex", gap: 8, alignItems: "center" }}>
                  <span data-ask-state="" style={{ color: COLOURS[state], whiteSpace: "nowrap" }}>● {state}</span>
                  <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.text.trim().split("\n")[0]}</span>
                  {ans && <a href={`/${ans.kind === "timeline" ? "timeline" : "research"}/${ans.id}`} style={{ color: "var(--accent)" }}>Open</a>}
                </summary>
                <div style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{a.text}</div>
              </details>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** The Lost Ideas Ledger: J's notes, what became of each, and a line to answer one on the spot. */
import * as React from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ago, load, readLedger, save, sendAnswer, type Idea, type Ideas, type IdeaState } from "./data";

const STATES: { id: IdeaState; word: string; tip: string }[] = [
  { id: "lost", word: "Lost", tip: "Nobody ever answered these" },
  { id: "open", word: "Open", tip: "Answered, but not finished" },
  { id: "done", word: "Done", tip: "An answer says it is finished" },
];
const WHY = { handed: "handed on, never picked up", read: "read, not answered", new: "new" };
const POLL_MS = 30_000;
type Draft = { text: string; done: boolean };

export function IdeasTab({ shown, onLost }: { shown: boolean; onLost: (n: number) => void }) {
  const [state, setState] = React.useState<IdeaState>(() => load("ideas.state", "lost"));
  const [recent, setRecent] = React.useState<boolean>(() => load("ideas.recent", true));
  const [query, setQuery] = React.useState("");
  /* The last good list stays through a failed read; each filter keeps its own. */
  const [lists, setLists] = React.useState<Record<string, Ideas>>({});
  const [trouble, setTrouble] = React.useState("");
  const [drafts, setDrafts] = React.useState<Record<string, Draft>>(() => load("ideas.drafts", {}));
  const [sent, setSent] = React.useState("");
  const [now, setNow] = React.useState(Date.now);
  const since = recent ? "2026-12-19" : "", key = `${state}|${since}`;
  const asked = React.useRef(0);

  const read = React.useCallback(async () => {
    const mine = ++asked.current;
    try {
      const got = await readLedger(state, since);
      if (mine !== asked.current) return;
      setLists((l) => ({ ...l, [`${state}|${since}`]: got }));
      setTrouble(""); setNow(Date.now()); onLost(got.counts.lost);
    } catch (e) { if (mine === asked.current) setTrouble((e as Error).message); }
  }, [state, since, onLost]);
  React.useEffect(() => {
    void read();
    const again = () => { if (document.visibilityState === "visible") void read(); };
    const timer = setInterval(again, POLL_MS);
    window.addEventListener("focus", again);
    return () => { clearInterval(timer); window.removeEventListener("focus", again); };
  }, [read]);
  React.useEffect(() => { save("ideas.state", state); save("ideas.recent", recent); }, [state, recent]);

  const draft = React.useCallback((at: string, d: Draft | null) => setDrafts((all) => {
    const next = { ...all };
    if (d && (d.text || d.done)) next[at] = d; else delete next[at];
    save("ideas.drafts", next);
    return next;
  }), []);
  const send = React.useCallback(async (at: string, d: Draft) => {
    const r = await sendAnswer(at, d.text, d.done);
    /* Words typed while it was on its way are a new draft. */
    setDrafts((all) => { if (all[at] !== undefined && all[at] !== d) return all; const next = { ...all }; delete next[at]; save("ideas.drafts", next); return next; });
    setSent(`Saved as #${r.n}. It is under ${r.done ? "Done" : "Open"} now.`);
    await read();
  }, [read]);

  const list = lists[key];
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = (list?.ideas ?? []).filter((i) => words.every((w) => `${i.words} ${i.answer ?? ""} ${i.n ? `#${i.n}` : ""}`.toLowerCase().includes(w)));
  const box = React.useRef<HTMLDivElement>(null);
  const v = useVirtualizer({ count: rows.length, getScrollElement: () => box.current, estimateSize: () => 130, overscan: 6, getItemKey: (i) => rows[i]!.at + i, enabled: shown });

  return <section className="pane" hidden={!shown} aria-label="Lost ideas">
    <div className="tools">
      <div className="seg" role="group" aria-label="Which notes">
        {STATES.map((s) => <button key={s.id} type="button" title={s.tip} aria-pressed={state === s.id} data-ideas-state={s.id} onClick={() => { setState(s.id); setSent(""); }}>{s.word} <b>{list?.counts[s.id] ?? "…"}</b></button>)}
      </div>
      <input type="search" placeholder="Find in your notes" aria-label="Find in your notes" value={query} onChange={(e) => setQuery(e.target.value)} />
      <label className="check"><input type="checkbox" checked={recent} onChange={(e) => setRecent(e.target.checked)} /> Since 19 December only</label>
      {trouble ? <p role="alert" className="bad">{trouble}. {list ? "This is the last good list." : "Trying again soon."}</p> : sent ? <p role="status" className="good">{sent}</p> : null}
    </div>
    <div ref={box} className="list" data-ideas-list="">
      {!list ? (trouble ? null : <p className="empty">Reading your notes…</p>) : !rows.length ? <p className="empty">{query ? "No note has those words." : state === "lost" ? "Nothing is lost." : "None here."}</p> : null}
      <div style={{ height: v.getTotalSize(), position: "relative" }}>
        {v.getVirtualItems().map((it) => { const idea = rows[it.index]!; return <div key={it.key} ref={v.measureElement} data-index={it.index} className="slot" style={{ transform: `translateY(${it.start}px)` }}>
          <IdeaRow idea={idea} now={now} draft={drafts[idea.at]} onDraft={draft} onSend={send} />
        </div>; })}
      </div>
    </div>
  </section>;
}

const IdeaRow = React.memo(function IdeaRow({ idea, now, draft, onDraft, onSend }: { idea: Idea; now: number; draft?: Draft; onDraft: (at: string, d: Draft | null) => void; onSend: (at: string, d: Draft) => Promise<void> }) {
  const [open, setOpen] = React.useState(!!draft);
  const [state, setState] = React.useState<"" | "sending" | string>("");
  const [pic, setPic] = React.useState(true);
  const d = draft ?? { text: "", done: false }, ready = !!d.text.trim() && state !== "sending";
  const send = async () => {
    if (!ready) return;
    setState("sending");
    try { await onSend(idea.at, d); setState(""); setOpen(false); } catch (e) { setState((e as Error).message); }
  };
  return <article className="idea" data-idea={idea.at}>
    <header><time title={new Date(idea.at).toLocaleString()}>{ago(Date.parse(idea.at), now)}</time>{idea.why ? <span className="why">{WHY[idea.why]}</span> : null}{idea.n ? <span>#{idea.n}</span> : null}</header>
    <p className="words">{idea.words}</p>
    {idea.picture && pic ? <img alt="The picture sent with this note" loading="lazy" src={`http://127.0.0.1:47821/lanes/file/${idea.picture.split("/").map(encodeURIComponent).join("/")}`} onError={() => setPic(false)} /> : null}
    {idea.answer ? <p className="said">↳ {idea.answer}</p> : null}
    {open ? <form onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <textarea autoFocus={!draft} rows={2} maxLength={2000} aria-label="Your answer" placeholder="Answer, or say what should happen next" value={d.text} onChange={(e) => onDraft(idea.at, { ...d, text: e.target.value })}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void send(); } }} />
      <div className="row"><label className="check"><input type="checkbox" checked={d.done} onChange={(e) => onDraft(idea.at, { ...d, done: e.target.checked })} /> It is finished</label>
        <button type="button" onClick={() => setOpen(false)}>Close</button><button type="submit" className="main" disabled={!ready}>{state === "sending" ? "Saving…" : "Save"}</button></div>
      {state && state !== "sending" ? <p role="alert" className="bad">Not saved: {state}. Your words are still here.</p> : null}
    </form> : <button type="button" className="answer" onClick={() => setOpen(true)}>{draft?.text ? "Go on with your answer" : "Answer"}</button>}
  </article>;
});

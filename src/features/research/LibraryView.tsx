"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { HELPER_ORIGIN } from "../agents/context";
import { sourceUse, type ResearchDoc, type Source, type Term } from "./format";
import { daysAgo, linkTerms, shortDate, sortSources, SORTS, stanceInfo, type SortKey } from "./library";

/* 🏛 LIBRARY (J, 4 Dec): sources that say who, when and which way; quoted paragraphs and terms that open in place. */

type Open = { excerpt: (sourceId: string, claims?: string[]) => void; term: (id: string) => void; source: (id: string) => void };
const Ctx = createContext<{ doc: ResearchDoc; open: Open } | null>(null);
const useLib = () => useContext(Ctx)!;

const CSS = `
.lb-term{color:oklch(0.76 0.14 245);cursor:pointer;background:none;border:0;padding:0;font:inherit;text-decoration:underline;text-decoration-color:oklch(0.76 0.14 245 / .35);text-underline-offset:3px}
.lb-tip{position:relative}
.lb-tip>.lb-pop{display:none;position:absolute;left:0;top:calc(100% + 4px);z-index:30;width:280px;padding:8px 10px;border-radius:8px;border:1px solid var(--border-strong);background:var(--elevated);color:var(--fg);font-size:12px;line-height:1.45;font-weight:400;white-space:normal;text-align:left;box-shadow:var(--shadow-panel)}
.lb-tip:hover>.lb-pop,.lb-tip:focus-within>.lb-pop{display:block}
.lb-row{display:grid;grid-template-columns:20px minmax(0,1fr);gap:8px;padding:8px;border-radius:4px}
.lb-row[data-lit=true]{background:var(--accent-soft)}
.lb-meta{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:11px;color:var(--fg-muted);margin-top:3px}
.lb-back{position:fixed;inset:0;z-index:80;background:rgba(4,2,12,.6);display:grid;place-items:center;padding:24px}
.lb-side{position:fixed;right:16px;top:90px;z-index:60;width:300px;max-height:70vh;overflow:auto;padding:14px;background:var(--elevated)}
`;

const Tip = ({ pop, children }: { pop: ReactNode; children: ReactNode }) => <span className="lb-tip">{children}<span className="lb-pop" role="tooltip">{pop}</span></span>;
const hostOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };

/** The site's own icon, asked of that site only; a letter tile when it has none. */
/* 🧺 SWEEPUP (NEONRESEARCH): a site that had no icon is not asked again on this visit, and icons load only when on screen. */
/** A body part's own study tab. By prefix: anatomyProfiles.ts would pull the whole anatomy catalogue in here. */
export const isStudyTab = (doc: ResearchDoc): boolean => doc.id.startsWith("anatomy-structure-") || doc.id.startsWith("anatomy-system-");

const NO_ICON = new Set<string>();
function SiteIcon({ s }: { s: Source }) {
  const host = hostOf(s.url);
  const [bad, setBad] = useState(() => NO_ICON.has(host));
  const name = s.publisher || host || "?";
  const hue = [...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 360;
  if (!host || bad) return <span aria-hidden data-letter style={{ width: 18, height: 18, borderRadius: 5, display: "grid", placeItems: "center", fontSize: 11, fontWeight: 800, color: "#10081f", background: `oklch(0.8 0.13 ${hue})` }}>{name[0]!.toUpperCase()}</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt="" width={18} height={18} src={`https://${new URL(s.url).host}/favicon.ico`} referrerPolicy="no-referrer" loading="lazy" decoding="async" onError={() => { NO_ICON.add(host); setBad(true); }} style={{ borderRadius: 4 }} />;
}

function Row({ s, n, lit }: { s: Source; n: number; lit: boolean }) {
  const { doc, open } = useLib();
  const st = stanceInfo(s.stance);
  const premise = doc.premises.find((p) => p.id === s.stanceOn)?.text;
  const ago = daysAgo(s.published);
  /* A study tab's sources are plain references: no blanks for what they never had. */
  const quiet = isStudyTab(doc);
  const date = shortDate(s);
  const title = <a href={s.url || undefined} target="_blank" rel="noreferrer noopener" style={{ color: "var(--fg)", textDecoration: "none", fontSize: 13, fontWeight: 600 }}>{s.title}</a>;
  return (
    <div className="lb-row" data-source={s.id} data-lit={lit} data-stance={s.stance ?? "none"}>
      <SiteIcon s={s} />
      <div style={{ minWidth: 0 }}>
        <span style={{ fontSize: 11, color: "var(--fg-faint)", marginRight: 6 }}>{n}</span>
        {s.gist || s.forYou ? <Tip pop={<>{s.gist}{s.forYou && <span style={{ display: "block", marginTop: 5, color: "var(--fg-muted)" }}>{s.forYou}</span>}</>}>{title}</Tip> : title}
        <div className="lb-meta">
          <span>{s.publisher || "publisher not recorded"}</span>
          {quiet && date === "not recorded" ? null : <span title={ago || undefined} data-date>{date}</span>}
          {s.stance ? <Tip pop={<>{premise ? <b style={{ display: "block" }}>{premise}</b> : null}{s.stanceWhy || "No reason recorded."}</>}><span tabIndex={0} style={{ color: st.colour, fontWeight: 700 }}>{st.word}</span></Tip> : quiet ? null : <span>stance not recorded</span>}
          {s.reach ? (
            <Tip pop={<>{s.reach.evidence || "No evidence recorded."}{!s.reach.measured && <span style={{ display: "block", color: "var(--warn)" }}>judged, not measured</span>}</>}>
              <span tabIndex={0} aria-label={`Reach ${s.reach.level} of 5`} style={{ display: "inline-flex", gap: 2, alignItems: "center" }}>
                {[1, 2, 3, 4, 5].map((i) => <i key={i} style={{ width: 5, height: 5, borderRadius: 9, background: i <= s.reach!.level ? "var(--accent)" : "var(--border-strong)" }} />)}
                {s.reach.audiences.map((a) => <small key={a} style={{ fontSize: 9.5, marginLeft: 3 }}>{a}</small>)}
              </span>
            </Tip>
          ) : quiet ? null : <span>reach not recorded</span>}
          {s.excerpts && <button type="button" className="rs-btn" data-quote={s.id} aria-label={`Quoted passage from ${s.title}`} title="Read the quoted passage" onClick={() => open.excerpt(s.id)} style={{ padding: "0 8px", fontSize: 15, lineHeight: "16px" }}>”</button>}
        </div>
      </div>
    </div>
  );
}

const SORT_KEY = "polio.research.sort";

export function SourceList({ lit }: { lit?: string }) {
  const { doc } = useLib();
  const [sort, setSort] = useState<SortKey>("newest");
  useEffect(() => { try { const v = localStorage.getItem(SORT_KEY); if (SORTS.some((x) => x.id === v)) setSort(v as SortKey); } catch { /* no storage */ } }, []);
  const number = new Map(doc.sources.map((s, i) => [s.id, i + 1]));
  /* Within one publisher or stance, the sources the report leans on keep their date order. */
  const groups = sortSources(sourceUse(doc).map((u) => u.source), sort);
  return (
    <div data-sources>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <div className="rs-h" style={{ fontSize: 13 }}>Sources ({doc.sources.length})</div>
        <label style={{ fontSize: 11, color: "var(--fg-faint)" }}>Sort{" "}
          <select data-sort value={sort} onChange={(e) => { setSort(e.target.value as SortKey); try { localStorage.setItem(SORT_KEY, e.target.value); } catch { /* no storage */ } }} className="rs-btn" style={{ background: "var(--elevated)" }}>
            {SORTS.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </label>
      </div>
      {groups.map((g) => (
        <div key={g.name} data-group={g.name || undefined} style={{ display: "grid", gap: 4, marginBottom: 8 }}>
          {g.name && <div style={{ fontSize: 11, fontWeight: 700, color: "var(--fg-muted)", textTransform: "uppercase", letterSpacing: ".06em" }}>{g.name} · {g.items.length}</div>}
          {g.items.map((s) => <Row key={s.id} s={s} n={number.get(s.id)!} lit={lit === s.id} />)}
        </div>
      ))}
    </div>
  );
}

/** Report text with its glossary terms as blue links. */
export function TermText({ text, className }: { text: string; className?: string }) {
  const { doc, open } = useLib();
  const paras = linkTerms(text, doc.glossary);
  return (
    <>
      {paras.map((p, i) => (
        <p key={i} className={i === paras.length - 1 ? className : undefined} style={{ lineHeight: 1.65, margin: "6px 0 8px", fontSize: 14.5 }}>
          {p.map((x, j) => x.term ? <Tip key={j} pop={doc.glossary.find((t) => t.id === x.term)?.def}><button type="button" className="lb-term" data-term={x.term} onClick={(e) => { e.stopPropagation(); open.term(x.term!); }}>{x.text}</button></Tip> : x.text)}
        </p>
      ))}
    </>
  );
}

/** The quote marks under a section: one per source that has the passage a claim here rests on. */
export function SectionQuotes({ claims, sources }: { claims: string[]; sources: string[] }) {
  const { doc, open } = useLib();
  const list = doc.sources.filter((s) => sources.includes(s.id) && s.excerpts?.some((x) => x.claims.some((c) => claims.includes(c))));
  return <>{list.map((s) => <button key={s.id} type="button" className="rs-chip" data-claim-quote={s.id} onClick={() => open.excerpt(s.id, claims)} style={{ background: "none", cursor: "pointer" }}>” {s.publisher || s.title}</button>)}</>;
}

function ExcerptPop({ s, claims, close }: { s: Source; claims?: string[]; close: () => void }) {
  const { doc } = useLib();
  const all = s.excerpts ?? [];
  const cited = claims ? all.filter((x) => x.claims.some((c) => claims.includes(c))) : [];
  const claimText = new Map(doc.sections.flatMap((sec) => sec.claims.filter((c) => c.id).map((c) => [c.id!, c.text] as const)));
  return (
    <div className="lb-back" data-excerpt={s.id} onClick={close}>
      <div role="dialog" aria-modal="true" aria-label={s.title} className="rs-pane" onClick={(e) => e.stopPropagation()} style={{ width: "min(640px,100%)", maxHeight: "80vh", overflow: "auto", padding: 20, background: "var(--elevated)" }}>
        <div style={{ display: "flex", gap: 12, justifyContent: "space-between" }}>
          <div><div className="rs-h">{s.title}</div><div style={{ fontSize: 12, color: "var(--fg-muted)" }}>{s.publisher} · {shortDate(s)}</div></div>
          <button type="button" className="rs-btn" autoFocus onClick={close} style={{ alignSelf: "start" }}>Close</button>
        </div>
        {(cited.length ? cited : all).map((x) => (
          <figure key={x.id} style={{ margin: "14px 0 0" }}>
            <blockquote style={{ margin: 0, lineHeight: 1.65 }}>{x.text}</blockquote>
            <figcaption style={{ fontSize: 12, color: "var(--fg-muted)", marginTop: 6 }}>
              {x.where || "place not recorded"}
              {x.claims.filter((c) => claimText.has(c)).map((c) => <span key={c} style={{ display: "block" }}>Claim resting on it: {claimText.get(c)}</span>)}
            </figcaption>
          </figure>
        ))}
        {s.url && <a href={s.url} target="_blank" rel="noreferrer noopener" className="rs-btn" style={{ display: "inline-block", marginTop: 16, textDecoration: "none" }}>Open the article</a>}
      </div>
    </div>
  );
}

function TermCard({ t, close }: { t: Term; close: () => void }) {
  const { doc, open } = useLib();
  return (
    <aside className="rs-pane lb-side" data-term-card={t.id} aria-label={t.term}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><div className="rs-h" style={{ fontSize: 16 }}>{t.term}</div><button type="button" className="rs-btn" onClick={close}>Close</button></div>
      <div style={{ fontSize: 11, color: "var(--fg-faint)" }}>{t.field || "field not recorded"}</div>
      <p style={{ lineHeight: 1.55 }}>{t.def || "Definition not recorded."}</p>
      {t.see.length > 0 && <p style={{ fontSize: 12.5 }}>See also: {t.see.map((id) => doc.glossary.find((g) => g.id === id)).filter(Boolean).map((g) => <button key={g!.id} type="button" className="lb-term" onClick={() => open.term(g!.id)} style={{ marginRight: 8 }}>{g!.term}</button>)}</p>}
      {t.sources.map((id) => doc.sources.find((s) => s.id === id)).filter(Boolean).map((s) => <button key={s!.id} type="button" className="rs-btn" onClick={() => open.source(s!.id)} style={{ display: "block", marginTop: 4, textAlign: "left" }}>{s!.title}</button>)}
    </aside>
  );
}

export function Glossary() {
  const { doc, open } = useLib();
  if (!doc.glossary.length) return null;
  return (
    <section className="rs-pane" data-glossary style={{ padding: 16 }}>
      <h2 className="rs-h" style={{ fontSize: 15, margin: "0 0 8px" }}>Glossary</h2>
      {[...doc.glossary].sort((a, b) => a.term.localeCompare(b.term)).map((t) => (
        <div key={t.id} style={{ fontSize: 13, lineHeight: 1.5, marginBottom: 4 }}><button type="button" className="lb-term" onClick={() => open.term(t.id)}>{t.term}</button> · <span style={{ color: "var(--fg-muted)" }}>{t.def}</span></div>
      ))}
    </section>
  );
}

/* Categorical hues in fixed order, picked by maker and never reused for another job. */
const MAKER_COLOURS = ["#3987e5", "#d95926", "#199e70", "#c98500", "#d55181", "#9085e9"];

export function Models() {
  const { doc, open } = useLib();
  const benches = [...new Set(doc.models.flatMap((m) => m.scores.map((s) => s.bench)))];
  const [bench, setBench] = useState<string>();
  const [picked, setPicked] = useState<string>();
  if (!doc.models.length) return null;
  /* 📄 PAPERVIEW: one benchmark at a time from a list (the one most models were scored on first), as ranked bars. */
  const count = (b: string) => doc.models.filter((m) => m.scores.some((x) => x.bench === b)).length;
  const ranked = [...benches].sort((a, b) => count(b) - count(a));
  const on = bench && benches.includes(bench) ? bench : ranked[0];
  const makers = [...new Set(doc.models.map((m) => m.maker))];
  const colour = (maker: string) => MAKER_COLOURS[makers.indexOf(maker) % MAKER_COLOURS.length]!;
  const pts = doc.models.map((m) => ({ m, score: m.scores.find((s) => s.bench === on) })).filter((p) => p.score).sort((a, b) => b.score!.value - a.score!.value);
  const top = Math.max(1, ...pts.map((p) => p.score!.value));
  const model = doc.models.find((m) => m.id === picked);
  return (
    <section className="rs-pane" data-models style={{ padding: 16 }}>
      <h2 className="rs-h" style={{ fontSize: 15, margin: "0 0 8px" }}>AI benchmarks</h2>
      <label style={{ fontSize: 12, color: "var(--fg-muted)", display: "flex", gap: 6, alignItems: "center", marginBottom: 10 }}>Test
        <select data-bench value={on} onChange={(e) => setBench(e.target.value)} className="rs-btn" style={{ background: "var(--elevated)", color: "var(--fg)", minWidth: 0, maxWidth: "100%" }}>
          {ranked.map((b) => <option key={b} value={b}>{b} · {count(b)} model{count(b) === 1 ? "" : "s"}</option>)}
        </select>
      </label>
      {!pts.length ? <div style={{ color: "var(--fg-muted)" }}>No scores recorded.</div> : pts.map(({ m, score }) => (
        <button key={m.id} type="button" data-point={m.id} aria-pressed={picked === m.id} onClick={() => setPicked(m.id)} title={`${m.maker} · released ${shortDate({ published: m.released })}`}
          style={{ all: "unset", cursor: "pointer", display: "grid", gridTemplateColumns: "minmax(0,160px) minmax(0,1fr) 64px", gap: 8, alignItems: "center", width: "100%", fontSize: 12.5, padding: "3px 0" }}>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: picked === m.id ? 700 : 400 }}>{m.name}</span>
          <span style={{ height: 10, borderRadius: 5, background: "rgba(255,255,255,.06)" }}><i style={{ display: "block", height: "100%", borderRadius: 5, width: `${(score!.value / top) * 100}%`, background: colour(m.maker) }} /></span>
          <span style={{ textAlign: "right" }}>{score!.value}{score!.unit}</span>
        </button>
      ))}
      <div style={{ display: "flex", gap: 12, fontSize: 11.5, color: "var(--fg-muted)", marginTop: 8 }}>{makers.map((m) => <span key={m}><i style={{ display: "inline-block", width: 8, height: 8, borderRadius: 9, marginRight: 4, background: colour(m) }} />{m}</span>)}</div>
      {model && (
        <div data-model-card style={{ marginTop: 8, fontSize: 12.5 }}>
          <b>{model.name}</b> {model.note}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 4 }}>{[...new Set([...model.sources, ...model.scores.map((s) => s.source)])].map((id) => doc.sources.find((s) => s.id === id)).filter(Boolean).map((s) => <button key={s!.id} type="button" className="rs-btn" onClick={() => open.source(s!.id)}>{s!.title}</button>)}</div>
        </div>
      )}
    </section>
  );
}

const QUEUE_KEY = "polio.research.queue";
/** How long a send waits for the Helper before giving up. */
const SEND_MS = 10_000;

/** What he wants researched next: kept in this browser; "Send" puts the list where the coordinator reads his presses. */
export function NextQueue() {
  const { doc } = useLib();
  const [list, setList] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [said, setSaid] = useState("");
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]"); if (Array.isArray(v)) setList(v.filter((x) => typeof x === "string")); } catch { /* nothing saved */ } }, []);
  const keep = (next: string[]) => { setList(next); setSaid(""); try { localStorage.setItem(QUEUE_KEY, JSON.stringify(next)); } catch { /* this visit only */ } };
  const add = (q: string) => { const w = q.trim(); if (w && !list.includes(w)) keep([...list, w]); };
  const move = (i: number, by: number) => { const next = [...list]; [next[i], next[i + by]] = [next[i + by]!, next[i]!]; keep(next); };
  const [sending, setSending] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    /* A send already out still goes when he changes tab; only the words here stop. */
    return () => { mounted.current = false; };
  }, []);
  const send = async () => {
    /* 🧺 SWEEPUP (NEONRESEARCH): one send at a time, so the queue never goes twice. */
    if (sending) return;
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), SEND_MS);
    setSending(true);
    try {
      const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "note", target: "research-queue", text: `Next research, in order: ${list.map((q, i) => `${i + 1}. ${q}`).join(" ")}`.slice(0, 2000) }), signal: stop.signal });
      if (mounted.current) setSaid(r.ok ? "Sent. The coordinator reads it on its next turn." : "Not sent: the Helper refused it. The list is still saved here.");
    } catch {
      if (mounted.current) setSaid(stop.signal.aborted ? "No answer from the Helper after 10 seconds, so it may not have arrived. The list is still saved here." : "Not sent: the Helper is off. The list is still saved here.");
    } finally {
      clearTimeout(timer);
      if (mounted.current) setSending(false);
    }
  };
  return (
    <section className="rs-pane" data-queue style={{ padding: 16 }}>
      <h2 className="rs-h" style={{ fontSize: 15, margin: "0 0 8px" }}>Queue for the next research</h2>
      <form onSubmit={(e) => { e.preventDefault(); add(text); setText(""); }} style={{ display: "flex", gap: 6 }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="A subject to research" aria-label="A subject to research" style={{ flex: 1, minWidth: 0, background: "transparent", border: "1px solid var(--border)", borderRadius: 7, padding: "4px 8px", color: "var(--fg)" }} />
        <button type="submit" className="rs-btn">Add</button>
      </form>
      <ol style={{ paddingLeft: 20, margin: "8px 0" }}>
        {list.map((q, i) => (
          <li key={q} data-queued style={{ marginBottom: 4 }}>
            <span style={{ marginRight: 8 }}>{q}</span>
            <button type="button" className="rs-btn" aria-label="Move up" disabled={!i} onClick={() => move(i, -1)}>↑</button>
            <button type="button" className="rs-btn" aria-label="Move down" disabled={i === list.length - 1} onClick={() => move(i, 1)}>↓</button>
            <button type="button" className="rs-btn" aria-label="Delete" onClick={() => keep(list.filter((x) => x !== q))}>✕</button>
          </li>
        ))}
      </ol>
      {list.length > 0 && <button type="button" className="rs-btn" disabled={sending} onClick={() => void send()}>Send to the coordinator</button>}
      {said && <div role="status" style={{ fontSize: 12, marginTop: 6 }}>{said}</div>}
      {doc.next.map((n) => (
        <div key={n.question} style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6, fontSize: 12.5 }}>
          <span style={{ flex: 1 }} title={n.why}>{n.question}</span>
          <button type="button" className="rs-btn" onClick={() => add(n.question)}>Add to queue</button>
        </div>
      ))}
    </section>
  );
}

/** Holds the open pop-up and term card; Esc and a press outside close them. */
export function LibraryProvider({ doc, children }: { doc: ResearchDoc; children: (lit?: string) => ReactNode }) {
  const [quote, setQuote] = useState<{ id: string; claims?: string[] }>();
  const [term, setTerm] = useState<string>();
  const [lit, setLit] = useState<string>();
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key !== "Escape") return; if (quote) setQuote(undefined); else setTerm(undefined); };
    const down = (e: PointerEvent) => { if (!(e.target as Element).closest?.("[data-term-card],[data-term],.lb-term")) setTerm(undefined); };
    window.addEventListener("keydown", key); window.addEventListener("pointerdown", down);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("pointerdown", down); };
  }, [quote]);
  const open: Open = {
    excerpt: (id, claims) => setQuote({ id, claims }),
    term: setTerm,
    source: (id) => { setLit(id); setTerm(undefined); document.querySelector(`[data-sources] [data-source="${globalThis.CSS.escape(id)}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }); },
  };
  const s = doc.sources.find((x) => x.id === quote?.id);
  const t = doc.glossary.find((x) => x.id === term);
  return (
    <Ctx.Provider value={{ doc, open }}>
      <style>{CSS}</style>
      {children(lit)}
      {s && <ExcerptPop s={s} claims={quote?.claims} close={() => setQuote(undefined)} />}
      {t && <TermCard t={t} close={() => setTerm(undefined)} />}
    </Ctx.Provider>
  );
}

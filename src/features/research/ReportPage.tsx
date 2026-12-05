"use client";
import { useState } from "react";
import type { RouteProps } from "@/core/types";
import { progressOf, type ResearchDoc, type Section } from "./format";
import { Glossary, LibraryProvider, Models, NextQueue, SectionQuotes, SourceList, TermText } from "./LibraryView";
import { useResearchDoc } from "./live";
import { closePage, useInWorkspace, useWorkspaceOwner } from "@/core/shell/workspacePages";
import { useFloat } from "./float";
import { ReportIdeas } from "./IdeaTiles";
import { chatOf } from "./format";
import { Closing, Header, SourceChip, Styles, Switch, ThoughtLine, useLook, useReplay } from "./parts";

/**
 * A research chat's report (📚 RESEARCH, J 29 Nov). 📄 PAPERVIEW (J, 4 Dec: "make the paper less long or atleast more
 * symmetrical"): the paper stands about one screen tall in four layouts; long parts have their own tab and scroll
 * inside their pane, never down the whole page.
 */
export const REPORT_LOOKS = [
  { id: 1, name: "Side rail" }, { id: 2, name: "Spread" }, { id: 3, name: "Booklet" }, { id: 4, name: "Column" },
];

export function ReportPage({ params }: RouteProps) {
  const id = params.id || "sample-bicycle-report";
  const { doc: live, reached } = useResearchDoc(id);
  const { view: doc, playing, play, stop } = useReplay(live);
  const [look, setLook] = useLook("polio.research.paperLayout", 1);
  /* 🪟 WORKSPACE4: in the workspace, marks on this report go to the chat that writes it. */
  useWorkspaceOwner(chatOf(live), live?.title);
  const docked = useInWorkspace();
  const float = () => { useFloat.setState({ path: `/research/${id}` }); closePage(`/research/${id}`); };
  if (!doc) return <div className="rs-page" style={{ padding: 24, color: "var(--fg-muted)" }}><Styles />{reached ? `No report called ${id} yet.` : "Reading the report…"}</div>;
  const p = progressOf(doc);
  return (
    <div className="rs-page rs-desk">
      <Styles />
      <div className="rs-sheet rs-fit" data-paper="" data-report={doc.id} data-look={look} style={{ padding: "4px 8px 12px" }}>
      <Header doc={doc} p={p} right={
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {docked && <button className="rs-btn" data-float-open="" onClick={float} title="Float this report over the board, to read while you work">Float beside work</button>}
          {live?.status === "done" && <button className="rs-btn" onClick={playing ? stop : play}>{playing ? "Show finished" : "Watch it compile"}</button>}
          <Switch label="Layout" value={look} options={REPORT_LOOKS} onPick={setLook} />
        </div>
      } />
      <LibraryProvider doc={doc}>{(lit) => (
        <>
          {look === 1 && <Rail doc={doc} lit={lit} />}
          {look === 2 && <Spread doc={doc} lit={lit} />}
          {look === 3 && <Booklet doc={doc} />}
          {look === 4 && <Column doc={doc} lit={lit} />}
        </>
      )}</LibraryProvider>
      </div>
    </div>
  );
}

const srcOf = (doc: ResearchDoc, id: string) => doc.sources.find((s) => s.id === id);

function Body({ s, doc, numbered }: { s: Section; doc: ResearchDoc; numbered?: Map<string, number> }) {
  return (
    <>
      <TermText text={s.body} className={s.status === "writing" ? "rs-writing" : undefined} />
      {numbered && <div>{[...new Set(s.claims.flatMap((c) => c.sources))].map((id) => <sup key={id} style={{ color: "var(--accent)", marginRight: 3 }}>[{numbered.get(id)}]</sup>)}</div>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 4 }}><SectionQuotes claims={s.claims.flatMap((c) => c.id ?? [])} sources={s.claims.flatMap((c) => c.sources)} /></div>
      {!numbered && <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>{[...new Set(s.claims.flatMap((c) => c.sources))].map((id) => <SourceChip key={id} s={srcOf(doc, id)} />)}</div>}
    </>
  );
}

const numbersOf = (doc: ResearchDoc) => new Map<string, number>(doc.sources.map((x, i) => [x.id, i + 1]));

function Sections({ doc, only, numbered, chips }: { doc: ResearchDoc; only?: Section[]; numbered?: Map<string, number>; chips?: boolean }) {
  return (
    <>
      {(only ?? doc.sections).map((s) => (
        <section key={s.id} data-section={s.id} className={`rs-in ${s.status === "writing" ? "rs-glow" : ""}`} style={{ borderRadius: 8, marginBottom: 14 }}>
          <h2 className="rs-h" style={{ fontSize: 17, margin: "8px 0 0" }}>{s.heading}</h2>
          <Body s={s} doc={doc} numbered={chips ? undefined : numbered} />
        </section>
      ))}
    </>
  );
}

const TABS = ["Report", "Thinking", "Models", "Glossary", "Next"] as const;
type Tab = (typeof TABS)[number];

/** The reading pane: the report, with its long parts a press away instead of stacked under it. */
function Reading({ doc, numbered }: { doc: ResearchDoc; numbered?: Map<string, number> }) {
  const [tab, setTab] = useState<Tab>("Report");
  const shown = TABS.filter((t) => (t === "Models" ? doc.models.length : t === "Glossary" ? doc.glossary.length : t === "Thinking" ? doc.thinking.length : true));
  const now = doc.status === "working" ? doc.thinking[doc.thinking.length - 1] : undefined;
  return (
    <article className="rs-pane rs-col" data-reading="">
      <div className="rs-tabs">{shown.map((t) => <button key={t} type="button" className="rs-btn" data-part={t} aria-pressed={t === tab} onClick={() => setTab(t)}>{t}</button>)}</div>
      {now && tab === "Report" && <div style={{ padding: "6px 22px 0" }}><ThoughtLine t={now} doc={doc} /></div>}
      <div className="rs-scroll" style={{ padding: "6px 22px 16px" }}>
        {tab === "Report" && <><ReportIdeas doc={doc} /><Sections doc={doc} numbered={numbered} chips={!numbered} /><Closing doc={doc} style={{ marginTop: 18 }} /></>}
        {tab === "Thinking" && <div style={{ display: "grid", gap: 8 }}>{doc.thinking.map((t, i) => <ThoughtLine key={i} t={t} doc={doc} big />)}</div>}
        {tab === "Models" && <Models />}
        {tab === "Glossary" && <Glossary />}
        {tab === "Next" && <NextQueue />}
      </div>
    </article>
  );
}

function Sources({ lit }: { lit?: string }) {
  return <aside className="rs-pane rs-col" data-rail=""><div className="rs-scroll" style={{ padding: 12 }}><SourceList lit={lit} /></div></aside>;
}

/** Layout 1: one sheet, the text with a rail of sources the same height. */
function Rail({ doc, lit }: { doc: ResearchDoc; lit?: string }) {
  return <div className="rs-body" data-columns="" style={{ gridTemplateColumns: "minmax(0,1fr) 320px" }}><Reading doc={doc} numbered={numbersOf(doc)} /><Sources lit={lit} /></div>;
}

/** Layout 2: two equal pages, text left, sources right. */
function Spread({ doc, lit }: { doc: ResearchDoc; lit?: string }) {
  return <div className="rs-body" data-columns="" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)" }}><Reading doc={doc} numbered={numbersOf(doc)} /><Sources lit={lit} /></div>;
}

/** Layout 3: a booklet, one section a page, that page's sources as its footnotes; the back pages hold the rest. */
function Booklet({ doc }: { doc: ResearchDoc }) {
  const [at, setAt] = useState(0);
  const numbered = numbersOf(doc);
  const pages: { name: string; body: React.ReactNode; notes: string[] }[] = [
    ...doc.sections.map((s) => ({ name: s.heading, body: <Sections doc={doc} only={[s]} numbered={numbered} />, notes: [...new Set(s.claims.flatMap((c) => c.sources))] })),
    { name: "Closing", body: <Closing doc={doc} />, notes: [] },
    ...(doc.models.length ? [{ name: "Models", body: <Models />, notes: [] }] : []),
    ...(doc.glossary.length ? [{ name: "Glossary", body: <Glossary />, notes: [] }] : []),
    { name: "All sources", body: <SourceList />, notes: [] },
    { name: "Next", body: <NextQueue />, notes: [] },
  ];
  const i = Math.min(at, pages.length - 1);
  const p = pages[i]!;
  return (
    <div className="rs-body" style={{ gridTemplateColumns: "minmax(0,760px)", justifyContent: "center" }}>
      <article className="rs-pane rs-col" data-reading="">
        <div className="rs-scroll" key={i} style={{ padding: "8px 30px 12px" }}>
          {p.body}
          {p.notes.length > 0 && (
            <ol data-footnotes="" style={{ borderTop: "1px solid var(--border)", marginTop: 16, paddingTop: 8, listStyle: "none", paddingLeft: 0, fontSize: 12 }}>
              {p.notes.map((id) => <li key={id} style={{ marginBottom: 4 }}>[{numbered.get(id)}] <SourceChip s={srcOf(doc, id)} /></li>)}
            </ol>
          )}
        </div>
        <div className="rs-tabs" style={{ justifyContent: "space-between", alignItems: "center", borderTop: "1px solid var(--border)", borderBottom: 0 }}>
          <button type="button" className="rs-btn" data-page-prev="" disabled={i === 0} onClick={() => setAt(i - 1)}>← Back</button>
          <select data-page="" aria-label="Page" className="rs-btn" value={i} onChange={(e) => setAt(Number(e.target.value))} style={{ background: "var(--elevated)", maxWidth: 360 }}>
            {pages.map((x, n) => <option key={n} value={n}>{n + 1} of {pages.length} · {x.name}</option>)}
          </select>
          <button type="button" className="rs-btn" data-page-next="" disabled={i === pages.length - 1} onClick={() => setAt(i + 1)}>Next →</button>
        </div>
      </article>
    </div>
  );
}

/** Layout 4: a narrow column like a menu; the sources are a drawer that slides over it. */
function Column({ doc, lit }: { doc: ResearchDoc; lit?: string }) {
  const [drawer, setDrawer] = useState(false);
  return (
    <div className="rs-body" style={{ gridTemplateColumns: "minmax(0,520px)", justifyContent: "center" }}>
      <div className="rs-col" style={{ position: "relative" }}>
        <Reading doc={doc} numbered={numbersOf(doc)} />
        <button type="button" className="rs-btn" data-drawer="" aria-expanded={drawer} onClick={() => setDrawer(!drawer)} style={{ marginTop: 6, flex: "none" }}>{drawer ? "Close sources" : `Sources (${doc.sources.length})`}</button>
        {drawer && <div className="rs-drawer"><Sources lit={lit} /></div>}
      </div>
    </div>
  );
}

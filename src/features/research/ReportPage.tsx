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
import { Closing, Header, SourceChip, Styles, ThoughtLine, useReplay } from "./parts";

/**
 * A research chat's report (📚 RESEARCH, J 29 Nov). 📄 PAPERVIEW (J, 4 Dec: "make the paper less long or atleast more
 * symmetrical"): the paper stands about one screen tall (side rail, J's pick); long parts have their own tab and scroll
 * inside their pane, never down the whole page.
 */

export function ReportPage({ params }: RouteProps) {
  const id = params.id || "sample-bicycle-report";
  const { doc: live, reached } = useResearchDoc(id);
  const { view: doc, playing, play, stop } = useReplay(live);
  /* 🪟 WORKSPACE4: in the workspace, marks on this report go to the chat that writes it. */
  useWorkspaceOwner(chatOf(live), live?.title);
  const docked = useInWorkspace();
  const float = () => { useFloat.setState({ path: `/research/${id}` }); closePage(`/research/${id}`); };
  if (!doc) return <div className="rs-page" style={{ padding: 24, color: "var(--fg-muted)" }}><Styles />{reached ? `No report called ${id} yet.` : "Reading the report…"}</div>;
  const p = progressOf(doc);
  return (
    <div className="rs-page rs-desk">
      <Styles />
      <div className="rs-sheet rs-fit" data-paper="" data-report={doc.id} data-look="1" style={{ padding: "4px 8px 12px" }}>
      <Header doc={doc} p={p} right={
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {docked && <button className="rs-btn" data-float-open="" onClick={float} title="Float this report over the board, to read while you work">Float beside work</button>}
          {live?.status === "done" && <button className="rs-btn" onClick={playing ? stop : play}>{playing ? "Show finished" : "Watch it compile"}</button>}
        </div>
      } />
      <LibraryProvider doc={doc}>{(lit) => (
        <Rail doc={doc} lit={lit} />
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

/** The research paper's layout (J picked A, the side rail, 6 Dec): one sheet, the text with a rail of sources the same height. */
function Rail({ doc, lit }: { doc: ResearchDoc; lit?: string }) {
  return <div className="rs-body" data-columns="" style={{ gridTemplateColumns: "minmax(0,1fr) 320px" }}><Reading doc={doc} numbered={numbersOf(doc)} /><Sources lit={lit} /></div>;
}

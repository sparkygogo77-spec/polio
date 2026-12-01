"use client";
import { useEffect, useRef, useState } from "react";
import type { RouteProps } from "@/core/types";
import { progressOf, sourceUse, type ResearchDoc, type Section, type Source } from "./format";
import { useResearchDoc } from "./live";
import { useWorkspaceOwner } from "@/core/shell/workspacePages";
import { chatOf } from "./format";
import { Closing, Header, SourceChip, Styles, Switch, ThoughtLine, useLook, useReplay } from "./parts";

/**
 * A research chat's report (📚 RESEARCH, J 29 Nov). The document fills in as
 * the chat thinks; each thought sits beside the section it filled. Four looks
 * (the iterations): 1 Paper with a margin of thoughts, 2 Thinking first, 3
 * Folded cards with a ticker, 4 Sources map with numbered citations.
 */
export const REPORT_LOOKS = [
  { id: 1, name: "Paper" }, { id: 2, name: "Thinking first" }, { id: 3, name: "Cards" }, { id: 4, name: "Sources map" },
];

export function ReportPage({ params }: RouteProps) {
  const id = params.id || "sample-bicycle-report";
  const { doc: live, reached } = useResearchDoc(id);
  const { view: doc, playing, play, stop } = useReplay(live);
  const [look, setLook] = useLook("polio.research.reportLook", 2);
  /* 🪟 WORKSPACE4: in the workspace, marks on this report go to the chat that writes it. */
  useWorkspaceOwner(chatOf(live), live?.title);
  if (!doc) return <div className="rs-page" style={{ padding: 24, color: "var(--fg-muted)" }}><Styles />{reached ? `No report called ${id} yet.` : "Reading the report…"}</div>;
  const p = progressOf(doc);
  return (
    <div className="rs-page" data-report={doc.id} data-look={look} style={{ padding: "4px 8px 40px" }}>
      <Styles />
      <Header doc={doc} p={p} right={
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {live?.status === "done" && <button className="rs-btn" onClick={playing ? stop : play}>{playing ? "Show finished" : "Watch it compile"}</button>}
          <Switch label="Look" value={look} options={REPORT_LOOKS} onPick={setLook} />
        </div>
      } />
      {look === 1 && <Paper doc={doc} />}
      {look === 2 && <ThinkingFirst doc={doc} />}
      {look === 3 && <Cards doc={doc} />}
      {look === 4 && <SourcesMap doc={doc} />}
    </div>
  );
}

const srcOf = (doc: ResearchDoc, id: string) => doc.sources.find((s) => s.id === id);

function Body({ s, doc, numbered }: { s: Section; doc: ResearchDoc; numbered?: Map<string, number> }) {
  return (
    <>
      <p className={s.status === "writing" ? "rs-writing" : undefined} style={{ lineHeight: 1.65, margin: "6px 0 8px", fontSize: 14.5 }}>
        {s.body}
        {numbered && [...new Set(s.claims.flatMap((c) => c.sources))].map((id) => <sup key={id} style={{ color: "var(--accent)", marginLeft: 2 }}>[{numbered.get(id)}]</sup>)}
      </p>
      {!numbered && <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>{[...new Set(s.claims.flatMap((c) => c.sources))].map((id) => <SourceChip key={id} s={srcOf(doc, id)} />)}</div>}
    </>
  );
}

/** Look 1: a paper page, its thoughts in the right margin; hover a thought and its section lights. */
function Paper({ doc }: { doc: ResearchDoc }) {
  const [lit, setLit] = useState<string | undefined>();
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 300px", gap: 16, padding: "0 16px" }}>
      <article className="rs-pane" style={{ padding: "22px 30px", maxWidth: 820 }}>
        {doc.sections.map((s) => (
          <section key={s.id} data-section={s.id} className={`rs-in ${lit === s.id ? "rs-glow" : ""}`} style={{ borderRadius: 8, padding: "2px 8px", margin: "0 -8px 14px" }}>
            <h2 className="rs-h" style={{ fontSize: 17, margin: "8px 0 0" }}>{s.heading}</h2>
            <Body s={s} doc={doc} />
          </section>
        ))}
        <Closing doc={doc} style={{ marginTop: 18 }} />
      </article>
      <aside className="rs-noscroll" style={{ display: "grid", gap: 6, alignContent: "start", maxHeight: "calc(100vh - 160px)", overflow: "auto", position: "sticky", top: 8 }}>
        <div style={{ fontSize: 11, color: "var(--fg-faint)" }}>How it was compiled</div>
        {doc.thinking.map((t, i) => <ThoughtLine key={i} t={t} doc={doc} onHover={setLit} lit={!!t.fills && t.fills === lit} />)}
      </aside>
    </div>
  );
}

/** Look 2: the thinking leads, big and live on the left, lessons lit; the report it builds on the right. */
function ThinkingFirst({ doc }: { doc: ResearchDoc }) {
  const [lit, setLit] = useState<string | undefined>();
  const feed = useRef<HTMLDivElement>(null);
  useEffect(() => { feed.current?.scrollTo({ top: feed.current.scrollHeight, behavior: "smooth" }); }, [doc.thinking.length]);
  const now = doc.status === "working" ? doc.thinking[doc.thinking.length - 1] : undefined;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(320px,420px) minmax(0,1fr)", gap: 16, padding: "0 16px" }}>
      <div className="rs-pane" style={{ padding: 14, display: "flex", flexDirection: "column", maxHeight: "calc(100vh - 150px)", position: "sticky", top: 8 }}>
        <div className="rs-h" style={{ fontSize: 13, marginBottom: 8 }}>Thinking, as it compiles</div>
        <div ref={feed} className="rs-noscroll" style={{ overflow: "auto", display: "grid", gap: 8, alignContent: "start" }}>
          {doc.thinking.map((t, i) => <ThoughtLine key={i} t={t} doc={doc} big onHover={setLit} lit={(!!t.fills && t.fills === lit) || t === now} />)}
        </div>
      </div>
      <article className="rs-pane" style={{ padding: "20px 28px" }}>
        {doc.sections.map((s) => (
          <section key={s.id} data-section={s.id} className={`rs-in ${lit === s.id ? "rs-glow" : ""}`} style={{ borderRadius: 8, padding: "2px 8px", margin: "0 -8px 14px" }}>
            <h2 className="rs-h" style={{ fontSize: 17, margin: "8px 0 0" }}>{s.heading}</h2>
            <Body s={s} doc={doc} />
          </section>
        ))}
        <Closing doc={doc} style={{ marginTop: 18 }} />
      </article>
    </div>
  );
}

/** Look 3: one line of what it is doing now; sections as cards, folded except the one being written. */
function Cards({ doc }: { doc: ResearchDoc }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const last = doc.thinking[doc.thinking.length - 1];
  return (
    <div style={{ padding: "0 16px", display: "grid", gap: 10, maxWidth: 980 }}>
      {last && <div className="rs-pane" style={{ padding: "8px 12px" }}><ThoughtLine t={last} doc={doc} /></div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(300px,1fr))", gap: 10 }}>
        {doc.sections.map((s) => {
          const isOpen = open[s.id] ?? s.status === "writing";
          const thoughts = doc.thinking.filter((t) => t.fills === s.id);
          return (
            <section key={s.id} data-section={s.id} className={`rs-pane rs-in ${s.status === "writing" ? "rs-glow" : ""}`} style={{ padding: 12, cursor: "pointer" }} onClick={() => setOpen({ ...open, [s.id]: !isOpen })}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <h2 className="rs-h" style={{ fontSize: 15, margin: 0 }}>{s.heading}</h2>
                <span style={{ fontSize: 11, color: s.status === "done" ? "var(--up)" : "var(--warn)" }}>{s.status === "done" ? `${s.claims.length} claims` : "writing"}</span>
              </div>
              {isOpen ? <div onClick={(e) => e.stopPropagation()}><Body s={s} doc={doc} />{thoughts.length > 0 && <div style={{ display: "grid", gap: 4, marginTop: 8 }}>{thoughts.map((t, i) => <ThoughtLine key={i} t={t} doc={doc} />)}</div>}</div>
                : <div style={{ color: "var(--fg-muted)", fontSize: 12.5, marginTop: 4, lineHeight: 1.4 }}>{s.body.slice(0, 110)}…</div>}
            </section>
          );
        })}
      </div>
      <Closing doc={doc} />
    </div>
  );
}

/** Look 4: numbered citations in the text; the sources list shows how much leans on each. */
function SourcesMap({ doc }: { doc: ResearchDoc }) {
  const use = sourceUse(doc);
  const numbered = new Map<string, number>(doc.sources.map((s, i) => [s.id, i + 1]));
  const max = Math.max(1, ...use.map((u) => u.uses));
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 320px", gap: 16, padding: "0 16px" }}>
      <article className="rs-pane" style={{ padding: "20px 28px" }}>
        {doc.sections.map((s) => (
          <section key={s.id} data-section={s.id} className="rs-in" style={{ marginBottom: 14 }}>
            <h2 className="rs-h" style={{ fontSize: 17, margin: "8px 0 0" }}>{s.heading}</h2>
            <Body s={s} doc={doc} numbered={numbered} />
          </section>
        ))}
        <Closing doc={doc} style={{ marginTop: 18 }} />
      </article>
      <aside className="rs-pane" style={{ padding: 12, alignSelf: "start", position: "sticky", top: 8 }}>
        <div className="rs-h" style={{ fontSize: 13, marginBottom: 8 }}>Sources ({doc.sources.length})</div>
        <div style={{ display: "grid", gap: 6 }}>
          {use.map(({ source, uses }) => <SourceRow key={source.id} s={source} n={numbered.get(source.id) ?? 0} uses={uses} max={max} />)}
        </div>
      </aside>
    </div>
  );
}

function SourceRow({ s, n, uses, max }: { s: Source; n: number; uses: number; max: number }) {
  return (
    <a href={s.url || undefined} target="_blank" rel="noreferrer noopener" data-source={s.id} style={{ display: "grid", gridTemplateColumns: "22px 1fr", gap: 6, textDecoration: "none", color: "var(--fg)" }}>
      <b style={{ color: "var(--accent)", fontSize: 12 }}>{n}</b>
      <span style={{ fontSize: 12.5 }}>{s.title} <span style={{ color: "var(--fg-faint)" }}>· {s.publisher}</span>
        <span style={{ display: "block", height: 3, borderRadius: 2, marginTop: 3, width: `${(uses / max) * 100}%`, minWidth: 3, background: "var(--accent)" }} />
      </span>
    </a>
  );
}

"use client";
import { useEffect, useRef, useState } from "react";
import type { RouteProps } from "@/core/types";
import { chatOf, progressOf, type ResearchDoc, type Section, type Term } from "./format";
import { Glossary, LibraryProvider, isStudyTab, Models, NextQueue, SectionQuotes, SourceList, TermText } from "./LibraryView";
import { useResearchDoc } from "./live";
import { closePage, useInWorkspace, useWorkspaceOwner } from "@/core/shell/workspacePages";
import { openFloatPaper } from "./float";
import { ReportIdeas } from "./IdeaTiles";
import { Closing, Header, SourceChip, Styles, ThoughtLine, useReplay } from "./parts";

/**
 * A research chat's report (📚 RESEARCH, J 29 Nov). 📄 PAPERVIEW (J, 4 Dec: "make the paper less long or atleast more
 * symmetrical"): the paper stands about one screen tall (side rail, J's pick); long parts have their own tab and scroll
 * inside their pane, never down the whole page.
 */

export type ReportFocus = {
  section?: string;
  term?: string;
  source?: string;
  onClear?: () => void;
};

const escCss = (id: string): string =>
  typeof globalThis.CSS?.escape === "function" ? globalThis.CSS.escape(id) : id.replace(/["\\]/g, "\\$&");

function matchGlossaryTerm(doc: ResearchDoc, raw?: string): Term | undefined {
  if (!raw?.trim()) return undefined;
  const q = raw.trim().toLowerCase();
  return doc.glossary.find(
    (t) => t.id.toLowerCase() === q || t.term.toLowerCase() === q || t.aliases.some((a) => a.toLowerCase() === q),
  );
}

export function ReportPage({
  params,
  focus,
  onTitle,
}: RouteProps & { focus?: ReportFocus; onTitle?: (title: string) => void }) {
  const id = params.id || "sample-bicycle-report";
  const { doc: live, reached } = useResearchDoc(id);
  const { view: doc, playing, play, stop } = useReplay(live);
  /* 🪟 WORKSPACE4: in the workspace, marks on this report go to the chat that writes it. */
  useWorkspaceOwner(chatOf(live), live?.title);
  useEffect(() => {
    if (live?.title) onTitle?.(live.title);
  }, [live?.title, onTitle]);
  const docked = useInWorkspace();
  const float = () => {
    openFloatPaper(`/research/${id}`, { title: live?.title });
    closePage(`/research/${id}`);
  };
  if (!doc)
    return (
      <div className="rs-page" style={{ padding: 24, color: "var(--fg-muted)" }}>
        <Styles />
        {reached ? `No report called ${id} yet.` : "Reading the report…"}
      </div>
    );
  const p = progressOf(doc);
  return (
    <div className="rs-page rs-desk">
      <Styles />
      <div className="rs-sheet rs-fit" data-paper="" data-report={doc.id} data-look="1" style={{ padding: "4px 8px 12px" }}>
        <Header
          doc={doc}
          p={p}
          right={
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {docked && (
                <button
                  className="rs-btn"
                  data-float-open=""
                  onClick={float}
                  title="Float this report over the board, to read while you work"
                >
                  Float beside work
                </button>
              )}
              {live?.status === "done" && live.thinking.length > 0 && (
                <button className="rs-btn" onClick={playing ? stop : play}>
                  {playing ? "Show finished" : "Watch it compile"}
                </button>
              )}
            </div>
          }
        />
        <LibraryProvider doc={doc}>{(lit) => <Rail doc={doc} lit={lit} focus={focus} />}</LibraryProvider>
      </div>
    </div>
  );
}

const srcOf = (doc: ResearchDoc, id: string) => doc.sources.find((s) => s.id === id);

function Body({ s, doc, numbered }: { s: Section; doc: ResearchDoc; numbered?: Map<string, number> }) {
  return (
    <>
      <TermText text={s.body} className={s.status === "writing" ? "rs-writing" : undefined} />
      {numbered && (
        <div>
          {[...new Set(s.claims.flatMap((c) => c.sources))].map((id) => (
            <sup key={id} style={{ color: "var(--accent)", marginRight: 3 }}>
              [{numbered.get(id)}]
            </sup>
          ))}
        </div>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 4 }}>
        <SectionQuotes claims={s.claims.flatMap((c) => c.id ?? [])} sources={s.claims.flatMap((c) => c.sources)} />
      </div>
      {!numbered && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {[...new Set(s.claims.flatMap((c) => c.sources))].map((id) => (
            <SourceChip key={id} s={srcOf(doc, id)} />
          ))}
        </div>
      )}
    </>
  );
}

const numbersOf = (doc: ResearchDoc) => new Map<string, number>(doc.sources.map((x, i) => [x.id, i + 1]));

function Sections({
  doc,
  only,
  numbered,
  chips,
  focusedSectionId,
}: {
  doc: ResearchDoc;
  only?: Section[];
  numbered?: Map<string, number>;
  chips?: boolean;
  focusedSectionId?: string;
}) {
  return (
    <>
      {(only ?? doc.sections).map((s) => {
        const isFocused = focusedSectionId === s.id;
        return (
          <section
            key={s.id}
            data-section={s.id}
            data-focused={isFocused ? "true" : undefined}
            className={`rs-in ${s.status === "writing" ? "rs-glow" : ""}`}
            style={{
              borderRadius: 8,
              marginBottom: 14,
              ...(isFocused
                ? {
                    border: "1px solid oklch(0.82 0.14 85 / 0.65)",
                    boxShadow: "0 0 0 1px oklch(0.82 0.14 85 / 0.35), 0 0 18px oklch(0.82 0.14 85 / 0.18)",
                    background: "oklch(0.82 0.14 85 / 0.06)",
                    padding: "8px 12px",
                  }
                : undefined),
            }}
          >
            <h2 className="rs-h" style={{ fontSize: 17, margin: "8px 0 0" }}>
              {s.heading}
            </h2>
            <Body s={s} doc={doc} numbered={chips ? undefined : numbered} />
          </section>
        );
      })}
    </>
  );
}

const TABS = ["Report", "Thinking", "Models", "Glossary", "Next"] as const;
type Tab = (typeof TABS)[number];

/** The reading pane: the report, with its long parts a press away instead of stacked under it. */
function Reading({ doc, numbered, focus }: { doc: ResearchDoc; numbered?: Map<string, number>; focus?: ReportFocus }) {
  const [tab, setTab] = useState<Tab>("Report");
  const readingRef = useRef<HTMLElement>(null);
  const shown = TABS.filter((t) =>
    t === "Models" ? doc.models.length : t === "Glossary" ? doc.glossary.length : t === "Thinking" ? doc.thinking.length : true,
  );
  const now = doc.status === "working" ? doc.thinking[doc.thinking.length - 1] : undefined;

  const focusedSection = focus?.section ? doc.sections.find((s) => s.id === focus.section) : undefined;
  const focusedTerm = matchGlossaryTerm(doc, focus?.term);
  const focusedSource = focus?.source ? doc.sources.find((s) => s.id === focus.source) : undefined;

  const focusedSectionId = focusedSection?.id;
  const focusedTermId = focusedTerm?.id;

  useEffect(() => {
    if (focusedSectionId) {
      setTab("Report");
      const raf = requestAnimationFrame(() => {
        readingRef.current
          ?.querySelector(`[data-section="${escCss(focusedSectionId)}"]`)
          ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
      return () => cancelAnimationFrame(raf);
    }
    if (focusedTermId) {
      setTab("Glossary");
      const raf = requestAnimationFrame(() => {
        readingRef.current
          ?.querySelector(`[data-focused-term="${escCss(focusedTermId)}"]`)
          ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
      return () => cancelAnimationFrame(raf);
    }
    return undefined;
  }, [focusedSectionId, focusedTermId]);

  const bannerText = focusedSection
    ? `Focused section: ${focusedSection.heading}`
    : focusedTerm
      ? `Focused term: ${focusedTerm.term}`
      : focusedSource
        ? `Focused source: ${focusedSource.title}`
        : "";

  return (
    <article ref={readingRef} className="rs-pane rs-col" data-reading="">
      <div className="rs-tabs">
        {shown.map((t) => (
          <button key={t} type="button" className="rs-btn" data-part={t} aria-pressed={t === tab} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      {bannerText && (
        <div
          data-focus-banner=""
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            margin: "6px 12px 0",
            padding: "6px 10px",
            borderRadius: 8,
            border: "1px solid oklch(0.82 0.14 85 / 0.45)",
            background: "oklch(0.82 0.14 85 / 0.08)",
            fontSize: 12,
            color: "var(--fg)",
            flex: "none",
          }}
        >
          <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {bannerText}
          </span>
          {focus?.onClear && (
            <button
              type="button"
              className="rs-btn"
              data-focus-clear=""
              onClick={focus.onClear}
              style={{ padding: "2px 8px", fontSize: 11, flex: "none" }}
            >
              Clear
            </button>
          )}
        </div>
      )}
      {now && tab === "Report" && (
        <div style={{ padding: "6px 22px 0" }}>
          <ThoughtLine t={now} doc={doc} />
        </div>
      )}
      <div className="rs-scroll" style={{ padding: "6px 22px 16px" }}>
        {tab === "Report" && (
          <>
            {!isStudyTab(doc) && <ReportIdeas doc={doc} />}
            <Sections doc={doc} numbered={numbered} chips={!numbered} focusedSectionId={focusedSectionId} />
            {isStudyTab(doc) && <ReportIdeas doc={doc} />}
            <Closing doc={doc} style={{ marginTop: 18 }} />
          </>
        )}
        {tab === "Thinking" && (
          <div style={{ display: "grid", gap: 8 }}>
            {doc.thinking.map((t, i) => (
              <ThoughtLine key={i} t={t} doc={doc} big />
            ))}
          </div>
        )}
        {tab === "Models" && <Models />}
        {tab === "Glossary" && (
          <>
            {focusedTerm && (
              <div
                data-focused-term={focusedTerm.id}
                className="rs-pane rs-in"
                style={{
                  padding: "10px 14px",
                  marginBottom: 12,
                  border: "1px solid oklch(0.82 0.14 85 / 0.65)",
                  boxShadow: "0 0 0 1px oklch(0.82 0.14 85 / 0.35), 0 0 18px oklch(0.82 0.14 85 / 0.16)",
                  background: "oklch(0.82 0.14 85 / 0.08)",
                }}
              >
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--fg)" }}>{focusedTerm.term}</div>
                {focusedTerm.field && (
                  <div style={{ fontSize: 11, color: "var(--fg-faint)", marginTop: 1 }}>{focusedTerm.field}</div>
                )}
                <div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 4, color: "var(--fg)" }}>{focusedTerm.def}</div>
              </div>
            )}
            <Glossary />
          </>
        )}
        {tab === "Next" && <NextQueue />}
      </div>
    </article>
  );
}

function Sources({ lit, focusSource }: { lit?: string; focusSource?: string }) {
  const railRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!focusSource) return;
    const raf = requestAnimationFrame(() => {
      railRef.current
        ?.querySelector(`[data-sources] [data-source="${escCss(focusSource)}"]`)
        ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    return () => cancelAnimationFrame(raf);
  }, [focusSource]);
  return (
    <aside ref={railRef} className="rs-pane rs-col" data-rail="">
      <div className="rs-scroll" style={{ padding: 12 }}>
        <SourceList lit={lit} />
      </div>
    </aside>
  );
}

/** The research paper's layout (J picked A, the side rail, 6 Dec): one sheet, the text with a rail of sources the same height. */
function Rail({ doc, lit, focus }: { doc: ResearchDoc; lit?: string; focus?: ReportFocus }) {
  return (
    <div className="rs-body" data-columns="" style={{ gridTemplateColumns: "minmax(0,1fr) 320px" }}>
      <Reading doc={doc} numbered={numbersOf(doc)} focus={focus} />
      <Sources lit={lit ?? focus?.source} focusSource={focus?.source} />
    </div>
  );
}

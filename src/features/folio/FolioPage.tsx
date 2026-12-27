"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { hearOtherTabs } from "@/core/otherTabs";
import { isTypingTarget } from "@/core/lib/env";
import type { RouteProps } from "@/core/types";
import { fetchDoc } from "../research/live";
import { applyEdits, bytesOf, sectionsOf, shape, sourcesOf, toFolio, type Block, type Folio } from "./format";
import { clearEdits, editBlock, editsKey, readEdits, type PaperEdits } from "./edits";
import { SAMPLE } from "./sample";
import { CSS } from "./styles";

/* three.js arrives only when the object is asked for. */
const ObjectView = dynamic(() => import("./ObjectView").then((m) => m.ObjectView), { ssr: false });

type View = "page" | "slides" | "object";
const VIEWS: { id: View; label: string }[] = [{ id: "page", label: "Page" }, { id: "slides", label: "Slides" }, { id: "object", label: "Object" }];

const store = () => window.localStorage;

/** The paper for this address, with his edits (kept in this browser) laid over it. */
function useFolio(id: string) {
  const [base, setBase] = useState<Folio | null>(null);
  const [missing, setMissing] = useState(false);
  const [{ edits, unsaved }, setKept] = useState<PaperEdits>({ edits: {}, unsaved: {} });
  const key = editsKey(id);

  useEffect(() => {
    let live = true;
    setMissing(false);
    setBase(id ? null : SAMPLE);
    setKept(readEdits(store, key));
    /* The same paper edited, or reset, in another tab. */
    const deaf = hearOtherTabs(key, () => setKept((k) => readEdits(store, key, k.unsaved)));
    if (id) void fetchDoc(id).then((d) => { if (live) { if (d) setBase(toFolio(d)); else setMissing(true); } });
    return () => { live = false; deaf(); };
  }, [id, key]);

  const folio = useMemo(() => (base ? applyEdits(base, edits) : null), [base, edits]);
  return {
    folio,
    missing,
    edited: Object.keys(edits).length > 0,
    unsaved: Object.keys(unsaved).length > 0,
    edit: (b: string, text: string) => setKept(editBlock(store, key, unsaved, b, text)),
    reset: () => setKept(clearEdits(store, key)),
  };
}

/** The numbers a claim's marks show, in the order the sources are listed. */
const numbersOf = (f: Folio) => new Map(sourcesOf(f).map((s, i) => [s.id, i + 1]));

function Marks({ block, numbers }: { block: Block; numbers: Map<string, number> }) {
  return <>{block.refs?.length ? <sup className="fo-mark">{block.refs.map((r) => numbers.get(r) ?? 0).sort((a, b) => a - b).join(", ")}</sup> : null}</>;
}

/** One block of the page: its words, which become a box to type in when clicked. */
function Editable({ block, numbers, picked, onEdit }: { block: Block; numbers: Map<string, number>; picked: boolean; onEdit: (id: string, text: string) => void }) {
  const [open, setOpen] = useState(false);
  const cancelled = useRef(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (picked) ref.current?.scrollIntoView({ block: "center", behavior: "smooth" }); }, [picked]);

  return (
    <div ref={ref} className={`fo-block fo-${block.kind}${picked ? " fo-picked" : ""}`} data-block={block.id} onClick={() => { cancelled.current = false; setOpen(true); }}>
      {block.kind === "source" && <b className="fo-n">{numbers.get(block.id)}</b>}
      {open ? (
        <textarea
          autoFocus
          className="fo-input"
          defaultValue={block.text}
          onBlur={(e) => { if (!cancelled.current && e.target.value !== block.text) onEdit(block.id, e.target.value); setOpen(false); }}
          onKeyDown={(e) => {
            if (e.key === "Escape") { cancelled.current = true; e.currentTarget.blur(); }
            if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.blur(); }
          }}
        />
      ) : (
        <span>{block.text || "…"}<Marks block={block} numbers={numbers} /></span>
      )}
    </div>
  );
}

function Page({ folio, picked, onEdit }: { folio: Folio; picked: string | null; onEdit: (id: string, text: string) => void }) {
  const numbers = numbersOf(folio);
  const sources = sourcesOf(folio);
  const row = (b: Block) => <Editable key={b.id} block={b} numbers={numbers} picked={picked === b.id} onEdit={onEdit} />;
  return (
    <article className="fo-sheet" data-folio-page>
      <h1>{folio.title}</h1>
      <div className="fo-quiet">{[folio.authors.join(", "), folio.date].filter(Boolean).join(" · ")}</div>
      {folio.abstract && <p className="fo-abstract">{folio.abstract}</p>}
      {folio.blocks.filter((b) => b.kind !== "source").map(row)}
      {sources.length > 0 && <div className="fo-sources"><div className="fo-heading">Sources</div>{sources.map(row)}</div>}
    </article>
  );
}

function Slides({ folio }: { folio: Folio }) {
  const [at, setAt] = useState(0);
  const sections = sectionsOf(folio);
  const sources = sourcesOf(folio);
  const numbers = numbersOf(folio);
  const total = 1 + sections.length + (sources.length ? 1 : 0);
  const i = Math.min(at, total - 1);
  const go = (d: number) => setAt(Math.max(0, Math.min(total - 1, i + d)));
  const section = sections[i - 1];

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  return (
    <div className="fo-slides" data-folio-slides>
      <div className="fo-slide" data-slide={i} onClick={() => go(1)}>
        {i === 0 ? (
          <div className="fo-title"><h1>{folio.title}</h1><p>{folio.abstract}</p></div>
        ) : section ? (
          <>
            <h2>{section.head?.text || "Opening"}</h2>
            {section.blocks.map((b) => <div key={b.id} className={`fo-${b.kind}`}>{b.text}<Marks block={b} numbers={numbers} /></div>)}
          </>
        ) : (
          <>
            <h2>Sources</h2>
            {sources.map((s) => <div key={s.id} className="fo-source"><b className="fo-n">{numbers.get(s.id)}</b>{s.text}</div>)}
          </>
        )}
      </div>
      <div className="fo-row">
        <button className="fo-btn" aria-label="Previous slide" disabled={i === 0} onClick={() => go(-1)}>‹</button>
        <span className="fo-quiet">{i + 1} / {total}</span>
        <button className="fo-btn" aria-label="Next slide" disabled={i === total - 1} onClick={() => go(1)}>›</button>
      </div>
    </div>
  );
}

export function FolioPage({ params }: RouteProps) {
  const { folio, missing, edited, unsaved, edit, reset } = useFolio(params.id ?? "");
  const [view, setView] = useState<View>("page");
  const [picked, setPicked] = useState<string | null>(null);
  const parts = useMemo(() => (folio ? shape(folio) : []), [folio]);

  return (
    <div className="fo" data-folio>
      <style>{CSS}</style>
      <div className="fo-row fo-bar">
        {VIEWS.map((v) => (
          <button key={v.id} className="fo-btn" aria-pressed={view === v.id} onClick={() => { setView(v.id); setPicked(null); }}>{v.label}</button>
        ))}
        {folio && <span className="fo-quiet" data-folio-bytes>this paper: {bytesOf(folio).toLocaleString("en-GB")} bytes</span>}
        {unsaved && <span className="fo-quiet" role="status" data-folio-unsaved>Not saved: this browser is full. Your edit goes when you reload.</span>}
        {edited && <button className="fo-btn" onClick={reset}>Reset</button>}
      </div>
      {!folio ? (
        <div className="fo-quiet fo-scroll">{missing ? "No paper by that name." : "Opening…"}</div>
      ) : view === "page" ? (
        <div className="fo-scroll"><Page folio={folio} picked={null} onEdit={edit} /></div>
      ) : view === "slides" ? (
        <Slides folio={folio} />
      ) : (
        <div className={`fo-split${picked ? " fo-two" : ""}`}>
          <ObjectView parts={parts} picked={picked} onPick={setPicked} />
          {picked && (
            <div className="fo-scroll fo-beside">
              <button className="fo-btn fo-close" aria-label="Close the page" onClick={() => setPicked(null)}>×</button>
              <Page folio={folio} picked={picked} onEdit={edit} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

"use client";
import * as React from "react";
import doc from "./data/doc.json";
import { EDGE, Key, MADE, MONO, PIC, Row, SANS, Slide } from "./ui";

const paper: React.CSSProperties = { background: "#fffdf8", color: "#1b1d24", borderRadius: 8, padding: "20px 24px", maxHeight: 330, overflowY: "auto", font: "400 14.5px/1.55 Georgia, serif" };
const h1: React.CSSProperties = { font: "700 23px/1.2 Georgia, serif", margin: "0 0 8px" }, h2: React.CSSProperties = { font: "700 17px/1.3 Georgia, serif", margin: "14px 0 3px", color: "#1f3a5f" }, p0: React.CSSProperties = { margin: 0 };
const Body = () => <>{doc.sections.map((s) => <React.Fragment key={s.head}><h4 style={h2}>{s.head}</h4><p style={p0}>{s.body}</p></React.Fragment>)}</>;

export const Word = () => <article tabIndex={0} aria-label="The document" style={paper}><h3 style={h1}>{doc.title}</h3><p style={p0}>{doc.line}</p><img src={PIC} alt="" style={{ width: "100%", margin: "12px 0 0", borderRadius: 3 }} /><Body /></article>;

export const Pdf = () => <div tabIndex={0} aria-label="The page" style={{ maxHeight: 330, overflowY: "auto", borderRadius: 8 }}><img src="/samples/build-plan.webp" alt={`Build plan: ${doc.plan.join("; ")}`} style={{ width: "100%", display: "block" }} /></div>;

export function Deck() {
  const [i, setI] = React.useState(0);
  const s = doc.slides[i]!, pic = i === 0 || i === 2 ? "/samples/night.webp" : PIC;
  const go = (d: number) => setI((x) => Math.min(doc.slides.length - 1, Math.max(0, x + d)));
  return (<>
    <div data-sample-slide={i} tabIndex={0} aria-label={`Slide ${i + 1}: ${s.head}`} onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }} style={{ position: "relative", aspectRatio: "16 / 9", borderRadius: 8, overflow: "hidden", background: "#0b0f1e", color: "#f4f0e6", containerType: "inline-size", fontFamily: SANS }}>
      {i === 0 ? <><img src={pic} alt="" style={{ width: "100%", display: "block" }} /><b style={{ position: "absolute", left: "5%", bottom: "4%", fontSize: "5cqw", color: "#ffd58a" }}>{s.head}</b></> : <>
        <b style={{ position: "absolute", left: "5%", top: "9%", fontSize: "5cqw", color: "#ffd58a" }}>{s.head}</b>
        <ul style={{ position: "absolute", left: "5%", top: "29%", width: "40%", margin: 0, padding: 0, listStyle: "none", display: "grid", gap: "2.4cqw", fontSize: "3.1cqw", lineHeight: 1.25 }}>{s.points.map((t) => <li key={t}>{t}</li>)}</ul>
        <img src={pic} alt="" style={{ position: "absolute", right: "4%", top: "27%", width: "48%" }} /></>}
    </div>
    <Row><Key disabled={i === 0} onClick={() => go(-1)}>Back</Key><Key disabled={i === doc.slides.length - 1} onClick={() => go(1)}>Next</Key><span style={{ font: `600 12.5px ${SANS}` }}>{i + 1} of {doc.slides.length}</span></Row>
  </>);
}

export function Sheet() {
  const [rows, setRows] = React.useState(() => MADE.blocks.map((b) => ({ ...b })));
  const total = rows.reduce((a, r) => a + r.count, 0), stacks = rows.reduce((a, r) => a + Math.ceil(r.count / 64), 0);
  const cell: React.CSSProperties = { padding: "4px 8px", borderBottom: `1px solid ${EDGE}`, textAlign: "right", fontVariantNumeric: "tabular-nums" }, first: React.CSSProperties = { ...cell, textAlign: "left" };
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", font: `500 13px ${SANS}` }}>
      <thead><tr style={{ color: "#6cb8ff" }}><th style={first}>Block</th><th style={cell}>How many</th><th style={cell}>Stacks</th><th style={cell}>Share</th></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={r.name}><td style={first}>{r.name[0]!.toUpperCase() + r.name.slice(1)}</td><td style={cell}><input type="number" min={0} max={99999} aria-label={`How many ${r.name}`} value={r.count} onChange={(e) => setRows((x) => x.map((y, k) => (k === i ? { ...y, count: Math.min(99999, Math.max(0, Math.round(Number(e.target.value) || 0))) } : y)))} style={{ width: 72, textAlign: "right", background: "transparent", color: "inherit", border: 0, borderBottom: "1px dashed #6cb8ff", font: "inherit" }} /></td><td style={cell}>{Math.ceil(r.count / 64)}</td><td style={cell}>{total ? ((r.count / total) * 100).toFixed(1) : "0.0"}%</td></tr>)}</tbody>
      <tfoot><tr style={{ fontWeight: 800 }}><td style={first}>Total</td><td data-sample-total={total} style={cell}>{total.toLocaleString("en-US")}</td><td style={cell}>{stacks}</td><td style={cell}>{total ? "100%" : "0%"}</td></tr></tfoot>
    </table>
  );
}

export function Notes() {
  const [raw, setRaw] = React.useState(false);
  const text = `# ${doc.title}\n\n${doc.line}\n\n${doc.sections.map((s) => `## ${s.head}\n\n${s.body}\n`).join("\n")}\n## Build order\n\n${doc.plan.map((t, i) => `${i + 1}. ${t}`).join("\n")}`;
  return (<>
    {raw ? <pre tabIndex={0} style={{ margin: 0, maxHeight: 290, overflow: "auto", whiteSpace: "pre-wrap", font: `500 12.5px/1.55 ${MONO}` }}>{text}</pre> : <div tabIndex={0} style={{ maxHeight: 290, overflowY: "auto", font: `500 13.5px/1.55 ${SANS}` }}><h3 style={{ margin: "0 0 5px", fontSize: 17, fontWeight: 800 }}>{doc.title}</h3><p style={p0}>{doc.line}</p>{doc.sections.map((s) => <React.Fragment key={s.head}><h4 style={{ margin: "11px 0 2px", fontWeight: 800 }}>{s.head}</h4><p style={p0}>{s.body}</p></React.Fragment>)}<h4 style={{ margin: "11px 0 2px", fontWeight: 800 }}>Build order</h4><ol style={{ margin: 0, paddingLeft: 20, listStyle: "decimal" }}>{doc.plan.map((t) => <li key={t}>{t}</li>)}</ol></div>}
    <Row><Key on={!raw} colour="#6cb8ff" onClick={() => setRaw(false)}>Read</Key><Key on={raw} colour="#6cb8ff" onClick={() => setRaw(true)}>Raw</Key></Row>
  </>);
}

export const ClaudeDoc = () => (
  <div style={{ ...paper, fontFamily: SANS, fontSize: 13.5 }}>
    <h3 style={{ ...h1, fontFamily: SANS }}>{doc.title}</h3>
    <p style={p0}>The spider&apos;s cave sits just under the village, and the dashed line in the picture runs from the spider to the middle tower, so guard that tower first.</p>
    <p style={{ margin: "10px 0 0" }}>The doc goes on with a table of the five parts and a build list you can tick. It lives on Claude and only you can see it; Open takes you there.</p>
  </div>
);

export function Frame({ src, title, height, width }: { src: string; title: string; height: number; width?: number }) {
  return <iframe src={src} title={title} loading="lazy" sandbox="allow-scripts" style={{ display: "block", width: width ?? "100%", maxWidth: "100%", height, border: 0, borderRadius: 8, margin: "0 auto", background: "#0b0f1e" }} />;
}
export const Artifact = () => <Frame src="/samples/page.html" title="Under the village" height={720} />;
export function WebPage() {
  const [w, setW] = React.useState(0);
  return (<><Frame src="/samples/hero.html" title="A web page made from the picture" height={470} width={w || undefined} /><Row><Key on={!w} colour="#7dff8a" onClick={() => setW(0)}>Wide</Key><Key on={w > 0} colour="#7dff8a" onClick={() => setW(360)}>Phone</Key>{w ? <Slide label="Width" value={w} min={300} max={700} step={10} set={setW} /> : null}</Row></>);
}

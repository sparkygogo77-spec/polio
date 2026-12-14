"use client";
import * as React from "react";
import type { RouteProps } from "@/core/types";
import { VerdictButtons } from "@/features/verdict/VerdictButtons";
import { useVerdicts } from "@/features/verdict/verdictStore";
import { GROUPS, NOT_MADE, QUESTION, SAMPLES, ratedIn, type Group, type SampleKind } from "./kinds";
import { DIM, EDGE, INK, Key, PIC, SANS } from "./ui";
import * as P from "./Pictures";
import * as M from "./Moving";
import { Model, WorldMaker } from "./Three";
import * as S from "./Sounds";
import * as D from "./Documents";
import * as I from "./Interfaces";

const SHOW: Record<string, React.ComponentType> = {
  drawing: P.Drawing, retouch: P.Retouch, pixels: P.Pixels, icons: P.Icons, palette: P.Palette, diagram: P.Diagram, chart: P.Chart, textures: P.Textures, poster: P.Poster,
  gif: M.Gif, video: M.Video, effect: M.Effect, model: Model, world: WorldMaker, effects: S.SoundEffect, voice: S.Voice, tune: S.Tune,
  word: D.Word, pdf: D.Pdf, deck: D.Deck, sheet: D.Sheet, notes: D.Notes, doc: D.ClaudeDoc, artifact: D.Artifact, page: D.WebPage,
  change: I.CodeChange, commands: I.Commands, tasks: I.Tasks, question: I.Question, round: I.Round, checklist: I.Checklist, status: I.StatusLine, pins: I.Pins, game: I.Game,
};

/** One broken sample never takes the page with it. */
class Safe extends React.Component<{ children: React.ReactNode }, { bad: boolean }> {
  state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  render() { return this.state.bad ? <p data-sample-broken="">This one broke. The others still work.</p> : this.props.children; }
}

function Card({ s, colour }: { s: SampleKind; colour: string }) {
  const Show = SHOW[s.id]!, out = s.file?.startsWith("http");
  return (
    <article data-sample={s.id} style={{ gridColumn: s.wide ? "1 / -1" : undefined, minWidth: 0, display: "flex", flexDirection: "column", gap: 10, border: `1px solid ${EDGE}`, borderRadius: 12, padding: 13, background: "rgba(8,10,26,.55)" }}>
      <header style={{ display: "flex", gap: 10, alignItems: "baseline" }}>
        <h2 style={{ margin: 0, font: `800 15px ${SANS}`, color: colour, whiteSpace: "nowrap" }}>{s.name}</h2>
        <span style={{ flex: 1, minWidth: 0, color: DIM, font: `500 12.5px/1.35 ${SANS}` }}>{s.can}</span>
        {s.file ? <a data-sample-file="" href={s.file} {...(out ? { target: "_blank", rel: "noreferrer" } : { download: "" })} style={{ color: INK, font: `700 12.5px ${SANS}`, textDecoration: "underline", textUnderlineOffset: 3, whiteSpace: "nowrap" }}>{out ? "Open" : "Get file"}</a> : null}
      </header>
      <div style={{ display: "grid", gap: 10, alignContent: "start", flex: 1, minWidth: 0 }}><Safe><Show /></Safe></div>
      <footer data-sample-rate={s.id} style={{ borderTop: `1px solid ${EDGE}`, paddingTop: 9 }}><VerdictButtons question={QUESTION} option={s.id} size="small" subject={s.name} send={{ id: QUESTION, title: "Samples" }} /></footer>
    </article>
  );
}

const KEY = "polio.samples.group";
export function SamplesPage(_: RouteProps) {
  const [at, setAt] = React.useState<Group | "not">("pictures");
  React.useEffect(() => { try { const v = localStorage.getItem(KEY); if (v === "not" || GROUPS.some((g) => g.id === v)) setAt(v as Group | "not"); } catch { /* private window */ } }, []);
  const go = (g: Group | "not") => { setAt(g); try { localStorage.setItem(KEY, g); } catch { /* private window */ } };
  const rated = useVerdicts((s) => s.all[QUESTION]) ?? {};
  const group = GROUPS.find((g) => g.id === at), done = SAMPLES.filter((s) => rated[s.id]).length;
  return (
    <section data-samples={SAMPLES.length} style={{ containerType: "inline-size", color: INK, font: `500 13px ${SANS}`, minHeight: "100%" }}>
      <style>{"[data-samples-in]{display:grid;grid-template-columns:200px minmax(0,1fr);gap:18px;padding:16px 20px 28px;align-items:start}[data-samples-panel=from]{position:sticky;top:12px;display:grid;gap:7px}[data-samples-grid]{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,390px),1fr));gap:14px}@container (max-width:760px){[data-samples-in]{grid-template-columns:minmax(0,1fr)}[data-samples-panel=from]{position:static;grid-template-columns:repeat(auto-fit,minmax(130px,1fr))}[data-samples-panel=from]>figure{grid-column:1/-1;max-width:280px}}"}</style>
      <div data-samples-in="">
        <nav data-samples-panel="from" aria-label="Kinds of sample">
          <figure style={{ margin: "0 0 5px" }}><img src={PIC} alt="A blocky desert village on a cliff, with a spider in a lit cave under it" style={{ width: "100%", borderRadius: 8, display: "block" }} /><figcaption style={{ marginTop: 5, color: DIM, font: `500 12.5px/1.4 ${SANS}` }}>Everything here came from this one picture, your village over a spider&apos;s cave. {done} of {SAMPLES.length} rated.</figcaption></figure>
          {GROUPS.map((g) => { const n = ratedIn(g.id, rated); return <Key key={g.id} data-samples-group={g.id} on={at === g.id} colour={g.colour} onClick={() => go(g.id)} style={{ display: "flex", gap: 8, alignItems: "center", minHeight: 34, textAlign: "left" }}><span aria-hidden>{g.icon}</span><span style={{ flex: 1 }}>{g.name}</span><span title={`${n.done} of ${n.of} rated`} style={{ fontVariantNumeric: "tabular-nums", color: n.done === n.of ? "#7dff8a" : DIM }}>{n.done}/{n.of}</span></Key>; })}
          <Key data-samples-group="not" on={at === "not"} colour="#ff8a8a" onClick={() => go("not")} style={{ display: "flex", gap: 8, alignItems: "center", minHeight: 34, textAlign: "left" }}><span aria-hidden>🚫</span><span style={{ flex: 1 }}>Could not make</span><span style={{ color: DIM }}>{NOT_MADE.length}</span></Key>
        </nav>
        {group ? <div key={at} data-samples-grid="">{SAMPLES.filter((s) => s.group === group.id).map((s) => <Card key={s.id} s={s} colour={group.colour} />)}</div>
          : <div data-samples-not="" style={{ display: "grid", gap: 0 }}>{NOT_MADE.map((n) => <div key={n.name} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: "3px 18px", padding: "11px 2px", borderBottom: `1px solid ${EDGE}`, font: `500 13.5px/1.45 ${SANS}` }}><b style={{ color: "#ff9d9d" }}>{n.name}</b><span>{n.why}</span><span style={{ color: "#9dffb0" }}>{n.instead}</span></div>)}</div>}
      </div>
    </section>
  );
}

"use client";
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import type { RouteProps } from "@/core/types";
import { bandsFor, eventsFor, progressOf, type Matrix, type ResearchDoc, type TimelineEvent } from "./format";
import { useResearchDoc } from "./live";
import { useWorkspaceOwner } from "@/core/shell/workspacePages";
import { chatOf } from "./format";
import { bandColour, Closing, Header, SourceChip, Styles, Switch, ThoughtLine, useLook, useReplay } from "./parts";

/**
 * A timeline chat's timeline (📚 RESEARCH, J 29 Nov: "wikipedia timeline
 * interfaces that are scrollable and I can change the matrix of how it works
 * … like a virtual 3d manueverable and scrollable article / source book of
 * real sources and links start to finish while providing a consensus, thesis,
 * and ultimate summary"). Four looks: 1 Down (an article), 2 Across (a track
 * you drag), 3 Deep (a 3D corridor you fly and turn), 4 Book (a source book,
 * one era a spread). The matrix: where events sit (by date or even), bands
 * (era, theme, none) and depth (turning points, every event, the in-between).
 */
export const TIMELINE_LOOKS = [{ id: 1, name: "Down" }, { id: 2, name: "Across" }, { id: 3, name: "3D" }, { id: 4, name: "Book" }];

export function TimelinePage({ params }: RouteProps) {
  const id = params.id || "sample-bicycle-timeline";
  const { doc: live, reached } = useResearchDoc(id);
  const { view: doc, playing, play, stop } = useReplay(live, 1000);
  const [look, setLook] = useLook("polio.research.timelineLook", 3);
  const [m, setM] = useState<Matrix | null>(null);
  /* 🪟 WORKSPACE4: in the workspace, marks on this timeline go to the chat that writes it. */
  useWorkspaceOwner(chatOf(live), live?.title);
  if (!doc) return <div className="rs-page" style={{ padding: 24, color: "var(--fg-muted)" }}><Styles />{reached ? `No timeline called ${id} yet.` : "Reading the timeline…"}</div>;
  const matrix = m ?? doc.matrix;
  const set = (p: Partial<Matrix>) => setM({ ...matrix, ...p });
  return (
    <div className="rs-page" data-timeline={doc.id} data-look={look} style={{ padding: "4px 8px 40px" }}>
      <Styles />
      <Header doc={doc} p={progressOf(doc)} right={
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {live?.status === "done" && <button className="rs-btn" onClick={playing ? stop : play}>{playing ? "Show finished" : "Watch it gather"}</button>}
          <Switch label="Look" value={look} options={TIMELINE_LOOKS} onPick={setLook} />
        </div>
      } />
      <div data-matrix style={{ display: "flex", gap: 14, flexWrap: "wrap", padding: "0 16px 10px" }}>
        <Switch label="Place" value={matrix.scale} options={[{ id: "time", name: "By date" }, { id: "even", name: "Even" }]} onPick={(v) => set({ scale: v })} />
        <Switch label="Bands" value={matrix.group} options={[{ id: "era", name: "Era" }, { id: "theme", name: "Theme" }, { id: "none", name: "None" }]} onPick={(v) => set({ group: v })} />
        <Switch label="Depth" value={matrix.depth} options={[{ id: 1, name: "Turning points" }, { id: 2, name: "Events" }, { id: 3, name: "With in-between" }]} onPick={(v) => set({ depth: v })} />
      </div>
      <div style={{ padding: "0 16px" }}>
        {look === 1 && <Down doc={doc} m={matrix} />}
        {look === 2 && <Across doc={doc} m={matrix} />}
        {look === 3 && <Deep doc={doc} m={matrix} />}
        {look === 4 && <Book doc={doc} m={matrix} />}
        {doc.status === "working" && doc.thinking.length > 0 && <div className="rs-pane" style={{ padding: "8px 12px", marginTop: 10 }}><ThoughtLine t={doc.thinking[doc.thinking.length - 1]!} doc={doc} /></div>}
        <Closing doc={doc} style={{ marginTop: 14 }} />
      </div>
    </div>
  );
}

const yearText = (e: TimelineEvent) => e.date ?? (e.end ? `${e.year} to ${e.end}` : String(e.year));

function EventCard({ e, doc, hue, wide }: { e: TimelineEvent; doc: ResearchDoc; hue: number; wide?: boolean }) {
  return (
    <div data-event={e.id} className={`rs-pane rs-in ${e.status === "writing" ? "rs-glow" : ""}`}
      style={{ padding: e.between ? "8px 10px" : "10px 12px", borderStyle: e.between ? "dashed" : "solid", borderColor: e.between ? "var(--border)" : bandColour(hue, 0.55), opacity: e.between ? 0.92 : 1, width: wide ? undefined : 280 }}>
      <div style={{ fontSize: 11.5, fontWeight: 700, color: bandColour(hue) }}>{yearText(e)}{e.between ? " · in between" : ""}</div>
      <div className="rs-h" style={{ fontSize: e.weight === 3 ? 16 : 14, margin: "2px 0 4px", fontStyle: e.between ? "italic" : undefined }}>{e.title}</div>
      <div className={e.status === "writing" ? "rs-writing" : undefined} style={{ fontSize: 12.5, lineHeight: 1.5, color: "var(--fg-muted)" }}>{e.body}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 6 }}>{e.sources.map((s) => <SourceChip key={s} s={doc.sources.find((x) => x.id === s)} />)}</div>
    </div>
  );
}

/** Year → 0..1 along the whole span (by date), or by place in the list (even). */
function placer(list: TimelineEvent[], m: Matrix) {
  const lo = Math.min(...list.map((e) => e.year)), hi = Math.max(...list.map((e) => e.end ?? e.year));
  return (e: TimelineEvent, i: number) => (m.scale === "even" || hi === lo ? i / Math.max(1, list.length - 1) : (e.year - lo) / (hi - lo));
}

/** Look 1: an article that runs down the page, a year rail on the left, eras as headed bands. */
function Down({ doc, m }: { doc: ResearchDoc; m: Matrix }) {
  const bands = bandsFor(doc, m);
  return (
    <div style={{ display: "grid", gap: 18, maxWidth: 900 }}>
      {bands.map((b, bi) => (
        <section key={b.id} data-band={b.id}>
          <div className="rs-h" style={{ fontSize: 18, color: bandColour(bi), margin: "0 0 8px" }}>{b.name}</div>
          <div style={{ display: "grid", gap: m.scale === "time" ? 0 : 10, borderLeft: `2px solid ${bandColour(bi, 0.5)}`, marginLeft: 50 }}>
            {b.events.map((e, i) => {
              const gap = m.scale === "time" && i > 0 ? Math.min(60, 6 + (e.year - b.events[i - 1]!.year) * 3) : 0;
              return (
                <div key={e.id} style={{ position: "relative", paddingLeft: 18, marginTop: gap }}>
                  <span style={{ position: "absolute", left: -58, top: 10, width: 48, textAlign: "right", fontSize: 12, fontWeight: 700, color: bandColour(bi) }}>{e.year}</span>
                  <span style={{ position: "absolute", left: e.between ? -4 : -6, top: 12, width: e.between ? 6 : 10, height: e.between ? 6 : 10, borderRadius: 99, background: e.between ? "var(--bg)" : bandColour(bi), border: `2px solid ${bandColour(bi)}` }} />
                  <EventCard e={e} doc={doc} hue={bi} wide />
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

/** Look 2: one track across, eras as coloured bands above; drag or wheel to travel (no scroll bar). */
function Across({ doc, m }: { doc: ResearchDoc; m: Matrix }) {
  const bands = bandsFor(doc, m);
  const list = bands.flatMap((b, bi) => b.events.map((e) => ({ e, bi })));
  const at = placer(list.map((x) => x.e), m);
  const width = Math.max(1200, list.length * 230);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const wheel = (ev: WheelEvent) => { if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX)) { el.scrollLeft += ev.deltaY; ev.preventDefault(); } };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  return (
    <div ref={box} className="rs-noscroll rs-pane" style={{ overflowX: "auto", overflowY: "hidden", cursor: "grab", userSelect: "none" }}
      onPointerDown={(ev) => { drag.current = { x: ev.clientX, left: box.current!.scrollLeft }; }}
      onPointerMove={(ev) => { if (drag.current && box.current) box.current.scrollLeft = drag.current.left - (ev.clientX - drag.current.x); }}
      onPointerUp={() => { drag.current = null; }} onPointerLeave={() => { drag.current = null; }}>
      <div style={{ position: "relative", width, height: 470, padding: "0 40px" }}>
        <div style={{ position: "absolute", left: 40, right: 40, top: 232, height: 2, background: "var(--border-strong)" }} />
        {list.map(({ e, bi }, i) => {
          const x = 40 + at(e, i) * (width - 360);
          const up = i % 2 === 0;
          return (
            <div key={e.id} style={{ position: "absolute", left: x, top: up ? 8 : 250 }}>
              <span style={{ position: "absolute", left: 12, top: up ? 210 : -24, width: 10, height: 10, borderRadius: 99, background: e.between ? "var(--bg)" : bandColour(bi), border: `2px solid ${bandColour(bi)}` }} />
              <span style={{ position: "absolute", left: 16, top: up ? 160 : -18, width: 2, height: up ? 52 : 18, background: bandColour(bi, 0.4) }} />
              <div style={{ width: 260, maxHeight: 210, overflow: "hidden" }}><EventCard e={e} doc={doc} hue={bi} wide /></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Look 3: a 3D corridor. Events stand along the depth, alternating sides,
 * eras lit in their colour. Wheel or the arrow keys fly forward and back;
 * drag to turn the view. The nearest event is the one being read.
 */
function Deep({ doc, m }: { doc: ResearchDoc; m: Matrix }) {
  const list = useMemo(() => bandsFor(doc, m).flatMap((b, bi) => b.events.map((e) => ({ e, bi, band: b.name }))), [doc, m]);
  const at = placer(list.map((x) => x.e), m);
  const STEP = 420;
  const span = Math.max(1, list.length - 1) * STEP;
  const [z, setZ] = useState(0);
  const [turn, setTurn] = useState({ x: 6, y: -14 });
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; t: { x: number; y: number } } | null>(null);
  /* 🧺 SWEEPUP (NEONRESEARCH): ?fly= is applied once, when there is somewhere to fly, not again as events arrive. */
  const flown = useRef(false);
  useEffect(() => {
    if (flown.current || list.length < 2) return;
    const q = Number(new URLSearchParams(window.location.search).get("fly"));
    flown.current = true;
    if (q > 0 && q <= 1) setZ(q * span);
  }, [span, list.length]);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const wheel = (ev: WheelEvent) => { ev.preventDefault(); setZ((v) => Math.max(0, Math.min(span, v + ev.deltaY * 1.4))); };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [span]);
  const key = (ev: React.KeyboardEvent) => {
    if (ev.key === "ArrowUp" || ev.key === "ArrowRight") setZ((v) => Math.min(span, v + STEP));
    if (ev.key === "ArrowDown" || ev.key === "ArrowLeft") setZ((v) => Math.max(0, v - STEP));
  };
  /* 🧺 SWEEPUP (NEONRESEARCH): the nearest event by where it is drawn, which on the time scale is not every STEP. */
  const posOf = (i: number) => (m.scale === "even" ? i : at(list[i]!.e, i) * (list.length - 1)) * STEP;
  const near = list.reduce((best, _x, i) => (Math.abs(posOf(i) - z) < Math.abs(posOf(best) - z) ? i : best), 0);
  const down = (ev: RPointerEvent) => { drag.current = { x: ev.clientX, y: ev.clientY, t: turn }; };
  const move = (ev: RPointerEvent) => { const d = drag.current; if (d) setTurn({ x: Math.max(-25, Math.min(35, d.t.x - (ev.clientY - d.y) * 0.15)), y: Math.max(-50, Math.min(50, d.t.y + (ev.clientX - d.x) * 0.15)) }); };
  return (
    <div>
      <div ref={box} tabIndex={0} onKeyDown={key} onPointerDown={down} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerLeave={() => { drag.current = null; }}
        className="rs-pane" data-deep style={{ position: "relative", height: 560, overflow: "hidden", perspective: 900, perspectiveOrigin: "50% 40%", cursor: "grab", outline: "none", userSelect: "none" }}>
        <div style={{ position: "absolute", inset: 0, transformStyle: "preserve-3d", transform: `translateZ(${z - 260}px) rotateX(${turn.x}deg) rotateY(${turn.y}deg)`, transition: drag.current ? undefined : "transform 260ms ease-out" }}>
          <div style={{ position: "absolute", left: "50%", top: "62%", width: 4, height: span + 1200, marginLeft: -2, transformOrigin: "top", transform: "rotateX(90deg)", background: "linear-gradient(var(--accent), transparent)" }} />
          {list.map(({ e, bi }, i) => {
            const d = (m.scale === "even" ? i : at(e, i) * (list.length - 1)) * STEP;
            const side = i % 2 === 0 ? -1 : 1;
            const dist = Math.abs(d - z);
            return (
              <div key={e.id} style={{ position: "absolute", left: "50%", top: "18%", transformStyle: "preserve-3d",
                transform: `translate3d(${side * 190 - 140}px, 0, ${-d}px) rotateY(${side * -18}deg)`, opacity: d < z - 200 ? 0 : Math.max(0.15, 1 - dist / 2600), transition: "opacity 260ms" }}>
                <div style={{ fontSize: 46, fontWeight: 800, color: bandColour(bi, 0.85), textShadow: `0 0 18px ${bandColour(bi, 0.4)}`, marginBottom: 4 }}>{e.year}</div>
                <EventCard e={e} doc={doc} hue={bi} />
              </div>
            );
          })}
        </div>
        <div style={{ position: "absolute", left: 12, bottom: 10, right: 12, display: "flex", alignItems: "center", gap: 10, fontSize: 12, color: "var(--fg-muted)" }}>
          <span>{list[near]?.band} · {list[near]?.e.year}</span>
          <input type="range" min={0} max={span} value={z} onChange={(ev) => setZ(Number(ev.target.value))} aria-label="Travel through time" style={{ flex: 1, accentColor: "var(--accent)" }} onPointerDown={(ev) => ev.stopPropagation()} />
          <span>wheel or arrows fly · drag turns</span>
        </div>
      </div>
    </div>
  );
}

/** Look 4: a source book, one band to a spread: the events on the left page, its sources on the right. */
function Book({ doc, m }: { doc: ResearchDoc; m: Matrix }) {
  const bands = bandsFor(doc, m);
  const [page, setPage] = useState(0);
  const b = bands[Math.min(page, bands.length - 1)];
  useEffect(() => {
    /* 🧺 SWEEPUP (NEONRESEARCH): arrows typed into a box move the caret, not the page. */
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    const k = (ev: KeyboardEvent) => { if (typing(ev.target)) return; if (ev.key === "ArrowRight") setPage((p) => Math.min(bands.length - 1, p + 1)); if (ev.key === "ArrowLeft") setPage((p) => Math.max(0, p - 1)); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [bands.length]);
  if (!b) return null;
  const bi = bands.indexOf(b);
  const used = [...new Set(b.events.flatMap((e) => e.sources))].map((id) => doc.sources.find((s) => s.id === id)).filter(Boolean);
  const all = eventsFor(doc, m);
  return (
    <div>
      <div style={{ display: "flex", gap: 6, marginBottom: 8, flexWrap: "wrap" }}>
        {bands.map((x, i) => <button key={x.id} className="rs-btn" aria-pressed={i === bi} onClick={() => setPage(i)} style={i === bi ? { background: bandColour(i), borderColor: bandColour(i) } : undefined}>{x.name}</button>)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", minHeight: 520, borderRadius: 12, border: `1px solid ${bandColour(bi, 0.5)}`, boxShadow: `0 0 40px ${bandColour(bi, 0.12)}`, overflow: "hidden" }} data-book={b.id}>
        <div style={{ padding: "22px 26px", borderRight: `1px solid ${bandColour(bi, 0.35)}`, background: "oklch(0.16 0.02 var(--void-h) / .8)" }}>
          <div style={{ fontSize: 11, color: "var(--fg-faint)" }}>Chapter {bi + 1} of {bands.length} · {all.indexOf(b.events[0]!) + 1} to {all.indexOf(b.events[b.events.length - 1]!) + 1} of {all.length}</div>
          <div className="rs-h" style={{ fontSize: 24, color: bandColour(bi), margin: "4px 0 14px" }}>{b.name}</div>
          <div style={{ display: "grid", gap: 14 }}>
            {b.events.map((e) => (
              <div key={e.id} data-event={e.id} className="rs-in">
                <span style={{ fontWeight: 800, color: bandColour(bi) }}>{yearText(e)}</span> <b style={{ fontStyle: e.between ? "italic" : undefined }}>{e.title}</b>
                <div style={{ fontSize: 13, lineHeight: 1.55, color: "var(--fg-muted)" }}>{e.body}</div>
              </div>
            ))}
          </div>
        </div>
        <div style={{ padding: "22px 26px", background: "oklch(0.14 0.02 var(--void-h) / .8)" }}>
          <div className="rs-h" style={{ fontSize: 14, marginBottom: 10 }}>Sources for this chapter</div>
          <ol style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 8 }}>
            {used.map((s) => <li key={s!.id} style={{ fontSize: 13 }}><a href={s!.url} target="_blank" rel="noreferrer noopener" style={{ color: "var(--fg)" }}>{s!.title}</a> <span style={{ color: "var(--fg-faint)" }}>· {s!.publisher}</span><div style={{ fontSize: 11, color: "var(--fg-faint)", wordBreak: "break-all" }}>{s!.url}</div></li>)}
          </ol>
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 20 }}>
            <button className="rs-btn" disabled={bi === 0} onClick={() => setPage(bi - 1)}>Previous chapter</button>
            <button className="rs-btn" disabled={bi === bands.length - 1} onClick={() => setPage(bi + 1)}>Next chapter</button>
          </div>
        </div>
      </div>
    </div>
  );
}

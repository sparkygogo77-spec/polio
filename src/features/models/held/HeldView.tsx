"use client";
/**
 * 🎭 SKINFIT (J, 12 Dec 2026: "just asking is this meant to go on the hand of someone? i want to see items like these that are
 * used in hands in 1st person and third person views of steve or a villager skinned player doing the animations"; "wont be
 * rating some of the guns and questions until i have them in proper first person view examples and third or playability").
 *
 * One option of a round, three ways at once: alone, in your hands, on you. Under them its moves (it goes through them by
 * itself until you press one), the skin you wear, and one press to go and play with it.
 */
import * as React from "react";
import { Gamepad2, Pause, Play, Repeat } from "lucide-react";
import { Head } from "@/features/skins/SkinEditor";
import { looks, setWorn, useWorn } from "@/features/skins/worn";
import type { Feel } from "@/features/sandrounds/rules";
import { panes, type Pane } from "./fit";
import { HeldStage } from "./view";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.22)", CYAN = "#46e6ff", FONT = "700 11.5px Inter, system-ui, sans-serif";
const key: React.CSSProperties = { height: 26, minWidth: 26, padding: "0 9px", borderRadius: 7, color: "#fff", background: "rgba(255,255,255,.09)", border: `1px solid ${EDGE}`, font: FONT, cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5, whiteSpace: "nowrap", flex: "none" };
const on: React.CSSProperties = { color: "#04212a", background: CYAN, borderColor: CYAN };
const NAMES: Record<Pane["id"], string> = { alone: "By itself", first: "In your hands", third: "On you" };
const FOOT = 70;

export function HeldView({ url, name, clip, part, feel, label, onPlay, playWords = "Play with it", style, paused }: {
  url: string; name: string; /** the move this option is about (a round of moves) */ clip?: string; /** an attachment's own file, shown by itself */ part?: string; /** the shot's numbers now (a round's mix) */ feel?: Feel | null; label: string;
  /** One press: the sandbox, with it in your hand. */ onPlay?: () => void; playWords?: string; style?: React.CSSProperties;
  /** ⭐ RATEPANEL: Space on the round view holds it still (undefined: its own button only). */ paused?: boolean;
}) {
  const box = React.useRef<HTMLDivElement>(null), canvas = React.useRef<HTMLCanvasElement>(null), stage = React.useRef<HeldStage | null>(null);
  const [room, setRoom] = React.useState({ w: 0, h: 0 }), [, again] = React.useReducer((n: number) => n + 1, 0), [bad, setBad] = React.useState(""), [busy, setBusy] = React.useState(true);
  const worn = useWorn((s) => s.id); useWorn((s) => s.rev);
  React.useEffect(() => { if (paused !== undefined) stage.current?.pause(paused); }, [paused, busy]);
  React.useEffect(() => {
    let s: HeldStage;
    try { s = new HeldStage(canvas.current!); } catch { setBad("This browser will not draw 3D here."); return; }
    stage.current = s; s.onChange = again; (window as unknown as { __held?: unknown }).__held = { state: () => s.state(), go: (id: string) => s.go(id), side: (v: "behind" | "front") => s.setSide(v), pause: (v: boolean) => s.pause(v) };
    return () => { s.dispose(); if (stage.current === s) stage.current = null; };
  }, []);
  React.useEffect(() => { const el = box.current; if (!el) return; const fit = () => setRoom((r) => (r.w === el.clientWidth && r.h === el.clientHeight ? r : { w: el.clientWidth, h: el.clientHeight })); fit(); const o = new ResizeObserver(fit); o.observe(el); return () => o.disconnect(); }, []);
  const ph = Math.max(0, room.h), list = React.useMemo(() => (room.w > 40 && ph > 40 ? panes(room.w, ph) : []), [room.w, ph]);
  React.useEffect(() => { if (list.length) stage.current?.size(room.w, ph, list); }, [list, room.w, ph]);
  React.useEffect(() => { let live = true; setBusy(true); setBad(""); void stage.current?.show(url, name, { clip, part }).then((why) => { if (live) { setBusy(false); if (why) setBad(`That file did not open: ${why}`); } }); return () => { live = false; }; }, [url, name, clip, part]);
  React.useEffect(() => { stage.current?.setFeel(feel ?? null); }, [feel, busy]);
  const s = stage.current, skins = looks();
  /* a drag turns the view under the pointer; a page behind never takes it */
  const held = React.useRef<{ p: Pane["id"]; x: number; y: number } | null>(null);
  const paneAt = (e: { clientX: number; clientY: number }) => { const b = canvas.current!.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; return list.find((p) => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h)?.id ?? null; };
  React.useEffect(() => { const c = canvas.current; if (!c) return; const f = (e: WheelEvent) => { const p = paneAt(e); if (p && stage.current?.zoom(p, e.deltaY > 0 ? 1.1 : 1 / 1.1)) { e.preventDefault(); e.stopPropagation(); } }; c.addEventListener("wheel", f, { passive: false }); return () => c.removeEventListener("wheel", f); });
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const chip = (id: string, words: string, pressed: boolean, act: () => void, title: string) => <button key={id} type="button" data-held-move={id} aria-pressed={pressed} title={title} onClick={act} className="tactile" style={{ ...key, ...(pressed ? on : null) }}>{words}</button>;
  return (
    <div data-held-view={name} data-held-kind={s?.model?.kind ?? ""} data-held-now={s?.now?.id ?? ""} data-held-ready={!busy && !bad && s?.model?.url === url ? "1" : "0"} role="group" aria-label={`${label}: by itself, in your hands, and on you`} onPointerDown={stop} onPointerUp={stop} onDoubleClick={stop} onWheel={stop}
      style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0, minHeight: 0, overflow: "hidden", color: INK, font: FONT, textShadow: "none", ...style }}>
      <div ref={box} style={{ position: "relative", flex: "1 1 0", minHeight: 0, borderRadius: 9, overflow: "hidden", background: "#0c0a1c" }}>
        <canvas ref={canvas} data-held-canvas="" aria-label="Drag a view to turn it, the wheel comes nearer" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block", cursor: "grab", touchAction: "none" }}
          onPointerDown={(e) => { const p = paneAt(e); if (e.button !== 0 || !p) return; e.currentTarget.setPointerCapture(e.pointerId); held.current = { p, x: e.clientX, y: e.clientY }; }}
          onPointerMove={(e) => { const h = held.current; if (!h) return; stage.current?.drag(h.p, e.clientX - h.x, e.clientY - h.y); h.x = e.clientX; h.y = e.clientY; }}
          onPointerUp={() => { held.current = null; }} onPointerCancel={() => { held.current = null; }} />
        {list.map((p) => (
          <div key={p.id} data-held-pane={p.id} style={{ position: "absolute", left: p.x, top: p.y, width: p.w, height: p.h, pointerEvents: "none", borderRadius: 7, boxShadow: `inset 0 0 0 1px ${EDGE}` }}>
            <span style={{ position: "absolute", left: 7, top: 6, padding: "2px 7px", borderRadius: 6, background: "rgba(10,8,26,.72)", font: FONT }}>{NAMES[p.id]}</span>
            {p.id === "third" ? <button type="button" data-held-side={s?.side ?? "front"} title={s?.side === "front" ? "See him from behind" : "See him from the front"} onClick={() => s?.setSide(s.side === "front" ? "behind" : "front")} className="tactile" style={{ ...key, position: "absolute", right: 6, top: 5, height: 22, padding: "0 7px", pointerEvents: "auto", background: "rgba(10,8,26,.72)" }}>{s?.side === "front" ? "Front" : "Behind"}</button> : null}
          </div>
        ))}
        {bad || busy ? <span role="status" data-held-said="" style={{ position: "absolute", left: 10, bottom: 8, padding: "3px 9px", borderRadius: 7, background: "rgba(10,8,26,.85)", color: bad ? "#ffc9c9" : DIM }}>{bad || "Opening…"}</span> : null}
      </div>
      <div data-held-foot="" style={{ flex: "none", height: FOOT, display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gridTemplateRows: "30px 34px", gap: 6 }}>
        <div data-held-moves="" style={{ display: "flex", gap: 4, alignItems: "center", overflowX: "auto", scrollbarWidth: "none", minWidth: 0 }}>
          <button type="button" data-held-pause="" aria-label={s?.paused ? "Go on" : "Hold still"} title={s?.paused ? "Go on" : "Hold still"} onClick={() => s?.pause(!s.paused)} className="tactile" style={key}>{s?.paused ? <Play size={13} /> : <Pause size={13} />}</button>
          <button type="button" data-held-all="" aria-pressed={!!s?.touring} title="Every move, one after the other" onClick={() => s?.all()} className="tactile" style={{ ...key, ...(s?.touring ? on : null) }}><Repeat size={13} />All</button>
          {(s?.moves ?? []).map((m) => chip(m.id, m.label, !s!.touring && s!.now?.id === m.id, () => s!.go(m.id, true), m.clip ? `${m.label}: its own move (${m.clip})` : m.label))}
        </div>
        {onPlay ? <button type="button" data-held-play="" title="In the sandbox with it in your hand, in your skin. F5 shows you from behind" onClick={onPlay} className="tactile" style={{ ...key, gridColumn: 2, gridRow: "1 / 3", height: "100%", padding: "0 14px", color: "#06210f", background: "#4ff08f", border: 0, fontSize: 13, flexDirection: "column" }}><Gamepad2 size={20} />{playWords}</button> : null}
        <div data-held-skins="" role="group" aria-label="The skin you wear" style={{ display: "flex", gap: 4, alignItems: "center", overflowX: "auto", scrollbarWidth: "thin", minWidth: 0 }}>
          <span style={{ color: DIM, flex: "none" }}>Skin</span>
          {skins.map((l) => <button key={l.id} type="button" data-held-skin={l.id} aria-pressed={worn === l.id} aria-label={l.name} title={l.name} onClick={() => { setWorn(l.id); s?.wake(); }} className="tactile" style={{ flex: "none", padding: 1, borderRadius: 7, cursor: "pointer", background: "transparent", border: `2px solid ${worn === l.id ? CYAN : "transparent"}` }}><Head src={l.src} size={24} /></button>)}
          <a data-held-paint="" href="/builder/skins" target="_blank" rel="noreferrer" title="Paint your own in the skin editor" style={{ ...key, textDecoration: "none" }}>+ Paint one</a>
        </div>
      </div>
    </div>
  );
}

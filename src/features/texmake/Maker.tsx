"use client";
/**
 * 🎨 TEXMAKE (J, 11 Dec 2026: "over the background of my choice through right click wheel menu specture or texture
 * creation"): where he makes the ground behind his notes and a long prompt. Every move is on the ground at once and kept;
 * the strip on top shows it under words, for when no long prompt is up. Keep puts it in Mine.
 */
import * as React from "react";
import { Dices, X } from "lucide-react";
import { BLUE_FACE } from "@/features/studio/radial/popupPlace";
import { Spectrum } from "@/features/agents/panel/fontboard/Spectrum";
import { BOX_LIMITS, groundOf, loadNoteBox, setNoteBox, useNoteBox } from "@/features/agents/coordpanel/noteBox";
import { DARKS, FIRST_SPECTRUM, FIRST_TEXTURE, MOST, PAD, PATTERNS, SHAPES, SIZES, SPECTRUMS, colourAt, paintCss, spectrumCss, spread, toPad, type Paint, type Pattern, type SpectrumPaint, type TexturePaint } from "./paint";
import { keep, loadShelf, remember, samePaint, scrap, useShelf } from "./shelf";

const lab: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, fontSize: 11, color: "#cfe9f5" };
const chip = (on: boolean): React.CSSProperties => ({ fontSize: 10.5, padding: "1px 8px", borderRadius: 99, border: `1px solid ${on ? BLUE_FACE : "rgba(255,255,255,.25)"}`, background: on ? BLUE_FACE : "transparent", color: on ? "#04121c" : "#f6f1ff", cursor: "pointer" });
const edge = (on: boolean) => `2px solid ${on ? BLUE_FACE : "rgba(255,255,255,.22)"}`;
const Col = ({ children, ...rest }: { children: React.ReactNode } & Record<`data-${string}`, string>) => <div {...rest} style={{ display: "flex", flexDirection: "column", gap: 8 }}>{children}</div>;

/** Wears a paint: the ground changes now, and it is the one he goes on with. */
function wear(p: Paint) {
  const { solid } = useNoteBox.getState().box;
  setNoteBox({ paint: p, ...(solid > 0 ? {} : { solid: 0.9 }) });
  remember(p);
}

function useMaker() {
  React.useEffect(() => { loadNoteBox(); loadShelf(); }, []);
  return useNoteBox((s) => s.box);
}

/** The ground under a few words, with Keep on it. `p` is what Keep puts in Mine. */
function Shown({ p }: { p: Paint }) {
  const box = useNoteBox((s) => s.box);
  const kept = useShelf((s) => s.mine.some((m) => samePaint(m, p)));
  return (
    <div data-texmake-shown="" style={{ position: "relative", height: 62, borderRadius: 8, background: groundOf({ ...box, paint: p, solid: box.solid > 0 ? box.solid : 0.9 }), border: "1px solid rgba(255,255,255,.2)", padding: "6px 8px", boxSizing: "border-box", font: "600 12px/1.35 ui-monospace, Consolas, monospace", color: "#fff", textShadow: "0 0 3px #000, 0 0 6px #000, 0 1px 1px #000" }}>
      Your long prompt<br />reads over it like this
      <button type="button" data-texmake-keep="" aria-pressed={kept} title={kept ? "It is in Mine" : "Put it in Mine, to wear again"} onClick={() => { wear(p); keep(p); }}
        style={{ ...chip(kept), position: "absolute", right: 6, bottom: 6, background: kept ? BLUE_FACE : "#04121ccc", font: "600 10.5px system-ui, sans-serif", textShadow: "none" }}>{kept ? "Kept" : "Keep"}</button>
    </div>
  );
}

function Slide({ id, label, min, max, step, value, onChange }: { id: string; label: string; min: number; max: number; step: number; value: number; onChange: (n: number) => void }) {
  return <label style={lab}>{label}<input type="range" data-texmake-slide={id} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ width: 168, accentColor: BLUE_FACE }} /></label>;
}
function Depth({ p }: { p: Paint }) {
  const solid = useNoteBox((s) => s.box.solid);
  return (
    <>
      <Slide id="dark" label="Dark" min={DARKS[0]} max={DARKS[1]} step={0.05} value={p.dark} onChange={(dark) => wear({ ...p, dark })} />
      <Slide id="solid" label="Solid" min={0.1} max={BOX_LIMITS.solid[1]} step={0.05} value={solid} onChange={(n) => { wear(p); setNoteBox({ solid: n }); }} />
    </>
  );
}

/* ----------------------------------------------------------------- spectrum */
export function SpectrumMaker() {
  const box = useMaker();
  const last = useShelf((s) => s.spectrum);
  const p: SpectrumPaint = box.paint?.kind === "spectrum" ? box.paint : last ?? FIRST_SPECTRUM;
  const [pick, setPick] = React.useState(0);
  const bar = React.useRef<HTMLDivElement>(null);
  const i = Math.min(pick, p.stops.length - 1);
  const place = (x: number) => { const r = bar.current!.getBoundingClientRect(); return Math.round(Math.min(1, Math.max(0, (x - r.left) / r.width)) * 100) / 100; };
  const drag = (n: number, stops: SpectrumPaint["stops"]) => {
    setPick(n);
    const move = (e: PointerEvent) => wear({ ...p, stops: stops.map((s, k) => (k === n ? { ...s, at: place(e.clientX) } : s)) });
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  };
  return (
    <Col data-texmake="spectrum">
      <Shown p={p} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 4 }}>
        {SPECTRUMS.map((s) => {
          const stops = spread(s.stops), on = JSON.stringify(stops) === JSON.stringify(p.stops);
          return <button key={s.name} type="button" data-texmake-ready={s.name} aria-label={s.name} aria-pressed={on} title={s.name} onClick={() => { setPick(0); wear({ ...p, stops }); }} style={{ height: 24, borderRadius: 6, border: edge(on), background: spectrumCss({ ...FIRST_SPECTRUM, stops, dark: 0 }), cursor: "pointer" }} />;
        })}
      </div>
      <div ref={bar} data-texmake-bar="" title="Press the bar to add a colour; slide one along it"
        onPointerDown={(e) => { if (e.button !== 0 || e.target !== e.currentTarget || p.stops.length >= MOST) return; const at = place(e.clientX), stops = [...p.stops, { c: colourAt(p.stops, at), at }]; wear({ ...p, stops }); drag(stops.length - 1, stops); }}
        style={{ position: "relative", height: 20, margin: "2px 7px", borderRadius: 6, cursor: p.stops.length < MOST ? "copy" : "default", touchAction: "none", background: spectrumCss({ ...p, shape: "across", angle: 90, dark: 0 }) }}>
        {p.stops.map((s, n) => (
          <button key={n} type="button" data-texmake-stop={n} aria-pressed={n === i} aria-label={`Colour ${n + 1}`} onPointerDown={(e) => { if (e.button === 0) drag(n, p.stops); }}
            style={{ position: "absolute", left: `${s.at * 100}%`, top: -3, width: 14, height: 26, marginLeft: -7, padding: 0, borderRadius: 5, background: s.c, border: `2px solid ${n === i ? "#fff" : "rgba(255,255,255,.55)"}`, boxShadow: "0 0 0 1px #000", cursor: "ew-resize", touchAction: "none", zIndex: n === i ? 2 : 1 }} />
        ))}
      </div>
      <Spectrum key={i} value={p.stops[i]!.c} onChange={(c) => wear({ ...p, stops: p.stops.map((s, n) => (n === i ? { ...s, c } : s)) })} />
      <div style={lab}>
        <span style={{ display: "flex", gap: 4 }}>
          {SHAPES.map((s) => <button key={s} type="button" data-texmake-shape={s} aria-pressed={p.shape === s} onClick={() => wear({ ...p, shape: s })} style={chip(p.shape === s)}>{s[0]!.toUpperCase() + s.slice(1)}</button>)}
        </span>
        {p.stops.length > 2 ? <button type="button" data-texmake-stop-out="" title="Take this colour out" onClick={() => { setPick(Math.max(0, i - 1)); wear({ ...p, stops: p.stops.filter((_, n) => n !== i) }); }} style={chip(false)}>Take out</button> : null}
      </div>
      {p.shape !== "round" ? <Slide id="turn" label="Turn" min={0} max={360} step={5} value={p.angle} onChange={(angle) => wear({ ...p, angle })} /> : null}
      <Depth p={p} />
    </Col>
  );
}

/* ------------------------------------------------------------------ texture */
const PATTERN_WORDS: Record<Pattern, string> = { clouds: "Clouds", marble: "Marble", stars: "Stars", cracks: "Cracks", scales: "Scales", weave: "Weave", brushed: "Brushed metal", stripes: "Stripes", dots: "Dots", grain: "Grain", blocks: "Blocks", draw: "Draw your own, 16 by 16" };

export function TextureMaker() {
  const box = useMaker();
  const last = useShelf((s) => s.texture), pad = useShelf((s) => s.pad);
  const p: TexturePaint = box.paint?.kind === "texture" ? box.paint : last ?? FIRST_TEXTURE;
  const [pick, setPick] = React.useState(1);
  const [open, setOpen] = React.useState(false);
  const i = Math.min(pick, p.colors.length - 1);
  /* Draw opens on what he drew last, or on the pattern he was looking at, set down on the pad. */
  const drawn = () => p.draw ?? pad ?? toPad(p);
  const takeOut = () => {
    const colors = p.colors.filter((_, n) => n !== i);
    const draw = p.draw?.replace(/\d/g, (d) => String(Number(d) === i ? 0 : Number(d) > i ? Number(d) - 1 : Number(d)));
    setPick(Math.max(0, i - 1));
    wear({ ...p, colors, ...(draw ? { draw } : {}) });
  };
  return (
    <Col data-texmake="texture">
      <Shown p={p} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 4 }}>
        {PATTERNS.map((k) => {
          const on = p.pattern === k, next: TexturePaint = k === "draw" ? { ...p, pattern: k, draw: drawn() } : { ...p, pattern: k };
          return <button key={k} type="button" data-texmake-pattern={k} aria-label={PATTERN_WORDS[k]} aria-pressed={on} title={PATTERN_WORDS[k]} onClick={() => wear(next)}
            style={{ height: 34, borderRadius: 6, border: edge(on), background: paintCss({ ...next, dark: 0 }, 1, k === "draw" ? 32 : 64) ?? "#111", cursor: "pointer", display: "grid", placeItems: "center", color: "#fff", fontSize: 15, textShadow: "0 0 3px #000, 0 0 3px #000" }}>{k === "draw" ? "✎" : null}</button>;
        })}
      </div>
      {p.pattern === "draw" ? <Pad p={p} colour={i} /> : null}
      <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
        {p.colors.map((c, n) => (
          <button key={n} type="button" data-texmake-colour={n} aria-pressed={n === i} aria-label={`Colour ${n + 1}`} title={p.pattern === "draw" ? "Paint with it; press again to change it" : "Change this colour"} onClick={() => { setOpen(n === i ? !open : p.pattern === "draw" ? open : true); setPick(n); }}
            style={{ width: 24, height: 24, padding: 0, borderRadius: 6, background: c, border: edge(n === i), cursor: "pointer" }} />
        ))}
        {p.colors.length < MOST ? <button type="button" data-texmake-colour-add="" title="One more colour" onClick={() => { setPick(p.colors.length); setOpen(true); wear({ ...p, colors: [...p.colors, "#ffffff"] }); }} style={{ ...chip(false), borderStyle: "dashed" }}>+</button> : null}
        {p.colors.length > 2 && open ? <button type="button" data-texmake-colour-out="" title="Take this colour out" onClick={takeOut} style={chip(false)}>Take out</button> : null}
        {p.pattern !== "draw" ? <button type="button" data-texmake-again="" aria-label="Another one like it" title="Another one like it" onClick={() => wear({ ...p, seed: (p.seed * 7 + 13) % 99991 })} style={{ ...chip(false), marginLeft: "auto", display: "grid", placeItems: "center", height: 24 }}><Dices size={14} /></button> : null}
      </div>
      {open ? <Spectrum key={i} value={p.colors[i]!} onChange={(c) => wear({ ...p, colors: p.colors.map((x, n) => (n === i ? c : x)) })} /> : null}
      <Slide id="size" label="Size" min={SIZES[0]} max={SIZES[1]} step={1} value={p.size} onChange={(size) => wear({ ...p, size })} />
      <Depth p={p} />
    </Col>
  );
}

/** His own tile: press or drag to paint with the colour in hand; right press paints the first colour back. */
function Pad({ p, colour }: { p: TexturePaint; colour: number }) {
  const live = React.useRef(p); live.current = p;
  const brush = React.useRef<number | null>(null);
  const was = React.useRef(-1);
  const dab = (e: React.PointerEvent<HTMLDivElement>) => {
    if (brush.current === null) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * PAD), y = Math.floor(((e.clientY - r.top) / r.height) * PAD);
    if (x < 0 || y < 0 || x >= PAD || y >= PAD) { was.current = -1; return; }
    const to = y * PAD + x, from = was.current < 0 ? to : was.current, fx = from % PAD, fy = Math.floor(from / PAD);
    const d = (live.current.draw ?? toPad(live.current)).split("");
    /* A quick stroke skips squares between two moves: paint the line between them. */
    const n = Math.max(1, Math.abs(x - fx), Math.abs(y - fy));
    for (let k = 0; k <= n; k++) d[Math.round(fy + ((y - fy) * k) / n) * PAD + Math.round(fx + ((x - fx) * k) / n)] = String(brush.current);
    was.current = to;
    const draw = d.join("");
    if (draw === live.current.draw) return;
    live.current = { ...live.current, draw };
    wear(live.current);
  };
  const stop = () => { brush.current = null; was.current = -1; };
  const cells = (p.draw ?? "").split("");
  return (
    <div data-texmake-pad="" title="Drag to paint; right press rubs out" onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => { if (e.button !== 0 && e.button !== 2) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); brush.current = e.button === 2 ? 0 : colour; was.current = -1; dab(e); }}
      onPointerMove={dab} onPointerUp={stop} onPointerCancel={stop}
      style={{ alignSelf: "center", width: 192, height: 192, display: "grid", gridTemplateColumns: `repeat(${PAD}, 1fr)`, borderRadius: 4, overflow: "hidden", border: "1px solid rgba(255,255,255,.35)", cursor: "crosshair", touchAction: "none" }}>
      {cells.map((c, n) => <span key={n} style={{ background: p.colors[Number(c)] ?? p.colors[0], boxShadow: "inset 0 0 0 .5px rgba(255,255,255,.1)", pointerEvents: "none" }} />)}
    </div>
  );
}

/* --------------------------------------------------------------------- mine */
export function MineGrid() {
  const box = useMaker();
  const mine = useShelf((s) => s.mine);
  if (!mine.length) return <div data-texmake="mine" style={{ fontSize: 11.5, color: "#cfe9f5", lineHeight: 1.45 }}>Nothing here yet. Make a spectrum or a texture and press Keep on it.</div>;
  return (
    <div data-texmake="mine" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
      {mine.map((p) => {
        const on = samePaint(p, box.paint);
        return (
          <div key={JSON.stringify(p)} className="group" style={{ position: "relative" }}>
            <button type="button" data-texmake-mine={p.kind} aria-pressed={on} aria-label={p.kind === "spectrum" ? "Wear this spectrum" : "Wear this texture"} onClick={() => wear(p)}
              style={{ display: "block", width: "100%", height: 46, borderRadius: 7, border: edge(on), background: paintCss(p, 1, 64) ?? "#111", cursor: "pointer" }} />
            <button type="button" data-texmake-scrap="" aria-label="Throw it away" title="Throw it away" onClick={() => scrap(p)} className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
              style={{ position: "absolute", right: 3, top: 3, width: 16, height: 16, padding: 0, borderRadius: 5, display: "grid", placeItems: "center", color: "#fff", background: "#000c", border: 0, cursor: "pointer" }}><X size={11} /></button>
          </div>
        );
      })}
    </div>
  );
}

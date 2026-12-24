"use client";
/**
 * 📏 SIZECHART (J, 12 Dec 2026: "i need a way to create the size chart which should be side be side with the apex chart
 * saying what kills what"). Left: every mob on one ground line at true size; drag one up or down, or type its height.
 * Right: who kills whom (`ApexChart.tsx`). One chart (`chart.ts`) feeds both, the sandbox and the mod.
 */
import * as React from "react";
import type { RouteProps } from "@/core/types";
import { useWorkspaceOwner } from "@/core/shell/workspacePages";
import { useSandbox } from "@/features/creatures/sandbox";
import { openModel } from "@/features/models/float/open";
import { modelUrl } from "@/features/agents/coordpanel/files/data";
import { ApexChart } from "./ApexChart";
import { FIXED, clampH, dimsOf, modFile, r2, timesOf, traitsOf } from "./chart";
import { GROUND, Lineup, rulerStep, type Figure } from "./lineup";
import { askPair, openChart, redo, reread, resetAll, setHeight, undo, useChart } from "./store";
import { makeFixed, useMobs } from "./useMobs";
import { DIM, EDGE, GOLD, INK, SANS, box, key, tap } from "./look";

const GUTTER = 74;
const LAST = "polio.mobs.view.v1";

/** Opens two mobs side by side in the sandbox, still, at the chart's sizes. One of the sea never leads a land pair. */
export function standPair(project: string, a: string, b: string): boolean {
  const { chart } = useChart.getState();
  const [x, y] = traitsOf(a).lives === "water" && traitsOf(b).lives !== "water" ? [b, a] : [a, b];
  const mx = chart.mobs[x], my = chart.mobs[y];
  if (!mx || !my) return false;
  const A = { name: mx.name, url: modelUrl(project, mx.file), ext: "glb" as const }, B = { name: my.name, url: modelUrl(project, my.file), ext: "glb" as const };
  askPair(A.url, B.url);
  const f = (window as unknown as { __floatModels?: { sandbox?: (l: (typeof A)[]) => string | null } }).__floatModels;
  if (f?.sandbox) f.sandbox([A, B]);
  else { useSandbox.getState().open(A.url, [B]); openModel(A); }
  return true;
}

export function SizeChartPage(_: RouteProps) {
  useWorkspaceOwner("📏 SIZECHART", "📏 Size chart");
  return <div data-sizechart-page="" style={{ position: "relative", height: "100%", minHeight: "100%" }}><SizeChart /></div>;
}

export function SizeChart() {
  const lib = useMobs();
  const chart = useChart((s) => s.chart), past = useChart((s) => s.past.length), next = useChart((s) => s.next.length), kept = useChart((s) => s.kept);
  const root = React.useRef<HTMLDivElement>(null), host = React.useRef<HTMLDivElement>(null), canvas = React.useRef<HTMLCanvasElement>(null);
  const line = React.useRef<Lineup | null>(null), fixed = React.useRef<Figure[]>([]);
  const [sel, setSel] = React.useState<string | null>(null);
  const [hover, setHover] = React.useState<string | null>(null);
  /** the height under his hand while he drags */
  const [drag, setDrag] = React.useState<{ id: string; h: number } | null>(null);
  /** choosing two to stand together */
  const [two, setTwo] = React.useState<string[] | null>(null);
  const [said, setSaid] = React.useState("");
  const [wide, setWide] = React.useState(true);
  const [noGl, setNoGl] = React.useState(false);
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  /** he moved the view himself: it is no longer fitted for him */
  const mine = React.useRef(false);

  React.useEffect(() => {
    void openChart();
    const other = (e: StorageEvent) => { if (e.key === null || e.key.startsWith("polio.mobs")) reread(); };
    window.addEventListener("storage", other);
    return () => window.removeEventListener("storage", other);
  }, []);

  /* the picture */
  React.useEffect(() => {
    const el = host.current, cv = canvas.current;
    if (!el || !cv) return;
    let l: Lineup;
    try { l = new Lineup(cv); } catch { setNoGl(true); return; }
    line.current = l; fixed.current = makeFixed();
    l.onFrame = redraw;
    try { const v = JSON.parse(localStorage.getItem(LAST) ?? "null") as { x: number; ppb: number } | null; if (v && Number.isFinite(v.x) && v.ppb > 0) { l.view = v; mine.current = true; } } catch { /* fitted */ }
    (window as unknown as { __sizechart?: Lineup }).__sizechart = l;
    const seen = new ResizeObserver(() => { l.size(el.clientWidth - GUTTER, el.clientHeight); if (!mine.current) l.fit(); });
    seen.observe(el);
    const wheel = (e: WheelEvent) => {
      e.preventDefault(); e.stopPropagation();
      mine.current = true;
      if (e.ctrlKey || e.metaKey) l.zoom(Math.exp(-e.deltaY * 0.0022), e.clientX - cv.getBoundingClientRect().left);
      else l.look({ x: l.view.x + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / l.view.ppb });
      keepView(l);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => { seen.disconnect(); el.removeEventListener("wheel", wheel); l.dispose(); line.current = null; };
  }, []);
  React.useEffect(() => {
    const el = root.current;
    if (!el) return;
    const seen = new ResizeObserver(() => setWide(el.clientWidth >= 980));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);

  /* who stands there, smallest to biggest, at their sizes */
  const { figures, loaded } = lib;
  const selNow = React.useRef<string | null>(null);
  selNow.current = sel;
  React.useEffect(() => {
    const l = line.current;
    if (!l) return;
    const all = [...fixed.current, ...figures.current.values()];
    for (const f of all) { const m = chart.mobs[f.id]; f.k = m ? timesOf(m) : 1; }
    l.set(all.sort((a, b) => a.came.h * a.k - b.came.h * b.k || a.id.localeCompare(b.id)), !mine.current, selNow.current);
    if (!mine.current) l.fit();
  }, [chart, loaded, figures, noGl]);

  const press = (id: string) => {
    if (two) {
      if (!chart.mobs[id]) { setSaid("Pick two of your mobs: the villager is in the sandbox already"); return; }
      const now = two.includes(id) ? two.filter((x) => x !== id) : [...two, id];
      if (now.length === 2 && lib.project) { setTwo(null); setSaid(""); standPair(lib.project, now[0]!, now[1]!); return; }
      setTwo(now); return;
    }
    setSel(id);
  };
  const closeOn = (id: string) => { mine.current = true; line.current?.close([id]); if (line.current) keepView(line.current); press(id); };

  const down = (e: React.PointerEvent) => {
    const l = line.current, cv = canvas.current;
    if (!l || !cv || e.button !== 0) return;
    root.current?.focus({ preventScroll: true });
    const r = cv.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, ground = r.top + r.height - GROUND;
    const f = l.at(x0 - r.left, y0 - r.top), v0 = l.view.x, h0 = f ? f.came.h * f.k : 0, k0 = f?.k ?? 1;
    /* the point he took hold of follows his hand (one near the feet counts as a quarter up, so it never jumps) */
    const grab = Math.max(h0 * 0.25 * l.view.ppb, ground - y0, 1);
    let moved = false, h = h0;
    e.currentTarget.setPointerCapture(e.pointerId);
    const el = e.currentTarget as HTMLElement;
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
      moved = true;
      if (f && !f.fixed && !two && chart.mobs[f.id]) {
        h = clampH((h0 * Math.max(1, grab + (y0 - ev.clientY))) / grab);
        f.k = (k0 * h) / h0; l.draw(); setDrag({ id: f.id, h });
      } else { mine.current = true; l.look({ x: v0 - (ev.clientX - x0) / l.view.ppb }); }
    };
    const up = () => {
      el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up);
      if (!moved) { if (f && f.id !== "block") press(f.id); else if (!f) setSel(null); }
      else if (f && !f.fixed && !two && chart.mobs[f.id]) { setSel(f.id); setDrag(null); setHeight(f.id, h); } else keepView(l);
    };
    el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
  };
  const over = (e: React.PointerEvent) => { const l = line.current, r = canvas.current?.getBoundingClientRect(); if (!l || !r || e.buttons) return; const id = l.at(e.clientX - r.left, e.clientY - r.top)?.id ?? null; if (id !== hover) setHover(id); };
  const onKey = (e: React.KeyboardEvent) => {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
    const z = (e.ctrlKey || e.metaKey) && e.key.toLowerCase();
    if (z === "z" || z === "y") { e.preventDefault(); e.stopPropagation(); if (z === "y" || e.shiftKey) redo(); else undo(); }
  };

  const l = line.current, names = React.useMemo(() => new Map<string, string>([["block", "Block"], ...Object.entries(FIXED).map(([id, f]) => [id, f.name] as [string, string]), ...Object.entries(chart.mobs).map(([id, m]) => [id, m.name] as [string, string])]), [chart]);
  const m = sel ? chart.mobs[sel] : undefined, mob = lib.mobs.find((x) => x.id === sel);
  const h = drag && drag.id === sel ? drag.h : m ? dimsOf(m).h : 0;
  const d = m ? { h, l: r2((m.came.l * h) / m.came.h), w: r2((m.came.w * h) / m.came.h) } : sel && FIXED[sel] ? FIXED[sel].dims : null;
  const order = [...Object.entries(chart.mobs)].map(([id, x]) => ({ id, name: x.name, h: drag?.id === id ? drag.h : dimsOf(x).h, sized: !!x.height })).sort((a, b) => a.h - b.h);
  const anySized = order.some((x) => x.sized);
  const waiting = lib.mobs.length - lib.mobs.filter((x) => figures.current.has(x.id) || lib.bad[x.id]).length;
  const note = said || (two ? (two.length ? `${names.get(two[0]!)} and…` : "Press two mobs") : lib.state === "off" || lib.state === "old" ? "Your models come from the Helper on your PC: start it to see them here" : waiting ? `${lib.mobs.length - waiting} of ${lib.mobs.length} in` : kept === "saving" ? "Saving…" : kept === "pc" ? "Saved on your PC" : kept === "browser" ? "Saved in this browser (the Helper on your PC needs its update to keep the file)" : "");

  return (
    <div ref={root} data-sizechart={order.length} tabIndex={-1} onKeyDown={onKey} style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", gap: 10, padding: "10px 14px 12px", color: INK, font: `500 12.5px ${SANS}`, outline: "none", overflow: wide ? "hidden" : "auto" }}>
      <div data-sizechart-bar="" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, flex: "none" }}>
        <b style={{ font: `800 15px ${SANS}`, marginRight: 6 }}>Size chart</b>
        <button type="button" data-sizechart-undo="" disabled={!past} title="Undo (Ctrl+Z)" onClick={undo} {...tap} style={key(false, !past)}>Undo</button>
        <button type="button" data-sizechart-redo="" disabled={!next} title="Redo (Ctrl+Shift+Z)" onClick={redo} {...tap} style={key(false, !next)}>Redo</button>
        <button type="button" data-sizechart-fit="" title="Everyone in view. The wheel goes along the line, Ctrl+wheel goes nearer" onClick={() => { mine.current = false; try { localStorage.removeItem(LAST); } catch { /* fine */ } line.current?.fit(); }} {...tap} style={key()}>See all</button>
        <button type="button" data-sizechart-two="" aria-pressed={!!two} title="Press two mobs: they stand side by side in the sandbox at these sizes" onClick={() => { setSaid(""); setTwo(two ? null : []); }} {...tap} style={key(!!two)}>Stand two together</button>
        <button type="button" data-sizechart-reset-all="" disabled={!anySized} title="Every mob back to the size its model came with (Undo brings yours back)" onClick={resetAll} {...tap} style={key(false, !anySized)}>Reset all sizes</button>
        <ModFileKey />
        <span data-sizechart-note="" style={{ color: two || said ? GOLD : DIM, marginLeft: 4 }}>{note}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: wide ? "minmax(0, 1.25fr) minmax(430px, 1fr)" : "minmax(0, 1fr)", gridTemplateRows: wide ? "minmax(0, 1fr)" : "520px auto", gap: 12, flex: wide ? 1 : "none", minHeight: 0 }}>
        <section data-sizechart-panel="sizes" style={{ ...box, display: "flex", flexDirection: "column", minHeight: 0, minWidth: 0 }}>
          <div ref={host} data-sizechart-line="" onPointerDown={down} onPointerMove={over} onPointerLeave={() => setHover(null)} style={{ position: "relative", flex: 1, minHeight: 180, overflow: "hidden", touchAction: "none", cursor: hover && chart.mobs[hover] ? (two ? "pointer" : "ns-resize") : "grab" }}>
            {l ? <RulerLines l={l} /> : null}
            <canvas ref={canvas} data-sizechart-canvas="" style={{ position: "absolute", left: GUTTER, top: 0, width: `calc(100% - ${GUTTER}px)`, height: "100%", display: "block" }} />
            {l ? <Names l={l} names={names} sel={sel} hover={hover} two={two} drag={drag} /> : null}
            {noGl ? <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: DIM }}>This browser cannot draw 3D here. The sizes below still work.</div> : null}
          </div>
          <div data-sizechart-sel={sel ?? ""} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, minHeight: 44, padding: "6px 10px", borderTop: `1px solid ${EDGE}` }}>
            {sel && d ? (
              <>
                <b style={{ font: `800 14px ${SANS}` }}>{names.get(sel)}</b>
                {m ? <HeightBox key={sel} h={h} onSet={(v) => setHeight(sel, v)} /> : <span>{d.h} blocks tall</span>}
                <span data-sizechart-follow="" style={{ color: DIM }}>{d.l} long · {d.w} wide</span>
                {m ? <button type="button" data-sizechart-reset="" disabled={!m.height} title={`Back to the ${r2(m.came.h)} blocks its model came with`} onClick={() => setHeight(sel, null)} {...tap} style={key(false, !m.height)}>Reset to {r2(m.came.h)}</button> : null}
                {mob && mob.takes.length > 1 ? (
                  <select data-sizechart-take="" aria-label="Which version stands here" title="Which version of it stands here (your height stays)" value={mob.file} onChange={(e) => lib.show(sel, e.target.value)}
                    style={{ height: 26, maxWidth: 170, borderRadius: 7, border: `1px solid ${EDGE}`, background: "#100b1e", color: INK, font: `500 12px ${SANS}` }}>
                    {mob.takes.map((t) => <option key={t} value={t}>{t.split("/").pop()!.replace(/\.(glb|blend)$/, "").replace(/_/g, " ")}</option>)}
                  </select>
                ) : null}
              </>
            ) : <span style={{ color: DIM }}>Drag a mob up or down to size it, or press one to type its height</span>}
          </div>
          <div data-sizechart-list="" style={{ display: "flex", flexWrap: "wrap", gap: 4, padding: "0 10px 10px", maxHeight: 96, overflowY: "auto", flex: "none" }}>
            {order.map((x) => (
              <button type="button" key={x.id} data-sizechart-mob={x.id} aria-pressed={sel === x.id || !!two?.includes(x.id)} title={lib.bad[x.id] ? `${x.name}: ${lib.bad[x.id]}` : `Go to ${x.name}${x.sized ? " (your size)" : ""}`} onClick={() => closeOn(x.id)} {...tap}
                style={{ ...key(sel === x.id || !!two?.includes(x.id)), height: 24, padding: "0 8px", gap: 5, display: "inline-flex", alignItems: "center" }}>
                {x.name}<span style={{ color: x.sized ? GOLD : DIM, fontVariantNumeric: "tabular-nums" }}>{x.h}</span>
              </button>
            ))}
            {Object.entries(lib.bad).filter(([id]) => !chart.mobs[id]).map(([id, why]) => <span key={id} data-sizechart-bad={id} title={why} style={{ color: "#ff8b96", alignSelf: "center" }}>{lib.mobs.find((x) => x.id === id)?.name}: its file would not open</span>)}
          </div>
        </section>
        <ApexChart project={lib.project} onStand={(a, b) => { if (lib.project) standPair(lib.project, a, b); }} />
      </div>
    </div>
  );
}

const keepView = (l: Lineup) => { try { localStorage.setItem(LAST, JSON.stringify(l.view)); } catch { /* this visit only */ } };

/** Blocks and metres up the side, a faint line across at each. */
function RulerLines({ l }: { l: Lineup }) {
  const step = rulerStep(l.view.ppb), rows: number[] = [];
  for (let y = 0; y * l.view.ppb < l.height - GROUND - 22 && rows.length < 60; y = Math.round((y + step) * 1000) / 1000) rows.push(y);
  return (
    <div data-sizechart-ruler={step} aria-hidden style={{ position: "absolute", inset: 0, pointerEvents: "none", font: `600 10.5px ${SANS}`, fontVariantNumeric: "tabular-nums" }}>
      <span style={{ position: "absolute", left: 8, top: 4, color: GOLD }}>blocks</span><span style={{ position: "absolute", left: 47, top: 4, color: DIM }}>m</span>
      {rows.map((y) => {
        const top = l.height - GROUND - y * l.view.ppb;
        return (
          <React.Fragment key={y}>
            <span data-ruler-mark={y} style={{ position: "absolute", left: 0, right: 0, top, height: 1, background: y ? "rgba(190,200,255,.11)" : "rgba(190,200,255,.55)" }} />
            <span style={{ position: "absolute", left: 8, top: top - 14, color: GOLD }}>{y}</span><span style={{ position: "absolute", left: 47, top: top - 14, color: DIM }}>{y}</span>
          </React.Fragment>
        );
      })}
    </div>
  );
}

/** Names under the line where there is room (the one in hand always), and the height over the one he is on. */
function Names({ l, names, sel, hover, two, drag }: { l: Lineup; names: Map<string, string>; sel: string | null; hover: string | null; two: string[] | null; drag: { id: string; h: number } | null }) {
  const first = [drag?.id, hover, sel, ...(two ?? []), "steve"].filter(Boolean) as string[];
  const spots = l.figures.map((f) => ({ f, x: l.toPx(f.at, 0)[0], half: ((names.get(f.id)?.length ?? 4) * 6.4) / 2 + 5 })).filter((s) => s.x > s.half - 8 && s.x < l.width - s.half + 8);
  spots.sort((a, b) => (first.indexOf(b.f.id) >= 0 ? 1 : 0) - (first.indexOf(a.f.id) >= 0 ? 1 : 0) || b.f.wide * b.f.k - a.f.wide * a.f.k);
  const put: typeof spots = [];
  for (const s of spots) if (!put.some((p) => Math.abs(p.x - s.x) < p.half + s.half)) put.push(s);
  const on = l.figures.find((f) => f.id === (drag?.id ?? hover ?? sel)), top = on ? l.toPx(on.at, on.came.h * on.k) : null, w = on ? on.wide * on.k * l.view.ppb : 0;
  return (
    <div aria-hidden style={{ position: "absolute", left: GUTTER, right: 0, top: 0, bottom: 0, pointerEvents: "none", overflow: "hidden" }}>
      {put.map((s) => <span key={s.f.id} data-sizechart-name={s.f.id} style={{ position: "absolute", left: s.x, bottom: 7, transform: "translateX(-50%)", whiteSpace: "nowrap", font: `700 11px ${SANS}`, color: two?.includes(s.f.id) || s.f.id === (drag?.id ?? hover ?? sel) ? GOLD : INK }}>{names.get(s.f.id)}</span>)}
      {on && top ? (
        <span data-sizechart-top={on.id} style={{ position: "absolute", left: top[0] - Math.max(26, w / 2), width: Math.max(52, w), top: Math.max(18, top[1]) - 1, height: 2, background: GOLD }}>
          <b style={{ position: "absolute", left: "50%", bottom: 3, transform: "translateX(-50%)", whiteSpace: "nowrap", font: `800 12px ${SANS}`, color: GOLD }}>{r2(on.came.h * on.k)}</b>
        </span>
      ) : null}
    </div>
  );
}

function HeightBox({ h, onSet }: { h: number; onSet: (h: number) => void }) {
  const [text, setText] = React.useState<string | null>(null);
  const send = () => { const v = Number((text ?? "").replace(",", ".")); if (text !== null && Number.isFinite(v) && v > 0) onSet(clampH(v)); setText(null); };
  return (
    <label style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
      <input data-sizechart-height="" inputMode="decimal" aria-label="Height in blocks" value={text ?? String(h)} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setText(e.target.value)} onBlur={send}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); send(); e.currentTarget.blur(); } else if (e.key === "Escape") { e.stopPropagation(); setText(null); } }}
        style={{ width: 62, height: 26, borderRadius: 7, border: `1px solid ${GOLD}`, background: "#100b1e", color: INK, textAlign: "right", padding: "0 7px", font: `800 13px ${SANS}` }} />
      blocks tall
    </label>
  );
}

/** The mod's own file, copied. */
function ModFileKey() {
  const [done, setDone] = React.useState("");
  /* The wait that puts the label back: a new press starts it over, and it stops when the key goes. */
  const timer = React.useRef<number | null>(null);
  const stop = () => { if (timer.current !== null) { window.clearTimeout(timer.current); timer.current = null; } };
  React.useEffect(() => stop, []);
  const copy = () => { void navigator.clipboard?.writeText(JSON.stringify(modFile(useChart.getState().chart), null, 1)).then(() => setDone("Copied"), () => setDone("Copy was blocked")); stop(); timer.current = window.setTimeout(() => { timer.current = null; setDone(""); }, 2000); };
  return <button type="button" data-sizechart-modfile="" title="Copy the sizes and who kills whom as the file the mod reads" onClick={copy} {...tap} style={key()}>{done || "Copy for the mod"}</button>;
}

"use client";
/**
 * 🦕 MODELFLOOR (J, 11 Dec 2026): the models of a mod as one view. `floorRules.ts` has his words.
 *
 * Mobs: one floor, one line, biggest first. The wheel (or ‹ ›, the arrow keys, a press on a neighbour) brings the next
 * one into focus; the others leave, only the one before and the one after stay, at their true size. A press on the one
 * in focus opens its pane on the right: its course in 3D (drag to look round it), the time line, a chip of this very
 * moment to drag into a prompt, and its live animation map. The pane follows the focus down the line.
 *
 * Items: the same view, a bench instead of a line: an anvil seen from a player's eyes, each item arriving its own way.
 *
 * The stage and the pane each have their own pixels at every width (side by side when wide, one over the other when
 * narrow); nothing is laid over anything but the keys that sit on the models themselves.
 */
import * as React from "react";
import { create } from "zustand";
import { ChevronLeft, ChevronRight, Eye, LayoutGrid, Mountain, Pin, Rows3, X } from "lucide-react";
import { CoursePanel, useCourse, type CourseControl } from "@/features/animmap/course/CoursePanel";
import { sayNow, clock, courseAt, type Course } from "@/features/animmap/course/courseRules";
import { registerCanvasReader } from "@/features/markup/canvasShots";
import { sayInLine } from "@/features/home/kinds";
import { FloorStage, type FloorModel, type Hit, type Mode } from "./FloorStage";
import { LiveMap } from "./LiveMap";
import { benchFor, chipWords, gameLength } from "./floorRules";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";
const KEY = "polio.modelfloor.v1";

type Kept = { mode: Mode; whole: boolean; open: boolean; at: Record<Mode, string | null> };
const START: Kept = { mode: "mobs", whole: false, open: false, at: { mobs: null, items: null } };
const read = (): Kept => { if (typeof window === "undefined") return START; try { const k = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Kept>; return { ...START, ...k, at: { ...START.at, ...(k.at ?? {}) } }; } catch { return START; } };
/** What J last had on the floor, kept in this browser. */
export const useFloor = create<Kept & { set: (p: Partial<Kept>) => void }>((set, get) => ({
  ...read(),
  set: (p) => { set(p); try { const { set: _s, ...rest } = get(); void _s; localStorage.setItem(KEY, JSON.stringify(rest)); } catch { /* private window */ } },
}));
/** Brings a model into focus on the floor with its pane open (the Feed's creature tiles and the like). */
export function openOnFloor(id: string, mode: Mode = "mobs") { const s = useFloor.getState(); s.set({ mode, open: true, whole: false, at: { ...s.at, [mode]: id } }); }

const key = (on: boolean, tint: string): React.CSSProperties => ({ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, height: 28, padding: "0 10px", borderRadius: 8, cursor: "pointer", border: `1px solid ${on ? tint : EDGE}`, background: on ? `${tint}26` : "rgba(255,255,255,.05)", color: on ? INK : DIM, font: `700 12px ${SANS}`, whiteSpace: "nowrap", flex: "none" });
const round = (tint: string): React.CSSProperties => ({ ...key(false, tint), width: 28, padding: 0, borderRadius: 999 });
const blocks = (n: number) => `${Math.round(n * 10) / 10} block${Math.round(n * 10) / 10 === 1 ? "" : "s"}`;

type Hook = { state: () => unknown; focus: (id: string) => boolean; step: (dir: number) => void; open: (on: boolean) => void; mode: (m: Mode) => void };

export function ModelFloor({ mobs, items, tint, onSandbox, onCards, tools }: {
  mobs: readonly FloorModel[]; items: readonly FloorModel[]; tint: string;
  /** Opens a mob in the sandbox (the scene J is in). */ onSandbox?: (id: string) => void;
  /** Back to the cards (scrap, finish, takes). */ onCards?: () => void;
  /** The judging keys of a model (polish, verdicts), drawn in its pane. */ tools?: (id: string) => React.ReactNode;
}) {
  const kept = useFloor();
  const sizes = useCourse((s) => s.sizes);
  const wrap = React.useRef<HTMLDivElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const stage = React.useRef<FloorStage | null>(null);
  const hitEls = React.useRef<Map<string, HTMLButtonElement>>(new Map());
  const [off, setOff] = React.useState(false);
  /* 🧯 C117: a new canvas, for when the browser took this one's 3D picture and never gave it back. */
  const [made, remake] = React.useReducer((x: number) => x + 1, 0);
  const [, bump] = React.useReducer((x: number) => x + 1, 0);
  const [wide, setWide] = React.useState(true);
  const [shown, setShown] = React.useState<Hit[]>([]);
  const live = React.useRef({ seen: true, moved: false, wheel: 0, wheelAt: 0, last: "" });
  const mode: Mode = kept.mode === "items" && items.length ? "items" : mobs.length ? "mobs" : items.length ? "items" : "mobs";
  const list = mode === "mobs" ? mobs : items;

  /* The stage: made once, kept while the floor is up. */
  React.useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let s: FloorStage;
    try { s = new FloorStage(el); } catch (e) { console.warn("[modelfloor] no 3D picture", e); setOff(true); return; }
    stage.current = s;
    s.onChange = () => { const st = s.state(); const k = useFloor.getState(); if (st.focusId && k.at[st.mode] !== st.focusId) k.set({ at: { ...k.at, [st.mode]: st.focusId } }); bump(); };
    const unread = registerCanvasReader(el, () => s.picture());
    const hook: Hook = { state: () => ({ ...s.state(), open: useFloor.getState().open }), focus: (id) => s.focusId(id), step: (d) => s.step(d), open: (on) => useFloor.getState().set({ open: on }), mode: (m) => useFloor.getState().set({ mode: m }) };
    (window as unknown as { __modelFloor?: Hook }).__modelFloor = hook;
    let raf = 0, was = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - was) / 1000); was = now;
      if (document.hidden || !live.current.seen) return;
      if (!s.frame(dt)) return;
      /* The keys over the models follow the picture. */
      const hits = s.hits(), ids = hits.map((h) => h.id).join("|");
      for (const h of hits) { const b = hitEls.current.get(h.id); if (b) { b.style.transform = `translate(${Math.round(h.x)}px, ${Math.round(h.y)}px)`; b.style.width = `${Math.round(h.w)}px`; b.style.height = `${Math.round(h.h)}px`; } }
      if (ids !== live.current.last) { live.current.last = ids; setShown(hits); }
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); unread(); const w = window as unknown as { __modelFloor?: Hook }; if (w.__modelFloor === hook) delete w.__modelFloor; stage.current = null; live.current.last = ""; s.dispose(); };
  }, [made]);

  React.useEffect(() => { stage.current?.setSizes(sizes); }, [sizes, off, made]);
  React.useEffect(() => { const s = stage.current; if (!s) return; s.setMobs(mobs); s.setItems(items); s.setMode(mode); const want = kept.at[mode]; if (want) s.focusId(want); s.setWhole(kept.whole && mode === "mobs"); bump(); }, [mobs, items, mode, kept.at, kept.whole, off, made]); // eslint-disable-line react-hooks/exhaustive-deps

  /* The picture's size follows its box; off screen it rests. Narrow: the pane goes under the stage. */
  React.useEffect(() => {
    const el = box.current, outer = wrap.current;
    if (!el || !outer) return;
    const fit = () => { const r = el.getBoundingClientRect(); stage.current?.resize(Math.round(r.width), Math.round(r.height)); setWide(outer.clientWidth >= 920); };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el); ro.observe(outer);
    const io = new IntersectionObserver((es) => { live.current.seen = es.some((e) => e.isIntersecting); stage.current?.touch(); });
    io.observe(el);
    return () => { ro.disconnect(); io.disconnect(); };
  }, [off, made]);

  /* The wheel brings the next one into focus (one notch, one model); it does not scroll the page while over the floor. */
  React.useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      e.preventDefault();
      const L = live.current, now = performance.now();
      L.wheel += e.deltaY;
      if (Math.abs(L.wheel) < 30 || now - L.wheelAt < 140) return;
      L.wheelAt = now;
      stage.current?.step(L.wheel > 0 ? 1 : -1); L.wheel = 0;
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [off]);

  const st = stage.current?.state() ?? null;
  const focus = st ? list.find((m) => m.id === st.focusId) ?? null : null;
  const at = st ? st.focus : 0;
  const length = focus && mode === "mobs" ? (st!.lengths[at] ?? gameLength(focus.name, null, sizes[focus.id] ?? null)) : 0;
  const bench = focus && mode === "items" ? benchFor(focus.name) : null;
  const paneOn = kept.open && mode === "mobs" && !!focus;
  const drag = React.useRef<{ x: number; y: number } | null>(null);
  const press = (h: Hit) => { if (live.current.moved) return; if (!h.focus) { stage.current?.focusId(h.id); return; } if (mode === "mobs") kept.set({ open: !kept.open }); else { stage.current?.setLean(!stage.current.lean); bump(); } };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); stage.current?.step(1); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); stage.current?.step(-1); }
    else if (e.key === "Escape" && kept.open) { e.preventDefault(); kept.set({ open: false }); }
  };

  /* The pane's course: where it is now, for the chip and the live map. */
  const [now, setNow] = React.useState<{ course: Course | null; t: number }>({ course: null, t: 0 });
  const control = React.useRef<CourseControl | null>(null);
  React.useEffect(() => { setNow({ course: null, t: 0 }); }, [focus?.id]);
  const leg = now.course ? courseAt(now.course, now.t).leg : null;
  const says = focus && now.course && leg ? sayNow(focus.name, now.course, now.t) : "";

  const label = focus ? (mode === "mobs" ? `The floor: ${focus.name} in focus, ${blocks(length)} long, ${at + 1} of ${list.length} from the biggest` : `The bench: ${focus.name}, ${blocks(bench?.size ?? 0)} across, ${bench?.on === "ground" ? "dropped on the ground" : "on the anvil"}, seen from a player's eyes`) : "The floor";
  const H = wide ? "min(70vh, 620px)" : "min(56vh, 460px)";

  return (
    <div ref={wrap} data-model-floor={mode} data-floor-focus={focus?.id ?? ""} data-floor-open={paneOn ? "" : undefined} data-floor-wide={wide ? "" : undefined} style={{ display: "flex", flexDirection: "column", gap: 10, minWidth: 0 }}>
      <div data-floor-bar="" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span role="group" aria-label="What is on the floor" style={{ display: "flex", gap: 4 }}>
          <button type="button" data-floor-mode="mobs" aria-pressed={mode === "mobs"} disabled={!mobs.length} title="Your mobs in one line, biggest to smallest" onClick={() => kept.set({ mode: "mobs" })} style={key(mode === "mobs", tint)}>Mobs {mobs.length}</button>
          <button type="button" data-floor-mode="items" aria-pressed={mode === "items"} disabled={!items.length} title="Your items on the bench, seen from a player's eyes" onClick={() => kept.set({ mode: "items" })} style={key(mode === "items", tint)}>Items {items.length}</button>
        </span>
        <button type="button" data-floor-step="back" aria-label={mode === "mobs" ? "The bigger one" : "The one before"} title={mode === "mobs" ? "The bigger one (wheel up)" : "The one before (wheel up)"} disabled={at <= 0} onClick={() => stage.current?.step(-1)} style={{ ...round(tint), opacity: at <= 0 ? 0.4 : 1 }}><ChevronLeft size={14} /></button>
        <span data-floor-name="" style={{ display: "flex", alignItems: "baseline", gap: 8, minWidth: 0 }}>
          <span style={{ color: INK, font: `800 18px ${SANS}`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{focus?.name ?? (list.length ? "…" : "Nothing here yet")}</span>
          {focus ? <span data-floor-size="" style={{ color: DIM, font: `600 12px ${SANS}`, whiteSpace: "nowrap" }}>{mode === "mobs" ? `${blocks(length)} long` : `${blocks(bench?.size ?? 0)} across`} · {at + 1} of {list.length}</span> : null}
        </span>
        <button type="button" data-floor-step="on" aria-label={mode === "mobs" ? "The smaller one" : "The next one"} title={mode === "mobs" ? "The smaller one, in front of it (wheel down)" : "The next one (wheel down)"} disabled={at >= list.length - 1} onClick={() => stage.current?.step(1)} style={{ ...round(tint), opacity: at >= list.length - 1 ? 0.4 : 1 }}><ChevronRight size={14} /></button>
        <span style={{ flex: 1 }} />
        {mode === "mobs" ? (
          <>
            {focus ? <button type="button" data-floor-pin={focus.id} aria-pressed={!!st?.pinned.includes(focus.id)} title="Keep this one in view while you move along the line (several can stay)" onClick={() => stage.current?.pin(focus.id)} style={key(!!st?.pinned.includes(focus.id), tint)}><Pin size={13} />Keep in view{st?.pinned.length ? ` · ${st.pinned.length}` : ""}</button> : null}
            <button type="button" data-floor-whole="" aria-pressed={kept.whole} title="Every mob at once, the whole line" onClick={() => kept.set({ whole: !kept.whole })} style={key(kept.whole, tint)}><Rows3 size={13} />Whole line</button>
          </>
        ) : (
          <button type="button" data-floor-lean="" aria-pressed={!!st?.lean} title="Lean in over it" onClick={() => { stage.current?.setLean(!stage.current.lean); bump(); }} style={key(!!st?.lean, tint)}><Eye size={13} />Lean in</button>
        )}
        {onCards ? <button type="button" data-floor-cards="" title="The cards: takes, finish, scrap" onClick={onCards} style={key(false, tint)}><LayoutGrid size={13} />Cards</button> : null}
      </div>

      <div data-floor-split="" style={{ display: "grid", gridTemplateColumns: paneOn && wide ? "minmax(0, 1fr) minmax(380px, 46%)" : "minmax(0, 1fr)", gap: 12, alignItems: "start" }}>
        <div ref={box} data-floor-stage="" tabIndex={0} onKeyDown={onKey}
          onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; live.current.moved = false; }}
          onPointerMove={(e) => { const d = drag.current; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!live.current.moved && Math.abs(dx) + Math.abs(dy) < 5) return; live.current.moved = true; stage.current?.orbit(dx, dy); drag.current = { x: e.clientX, y: e.clientY }; }}
          onPointerUp={() => { drag.current = null; }} onPointerLeave={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
          onDoubleClick={(e) => { if (!(e.target as HTMLElement).closest("button")) stage.current?.resetLook(); }}
          style={{ position: "relative", height: H, minWidth: 0, borderRadius: 14, overflow: "hidden", background: "#0d1020", outline: "none", cursor: "grab", touchAction: "none", userSelect: "none" }}>
          <canvas key={made} ref={canvas} data-floor-canvas="" role="img" aria-label={label} style={{ display: "block", width: "100%", height: "100%" }} />
          {off ? <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: DIM, font: `600 13px ${SANS}` }}>This browser did not give a 3D picture.</span> : null}
          {!off && stage.current?.lost ? (
            <span data-floor-lost="" role="status" style={{ position: "absolute", inset: 0, zIndex: 2, display: "grid", placeContent: "center", justifyItems: "center", gap: 8, color: DIM, background: "#0d1020", font: `600 13px ${SANS}` }}>
              The browser took this 3D picture back for a moment.
              <button type="button" data-floor-remake="" onClick={remake} style={key(true, tint)}>Draw it again</button>
            </span>
          ) : null}
          {shown.map((h) => (
            <button key={h.id} type="button" ref={(b) => { if (b) hitEls.current.set(h.id, b); else hitEls.current.delete(h.id); }} data-floor-model={h.id} data-focus={h.focus ? "" : undefined}
              aria-label={h.focus ? (mode === "mobs" ? `${h.name}: ${kept.open ? "close its course" : "open its course and animation map"}` : `${h.name}: lean in`) : `${h.name}: bring it into focus`} title={h.focus ? (mode === "mobs" ? (kept.open ? h.name : `${h.name}: press to open its course and animation map`) : h.name) : h.name}
              onClick={() => press(h)}
              style={{ position: "absolute", left: 0, top: 0, width: Math.round(h.w), height: Math.round(h.h), transform: `translate(${Math.round(h.x)}px, ${Math.round(h.y)}px)`, padding: 0, border: "none", background: "transparent", cursor: "pointer", outlineOffset: -3, borderRadius: 10 }} />
          ))}
        </div>

        {paneOn && focus ? (
          <aside data-floor-pane={focus.id} style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
            <div data-floor-pane-head="" style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              {tools ? tools(focus.id) : null}
              <span style={{ flex: 1 }} />
              {onSandbox ? <button type="button" data-floor-sandbox={focus.id} title={`Open ${focus.name} in the sandbox, in the scene you are in`} onClick={() => onSandbox(focus.id)} style={key(false, tint)}><Mountain size={13} />Sandbox</button> : null}
              <button type="button" data-floor-close="" aria-label="Close its pane" title="Close (Esc)" onClick={() => kept.set({ open: false })} style={round(tint)}><X size={13} /></button>
            </div>
            <CoursePanel key={focus.url} model={focus} tint={tint} lean tall={wide ? 300 : 240} control={control} onNow={(course, t) => setNow((n) => (n.course === course && n.t === t ? n : { course, t }))} />
            {says ? (
              <div data-floor-chip-row="" data-markup-pass="" style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                <span draggable data-floor-chip="" role="button" tabIndex={0} title="Drag this moment into a prompt (or press: it goes into the line you type in). It says which move and second you mean."
                  onDragStart={(e) => { e.dataTransfer.setData("text/plain", chipWords(says)); e.dataTransfer.effectAllowed = "copy"; }}
                  onClick={() => sayInLine(chipWords(says))} onKeyDown={(e) => { if (e.key === "Enter") sayInLine(chipWords(says)); }}
                  style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0, height: 26, padding: "0 10px", borderRadius: 13, border: `1px solid ${tint}`, background: `${tint}22`, color: INK, font: `700 12px ${SANS}`, cursor: "grab", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  ⠿ {leg!.label} · {clock(now.t, true)}
                </span>
              </div>
            ) : null}
            <LiveMap course={now.course} t={now.t} tint={tint} onSeek={(x) => control.current?.seek(x, false)} />
          </aside>
        ) : null}
      </div>

      {list.length > 1 ? (
        <div data-floor-line={list.length} role="group" aria-label={mode === "mobs" ? "The line, biggest to smallest" : "The items"} style={{ display: "flex", alignItems: "flex-end", gap: 3, minHeight: 22 }}>
          {(st?.order ?? []).map((id, i) => {
            const m = list.find((x) => x.id === id); if (!m) return null;
            const len = st!.lengths[i] ?? 1, big = Math.max(...st!.lengths, 1);
            const on = i === at;
            return <button key={id} type="button" data-floor-dot={id} aria-pressed={on} aria-label={m.name} title={mode === "mobs" ? `${m.name} · ${blocks(len)} long` : m.name} onClick={() => stage.current?.focusAt(i)}
              style={{ flex: `${1 + 3 * Math.sqrt(len / big)} 1 0`, maxWidth: 120, height: Math.round(6 + 14 * Math.sqrt(len / big)), padding: 0, borderRadius: 3, border: "none", cursor: "pointer", background: on ? tint : st!.pinned.includes(id) ? `${tint}88` : "rgba(190,200,255,0.22)" }} />;
          })}
        </div>
      ) : null}
    </div>
  );
}

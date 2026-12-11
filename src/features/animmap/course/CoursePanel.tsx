"use client";
/**
 * 🎞 ANIMCOURSE (J, 10 Dec 2026): the course of the picked mob, in the animation map. Two scenarios: "The course"
 * (every move once, on open ground with a gate where each begins) and "Home ground" (the same mob living a day where
 * it would be in the game, the place made anew at every Helper restart).
 *
 * Under the picture: what is playing now in words (the move, its clip, how far in), the keys (back a move, back a
 * frame, play, on a frame, on a move, the speed, Mark up), the time line (one stretch a move, in its kind's colour,
 * with the slider under it) and every move as a small key that jumps to it: no icon a move, the course shows them.
 *
 * With Mark up on the course freezes where it is; the keys and the slider still take presses through Mark up's layer
 * (`data-markup-pass`), so J backs up to the frame he means, and the picture's own label names the move and the second
 * so the mark carries them.
 */
import * as React from "react";
import { create } from "zustand";
import { ChevronLeft, ChevronRight, Minus, Pause, PencilLine, Play, Plus, SkipBack, SkipForward } from "lucide-react";
import { openMarkup, useMarkup } from "@/features/markup/store";
import { registerCanvasReader } from "@/features/markup/canvasShots";
import { CourseStage, type View } from "./CourseStage";
import { KINDS, SCENARIOS, clock, courseAt, hop, nudge, sayNow, type Course, type Scenario } from "./courseRules";
import { HABITATS, habitatOf, type Size } from "./homeRules";
import { askGroundSeed, useGroundSeed } from "./groundSeed";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";
const KEY = "polio.animcourse.v1";
const SPEEDS = [0.25, 0.5, 1, 2] as const;

type Kept = { scenario: Scenario; speed: number; sizes: Record<string, Size>; moves: boolean };
const START: Kept = { scenario: "course", speed: 1, sizes: {}, moves: true };
const read = (): Kept => { if (typeof window === "undefined") return START; try { return { ...START, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Kept>) }; } catch { return START; } };
/** What J last chose for the course, kept in this browser. */
export const useCourse = create<Kept & { set: (p: Partial<Kept>) => void }>((set, get) => ({
  ...read(),
  set: (p) => { set(p); try { const { set: _s, ...rest } = get(); void _s; localStorage.setItem(KEY, JSON.stringify(rest)); } catch { /* private window */ } },
}));

const key = (on: boolean, tint: string): React.CSSProperties => ({ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, height: 28, padding: "0 10px", borderRadius: 8, cursor: "pointer", border: `1px solid ${on ? tint : EDGE}`, background: on ? `${tint}26` : "rgba(255,255,255,.05)", color: on ? INK : DIM, font: `700 12px ${SANS}`, whiteSpace: "nowrap", flex: "none" });
const round = (on: boolean, tint: string, big = false): React.CSSProperties => ({ ...key(on, tint), width: big ? 36 : 28, height: big ? 36 : 28, padding: 0, borderRadius: 999 });
const side = (v: number) => Math.max(0.25, Math.min(256, Math.round(v * 4) / 4));

type Hook = { state: () => unknown; seek: (t: number) => void; play: (on: boolean) => void };

/** What the floor's pane (🦕 MODELFLOOR) holds of a course: where it is now, and a hand on its time line. */
export type CourseControl = { seek: (t: number, pause?: boolean) => void };

export function CoursePanel({ model, tint, compact = false, lean = false, tall: tallPx, onNow, control }: {
  model: { id: string; name: string; url: string }; tint: string; compact?: boolean;
  /** 🦕 MODELFLOOR: beside the live animation map, which stands for the list of moves: the list is left off. */ lean?: boolean;
  /** The picture's height, when the place it stands in gives one. */ tall?: number;
  onNow?: (course: Course | null, t: number, playing: boolean) => void; control?: React.MutableRefObject<CourseControl | null>;
}) {
  const kept = useCourse();
  const seed = useGroundSeed();
  const markOn = useMarkup((s) => s.on);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const stage = React.useRef<CourseStage | null>(null);
  const [status, setStatus] = React.useState<"loading" | "ready" | "off">("loading");
  const [course, setCourse] = React.useState<Course | null>(null);
  const [own, setOwn] = React.useState<Size | null>(null);
  const [t, setT] = React.useState(0);
  const [playing, setPlaying] = React.useState(true);
  const [view, setView] = React.useState<View>("follow");
  const live = React.useRef({ t: 0, playing: true, speed: kept.speed, seen: true, mark: false });
  live.current.playing = playing; live.current.speed = kept.speed; live.current.mark = markOn;

  const habitat = habitatOf(model.name), H = HABITATS[habitat];
  const asked = kept.sizes[model.id] ?? null;
  /* A cave is dug to the size J gives: until he has, the home ground waits for it. */
  const waits = kept.scenario === "home" && H.asksSize && !asked;
  const [draft, setDraft] = React.useState<Size | null>(null);
  React.useEffect(() => { setDraft(null); }, [model.id]);

  React.useEffect(() => { void askGroundSeed(); }, [kept.scenario]);

  /* The model: opened once, kept while this mob is the picked one. */
  React.useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let gone = false;
    setStatus("loading"); setCourse(null); setOwn(null);
    let s: CourseStage;
    try { s = new CourseStage(el); } catch (e) { console.warn("[animcourse] no 3D picture", e); setStatus("off"); return; }
    stage.current = s;
    const unread = registerCanvasReader(el, () => s.picture());
    void s.load(model.url, model.name).then(() => { if (gone) return; setOwn({ ...s.own }); setStatus("ready"); }).catch((e) => { console.warn("[animcourse] the model did not open", e); if (!gone) setStatus("off"); });
    (window as unknown as { __animCourse?: Hook }).__animCourse = {
      state: () => ({ ...s.state(), playing: live.current.playing, status: s.state().ready ? "ready" : "loading" }),
      seek: (x) => { live.current.t = x; s.setTime(x); s.render(true); setT(s.t); },
      play: (on) => setPlaying(on),
    };
    return () => { gone = true; unread(); stage.current = null; s.dispose(); };
  }, [model.url, model.name]);

  /* The scenario: its legs and its ground (a home ground is made again when the Helper's start changes). */
  const sizeKey = asked ? `${asked.w}x${asked.h}x${asked.d}` : "";
  React.useEffect(() => {
    const s = stage.current;
    if (!s || status !== "ready" || waits) return;
    live.current.t = 0;
    s.t = 0;
    s.build(kept.scenario, { seed: `${seed.seed}:${model.id}`, size: kept.scenario === "home" && H.asksSize ? asked : null });
    setCourse(s.course); setT(0);
    s.render(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, kept.scenario, seed.seed, sizeKey, waits, model.id]);

  /* The picture's size follows its box; off screen it rests. */
  React.useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => { const r = el.getBoundingClientRect(); stage.current?.resize(Math.round(r.width), Math.round(r.height)); stage.current?.render(true); };
    fit();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(fit);
    ro?.observe(el);
    const io = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((es) => { live.current.seen = es.some((e) => e.isIntersecting); }, { rootMargin: "80px" });
    io?.observe(el);
    return () => { ro?.disconnect(); io?.disconnect(); };
  }, [status, waits]);

  /* The clock: runs while playing, seen, and Mark up is off; the readout follows it ten times a second. */
  React.useEffect(() => {
    let raf = 0, was = performance.now(), told = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - was) / 1000); was = now;
      const s = stage.current, L = live.current;
      if (!s || !s.course.legs.length || document.hidden || !L.seen) return;
      if (L.playing && !L.mark) {
        L.t += dt * L.speed;
        if (L.t >= s.course.seconds) L.t = 0;
        s.setTime(L.t);
        if (now - told > 100) { told = now; setT(L.t); }
      }
      s.render();
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const seek = (x: number, pause = true) => { const s = stage.current; if (!s) return; live.current.t = Math.max(0, Math.min(x, Math.max(0, s.course.seconds - 1e-3))); s.setTime(live.current.t); setT(live.current.t); if (pause) setPlaying(false); };
  const now = course ? courseAt(course, t) : null, leg = now?.leg ?? null;
  const says = course && leg ? sayNow(model.name, course, t) : `${model.name}: ${status === "loading" ? "opening its model" : "no moves to show"}`;
  const frozen = !playing || markOn;
  const drag = React.useRef<{ x: number; y: number } | null>(null);
  const when = seed.at ? new Date(seed.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
  const tall = tallPx ?? (compact ? 230 : 380);
  React.useEffect(() => { onNow?.(course, t, !frozen); }, [course, t, frozen]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => { if (!control) return; control.current = { seek: (x, pause = false) => seek(x, pause) }; return () => { control.current = null; }; });

  return (
    <section data-anim-course={model.id} data-course-scenario={kept.scenario} data-course-status={waits ? "asks-size" : status} data-course-frozen={frozen ? "" : undefined}
      style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 14, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.45)", minWidth: 0 }}>
      <div data-course-head="" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ color: INK, font: `800 16px ${SANS}` }}>{model.name} walks its moves</span>
        <span role="group" aria-label="Scenario" style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {SCENARIOS.map((s) => <button key={s.id} type="button" data-course-pick={s.id} aria-pressed={kept.scenario === s.id} title={s.words} onClick={() => kept.set({ scenario: s.id })} style={key(kept.scenario === s.id, tint)}>{s.label}</button>)}
        </span>
        <span style={{ flex: 1 }} />
        <span role="group" aria-label="Camera" style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          <button type="button" data-course-view="follow" aria-pressed={view === "follow"} title="The camera stays with the mob; drag the picture to look round it" onClick={() => { setView("follow"); stage.current?.setView("follow"); }} style={key(view === "follow", tint)}>With it</button>
          <button type="button" data-course-view="whole" aria-pressed={view === "whole"} title="The whole course from above, the mob somewhere on it" onClick={() => { setView("whole"); stage.current?.setView("whole"); }} style={key(view === "whole", tint)}>Whole course</button>
          <button type="button" data-course-zoom="in" aria-label="Closer" title="Closer" onClick={() => stage.current?.zoom(0.8)} style={round(false, tint)}><Plus size={13} /></button>
          <button type="button" data-course-zoom="out" aria-label="Further" title="Further" onClick={() => stage.current?.zoom(1.25)} style={round(false, tint)}><Minus size={13} /></button>
        </span>
      </div>

      {kept.scenario === "home" ? (
        <div data-course-home={habitat} style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", color: DIM, font: `600 12px ${SANS}` }}>
          <span style={{ color: INK }}>{H.name}:</span><span>{H.words}.</span>
          <span data-course-seed={seed.seed} data-course-seed-from={seed.from}>{seed.from === "helper" ? `Made when the Helper started at ${when}; a restart makes a new one.` : "No Helper answered, so this ground is for this visit; with the Helper it is made anew at every restart."}</span>
          {H.asksSize && asked ? <button type="button" data-course-size-change="" onClick={() => { setDraft(asked); kept.set({ sizes: Object.fromEntries(Object.entries(kept.sizes).filter(([k]) => k !== model.id)) }); }} style={key(false, tint)}>In game {asked.w} wide × {asked.h} tall × {asked.d} long blocks · change</button> : null}
        </div>
      ) : null}

      {waits ? (() => {
        const d = draft ?? (own ? { w: side(own.w), h: side(own.h), d: side(own.d) } : { w: 1, h: 1, d: 1 });
        const one = (k: keyof Size, label: string) => (
          <label style={{ display: "flex", alignItems: "center", gap: 4, color: DIM, font: `600 12px ${SANS}` }}>
            {label}
            <input type="number" data-course-size-side={k} min={0.25} max={256} step={0.25} value={d[k]} onChange={(e) => { /* The model keeps its shape: one side changed, the other two follow. */ const v = side(Number(e.target.value) || 0.25), f = v / d[k]; setDraft({ w: side(d.w * f), h: side(d.h * f), d: side(d.d * f), [k]: v }); }}
              style={{ width: 70, height: 28, padding: "0 6px", borderRadius: 7, border: `1px solid ${EDGE}`, background: "rgba(0,0,0,.35)", color: INK, font: `700 13px ${SANS}` }} />
          </label>
        );
        return (
          <div data-course-size-ask={model.id} style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 12, border: `1px dashed ${tint}88`, background: "rgba(0,0,0,.22)" }}>
            <span style={{ color: INK, font: `800 14px ${SANS}` }}>How big is {model.name} in the game?</span>
            <span style={{ color: DIM, font: `500 12px ${SANS}` }}>Its cave is dug to fit this, wider and higher than a cave made by the world, and {model.name} is shown at this size in it. In blocks; change one side and the others follow its shape.{own ? ` The model as made is ${side(own.w)} wide × ${side(own.h)} tall × ${side(own.d)} long.` : status === "loading" ? " Opening its model to read its own size…" : ""}</span>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              {one("w", "Wide")}{one("h", "Tall")}{one("d", "Long")}
              <button type="button" data-course-size-go="" disabled={status !== "ready"} onClick={() => kept.set({ sizes: { ...kept.sizes, [model.id]: d } })} style={{ ...key(true, tint), opacity: status === "ready" ? 1 : 0.5 }}>Dig its cave at this size</button>
            </div>
          </div>
        );
      })() : null}

      <div ref={box} data-course-box="" style={{ display: waits ? "none" : "block", width: "100%", height: tall, borderRadius: 10, overflow: "hidden", background: "#0d1020" }}>
        <canvas ref={canvas} data-anim-course-view={model.id} data-course-clip={leg?.clip ?? ""} data-course-t={t.toFixed(2)} role="img" aria-label={says} title="Drag to look round it; double-click puts the camera back"
          onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { const d = drag.current; if (!d) return; stage.current?.orbit(e.clientX - d.x, e.clientY - d.y); drag.current = { x: e.clientX, y: e.clientY }; }}
          onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}
          onDoubleClick={() => stage.current?.resetCamera()}
          style={{ display: "block", width: "100%", height: "100%", cursor: "grab", touchAction: "none" }} />
      </div>

      {waits ? null : (
        <>
          <div data-course-now={leg?.clip ?? ""} role="status" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", minHeight: 22, color: DIM, font: `600 12px ${SANS}` }}>
            {leg && course ? (
              <>
                <span aria-hidden style={{ width: 10, height: 10, borderRadius: 999, background: KINDS[leg.kind].colour, flex: "none" }} />
                <span style={{ color: INK, font: `800 14px ${SANS}` }}>{leg.label}</span>
                <span data-course-now-kind={leg.kind}>{KINDS[leg.kind].words}</span>
                <span>move {leg.n} of {course.legs.length}</span>
                <span data-course-now-clip="" style={{ fontFamily: "ui-monospace, monospace" }}>{leg.clip}</span>
                {leg.carried ? <span title="The file made this gait on the spot, so the course carries it forward at its body's pace">carried by the course</span> : null}
                <span style={{ flex: 1 }} />
                <span data-course-clock="">{now!.into.toFixed(2)} s of {leg.seconds.toFixed(2)} s · {clock(t, true)} of {clock(course.seconds, true)}</span>
              </>
            ) : <span>{status === "off" ? "The model did not open." : status === "loading" ? "Opening the model…" : "This model has no moves yet."}</span>}
          </div>

          <div data-course-keys="" data-markup-pass="" style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <button type="button" data-course-hop="back" aria-label="Back a move" title="Back to the start of this move, then the one before" disabled={!course} onClick={() => course && seek(hop(course, t, -1))} style={round(false, tint)}><SkipBack size={13} /></button>
            <button type="button" data-course-nudge="back" aria-label="Back a frame" title="Back one frame" disabled={!course} onClick={() => course && seek(nudge(course, t, -1))} style={round(false, tint)}><ChevronLeft size={14} /></button>
            <button type="button" data-course-play="" aria-pressed={!frozen} aria-label={frozen ? "Play" : "Pause"} title={markOn ? "Frozen while Mark up is on" : frozen ? "Play" : "Pause"} disabled={!course || markOn} onClick={() => setPlaying(!playing)} style={{ ...round(true, tint, true), opacity: markOn ? 0.5 : 1 }}>{frozen ? <Play size={15} /> : <Pause size={15} />}</button>
            <button type="button" data-course-nudge="on" aria-label="On a frame" title="On one frame" disabled={!course} onClick={() => course && seek(nudge(course, t, 1))} style={round(false, tint)}><ChevronRight size={14} /></button>
            <button type="button" data-course-hop="on" aria-label="On a move" title="On to the next move" disabled={!course} onClick={() => course && seek(hop(course, t, 1))} style={round(false, tint)}><SkipForward size={13} /></button>
            <span role="group" aria-label="Speed" style={{ display: "flex", gap: 4, marginLeft: 6 }}>
              {SPEEDS.map((s) => <button key={s} type="button" data-course-speed={s} aria-pressed={kept.speed === s} title={`${s}× speed`} onClick={() => kept.set({ speed: s })} style={key(kept.speed === s, tint)}>{s === 0.25 ? "¼" : s === 0.5 ? "½" : s}×</button>)}
            </span>
            <span style={{ flex: 1 }} />
            {markOn ? <span data-course-marking="" style={{ color: INK, font: `700 12px ${SANS}` }}>Frozen for Mark up: your mark is told this move and second</span>
              : <button type="button" data-course-mark="" title="Freezes this frame and opens Mark up: draw or write on it, and the note is told which move this is and the second it is at" disabled={!course} onClick={() => { setPlaying(false); openMarkup(); }} style={key(true, tint)}><PencilLine size={13} />Note this frame</button>}
          </div>

          <div data-course-line="" data-markup-pass="whole" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <div data-course-stretches={course?.legs.length ?? 0} style={{ display: "flex", height: 14, borderRadius: 4, overflow: "hidden", background: "rgba(255,255,255,.06)" }}>
              {course?.legs.map((l) => (
                <button key={l.n} type="button" data-course-stretch={l.clip} data-on={leg?.n === l.n ? "" : undefined} aria-label={`Move ${l.n}: ${l.label}`} title={`${l.n}. ${l.label} (${KINDS[l.kind].words}, ${l.seconds.toFixed(1)} s)`} onClick={() => seek(l.at)}
                  style={{ flex: `${l.seconds} 1 0`, minWidth: 2, height: "100%", padding: 0, border: "none", borderRight: "1px solid rgba(10,8,26,.9)", background: KINDS[l.kind].colour, opacity: leg?.n === l.n ? 1 : 0.5, cursor: "pointer" }} />
              ))}
            </div>
            <input type="range" data-course-slider="" aria-label={`${model.name}'s course, seconds`} aria-valuetext={says} min={0} max={course ? Math.max(0.01, course.seconds - 0.001) : 1} step={0.01} value={Math.min(t, course ? course.seconds : 0)} disabled={!course}
              onChange={(e) => seek(Number(e.target.value))} style={{ width: "100%", margin: 0, accentColor: tint }} />
          </div>

          {course?.legs.length && !lean ? (
            <details data-course-moves="" open={kept.moves} onToggle={(e) => { const o = (e.currentTarget as HTMLDetailsElement).open; if (o !== kept.moves) kept.set({ moves: o }); }}>
              <summary style={{ cursor: "pointer", color: DIM, font: `700 11px ${SANS}`, letterSpacing: ".06em", textTransform: "uppercase" }}>{course.legs.length} moves, {clock(course.seconds)} · press one to go to it</summary>
              <div data-markup-pass="" style={{ display: "flex", flexWrap: "wrap", gap: 4, paddingTop: 6 }}>
                {course.legs.map((l) => (
                  <button key={l.n} type="button" data-course-move={l.clip} aria-pressed={leg?.n === l.n} title={`${l.clip}: ${KINDS[l.kind].words}, ${l.seconds.toFixed(1)} s`} onClick={() => seek(l.at)}
                    style={{ display: "flex", alignItems: "center", gap: 5, height: 22, padding: "0 8px", borderRadius: 999, cursor: "pointer", border: `1px solid ${leg?.n === l.n ? KINDS[l.kind].colour : EDGE}`, background: leg?.n === l.n ? `${KINDS[l.kind].colour}33` : "rgba(255,255,255,.04)", color: leg?.n === l.n ? INK : DIM, font: `600 11px ${SANS}`, whiteSpace: "nowrap" }}>
                    <span aria-hidden style={{ width: 7, height: 7, borderRadius: 999, background: KINDS[l.kind].colour }} />{l.n}. {l.label}
                  </button>
                ))}
              </div>
            </details>
          ) : null}
          {course?.out.length && !lean ? (
            <details data-course-out={course.out.length}>
              <summary style={{ cursor: "pointer", color: DIM, font: `600 11px ${SANS}` }}>{course.out.length} clips are not on the course</summary>
              <ul style={{ margin: "4px 0 0", paddingLeft: 18, color: DIM, font: `500 11px ${SANS}` }}>{course.out.map((o) => <li key={o.clip}><span style={{ fontFamily: "ui-monospace, monospace" }}>{o.clip}</span>: {o.why}</li>)}</ul>
            </details>
          ) : null}
        </>
      )}
    </section>
  );
}

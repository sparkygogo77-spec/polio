"use client";
/**
 * 📺 TESTBOX (J, 6 Dec 2026: "I want to watch these tests happen full screen or within a box of my customization so i can
 * freeze and markup and resize what im seeing the agents do but with my shaders and everything and it doesnt have to
 * restart everytime").
 *
 * A box over any Builder page (the sandbox too): the game tests with their last result on the left, the picked one played
 * on the right. What plays is said on the picture: a recording (his game's frames when the recorder ran there: his
 * shaders) or the test replayed in the Builder from its own script (simulated: the Builder's look). Play, pause, step a
 * tick, scrub; Mark up freezes the tick and the pen's lines go to the coordinator as a press naming the test and the tick.
 * Resized by its corner, moved by its head, full screen by its button; it opens where no panel is.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { shownInterval } from "@/core/lib/atRest";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Pause, PenLine, Play, Send, Trash2, X } from "lucide-react";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { useMarkup } from "@/features/markup/store";
import { LAYERS } from "@/core/layers";
import { frameWords, simulate } from "./sim";
import { ZOMBIES } from "@/features/zombies/numbers";
import { AVOID, freeSpot, panelBoxes } from "./place";
import { closeTestBox, frameUrl, pickTest, refreshTests, setFull, setRect, useTestBox, type Rect } from "./store";
import { View3D, type View3DHandle } from "./View3D";
import type { TestEntry } from "./types";

const TICKS_PER_SECOND = 20;
const SPEEDS = [1, 0.5, 0.25] as const;
/** How long Send waits for the Helper before saying so (the press carries a picture). */
const SEND_WAIT_MS = 15_000;
type Stroke = [number, number][];

/** What the picture is, in J's words, for the line over it. */
const sourceWords = (rec: boolean, t: TestEntry) => rec
  ? t.recordedIn === "game" ? "Recording from your game: your shaders" : "Recording from the test client"
  : "Simulated in the Builder from the test's script: the Builder's look, not your shaders";

export function TestBox() {
  const { open, full, rect, picked, tests, from } = useTestBox();
  const box = useRef<HTMLDivElement>(null);

  /* No restart: while open, the Helper's list is asked for again every 4 s (a changed test file shows up). */
  useEffect(() => {
    if (!open) return;
    void refreshTests();
    const id = shownInterval(() => void refreshTests(), 4000);
    return () => window.clearInterval(id);
  }, [open]);

  /* First open (or a saved spot now off screen): the biggest free spot clear of every panel. */
  useEffect(() => {
    if (!open || full) return;
    const v = { w: window.innerWidth, h: window.innerHeight };
    const offScreen = rect && (rect.x + 80 > v.w || rect.y + 40 > v.h || rect.x + rect.w < 80 || rect.y < 0);
    if (rect && !offScreen) return;
    const spot = freeSpot(v, panelBoxes(AVOID, box.current)) ?? { x: Math.max(8, v.w - 568), y: 56, w: Math.min(560, v.w - 16), h: Math.min(400, v.h - 64) };
    setRect(spot);
  }, [open, full, rect]);

  if (!open || typeof document === "undefined") return null;
  const r: Rect = rect ?? { x: 8, y: 56, w: 560, h: 400 };
  const t = tests.find((x) => x.name === picked) ?? tests[0];
  const style: React.CSSProperties = full
    ? { position: "fixed", inset: 0, zIndex: LAYERS.fullscreen }
    : { position: "fixed", left: r.x, top: r.y, width: r.w, height: r.h, zIndex: LAYERS.panel + 1 };

  return createPortal(
    <div ref={box} data-testbox={full ? "full" : "box"} data-corner-avoid="" style={style}
      className="flex flex-col overflow-hidden rounded-xl border border-border/60 bg-background/90 text-foreground shadow-[0_0_24px_-6px_rgba(99,102,241,0.55)] backdrop-blur-md">
      <Head full={full} from={from} rect={r} />
      <div className="flex min-h-0 flex-1">
        <List tests={tests} picked={t?.name ?? ""} />
        {t ? <Player key={t.name} test={t} /> : <div className="grid flex-1 place-items-center text-sm text-muted-foreground">No tests yet</div>}
      </div>
      {!full && <Corner rect={r} />}
    </div>,
    document.body,
  );
}

/** The head: the name, where the list came from, full screen and close. Dragging it moves the box. */
function Head({ full, from, rect }: { full: boolean; from: "helper" | "samples"; rect: Rect }) {
  const drag = useRef<{ x: number; y: number; r: Rect } | null>(null);
  return (
    <div data-testbox-head="" className="flex h-8 shrink-0 cursor-move select-none items-center gap-2 border-b border-border/50 px-2 text-xs"
      onPointerDown={(e) => { if (full || (e.target as Element).closest("button")) return; drag.current = { x: e.clientX, y: e.clientY, r: rect }; (e.currentTarget as Element).setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { const d = drag.current; if (!d) return; setRect({ ...d.r, x: Math.max(0, Math.min(window.innerWidth - 80, d.r.x + e.clientX - d.x)), y: Math.max(0, Math.min(window.innerHeight - 32, d.r.y + e.clientY - d.y)) }); }}
      onPointerUp={() => { drag.current = null; }}>
      <span aria-hidden>📺</span>
      <span className="font-medium">Tests</span>
      <span data-testbox-from={from} className="truncate text-muted-foreground" title={from === "helper" ? "From your PC: a changed test shows up here on its own" : "The Helper doesn't list tests yet: these are TESTVIEW's three, with their last game result"}>
        {from === "helper" ? "live from your PC" : "samples"}
      </span>
      <span className="flex-1" />
      <button type="button" data-testbox-full="" aria-pressed={full} title={full ? "Back to the box (Esc)" : "Full screen"} aria-label={full ? "Leave full screen" : "Full screen"}
        className="grid size-6 place-items-center rounded-md hover:bg-accent" onClick={() => setFull(!full)}>
        {full ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
      </button>
      <button type="button" data-testbox-close="" title="Close" aria-label="Close the test box" className="grid size-6 place-items-center rounded-md hover:bg-accent" onClick={closeTestBox}>
        <X className="size-3.5" />
      </button>
    </div>
  );
}

/** The tests, each with its last game result (green pass, red fail, grey never run). */
function List({ tests, picked }: { tests: TestEntry[]; picked: string }) {
  return (
    <ul data-testbox-list="" className="w-40 shrink-0 overflow-y-auto border-r border-border/50 p-1 text-xs">
      {tests.map((t) => {
        const res = t.last?.result;
        const dot = res === "pass" ? "bg-emerald-500" : res === "fail" ? "bg-rose-500" : "bg-zinc-500";
        return (
          <li key={t.name}>
            <button type="button" data-testbox-item={t.name} data-testbox-last={res ?? "none"} aria-pressed={t.name === picked}
              title={`${t.script.title}${t.last ? `\nLast run: ${res} (${t.last.ran ?? "game"}${t.last.at ? `, ${t.last.at.slice(5, 16).replace("T", " ")}` : ""})` : "\nNot run in the game yet"}`}
              className={`flex w-full items-start gap-1.5 rounded-md px-1.5 py-1 text-left hover:bg-accent ${t.name === picked ? "bg-accent" : ""}`}
              onClick={() => pickTest(t.name)}>
              <span className={`mt-1 size-2 shrink-0 rounded-full ${dot}`} aria-label={res ?? "not run"} />
              <span className="min-w-0">
                <span className="block truncate font-medium">{t.name.replace(/_/g, " ")}</span>
                <span className="line-clamp-2 text-[10px] leading-tight text-muted-foreground">{t.script.title}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** The bottom-right corner: drag to resize. */
function Corner({ rect }: { rect: Rect }) {
  const drag = useRef<{ x: number; y: number; r: Rect } | null>(null);
  return (
    <div data-testbox-resize="" title="Drag to resize" aria-label="Resize the test box" role="separator"
      className="absolute bottom-0 right-0 size-4 cursor-nwse-resize"
      style={{ background: "linear-gradient(135deg, transparent 50%, rgba(129,140,248,0.7) 50%)" }}
      onPointerDown={(e) => { e.preventDefault(); drag.current = { x: e.clientX, y: e.clientY, r: rect }; (e.currentTarget as Element).setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { const d = drag.current; if (!d) return; setRect({ ...d.r, w: Math.max(320, Math.min(window.innerWidth - d.r.x, d.r.w + e.clientX - d.x)), h: Math.max(220, Math.min(window.innerHeight - d.r.y, d.r.h + e.clientY - d.y)) }); }}
      onPointerUp={() => { drag.current = null; }} />
  );
}

/** One test played: the picture, what it is, the timeline, Mark up. */
function Player({ test }: { test: TestEntry }) {
  const run = useMemo(() => simulate(test.script, ZOMBIES), [test.script]);
  const ticks = test.script.ticks;
  const recorded = useMemo(() => (test.recorded ?? []).filter((n) => n >= 0 && n <= ticks).sort((a, b) => a - b), [test.recorded, ticks]);
  const [useRec, setUseRec] = useState(recorded.length > 0);
  const rec = useRec && recorded.length > 0;
  /* A recording that arrives while the box is open (the recorder just ran) is shown at once. */
  const hasRec = recorded.length > 0;
  useEffect(() => { if (hasRec) setUseRec(true); }, [hasRec]);
  const [tick, setTick] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [marking, setMarking] = useState(false);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [said, setSaid] = useState("");
  const [sending, setSending] = useState(false);
  /* The same lock as `sending`, read at once: a second press can land before the button is drawn again. */
  const sendingRef = useRef(false);
  /* Another test picked or the box closed while a press is on its way: it still goes, but nothing here is touched. */
  const aliveRef = useRef(true);
  useEffect(() => { aliveRef.current = true; return () => { aliveRef.current = false; }; }, []);
  const view = useRef<View3DHandle>(null);
  const stage = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);

  /* Playing: one tick each 1/20 s (times the speed); stops on the last tick. */
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setTick((n) => { if (n >= ticks) { setPlaying(false); return n; } return n + 1; }), 1000 / (TICKS_PER_SECOND * speed));
    return () => window.clearInterval(id);
  }, [playing, speed, ticks]);

  const step = useCallback((d: number) => { setPlaying(false); setTick((n) => Math.max(0, Math.min(ticks, n + d))); }, [ticks]);
  const toggle = useCallback(() => { setMarking(false); setPlaying((p) => { if (!p && tick >= ticks) setTick(0); return !p; }); }, [tick, ticks]);

  /* Keys while the pointer is over the box: Space plays, ← → step, Esc leaves full screen. */
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = stage.current?.closest("[data-testbox]");
      if (!el || !el.matches(":hover") || (e.target as Element | null)?.closest?.("input, textarea, [contenteditable=true]")) return;
      if (e.key === " ") { e.preventDefault(); toggle(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
      else if (e.key === "Escape" && useTestBox.getState().full) { e.preventDefault(); setFull(false); }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [toggle, step]);

  const frame = run.frames[Math.min(tick, run.frames.length - 1)] ?? null;
  const recTick = rec ? recorded.reduce((best, n) => (n <= tick ? n : best), recorded[0]!) : 0;
  const checksHere = run.checks.filter((c) => c.tick === tick);
  const gameNotes = (test.last?.notes ?? []).filter((n) => n.startsWith(`tick ${tick}:`));

  /* The pen: lines in the picture's own pixels. */
  const pen = useRef<Stroke | null>(null);
  const at = (e: React.PointerEvent): [number, number] => { const b = stage.current!.getBoundingClientRect(); return [Math.round(e.clientX - b.left), Math.round(e.clientY - b.top)]; };

  const startMark = () => { setPlaying(false); setMarking((m) => !m); setSaid(""); };

  /** The picture as sent: the frame (3D canvas or recorded frame) with the pen's lines on it. */
  const picture = (): { mime: string; data: string } | null => {
    const s = stage.current;
    if (!s) return null;
    const w = s.clientWidth, h = s.clientHeight;
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d");
    if (!g) return null;
    try {
      const src = rec ? img.current : view.current?.canvas();
      if (src) g.drawImage(src, 0, 0, w, h);
    } catch { /* a frame the page may not read: the lines alone */ }
    g.strokeStyle = "#f43f5e"; g.lineWidth = 3; g.lineJoin = "round"; g.lineCap = "round";
    for (const st of strokes) { g.beginPath(); st.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
    try { const url = c.toDataURL("image/webp", 0.85); return { mime: url.slice(5, url.indexOf(";")), data: url.slice(url.indexOf(",") + 1) }; } catch { return null; }
  };

  const send = async () => {
    if (sending || sendingRef.current) return;
    if (!strokes.length) { setSaid("Draw on the picture first"); return; }
    const words = useMarkup.getState().words.trim();
    const what = rec ? `recording${test.recordedIn === "game" ? " from J's game" : ""}, frame of tick ${recTick}` : "simulated in the Builder";
    const where = `Test ${test.name}, tick ${tick} of ${ticks} (${what})`;
    const body = {
      kind: "markup", target: "coordinator",
      note: `${where}${words ? `\n${words}` : ""}`,
      strokes: strokes.map((s, i) => ({ shape: "line", points: s, note: `${where}: mark ${i + 1}`, elements: [] })),
      picture: picture(),
      view: { w: stage.current?.clientWidth ?? 0, h: stage.current?.clientHeight ?? 0, page: window.location.pathname, site: `testbox ${test.name} tick ${tick}` },
      /* What 🌉 HELPER2 keeps on the row (handovers/open/testbox.md); today the note and view.site carry it. */
      test: { name: test.name, title: test.script.title, tick, ticks, source: rec ? "recording" : "simulated", recordedIn: rec ? test.recordedIn ?? "client" : null, frame: frame ? { p: frame.p, yaw: frame.yaw, mobs: frame.mobs } : null },
    };
    (window as unknown as { __testboxLastPress?: unknown }).__testboxLastPress = body;
    sendingRef.current = true;
    setSending(true); setSaid("Sending…");
    const stop = new AbortController();
    const timer = window.setTimeout(() => stop.abort(), SEND_WAIT_MS);
    try {
      const r = await fetch(`${HELPER_ORIGIN}/lanes/press`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: stop.signal });
      const j = (await r.json().catch((e: unknown) => { if (stop.signal.aborted) throw e; return null; })) as { ok?: boolean; error?: string } | null;
      if (!aliveRef.current) return;
      if (!r.ok || !j?.ok) { setSaid(`Not sent: ${j?.error ?? `the Helper answered ${r.status}`}`); return; }
      setStrokes([]); setMarking(false);
      setSaid(`Sent: ${test.name}, tick ${tick}`);
    } catch {
      if (aliveRef.current) setSaid(stop.signal.aborted ? "The Helper took too long to answer: it may not have been sent" : "Not sent: the Helper isn't running");
    } finally {
      window.clearTimeout(timer);
      sendingRef.current = false;
      if (aliveRef.current) setSending(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col" data-testbox-player={test.name}>
      <div data-testbox-source={rec ? "recording" : "simulated"} className={`flex h-6 shrink-0 items-center gap-2 px-2 text-[11px] ${rec ? "bg-emerald-500/15 text-emerald-300" : "bg-indigo-500/15 text-indigo-200"}`}>
        <span className="truncate">{sourceWords(rec, test)}</span>
        <span className="flex-1" />
        {recorded.length > 0 && (
          <button type="button" data-testbox-switch="" className="shrink-0 underline-offset-2 hover:underline" onClick={() => setUseRec((u) => !u)}>
            {rec ? "Show simulated" : "Show recording"}
          </button>
        )}
      </div>
      <div ref={stage} data-testbox-stage="" className="relative min-h-0 flex-1 overflow-hidden bg-black/40">
        {rec
          ? <img ref={img} data-testbox-frame={recTick} src={frameUrl(test.name, recTick)} crossOrigin="anonymous" alt={`${test.name} at tick ${recTick}`} className="absolute inset-0 size-full object-contain" />
          : <View3D ref={view} script={test.script} frame={frame} />}
        {(marking || strokes.length > 0) && (
          <svg data-testbox-pen={marking ? "on" : "off"} className={`absolute inset-0 size-full ${marking ? "cursor-crosshair" : "pointer-events-none"}`}
            onPointerDown={(e) => { if (!marking) return; (e.currentTarget as Element).setPointerCapture(e.pointerId); pen.current = [at(e)]; setStrokes((s) => [...s, pen.current!]); }}
            onPointerMove={(e) => { if (!pen.current) return; pen.current.push(at(e)); setStrokes((s) => [...s.slice(0, -1), [...pen.current!]]); }}
            onPointerUp={() => { if (pen.current && pen.current.length < 2) setStrokes((s) => s.slice(0, -1)); pen.current = null; }}>
            {strokes.map((s, i) => <polyline key={i} points={s.map((p) => p.join(",")).join(" ")} fill="none" stroke="#f43f5e" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />)}
          </svg>
        )}
        <div data-testbox-tick={tick} className="pointer-events-none absolute left-2 top-2 rounded-md bg-black/55 px-1.5 py-0.5 font-mono text-[11px] text-white">
          tick {tick}/{ticks}{marking ? " · frozen, draw on it" : ""}
        </div>
        {(checksHere.length > 0 || gameNotes.length > 0) && (
          <div data-testbox-checks="" className="pointer-events-none absolute right-2 top-2 max-w-[60%] space-y-0.5 text-right text-[10px]">
            {checksHere.map((c, i) => <div key={i} className={`rounded px-1.5 py-0.5 ${c.ok ? "bg-emerald-600/80" : "bg-rose-600/80"} text-white`}>{c.why}: {c.saw}</div>)}
            {gameNotes.map((n, i) => <div key={`g${i}`} className="rounded bg-black/55 px-1.5 py-0.5 text-white" title="The game's own note on this tick">game: {n.replace(/^tick \d+: /, "")}</div>)}
          </div>
        )}
      </div>
      <Timeline ticks={ticks} tick={tick} checks={run.checks.map((c) => ({ tick: c.tick, ok: c.ok }))} recorded={recorded} onTick={(n) => { setPlaying(false); setTick(n); }} />
      <div className="flex h-8 shrink-0 items-center gap-1 border-t border-border/50 px-1.5 text-xs">
        <Btn data="back" label="Back a tick (←)" onClick={() => step(-1)}><ChevronLeft className="size-4" /></Btn>
        <Btn data="play" label={playing ? "Pause (Space)" : "Play (Space)"} pressed={playing} onClick={toggle}>{playing ? <Pause className="size-4" /> : <Play className="size-4" />}</Btn>
        <Btn data="step" label="On a tick (→)" onClick={() => step(1)}><ChevronRight className="size-4" /></Btn>
        <button type="button" data-testbox-speed={speed} title="Playing speed" className="rounded-md px-1.5 py-0.5 font-mono text-[11px] hover:bg-accent"
          onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!)}>{speed}×</button>
        <span data-testbox-sim={run.result} className={`ml-1 truncate text-[11px] ${run.result === "pass" ? "text-emerald-400" : "text-rose-400"}`}
          title={run.checks.map((c) => `${c.ok ? "✓" : "✗"} tick ${c.tick}: ${c.why} (${c.saw})`).join("\n")}>
          {frame ? frameWords(frame).replace(/^tick \d+ · /, "") : ""}
        </span>
        <span className="flex-1" />
        {said && <span data-testbox-said="" className="truncate text-[11px] text-muted-foreground">{said}</span>}
        {strokes.length > 0 && <Btn data="clear" label="Clear the lines" onClick={() => { setStrokes([]); setSaid(""); }}><Trash2 className="size-3.5" /></Btn>}
        {strokes.length > 0 && <button type="button" data-testbox-send="" disabled={sending} aria-busy={sending} title="Send the lines to the coordinator, naming the test and the tick (your words in the coordinator's box go with it)"
          className="flex items-center gap-1 rounded-md bg-rose-500/90 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-rose-500 disabled:opacity-60" onClick={() => void send()}><Send className="size-3" />Send</button>}
        <button type="button" data-testbox-mark={marking ? "on" : "off"} aria-pressed={marking} title="Mark up: freezes this tick, draw on it, then Send"
          className={`flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${marking ? "bg-rose-500/25 text-rose-200" : "hover:bg-accent"}`} onClick={startMark}>
          <PenLine className="size-3" />Mark up
        </button>
      </div>
    </div>
  );
}

function Btn({ data, label, pressed, onClick, children }: { data: string; label: string; pressed?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" {...{ [`data-testbox-${data}`]: "" }} aria-label={label} title={label} aria-pressed={pressed}
      className="grid size-6 place-items-center rounded-md hover:bg-accent active:scale-95" onClick={onClick}>{children}</button>
  );
}

/** One mark per tick across the width: checks as green or red pins, recorded ticks as a thin line; click or drag to go. */
function Timeline({ ticks, tick, checks, recorded, onTick }: { ticks: number; tick: number; checks: { tick: number; ok: boolean }[]; recorded: number[]; onTick: (n: number) => void }) {
  const bar = useRef<HTMLDivElement>(null);
  const go = (e: React.PointerEvent) => { const b = bar.current!.getBoundingClientRect(); onTick(Math.round(Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * ticks)); };
  const x = (n: number) => `${(n / Math.max(1, ticks)) * 100}%`;
  return (
    <div ref={bar} data-testbox-scrub="" role="slider" aria-label="Tick" aria-valuemin={0} aria-valuemax={ticks} aria-valuenow={tick} tabIndex={0}
      className="relative h-5 shrink-0 cursor-pointer border-t border-border/50"
      onPointerDown={(e) => { (e.currentTarget as Element).setPointerCapture(e.pointerId); go(e); }}
      onPointerMove={(e) => { if (e.buttons & 1) go(e); }}>
      {ticks <= 200 && Array.from({ length: ticks + 1 }, (_, n) => <span key={n} className={`absolute top-1.5 h-2 w-px ${n % 20 === 0 ? "bg-foreground/50" : "bg-foreground/15"}`} style={{ left: x(n) }} />)}
      {recorded.length > 0 && <span className="absolute bottom-0 h-0.5 bg-emerald-400/70" style={{ left: x(recorded[0]!), width: `calc(${x(recorded[recorded.length - 1]!)} - ${x(recorded[0]!)})` }} />}
      {checks.map((c, i) => <span key={i} className={`absolute top-0.5 size-1.5 -translate-x-1/2 rounded-full ${c.ok ? "bg-emerald-400" : "bg-rose-500"}`} style={{ left: x(c.tick) }} />)}
      <span className="absolute top-0 h-full w-0.5 -translate-x-1/2 bg-indigo-400" style={{ left: x(tick) }} />
    </div>
  );
}

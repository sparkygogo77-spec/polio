"use client";
/**
 * 🎚 EQUALIZER: Sony's ten sliders in Sony's order + live parametric biquad curve + preset bank + A/B slots + 1-click Sony copy.
 * Works both embedded inside the Thin Systems Host (`/systems/equalizer`) AND floating over any Builder page (`?equalizer`).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AppWindow,
  Check,
  Copy,
  FileMusic,
  Maximize2,
  Mic,
  Minimize2,
  Music2,
  Pause,
  PictureInPicture2,
  Play,
  Power,
  Repeat,
  Search,
  SlidersVertical,
  X,
} from "lucide-react";
import { LAYERS } from "@/core/layers";
import { AVOID, freeSpot, panelBoxes } from "@/features/testbox/place";
import {
  BANDS,
  clock,
  CUSTOM_1,
  FLAT,
  forEye,
  formatSonySummary,
  mapBrightness,
  MAX_DB,
  N,
  PRESETS,
  signed,
  totalCurveDb,
} from "./bands";
import {
  canShare,
  catchSound,
  closeEqualizer,
  endLoop,
  guardReductionDb,
  listenToRoom,
  map,
  now,
  openSong,
  playPractice,
  read,
  seek,
  shareTab,
  releaseAudio,
  togglePlay,
} from "./engine";
import {
  fitRect,
  hydrateEq,
  openEqualizer,
  recallSlot,
  saveSlot,
  setDelay,
  setGain,
  setGains,
  setRect,
  useEq,
  type Rect,
} from "./store";

const ink = (hue: number, a = 1, l = 0.76) => `oklch(${l} 0.17 ${hue} / ${a})`;
/** The meter's height, 0 to 1, for a level in dB. */
const tall = (db: number) => Math.max(0, Math.min(1, (db + 70) / 62));
const KEY =
  "tactile inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-medium hover:bg-accent active:scale-95 disabled:opacity-40";
const HINT = {
  none: "",
  file: "",
  beat: "Kick first. Bass joins at 0:04, a voice at 0:08, hi-hats at 0:12.",
  tab: "The tab now plays through these sliders.",
  watch: "Meters only: this sound plays outside the Builder, so the sliders can’t change it here.",
} as const;

export function EqualizerBox({ embedded = false }: { embedded?: boolean }) {
  const full = useEq((s) => s.full), rect = useEq((s) => s.rect), kind = useEq((s) => s.kind);
  const box = useRef<HTMLDivElement>(null), tried = useRef(false), [over, setOver] = useState(false);

  useEffect(() => {
    if (embedded) hydrateEq();
  }, [embedded]);

  useEffect(() => {
    if (embedded || full) return;
    const v = { w: window.innerWidth, h: window.innerHeight };
    if (rect) {
      const fit = fitRect(rect, v.w, v.h);
      if (fit.x !== rect.x || fit.y !== rect.y || fit.w !== rect.w || fit.h !== rect.h) setRect(fit);
      const resize = () => setRect(rect);
      window.addEventListener("resize", resize);
      return () => window.removeEventListener("resize", resize);
    }
    const spot = freeSpot(v, panelBoxes([...AVOID, "[data-home-layer]"], box.current), { w: 820, h: 900 });
    const roomy = spot && spot.w >= 440 && spot.h >= 400 ? spot : null;
    if (!roomy && !tried.current) { tried.current = true; useEq.setState({ full: true }); return; }
    setRect(roomy ?? { x: Math.max(8, v.w - 828), y: 56, w: Math.min(820, v.w - 16), h: Math.min(720, v.h - 64) });
  }, [embedded, full, rect]);

  /* Keyboard shortcuts while active (ignores typing inside inputs). */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey ||
          (e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.closest("button, [role=dialog]")))) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      const st = useEq.getState();
      if (e.code === "Space" && (st.kind === "file" || st.kind === "beat")) {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "b" || e.key === "B") {
        useEq.setState({ on: !st.on });
      } else if ((e.key === "w" || e.key === "W") && st.kind !== "none") {
        if (st.caught.length) endLoop();
        else catchSound();
      } else if (e.key === "Escape" && (st.solo !== null || st.cut !== null || st.caught.length)) {
        useEq.setState({ solo: null, cut: null });
        endLoop();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* Unmounting releases audio & mic cleanly. */
  useEffect(() => () => {
    if (!embedded || !useEq.getState().open) releaseAudio();
  }, [embedded]);

  const body = (
    <div
      ref={box}
      data-equalizer={embedded ? "embedded" : full ? "full" : "box"}
      data-corner-avoid=""
      onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setOver(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
      onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setOver(false); const f = e.dataTransfer.files[0]; if (f) void openSong(f); }}
      className={
        embedded
          ? `mx-auto flex min-h-full max-w-6xl flex-col gap-2.5 p-4 text-foreground ${over ? "ring-2 ring-sky-400" : ""}`
          : `flex flex-col overflow-hidden rounded-xl border bg-background/95 text-foreground shadow-[0_0_24px_-6px_rgba(99,102,241,0.55)] backdrop-blur-md ${over ? "border-sky-400" : "border-border/60"}`
      }
      style={
        embedded
          ? undefined
          : full
            ? { position: "fixed", inset: 0, zIndex: LAYERS.fullscreen }
            : {
                position: "fixed",
                left: (rect ?? { x: 8, y: 56, w: 820, h: 720 }).x,
                top: (rect ?? { x: 8, y: 56, w: 820, h: 720 }).y,
                width: (rect ?? { x: 8, y: 56, w: 820, h: 720 }).w,
                height: (rect ?? { x: 8, y: 56, w: 820, h: 720 }).h,
                zIndex: LAYERS.panel + 1,
              }
      }
    >
      {!embedded && <Head full={full} rect={rect ?? { x: 8, y: 56, w: 820, h: 720 }} />}
      <div className={embedded ? "flex flex-col gap-2.5" : "min-h-0 flex-1 overflow-auto"}>
        <div className={embedded ? "flex flex-col gap-2.5" : "mx-auto flex min-h-full max-w-5xl flex-col gap-2 p-3"}>
          <Sources embedded={embedded} />
          <ResponseCurve />
          <Bands />
          {kind !== "none" && <SongMap />}
          <Foot />
        </div>
      </div>
      {!embedded && !full && <Corner rect={rect ?? { x: 8, y: 56, w: 820, h: 720 }} />}
    </div>
  );

  return embedded ? body : createPortal(body, document.body);
}

function Head({ full, rect }: { full: boolean; rect: Rect }) {
  const drag = useRef<{ x: number; y: number; r: Rect } | null>(null), name = useEq((s) => s.name);
  return (
    <div
      data-equalizer-head=""
      className="flex h-9 shrink-0 cursor-move touch-none select-none items-center gap-2 border-b border-border/50 px-2 text-xs"
      onPointerDown={(e) => {
        if (full || (e.target as Element).closest("button")) return;
        drag.current = { x: e.clientX, y: e.clientY, r: rect };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d) {
          setRect({
            ...d.r,
            x: Math.max(0, Math.min(window.innerWidth - 80, d.r.x + e.clientX - d.x)),
            y: Math.max(0, Math.min(window.innerHeight - 32, d.r.y + e.clientY - d.y)),
          });
        }
      }}
      onLostPointerCapture={() => { drag.current = null; }}
    >
      <SlidersVertical aria-hidden className="size-4 text-violet-300" />
      <span className="font-semibold">Sony 10-Band Equalizer</span>
      <span data-equalizer-name="" className="min-w-0 flex-1 truncate text-muted-foreground">{name}</span>
      <button type="button" data-equalizer-full="" aria-label={full ? "Leave full screen" : "Full screen"} title={full ? "Back to the box" : "Full screen"} className="grid size-7 place-items-center rounded-md hover:bg-accent" onClick={() => useEq.setState({ full: !full })}>
        {full ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
      </button>
      <button type="button" data-equalizer-close="" aria-label="Close the equalizer" title="Close" className="grid size-7 place-items-center rounded-md hover:bg-accent" onClick={closeEqualizer}>
        <X className="size-3.5" />
      </button>
    </div>
  );
}

function Sources({ embedded }: { embedded: boolean }) {
  const pick = useRef<HTMLInputElement>(null), kind = useEq((s) => s.kind), said = useEq((s) => s.said), line = said || HINT[kind];
  const [guardDb, setGuardDb] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setGuardDb(guardReductionDb()), 180);
    return () => window.clearInterval(id);
  }, []);
  const peakBoost = Math.max(0, ...useEq((s) => s.gains));
  const limiting = guardDb < -0.5;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        <input ref={pick} data-equalizer-file="" type="file" accept="audio/*,video/mp4,video/webm,.flac,.m4a,.opus" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void openSong(f); e.target.value = ""; }} />
        <button type="button" data-equalizer-open="" className={`${KEY} bg-sky-500/20 text-sky-200`} title="Any song on this device (or drop it on the box)" onClick={() => pick.current?.click()}><FileMusic className="size-4" />Open a song</button>
        {canShare() && <button type="button" data-equalizer-share="" className={KEY} title="Spotify or YouTube in a browser tab: pick the tab and turn on its audio" onClick={() => void shareTab()}><AppWindow className="size-4" />Use a tab’s music</button>}
        <button type="button" data-equalizer-room="" className={KEY} title="Hears a speaker in the room. It can’t hear your earbuds." onClick={() => void listenToRoom()}><Mic className="size-4" />Hear a speaker</button>
        <button type="button" data-equalizer-practice="" className={KEY} title="A simple beat whose parts join one at a time, to learn the bands" onClick={() => void playPractice()}><Music2 className="size-4" />Practice beat</button>
        <span className="flex-1" />
        <span
          data-equalizer-headroom=""
          className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[11px] ${
            limiting ? "border-amber-400/50 bg-amber-500/15 text-amber-200" : "border-border/50 bg-foreground/5 text-muted-foreground"
          }`}
          title="Fixed -8 dB preamp headroom plus soft brickwall peak limiter at -1 dB"
        >
          <span className={`size-2 rounded-full ${limiting ? "bg-amber-400" : "bg-emerald-400"}`} />
          Peak +{peakBoost} dB · Guard {limiting ? `${guardDb.toFixed(1)} dB` : "clean"}
        </span>
        {embedded && (
          <button
            type="button"
            className={`${KEY} border border-violet-400/30 bg-violet-500/15 text-violet-200`}
            title="Float this Equalizer over any Builder page"
            onClick={() => openEqualizer()}
          >
            <PictureInPicture2 className="size-3.5" />
            Float over Builder
          </button>
        )}
      </div>
      {line && <p data-equalizer-said="" role="status" className="px-1 pt-1 text-xs text-amber-300">{line}</p>}
    </div>
  );
}

/** True cascaded peaking-biquad frequency-response curve (20 Hz -> 20 kHz log scale). */
function ResponseCurve() {
  const gains = useEq((s) => s.gains);
  const on = useEq((s) => s.on);
  const cut = useEq((s) => s.cut);
  const solo = useEq((s) => s.solo);

  const { linePath, areaPath, dots } = useMemo(() => {
    const W = 600, H = 96;
    const minLog = Math.log10(20), maxLog = Math.log10(20000);
    const xOf = (hz: number) => ((Math.log10(hz) - minLog) / (maxLog - minLog)) * W;
    const yOf = (db: number) => {
      const clamped = Math.max(-14, Math.min(12, db));
      return ((12 - clamped) / 26) * H;
    };
    const pts: string[] = [];
    const steps = 110;
    for (let s = 0; s <= steps; s++) {
      const hz = 10 ** (minLog + ((maxLog - minLog) * s) / steps);
      const val = totalCurveDb(hz, gains, { on, cut });
      pts.push(`${xOf(hz).toFixed(1)},${yOf(val).toFixed(1)}`);
    }
    const zeroY = yOf(0).toFixed(1);
    const linePath = `M ${pts.join(" L ")}`;
    const areaPath = `${linePath} L ${W},${zeroY} L 0,${zeroY} Z`;
    const dots = BANDS.map((b, i) => ({
      hz: b.hz,
      label: b.label,
      hue: b.hue,
      x: xOf(b.hz),
      y: yOf(totalCurveDb(b.hz, gains, { on, cut })),
      active: solo === i || cut === i,
    }));
    return { linePath, areaPath, dots };
  }, [gains, on, cut, solo]);

  const zeroPct = (12 / 26) * 100;
  return (
    <div
      data-equalizer-curve=""
      className="relative overflow-hidden rounded-lg border border-border/50 bg-slate-950/75 px-2 py-1.5"
    >
      <div className="mb-1 flex items-center justify-between text-[10px] text-muted-foreground">
        <span className="font-semibold uppercase tracking-wider text-violet-300">
          Live Peaking-Biquad Response Curve (20 Hz – 20 kHz)
        </span>
        <span className="font-mono">
          {solo !== null ? `Solo bandpass: ${BANDS[solo]!.name} (${BANDS[solo]!.label} Hz)` : cut !== null ? `Deep notch: -30 dB @ ${BANDS[cut]!.label} Hz (Q=3)` : on ? "Active (±6 dB · Q=1.41)" : "Bypassed (Flat 0 dB)"}
        </span>
      </div>
      <svg viewBox="0 0 600 96" preserveAspectRatio="none" className="h-[78px] w-full overflow-visible">
        <defs>
          <linearGradient id="eqCurveFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.04" />
          </linearGradient>
        </defs>
        {/* Horizontal dB gridlines (+6, 0, -6) */}
        {[6, 0, -6].map((db) => {
          const y = ((12 - db) / 26) * 96;
          return (
            <g key={db}>
              <line
                x1={0}
                x2={600}
                y1={y}
                y2={y}
                stroke={db === 0 ? "rgba(255,255,255,0.28)" : "rgba(255,255,255,0.1)"}
                strokeDasharray={db === 0 ? undefined : "3 3"}
              />
              <text x={4} y={y - 2} fill="rgba(255,255,255,0.45)" fontSize="8" fontFamily="monospace">
                {db > 0 ? `+${db}` : db} dB
              </text>
            </g>
          );
        })}
        {/* Area + exact biquad curve */}
        <path d={areaPath} fill="url(#eqCurveFill)" opacity={on || cut !== null ? 1 : 0.25} />
        <path
          d={linePath}
          fill="none"
          stroke={on || cut !== null ? "#c4b5fd" : "rgba(255,255,255,0.35)"}
          strokeWidth={2}
          strokeLinejoin="round"
        />
        {/* Band center nodes */}
        {dots.map((d) => (
          <g key={d.hz}>
            <line x1={d.x} x2={d.x} y1={0} y2={96} stroke="rgba(255,255,255,0.06)" />
            <circle
              cx={d.x}
              cy={d.y}
              r={d.active ? 4.5 : 3}
              fill={ink(d.hue)}
              stroke="#090c14"
              strokeWidth={1.2}
            />
          </g>
        ))}
        {/* Reference zero percentage helper comment */}
        <line x1={0} x2={0} y1={zeroPct} y2={zeroPct} stroke="none" />
      </svg>
    </div>
  );
}

/** The named line and the ten columns. The meters are moved straight on the page every frame; React only hears of a new top band. */
function Bands() {
  const { gains, on, solo, cut, kind, caught, playing } = useEq();
  const bars = useRef<(HTMLDivElement | null)[]>([]), lines = useRef<(HTMLDivElement | null)[]>([]);
  const [top, setTop] = useState(-1), [over, setOver] = useState(-1);
  useEffect(() => {
    let id = 0, shown = -1, since = 0;
    const eased = new Float32Array(N);
    const tick = () => {
      id = requestAnimationFrame(tick);
      const m = read(), s = useEq.getState();
      for (let i = 0; i < N; i++) {
        const was = m ? forEye(m.levels[i]!, i) : -99, goal = tall(was);
        eased[i] = goal > eased[i]! ? goal : Math.max(goal, eased[i]! - 0.035);
        const moved = s.cut === i || (s.solo !== null && s.solo !== i) ? -99 : s.on && s.kind !== "watch" ? s.gains[i]! / 62 : 0;
        const bar = bars.current[i], line = lines.current[i];
        if (bar) bar.style.transform = `scaleY(${eased[i]! > 0.01 ? Math.max(0, Math.min(1, eased[i]! + moved)) : 0})`;
        if (line) { line.style.bottom = `${eased[i]! * 100}%`; line.style.opacity = eased[i]! > 0.01 ? "0.8" : "0"; }
      }
      const t = performance.now(), first = m?.top[0] ?? -1;
      if (first !== shown && t - since > 260) { shown = first; since = t; setTop(first); }
    };
    tick();
    return () => cancelAnimationFrame(id);
  }, []);

  const focus = over >= 0 ? over : solo ?? cut ?? caught[0] ?? top, b = BANDS[focus];
  const lead = over >= 0 ? "" : solo !== null ? "Only " : cut !== null ? "Without " : caught.length ? "That was " : "";
  const canHear = kind === "file" || kind === "beat" || kind === "tab";
  return (
    <div className="flex min-h-[300px] flex-1 flex-col">
      <div data-equalizer-now={focus >= 0 ? BANDS[focus]!.label : ""} className="flex h-11 items-center gap-2 overflow-hidden px-1">
        {b ? (
          <>
            <span className="shrink-0 text-lg font-bold" style={{ color: ink(b.hue) }}>{lead}{b.name} · {b.label}</span>
            <span className="line-clamp-2 text-xs text-muted-foreground">
              {b.hear}. Up: {b.more}. Down: {b.less}.
              {caught.length > 1 && over < 0 && solo === null && cut === null ? ` Also ${caught.slice(1).map((i) => `${BANDS[i]!.name} ${BANDS[i]!.label}`).join(", ")}.` : ""}
            </span>
          </>
        ) : (
          <span className="text-sm text-muted-foreground">
            {kind === "none" ? "Open a song (or press Practice beat) and the band you’re hearing lights up." : playing ? "Listening…" : "Paused"}
          </span>
        )}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-10 gap-1">
        {BANDS.map((x, i) => {
          const lit = solo === i || (solo === null && (caught.length ? caught.includes(i) : top === i));
          return (
            <div key={x.hz} data-equalizer-band={x.label} data-lit={lit || undefined} className="flex min-w-0 flex-col items-center gap-1" onPointerEnter={(e) => { if (e.pointerType === "mouse") setOver(i); }} onPointerLeave={() => setOver(-1)}>
              <span data-equalizer-gain="" className="font-mono text-sm font-bold tabular-nums" style={{ color: ink(x.hue), opacity: on ? 1 : 0.4 }}>{signed(gains[i]!)}</span>
              <div className="relative min-h-[150px] w-full flex-1 overflow-hidden rounded-md" style={{ background: ink(x.hue, 0.09), boxShadow: lit ? `inset 0 0 0 1.5px ${ink(x.hue)}, 0 0 14px -4px ${ink(x.hue)}` : undefined }}>
                <div ref={(el) => { bars.current[i] = el; }} data-equalizer-bar="" className="absolute inset-0 origin-bottom" style={{ background: `linear-gradient(to top, ${ink(x.hue, 0.75, 0.5)}, ${ink(x.hue, 0.75, 0.68)})`, transform: "scaleY(0)" }} />
                <div ref={(el) => { lines.current[i] = el; }} className="absolute inset-x-0 h-0.5" style={{ background: ink(x.hue, 1, 0.9), opacity: 0 }} />
                <div aria-hidden className="absolute inset-x-1 top-1/2 h-px bg-foreground/35" />
                <div aria-hidden className="absolute inset-y-2 left-1/2 w-px bg-foreground/45" />
                <input
                  type="range"
                  min={-MAX_DB}
                  max={MAX_DB}
                  step={1}
                  value={gains[i]}
                  aria-label={`${x.label} hertz, ${x.name}`}
                  aria-valuetext={`${signed(gains[i]!)}`}
                  title="Double click for 0"
                  onChange={(e) => setGain(i, Number(e.target.value))}
                  onDoubleClick={() => setGain(i, 0)}
                  className="absolute inset-0 m-auto h-full w-full cursor-ns-resize touch-none appearance-none bg-transparent [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-white [&::-webkit-slider-runnable-track]:bg-transparent [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[0_0_0_2px_rgba(0,0,0,0.45)]"
                  style={{ writingMode: "vertical-lr", direction: "rtl" }}
                />
              </div>
              <span className="text-sm font-bold leading-none">{x.label}</span>
              <span className="max-w-full truncate text-[11px] leading-none" style={{ color: ink(x.hue) }}>{x.name}</span>
              <div className="flex w-full flex-col gap-0.5">
                <Toggle data="only" on={solo === i} off={!canHear} hue={x.hue} label={`Hear only ${x.name}`} onClick={() => useEq.setState({ solo: solo === i ? null : i, cut: null })}>Only</Toggle>
                <Toggle data="cut" on={cut === i} off={!canHear} hue={x.hue} label={`Hear it without ${x.name}`} onClick={() => useEq.setState({ cut: cut === i ? null : i, solo: null })}>Cut</Toggle>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Toggle({ data, on, off, hue, label, onClick, children }: { data: string; on: boolean; off: boolean; hue: number; label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      {...{ [`data-equalizer-${data}`]: "" }}
      aria-pressed={on}
      aria-label={label}
      title={label}
      disabled={off}
      onClick={onClick}
      className="tactile h-6 w-full rounded text-[11px] font-semibold active:scale-95 disabled:opacity-35"
      style={on ? { background: ink(hue), color: "#0b0b14" } : { background: ink(hue, 0.14) }}
    >
      {children}
    </button>
  );
}

/** A row a band, Air at the top. Press or drag to go there in the song. */
function SongMap() {
  const kind = useEq((s) => s.kind), duration = useEq((s) => s.duration), mapping = useEq((s) => s.mapping);
  const canvas = useRef<HTMLCanvasElement>(null), head = useRef<HTMLDivElement>(null);
  const plays = kind === "file" || kind === "beat";
  useEffect(() => {
    let id = 0, drawn = -1;
    const tick = () => {
      id = requestAnimationFrame(tick);
      if (head.current) { head.current.style.left = `${duration ? (now() / duration) * 100 : 0}%`; head.current.style.opacity = plays && !map.live ? "1" : "0"; }
      const c = canvas.current;
      if (!c || drawn === map.version) return;
      drawn = map.version;
      const n = map.live ? 480 : Math.max(1, map.cols.length), g = c.getContext("2d")!;
      c.width = n; c.height = N * 4;
      const from = n - map.cols.length;
      mapBrightness(map.cols).forEach((row, b) => row.forEach((v, x) => { if (v > 0.02) { g.fillStyle = ink(BANDS[b]!.hue, v); g.fillRect(from + x, (N - 1 - b) * 4, 1, 3); } }));
    };
    tick();
    return () => cancelAnimationFrame(id);
  }, [duration, plays]);
  const go = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * duration); };
  return (
    <div data-equalizer-map={mapping ? "making" : "ready"} className="flex gap-1.5">
      <div aria-hidden className="flex h-[130px] w-12 shrink-0 flex-col text-[11px] font-medium leading-[13px]">
        {[...BANDS].reverse().map((b) => <span key={b.hz} style={{ color: ink(b.hue) }}>{b.name}</span>)}
      </div>
      <div
        title={plays ? "Bright is where that band is busy. Press to go there." : "The last minute"}
        className={`relative h-[130px] min-w-0 flex-1 touch-none overflow-hidden rounded-md bg-foreground/5 ${plays ? "cursor-pointer" : ""}`}
        onPointerDown={(e) => { if (!plays) return; e.currentTarget.setPointerCapture(e.pointerId); go(e); }}
        onPointerMove={(e) => { if (plays && e.buttons & 1) go(e); }}
      >
        <canvas ref={canvas} data-equalizer-canvas="" className="absolute inset-0 h-full w-full" style={{ imageRendering: "pixelated" }} />
        <div ref={head} className="absolute inset-y-0 w-0.5 bg-white" />
        {mapping && <span className="absolute inset-0 grid place-items-center text-xs text-muted-foreground">Mapping the song…</span>}
      </div>
    </div>
  );
}

function Foot() {
  const { kind, playing, duration, on, looping, caught, gains, delay, slots } = useEq();
  const time = useRef<HTMLSpanElement>(null);
  const copyTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copyTimer.current), []);
  const [copied, setCopied] = useState(false);
  const plays = kind === "file" || kind === "beat";
  const same = (a: number[]) => a.every((v, i) => v === gains[i]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (time.current) time.current.textContent = `${clock(now())} / ${clock(duration)}`;
    }, 200);
    return () => window.clearInterval(id);
  }, [duration]);

  const copySony = () => {
    const summary = formatSonySummary(gains);
    void navigator.clipboard?.writeText(summary).catch(() => {});
    setCopied(true);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="flex flex-col gap-2 border-t border-border/50 pt-2">
      <div className="flex flex-wrap items-center gap-1">
        {plays && (
          <>
            <button type="button" data-equalizer-play="" aria-label={playing ? "Pause" : "Play"} className={KEY} onClick={togglePlay}>
              {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
            </button>
            <span ref={time} className="w-20 font-mono text-xs tabular-nums" />
          </>
        )}
        <button
          type="button"
          data-equalizer-catch=""
          aria-pressed={caught.length > 0}
          disabled={kind === "none" || (!playing && !caught.length)}
          className={`${KEY} bg-violet-500/20 text-violet-200`}
          title="Press right after a sound you want to find (Shortcut: W)"
          onClick={() => (caught.length ? endLoop() : catchSound())}
        >
          {looping ? <Repeat className="size-4" /> : <Search className="size-4" />}
          {caught.length ? (looping ? "Stop repeating" : "Clear") : "What was that?"}
        </button>
        <button
          type="button"
          data-equalizer-on=""
          aria-pressed={on}
          className={`${KEY} ${on ? "text-emerald-300" : "text-rose-300"}`}
          title="Flip between your sliders and the untouched song (Shortcut: B)"
          onClick={() => useEq.setState({ on: !on })}
        >
          <Power className="size-4" />
          {on ? "Sliders on" : "Sliders off"}
        </button>
        <button
          type="button"
          data-equalizer-copy=""
          className={`${KEY} border border-border/50`}
          title="Copy exact 10-band numbers for Sony Headphones Connect"
          onClick={copySony}
        >
          {copied ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
          {copied ? "Copied Sony #s" : "Copy Sony #s"}
        </button>
        <span className="flex-1" />
        {/* A/B user save & compare slots */}
        {(["A", "B"] as const).map((slot) => (
          <div key={slot} className="inline-flex items-center overflow-hidden rounded-md border border-border/50 text-[11px]">
            <button
              type="button"
              disabled={!slots[slot]}
              onClick={() => recallSlot(slot)}
              className="px-2 py-1 font-semibold hover:bg-accent disabled:opacity-40"
              title={slots[slot] ? `Recall Slot ${slot}` : `Slot ${slot} empty`}
            >
              {slot}
            </button>
            <button
              type="button"
              onClick={() => saveSlot(slot)}
              className="border-l border-border/50 px-1.5 py-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              title={`Save current sliders to Slot ${slot}`}
            >
              Save
            </button>
          </div>
        ))}
      </div>

      {/* Preset Bank */}
      <div className="flex flex-wrap items-center gap-1">
        <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Presets:</span>
        {PRESETS.map((p) => {
          const isCurrent = same(p.gains);
          const dataAttr = p.id === "custom1" ? { "data-equalizer-custom": "" } : p.id === "flat" ? { "data-equalizer-flat": "" } : {};
          return (
            <button
              key={p.id}
              type="button"
              {...dataAttr}
              disabled={isCurrent}
              title={p.note}
              onClick={() => setGains(p.gains)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                isCurrent
                  ? "border-violet-400/60 bg-violet-500/20 text-violet-100"
                  : "border-border/50 bg-foreground/5 text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              {p.label}
            </button>
          );
        })}
        {/* Keep explicit fallback buttons hidden only if PRESETS ever dropped them */}
        {!PRESETS.some((p) => p.id === "custom1") && (
          <button type="button" data-equalizer-custom="" disabled={same(CUSTOM_1)} className={KEY} onClick={() => setGains(CUSTOM_1)}>Custom 1</button>
        )}
        {!PRESETS.some((p) => p.id === "flat") && (
          <button type="button" data-equalizer-flat="" disabled={same(FLAT)} className={KEY} onClick={() => setGains(FLAT)}>All 0</button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 text-xs text-muted-foreground">
        <span>Set earbud EQ to Off while tuning here, then press Copy Sony #s. Keys: Space play · B bypass · W catch · Esc clear.</span>
        <label className="flex items-center gap-2" title="If the lights run ahead of what you hear on Bluetooth, raise this">
          Lights wait
          <input type="range" min={0} max={500} step={10} value={delay} onChange={(e) => setDelay(Number(e.target.value))} className="w-24 accent-violet-400" />
          <span className="w-12 font-mono tabular-nums">{delay} ms</span>
        </label>
      </div>
    </div>
  );
}

function Corner({ rect }: { rect: Rect }) {
  const drag = useRef<{ x: number; y: number; r: Rect } | null>(null);
  return (
    <div
      data-equalizer-corner=""
      title="Drag to resize"
      className="absolute bottom-0 right-0 size-4 cursor-nwse-resize touch-none border-b-2 border-r-2 border-violet-400/60"
      onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, r: rect }; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (d) {
          setRect({
            ...d.r,
            w: Math.max(420, Math.min(window.innerWidth - d.r.x, d.r.w + e.clientX - d.x)),
            h: Math.max(320, Math.min(window.innerHeight - d.r.y, d.r.h + e.clientY - d.y)),
          });
        }
      }}
      onLostPointerCapture={() => { drag.current = null; }}
    />
  );
}

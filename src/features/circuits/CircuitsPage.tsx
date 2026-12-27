"use client";

import * as React from "react";
import { BookOpen, CircuitBoard, GraduationCap, Pause, Play, RotateCcw, ShieldAlert, SlidersHorizontal, StepForward, Table2 } from "lucide-react";
import { openPage } from "@/core/shell/workspacePages";
import type { RouteProps } from "@/core/types";
import { openFloatPaper } from "@/features/research/float";
import { FAR_FIELD_NOTE, peakFieldAt } from "./data/fields";
import { advanceLab, createLab, readLab, resetLab, setLabCharging, setLabParam, traceFull, SCOPE_SECONDS, type Lab } from "./data/lab";
import { CIRCUITS_REPORT_ID, CIRCUIT_PRESETS, RADIO_BANDS, fromNotch, toNotch } from "./data/presets";
import { SPEED_OF_LIGHT, copperDriftSpeed, dividerOutput, halfWaveLength, rcTimeConstant, resonantFrequency, wavelength } from "./data/solver";
import { formatSI, formatTimes } from "./data/units";
import { B_COLOR, CURRENT_COLOR, CircuitsStage, ELECTRON_COLOR, E_COLOR, HIGH_COLOR, LOW_COLOR, ZERO_COLOR } from "./scene";
import type { CircuitPreset, CircuitPresetId, ParamSpec } from "./types";

/** Below this page width only one side panel shows at a time. */
const NARROW = 900;
/** With less bench than this beside the controls, the page opens with both panels shut. */
const MIN_BENCH = 260;
/** React hears about the running circuit this often; the 3D view runs every frame. */
const READ_EVERY = 0.1;
const SPEEDS = [0.25, 1, 2] as const;
const SCOPE_W = 600;
const SCOPE_H = 92;
/** One square millimetre of copper, the wire the real electron speed is worked out for. */
const WIRE_AREA = 1e-6;
/** How far from the antenna the panel's field strengths are read, in metres. */
const FAR_SPOT = 1000;

const PANEL = "rounded-2xl border border-white/10 bg-[#0b1322]/92 shadow-[0_12px_36px_rgba(0,0,0,0.45)]";
const BUTTON = "inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/6 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/12 active:translate-y-px";
const BUTTON_ON = "inline-flex items-center gap-1.5 rounded-lg border border-sky-400/55 bg-sky-500/25 px-2.5 py-1.5 text-xs font-medium text-sky-50 transition active:translate-y-px";

const stopWheel = (e: React.WheelEvent) => e.stopPropagation();

function Heading({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-1.5 text-xs font-semibold text-slate-300">{children}</h3>;
}

function Row({ label, value, swatch }: { label: string; value: string; swatch?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-0.5 text-xs">
      <span className="flex min-w-0 items-center gap-1.5 text-slate-400">
        {swatch && <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: swatch }} />}
        <span className="truncate">{label}</span>
      </span>
      <span className="shrink-0 font-medium tabular-nums text-slate-100">{value}</span>
    </div>
  );
}

function ParamSlider({ spec, value, onChange }: { spec: ParamSpec; value: number; onChange: (v: number) => void }) {
  const shown = formatSI(value, spec.unit);
  return (
    <label className="block">
      <span className="flex items-baseline justify-between text-xs">
        <span className="text-slate-300">{spec.label}</span>
        <span className="font-medium tabular-nums text-sky-100">{shown}</span>
      </span>
      <input
        type="range"
        min={0}
        max={spec.notches}
        step={1}
        value={toNotch(spec, value)}
        aria-valuetext={shown}
        onChange={(e) => onChange(fromNotch(spec, Number(e.target.value)))}
        className="mt-1 h-1.5 w-full cursor-pointer accent-sky-400"
      />
    </label>
  );
}

/** The formula answers for the present sliders, to hold against the live readings. */
function formulaRows(preset: CircuitPreset, p: Record<string, number>): { label: string; value: string }[] {
  if (preset.id === "divider") {
    return [{ label: "Middle = V × R2 / (R1 + R2)", value: formatSI(dividerOutput(p.volts!, p.r1!, p.r2!) ?? NaN, "V") }];
  }
  if (preset.id === "rc") {
    const tau = rcTimeConstant(p.r!, p.c!) ?? NaN;
    return [
      { label: "Time constant = R × C", value: formatSI(tau, "s") },
      { label: "63.2% of the source", value: formatSI(p.volts! * (1 - Math.exp(-1)), "V") },
    ];
  }
  if (preset.id === "lc") {
    const f = resonantFrequency(p.l!, p.c!) ?? NaN;
    return [
      { label: "Frequency = 1 / (2π√(LC))", value: formatSI(f, "Hz", 4) },
      { label: "One full swing", value: formatSI(1 / f, "s") },
      { label: "Radio wavelength there", value: formatSI(wavelength(f) ?? NaN, "m") },
    ];
  }
  const e = peakFieldAt({ frequencyHz: p.hz!, currentA: p.amps! }, FAR_SPOT, Math.PI / 2);
  return [
    { label: "Wavelength = c / f", value: formatSI(wavelength(p.hz!) ?? NaN, "m", 4) },
    { label: "Half-wave antenna", value: formatSI(halfWaveLength(p.hz!) ?? NaN, "m", 4) },
    { label: "Peak E, 1 km away", value: formatSI(e, "V/m") },
    { label: "Peak B, 1 km away", value: formatSI(e / SPEED_OF_LIGHT, "T") },
  ];
}

export function CircuitsPage(_props: RouteProps) {
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const hostRef = React.useRef<HTMLDivElement | null>(null);
  const gapRef = React.useRef<HTMLDivElement | null>(null);
  const stageRef = React.useRef<CircuitsStage | null>(null);
  const labelsRef = React.useRef(new Map<string, HTMLElement>());

  /* The running experiment lives in a ref: its clock never waits for React. */
  const labRef = React.useRef<Lab | null>(null);
  const lab = (labRef.current ??= createLab("divider"));
  const runRef = React.useRef({ playing: true, speed: 1 });

  const [presetId, setPresetId] = React.useState<CircuitPresetId>("divider");
  const [params, setParams] = React.useState(() => ({ ...lab.params }));
  const [reading, setReading] = React.useState(() => readLab(lab, SCOPE_W, SCOPE_H));
  const [playing, setPlaying] = React.useState(true);
  const [speed, setSpeed] = React.useState(1);
  const [electrons, setElectrons] = React.useState(false);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [hover, setHover] = React.useState<{ id: string; x: number; y: number } | null>(null);
  const [stageDown, setStageDown] = React.useState<null | "lost" | "none">(null);
  const [stageKey, setStageKey] = React.useState(0);
  const [width, setWidth] = React.useState(0);
  const [open, setOpen] = React.useState({ controls: true, readings: true });

  const preset = CIRCUIT_PRESETS.find((p) => p.id === presetId)!;
  const narrow = width > 0 && width < NARROW;
  const isCircuit = preset.places.length > 0;

  const refresh = React.useCallback(() => {
    if (labRef.current) setReading(readLab(labRef.current, SCOPE_W, SCOPE_H));
  }, []);

  /* The 3D view frames the bench for the space the header, panels and scope leave free. */
  const measureFree = React.useCallback(() => {
    const gap = gapRef.current;
    if (!gap || !rootRef.current?.clientWidth) return; // a hidden workspace tab measures 0
    stageRef.current?.setFreeRect({ x: gap.offsetLeft, y: gap.offsetTop, w: gap.offsetWidth, h: gap.offsetHeight });
  }, []);
  React.useLayoutEffect(() => {
    const seen = new ResizeObserver(measureFree);
    if (gapRef.current) seen.observe(gapRef.current);
    if (rootRef.current) seen.observe(rootRef.current);
    return () => seen.disconnect();
  }, [measureFree]);
  /* Swapping one panel for the other moves the gap without changing its size, which the observer cannot see. */
  React.useLayoutEffect(measureFree, [measureFree, open, narrow]);

  /* The page can sit in a narrow workspace tab on a wide screen, so its own width decides. */
  React.useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let last = 0;
    const measure = () => {
      const w = root.clientWidth;
      if (w === 0 || w === last) return;
      if (last === 0 && w < NARROW) {
        /* From the controls to the end of the row: what the bench gets once the readings are shut. */
        const gap = gapRef.current, row = gap?.parentElement;
        const bench = gap && row ? row.offsetLeft + row.offsetWidth - gap.offsetLeft : 0;
        setOpen({ controls: bench >= MIN_BENCH, readings: false });
      }
      else if (last >= NARROW && w < NARROW) setOpen((o) => ({ controls: o.controls, readings: o.readings && !o.controls }));
      last = w;
      setWidth(w);
    };
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(root);
    return () => seen.disconnect();
  }, []);

  React.useEffect(() => {
    const host = hostRef.current;
    if (!host || !labRef.current) return;
    let stage: CircuitsStage;
    try {
      stage = new CircuitsStage(host, {
        onSelect: (id) => { setSelectedId(id); if (labRef.current) labRef.current.bench.selectedId = id; },
        onHover: setHover,
        onContextLost: (lost) => setStageDown(lost ? "lost" : null),
      }, labRef.current.bench);
    } catch {
      setStageDown("none");
      return;
    }
    setStageDown(null);
    stageRef.current = stage;
    measureFree();
    let raf = 0;
    let last = performance.now();
    let sinceRead = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.max(0, (now - last) / 1000);
      last = now;
      const run = runRef.current;
      const here = labRef.current!;
      const moved = dt * run.speed;
      if (run.playing) advanceLab(here, moved);
      stage.renderFrame(here.bench, run.playing ? moved : dt, labelsRef.current, run.playing);
      sinceRead += dt;
      if (run.playing && sinceRead >= READ_EVERY) {
        sinceRead = 0;
        refresh();
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      stageRef.current = null;
      setHover(null);
      stage.dispose();
    };
  }, [stageKey, refresh, measureFree]);

  const play = (on: boolean) => { runRef.current.playing = on; setPlaying(on); };
  const pickPreset = (id: CircuitPresetId) => {
    const next = createLab(id);
    next.bench.electrons = electrons;
    labRef.current = next;
    setPresetId(id);
    setParams({ ...next.params });
    setSelectedId(null);
    setHover(null);
    play(true);
    refresh();
    stageRef.current?.showView(id);
  };
  const setParam = (id: string, value: number) => {
    setLabParam(lab, id, value);
    setParams({ ...lab.params });
    refresh();
  };
  const reset = () => { resetLab(lab); refresh(); };
  const step = () => { play(false); advanceLab(lab, 0.1); refresh(); };
  const showElectrons = (on: boolean) => { lab.bench.electrons = on; setElectrons(on); };
  const toggle = (which: "controls" | "readings") =>
    setOpen((o) => {
      const on = !o[which];
      if (narrow && on) return { controls: which === "controls", readings: which === "readings" };
      return { ...o, [which]: on };
    });
  const labelRef = (id: string) => (el: HTMLElement | null) => {
    if (el) labelsRef.current.set(id, el);
    else labelsRef.current.delete(id);
  };

  /** What a part or wire is called and reads right now. */
  const describe = (id: string): { name: string; value: string } | null => {
    if (id === "antenna") return { name: "Half-wave antenna", value: formatSI(halfWaveLength(params.hz ?? NaN) ?? NaN, "m", 4) };
    if (id.startsWith("node:")) {
      const node = reading.voltages.find((v) => v.id === id.slice(5));
      return node ? { name: node.name, value: formatSI(node.value, "V") } : null;
    }
    const part = lab.sim?.parts.find((p) => p.id === id);
    const place = preset.places.find((p) => p.id === id);
    if (!part || !place) return null;
    const unit = { R: "Ω", C: "F", L: "H", V: "V" }[part.kind];
    return { name: place.name, value: formatSI(part.value, unit) };
  };
  const hovered = hover ? describe(hover.id) : null;
  const chosen = selectedId ? describe(selectedId) : null;
  const chosenCurrent = reading.currents.find((c) => c.id === selectedId);
  const slowed = 1 / (preset.timeScale(params) * speed);
  const drift = copperDriftSpeed(reading.amps, WIRE_AREA) ?? 0;

  const controls = (
    <aside data-circuits-controls="" onWheel={stopWheel} className={`${PANEL} pointer-events-auto flex w-[272px] max-w-full shrink-0 flex-col gap-3.5 overflow-y-auto p-3.5`}>
      <div>
        <h2 className="text-sm font-semibold text-slate-50">{preset.name}</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-300">{preset.lesson}</p>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{preset.lookAt}</p>
      </div>
      <div className="flex flex-col gap-3">
        {preset.params.map((spec) => (
          <ParamSlider key={spec.id} spec={spec} value={params[spec.id] ?? spec.initial} onChange={(v) => setParam(spec.id, v)} />
        ))}
      </div>
      {presetId === "dipole" && (
        <div className="flex flex-wrap gap-1.5">
          {RADIO_BANDS.map((b) => (
            <button key={b.id} type="button" className={params.hz === b.hz ? BUTTON_ON : BUTTON} onClick={() => setParam("hz", b.hz)}>{b.label}</button>
          ))}
        </div>
      )}
      {presetId === "rc" && (
        <div className="flex gap-1.5" role="group" aria-label="Charge or discharge">
          <button type="button" aria-pressed={reading.charging} className={reading.charging ? BUTTON_ON : BUTTON} onClick={() => { setLabCharging(lab, true); refresh(); }}>Charge</button>
          <button type="button" aria-pressed={!reading.charging} className={!reading.charging ? BUTTON_ON : BUTTON} onClick={() => { setLabCharging(lab, false); refresh(); }}>Discharge</button>
        </div>
      )}
      {isCircuit ? (
        <div>
          <Heading>Beads show</Heading>
          <div className="flex gap-1.5" role="group" aria-label="What the beads show">
            <button type="button" aria-pressed={!electrons} className={!electrons ? BUTTON_ON : BUTTON} onClick={() => showElectrons(false)}>
              <span className="h-2 w-2 rounded-sm" style={{ background: CURRENT_COLOR }} />Current
            </button>
            <button type="button" aria-pressed={electrons} className={electrons ? BUTTON_ON : BUTTON} onClick={() => showElectrons(true)}>
              <span className="h-2 w-2 rounded-sm" style={{ background: ELECTRON_COLOR }} />Electrons
            </button>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">Electrons carry negative charge, so they drift against the current arrow used in circuit diagrams.</p>
          <div className="mt-3">
            <Heading>Wire colour is voltage</Heading>
            <div className="h-2 rounded-full" style={{ background: `linear-gradient(90deg, ${LOW_COLOR}, ${ZERO_COLOR}, ${HIGH_COLOR})` }} />
            <div className="mt-1 flex justify-between text-xs tabular-nums text-slate-400">
              <span>{formatSI(-lab.bench.voltsFull, "V")}</span><span>0</span><span>{formatSI(lab.bench.voltsFull, "V")}</span>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-xs leading-relaxed text-slate-400">{FAR_FIELD_NOTE} Distances are drawn in wavelengths, so every band looks the same size.</p>
      )}
    </aside>
  );

  const readings = (
    <aside data-circuits-readings="" onWheel={stopWheel} className={`${PANEL} pointer-events-auto flex w-[272px] max-w-full shrink-0 flex-col gap-3.5 overflow-y-auto p-3.5`}>
      {chosen && (
        <div className="rounded-xl border border-white/12 bg-white/5 p-2.5">
          <Row label={chosen.name} value={chosen.value} />
          {chosenCurrent && <Row label="Current through it" value={formatSI(chosenCurrent.value, "A")} />}
        </div>
      )}
      <div>
        <Heading>By the formula</Heading>
        {formulaRows(preset, params).map((r) => <Row key={r.label} {...r} />)}
      </div>
      {isCircuit ? (
        <>
          <div>
            <Heading>Voltage at each wire</Heading>
            {reading.voltages.map((v) => <Row key={v.id} label={v.name} value={formatSI(v.value, "V")} />)}
          </div>
          <div>
            <Heading>Current through each part</Heading>
            {reading.currents.map((c) => <Row key={c.id} label={c.name} value={formatSI(c.value, "A")} />)}
            <p className="mt-1 text-xs leading-relaxed text-slate-500">Minus means it flows out of the + end, as it does in a battery that is supplying power.</p>
          </div>
          {reading.energies.length > 0 && (
            <div>
              <Heading>Stored energy</Heading>
              {reading.energies.map((e) => <Row key={e.id} label={e.name} value={formatSI(e.value, "J")} />)}
              {reading.energies.length > 1 && <Row label="Total" value={formatSI(reading.energyTotal, "J", 4)} />}
            </div>
          )}
          <div>
            <Heading>Kirchhoff check (should be zero)</Heading>
            <Row label="Current left over at a joint" value={formatSI(reading.kcl, "A")} />
            <Row label="Voltage left over round a loop" value={formatSI(reading.kvl, "V")} />
          </div>
        </>
      ) : (
        <div>
          <Heading>The wave</Heading>
          <Row label="Electric field E" value="up and down" swatch={E_COLOR} />
          <Row label="Magnetic field B" value="side to side" swatch={B_COLOR} />
          <Row label="E ÷ B" value="speed of light" />
          <Row label="Twice as far away" value="half as strong" />
          <Row label="Along the rods" value="nothing" />
        </div>
      )}
    </aside>
  );

  return (
    <div ref={rootRef} data-circuits-page="" className="relative h-full w-full overflow-hidden bg-[#0a1220] text-slate-100">
      <div ref={hostRef} data-circuits-canvas="" className="absolute inset-0" />

      {/* Labels the 3D view slides over its parts. */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {!stageDown && (isCircuit ? preset.places : []).map((p) => (
          <span key={`${presetId}-${p.id}`} ref={labelRef(p.id)} style={{ visibility: "hidden" }} className="absolute left-0 top-0 whitespace-nowrap rounded-md bg-[#0b1322]/85 px-1.5 py-0.5 text-xs text-slate-200">
            {p.name}
          </span>
        ))}
        {!stageDown && reading.voltages.map((v) => (
          <span key={`${presetId}-node-${v.id}`} ref={labelRef(`node:${v.id}`)} style={{ visibility: "hidden" }} className="absolute left-0 top-0 whitespace-nowrap rounded-md bg-[#0b1322]/85 px-1.5 py-0.5 text-xs font-medium tabular-nums text-amber-100">
            {formatSI(v.value, "V")}
          </span>
        ))}
      </div>

      {hover && hovered && (
        <div className="pointer-events-none absolute z-30 rounded-lg border border-white/15 bg-[#0b1322]/95 px-2.5 py-1.5 text-xs" style={{ left: Math.max(4, Math.min(hover.x + 14, width - 190)), top: Math.max(4, hover.y - 40) }}>
          <span className="text-slate-300">{hovered.name}</span> <span className="font-medium tabular-nums">{hovered.value}</span>
        </div>
      )}

      <div className="pointer-events-none relative z-10 flex h-full flex-col gap-2 p-2.5">
        <header className={`${PANEL} pointer-events-auto flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2`}>
          <h1 className="flex items-center gap-2 text-sm font-semibold">
            <CircuitBoard className="h-4 w-4 text-sky-300" />Circuits &amp; Radio Waves
          </h1>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Experiments">
            {CIRCUIT_PRESETS.map((p) => (
              <button key={p.id} type="button" data-circuits-preset={p.id} aria-pressed={p.id === presetId} className={p.id === presetId ? BUTTON_ON : BUTTON} onClick={() => pickPreset(p.id)}>{p.short}</button>
            ))}
          </div>
          <div className="ml-auto flex flex-wrap gap-1.5">
            <button type="button" className={BUTTON} onClick={() => openFloatPaper(CIRCUITS_REPORT_ID, { title: "Circuits & Radio", section: preset.paperSection, dock: "right" })}>
              <BookOpen className="h-3.5 w-3.5" />Paper
            </button>
            <button type="button" className={BUTTON} onClick={() => openPage("/learn", "Learning Studio")}>
              <GraduationCap className="h-3.5 w-3.5" />Learn
            </button>
            <button type="button" aria-pressed={open.controls} className={open.controls ? BUTTON_ON : BUTTON} onClick={() => toggle("controls")}>
              <SlidersHorizontal className="h-3.5 w-3.5" />Controls
            </button>
            <button type="button" aria-pressed={open.readings} className={open.readings ? BUTTON_ON : BUTTON} onClick={() => toggle("readings")}>
              <Table2 className="h-3.5 w-3.5" />Readings
            </button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1 gap-2.5">
          {open.controls && controls}
          <div ref={gapRef} data-circuits-free="" className="min-w-0 flex-1" />
          {open.readings && !(narrow && open.controls) && readings}
        </div>

        <section aria-label="Playback and scope" onWheel={stopWheel} className={`${PANEL} pointer-events-auto shrink-0 px-3 py-2`}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <div className="flex gap-1.5">
              <button type="button" data-circuits-play="" className={BUTTON} onClick={() => play(!playing)}>
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}{playing ? "Pause" : "Play"}
              </button>
              <button type="button" className={BUTTON} onClick={step} title="Pause and move on a tenth of a second"><StepForward className="h-3.5 w-3.5" />Step</button>
              <button type="button" className={BUTTON} onClick={reset} title="Start this experiment again with the same values"><RotateCcw className="h-3.5 w-3.5" />Reset</button>
            </div>
            <div className="flex gap-1" role="group" aria-label="Speed">
              {SPEEDS.map((s) => (
                <button key={s} type="button" aria-pressed={speed === s} className={speed === s ? BUTTON_ON : BUTTON} onClick={() => { runRef.current.speed = s; setSpeed(s); }}>{s === 0.25 ? "¼" : s}×</button>
              ))}
            </div>
            <span className="text-xs tabular-nums text-slate-400">
              {formatSI(reading.time, "s")}{slowed > 1000 ? ` · time slowed ${formatTimes(slowed)}` : ""}
            </span>
            <div className="ml-auto flex flex-wrap gap-x-3 text-xs tabular-nums text-slate-300">
              {preset.traces.map((t, i) => (
                <span key={t.id} className="flex items-center gap-1.5">
                  <span className="h-0.5 w-3" style={{ background: t.color }} />{t.label} (±{formatSI(traceFull(lab, i as 0 | 1), t.unit)})
                </span>
              ))}
            </div>
          </div>
          <svg viewBox={`0 0 ${SCOPE_W} ${SCOPE_H}`} preserveAspectRatio="none" className="mt-1.5 h-[72px] w-full rounded-lg bg-black/35" role="img" aria-label={`${preset.traces.map((t) => t.label).join(" and ")} over the last ${SCOPE_SECONDS} seconds shown`}>
            <line x1={0} x2={SCOPE_W} y1={SCOPE_H / 2} y2={SCOPE_H / 2} stroke="rgba(148,163,184,0.35)" vectorEffect="non-scaling-stroke" />
            {preset.traces.map((t, i) => (
              <polyline key={t.id} points={reading.trace[i as 0 | 1]} fill="none" stroke={t.color} strokeWidth={1.8} strokeDasharray={i === 1 && !isCircuit ? "6 4" : undefined} vectorEffect="non-scaling-stroke" />
            ))}
          </svg>
          {isCircuit && (
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Beads are sped up so you can see them. In 1 mm² copper wire the real electrons drift at only {drift > 0 ? formatSI(drift, "m/s") : "0 m/s"} right now.
            </p>
          )}
        </section>
      </div>

      {reading.error && (
        <div role="alert" className="absolute left-1/2 top-24 z-40 -translate-x-1/2 rounded-xl border border-amber-400/40 bg-amber-950/95 px-4 py-2 text-xs text-amber-100">
          {reading.error} <button type="button" className="ml-2 underline" onClick={() => pickPreset(presetId)}>Start again</button>
        </div>
      )}
      {stageDown && (
        <div role="alert" className="absolute left-1/2 top-1/2 z-40 flex -translate-x-1/2 -translate-y-1/2 items-center gap-3 rounded-xl border border-amber-400/40 bg-amber-950/95 px-4 py-3 text-xs text-amber-100">
          <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" />
          <span>{stageDown === "lost" ? "The graphics card dropped the 3D view. Your circuit is still here." : "This browser would not start a 3D view."}</span>
          <button type="button" className="shrink-0 rounded-md border border-amber-300/50 bg-amber-500/20 px-2.5 py-1 font-semibold" onClick={() => setStageKey((k) => k + 1)}>Restart 3D view</button>
        </div>
      )}
    </div>
  );
}

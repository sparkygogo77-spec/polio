"use client";
/**
 * 🔊 SOUNDSTUDIO (J, 30 Nov 2026: "sound effect tracks created from a sound studio program built into the builder").
 *
 * The studio's page (`/sound`): his creatures' sounds, each one a few tracks on a timeline. Press a sound to hear it,
 * drag a track along the timeline or stretch its end, reshape the track picked (shape, pitch, loudness, fades, and
 * folded away: filter, wobble, grit), set which animation clip it plays on and when, and save it: one .wav, or the
 * whole sounds folder as a .zip laid out the way a Minecraft resource pack wants it.
 *
 * Round 1 (soundstudio-1) is four real arrangements of the same working parts, picked with `?layout=a|b|c|d`:
 * A tracks (list · timeline · track picked), B on the animation (the clip across the top, the sound dragged along it),
 * C mixer (every track a strip side by side), D cards (each sound a big card that opens in place).
 */
import * as React from "react";
import { Box, Download, FolderDown, Play, Plus, Repeat, RotateCcw, Square, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { modelUrl } from "@/features/agents/coordpanel/files/data";
import { CLIPS, CREATURES, MODELS } from "./presets";
import { bodyLength, packPath, peaks, RATE, renderLayer, soundLength, soundsJson, wavBytes, zipStore, type Cue, type Layer, type Sound, type Wave } from "./synth";
import { download, playSound, samplesOf } from "./player";
import { useSounds } from "./store";
import { openModel as openWorkspaceModel } from "@/features/models/float/open";

const INK = "#f6f1ff", DIM = "#a99fc4", GO = "#ff9238";
const EDGE = "1px solid rgba(255,255,255,.2)";
const pane: React.CSSProperties = { border: EDGE, borderRadius: 9, background: "rgba(8,6,18,.5)", color: INK, fontFamily: "Inter, system-ui, sans-serif", fontSize: 12, minWidth: 0, minHeight: 0 };
const field: React.CSSProperties = { height: 22, borderRadius: 5, border: EDGE, background: "rgba(255,255,255,.06)", color: INK, fontSize: 11.5, padding: "0 5px" };
const key = (onColour?: string): React.CSSProperties => ({ height: 24, padding: "0 8px", borderRadius: 6, border: EDGE, background: onColour ?? "rgba(255,255,255,.07)", color: onColour ? "#12081c" : INK, fontSize: 11.5, fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 5, whiteSpace: "nowrap" });

/** A track's colour says what it is made of. */
export const WAVES: { id: Wave; label: string; colour: string; title: string }[] = [
  { id: "sine", label: "Hum", colour: "#3fb6ff", title: "A smooth, round tone" },
  { id: "triangle", label: "Soft", colour: "#5fe08a", title: "A soft, flute-like tone" },
  { id: "saw", label: "Buzz", colour: "#ff9238", title: "A bright, buzzing tone" },
  { id: "square", label: "Hollow", colour: "#ff5fa8", title: "A hollow, clicky tone" },
  { id: "noise", label: "Hiss", colour: "#b48cff", title: "Air, hiss, crunch: no note" },
];
const colourOf = (w: Wave) => WAVES.find((x) => x.id === w)!.colour;
const r2 = (v: number) => Math.round(v * 100) / 100;
const secs = (v: number) => `${r2(v)} s`;

/* ---- one clock for the playhead, so only the line itself redraws while a sound plays ---- */
const clock = { id: "", start: 0, seconds: 0 };
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((f) => f());
function usePlaying(id: string): boolean {
  const [, bump] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => { listeners.add(bump); return () => { listeners.delete(bump); }; }, []);
  return clock.id === id;
}
let stopNow: (() => void) | null = null, endTimer = 0;
function stop() { stopNow?.(); stopNow = null; window.clearTimeout(endTimer); clock.id = ""; tell(); }
function play(sound: Sound, loop: () => boolean) {
  stop();
  const p = playSound(sound, {}, true);
  stopNow = p.stop;
  clock.id = sound.id; clock.start = performance.now(); clock.seconds = p.seconds;
  tell();
  endTimer = window.setTimeout(() => { if (loop()) { const now = useSounds.getState().sounds.find((s) => s.id === sound.id); if (now) play(now, loop); } else stop(); }, p.seconds * 1000);
}

function WaveShape({ data, colour, style }: { data: number[]; colour: string; style?: React.CSSProperties }) {
  const n = Math.max(2, data.length);
  let top = "", bottom = "";
  data.forEach((p, i) => {
    const x = ((i / (n - 1)) * 100).toFixed(2), h = Math.max(0.7, Math.min(1, p) * 48);
    top += `${i ? "L" : "M"}${x},${(50 - h).toFixed(2)}`;
    bottom = `L${x},${(50 + h).toFixed(2)}${bottom}`;
  });
  return <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden style={{ display: "block", width: "100%", height: "100%", ...style }}><path d={`${top}${bottom}Z`} fill={colour} /></svg>;
}
function useSoundWave(sound: Sound, n: number): number[] {
  const k = JSON.stringify([sound.layers, sound.echo, sound.room]);
  /* eslint-disable-next-line react-hooks/exhaustive-deps */
  return React.useMemo(() => peaks(samplesOf(sound), n), [k, n]);
}
function LayerWave({ layer, seed }: { layer: Layer; seed: number }) {
  const k = JSON.stringify(layer);
  /* eslint-disable-next-line react-hooks/exhaustive-deps */
  const data = React.useMemo(() => { const s = renderLayer({ ...layer, gain: 1 }, RATE, seed); return peaks(s, Math.max(24, Math.min(160, Math.round(layer.length * 160)))); }, [k, seed]);
  return <WaveShape data={data} colour="rgba(10,6,20,.78)" />;
}

function Playhead({ id, view }: { id: string; view: number }) {
  const on = usePlaying(id);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!on) return;
    let raf = 0;
    const tick = () => { const t = (performance.now() - clock.start) / 1000; if (ref.current) ref.current.style.left = `${Math.min(100, (t / view) * 100)}%`; raf = requestAnimationFrame(tick); };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [on, view]);
  return on ? <div ref={ref} data-sound-playhead="" style={{ position: "absolute", top: 0, bottom: 0, width: 2, background: "#fff", boxShadow: `0 0 8px ${GO}`, pointerEvents: "none", zIndex: 3 }} /> : null;
}

/** The main press: hear it. */
function PlayKey({ sound, big, loop }: { sound: Sound; big?: boolean; loop?: () => boolean }) {
  const on = usePlaying(sound.id);
  const d = big ? 40 : 22;
  return (
    <button type="button" data-sound-play={sound.id} data-playing={on ? "" : undefined} aria-label={on ? `Stop ${sound.name}` : `Play ${sound.name}`} title={on ? "Stop" : "Hear it"}
      className="tactile inline-flex shrink-0 items-center justify-center hover:brightness-110" style={{ width: d, height: d, borderRadius: big ? 10 : 6, border: 0, background: GO, color: "#1a0d02" }}
      onClick={(e) => { e.stopPropagation(); if (on) stop(); else play(sound, loop ?? (() => false)); }}>
      {on ? <Square style={{ width: d * 0.36, height: d * 0.36 }} fill="currentColor" /> : <Play style={{ width: d * 0.42, height: d * 0.42, marginLeft: 1 }} fill="currentColor" />}
    </button>
  );
}

/* ---- the sounds, by creature ---- */
function SoundList({ sounds, picked, onPick, across }: { sounds: Sound[]; picked: string; onPick: (id: string) => void; across?: boolean }) {
  const add = useSounds((s) => s.add);
  return (
    <div data-sound-list="" className={across ? "flex items-start gap-3 overflow-x-auto" : "flex flex-col gap-2 overflow-y-auto"} style={{ padding: 8 }}>
      {CREATURES.map((c) => (
        <div key={c.id} data-sound-creature={c.id} className={across ? "flex shrink-0 items-center gap-1" : "flex flex-col gap-1"}>
          <div className="flex items-center gap-1" style={{ color: DIM, fontSize: 11, fontWeight: 700, letterSpacing: 0.3 }}>
            <span style={{ fontSize: 14 }}>{c.emoji}</span><span style={{ flex: 1 }}>{c.name}</span>
            <button type="button" data-sound-add={c.id} aria-label={`New ${c.name} sound`} title={`New ${c.name.toLowerCase()} sound`} className="rounded p-0.5 hover:bg-white/10" onClick={() => onPick(add(c.id))}><Plus style={{ width: 12, height: 12 }} /></button>
          </div>
          {sounds.filter((s) => s.creature === c.id).map((s) => (
            <div key={s.id} data-sound-row={s.id} data-picked={s.id === picked ? "" : undefined} role="button" tabIndex={0} onClick={() => onPick(s.id)} onKeyDown={(e) => { if (e.key === "Enter") onPick(s.id); }}
              className="tactile flex cursor-pointer items-center gap-2" style={{ padding: "3px 6px 3px 3px", borderRadius: 7, border: s.id === picked ? `1px solid ${GO}` : "1px solid transparent", background: s.id === picked ? "rgba(255,146,56,.14)" : "rgba(255,255,255,.04)" }}>
              <PlayKey sound={s} />
              <span style={{ fontWeight: 600, whiteSpace: "nowrap" }}>{s.name}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/* ---- the timeline: one row a track ---- */
function Ruler({ view }: { view: number }) {
  const step = view <= 0.6 ? 0.1 : view <= 1.6 ? 0.25 : view <= 4 ? 0.5 : 1;
  const ticks: number[] = [];
  for (let t = 0; t <= view + 1e-6; t += step) ticks.push(r2(t));
  return <div style={{ position: "relative", height: 16, borderBottom: EDGE }}>{ticks.map((t) => <span key={t} style={{ position: "absolute", left: `${(t / view) * 100}%`, top: 0, bottom: 0, borderLeft: "1px solid rgba(255,255,255,.25)", paddingLeft: 3, fontSize: 9.5, color: DIM, fontVariantNumeric: "tabular-nums" }}>{t}s</span>)}</div>;
}
function Timeline({ sound, picked, onPick }: { sound: Sound; picked: string; onPick: (id: string) => void }) {
  const patchLayer = useSounds((s) => s.patchLayer);
  const addLayer = useSounds((s) => s.addLayer);
  const view = Math.max(0.4, bodyLength(sound) * 1.12);
  const drag = (e: React.PointerEvent, l: Layer, stretch: boolean) => {
    const lane = (e.currentTarget as HTMLElement).closest("[data-sound-lane]") as HTMLElement | null;
    if (!lane) return;
    e.preventDefault(); e.stopPropagation();
    onPick(l.id);
    const w = lane.getBoundingClientRect().width, x0 = e.clientX, v0 = view;
    const move = (ev: PointerEvent) => {
      const d = ((ev.clientX - x0) / w) * v0;
      patchLayer(sound.id, l.id, stretch ? { length: r2(Math.max(0.02, l.length + d)) } : { start: r2(Math.max(0, l.start + d)) });
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  return (
    <div data-sound-timeline="" style={{ display: "grid", gridTemplateColumns: "118px 1fr", rowGap: 3, padding: 8, alignContent: "start", overflowY: "auto" }}>
      <button type="button" data-sound-layer-add="" title="Add a track" className="tactile" style={{ ...key(), height: 16, fontSize: 10.5, justifySelf: "start" }} onClick={() => onPick(addLayer(sound.id))}><Plus style={{ width: 10, height: 10 }} />Track</button>
      <div style={{ position: "relative" }}><Ruler view={view} /></div>
      {sound.layers.map((l, i) => {
        const on = l.id === picked, c = colourOf(l.wave);
        return (
          <React.Fragment key={l.id}>
            <div data-sound-layer-name={l.id} role="button" tabIndex={0} onClick={() => onPick(l.id)} className="flex cursor-pointer items-center gap-1" style={{ height: 34, paddingRight: 6, color: on ? INK : DIM, fontWeight: on ? 700 : 500, opacity: l.mute ? 0.5 : 1 }}>
              <button type="button" aria-label={l.mute ? "Unmute" : "Mute"} title={l.mute ? "Muted: press to hear it again" : "Mute this track"} className="rounded p-0.5 hover:bg-white/10" onClick={(e) => { e.stopPropagation(); patchLayer(sound.id, l.id, { mute: !l.mute }); }}>
                {l.mute ? <VolumeX style={{ width: 12, height: 12 }} /> : <Volume2 style={{ width: 12, height: 12, color: c }} />}
              </button>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l.name}</span>
            </div>
            <div data-sound-lane={l.id} style={{ position: "relative", height: 34, borderRadius: 5, background: "rgba(255,255,255,.035)" }} onPointerDown={() => onPick(l.id)}>
              <div data-sound-block={l.id} data-picked={on ? "" : undefined} title={`${l.name}: starts at ${secs(l.start)}, ${secs(l.length)} long. Drag to move it, drag its right end to stretch it.`}
                onPointerDown={(e) => drag(e, l, false)}
                style={{ position: "absolute", top: 2, bottom: 2, left: `${(l.start / view) * 100}%`, width: `${Math.max(0.6, (l.length / view) * 100)}%`, borderRadius: 5, background: c, opacity: l.mute ? 0.35 : 1, cursor: "grab", touchAction: "none", outline: on ? "2px solid #fff" : "none", boxShadow: on ? `0 0 12px ${c}` : "none", overflow: "hidden" }}>
                <LayerWave layer={l} seed={i + 1} />
                <div data-sound-stretch={l.id} onPointerDown={(e) => drag(e, l, true)} style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: 7, cursor: "ew-resize", background: "rgba(10,6,20,.35)" }} />
              </div>
              <Playhead id={sound.id} view={view} />
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}

/* ---- the track picked ---- */
function Dial({ label, value, min, max, step, log, unit, title, onChange }: { label: string; value: number; min: number; max: number; step?: number; log?: boolean; unit?: string; title?: string; onChange: (v: number) => void }) {
  const to = (v: number) => (log ? Math.log(v / min) / Math.log(max / min) : (v - min) / (max - min));
  const from = (p: number) => (log ? min * Math.pow(max / min, p) : min + p * (max - min));
  const shown = value >= 100 ? Math.round(value) : r2(value);
  return (
    <label title={title} className="flex items-center gap-2" style={{ height: 20 }}>
      <span style={{ width: 62, color: DIM, fontSize: 11, whiteSpace: "nowrap" }}>{label}</span>
      <input type="range" min={0} max={1} step={0.001} value={Math.max(0, Math.min(1, to(Math.max(min, value))))} style={{ flex: 1, minWidth: 40, accentColor: GO, height: 14 }}
        onChange={(e) => { const v = from(Number(e.target.value)); onChange(step ? Math.round(v / step) * step : log ? Math.round(v) : r2(v)); }} />
      <span style={{ width: 52, textAlign: "right", fontSize: 11, fontVariantNumeric: "tabular-nums" }}>{shown}{unit ? ` ${unit}` : ""}</span>
    </label>
  );
}
function Fold({ name, on, word, children, onToggle }: { name: string; on: boolean; word: string; children: React.ReactNode; onToggle: (on: boolean) => void }) {
  return (
    <div data-sound-fold={name} data-on={on ? "" : undefined} style={{ borderTop: EDGE, paddingTop: 4 }}>
      <button type="button" aria-expanded={on} className="flex w-full items-center gap-2" style={{ height: 20, color: on ? INK : DIM, fontSize: 11.5, fontWeight: 600 }} onClick={() => onToggle(!on)}>
        <span style={{ width: 9, height: 9, borderRadius: 9, background: on ? GO : "transparent", border: `1px solid ${on ? GO : DIM}` }} />{word}<span style={{ flex: 1 }} /><span style={{ color: DIM, fontWeight: 400 }}>{on ? "on" : "off"}</span>
      </button>
      {on ? <div className="flex flex-col" style={{ gap: 1, paddingTop: 2 }}>{children}</div> : null}
    </div>
  );
}
function Inspector({ sound, layer, wide }: { sound: Sound; layer: Layer | undefined; wide?: boolean }) {
  const patchLayer = useSounds((s) => s.patchLayer);
  const removeLayer = useSounds((s) => s.removeLayer);
  if (!layer) return <div data-sound-inspector="" style={{ padding: 10, color: DIM }}>Pick a track to shape it.</div>;
  const set = (p: Partial<Layer>) => patchLayer(sound.id, layer.id, p);
  const tone = layer.wave !== "noise";
  const col: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 1, minWidth: wide ? 230 : 0, flex: wide ? 1 : undefined };
  return (
    <div data-sound-inspector={layer.id} className={wide ? "flex flex-wrap gap-4" : "flex flex-col gap-2 overflow-y-auto"} style={{ padding: 8 }}>
      <div style={col}>
        <div className="flex items-center gap-1" style={{ marginBottom: 3 }}>
          <input aria-label="Track name" data-sound-layer-rename="" value={layer.name} onChange={(e) => set({ name: e.target.value })} style={{ ...field, flex: 1, minWidth: 0, fontWeight: 700 }} />
          <button type="button" data-sound-layer-remove="" aria-label="Remove this track" title="Remove this track" className="rounded p-1 hover:bg-white/10" onClick={() => removeLayer(sound.id, layer.id)}><Trash2 style={{ width: 12, height: 12 }} /></button>
        </div>
        <div className="flex gap-1" role="group" aria-label="What it is made of" style={{ marginBottom: 3 }}>
          {WAVES.map((w) => <button key={w.id} type="button" data-sound-wave={w.id} aria-pressed={layer.wave === w.id} title={w.title} className="tactile" style={{ ...key(layer.wave === w.id ? w.colour : undefined), flex: 1, justifyContent: "center", padding: 0, borderColor: w.colour }} onClick={() => set({ wave: w.id })}>{w.label}</button>)}
        </div>
        {tone ? <Dial label="Pitch" unit="Hz" log min={20} max={8000} value={layer.from} title="The note it starts on" onChange={(v) => set({ from: v })} /> : null}
        {tone ? <Dial label="Slides to" unit="Hz" log min={20} max={8000} value={layer.to} title="The note it ends on: lower falls, higher rises" onChange={(v) => set({ to: v })} /> : null}
        <Dial label="Loudness" min={0} max={1} value={layer.gain} onChange={(v) => set({ gain: v })} />
      </div>
      <div style={col}>
        <Dial label="Starts at" unit="s" min={0} max={4} value={layer.start} onChange={(v) => set({ start: v })} />
        <Dial label="Length" unit="s" min={0.02} max={4} value={layer.length} onChange={(v) => set({ length: v })} />
        <Dial label="Fade in" unit="s" min={0.001} max={1} log value={layer.attack} onChange={(v) => set({ attack: Math.round(v * 1000) / 1000 })} />
        <Dial label="Fade out" unit="s" min={0.001} max={2} log value={layer.release} onChange={(v) => set({ release: Math.round(v * 1000) / 1000 })} />
      </div>
      <div style={col}>
        <Fold name="filter" word="Filter" on={!!layer.filter} onToggle={(on) => set({ filter: on ? { kind: "low", from: 2000, to: 600, q: 1 } : undefined })}>
          {layer.filter ? <>
            <div className="flex gap-1">{([["low", "Muffle"], ["band", "Narrow"], ["high", "Thin"]] as const).map(([k, w]) => <button key={k} type="button" aria-pressed={layer.filter!.kind === k} className="tactile" style={{ ...key(layer.filter!.kind === k ? GO : undefined), flex: 1, justifyContent: "center", height: 20 }} onClick={() => set({ filter: { ...layer.filter!, kind: k } })}>{w}</button>)}</div>
            <Dial label="From" unit="Hz" log min={40} max={12000} value={layer.filter.from} onChange={(v) => set({ filter: { ...layer.filter!, from: v } })} />
            <Dial label="To" unit="Hz" log min={40} max={12000} value={layer.filter.to} onChange={(v) => set({ filter: { ...layer.filter!, to: v } })} />
            <Dial label="Sharpness" min={0.3} max={12} value={layer.filter.q} onChange={(v) => set({ filter: { ...layer.filter!, q: v } })} />
          </> : null}
        </Fold>
        <Fold name="wobble" word="Wobble (loudness)" on={!!layer.wobble} onToggle={(on) => set({ wobble: on ? { rate: 12, depth: 0.6 } : undefined })}>
          {layer.wobble ? <>
            <Dial label="Speed" unit="/s" log min={0.2} max={90} value={layer.wobble.rate} onChange={(v) => set({ wobble: { ...layer.wobble!, rate: r2(v) } })} />
            <Dial label="Depth" min={0} max={1} value={layer.wobble.depth} onChange={(v) => set({ wobble: { ...layer.wobble!, depth: v } })} />
          </> : null}
        </Fold>
        {tone ? <Fold name="vibrato" word="Waver (pitch)" on={!!layer.vibrato} onToggle={(on) => set({ vibrato: on ? { rate: 7, depth: 0.5 } : undefined })}>
          {layer.vibrato ? <>
            <Dial label="Speed" unit="/s" log min={0.2} max={60} value={layer.vibrato.rate} onChange={(v) => set({ vibrato: { ...layer.vibrato!, rate: r2(v) } })} />
            <Dial label="Depth" min={0} max={12} value={layer.vibrato.depth} onChange={(v) => set({ vibrato: { ...layer.vibrato!, depth: v } })} />
          </> : null}
        </Fold> : null}
        <Fold name="grit" word="Grit" on={!!layer.grit} onToggle={(on) => set({ grit: on ? 0.4 : undefined })}>
          <Dial label="Amount" min={0.01} max={1} value={layer.grit ?? 0} onChange={(v) => set({ grit: v })} />
        </Fold>
      </div>
    </div>
  );
}

/* ---- which animation it plays on ---- */
const clipSeconds = (name: string, sound: Sound, at: number) => CLIPS[name] ?? Math.max(2, at + soundLength(sound));
function Cues({ sound, lane }: { sound: Sound; lane?: boolean }) {
  const setCues = useSounds((s) => s.setCues);
  const set = (i: number, p: Partial<Cue>) => setCues(sound.id, sound.cues.map((c, j) => (j === i ? { ...c, ...p } : c)));
  const names = Array.from(new Set([...Object.keys(CLIPS).filter((n) => n.startsWith(sound.creature)), ...sound.cues.map((c) => c.clip)]));
  const model = MODELS[sound.creature];
  const dragCue = (e: React.PointerEvent, i: number, c: Cue, dur: number) => {
    const bar = (e.currentTarget as HTMLElement).parentElement!;
    e.preventDefault();
    const w = bar.getBoundingClientRect().width, x0 = e.clientX;
    const move = (ev: PointerEvent) => set(i, { at: r2(Math.max(0, Math.min(dur, c.at + ((ev.clientX - x0) / w) * dur))) });
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  return (
    <div data-sound-cues="" className="flex flex-col gap-1" style={{ padding: 8 }}>
      <div className="flex flex-wrap items-center gap-2">
        <span style={{ color: DIM, fontSize: 11, fontWeight: 700 }}>Plays on</span>
        {!lane ? sound.cues.map((c, i) => (
          <span key={i} data-sound-cue={c.clip} className="inline-flex items-center gap-1" style={{ border: EDGE, borderRadius: 6, padding: "1px 2px 1px 4px" }}>
            <select aria-label="Animation" value={c.clip} onChange={(e) => set(i, { clip: e.target.value })} style={{ ...field, border: 0, background: "transparent", maxWidth: 150 }}>{names.map((n) => <option key={n} value={n} style={{ color: "#111" }}>{n.replace(/_/g, " ")}</option>)}</select>
            <span style={{ color: DIM }}>at</span>
            <input aria-label="Second in the animation" type="number" min={0} step={0.01} value={c.at} onChange={(e) => set(i, { at: Math.max(0, Number(e.target.value) || 0) })} style={{ ...field, width: 52 }} />
            <span style={{ color: DIM }}>s</span>
            <button type="button" aria-label="Take this animation off" title="Take it off this animation" className="rounded p-0.5 hover:bg-white/10" onClick={() => setCues(sound.id, sound.cues.filter((_, j) => j !== i))}><X style={{ width: 11, height: 11 }} /></button>
          </span>
        )) : null}
        <button type="button" data-sound-cue-add="" title="Play it on another animation too" className="tactile" style={{ ...key(), height: 22 }} onClick={() => setCues(sound.id, [...sound.cues, { clip: names.find((n) => !sound.cues.some((c) => c.clip === n)) ?? `${sound.creature}_idle`, at: 0 }])}><Plus style={{ width: 11, height: 11 }} />Animation</button>
        {model ? <a data-sound-on-model="" href={`/models?model=${encodeURIComponent(modelUrl("lanterns", model))}&name=${encodeURIComponent(model.split("/").pop()!.replace(/\.glb$/, ""))}`} onClick={(e) => { e.preventDefault(); openWorkspaceModel({ name: model.split("/").pop()!.replace(/\.glb$/, ""), url: modelUrl("lanterns", model) }); }} title="Open the model in your workspace: its sounds play in step with its animations" className="tactile" style={{ ...key(), height: 22, textDecoration: "none" }}><Box style={{ width: 11, height: 11 }} />Hear it on the {sound.creature}</a> : null}
      </div>
      {lane ? sound.cues.map((c, i) => {
        const dur = clipSeconds(c.clip, sound, c.at);
        return (
          <div key={i} data-sound-cue={c.clip} style={{ display: "grid", gridTemplateColumns: "118px 1fr 22px", alignItems: "center", gap: 0 }}>
            <select aria-label="Animation" value={c.clip} onChange={(e) => set(i, { clip: e.target.value })} style={{ ...field, marginRight: 6, minWidth: 0 }}>{names.map((n) => <option key={n} value={n} style={{ color: "#111" }}>{n.replace(/_/g, " ")}</option>)}</select>
            <div data-sound-cue-lane="" title={`${c.clip.replace(/_/g, " ")}: ${secs(dur)} long. Drag the sound to where it should play.`} style={{ position: "relative", height: 26, borderRadius: 5, background: "repeating-linear-gradient(90deg, rgba(63,182,255,.16) 0 1px, rgba(63,182,255,.07) 1px 24px)", border: "1px solid rgba(63,182,255,.4)" }}>
              <div data-sound-cue-block="" onPointerDown={(e) => dragCue(e, i, c, dur)} style={{ position: "absolute", top: 2, bottom: 2, left: `${(c.at / dur) * 100}%`, width: `${Math.max(1.2, Math.min(100 - (c.at / dur) * 100, (soundLength(sound) / dur) * 100))}%`, borderRadius: 4, background: GO, cursor: "grab", touchAction: "none", color: "#1a0d02", fontSize: 10, fontWeight: 700, paddingLeft: 4, lineHeight: "22px", whiteSpace: "nowrap", overflow: "visible" }}>{secs(c.at)}</div>
            </div>
            <button type="button" aria-label="Take this animation off" title="Take it off this animation" className="rounded p-0.5 hover:bg-white/10" style={{ justifySelf: "end" }} onClick={() => setCues(sound.id, sound.cues.filter((_, j) => j !== i))}><X style={{ width: 11, height: 11 }} /></button>
          </div>
        );
      }) : null}
    </div>
  );
}

/* ---- the top of a sound: hear it, its shape, echo and room, save ---- */
function Head({ sound, project, loop, setLoop, slim }: { sound: Sound; project: string; loop: boolean; setLoop: (v: boolean) => void; slim?: boolean }) {
  const patch = useSounds((s) => s.patch);
  const reset = useSounds((s) => s.reset);
  const all = useSounds((s) => s.sounds);
  const data = useSoundWave(sound, 220);
  const loopRef = React.useRef(loop);
  loopRef.current = loop;
  const [said, setSaid] = React.useState("");
  const saveOne = () => { const path = packPath(project, sound); download(path.split("/").slice(-2).join("_"), wavBytes(samplesOf(sound)), "audio/wav"); setSaid(`Saved. In the mod it goes to ${path}`); };
  const saveAll = () => {
    const enc = new TextEncoder();
    const files = all.map((s) => ({ name: packPath(project, s), bytes: wavBytes(samplesOf(s)) }));
    files.push({ name: `assets/${project}/sounds.json`, bytes: enc.encode(JSON.stringify(soundsJson(project, all), null, 2)) });
    download(`${project}-sounds.zip`, zipStore(files), "application/zip");
    setSaid(`Saved ${all.length} sounds and sounds.json as ${project}-sounds.zip`);
  };
  return (
    <div data-sound-head={sound.id} className="flex flex-col gap-2" style={{ padding: 8 }}>
      <div className="flex items-center gap-2">
        <PlayKey sound={sound} big loop={() => loopRef.current} />
        <div style={{ minWidth: 0 }}>
          <input aria-label="Sound name" data-sound-name="" value={sound.name} onChange={(e) => patch(sound.id, { name: e.target.value })} style={{ ...field, height: 24, fontSize: 15, fontWeight: 800, border: 0, background: "transparent", width: 150, padding: 0 }} />
          <div style={{ color: DIM, fontSize: 11 }}>{CREATURES.find((c) => c.id === sound.creature)?.name ?? sound.creature} · {secs(soundLength(sound))} · {sound.layers.length} tracks</div>
        </div>
        <div data-sound-wave="" style={{ flex: 1, height: slim ? 40 : 64, minWidth: 60, position: "relative" }}><WaveShape data={data} colour={GO} /><Playhead id={sound.id} view={soundLength(sound)} /></div>
        <button type="button" data-sound-loop="" aria-pressed={loop} title={loop ? "Looping: press to play it once" : "Play it round and round"} className="tactile" style={{ ...key(loop ? GO : undefined), padding: "0 6px" }} onClick={() => setLoop(!loop)}><Repeat style={{ width: 12, height: 12 }} /></button>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <div style={{ width: 150 }}><Dial label="Echo" min={0} max={0.8} value={sound.echo?.mix ?? 0} title="How loud the echo is" onChange={(v) => patch(sound.id, { echo: v > 0.005 ? { time: sound.echo?.time ?? 0.12, feedback: sound.echo?.feedback ?? 0.35, mix: v } : undefined })} /></div>
        {sound.echo ? <div style={{ width: 150 }}><Dial label="Echo gap" unit="s" min={0.02} max={0.5} value={sound.echo.time} onChange={(v) => patch(sound.id, { echo: { ...sound.echo!, time: v } })} /></div> : null}
        <div style={{ width: 150 }}><Dial label="Room" min={0} max={1} value={sound.room ?? 0} title="How much cave is on it" onChange={(v) => patch(sound.id, { room: v > 0.005 ? v : undefined })} /></div>
        <span style={{ flex: 1 }} />
        <button type="button" data-sound-reset="" title="Back to how this sound came" className="tactile" style={key()} onClick={() => reset(sound.id)}><RotateCcw style={{ width: 11, height: 11 }} />Start over</button>
        <button type="button" data-sound-save="" title={`Save this sound as a .wav (${packPath(project, sound)})`} className="tactile" style={key()} onClick={saveOne}><Download style={{ width: 11, height: 11 }} />Save .wav</button>
        <button type="button" data-sound-save-all="" title={`Save every sound, laid out as the mod's sounds folder (assets/${project}/sounds/…) with sounds.json`} className="tactile" style={key(GO)} onClick={saveAll}><FolderDown style={{ width: 12, height: 12 }} />Save the sounds folder</button>
      </div>
      {said ? <div data-sound-said="" style={{ color: DIM, fontSize: 11 }}>{said}</div> : null}
    </div>
  );
}

/* ---- C: every track a strip ---- */
function Strips({ sound, picked, onPick }: { sound: Sound; picked: string; onPick: (id: string) => void }) {
  const patchLayer = useSounds((s) => s.patchLayer);
  const addLayer = useSounds((s) => s.addLayer);
  return (
    <div data-sound-strips="" className="flex gap-2 overflow-x-auto" style={{ padding: 8 }}>
      {sound.layers.map((l, i) => {
        const set = (p: Partial<Layer>) => patchLayer(sound.id, l.id, p), c = colourOf(l.wave), on = l.id === picked;
        return (
          <div key={l.id} data-sound-strip={l.id} data-picked={on ? "" : undefined} onPointerDown={() => onPick(l.id)} className="flex shrink-0 flex-col gap-1" style={{ width: 216, padding: 6, borderRadius: 8, border: on ? `1px solid ${c}` : EDGE, boxShadow: on ? `0 0 12px ${c}55` : "none", opacity: l.mute ? 0.55 : 1 }}>
            <div className="flex items-center gap-1">
              <button type="button" aria-label={l.mute ? "Unmute" : "Mute"} className="rounded p-0.5 hover:bg-white/10" onClick={() => set({ mute: !l.mute })}>{l.mute ? <VolumeX style={{ width: 12, height: 12 }} /> : <Volume2 style={{ width: 12, height: 12, color: c }} />}</button>
              <b style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l.name}</b>
              <span style={{ color: c, fontSize: 10.5, fontWeight: 700 }}>{WAVES.find((w) => w.id === l.wave)!.label}</span>
            </div>
            <div style={{ height: 34, borderRadius: 5, background: c, overflow: "hidden" }}><LayerWave layer={l} seed={i + 1} /></div>
            <Dial label="Loudness" min={0} max={1} value={l.gain} onChange={(v) => set({ gain: v })} />
            {l.wave !== "noise" ? <Dial label="Pitch" unit="Hz" log min={20} max={8000} value={l.from} onChange={(v) => set({ from: v })} /> : <Dial label="Fade out" unit="s" log min={0.001} max={2} value={l.release} onChange={(v) => set({ release: Math.round(v * 1000) / 1000 })} />}
            <Dial label="Starts at" unit="s" min={0} max={4} value={l.start} onChange={(v) => set({ start: v })} />
            <Dial label="Length" unit="s" min={0.02} max={4} value={l.length} onChange={(v) => set({ length: v })} />
          </div>
        );
      })}
      <button type="button" data-sound-layer-add="" title="Add a track" className="tactile shrink-0" style={{ ...key(), height: "auto", width: 44, justifyContent: "center" }} onClick={() => onPick(addLayer(sound.id))}><Plus style={{ width: 14, height: 14 }} /></button>
    </div>
  );
}

/* ---- D: each sound a card ---- */
function Cards({ sounds, picked, onPick }: { sounds: Sound[]; picked: string; onPick: (id: string) => void }) {
  return (
    <div data-sound-cards="" className="flex flex-col gap-2" style={{ padding: 8 }}>
      {CREATURES.map((c) => (
        <div key={c.id} className="flex flex-wrap items-stretch gap-2">
          <div className="flex items-center gap-1" style={{ width: 96, color: DIM, fontWeight: 700 }}><span style={{ fontSize: 18 }}>{c.emoji}</span>{c.name}</div>
          {sounds.filter((s) => s.creature === c.id).map((s) => <Card key={s.id} sound={s} on={s.id === picked} onPick={onPick} />)}
        </div>
      ))}
    </div>
  );
}
function Card({ sound, on, onPick }: { sound: Sound; on: boolean; onPick: (id: string) => void }) {
  const data = useSoundWave(sound, 70);
  return (
    <div data-sound-row={sound.id} data-picked={on ? "" : undefined} role="button" tabIndex={0} onClick={() => onPick(sound.id)} className="tactile flex cursor-pointer flex-col gap-1" style={{ width: 150, padding: 6, borderRadius: 9, border: on ? `1px solid ${GO}` : EDGE, background: on ? "rgba(255,146,56,.14)" : "rgba(255,255,255,.04)" }}>
      <div className="flex items-center gap-2"><PlayKey sound={sound} /><b style={{ flex: 1 }}>{sound.name}</b><span style={{ color: DIM, fontSize: 10.5 }}>{secs(soundLength(sound))}</span></div>
      <div style={{ height: 30 }}><WaveShape data={data} colour={on ? GO : "#b48cff"} /></div>
    </div>
  );
}

export type StudioLayout = "a" | "b" | "c" | "d";
export function SoundStudio() {
  const sounds = useSounds((s) => s.sounds);
  const q = React.useMemo(() => new URLSearchParams(typeof window === "undefined" ? "" : window.location.search), []);
  const layout = (["a", "b", "c", "d"].includes(q.get("layout") ?? "") ? q.get("layout") : "a") as StudioLayout;
  const project = (q.get("project") ?? "lanterns").toLowerCase().replace(/[^a-z0-9_]/g, "") || "lanterns";
  const [pickedId, setPicked] = React.useState(() => q.get("sound") ?? (q.get("creature") ? `${q.get("creature")}-` : "spider-bite"));
  const sound = sounds.find((s) => s.id === pickedId) ?? sounds.find((s) => s.id.startsWith(pickedId)) ?? sounds[0]!;
  const [layerId, setLayer] = React.useState("");
  const [loop, setLoop] = React.useState(false);
  const layer = sound.layers.find((l) => l.id === layerId) ?? sound.layers[0];
  const pick = (id: string) => { setPicked(id); setLayer(""); };
  React.useEffect(() => () => stop(), []);
  const head = <Head sound={sound} project={project} loop={loop} setLoop={setLoop} slim={layout === "b" || layout === "d"} />;
  const timeline = <Timeline sound={sound} picked={layer?.id ?? ""} onPick={setLayer} />;
  let body: React.ReactNode;
  if (layout === "b") {
    body = <>
      <div style={pane}><SoundList sounds={sounds} picked={sound.id} onPick={pick} across /></div>
      <div style={{ ...pane, flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>{head}<div style={{ borderTop: EDGE }}><Cues sound={sound} lane /></div><div style={{ borderTop: EDGE, flex: 1, overflowY: "auto" }}>{timeline}</div></div>
      <div style={pane}><Inspector sound={sound} layer={layer} wide /></div>
    </>;
  } else if (layout === "c") {
    body = <div className="flex min-h-0 flex-1 gap-2">
      <div style={{ ...pane, width: 172, overflowY: "auto" }}><SoundList sounds={sounds} picked={sound.id} onPick={pick} /></div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div style={pane}>{head}<div style={{ borderTop: EDGE }}><Cues sound={sound} /></div></div>
        <div style={pane}><Strips sound={sound} picked={layer?.id ?? ""} onPick={setLayer} /></div>
        <div style={{ ...pane, flex: 1, overflowY: "auto" }}><Inspector sound={sound} layer={layer} wide /></div>
      </div>
    </div>;
  } else if (layout === "d") {
    body = <>
      <div style={{ ...pane, maxHeight: "44%", overflowY: "auto" }}><Cards sounds={sounds} picked={sound.id} onPick={pick} /></div>
      <div style={{ ...pane, flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", borderColor: GO }}>
        {head}<div style={{ borderTop: EDGE }}><Cues sound={sound} /></div>
        <div className="flex min-h-0 flex-1" style={{ borderTop: EDGE }}><div style={{ flex: 1, minWidth: 0, overflowY: "auto" }}>{timeline}</div><div style={{ width: 300, borderLeft: EDGE, overflowY: "auto" }}><Inspector sound={sound} layer={layer} /></div></div>
      </div>
    </>;
  } else {
    body = <div className="flex min-h-0 flex-1 gap-2">
      <div style={{ ...pane, width: 172, overflowY: "auto" }}><SoundList sounds={sounds} picked={sound.id} onPick={pick} /></div>
      <div style={{ ...pane, flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>{head}<div style={{ borderTop: EDGE }}><Cues sound={sound} /></div><div style={{ borderTop: EDGE, flex: 1, overflowY: "auto" }}>{timeline}</div></div>
      <div style={{ ...pane, width: 300, overflowY: "auto" }}><Inspector sound={sound} layer={layer} /></div>
    </div>;
  }
  return (
    <div data-sound-studio={layout} data-sound-project={project} className="flex h-[calc(100dvh-3.5rem)] min-h-[480px] flex-col gap-2 p-3">
      <h1 className="text-lg font-semibold text-fg" style={{ lineHeight: 1 }}>Sound studio</h1>
      {body}
    </div>
  );
}

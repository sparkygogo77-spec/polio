"use client";
/**
 * 🔊 SOUNDMAP: the thin sound track under 🎞 ANIMMAP's queue (J, 6 Dec: "a sound track that i can edit (not too thick
 * of console please)"). One 22 px line: each queued step's sounds from the sound map as marks at their frame; drag a
 * mark to retime it, press it for a short list (swap the sound, volume, mute); a step with no sound shows a red
 * "missing" mark with its suggestion. As the queue plays (`t`), each mark it passes is played (studio sounds for real,
 * game sounds as a short stand-in tone) and noted on `window.__soundmapPlays`.
 */
import * as React from "react";
import { create } from "zustand";
import { Play, Square, Volume2, VolumeX } from "lucide-react";
import { MAPS } from "@/features/animmap/maps";
import type { QItem } from "@/features/animmap/mapRules";
import { dragTick, editMark, shortName, swapList, trackMarks, type Edits, type Mark, type MarkEdit, type Queued } from "./soundmap.ts";
import { presetOf } from "./presets";
import { playSound } from "./player";
import { familyOf, standIn, suggested } from "@/features/animmap/standIns";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)", RED = "#ff6b7a";
const SANS = "Inter, system-ui, sans-serif";

/* ---------- J's edits, kept (and what Save writes for the mod) ---------- */
const KEY = "polio.soundmap.v1";
type Store = { edits: Edits; loaded: boolean; load: () => void; edit: (id: string, p: MarkEdit) => void; reset: () => void };
export const useSoundMap = create<Store>((set, get) => ({
  edits: {}, loaded: false,
  load: () => { if (get().loaded) return; let edits: Edits = {}; try { edits = (JSON.parse(localStorage.getItem(KEY) ?? "{}") as { edits?: Edits }).edits ?? {}; } catch { /* fresh */ } set({ edits, loaded: true }); },
  edit: (id, p) => { const edits = editMark(get().edits, id, p); set({ edits }); try { localStorage.setItem(KEY, JSON.stringify({ edits })); } catch { /* full */ } },
  reset: () => { set({ edits: {} }); try { localStorage.removeItem(KEY); } catch { /* none */ } },
}));

/** A queued 🎞 ANIMMAP item as the sound map sees it (its variant's own id, so the hammer gets the hammer's sounds). */
export function queuedOf(q: QItem): Queued {
  for (const m of Object.values(MAPS)) {
    const node = m.anims.find((a) => a.id === q.anim)?.chain.find((n) => n.id === q.node);
    if (node) return { key: q.key, node: q.node, seconds: q.seconds, variantId: node.variants?.[q.variant]?.id };
  }
  return { key: q.key, node: q.node, seconds: q.seconds };
}

/* ---------- hearing a mark ---------- */
type Win = Window & { __soundmapPlays?: { id: string; sound?: string; at: number }[]; webkitAudioContext?: typeof AudioContext };
let ctx: AudioContext | null = null;
function hear(m: Mark) {
  if (typeof window === "undefined" || m.muted) return;
  /* 🎞 ANIMMAP2: a missing step plays its suggestion softly (heard as it would be); a game sound its own stand-in. */
  const sound = m.missing ? suggested(m.suggest) : m.sound;
  if (!sound) return;
  ((window as Win).__soundmapPlays ??= []).push({ id: m.id, sound, at: performance.now(), ...(m.missing ? { suggested: true } : {}), family: familyOf(sound) } as { id: string; sound?: string; at: number });
  const preset = sound.startsWith("studio:") ? presetOf(sound.slice(7)) : undefined;
  if (preset) { try { playSound(preset); } catch { /* no audio */ } return; }
  if (sound.startsWith("minecraft:")) { try { playSound(standIn(sound, m.pitch, (m.missing ? 0.4 : 1) * m.volume)); } catch { /* no audio */ } return; }
  try {
    const W = window as Win;
    ctx ??= new (window.AudioContext ?? W.webkitAudioContext!)();
    const o = ctx.createOscillator(), g = ctx.createGain(), now = ctx.currentTime;
    o.type = "triangle"; o.frequency.setValueAtTime(330 * m.pitch, now); o.frequency.exponentialRampToValueAtTime(220 * m.pitch, now + 0.12);
    g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(Math.max(0.001, 0.22 * m.volume), now + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    o.connect(g).connect(ctx.destination); o.start(now); o.stop(now + 0.16);
  } catch { /* no audio */ }
}

/**
 * The track. `t` is the queue's play head in seconds (null: stopped) when a host plays it (🎞 ANIMMAP's Play);
 * leave it out and the track carries its own small Play.
 */
export function SoundTrack({ queue, t: hostT, tint = "#9fb6ff" }: { queue: readonly QItem[]; t?: number | null; tint?: string }) {
  const st = useSoundMap();
  React.useEffect(() => { st.load(); }, [st]);
  const queued = React.useMemo(() => queue.map(queuedOf), [queue]);
  const track = trackMarks(queued, st.edits);
  const total = Math.max(0.1, track.total);
  const bar = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState<string | null>(null);

  /* own play head when no host plays it */
  const [ownT, setOwnT] = React.useState<number | null>(null);
  const own = hostT === undefined;
  const t = own ? ownT : hostT;
  React.useEffect(() => {
    if (!own || ownT == null) return;
    let raf = 0; const t0 = performance.now() - ownT * 1000;
    const tick = (now: number) => { const nt = (now - t0) / 1000; if (nt >= track.total) { setOwnT(null); return; } setOwnT(nt); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [own, ownT == null, track.total]);

  /* play each mark the head passes */
  const prev = React.useRef<number | null>(null);
  React.useEffect(() => {
    const p = prev.current; prev.current = t ?? null;
    if (t == null) return;
    const from = p == null || p > t ? -1e-9 : p;
    for (const m of track.marks) if (m.at > from && m.at <= t) hear(m);
    if (p == null) for (const m of track.marks) if (m.at === 0) hear(m);
  }, [t, track.marks]);

  const opened = open ? track.marks.find((m) => m.id === open) : undefined;
  return (
    <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 4 }}>
      {own ? (
        <button type="button" data-soundtrack-play="" disabled={!queue.length} onClick={() => setOwnT(ownT == null ? 0 : null)} title={ownT == null ? "Play the sounds" : "Stop"}
          style={{ display: "grid", placeItems: "center", width: 22, height: 22, flex: "none", borderRadius: 999, border: `1px solid ${tint}`, background: `${tint}22`, color: INK, cursor: "pointer" }}>
          {ownT == null ? <Play size={10} /> : <Square size={9} />}
        </button>
      ) : null}
      <div ref={bar} data-soundtrack="" data-animmap-sounds="" data-count={track.marks.length} style={{ position: "relative", flex: 1, height: 22, borderRadius: 6, border: `1px solid ${EDGE}`, background: "rgba(0,0,0,.22)" }}>
        {track.starts.slice(1).map((s, i) => <span key={i} aria-hidden style={{ position: "absolute", left: `${(s / total) * 100}%`, top: 3, bottom: 3, width: 1, background: EDGE }} />)}
        {t != null ? <span aria-hidden style={{ position: "absolute", left: `${(t / total) * 100}%`, top: 0, bottom: 0, width: 2, background: tint }} /> : null}
        {track.marks.map((m) => {
          const near = t != null && Math.abs(t - m.at) < 0.12 && !m.muted && !m.missing;
          /* the label gets the room up to the next mark (the full name is in the tooltip and the list) */
          const next = track.marks.reduce((n, o) => (o !== m && o.at >= m.at && (o.at > m.at || track.marks.indexOf(o) > track.marks.indexOf(m)) ? Math.min(n, o.at) : n), total);
          const room = `max(16px, calc(${((next - m.at) / total) * 100}% - 2px))`;
          const col = m.missing ? RED : tint;
          return (
            <span key={`${m.item}-${m.id}`} data-soundmark={m.id} data-tick={m.tick} data-muted={m.muted ? "" : undefined} data-missing={m.missing ? "" : undefined}
              title={m.missing ? `Missing: ${m.suggest ?? "no sound yet"} Press to give it one.` : `${m.name} at frame ${m.tick} (${(m.tick / 20).toFixed(2)} s), volume ${Math.round(m.volume * 100)}%. Drag to retime, press to swap, mute or set the volume.`}
              onPointerDown={(e) => {
                const el = e.currentTarget; const x0 = e.clientX; const w = bar.current?.offsetWidth ?? 1; let moved = false;
                el.setPointerCapture(e.pointerId);
                el.onpointermove = (ev) => { const dx = ev.clientX - x0; if (Math.abs(dx) > 3 && !m.missing) { moved = true; st.edit(m.id, { tick: dragTick(m.tick, dx, w, total) }); } };
                el.onpointerup = () => { el.onpointermove = null; el.onpointerup = null; if (!moved) setOpen(open === m.id ? null : m.id); };
              }}
              style={{ position: "absolute", left: `calc(${(m.at / total) * 100}% - 6px)`, top: 3, display: "flex", alignItems: "center", gap: 3, height: 16, maxWidth: room, overflow: "hidden", textOverflow: "ellipsis", boxSizing: "border-box", padding: "0 4px", borderRadius: 4, cursor: m.missing ? "pointer" : "ew-resize",
                background: near ? col : m.muted ? "transparent" : `${col}33`, border: `1px ${m.missing ? "dashed" : "solid"} ${m.muted ? EDGE : `${col}99`}`, color: m.muted ? DIM : INK, font: `600 9px ${SANS}`, whiteSpace: "nowrap", userSelect: "none", touchAction: "none", opacity: m.muted ? 0.7 : 1 }}>
              {m.muted || m.missing ? <VolumeX size={9} style={{ flex: "none" }} /> : <Volume2 size={9} style={{ flex: "none" }} />}<span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{m.name}</span>
            </span>
          );
        })}
      </div>
      {opened ? <SwapList mark={opened} tint={tint} close={() => setOpen(null)} /> : null}
    </div>
  );
}

/** The short list a press opens, just above the track: other sounds, volume, mute. */
function SwapList({ mark, tint, close }: { mark: Mark; tint: string; close: () => void }) {
  const st = useSoundMap();
  const list = Array.from(new Set([...(mark.sound ? [mark.sound] : []), ...swapList(mark.step)])).slice(0, 6);
  const chip = (on: boolean): React.CSSProperties => ({ height: 22, padding: "0 8px", borderRadius: 6, border: `1px solid ${on ? tint : EDGE}`, background: on ? `${tint}30` : "rgba(255,255,255,.05)", color: INK, font: `600 10px ${SANS}`, cursor: "pointer", whiteSpace: "nowrap" });
  return (
    <div data-soundswap={mark.id} style={{ position: "absolute", left: 0, right: 0, bottom: 28, zIndex: 5, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4, padding: 6, borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(12,10,28,.96)", boxShadow: "0 6px 20px rgba(0,0,0,.4)" }}>
      {mark.missing && mark.suggest ? <span style={{ flexBasis: "100%", color: DIM, font: `500 10px ${SANS}` }}>Missing. {mark.suggest}</span> : null}
      {list.map((s) => <button key={s} type="button" data-soundswap-pick={s} title={s} onClick={() => { st.edit(mark.id, { sound: s, mute: false }); close(); }} style={chip(s === mark.sound && !mark.missing)}>{shortName(s)}</button>)}
      <span style={{ flex: 1 }} />
      {!mark.missing ? (
        <>
          <input type="range" min={0} max={200} step={5} value={Math.round(mark.volume * 100)} data-soundswap-volume="" title="Volume" aria-label="Volume"
            onChange={(e) => st.edit(mark.id, { volume: Number(e.target.value) / 100 })} style={{ width: 80, accentColor: tint }} />
          <span style={{ color: DIM, font: `500 10px ${SANS}`, width: 30 }}>{Math.round(mark.volume * 100)}%</span>
          <button type="button" data-soundswap-mute="" onClick={() => { st.edit(mark.id, { mute: !mark.muted }); close(); }} style={chip(mark.muted)}>{mark.muted ? "Unmute" : "Mute"}</button>
        </>
      ) : null}
      <button type="button" onClick={close} aria-label="Close" style={{ ...chip(false), padding: "0 6px" }}>×</button>
    </div>
  );
}

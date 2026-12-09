"use client";
/**
 * 🎞 ANIMMAP2 (job 1: "Play runs on the flat stage in the map, not on the 3D model in the sandbox"). "On the model" in
 * the map's queue opens the sandbox's Play in the held-item view (`/fplab?animq=1`: the real arm, lantern and ring, the
 * same world as the model sandbox) and this strip, docked at the top of the lab's panel, plays the map's queue there:
 * each item's take from its window, one after the other, with the map's sound track under it. An item with no recorded
 * take (a webshooter state, a mob clip) says so and the model holds still for its seconds.
 */
import * as React from "react";
import { Play, Square, Undo2 } from "lucide-react";
import { labAt, playingAt, soundTrack, type ClipRef } from "./mapRules";
import { DURATIONS } from "./Puppet";
import { useAnimMap } from "./AnimMap";
import { SoundTrack } from "@/features/sound/SoundTrack";

export const LAB_QUEUE_PARAM = "animq";
export const labQueueHref = () => `/fplab?${LAB_QUEUE_PARAM}=1`;
const on = () => typeof window !== "undefined" && new URLSearchParams(window.location.search).has(LAB_QUEUE_PARAM);

type Win = Window & { __animmapLab?: { index: number; clip: string | null; tt: number; at: number }[] };

/** `drive(clip, t)`: put the lab's take `clip` at `t` seconds (null: no take for this item, hold still). */
export function LabQueue({ drive, tint = "#3ddc84" }: { drive: (clip: ClipRef | null, t: number) => void; tint?: string }) {
  const st = useAnimMap();
  React.useEffect(() => { st.load(); }, [st]);
  const [shown] = React.useState(on);
  const q = st.queue;
  const total = soundTrack(q, st.edits).total;
  const [t, setT] = React.useState<number | null>(null);
  const driveRef = React.useRef(drive);
  driveRef.current = drive;
  /* start on its own once the queue is read (J pressed "On the model" to see it play) */
  const started = React.useRef(false);
  React.useEffect(() => { if (shown && st.loaded && q.length && !started.current) { started.current = true; setT(0); } }, [shown, st.loaded, q.length]);
  React.useEffect(() => {
    if (t == null) return;
    let raf = 0; const t0 = performance.now() - t * 1000;
    const tick = (now: number) => {
      const nt = (now - t0) / 1000;
      if (nt >= total) { setT(null); return; }
      const at = labAt(q, nt, DURATIONS);
      if (at) {
        driveRef.current(at.clip, at.tt);
        const log = ((window as Win).__animmapLab ??= []);
        if (!log.length || log[log.length - 1]!.index !== at.index) log.push({ index: at.index, clip: at.clip ? `${at.clip.file}/${at.clip.take}` : null, tt: at.tt, at: nt });
      }
      setT(nt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t == null, total, q]);
  if (!shown) return null;
  const now = t == null ? null : playingAt(q, t);
  return (
    <section data-animmap-lab="" data-playing={now && now.index >= 0 ? q[now.index]!.key : undefined} className="flex flex-col gap-1.5 rounded-md border p-2" style={{ borderColor: `${tint}88` }}>
      <div className="flex items-center gap-1.5 text-xs font-semibold text-fg">
        <button type="button" data-animmap-lab-play="" disabled={!q.length} onClick={() => setT(t == null ? 0 : null)} title={t == null ? "Play the queue on the model" : "Stop"}
          className="tactile grid size-7 place-items-center rounded-full border" style={{ borderColor: tint, background: `${tint}22` }}>
          {t == null ? <Play size={12} /> : <Square size={10} />}
        </button>
        <span className="flex-1">The animation map&apos;s queue</span>
        <a href="#" onClick={(e) => { e.preventDefault(); window.history.back(); }} title="Back to the map" className="tactile grid size-7 place-items-center rounded-md border border-border text-fg-muted hover:text-fg"><Undo2 size={12} /></a>
      </div>
      {q.length ? (
        <ol data-animmap-lab-items="" className="flex flex-col gap-0.5">
          {q.map((x, i) => {
            const lit = now?.index === i;
            return (
              <li key={x.key} data-animmap-lab-item={x.node} data-on={lit ? "" : undefined} data-flat={x.clip ? undefined : ""}
                className="flex items-center gap-1.5 rounded px-1.5 py-0.5 text-[11px]" style={{ background: lit ? `${tint}30` : "transparent", color: lit ? "var(--fg, #fff)" : undefined }}>
                <span className="min-w-0 flex-1 truncate">{x.label}</span>
                {x.clip ? null : <span className="text-[10px] text-fg-muted" title="No recorded take for this one yet: the model holds still">no take</span>}
                <span className="tabular-nums text-fg-muted">{x.seconds.toFixed(1)}s</span>
              </li>
            );
          })}
        </ol>
      ) : <p className="text-[11px] text-fg-muted">The queue is empty: line animations up in the map first.</p>}
      {q.length ? <SoundTrack queue={q} t={t} tint={tint} /> : null}
    </section>
  );
}

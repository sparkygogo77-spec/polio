"use client";
/**
 * 🔊 SOUNDSTUDIO: a model's sounds, in step with its animation. While a model plays in the Model view, each sound
 * tied to one of its clips (`Sound.cues`: the clip's name and the second in it) plays the moment the clip passes
 * that second, every time it loops; paused, nothing plays. A model whose file is named for a clip (a single take:
 * `spiderhunt_spider_bite_a.glb`) counts as that clip, timed by the take's own clock. One small speaker turns it
 * off, and it shows only when the model on screen has a sound.
 */
import * as React from "react";
import { frameLoop } from "@/core/lib/atRest";
import { Volume2, VolumeX } from "lucide-react";
import { cueClip, cueCrossed } from "./synth";
import { playSound } from "./player";
import { useSounds } from "./store";
import { thingOf } from "@/features/soundear/earRules";

type Stage = {
  world?: unknown;
  paused: boolean;
  playing(): { clips: { name: string; duration: number; time: number }[] };
  timeline(): { time: number; duration: number; paused: boolean } | null;
};

export function ClipSounds({ stage, model, className, style }: { stage: () => Stage | null; model: string; className?: string; style?: React.CSSProperties }) {
  const sounds = useSounds((s) => s.sounds);
  const on = useSounds((s) => s.inModels);
  const setOn = useSounds((s) => s.setInModels);
  const [tied, setTied] = React.useState<string[]>([]);
  const live = React.useRef({ sounds, on, model });
  live.current = { sounds, on, model };
  React.useEffect(() => {
    let seen = "";
    const prev = new Map<string, number>();
    const tick = () => {
      const st = stage();
      const line = st?.timeline() ?? null;
      if (!st || !line) { if (seen) { seen = ""; setTied([]); } prev.clear(); return; }
      const clips = st.playing().clips;
      const names = clips.map((c) => c.name);
      const has: string[] = [];
      const { sounds: all, on: play, model: file } = live.current;
      for (const s of all) for (const cue of s.cues) {
        const which = cueClip(cue, names, file);
        if (which === null) continue;
        if (!has.includes(s.id)) has.push(s.id);
        const now = which ? clips.find((c) => c.name === which)!.time : line.time;
        const key = `${s.id}|${cue.clip}|${cue.at}`;
        const before = prev.get(key) ?? -1;
        prev.set(key, now);
        /* A scrub while paused moves the clock without playing anything. */
        if (play && !st.paused && now !== before && cueCrossed(before, now, cue.at)) playSound(s, { clip: cue.clip, clipTime: now });
      }
      const k = has.join(",");
      if (k !== seen) { seen = k; setTied(has); }
    };
    return frameLoop(tick);
  }, [stage]);
  /* 🔊 SOUNDEAR: the one speaker for all of it: his own studio sounds, and what the sandbox and its creatures play by themselves */
  if (!tied.length && !thingOf(model) && !stage()?.world) return null;
  const names = sounds.filter((s) => tied.includes(s.id)).map((s) => s.name.toLowerCase()).join(", ") || "everyone here";
  return (
    <button type="button" data-clip-sounds={on ? "on" : "off"} data-clip-sounds-tied={tied.join(",")} aria-pressed={on} aria-label={on ? "Sounds on" : "Sounds off"}
      title={on ? `Sounds on: ${names} play in step with the animation. Press to turn them off.` : `Sounds off. Press to hear ${names} in step with the animation.`}
      className={`tactile inline-flex items-center justify-center hover:brightness-110 ${className ?? ""}`}
      style={{ width: 26, height: 26, borderRadius: 6, border: "1px solid rgba(255,255,255,.22)", background: on ? "#ff9238" : "rgba(10,6,20,.82)", color: on ? "#1a0d02" : "#d9d0ee", ...style }}
      onPointerDown={(e) => e.stopPropagation()} onClick={() => setOn(!on)}>
      {on ? <Volume2 style={{ width: 14, height: 14 }} /> : <VolumeX style={{ width: 14, height: 14 }} />}
    </button>
  );
}

"use client";
/** 🗂 PANE3 section · World tab: how far the generated world reaches, and the thoughts over every creature. */
import * as React from "react";
import { Globe } from "lucide-react";
import type { ModelStage } from "@/features/models/viewer";
import type { PaneSection } from "./types";

const INK = "#f6f1ff", DIM = "#a9b6c8";

/** J (2 Dec: "generate as big of an area as i need"): how far the generated world reaches, built in chunks round the view. */
function WorldSize({ stage }: { stage: () => ModelStage | null }) {
  const st = stage();
  const now = st?.worldSize?.() ?? null;
  const [r, setR] = React.useState(now ?? 2);
  React.useEffect(() => { if (now !== null) setR(now); }, [now]);
  const [labels, setLabels] = React.useState(() => st?.thoughtsOn?.() ?? true);
  if (now === null) return null;
  return (
    <>
      <label className="flex items-center gap-2" style={{ color: DIM }} title="How big an area is generated round the view (built in chunks, so far ground costs only while you are near it)">
        <span style={{ width: 62, flex: "none" }}>World size</span>
        <input type="range" data-world-size={r} min={1} max={12} step={1} value={r} onChange={(e) => { const v = Number(e.target.value); setR(v); stage()?.setWorldSize(v); }} className="min-w-0 flex-1" />
        <span style={{ width: 58, flex: "none", textAlign: "right", color: INK }}>{(r * 2 + 1) * 32} blocks</span>
      </label>
      {/* 🌊 SIMVIEW3 (J, 03:32: "i want to see the status of what its thinking"): a label over each creature. */}
      <label className="flex items-center gap-2" style={{ color: DIM }} title="A small label over every creature with what it is thinking now">
        <input type="checkbox" data-thought-labels="" checked={labels} onChange={(e) => { setLabels(e.target.checked); stage()?.setThoughts(e.target.checked); }} />Thoughts over them
      </label>
      <GameLookRows stage={stage} />
    </>
  );
}

/**
 * 🌿 SHADELOOK (J, 3 Dec: "I want my game to look like my actual shaded in game"): the game look's switches and the
 * time each frame takes. Game look = his pack's grade, warm sun, sky and haze; Sky = when the game sky shows (Play only
 * keeps the background he picks on the board); Wind = leaves and grass sway; Lantern glow = green motes round the eye.
 */
function GameLookRows({ stage }: { stage: () => ModelStage | null }) {
  const [s, setS] = React.useState(() => stage()?.gameLookState?.() ?? null);
  React.useEffect(() => { const t = window.setInterval(() => setS(stage()?.gameLookState?.() ?? null), 500); return () => window.clearInterval(t); }, [stage]);
  if (!s) return null;
  const set = (patch: Parameters<ModelStage["setGameLook"]>[0]) => { stage()?.setGameLook(patch); setS(stage()?.gameLookState?.() ?? null); };
  const box = (key: "on" | "sway" | "glow", label: string, title: string) => (
    <label className="flex items-center gap-2" style={{ color: DIM }} title={title}>
      <input type="checkbox" data-game-look={key} checked={s[key]} onChange={(e) => set({ [key]: e.target.checked })} />{label}
    </label>
  );
  return (
    <>
      {box("on", "Game look", "Your game's shaded look: Complementary's tone and vignette, the warm sun, the sky with clouds and the far haze")}
      {s.on && (
        <label className="flex items-center gap-2" style={{ color: DIM }} title="When the game sky shows (Play only keeps the background you pick on the board)">
          <span style={{ width: 62, flex: "none" }}>Sky</span>
          <select data-game-sky="" value={s.sky} onChange={(e) => set({ sky: e.target.value as "play" | "always" | "never" })} className="min-w-0 flex-1" style={{ background: "transparent", color: INK }}>
            <option value="play">In Play, Fly and Held</option>
            <option value="always">Always</option>
            <option value="never">Never (my background)</option>
          </select>
        </label>
      )}
      {box("sway", "Wind in leaves and grass", "Leaves and grass sway gently, as in your game")}
      {box("glow", "Lantern glow", "Green Lantern motes floating round you")}
      <div data-frame-ms={s.ms} style={{ color: DIM }} title="How long each frame takes to draw (16.7 ms = 60 frames a second). When frames run slow for a while, trees stop casting shadows.">
        Frame <span style={{ color: s.ms && s.ms > 18 ? "#ffb070" : INK }}>{s.ms ? `${s.ms.toFixed(1)} ms · ${s.fps} fps` : "…"}</span>{s.quality === "lower" ? " · trees cast no shadow (slow)" : ""}
      </div>
    </>
  );
}

export const worldSection: PaneSection = {
  id: "world", title: "World", tab: "world", icon: Globe,
  shown: (c) => c.world,
  note: (c) => { const n = c.stage()?.worldSize?.(); return n ? `${(n * 2 + 1) * 32} blocks` : undefined; },
  render: (c) => <WorldSize stage={c.stage} />,
};

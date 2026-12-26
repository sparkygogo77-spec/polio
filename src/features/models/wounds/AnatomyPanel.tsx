"use client";

import { useState } from "react";
import { Button, Slider } from "@/core/ui";
import { anatomyFrame, anatomyPixels, anatomyPresets, anatomyView, type AnatomyView } from "./anatomyView";
import { AnatomyLayersLiveSection } from "@/features/sandbox/AnatomyLayersStrip";

const layers = { showSkull: "Skull", showBrain: "Brain", showBones: "Bones", showBlood: "Blood" } as const;

export function AnatomyPanel({ onChange }: { onChange?: (view: AnatomyView) => void }) {
  const [view, setView] = useState<AnatomyView>(() => anatomyView());
  const [headshot, setHeadshot] = useState(true);
  function change(next: AnatomyView) {
    const value = anatomyView(next);
    setView(value);
    onChange?.(value);
  }
  const frame = anatomyFrame(view, headshot);
  return (
    <section aria-label="Anatomy" className="grid gap-2 rounded-md bg-panel p-2 text-plain text-fg">
      <svg viewBox="0 0 40 64" role="img" aria-label={headshot ? "Headshot preview" : "Intact preview"}
        className="h-56 w-full rounded-md bg-elevated" shapeRendering="crispEdges">
        {frame.chunks.map((chunk, i) => {
          const paths = new Map<number, string>();
          anatomyPixels(chunk).forEach((rgb, j) => {
            const x = j % chunk.width, y = Math.floor(j / chunk.width);
            paths.set(rgb, (paths.get(rgb) ?? "") + `M${x} ${y}h1v1h-1z`);
          });
          return <g key={i} transform={`translate(${chunk.x} ${chunk.y})`} opacity={chunk.layer === "skin" ? view.skinOpacity : 1}>
            {Array.from(paths, ([rgb, d]) => <path key={rgb} fill={`#${rgb.toString(16).padStart(6, "0")}`} d={d} />)}
          </g>;
        })}
      </svg>
      <Button size="xs" aria-pressed={headshot} variant={headshot ? "subtle" : "default"}
        onClick={() => setHeadshot(!headshot)}>Preview headshot</Button>
      <div className="flex flex-wrap gap-1">
        {Object.entries(anatomyPresets).map(([name, preset]) => {
          const active = (Object.keys(preset) as (keyof AnatomyView)[]).every(key => preset[key] === view[key]);
          return <Button key={name} size="xs" aria-pressed={active} variant={active ? "primary" : "default"}
            onClick={() => {
              if (name === "Headshot Anatomy") setHeadshot(true);
              change(preset);
            }}>{name}</Button>;
        })}
      </div>
      <div className="flex gap-2">Skin
        <Slider aria-label="Skin opacity" value={[view.skinOpacity]} min={0} max={1} step={.01}
          readout={v => Math.round(v * 100) + "%"} onValueChange={([skinOpacity]) => change({ ...view, skinOpacity: skinOpacity ?? 1 })} />
      </div>
      <div className="flex flex-wrap gap-1">
        {(Object.keys(layers) as (keyof typeof layers)[]).map(key =>
          <Button key={key} size="xs" aria-pressed={view[key]} variant={view[key] ? "subtle" : "default"}
            onClick={() => change({ ...view, [key]: !view[key] })}>{layers[key]}</Button>)}
      </div>
      <AnatomyLayersLiveSection />
    </section>
  );
}

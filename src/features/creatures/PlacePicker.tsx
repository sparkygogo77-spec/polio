"use client";
/**
 * 🌳 BIOMES (J, 2 Dec: "take one real seed. map the best parts of it and load in certain parts based on what i need"):
 * "Load place" under World size: the atlas of the one real Minecraft seed (`public/places/atlas.json`) as a list and a
 * map; pick a spot (or click a dot on the map) and its real blocks replace the generated world. "Generated" goes back.
 */
import * as React from "react";
import type { ModelStage } from "@/features/models/viewer";
import type { Atlas, PlaceFile } from "./place";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)";
let atlasP: Promise<Atlas | null> | null = null;
const files = new Map<string, Promise<PlaceFile | null>>();
export function loadAtlas(): Promise<Atlas | null> {
  atlasP ??= fetch("/places/atlas.json").then((r) => (r.ok ? (r.json() as Promise<Atlas>) : null)).catch(() => null);
  return atlasP;
}
export function loadPlaceFile(id: string): Promise<PlaceFile | null> {
  if (!files.has(id)) files.set(id, fetch(`/places/${id}.json`).then((r) => (r.ok ? (r.json() as Promise<PlaceFile>) : null)).catch(() => null));
  return files.get(id)!;
}

export function PlacePicker({ stage }: { stage: () => ModelStage | null }) {
  const [atlas, setAtlas] = React.useState<Atlas | null>(null);
  const [now, setNow] = React.useState<string | null>(() => stage()?.placeNow?.() ?? null);
  const [busy, setBusy] = React.useState("");
  const [map, setMap] = React.useState(false);
  React.useEffect(() => { let on = true; void loadAtlas().then((a) => { if (on) setAtlas(a); }); return () => { on = false; }; }, []);
  if (!atlas) return null;
  const go = async (id: string) => {
    if (id === "") { stage()?.loadPlace(null); setNow(null); return; }
    setBusy(id);
    const f = await loadPlaceFile(id);
    setBusy("");
    if (f && stage()?.loadPlace(f)) setNow(id);
  };
  const spot = atlas.spots.find((s) => s.id === now);
  const m = atlas.map;
  return (
    <div className="grid gap-1" data-place-picker="">
      <label className="flex items-center gap-2" style={{ color: DIM }} title={`Real places from one Minecraft seed (${atlas.seed}): their blocks load in place of the generated world`}>
        <span style={{ width: 62, flex: "none" }}>Load place</span>
        <select data-place-select="" value={now ?? ""} onChange={(e) => void go(e.target.value)} className="min-w-0 flex-1 rounded-md"
          style={{ height: 24, color: INK, background: "rgba(255,255,255,.06)", border: `1px solid ${EDGE}`, font: "inherit" }}>
          <option value="">Generated world</option>
          {atlas.spots.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <button type="button" data-place-map-toggle="" onClick={() => setMap((v) => !v)} title="The seed's map: click a dot to load that place"
          className="tactile rounded-md" style={{ height: 24, padding: "0 6px", color: INK, background: map ? "rgba(93,255,168,.14)" : "rgba(255,255,255,.06)", border: `1px solid ${EDGE}`, font: "inherit" }}>Map</button>
      </label>
      {busy ? <div style={{ color: DIM }}>Loading {atlas.spots.find((s) => s.id === busy)?.name}…</div> : spot ? <div data-place-note="" style={{ color: DIM }}>{spot.note} · at {spot.x}, {spot.z}{spot.mobs.length ? ` · lives here: ${spot.mobs.join(", ")}` : ""}</div> : null}
      {map ? (
        <div data-place-map="" style={{ position: "relative", width: "100%", aspectRatio: "1", borderRadius: 6, overflow: "hidden", border: `1px solid ${EDGE}` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/places/${m.file}`} alt={`Map of seed ${atlas.seed}`} style={{ width: "100%", height: "100%", imageRendering: "pixelated", display: "block" }} />
          {atlas.spots.map((s) => {
            const left = ((s.x - m.x0) / m.size) * 100, top = ((s.z - m.z0) / m.size) * 100;
            return (
              <button key={s.id} type="button" data-place-dot={s.id} title={`${s.name}: ${s.note}`} onClick={() => void go(s.id)}
                style={{ position: "absolute", left: `${left}%`, top: `${top}%`, transform: "translate(-50%,-50%)", width: 12, height: 12, borderRadius: 6, padding: 0, cursor: "pointer",
                  background: s.id === now ? "#5dffa8" : "#fff", border: "2px solid #111" }} />
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

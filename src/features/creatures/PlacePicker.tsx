"use client";
/**
 * 🌳 BIOMES (J, 2 Dec: "take one real seed. map the best parts of it and load in certain parts based on what i need"):
 * "Load place" under World size. Pick a spot of the seed's atlas (or click a dot on its map) and that place's blocks
 * replace the generated world, with its mobs. Real places (cut from the real game, `public/places/atlas.json`) when
 * they are there; otherwise the seeded biome world (`biomegen.ts`: seed box, Random, size). "Generated" goes back.
 */
import * as React from "react";
import type { ModelStage } from "@/features/models/viewer";
import type { Atlas, AtlasSpot, PlaceFile } from "./place";
import { slotStates, type Pick, type SpiderTable } from "./spiderBiome";
import SPIDER_TABLE from "@/data/spider-biomes.json";
import { Advanced } from "@/features/hub/pane/Advanced";
import { BIOME_COLOUR, generatePlace, heightAt, seedAtlas, seedOf, SEA } from "./biomegen";
import { useSandbox } from "./sandbox";
import { ARENA_SPOTS } from "./arenas";
import { DEEPSEA_SPOTS, generateDeepSea, takeOf } from "./deepsea";
import { preyFieldOf } from "./prey";
import { VillageSpawnControls } from "./VillageSpawnControls";

/**
 * 💬 SANDWORDS (🧫 SIMTEST, 10 Dec: Big cave said "lives here: spider" and set down creepers and villagers): who walks
 * in the loaded place now, from the place itself (its mobs) and the animals that came in with its chunks.
 */
export function livesNow(st: ModelStage | null): string[] {
  if (!st) return [];
  const gen = st.gen as unknown as { mobs?: { list?: readonly { kind: string }[] } } | null;
  const kinds = [...(gen?.mobs?.list ?? []).map((m) => m.kind), ...preyFieldOf(st.scene).list.filter((p) => !p.dead).map((p) => p.kind)];
  return [...new Set(kinds)];
}

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)";
export const DEFAULT_SEED = "18";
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
const SEED_KEY = "polio.sandbox.seed.v1";
/* 💾 SCENEFILE: the seed, the place and its size are the sandbox's own (its scene), not one for every sandbox. */
const readSeed = () => useSandbox.getState().picks.seed || DEFAULT_SEED;

type View = { seed: string; real: boolean; spots: AtlasSpot[]; map: string; x0: number; z0: number; size: number };

function seededView(seed: string): View {
  const a = seedAtlas(seed);
  let map = "";
  try {
    const c = document.createElement("canvas");
    c.width = a.n; c.height = a.n;
    const g = c.getContext("2d")!;
    const img = g.createImageData(a.n, a.n);
    for (let i = 0; i < a.n * a.n; i++) {
      const hex = BIOME_COLOUR[a.grid[i]!];
      img.data[i * 4] = parseInt(hex.slice(1, 3), 16); img.data[i * 4 + 1] = parseInt(hex.slice(3, 5), 16); img.data[i * 4 + 2] = parseInt(hex.slice(5, 7), 16); img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    map = c.toDataURL();
  } catch { /* no canvas: list only */ }
  return { seed: String(a.seed), real: false, spots: [...a.spots, ...ARENA_SPOTS, ...DEEPSEA_SPOTS], map, x0: a.x0, z0: a.z0, size: a.size };
}

export function PlacePicker({ stage }: { stage: () => ModelStage | null }) {
  const [real, setReal] = React.useState<Atlas | null | undefined>(undefined);
  const [seed, setSeed] = React.useState(readSeed);
  const [typed, setTyped] = React.useState(seed);
  const [size, setSize] = React.useState(() => useSandbox.getState().picks.worldSize ?? 128);
  const [now, setNow] = React.useState<string | null>(() => stage()?.placeNow?.() ?? null);
  const [busy, setBusy] = React.useState("");
  const [map, setMap] = React.useState(false);
  const [clear, setClear] = React.useState(() => !!stage()?.scene.userData.clearWater);
  const unclear = () => { if (clear) { setClear(false); stage()?.setClearWater(false); } };
  const [pick, setPick] = React.useState<Pick | null>(() => stage()?.spiderPick ?? null);
  const [lives, setLives] = React.useState<string[]>([]);
  React.useEffect(() => {
    if (!now) { setLives([]); return; }
    const step = () => setLives((was) => { const n = livesNow(stage()); return n.join() === was.join() ? was : n; });
    step();
    const t = window.setInterval(step, 2000);
    return () => window.clearInterval(t);
  }, [now, stage]);
  React.useEffect(() => { let on = true; void loadAtlas().then((a) => { if (on) setReal(a); }); return () => { on = false; }; }, []);
  /* 💾 another scene opened in this view: its seed and size come with it */
  const rev = useSandbox((x) => x.rev), sceneSeed = useSandbox((x) => x.picks.seed), scenePlace = useSandbox((x) => x.picks.place);
  React.useEffect(() => { const p = useSandbox.getState().picks; setSeed(p.seed || DEFAULT_SEED); setTyped(p.seed || DEFAULT_SEED); if (p.worldSize) setSize(p.worldSize); }, [rev, sceneSeed]);
  const view: View | null = React.useMemo(() => {
    if (real === undefined) return null;
    /* 🏟 ARENA2: the T-rex arenas come after the seed's places, whichever world is loaded */
    if (real) return { seed: real.seed, real: true, spots: [...real.spots, ...ARENA_SPOTS, ...DEEPSEA_SPOTS], map: `/places/${real.map.file}`, x0: real.map.x0, z0: real.map.z0, size: real.map.size };
    return seededView(seed);
  }, [real, seed]);
  /* 💾 the scene's place comes back when it is reopened (or the page reloaded) */
  const goRef = React.useRef<(id: string) => Promise<void>>(async () => {});
  /* ♊ NEONFIX: guards the stage from a slow place landing after a newer pick: each go() takes a number, only the newest loads. */
  const goSeq = React.useRef(0);
  React.useEffect(() => {
    if (!view || !scenePlace || busy) return;
    const st = stage();
    if (!st || st.placeNow?.() === scenePlace || !view.spots.some((x) => x.id === scenePlace)) return;
    void goRef.current(scenePlace);
  }, [view, scenePlace, rev, stage]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!view) return null;
  const go = async (id: string) => {
    const mine = ++goSeq.current;
    if (id === "" || takeOf(id) === null) unclear();
    if (id === "") { setBusy(""); stage()?.loadPlace(null); setNow(null); setPick(null); useSandbox.getState().capture({ place: null }); return; }
    const s = view.spots.find((x) => x.id === id);
    if (!s) { setBusy(""); return; }
    setBusy(id);
    await new Promise((r) => setTimeout(r, 30));
    if (mine !== goSeq.current) return;
    let f: PlaceFile | null = null;
    const arena = s.group === "arena";
    /* 🌊 DEEPSEA2: the deep dark sea's takes are generated from the seed at the size picked */
    const deep = takeOf(id);
    if (deep) f = generateDeepSea(view.seed, deep, size, { id: `${view.seed}:${id}`, name: s.name });
    else if (view.real || arena) f = await loadPlaceFile(id);
    else {
      const cave = s.group === "cave", sd = seedOf(view.seed);
      const g = generatePlace(view.seed, s.x, s.z, size, { id: `${view.seed}:${id}`, name: s.name, note: s.note, floor: cave ? Math.min(SEA - 20, heightAt(sd, s.x, s.z) - 60) : undefined });
      /* 💬 SANDWORDS: no villagers down a cave (the mountain's top set them there) */
      if (cave) g.mobs = g.mobs.filter((m) => m.kind !== "villager");
      f = g;
    }
    /* ♊ NEONFIX: a newer pick (or "Generated world") came while this file loaded: it owns the stage and the busy line. */
    if (mine !== goSeq.current) return;
    setBusy("");
    if (f && stage()?.loadPlace(f, view.real && !arena && !deep ? s.mobs : undefined)) { setNow(id); setPick(stage()?.spiderPick ?? null); useSandbox.getState().capture({ place: id, worldSize: size }); }
  };
  goRef.current = go;
  const reseed = (v: string) => { const t = v.trim() || DEFAULT_SEED; setSeed(t); setTyped(t); setNow(null); useSandbox.getState().capture({ seed: t }); try { localStorage.setItem(SEED_KEY, t); } catch { /* private window */ } };
  const spot = view.spots.find((s) => s.id === now);
  const box = { height: 24, color: INK, background: "rgba(255,255,255,.06)", border: `1px solid ${EDGE}`, font: "inherit" } as const;
  return (
    <div className="grid gap-1" style={{ gridTemplateColumns: "minmax(0, 1fr)" }} data-place-picker={view.real ? "real" : "seeded"}>
      <label className="flex items-center gap-2" style={{ color: DIM }} title={view.real ? `Real places from one Minecraft seed (${view.seed})` : "Places of the seeded biome world: one of each biome group, a desert village, a shipwreck and a big cave"}>
        <span style={{ width: 62, flex: "none" }}>Load place</span>
        <select data-place-select="" value={now ?? ""} onChange={(e) => void go(e.target.value)} className="min-w-0 flex-1 rounded-md" style={box}>
          <option value="">Generated world</option>
          {view.spots.filter((s) => s.group !== "arena" && s.group !== "deepsea").map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          <optgroup label="Deep dark sea (for the giant mobs)" data-place-deepsea="">
            {view.spots.filter((s) => s.group === "deepsea").map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </optgroup>
          <optgroup label="T-rex arenas (round arena-1)" data-place-arenas="">
            {view.spots.filter((s) => s.group === "arena").map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </optgroup>
        </select>
        <button type="button" data-place-map-toggle="" onClick={() => setMap((v) => !v)} title="The seed's map: click a dot to load that place"
          className="tactile rounded-md" style={{ ...box, padding: "0 6px", background: map ? "rgba(93,255,168,.14)" : box.background }}>Map</button>
      </label>
      {!view.real ? (
        /* 🔮 FABLEVIEW: the row wraps (Random and the size were cut off by the pane's right edge, the size out of sight). */
        /* 🗂 PANE3: the seed is rare: under Advanced */
        <Advanced id="place" note={`seed ${seed}`}>
        <div data-place-seed-row="" className="flex flex-wrap items-center gap-2" style={{ color: DIM }}>
          <span style={{ width: 62, flex: "none" }}>Seed</span>
          <input data-place-seed="" value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") reseed(typed); }} onBlur={() => { if (typed !== seed) reseed(typed); }}
            className="min-w-0 flex-1 rounded-md" style={{ ...box, padding: "0 6px", minWidth: 72 }} />
          <button type="button" data-place-random="" onClick={() => reseed(String(Math.floor(Math.random() * 1e9)))} className="tactile rounded-md" style={{ ...box, padding: "0 6px", flex: "none" }}>Random</button>
          <select data-place-size="" value={size} onChange={(e) => { setSize(Number(e.target.value)); useSandbox.getState().capture({ worldSize: Number(e.target.value) }); }} title="How many blocks across a place is" className="rounded-md" style={box}>
            {[96, 128, 192, 256].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        </Advanced>
      ) : null}
      {busy ? <div style={{ color: DIM }}>Building {view.spots.find((s) => s.id === busy)?.name}…</div>
        : spot ? <div data-place-note="" style={{ color: DIM }}>{spot.note}{spot.group === "arena" ? " · 192 x 192 blocks" : spot.group === "deepsea" ? ` · ${size} x ${size} blocks, about 110 deep` : ` · at ${spot.x}, ${spot.z}`}{lives.length ? <span data-place-lives={lives.join(",")}>{` · lives here: ${lives.join(", ")}`}</span> : null}</div> : null}
      {spot?.group === "deepsea" ? (
        /* 🌊 DEEPSEA2: the deep sea is near black down there; this lifts the murk to look over the whole floor */
        <label data-place-clear="" className="flex items-center gap-2" style={{ color: DIM }} title="Lift the murk and the dark to see the whole generated sea floor (off: as dark as it is down there)">
          <input type="checkbox" checked={clear} onChange={(e) => { setClear(e.target.checked); stage()?.setClearWater(e.target.checked); }} />
          Clear water (see the whole floor)
        </label>
      ) : null}
      {/* 💬 SANDWORDS: only with a spider in the place (it showed in croc and T-rex sandboxes) */}
      {pick ? <SpiderSlots pick={pick} /> : null}
      <VillageSpawnControls />
      {map && view.map ? (
        <div data-place-map="" style={{ position: "relative", width: "100%", aspectRatio: "1", borderRadius: 6, overflow: "hidden", border: `1px solid ${EDGE}` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={view.map} alt={`Map of seed ${view.seed}`} style={{ width: "100%", height: "100%", imageRendering: "pixelated", display: "block" }} />
          {view.spots.filter((s) => s.group !== "arena" && s.group !== "deepsea").map((s) => (
            <button key={s.id} type="button" data-place-dot={s.id} title={`${s.name}: ${s.note}`} onClick={() => void go(s.id)}
              style={{ position: "absolute", left: `${((s.x - view.x0) / view.size) * 100}%`, top: `${((s.z - view.z0) / view.size) * 100}%`, transform: "translate(-50%,-50%)", width: 12, height: 12, borderRadius: 6, padding: 0, cursor: "pointer", background: s.id === now ? "#5dffa8" : "#fff", border: "2px solid #111" }} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * 🕸 SPIDERBIOME (J, 3 Dec: "put that in the sandbox that its expecting variations for each biome"): which biome slots
 * have their own spider look (filled) and which are empty (a random existing look there), and what the spider here wears.
 */
function SpiderSlots({ pick }: { pick: Pick | null }) {
  const slots = slotStates(SPIDER_TABLE as unknown as SpiderTable);
  const filled = slots.filter((s) => s.filled).length;
  return (
    <details data-spider-slots="" style={{ color: DIM }}>
      <summary style={{ cursor: "pointer" }} title="Each biome can have its own spider and spiderlings (src/data/spider-biomes.json). An empty one gets a random existing look (albino or red).">
        Spider by biome · {filled} of {slots.length} filled{pick ? ` · here: ${pick.look.name}${pick.from === "random" ? " (random, slot empty)" : ""}` : ""}
      </summary>
      <div className="flex flex-wrap gap-1" style={{ marginTop: 4 }}>
        {slots.map((s) => (
          <span key={s.id} data-spider-slot={s.id} data-filled={s.filled ? "1" : "0"} title={s.filled ? `${s.name}: ${s.look}` : `${s.name}: empty, a random existing look`}
            className="rounded-md" style={{ padding: "1px 6px", border: `1px ${s.filled ? "solid" : "dashed"} ${pick?.slot === s.id ? "#5dffa8" : EDGE}`, color: s.filled ? INK : DIM, background: s.filled ? "rgba(93,255,168,.12)" : "transparent" }}>
            {s.filled ? "● " : "○ "}{s.name}
          </span>
        ))}
      </div>
    </details>
  );
}

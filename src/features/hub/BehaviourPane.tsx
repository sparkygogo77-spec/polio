"use client";
/**
 * 🏠 HUB 5 (J, 1 Dec: "add a pane in the top right for the animals behavior i should be able to open multiple or collapse
 * them all"): one section per animal in the simulation, each opens and folds on its own, several open at once, one key
 * folds them all.
 *
 * 🎬 SIMONE (J, 1 Dec ~20:45: "the pane here works like trash where are my controls and thumbs down tweaking options, I
 * still have too many views we need to merge"): this is now the ONE right-hand pane of the model view, for every model:
 * the model (a small picture button; a press opens the takes as a grid BESIDE the pane, never inside it), the take's
 * source as one line, its verdict (Pick, Bad attempt, Try again with words), the question's Tweak, and the controls
 * (size, pace, Hurt it), which are always shown; then each animal's behaviour, folding on its own.
 */
import * as React from "react";
import { viewInterval } from "@/core/lib/atRest";
import { Box, ChevronDown, ChevronRight, ChevronsDownUp, Plus, Send, Trash2, X } from "lucide-react";
import type { Guest } from "@/features/creatures/guest";
import { clipLine, clipReadout, type ClipNow } from "@/features/creatures/moveTune";
import { promptText } from "@/features/creatures/herd";
import { MOODS, type Mood, type Status } from "@/features/creatures/status";
import type { Scene } from "@/features/creatures/scenes";
import { Scenes, SizeSlider, Thoughts } from "@/features/creatures/ScenesPane";
import { SceneHead } from "@/features/creatures/SceneHead";
import { SheetLines } from "@/features/creatures/SheetPane";
import { SmartPane } from "@/features/creatures/smart/SmartPane";
import { PaneLayout, PanelIcons, useLayout, useOpenCount } from "./pane/PaneLayout";
import { WideTool } from "./pane/WideTool";
import { Advanced } from "./pane/Advanced";
import { savedSize, saveSetting } from "@/features/creatures/sizes";
import { postPress } from "@/features/markup/MarkupLayer";
import { withIterations, type Iterations } from "@/features/markup/store";
import { IterPick } from "@/features/models/float/IterPick";
import type { ModelStage } from "@/features/models/viewer";
import { clipState, clipWords } from "./hubData";
import type { SimFor } from "./hubData";
import { previewUrl, readModelList, usePreview, useModelList } from "@/features/agents/coordpanel/files/data";
import { poseTile } from "@/features/models/poseTile";
import { onlyKept, pathOf, swapChoicesKept, withPath, type SwapChoice, type SwapCreature } from "./simStudio";
import { useScrapped } from "./scrap";
import { SourceLine } from "@/features/feed/SourceCard";
import { useLive } from "@/features/agents/feed";
import { roundOfTake, type DeskRound } from "@/features/models/roundmix";
import { VerdictButtons, LEVEL_COLOUR } from "@/features/verdict/VerdictButtons";
import { chosenKeys, isMultiSet, setOf, type PictureRound } from "@/features/agents/lanes";
import { TakeDiff, TakeTweak } from "@/features/agents/QuestionRow";
import { paneWidth } from "./simRules";
import { groupClips } from "@/features/models/clipGroups";
import { SpeciesPicker, speciesWords, useSpecies } from "./SpeciesPicker";
import { clipSources } from "@/features/creatures/clipshare";
import { ModelGrid, useBoxResize, type Row } from "./ModelGridAdd";
import { ROW_OF, shelfOfPath } from "./polish/shelf";
import { usePanels } from "./pane/panels";
import { GUNS, ITEMS } from "@/features/play/hotbar";
import { itemKind } from "@/features/models/anvil/items";
import { UPDATES } from "@/features/version/updates";
import { versionOf } from "@/features/version/version";
import { plainName, withoutTwins } from "@/features/models/modelGrid";
import { useDraft, usePromptPictures } from "@/features/agents/park/promptPictures";
import { iconOf, mentionLines, promptKey, useMentions } from "./sandui/mentions";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)", BG = "rgba(10,8,26,0.86)";

type Animal = { sim: SimFor; stage: () => ModelStage | null };
/** 🎬 SIMSTUDIO part 1: the model in the sim now, and how to put another in its place (same column, its own scene). */
export type Swap = { url: string; to: (src: { name: string; url: string; ext: "blend" | "glb" }) => void };
/**
 * 🌊 SIMVIEW2 step 0 (J, 2 Dec: "EVERY MODEL NEEDS A BEHAVIOUR PANE AND I CAN PUT ANY MODEL"): the models standing in this
 * sandbox ("main" is the one the view opened), the one selected, and how to add, swap, remove and reach each.
 */
export type Sandbox = {
  members: { id: string; name: string; url: string }[];
  selected: string;
  select: (id: string) => void;
  add: (src: { name: string; url: string }) => void;
  swap: (id: string, src: { name: string; url: string }) => void;
  remove: (id: string) => void;
  guest: (id: string) => Guest | null;
  /** 🌊 SIMVIEW3: a scenario button pressed for a model of the sandbox. */
  scene?: (id: string, s: Scene, part?: string) => void;
  /** 💾 SCENEFILE: where everyone stands now, into the scene before a Save or Send. */
  snap?: () => void;
};

function Thumb({ url, size }: { url: string; size: number | string }) {
  const { box, src } = usePreview(url);
  return (
    <span ref={box as unknown as React.RefObject<HTMLSpanElement>} data-sim-thumb={src ? "1" : "0"} style={{ display: "grid", placeItems: "center", width: size, height: size, aspectRatio: "1", flex: "none", borderRadius: 6, overflow: "hidden", background: "radial-gradient(circle at 50% 45%, rgba(255,255,255,.1), rgba(0,0,0,.3))" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : <Box className="size-4" style={{ color: DIM }} />}
    </span>
  );
}

/** 🦶 GROUNDUP: the model drawn from its own file, shaded, in its signature pose (the Helper's grey picture until it is). */
function PoseThumb({ url, fallback, size, bare }: { url: string; fallback?: string; size: number; /** 🪟 SANDFACE: no ground behind it, and drawn only once it is on screen (the whole list would load every file) */ bare?: boolean }) {
  const [src, setSrc] = React.useState<string | null>(null);
  const at = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    let gone = false; setSrc(null);
    const go = () => void poseTile(url).then((x) => { if (!gone) setSrc(x); });
    if (!bare || !at.current) { go(); return () => { gone = true; }; }
    const io = new IntersectionObserver((l) => { if (l.some((x) => x.isIntersecting)) { io.disconnect(); go(); } });
    io.observe(at.current);
    return () => { gone = true; io.disconnect(); };
  }, [url, bare]);
  if (bare) return (
    <span ref={at} data-pose-tile={src ? "" : undefined} style={{ display: "grid", placeItems: "center", width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : fallback ? <Thumb url={fallback} size={size} /> : <Box className="size-4" style={{ color: DIM }} />}
    </span>
  );
  if (!src) return fallback ? <Thumb url={fallback} size={size} /> : <Box className="size-4" />;
  return (
    <span data-pose-tile="" style={{ display: "grid", placeItems: "center", width: size, height: size, flex: "none", borderRadius: 6, overflow: "hidden", background: "radial-gradient(circle at 50% 40%, rgba(127,212,255,.22), rgba(0,0,0,.35))" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    </span>
  );
}

/** 🪟 SANDFACE: the same list without baked twins (one answer per list object, so memos on it hold). */
const untwinnedOf = new WeakMap<SwapCreature[], SwapCreature[]>();
function untwinned(all: SwapCreature[]): SwapCreature[] {
  let v = untwinnedOf.get(all);
  if (!v) { v = all.map((c) => ({ ...c, choices: withoutTwins(c.choices), stages: c.stages.map((s) => ({ ...s, choices: withoutTwins(s.choices) })) })); untwinnedOf.set(all, v); }
  return v;
}
/** The game's own lanterns and guns. */
const GAME_ITEMS = [...ITEMS.filter((i) => i.kind === "lantern"), ...GUNS].filter((i) => i.url).map((i) => ({ id: `game:${i.id}`, name: i.label, url: i.url! }));
/* SHELF: the folder says what it holds (the model chats keep guns, rings, cities and try-outs under creatures/ too); any other file goes by its name. */
const kindOf = (x: { name: string; path: string }): Row => { const shelf = shelfOfPath(x.path); if (shelf && shelf !== "mob") return ROW_OF[shelf]; const own = x.path.split("/")[1] ?? "", k = itemKind(x.name, x.path) ?? itemKind(own); return k === "gun" ? "Guns" : k ? "Items" : "Mobs"; };

function useSwapList(swap?: Swap, anyUrl?: string) {
  const list = useModelList((s) => s.list);
  const scrapped = useScrapped((s) => s.list);
  const url = swap?.url ?? anyUrl;
  React.useEffect(() => { if (url) void readModelList(); }, [url]);
  if (!url) return null;
  const project = (() => { try { return new URL(url).searchParams.get("project") ?? ""; } catch { return ""; } })();
  const groups = list?.projects.find((p) => p.id === project)?.groups;
  const now = pathOf(url);
  /* 🔮 FABLEVIEW: the same list object while the Helper's list and the Trash are unchanged (this pane re-renders often). */
  const all = untwinned(swapChoicesKept(groups, scrapped));
  const mine = all.find((c) => c.choices.some((x) => x.path === now));
  /* 🌊 SIMVIEW (J, 1 Dec ~23:20: "for the model swapping it should be spider models only UNLESS im adding another panel"): only the loaded animal's takes. */
  const creatures = mine ? onlyKept(mine) : all;
  const cur = mine?.choices.find((x) => x.path === now) ?? null;
  return { project, now, creatures, all, mine, cur, url, pic: (path: string) => previewUrl(project, path) };
}

/** The closed picker: the model's picture and name, one small button. */
/** 🪟 SANDFACE2: a file-like name (rn_deagle_2_C, arsenal_an94_1_2.glb) read the way the lists read it; a written name stays. */
const readable = (n: string) => (/[_.]|^[a-z0-9 ]+$/.test(n) ? plainName(n) : n);

function PickButton({ s, open, onOpen }: { s: NonNullable<ReturnType<typeof useSwapList>>; open: boolean; onOpen: () => void }) {
  return (
    <button type="button" data-sim-swap="" aria-expanded={open} title="Swap the model in this simulation: opens every take as pictures beside this pane" onClick={onOpen}
      className="tactile flex min-w-0 items-center gap-2 rounded-md text-left" style={{ padding: 4, color: INK, background: open ? "rgba(127,212,255,.16)" : "rgba(255,255,255,.06)", border: `1px solid ${open ? "rgba(127,212,255,.6)" : EDGE}`, font: "inherit" }}>
      <Thumb url={s.pic(s.now)} size={36} />
      <span className="flex min-w-0 flex-1 flex-col"><b className="truncate">{s.mine?.name ? readable(s.mine.name) : "Model"}</b><span className="truncate" style={{ color: DIM }}>{readable(s.cur?.label ?? s.now.split("/").at(-1) ?? "")}</span></span>
      <span className="shrink-0" style={{ color: DIM }}>Swap ▾</span>
    </button>
  );
}

/** The open picker, left of the pane (🕷 MOBSET: each species once, then its Type and Colour; `SpeciesPicker`). */
function PickGrid({ s, swap, onClose, list, now, onPick, title = "Swap the model", multi }: { s: NonNullable<ReturnType<typeof useSwapList>>; swap?: Swap; onClose: () => void; list?: SwapCreature[]; now?: string; onPick?: (x: SwapChoice) => void; title?: string; multi?: boolean }) {
  const here = now ?? s.now;
  return (
    <SpeciesPicker creatures={list ?? s.creatures} project={s.project} here={here} title={title} onClose={onClose} multi={multi}
      thumb={(path, size) => <Thumb url={s.pic(path)} size={size} />}
      onPick={(x) => { if (onPick) onPick(x); else if (swap) swap.to({ name: x.name, url: withPath(swap.url, x.path), ext: x.ext }); }} />
  );
}

/** The take's verdict, when it is a round's take: Pick, Bad attempt (thumbs down), Try again, each with words. */
export function TakeVerdict({ name }: { name: string }) {
  const rounds = useLive((s) => s.lanes.feed?.rounds);
  const hit = React.useMemo(() => roundOfTake((rounds ?? []) as unknown as DeskRound[], name), [rounds, name]);
  /* ❓ QFIX item 6: a take no round names still gets the three buttons: the verdict goes to the coordinator about that
     take (`take:<name>`), so a press in the model view never has nowhere to go. */
  if (!name) return null;
  /* 🧰 SANDPANELS (J, 9 Dec: "whatever is chosen for verdict in sandbox isnt displayed"): a round of several sets keeps
     its verdicts under `round/set` (the round page's key), so the sandbox reads and writes the same one; and a choice
     made in the round itself (the feed's `chosen`) shows here too. */
  const r = hit?.round as unknown as PictureRound | undefined;
  const set = r && hit ? setOf(r, hit.option.key) : undefined;
  const question = hit ? (r && isMultiSet(r) && set ? `${r.id}/${set.key}` : hit.round.id) : `take:${name}`.slice(0, 120);
  const chosenInRound = !!(hit && set && chosenKeys(set).includes(hit.option.key));
  return (
    <div data-pane-verdict={question} className="flex flex-col gap-1">
      {chosenInRound ? <span data-pane-verdict-chosen="" style={{ color: LEVEL_COLOUR.pick, fontWeight: 800, fontSize: 11.5 }}>✓ Picked in the round</span> : null}
      <VerdictButtons question={question} option={hit ? hit.option.key : "take"} size="tiny" subject={name} send={{ id: question, title: name }} />
    </div>
  );
}

function Slider({ label, attr, min, max, step, value, set, shown }: { label: string; attr: string; min: number; max: number; step: number; value: number; set: (v: number) => void; shown: string }) {
  return (
    <label className="flex items-center gap-2" style={{ color: DIM }}>
      <span style={{ width: 38, flex: "none" }}>{label}</span>
      <input type="range" data-pane-slider={attr} min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} onDoubleClick={() => set(1)} className="min-w-0 flex-1" title="Double-click puts it back" />
      <span style={{ width: 34, flex: "none", textAlign: "right", color: INK }}>{shown}</span>
    </label>
  );
}

/*
 * 🗂 PANE3: the sections (World, Place, This creature, SensesPane, Clips, Fights, and the SIGHT and MINIMAP slots) are
 * files under `hub/pane/`, listed once in `pane/sections.tsx`; `pane/PaneLayout.tsx` shows them as tabs (World ·
 * Creature · Fight), folds or a strip of icons. This file keeps the creature's own parts, which the sections draw.
 */

/** The controls, always shown: size and pace of whatever is loaded, and Hurt it in a scene (when its action grid has no Hurt). */
function Controls({ stage, world, listed, onHurt, url, name, hurtShown = true }: { stage: () => ModelStage | null; world: boolean; listed: boolean; onHurt: () => void; url?: string; name?: string; hurtShown?: boolean }) {
  const st = stage();
  const [size, setSize] = React.useState(1);
  const [pace, setPace] = React.useState(1);
  const [glow, setGlow] = React.useState(1);
  React.useEffect(() => {
    /* The size J last gave this model, in any sandbox. */
    const keep = url && world ? savedSize(url) : null;
    if (keep && st && Math.abs(st.sizeNow() - keep) > 1e-3) st.setSize(keep);
    setSize(st?.sizeNow?.() ?? 1); setPace(st?.paceNow?.() ?? 1); if (st && st.glowNow() !== null) setGlow(st.glowNow() ?? 1);
  }, [st, url, world]);
  return (
    <div data-pane-controls="" className="flex flex-col gap-1 rounded-md" style={{ padding: "6px 8px", background: "rgba(255,255,255,.04)", border: `1px solid ${EDGE}` }}>
      <SizeSlider attr="size" value={size} apply={(v) => stage()?.setSize(v)} url={world ? url : undefined} name={name} />
      {/* 🗂 PANE3: pace (and glow) are rare: under Advanced */}
      <Advanced id="controls" note={st && st.glowNow() !== null ? "pace, glow" : "pace"}>
        {st && st.glowNow() !== null ? <Slider label="Glow" attr="glow" min={0} max={3} step={0.05} value={glow} shown={`${glow.toFixed(2)}×`} set={(v) => { setGlow(v); stage()?.setGlow(v); if (url && world) saveSetting(url, "glow", v); }} /> : null}
        <Slider label="Pace" attr="pace" min={0} max={3} step={0.05} value={pace} shown={`${pace.toFixed(2)}×`} set={(v) => { setPace(v); stage()?.setPace(v); if (url && world) saveSetting(url, "pace", v); }} />
      </Advanced>
      {st && st.shatterState().blocks ? (
        /* 🎬 SIMONE part 4 (J: "the wall shatter should be instant on collision"): the model's loose blocks burst the moment it touches them. */
        <label data-pane-shatter={st.shatterState().free} className="flex items-center gap-2" style={{ color: DIM }} title="The wall's blocks fly off the moment the creature touches them, and stand again when the clip starts over">
          <input type="checkbox" checked={st.shatterState().on} onChange={(e) => { st.setShatter(e.target.checked); onHurt(); }} />
          Blocks burst on touch <span style={{ color: INK }}>{st.shatterState().free}/{st.shatterState().blocks}</span>
        </label>
      ) : null}
      {st && !world && st.sceneCameras().length ? (
        /* 🐙 KRAKENVIEW (J: "I also can't view .blend scenes"): the scene's own shots, as set up in Blender; it opens on the active one. */
        <label data-pane-shots="" className="flex items-center gap-2" style={{ color: DIM }}>
          Shot
          <select data-pane-shot="" defaultValue="" onChange={(e) => { if (e.target.value) st.fromCamera(e.target.value); else st.reset(); onHurt(); }}
            style={{ flex: 1, minWidth: 0, color: INK, background: "rgba(255,255,255,.06)", border: `1px solid ${EDGE}`, borderRadius: 5, font: "inherit" }}>
            <option value="">Whole model</option>
            {st.sceneCameras().map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      ) : null}
      {!listed && st && st.clipList().length > 1 ? (
        /* 🎬 SIMONE: a file with several clips plays one at a time from here (it opens playing them all together). */
        <div data-pane-clips="" className="flex flex-col" style={{ gap: 2 }}>
          <span style={{ color: DIM }}>Clips</span>
          {/* 🐙 KRAKENVIEW (J: rows that "don't do anything"): one row per animation, all its parts together. */}
          {groupClips(st.clipList()).map((g) => (
            <button type="button" key={g.key} data-pane-clip={g.key} data-pane-clip-parts={g.parts.length} aria-pressed={g.running} title="Play only this" onClick={() => { st.playGroup(g.key); onHurt(); }} className="text-left"
              style={{ color: g.running ? INK : DIM, background: g.running ? "rgba(127,212,255,.16)" : "transparent", border: 0, borderRadius: 5, padding: "1px 4px", font: "inherit", cursor: "pointer" }}>
              {g.running ? "▶ " : ""}{clipWords(g.key)} · {g.duration.toFixed(1)} s
            </button>
          ))}
          {st.clipList().some((c) => c.name.includes("|")) ? (
            /* Each part's own track, for checking one part: folded away. */
            <details data-pane-clip-parts-fold="">
              <summary style={{ color: DIM, cursor: "pointer" }}>Each part ({st.clipList().length})</summary>
              {st.clipList().map((c) => (
                <button type="button" key={c.name} data-pane-clip-part={c.name} aria-pressed={c.running} title="Play only this part's track" onClick={() => { st.playOnly(c.name); onHurt(); }} className="block text-left"
                  style={{ color: c.running ? INK : DIM, background: c.running ? "rgba(127,212,255,.16)" : "transparent", border: 0, borderRadius: 5, padding: "1px 4px", font: "inherit", cursor: "pointer" }}>
                  {c.name} · {c.duration.toFixed(1)} s
                </button>
              ))}
            </details>
          ) : null}
          {world ? null : <button type="button" data-pane-clip-all="" onClick={() => { st.playAll(); onHurt(); }} className="self-start rounded-md px-2" style={{ height: 22, color: INK, background: "rgba(255,255,255,.08)", border: `1px solid ${EDGE}`, font: "inherit" }}>All together</button>}
        </div>
      ) : null}
      {world && hurtShown ? (
        /* 🎬 SIMSTUDIO part 2 (J: "hurt = instant damage … with the red damage flash like in game"): at once, red for half a second, its hurt clip once. */
        <button type="button" data-sim-hurt="" title="Hit it: it flashes red as in the game and plays its hurt reaction, then carries on" onClick={() => { stage()?.hurt(); onHurt(); }}
          className="tactile self-start rounded-md px-2" style={{ height: 24, color: INK, background: "rgba(255,60,60,.22)", border: "1px solid rgba(255,90,90,.6)", font: "inherit" }}>Hurt it</button>
      ) : null}
    </div>
  );
}

/**
 * 🌊 SIMVIEW2 (J, 2 Dec: "its missing all of its status behaviors that were in the creatures port"): the Creatures
 * room's statuses on one grid: its mood (calm, hunting, enraged: how much it rests, how fast it goes, how often it
 * acts), its health (a hit takes some; at none it plays its death clip and lies still), Hurt and Revive.
 */
function StatusGrid({ s, who, onMood, onHurt, onRevive }: { s: Status; who: string; onMood: (m: Mood) => void; onHurt?: () => void; onRevive: () => void }) {
  return (
    <div data-status-grid={who} data-mood={s.mood} data-dead={s.dead ? "" : undefined} className="flex flex-col gap-1">
      <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(3, 1fr)" }}>
        {MOODS.map((m) => (
          <button type="button" key={m.mood} data-status-mood={m.mood} aria-pressed={s.mood === m.mood} title={m.hint} onClick={() => onMood(m.mood)}
            className="tactile rounded-md" style={{ height: 24, color: s.mood === m.mood ? "#04121c" : INK, background: s.mood === m.mood ? m.tint : "rgba(255,255,255,.06)", border: `1px solid ${s.mood === m.mood ? m.tint : EDGE}`, font: "inherit", fontWeight: 700 }}>{m.label}</button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <span style={{ width: 38, flex: "none", color: DIM }}>Health</span>
        <span data-status-hp={s.hp} className="relative min-w-0 flex-1 overflow-hidden rounded" style={{ height: 8, background: "rgba(255,255,255,.08)" }}>
          <span className="absolute inset-y-0 left-0" style={{ width: `${(100 * s.hp) / s.maxHp}%`, background: s.hp > s.maxHp / 2 ? "#5dffa8" : s.hp > 0 ? "#ffd479" : "#ff5a5a" }} />
        </span>
        <span style={{ width: 40, flex: "none", textAlign: "right", color: INK }}>{s.dead ? "dead" : `${s.hp}/${s.maxHp}`}</span>
      </div>
      <div className="grid gap-1" style={{ gridTemplateColumns: onHurt ? "1fr 1fr" : "1fr" }}>
        {onHurt ? <button type="button" data-status-hurt="" disabled={s.dead} title="Hit it: some health goes, it plays its hurt clip; at none it dies" onClick={onHurt}
          className="tactile rounded-md" style={{ height: 24, color: INK, background: "rgba(255,60,60,.22)", border: "1px solid rgba(255,90,90,.6)", font: "inherit", opacity: s.dead ? 0.5 : 1 }}>Hurt it</button> : null}
        <button type="button" data-status-revive="" disabled={!s.dead && s.hp === s.maxHp} title="Full health again, and back to living" onClick={onRevive}
          className="tactile rounded-md" style={{ height: 24, color: INK, background: "rgba(93,255,168,.14)", border: "1px solid rgba(93,255,168,.5)", font: "inherit", opacity: !s.dead && s.hp === s.maxHp ? 0.5 : 1 }}>{s.dead ? "Revive" : "Heal"}</button>
      </div>
    </div>
  );
}

const NO_CHIPS: never[] = [];

/** 🌊 SIMVIEW2 step 0: J's words about one model, sent to the coordinator as a Builder send (which model, which file). */
function PromptBox({ name, url, others }: { name: string; url: string; others: string[] }) {
  const [words, setWords] = useDraft(`sandbox:${url}`);
  const [said, setSaid] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const pp = usePromptPictures(words, setWords, `sandbox:${url}`);
  /* 🧊 ONESANDBOX (J, 8 Dec: "i should be able to request iteration count from this prompt"): attempts asked for. */
  const [iters, setIters] = React.useState<Iterations>(0);
  React.useEffect(() => { setSaid(""); }, [url]); // eslint-disable-line react-hooks/exhaustive-deps
  /* 🧭 SANDUI: the things J pointed at from the sandbox's right-click menu, as chips above the words */
  React.useEffect(() => { useMentions.getState().load(); }, []);
  const chips = useMentions((s) => s.byKey[promptKey(url)]) ?? NO_CHIPS;
  const send = async () => {
    if ((!words.trim() && !chips.length) || busy) return;
    setBusy(true); setSaid("Sending…");
    const about = mentionLines(chips);
    const body = about ? (words.trim() ? `${words.trim()}\n\n${about}` : about) : words;
    const r = await postPress(pp.press({ kind: "say", target: "coordinator", text: withIterations(promptText(name, pathOf(url), body, others), iters) }) as never);
    setBusy(false);
    if (r) setSaid(r); else { setWords(""); pp.clear(); setIters(0); useMentions.getState().clear(promptKey(url)); setSaid(`Sent: the coordinator gets it with ${name} named${iters ? `, ${iters} attempts asked for` : ""}.`); }
  };
  return (
    <form data-sandbox-prompt={name} className="flex flex-col gap-1" onSubmit={(e) => { e.preventDefault(); void send(); }} {...pp.field}>
      <span data-sandbox-model-chip="" title={name} className="inline-flex max-w-full items-center gap-1 self-start rounded-full border border-border bg-accent-soft px-2 py-0.5 text-plain">
        <span className="text-fg-muted">Model</span><b className="truncate">{name}</b>
      </span>
      {chips.length ? (
        <div data-sandbox-prompt-chips={chips.length} className="flex flex-wrap gap-1">
          {chips.map((c) => (
            <span key={c.id} data-sandbox-mention={c.what} className="inline-flex items-center gap-1 rounded-full" title={c.line ?? `${c.what} · ${c.size} · at ${c.where}`}
              style={{ padding: "1px 4px 1px 8px", fontSize: 11.5, color: INK, background: "rgba(255,225,77,.14)", border: "1px solid #ffe14d88" }}>
              <span aria-hidden>{c.icon || iconOf(c.kind)}</span><span className="max-w-[160px] truncate">{c.what}</span>
              <button type="button" data-sandbox-mention-x={c.what} aria-label={`Take ${c.what} out of the prompt`} onClick={() => useMentions.getState().remove(promptKey(url), c.id)}
                className="tactile grid place-items-center rounded-full" style={{ width: 16, height: 16, color: DIM, background: "transparent", border: 0 }}>×</button>
            </span>
          ))}
        </div>
      ) : null}
      <div className="flex items-end gap-1">
        <textarea data-sandbox-prompt-words="" rows={2} value={words} placeholder={`Your words for ${name}: what to change…`} onChange={(e) => setWords(e.target.value)}
          onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
          className="min-w-0 flex-1 resize-y rounded-md" style={{ padding: "3px 6px", color: INK, background: "rgba(255,255,255,.06)", border: `1px solid ${EDGE}`, font: "inherit" }} />
        <button type="submit" data-sandbox-prompt-send="" disabled={(!words.trim() && !chips.length) || busy} title="Send these words about this model to the coordinator"
          className="tactile inline-flex shrink-0 items-center gap-1 rounded-md px-2" style={{ height: 26, color: "#04121c", background: words.trim() || chips.length ? "#7fd4ff" : "rgba(127,212,255,.35)", border: 0, font: "inherit", fontWeight: 800 }}><Send className="size-3.5" />Send</button>
      </div>
      <IterPick value={iters} set={setIters} where="sandbox-prompt" />
      {pp.row}
      {said ? <span data-sandbox-prompt-said="" style={{ color: DIM }}>{said}</span> : null}
    </form>
  );
}

/** Every model standing in the sandbox, one press selects its pane; Add a model brings any animal's take in. */
const NO_TIMES: string[] = [];
function SandboxStrip({ sb, s, adding, onAdd, swapOpen, onSwap, onTakes, onMainVersion }: { onMainVersion?: (t: SwapChoice) => void; sb: Sandbox; s: ReturnType<typeof useSwapList>; adding: boolean; onAdd: () => void; swapOpen: string | null; onSwap: (id: string) => void; onTakes: (c: SwapCreature) => void }) {
  const species = useSpecies(s?.all, s?.project ?? "");
  const times = useLive((x) => x.lanes.feed?.roundTimes) ?? NO_TIMES;
  return (
    <div data-sandbox-strip={sb.members.length} data-adding={adding ? "" : undefined} className="flex flex-col gap-1" style={{ padding: "2px 2px 4px" }}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 [&_[data-scene-head]]:basis-[150px] [&_[data-scene-name]]:flex-1 [&_[data-scene-name]]:break-normal [&_[data-scene-name]]:truncate [&_[data-scene-menu]]:shrink-0"
        onPointerOver={(e) => {
          const target = e.target;
          if (target instanceof HTMLButtonElement && target.dataset.sceneName) target.title = `${target.dataset.sceneName} · Press to rename`;
        }}>
        {/* 💾 SCENEFILE: the sandbox's name (press to rename) and its Save as / Open / Send menu. */}
        <SceneHead count={sb.members.length} snap={sb.snap} />
        <button type="button" data-sandbox-add="" aria-expanded={adding} onClick={onAdd} title={adding ? "Finish adding models" : "Put any model (any animal, any round) into this sandbox"}
          className="tactile ml-auto inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-1.5" style={{ height: 22, color: INK, background: adding ? "rgba(127,212,255,.16)" : "rgba(255,255,255,.08)", border: `1px solid ${adding ? "rgba(127,212,255,.6)" : EDGE}`, font: "inherit" }}>{adding ? <X className="size-3.5" /> : <Plus className="size-3.5" />}{adding ? "Done" : "Add a model"}</button>
      </div>
      {/* 🦖 MODELGRID job 1: free tiles, a row of icons under each (close, clone, settings), each its own glyph; Add turns
         the grid into the models the sandbox does not have yet, in place (no picker on the left). */}
      {s ? <ModelGrid members={sb.members} all={s.all} adding={adding} selected={sb.selected} swapOpen={swapOpen} pathOf={pathOf}
        nameOf={(m) => (itemKind(m.name, m.url) ? plainName(m.name) : speciesWords(species, pathOf(m.url))?.name ?? m.name)}
        memberThumb={(m, size) => <PoseThumb url={m.url} fallback={s.pic(pathOf(m.url))} size={size} />}
        pathThumb={(path, size) => <PoseThumb bare url={withPath(s.url, path)} fallback={s.pic(path)} size={size} />}
        urlThumb={(url, size) => <PoseThumb bare url={url} size={size} />} kindOf={kindOf}
        extra={GAME_ITEMS.filter((g) => !sb.members.some((m) => m.url.endsWith(g.url)))} onExtra={(x) => sb.add({ name: x.name, url: x.url })}
        onSelect={(id) => sb.select(id)} onSwap={onSwap} onRemove={(id) => sb.remove(id)}
        onClone={(m) => sb.add({ name: m.name, url: m.url })}
        versionsOf={(m) => s.all.find((c) => c.choices.some((x) => x.path === pathOf(m.url)))?.choices ?? []}
        onVersion={(m, t) => (m.id === "main" && onMainVersion ? onMainVersion(t) : sb.swap(m.id, { name: t.name, url: withPath(m.url, t.path) }))} versionAt={(at) => versionOf(UPDATES, times, at)}
        onAdd={(c, take) => sb.add({ name: take.name, url: withPath(s.url, take.path) })} onTakes={onTakes} /> : null}
    </div>
  );
}

/** The clips a pane lists: the moves leave the list (J, 0f: the sim picks them from where it goes) and are named once. */
export function paneClips<T extends { name: string }>(clips: readonly T[], moves: readonly string[]): { shown: T[]; moves: string[] } {
  return { shown: clips.filter((c) => !moves.includes(c.name)), moves: clips.filter((c) => moves.includes(c.name)).map((c) => c.name) };
}

/** 🏃 MOBMOVE (J: "I cant tell if they are all doing the same animation or not"): who plays what, in one line. */
function ClipSummary({ sb, stage }: { sb: Sandbox; stage: () => ModelStage | null }) {
  const all: ClipNow[] = [];
  const st = stage(), L = st?.life, a = L?.base, main = sb.members.find((x) => x.id === "main") ?? sb.members[0];
  if (L && a && main) all.push({ name: main.name, clip: L.baseName, rate: a.getEffectiveTimeScale() * (st?.paceNow() ?? 1), time: a.time, duration: a.getClip().duration });
  for (const m of sb.members) { const g = m.id === "main" ? null : sb.guest(m.id); if (g) all.push(g.clipNow()); }
  if (!all.length) return null;
  const r = clipReadout(all);
  return <span data-clip-summary={r.same ? "same" : "different"} title={r.lines.join("\n")} style={{ color: DIM }}>{all.length > 1 ? `${r.summary} · ${all[0]!.name}: ${r.lines[0]}` : `Clip: ${r.lines[0]}`}</span>;
}

/**
 * 🧰 SANDPANELS (J, 9 Dec: "I need a way for my animations to be properly playable in the sandbox"): a clip pressed in
 * the list plays on a loop where the creature stands, from its start, and stays on it (pause, step and scrub it with the
 * play bar below); its own life is off until Let it live.
 */
function HoldRow({ name, onLive }: { name: string; onLive: () => void }) {
  return (
    <span data-clip-held={name} className="flex items-center gap-1.5" style={{ color: INK }}>
      <span className="min-w-0 flex-1 truncate">▶ <b>{clipWords(name)}</b> on a loop</span>
      <button type="button" data-clip-let-live="" title="Stop holding this clip: it lives on its own again" onClick={onLive} className="tactile shrink-0 rounded-md"
        style={{ height: 24, padding: "0 8px", color: INK, background: "rgba(61,255,174,.14)", border: "1px solid rgba(61,255,174,.5)", font: "inherit", fontWeight: 700 }}>Let it live</button>
    </span>
  );
}

/** One guest's behaviour pane: its picture (Swap), Remove, the verdict, J's words, its own size and pace, its clips. */
function GuestPane({ sb, id, s, onSwap, swapping }: { sb: Sandbox; id: string; s: ReturnType<typeof useSwapList>; onSwap: () => void; swapping: boolean }) {
  const m = sb.members.find((x) => x.id === id)!;
  const g = sb.guest(id);
  const st = g?.stateNow() ?? null;
  const [size, setSize] = React.useState(1);
  const [pace, setPace] = React.useState(1);
  React.useEffect(() => { setSize(g?.size ?? 1); setPace(g?.pace ?? 1); }, [g]);
  const list = st ? paneClips(st.clips, st.moves) : { shown: [], moves: [] };
  const now = st?.clips.find((c) => c.running);
  const sw = speciesWords(useSpecies(s?.all, s?.project ?? ""), pathOf(m.url));
  const from = clipSources(m.url);
  return (
    <div data-guest-pane={id} className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1">
        <span data-guest-name={id} data-swapping={swapping ? "" : undefined} className="flex min-w-0 flex-1 flex-col" style={{ padding: "2px 4px" }}><b className="truncate" title={m.name}>{sw?.name ?? m.name}</b><span className="truncate" style={{ color: DIM }}>{sw ? sw.words.split(" · ").slice(1).join(" · ") || "Standard" : pathOf(m.url).split("/").slice(1, 2).join("") || "model"}</span></span>
        <button type="button" data-sandbox-remove={id} aria-label={`Take ${m.name} out of the sandbox`} title="Take it out of the sandbox" onClick={() => sb.remove(id)}
          className="tactile shrink-0 rounded-md p-1.5" style={{ color: INK, background: "rgba(255,60,60,.16)", border: "1px solid rgba(255,90,90,.5)" }}><Trash2 className="size-3.5" /></button>
      </div>
      {/* 🗂 PANE3: its source, verdict, Tweak and words are the "Verdict & words" section (`pane/take.tsx`) */}
      {!g || !st ? <span data-guest-loading="" style={{ color: DIM }}>Loading it into the sandbox…</span> : (
        <div data-pane-controls="" className="flex flex-col gap-1 rounded-md" style={{ padding: "6px 8px", background: "rgba(255,255,255,.04)", border: `1px solid ${EDGE}` }}>
          <SizeSlider attr="guest-size" value={size} apply={(v) => { setSize(v); g.setSize(v); }} url={m.url} name={m.name} />
          <Advanced id="guest" note="pace"><Slider label="Pace" attr="guest-pace" min={0} max={3} step={0.05} value={pace} shown={`${pace.toFixed(2)}×`} set={(v) => { setPace(v); g.pace = v; }} /></Advanced>
          {itemKind(m.name, m.url) || g.item ? null : <><label className="flex items-center gap-2" style={{ color: DIM }} title="Off: it stands and only does what you press here">
            <input type="checkbox" data-guest-auto="" checked={g.auto} onChange={(e) => { g.auto = e.target.checked; }} />Lives on its own
          </label>
          {/* 🖼 SHOWCASE: one Hurt only: the action grid's (with Hurt where) */}
          <StatusGrid s={st.status} who={id} onMood={(md) => g.setMood(md)} onRevive={() => g.revive()} /></>}
          {/* 🗂 PANE3: its thoughts and scenes are the "Thinking & scenes" section (`pane/creature.tsx` mindSection) */}
          <span data-behaviour-now="" style={{ color: INK }}>Doing now: <b>{st.state === "dead" ? "dead" : st.state === "fall" ? "falling" : now ? clipWords(now.name) : st.state === "move" ? "walking" : "nothing playing"}</b>{st.water ? <span style={{ color: DIM }}> · {st.inWater ? "in water" : "out of water"}</span> : null}</span>
          <span data-clip-now="" style={{ color: DIM }}>Clip: {clipLine(g.clipNow())}</span>
          {g.breath && st.inWater && !st.water ? <span data-guest-air={g.breath.bubbles} style={{ color: g.breath.air > 0 ? DIM : "#ff8a8a" }}>Air: {"●".repeat(g.breath.bubbles)}{"○".repeat(10 - g.breath.bubbles)}{g.breath.air <= 0 ? " · drowning" : ""}</span> : null}
          {list.moves.length ? <span data-guest-moves={list.moves.length} style={{ color: DIM }}>Moves by itself with {list.moves.map(clipWords).join(", ")}; click the ground to send it there.</span> : null}
          {g.holding ? <HoldRow name={g.holding} onLive={() => g.letLive()} /> : null}
          <details data-all-clips="" open style={{ color: DIM }}><summary style={{ cursor: "pointer" }}>All clips · {st.clips.length}</summary>
          <div data-guest-clips={st.clips.length} className="flex flex-col" style={{ gap: 2 }}>
            {st.clips.map((c) => (
              <button type="button" key={c.name} data-guest-clip={c.name} aria-pressed={c.running} title="Play this on a loop where it stands (Let it live gives it back its own life)" onClick={() => g.hold(c.name)} className="text-left"
                style={{ color: c.running ? INK : DIM, background: c.running ? "rgba(127,212,255,.16)" : "transparent", border: 0, borderRadius: 5, padding: "1px 4px", font: "inherit", cursor: "pointer" }}>
                {c.running ? "▶ " : ""}{clipWords(c.name)} · {c.duration.toFixed(1)} s
                {/* 🕷 MOBSET: where it came from (its own, a sibling's, or made from its parts). */}
                {from?.get(c.name) ? <span data-clip-from={from.get(c.name)!.from} style={{ color: DIM, opacity: 0.75 }}> · {from.get(c.name)!.from === "own" ? "own" : from.get(c.name)!.from === "made" ? "made" : `from ${from.get(c.name)!.donor}`}</span> : null}
              </button>
            ))}
            {!st.clips.length ? <span style={{ color: DIM }}>This file has no clips: it stands.</span> : null}
          </div></details>
        </div>
      )}
    </div>
  );
}

type PaneProps = { name: string; animals: Animal[]; swap?: Swap; stage: () => ModelStage | null; onStep?: (by: number) => void; sandbox?: Sandbox };
/** The last value while `same` says nothing changed (so a memo below sees the same object). */
function useSame<T>(v: T, same: (a: T, b: T) => boolean): T {
  const r = React.useRef(v);
  if (!same(r.current, v)) r.current = v;
  return r.current;
}
const sameList = <T,>(a: readonly T[], b: readonly T[], eq: (x: T, y: T) => boolean) => a.length === b.length && a.every((x, i) => eq(x, b[i]!));
/**
 * ⚡ SANDPERF2 (J, 6 Dec: "optimize" the sandbox): the model view re-rendered this whole pane (strip, scene, sliders,
 * pickers) about 17 times a second with new functions and lists that meant the same thing. Here the props keep their
 * identity while what they say is the same (functions reach the newest ones through a ref), so the pane draws on its
 * own 0.4 s clock or when its models, selection or swap change.
 */
export function BehaviourPane(p: PaneProps) {
  const latest = React.useRef(p);
  latest.current = p;
  const stage = React.useCallback(() => latest.current.stage(), []);
  const step = React.useCallback((by: number) => latest.current.onStep?.(by), []);
  const animalsNow = useSame(p.animals, (a, b) => sameList(a, b, (x, y) => x.sim === y.sim));
  const animals = React.useMemo(() => animalsNow.map((a) => ({ sim: a.sim, stage })), [animalsNow, stage]);
  const swapUrl = p.swap?.url;
  const swap = React.useMemo<Swap | undefined>(() => (swapUrl === undefined ? undefined : { url: swapUrl, to: (src) => latest.current.swap?.to(src) }), [swapUrl]);
  const sb = p.sandbox;
  const members = useSame(sb?.members ?? null, (a, b) => a === b || (!!a && !!b && sameList(a, b, (x, y) => x.id === y.id && x.name === y.name && x.url === y.url)));
  const selected = sb?.selected, hasScene = !!sb?.scene, hasSnap = !!sb?.snap;
  const sandbox = React.useMemo<Sandbox | undefined>(() => {
    if (!members) return undefined;
    const now = () => latest.current.sandbox;
    return {
      members, selected: selected ?? "main",
      select: (id) => now()?.select(id), add: (src) => now()?.add(src), swap: (id, src) => now()?.swap(id, src), remove: (id) => now()?.remove(id),
      guest: (id) => now()?.guest(id) ?? null,
      scene: hasScene ? (id, s, part) => now()?.scene?.(id, s, part) : undefined,
      snap: hasSnap ? () => now()?.snap?.() : undefined,
    };
  }, [members, selected, hasScene, hasSnap]);
  return <PaneMemo name={p.name} animals={animals} swap={swap} stage={stage} onStep={p.onStep ? step : undefined} sandbox={sandbox} />;
}
const PaneMemo = React.memo(PaneBody);

function PaneBody({ name, animals, swap, stage, onStep, sandbox }: PaneProps) {
  const [open, setOpen] = React.useState<Record<string, boolean>>(() => Object.fromEntries(animals.map((a) => [a.sim.id, true])));
  const [picking, setPicking] = React.useState(false);
  const [adding, setAdding] = React.useState(false);
  /* 🪟 SANDFACE (J, 13 Dec: "we have 3 ways to bring in a gun which is odd"): the anvil's Items key and a right click on the
     anvil open this one list. */
  React.useEffect(() => { const f = () => { usePanels.getState().load(); if (!usePanels.getState().open.includes("models")) usePanels.getState().flip("models"); setAdding(true); }; window.addEventListener("polio:models-here", f); return () => window.removeEventListener("polio:models-here", f); }, []);
  const [takesOf, setTakesOf] = React.useState<SwapCreature | null>(null);
  const sized = useBoxResize("behaviour-pane", { w: paneWidth, h: null });
  const [swapping, setSwapping] = React.useState<string | null>(null);
  const [, tick] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => { const t = viewInterval(tick, 400); return () => window.clearInterval(t); }, []);
  React.useEffect(() => setPicking(false), [swap?.url]);
  const s = useSwapList(swap, sandbox?.members[0]?.url);
  const any = animals.some((a) => open[a.sim.id]);
  const world = !!stage()?.worldState();
  const sel = sandbox && sandbox.selected !== "main" && sandbox.members.some((m) => m.id === sandbox.selected) ? sandbox.selected : null;
  React.useEffect(() => { setSwapping(null); setPicking(false); }, [sel]);
  const mainVersion = swap ? (t: SwapChoice) => swap.to({ name: t.name, url: withPath(swap.url, t.path), ext: t.ext }) : undefined;
  const now = sandbox ? sandbox.members.find((m) => m.id === (sel ?? "main")) ?? sandbox.members[0] : null;
  const item = !!now && itemKind(now.name, now.url) !== null;
  const life = stage()?.lifeState?.() ?? null;
  /* 🧰 SANDPANELS: in a sandbox every panel is its own icon at the top left; the right-hand column holds only the open ones. */
  const layout = useLayout();
  const icons = layout === "icons" && !!sandbox;
  const models = (): React.ReactNode => sandbox ? (
    <>
      <SandboxStrip onMainVersion={mainVersion} sb={sandbox} s={s} adding={adding} onAdd={() => { setAdding(!adding); setSwapping(null); setPicking(false); }}
        swapOpen={picking ? "main" : swapping} onTakes={(c) => setTakesOf(takesOf?.id === c.id ? null : c)} onSwap={(id) => { setAdding(false); if (id === "main") { if (s && swap) setPicking(!picking); } else setSwapping(swapping ? null : id); }} />
      <ClipSummary sb={sandbox} stage={stage} />
    </>
  ) : null;
  const ctx = { stage, sandbox, sel, item, world, tick, parts: { models: icons ? models : undefined, creature: () => creature(), take: () => take(), mind: () => mind(), behaviour: () => behaviour() } };
  const openCount = useOpenCount(ctx);
  const paneShown = !icons || openCount > 0;
  return (
    <>
      {picking && s && swap && !sel && !sandbox ? <PickGrid s={s} swap={swap} onClose={() => setPicking(false)} /> : null}
      {icons ? <PanelIcons c={ctx} /> : null}
      {icons ? <WideTool right={paneShown ? sized.box.w + 16 : 8} /> : null}
      <div data-behaviour-pane="" data-model-pane="" data-markup-pass="" data-pane-for={sel ?? "main"} data-box-w={sized.box.w} className="absolute right-2 flex flex-col gap-1.5" style={{ display: paneShown ? undefined : "none", top: 44, zIndex: 4, width: sized.box.w, height: sized.box.h ?? undefined, maxHeight: "calc(100% - 52px)", overflow: "hidden", padding: 0, borderRadius: 10, background: BG, border: `1px solid ${EDGE}`, color: INK, font: "500 12px Inter, system-ui, sans-serif" }}
        onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
        {/* 🦖 MODELGRID job 2: drag its left or bottom edge; kept the moment the hand lets go. */}
        {sized.handles}
        <div data-pane-scroll="" className="flex min-h-0 flex-1 flex-col gap-1.5" style={{ overflowY: "auto", overflowX: "hidden", overscrollBehavior: "contain", padding: 8 }}>
        {sandbox && !icons ? <SandboxStrip onMainVersion={mainVersion} sb={sandbox} s={s} adding={adding} onAdd={() => { setAdding(!adding); setSwapping(null); setPicking(false); }}
          swapOpen={picking ? "main" : swapping} onTakes={(c) => setTakesOf(takesOf?.id === c.id ? null : c)} onSwap={(id) => { setAdding(false); if (id === "main") { if (s && swap) setPicking(!picking); } else setSwapping(swapping ? null : id); }} /> : null}
        {sandbox && !icons ? <ClipSummary sb={sandbox} stage={stage} /> : null}
        <PaneLayout c={ctx} />
        </div>
      </div>
    </>
  );

  /** 🗂 PANE3: what the take is and J's verdict and words on it (the main model's, or the selected guest's). */
  function take(): React.ReactNode {
    const m = sel && sandbox ? sandbox.members.find((x) => x.id === sel) : null;
    if (m && sandbox) return (
      <>
        <SourceLine name={m.name} />
        <TakeVerdict name={m.name} />
        <TakeTweak name={m.name} />
        <PromptBox name={m.name} url={m.url} others={sandbox.members.filter((x) => x.id !== m.id).map((x) => x.name)} />
      </>
    );
    return (
      <>
            <SourceLine name={name} onStep={onStep} />
            {/* 🗂 RATEDRAWER (J, 17 Dec: "one right side top panel ... to rate"): the main take is rated in the rate drawer, its one place. */}
            <TakeTweak name={name} />
            <TakeDiff name={name} style={{ display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }} />
            {sandbox ? <PromptBox name={name} url={sandbox.members[0]?.url ?? ""} others={sandbox.members.slice(1).map((x) => x.name)} /> : null}
      </>
    );
  }

  /** 🗂 PANE3: what the selected creature thinks now, and the scenes it can be put in. */
  function mind(): React.ReactNode {
    if (item || !world || (!(sel && sandbox) && !(life && stage()?.mainNow))) return null;
    if (sel && sandbox) {
      const g = sandbox.guest(sel), st = g?.stateNow() ?? null;
      if (!st) return null;
      const id = sel;
      return (
        <>
          <Thoughts who={id} needs={st.needs} action={st.action} thinks={stage()?.thoughtOf?.(id) || st.thinks} />
          <SmartPane stage={stage} who={id} />
          {g ? <SheetLines name={g.name + " " + g.url} /> : null}
          <Scenes who={id} parts={st.parts} now={st.scene} why="" onScene={(sc, part) => sandbox.scene?.(id, sc, part)} />
        </>
      );
    }
    return (
      <>
            {world && life && stage()?.mainNow ? (() => { const mn = stage()!.mainNow(); return (<><Thoughts who="main" needs={mn.needs} action={mn.action} thinks={stage()!.thoughtOf("main")} /><SmartPane stage={stage} who="main" /><SheetLines name={stage()?.world?.look.name ?? ""} /><Scenes who="main" parts={mn.parts} now={mn.scene} why="" onScene={(sc, part) => { stage()?.doScene("main", sc, part); tick(); }} /></>); })() : null}
      </>
    );
  }

  /** The selected creature: a guest's own pane, or the main model's head, controls, statuses, thoughts and scenes. */
  function creature(): React.ReactNode {
    return sel && sandbox ? <GuestPane sb={sandbox} id={sel} s={s} swapping={!!swapping} onSwap={() => { setSwapping(swapping ? null : sel); setAdding(false); }} /> : (
          <>
            {s && swap && !sandbox ? <PickButton s={s} open={picking} onOpen={() => { setPicking(!picking); setAdding(false); }} /> : <b data-pane-name="" className="truncate" style={{ fontSize: 13 }} title={name}>{item ? plainName(name) : readable(name)}</b>}
            {/* 📡 FEEDIN 5 (J, 1 Dec: the source as one line, the controls after it): what this take recreates, when it is in a round. */}
            <Controls stage={stage} world={world} listed={animals.length > 0} onHurt={tick} url={sandbox?.members[0]?.url} name={name} hurtShown={!item && !(world && life)} />
            {world && !item && life && stage()?.statusNow ? <StatusGrid s={stage()!.statusNow()} who="main" onMood={(md) => { stage()?.setMood(md); tick(); }} onRevive={() => { stage()?.revive(); tick(); }} /> : null}
          </>
        );
  }

  /** The main model's behaviour list (its clips, each animal folding on its own); none while a guest is selected. */
  function behaviour(): React.ReactNode {
    if ((sel && sandbox) || !animals.length) return null;
    return (
          <>
            {animals.length ? (
              <div className="flex items-center gap-2">
                <b style={{ fontSize: 13 }}>Behaviour</b>
                <button type="button" data-behaviour-fold-all="" disabled={!any} title="Fold every animal" onClick={() => setOpen({})} className="tactile ml-auto inline-flex items-center gap-1 rounded-md px-1.5"
                  style={{ height: 22, color: any ? INK : DIM, background: "rgba(255,255,255,.08)", border: `1px solid ${EDGE}` }}><ChevronsDownUp className="size-3.5" />Fold all</button>
              </div>
            ) : null}
            {animals.map(({ sim, stage: one }) => {
              const on = !!open[sim.id];
              const st = one();
              const w = st?.worldState() ?? null;
              const list = paneClips(w?.clips ?? [], life?.moves ?? []);
              const now = (w?.clips ?? []).find((c) => c.running);
              const measured = st?.clipMoves?.() ?? {};
              return (
                <section key={sim.id} data-behaviour-animal={sim.id} data-open={on ? "" : undefined} className="flex flex-col gap-1 rounded-md" style={{ padding: "6px 8px", background: "rgba(255,255,255,.04)", border: `1px solid ${EDGE}` }}>
                  <button type="button" data-behaviour-toggle={sim.id} aria-expanded={on} onClick={() => setOpen((o) => ({ ...o, [sim.id]: !on }))} className="flex items-center gap-1 text-left" style={{ color: INK, background: "transparent", border: 0, padding: 0 }}>
                    {on ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}<b style={{ fontSize: 13 }}>{sim.name}</b><span className="truncate" style={{ color: DIM }}>· {sim.label}</span>
                  </button>
                  {st?.holdingNow() ? <HoldRow name={st.holdingNow()} onLive={() => { st.letLive(); tick(); }} /> : null}
                  <span data-behaviour-now="" style={{ color: INK }}>Doing now: <b>{now ? clipWords(now.name) : "nothing playing"}</b>{now && clipState(sim.id, now.name) ? <span style={{ color: DIM }}> ({clipState(sim.id, now.name)})</span> : null}</span>
                  {on ? (
                    <details data-all-clips="" open className="flex flex-col gap-1"><summary style={{ cursor: "pointer", color: DIM }}>All clips · {list.shown.length}</summary>
                      <span style={{ color: DIM }}>The person beside it is 1.8 blocks tall.</span>
                      {list.moves.length ? <span data-behaviour-moves={list.moves.length} style={{ color: DIM }}>Moves by itself with {list.moves.map(clipWords).join(", ")}; click the ground to send it there.</span> : null}
                      <div data-behaviour-clips="" className="flex flex-col" style={{ gap: 2 }}>
                        {list.shown.map((c) => {
                          const m = measured[c.name];
                          return (
                            <button type="button" key={c.name} data-behaviour-clip={c.name} aria-pressed={c.running} title="Play this on a loop where it stands (Let it live gives it back its own life)" onClick={() => { st?.holdClip(c.name); tick(); }} className="text-left"
                              style={{ color: c.running ? INK : DIM, background: c.running ? "rgba(127,212,255,.16)" : "transparent", border: 0, borderRadius: 5, padding: "1px 4px", font: "inherit", cursor: "pointer" }}>
                              {c.running ? "▶ " : ""}{clipWords(c.name)}{clipState(sim.id, c.name) ? ` · ${clipState(sim.id, c.name)}` : ""} · {c.duration.toFixed(1)} s{m ? ` · ${m.speed.toFixed(1)} blocks/s, ${m.distance.toFixed(0)} blocks` : ""}
                            </button>
                          );
                        })}
                      </div>
                    </details>
                  ) : null}
                </section>
              );
            })}
          </>
    );
  }
}

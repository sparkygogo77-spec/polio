"use client";
/**
 * 🏠 HUB brief item 2: inside a mod project (J, 30 Nov 2026: "Lanterns project page: e.g. his mob/item models rotating
 * like an orbit"; "Inside a mod project: Blender models, creature sound effects, the mod's behaviour settings
 * (applicable ones only), MENUS …, the mod's website as an option (none yet)"; "Animations separate from models but
 * using them; models get a library-like view with every associated animation one click away, more space per model").
 *
 * It stands in Home (not a page of its own): the head with his models turning on a ring, then the sections. Models and
 * Animations read the Helper's files (`hubData.ts` sorts them: one model per creature); the other sections are slots
 * with one press to start each, until their studios exist. A press on a model opens it in the Model view.
 */
import * as React from "react";
import { useDraft } from "@/features/agents/park/promptPictures";
import { ArrowLeft, Box, Check, Clapperboard, Lamp, Layers3, MessageCircleQuestion, Mountain, Play, Plus, Trash2, Undo2 } from "lucide-react";
import { scrap, unscrap, useScrapped } from "./scrap";
import { DeleteQuestion } from "@/features/agents/inbox/DeleteQuestion";
import { useDismissed } from "@/features/agents/inbox/dismiss";
import { LanternFace } from "./LanternFace";
import { markModel, PromptTab, useMarks } from "./PromptTab";
import { CARD_STYLES, LAMP, LOOK_DEFAULT, LOOK_KEY, readLook, ROUND, SIZE, type CardLook } from "./cardLook";
import { notScrapped } from "./simStudio";
import { create } from "zustand";
import { DONE_KEY, openMod, useMod } from "./modStore";
import { modelUrl, previewUrl, usePreview } from "@/features/agents/coordpanel/files/data";
import { HelperConnect, useHelperProjects } from "./HelperConnect";
import { colourOf } from "@/features/agents/coordpanel/files/folders";
import { setCycle } from "@/features/models/CycleBar";
import { ask } from "@/features/home/kinds";
import { leaveHome } from "@/features/home/store";
import { useSandbox } from "@/features/creatures/sandbox";
import { MoveIcons } from "./MoveIcons";
import { openWideInSandbox } from "./pane/panels";
import { readLanes, useLive } from "@/features/agents/feed";
import { post } from "@/features/agents/panel/MessageVoid";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { pictureKind, pictureUrl, type Decision } from "@/features/agents/lanes";
import { picksAnswer, togglePick } from "@/features/agents/shownOption";
import { askLook, askWords, sortAsks, type AskLook, type ChatLite } from "./askState";
import { kindWord, MOD_SECTIONS, modLibrary, onBench, questionsFor, sceneOf, statesOf, type AnimSet, type AskedQ, type LibFile, type LibModel, type ModSection } from "./hubData";
import { openModel as openWorkspaceModel } from "@/features/models/float/open";
import { groupAnimations, shownSets, type AnimGroup } from "./animGroups";
import { FirstPersonCard, FpClipLinks, fpClipsFor } from "./FirstPerson";
import { AnimMap } from "@/features/animmap/AnimMap";
import { setMapModels } from "@/features/animmap/mapModels";
import { MovesScreen, useMovesScreen } from "./stage/MovesScreen";
import { VerdictButtons } from "@/features/verdict/VerdictButtons";
import { SendRound } from "@/features/verdict/SendRound";
import mobTable from "@/data/mobset.json";
/* 🐂 CONSTRUCTLAB: a construct page (Lanterns → Red ring → Rage Bull), loaded when opened. */
const ConstructLab = React.lazy(() => import("@/features/constructlab/ConstructLab"));
import { CARD_PX, poseTile } from "@/features/models/poseTile";
import { CardPlayer, hoverCard, leaveCard, playOnCard, useCardPlay } from "./CardPlayer";
import { PolishBar } from "./polish/PolishBar";
import { KindBadge } from "./polish/KindBar";
import { SUN_TILE } from "./polish/sun";
import { firstClip, playableClips, playableTakes, SCENE_WORD, takeLabel } from "./cardPlay";
import { ModelFloor, openOnFloor } from "./floor/ModelFloor";
import { FolderBar, FolderChips, FolderTiles, MoveTo, openFolder, RIM_CSS, rimDrag, useModFiles } from "./folders/ModelFolders";
import type { Files, Thing } from "./folders/folderRules";
import { MoreRows, windowed } from "./MoreRows";
import { ROWS, rowWindow } from "./rowWindow";

const FeedView = React.lazy(() => import("@/features/feed/FeedView").then((m) => ({ default: windowed(m.FeedView) })));

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.16)";
const SANS = "Inter, system-ui, sans-serif";
export { openMod, useMod };
const toggleDone = (id: string) => useMod.setState((s) => {
  const done = s.done.includes(id) ? s.done.filter((x) => x !== id) : [...s.done, id];
  try { localStorage.setItem(DONE_KEY, JSON.stringify(done)); } catch { /* this visit */ }
  return { done };
});

/* 🏮 LANTERNWALL part 3: the Models cards' look (style, roundness, card size), kept in this browser (`cardLook.ts`). */
export const useLook = create<CardLook>()(() => {
  if (typeof window === "undefined") return LOOK_DEFAULT;
  try { return readLook(localStorage.getItem(LOOK_KEY)); } catch { return LOOK_DEFAULT; }
});
export const setLook = (p: Partial<CardLook>) => {
  useLook.setState(readLook(JSON.stringify({ ...useLook.getState(), ...p })));
  try { localStorage.setItem(LOOK_KEY, JSON.stringify(useLook.getState())); } catch { /* this visit */ }
};

/** The strip above Models: four card styles, one press each, and two sliders that move one pixel at a time. */
function LookBar({ children }: { children?: React.ReactNode }) {
  const look = useLook();
  const slider = (id: "round" | "size", label: string, r: { min: number; max: number; step: number }) => (
    <label data-look-slider={id} title={`${label}: ${look[id]} px (arrow keys move it one pixel)`} style={{ display: "flex", alignItems: "center", gap: 8, color: DIM, font: `700 12px ${SANS}` }}>
      {label}
      <input type="range" min={r.min} max={r.max} step={r.step} value={look[id]} onChange={(e) => setLook({ [id]: Number(e.target.value) })} style={{ width: 150, accentColor: LAMP }} />
      <span style={{ minWidth: 30, color: INK, font: `800 12px ${SANS}` }}>{look[id]}</span>
    </label>
  );
  return (
    <div data-look-bar="" style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
      <span data-look-styles="" style={{ display: "flex", gap: 4 }}>
        {CARD_STYLES.map((c) => (
          <button key={c.id} type="button" data-look-style={c.id} aria-pressed={look.style === c.id} title={`${c.label} cards`} onClick={() => setLook({ style: c.id })} {...down}
            style={{ ...press, height: 26, padding: "0 10px", borderRadius: 7, border: `1px solid ${look.style === c.id ? LAMP : EDGE}`, background: look.style === c.id ? `${LAMP}22` : "transparent", color: look.style === c.id ? INK : DIM, font: `700 12px ${SANS}` }}>{c.label}</button>
        ))}
      </span>
      {slider("round", "Roundness", ROUND)}
      {slider("size", "Card size", SIZE)}
      {/* 🏠 HUBPOLISH item 3 (J, 7 Dec 00:40): the Trash sits in the look box, after Card size. */}
      {children}
    </div>
  );
}

/** Each style's frame round a model card; the picture inside is the Helper's (📸 RESHOOT owns it). */
function frameOf(look: CardLook): React.CSSProperties {
  const r = look.round;
  const base: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 10, padding: 12, borderRadius: r, transition: "box-shadow 160ms ease, border-color 160ms ease" };
  if (look.style === "poster") return { ...base, padding: 0, gap: 0, overflow: "hidden", border: `1px solid ${EDGE}`, background: "rgba(6,5,16,0.7)" };
  if (look.style === "lamp") return { ...base, border: `1px solid ${LAMP}38`, background: `radial-gradient(120% 70% at 50% 30%, ${LAMP}2a, rgba(10,8,26,0.62) 62%)` };
  if (look.style === "bare") return { ...base, padding: 4, border: "1px solid transparent", background: "transparent" };
  return { ...base, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.5)", boxShadow: "0 0 18px rgba(150,170,255,0.06)" };
}
const LOOK_CSS = `[data-card-style="lamp"]:hover{box-shadow:0 0 26px ${LAMP}55;border-color:${LAMP}99}[data-card-style="glass"]:hover{border-color:rgba(190,200,255,0.34)}[data-card-style="poster"]:hover{border-color:${LAMP}88}`;

type FloatHook = { view?: (src: { name: string; url: string; project?: { id: string; name: string; colour: string }; ext?: "blend" | "glb" }) => string | null };
/** One press: the file in the Model view, with its set to step through (‹ ›). */
export function openInView(mod: string, modName: string, f: LibFile, set: readonly LibFile[]) {
  const url = modelUrl(mod, f.path);
  setCycle(set.map((x) => ({ name: x.name, url: modelUrl(mod, x.path) })));
  leaveHome(() => {
    const view = (window as unknown as { __floatModels?: FloatHook }).__floatModels?.view;
    if (view) view({ name: f.name, url, project: { id: `models:${mod}`, name: modName, colour: colourOf(`models:${mod}`) }, ext: f.ext });
    else openWorkspaceModel({ name: f.name, url: url });
  });
}

/** The newest .glb of a model (the sandbox draws .glb only). */
const glbOf = (m: LibModel): LibFile | null => (m.cover?.ext === "glb" ? m.cover : m.anims.flatMap((a) => a.files).filter((f) => f.ext === "glb").sort((a, b) => b.at - a.at)[0] ?? null);
/** J, 1 Dec: "put everything into a shaded simulation … it should open in the workspace not taking the whole page": the creature opens in the workspace's model window, in its own scene (`viewer.ts` `setWorld`, from the file's address). */
/* 🏠 HOMEHUB2 (J, 10 Dec 06:18: "the models need to be swappable from the home here … in a way that takes me into the
   sandbox"): the model opens with every other creature of the mod behind it (`swap`), so ‹ › in the sandbox swap the
   model in the scene he is in, without coming back to Home. */
const openSandbox = (mod: string, modName: string, m: LibModel, playing?: LibFile | null, swap: readonly LibFile[] = []) => { const s = playing ?? shownFile(m); const f = s?.ext === "glb" ? s : glbOf(m); if (f) openInView(mod, modName, f, [f, ...swap.filter((x) => x.path !== f.path)]); };
/** The .glb each creature opens with (its shown file, else its newest), one per creature. */
const sandboxFile = (m: LibModel): LibFile | null => { const s = shownFile(m); return s?.ext === "glb" ? s : glbOf(m); };
const swapSet = (models: readonly LibModel[]): LibFile[] => models.filter((m) => m.kind === "Creature").map(sandboxFile).filter((f): f is LibFile => !!f);

const press: React.CSSProperties = { cursor: "pointer", transition: "transform 90ms ease, border-color 120ms ease" };
const down = { onPointerDown: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = "scale(0.97)"; }, onPointerUp: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; }, onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { e.currentTarget.style.transform = ""; } };

const picBox = (size: number | string): React.CSSProperties => ({ display: "grid", placeItems: "center", width: size, height: typeof size === "number" ? size : undefined, aspectRatio: "1 / 1", flex: "none", overflow: "hidden", borderRadius: 12, background: "radial-gradient(circle at 50% 45%, rgba(255,255,255,.08), rgba(0,0,0,.25))" });
/** A model's picture from the Helper, asked for only once it scrolls near; a calm cube while none (or no file yet). */
function Pic({ mod, f, size, tint }: { mod: string; f: LibFile | null; size: number | string; tint: string }) {
  return f ? <PicOf url={previewUrl(mod, f.path)} size={size} tint={tint} /> : <span data-hub-pic="none" style={picBox(size)}><Box size={28} style={{ color: tint, opacity: 0.5 }} /></span>;
}
function PicOf({ url, size, tint }: { url: string; size: number | string; tint: string }) {
  const { box, src } = usePreview(url);
  return (
    <span ref={box as unknown as React.RefObject<HTMLSpanElement>} data-hub-pic={src ? "1" : "0"} style={picBox(size)}>
      {src ? <img src={src} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : <Box size={28} style={{ color: tint, opacity: 0.7 }} />}
    </span>
  );
}

/**
 * 🖼 SHOWCASE (J, 2 Dec ~22:45: "i want the better angles of my models … just show me my latest designed spider model
 * which would go in the sandbox"): the file a creature's card shows and opens: the sandbox's own pick for that species
 * (`mobset.json` default: the spider is his orb-weaver-legged one, no tunnel), else its newest .glb, else its cover.
 */
export function shownFile(m: LibModel): LibFile | null {
  if (m.kind !== "Creature") return m.cover;
  const def = (mobTable as { species?: Record<string, { default?: string }> }).species?.[m.id.replace(/^creature:/, "")]?.default;
  const all = m.anims.flatMap((a) => a.files);
  return (def ? all.find((f) => f.path === def) : undefined) ?? glbOf(m) ?? m.cover;
}
const PIC_SKY = "radial-gradient(circle at 50% 42%, rgba(120,140,190,0.28), rgba(10,12,24,0.9) 72%)";
/** A creature card's picture: the model itself drawn shaded, close, from its best angle, in its signature pose
 *  (GROUNDUP's tile renderer, bigger); the Helper's picture while it draws or when it cannot. */
function CardPic({ mod, f, tint }: { mod: string; f: LibFile | null; tint: string }) {
  const url = f && f.ext === "glb" ? modelUrl(mod, f.path) : null;
  const [src, setSrc] = React.useState<string | null>(null);
  React.useEffect(() => { let gone = false; setSrc(null); if (url) void poseTile(url, CARD_PX, SUN_TILE).then((x) => { if (!gone) setSrc(x); }); return () => { gone = true; }; }, [url]);
  if (!src) return <Pic mod={mod} f={f} size="100%" tint={tint} />;
  return <span data-hub-pic="pose" style={{ ...picBox("100%"), background: PIC_SKY }}><img src={src} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain" }} /></span>;
}

/** The head: his models turning on one ring round the mod's lantern (transform only: nothing repaints). */
function Orbit({ mod, models, tint }: { mod: string; models: LibModel[]; tint: string }) {
  const ring = models.filter((m) => m.cover).slice(0, 8);
  const R = 92;
  return (
    <div aria-hidden style={{ position: "relative", width: 240, height: 240, flex: "none" }}>
      <span style={{ position: "absolute", inset: 120 - R, borderRadius: "50%", border: `1px solid ${tint}44` }} />
      {/* 🏮 LANTERNWALL: the middle is the Dark Lantern itself, its glow loop playing on hover (`LanternFace.tsx`). */}
      {mod === "lanterns" ? (
        <span data-lantern-host="" style={{ position: "absolute", left: 120 - 48, top: 120 - 48, zIndex: 1 }}><LanternFace size={96} /></span>
      ) : (
        <span style={{ position: "absolute", left: 120 - 34, top: 120 - 34, width: 68, height: 68, borderRadius: 34, display: "grid", placeItems: "center", color: "#140b02", background: `radial-gradient(circle at 45% 40%, #fff3c4, ${tint} 60%, transparent)`, boxShadow: `0 0 40px ${tint}88` }}><Lamp size={30} /></span>
      )}
      <div data-hub-orbit="" style={{ position: "absolute", inset: 0, animation: "hub-spin 40s linear infinite" }}>
        {ring.map((m, i) => {
          const a = (i / ring.length) * Math.PI * 2;
          return (
            <span key={m.id} style={{ position: "absolute", left: 120 + R * Math.cos(a) - 24, top: 120 + R * Math.sin(a) - 24, animation: "hub-spin 40s linear infinite reverse" }}>
              <span style={{ display: "block", borderRadius: 24, border: `1px solid ${tint}66`, overflow: "hidden" }}><Pic mod={mod} f={m.cover} size={48} tint={tint} /></span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

function ModelCard({ mod, modName, m, tint, done, look, swap, files, things, onKind }: { mod: string; modName: string; m: LibModel; tint: string; done: boolean; look: CardLook; /** 🏠 HOMEHUB2: the other creatures' files, to swap to in the sandbox. */ swap: readonly LibFile[]; /** 🗂 MODELFILES: the mod's folders and every card's thing. */ files: Files; things: readonly Thing[]; onKind: (kind: string) => void }) {
  const poster = look.style === "poster";
  const inner = Math.max(0, look.round - (poster ? 0 : 4));
  const glb = glbOf(m);
  const shown = shownFile(m);
  /* 🎬 SIMSTUDIO part 1 (J, 1 Dec: "I should be able to scrap them"): Scrap asks once, then the model goes to the Trash. */
  const [sure, setSure] = React.useState(false);
  const scene = sceneOf(m.id);
  /* 🏮 LANTERNWALL part 4: right-click marks it for a prompt (several at once); the tab comes up with its name in the line. */
  const marked = useMarks((s) => s.mod === mod && s.list.some((x) => x.id === m.id));
  /* 🎬 ANIMPOLISH item 4: the takes play right here, from the picture's pose; one set open at a time shows every take. */
  const play = useCardPlay((s) => (s.card === m.id ? s : null));
  const [openSet, setOpenSet] = React.useState<string | null>(null);
  /* 🔁 HUBLOOPS: one model on the card: the player, else the frame it froze on, else the still. */
  const frozen = useCardPlay((s) => s.frozen[m.id] ?? null);
  const drawn = !!play?.drawn;
  const allFiles = m.anims.flatMap((a) => a.files);
  const playingFile = play ? allFiles.find((f) => modelUrl(mod, f.path) === play.url) ?? (shown && modelUrl(mod, shown.path) === play.url ? shown : null) : null;
  const playTake = (f: LibFile) => playOnCard(m.id, modelUrl(mod, f.path), play?.clip ?? null);
  const clips = play ? playableClips(play.clips) : [];
  /* Once a pressed take's clips are known, it starts moving: the one playing now if it has it, else its walk, idle or first.
     A hover keeps the clip its picture is posed in (`CardPlayer` loops it). */
  React.useEffect(() => { if (play?.by === "press" && clips.length && (!play.clip || !clips.includes(play.clip))) { const c = firstClip(clips, play.clip); if (c) playOnCard(m.id, play.url!, c, play.by); } }, [play?.url, play?.by, clips.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
  /* 🏠 HUBPOLISH 1c: the pointer anywhere on the card plays its loop (a creature's walk or idle; a still model turns in the sun). */
  const hoverFile = shown?.ext === "glb" ? shown : glb;
  const onMark = (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); markModel(mod, { id: m.id, name: m.name, ...(m.cover ? { path: m.cover.path } : {}) }, modName); };
  return (
    <div data-hub-model={m.id} data-files-card="" {...rimDrag(m.id)} data-card-style={look.style} data-marked={marked ? "" : undefined} data-done={done ? "" : undefined} onContextMenu={onMark}
      onPointerEnter={() => { if (hoverFile) hoverCard(m.id, modelUrl(mod, hoverFile.path)); }} onPointerLeave={() => leaveCard(m.id)} data-hover-loop={hoverFile ? "" : undefined}
      title={marked ? "Marked for your prompt: right-click to unmark" : "Right-click to mark it for a prompt (several at once); hold its edge to drag it into a folder"}
      style={{ ...frameOf(look), opacity: done ? 0.7 : 1, ...(marked ? { borderColor: LAMP, boxShadow: `0 0 0 2px ${LAMP}, 0 0 22px ${LAMP}66` } : {}) }}>
      <button type="button" data-hub-model-open={m.id} data-card-pic="" disabled={!m.cover} title={m.cover ? `Open ${m.name} in the Model view` : `${m.name}: no file yet`} onClick={() => shown && openInView(mod, modName, shown, m.anims.flatMap((a) => a.files).length ? m.anims.flatMap((a) => a.files) : [shown])} {...down}
        style={{ ...press, position: "relative", padding: 0, border: "none", background: "transparent", cursor: m.cover ? "pointer" : "default", borderRadius: inner, overflow: "hidden" }}>
        <span data-card-still="" style={{ display: "block", visibility: drawn || frozen ? "hidden" : "visible" }}><CardPic mod={mod} f={shown} tint={tint} /></span>
        {frozen && !drawn ? <span data-card-frozen="" style={{ position: "absolute", inset: 0, borderRadius: 12, overflow: "hidden", background: PIC_SKY }}><img src={frozen.img} alt="" draggable={false} style={{ width: "100%", height: "100%", objectFit: "contain" }} /></span> : null}
        {/* The player lies over the picture and takes its place once its first frame is drawn (no blank while it loads). */}
        {play?.url ? <span style={{ position: "absolute", inset: 0 }}><CardPlayer url={play.url} clip={play.clip} /></span> : null}
        {poster ? (
          <span data-card-poster-name="" style={{ position: "absolute", left: 0, right: 0, bottom: 0, display: "flex", flexDirection: "column", padding: "28px 12px 10px", textAlign: "left", background: "linear-gradient(transparent, rgba(4,3,12,0.92))" }}>
            <span style={{ color: INK, font: `800 16px ${SANS}` }}>{m.name}</span>
            <span style={{ color: DIM, font: `500 11px ${SANS}` }}>{kindWord(m)}{m.count ? ` · ${m.count} files` : " · not started"}</span>
          </span>
        ) : null}
      </button>
      <div style={{ display: "flex", alignItems: "center", gap: 8, ...(poster ? { padding: "8px 10px 10px" } : {}) }}>
        <KindBadge thing={{ name: m.name, kind: m.kind, shelf: m.shelf, path: shown?.path ?? m.cover?.path }} onPick={onKind} />
        <span style={{ display: poster ? "none" : "flex", flexDirection: "column", minWidth: 0 }}>
          <span style={{ color: INK, font: `800 16px ${SANS}` }}>{m.name}</span>
          <span style={{ color: DIM, font: `500 11px ${SANS}` }}>{kindWord(m)}{m.count ? ` · ${m.count} files` : " · not started"}</span>
        </span>
        <button type="button" data-hub-done={m.id} aria-pressed={done} title={done ? "Marked finished: press to put it back up top" : "Mark finished: it moves down the list"} onClick={() => toggleDone(m.id)} {...down}
          style={{ ...press, marginLeft: "auto", display: "flex", alignItems: "center", gap: 4, height: 24, padding: "0 8px", borderRadius: 7, border: `1px solid ${done ? "#7dff8a" : EDGE}`, background: "transparent", color: done ? "#7dff8a" : DIM, font: `700 11px ${SANS}` }}><Check size={12} />{done ? "Finished" : "Finish"}</button>
        <MoveTo mod={mod} t={things.find((t) => t.id === m.id) ?? { id: m.id, name: m.name, kind: m.kind, shelf: m.shelf }} things={things} files={files} tint={tint} />
        <button type="button" data-hub-scrap={m.id} title={`Scrap ${m.name}: it goes to the Trash (its files stay; put it back any time)`} aria-label={`Scrap ${m.name}`} onClick={() => setSure(true)} {...down}
          style={{ ...press, display: "grid", placeItems: "center", width: 24, height: 24, borderRadius: 7, border: `1px solid ${EDGE}`, background: "transparent", color: DIM }}><Trash2 size={12} /></button>
      </div>
      <PolishBar project={modName} model={{ id: m.id, name: m.name, path: shown?.path ?? m.cover?.path ?? null }} tint={tint} onMap={() => { if (m.kind === "Creature") useMovesScreen.getState().set({ model: m.id }); useMod.setState({ section: "animations" }); }} />
      {sure ? (
        <div data-hub-scrap-sure={m.id} style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 8px", borderRadius: 9, border: "1px solid #ff6b6b88", background: "rgba(255,80,80,.1)", color: INK, font: `600 12px ${SANS}` }}>
          Scrap {m.name}?
          <button type="button" data-hub-scrap-yes={m.id} onClick={() => { setSure(false); scrap(m.id, m.name); }} {...down} style={{ ...press, marginLeft: "auto", height: 24, padding: "0 10px", borderRadius: 7, border: "1px solid #ff6b6b", background: "#ff6b6b33", color: INK, font: `700 12px ${SANS}` }}>Scrap</button>
          <button type="button" data-hub-scrap-no={m.id} onClick={() => setSure(false)} {...down} style={{ ...press, height: 24, padding: "0 10px", borderRadius: 7, border: `1px solid ${EDGE}`, background: "transparent", color: DIM, font: `700 12px ${SANS}` }}>Keep</button>
        </div>
      ) : null}
      {m.kind === "Creature" ? (
        <button type="button" data-hub-scene={m.id} disabled={!glb} title={glb ? `Open ${playingFile ? playingFile.name : m.name} in its scene (${scene.label}${scene.wanted ? `; wanted: ${scene.wanted}` : ""}) to judge its size and play it` : `${m.name}: no .glb yet to put in a scene`} onClick={() => openSandbox(mod, modName, m, playingFile, swap)} {...down}
          style={{ ...press, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, height: 30, borderRadius: 9, border: `1px solid ${glb ? tint : EDGE}`, background: glb ? `${tint}22` : "transparent", color: glb ? INK : DIM, font: `700 13px ${SANS}`, cursor: glb ? "pointer" : "default" }}><Mountain size={14} />{SCENE_WORD}</button>
      ) : null}
      {/* 🏠 HOMEHUB: the moves always show, as the animation map's icons; hover plays one here, a press keeps it. */}
      {m.kind === "Creature" ? <MoveIcons card={m.id} url={hoverFile ? modelUrl(mod, hoverFile.path) : null} tint={tint} /> : null}
      {/* SHELF: a folder of guns, rings or try-outs keeps its list of takes too: they are how its other files open. */}
      {m.kind === "Creature" || m.anims.length ? (
        <div data-hub-model-anims="" className="no-bars" style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: openSet ? 260 : 150, overflowY: "auto" }}>
          {statesOf(m).map(({ state, sets }) => (
            <div key={state.id} data-hub-state={state.id} data-made={sets.length ? "" : undefined} style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <span style={{ width: 78, flex: "none", color: sets.length ? INK : DIM, font: `700 11px ${SANS}` }}>{m.kind === "Creature" ? state.label : "Files"}</span>
              {sets.length ? sets.map((a) => {
                const takes = playableTakes(a.files);
                const isOpen = openSet === a.id;
                return (
                  <React.Fragment key={a.id}>
                    <button type="button" data-hub-anim={a.id} aria-expanded={isOpen} disabled={!takes.length && !a.open} title={takes.length ? `${a.name}: ${takes.length} takes; press to list them all and play the newest here` : `${a.name}: no .glb to play here; opens the newest`}
                      onClick={() => { if (!takes.length) { if (a.open) openInView(mod, modName, a.open, a.files); return; } setOpenSet(isOpen ? null : a.id); if (!isOpen) playTake(takes[0]!); }} {...down}
                      style={{ ...press, display: "flex", alignItems: "center", gap: 5, height: 24, padding: "0 8px", borderRadius: 12, border: `1px solid ${isOpen ? tint : `${tint}55`}`, background: "rgba(8,6,20,0.55)", color: INK, font: `600 11px ${SANS}` }}><Play size={10} />{a.name}<span style={{ color: DIM }}>{a.count}</span></button>
                    {isOpen ? (
                      <span data-hub-takes={a.id} style={{ display: "flex", flexWrap: "wrap", gap: 4, width: "100%" }}>
                        {takes.map((f) => {
                          const on = playingFile?.path === f.path;
                          return (
                            <button key={f.path} type="button" data-hub-take={f.path} aria-pressed={on} title={`Play ${f.name} here, from the pose it is in`} onClick={() => playTake(f)} {...down}
                              style={{ ...press, height: 22, padding: "0 8px", borderRadius: 11, border: `1px solid ${on ? tint : EDGE}`, background: on ? `${tint}33` : "transparent", color: on ? INK : DIM, font: `600 11px ${SANS}` }}>{takeLabel(f.name, m.name)}</button>
                          );
                        })}
                      </span>
                    ) : null}
                  </React.Fragment>
                );
              }) : (
                <button type="button" data-hub-state-start={state.id} title={`No ${state.label.toLowerCase()} animation yet: press to ask for one`} onClick={() => ask(`Make the ${m.name} ${state.label.toLowerCase()} animation (Lanterns): `)()} {...down}
                  style={{ ...press, display: "flex", alignItems: "center", gap: 4, height: 24, padding: "0 8px", borderRadius: 12, border: `1px dashed ${EDGE}`, background: "transparent", color: DIM, font: `600 11px ${SANS}` }}><Plus size={10} />not made yet</button>
              )}
            </div>
          ))}
        </div>
      ) : null}
      {m.id.startsWith("item:") && fpClipsFor(m.name).length ? (
        <div data-hub-model-fp={m.id} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <span style={{ color: DIM, font: `700 11px ${SANS}` }}>First person</span>
          <FpClipLinks clips={fpClipsFor(m.name)} tint={tint} />
        </div>
      ) : null}
    </div>
  );
}

/* 🗃 ANIMGROUP (J, 2 Dec): sets J hid by hand, kept in this browser (localStorage "polio.animgroup.hidden"); never deletes a file. */
const HIDDEN_KEY = "polio.animgroup.hidden";
const useHiddenSets = create<{ ids: string[] }>(() => ({ ids: (() => { try { return JSON.parse(localStorage.getItem(HIDDEN_KEY) ?? "[]") as string[]; } catch { return []; } })() }));
function toggleHidden(id: string) {
  const ids = useHiddenSets.getState().ids;
  const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
  useHiddenSets.setState({ ids: next });
  try { localStorage.setItem(HIDDEN_KEY, JSON.stringify(next)); } catch { /* this visit */ }
}

/** 🗃 ANIMGROUP: one animal's card. Closed: its picture, name and counts. Open: its sets newest first, older rounds tucked away. */
function AnimGroupCard({ mod, modName, g, tint, open, onOpen, fpItem }: { mod: string; modName: string; g: AnimGroup; tint: string; open: boolean; onOpen: () => void; fpItem?: boolean }) {
  const hidden = useHiddenSets((s) => s.ids);
  const [older, setOlder] = React.useState(false);
  const { shown, tucked } = shownSets(g, hidden, older);
  const cover = shown[0]?.open ?? g.sets[0]?.open ?? null;
  return (
    <div data-hub-anim-group={g.id} data-open={open ? "" : undefined} style={{ gridColumn: open ? "1 / -1" : undefined, display: "flex", flexDirection: "column", gap: 10, padding: 10, borderRadius: 12, border: `1px solid ${open ? `${tint}88` : EDGE}`, background: "rgba(10,8,26,0.5)", color: INK, minWidth: 0 }}>
      <button type="button" data-hub-anim-group-open={g.id} aria-expanded={open} onClick={onOpen} {...down}
        style={{ ...press, display: "flex", alignItems: "center", gap: 12, padding: 0, border: "none", background: "transparent", color: INK, textAlign: "left" }}>
        <Pic mod={mod} f={cover} size={64} tint={tint} />
        <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
          <span style={{ font: `700 14px ${SANS}` }}>{g.name}</span>
          <span style={{ color: DIM, font: `500 11px ${SANS}` }}><Clapperboard size={11} style={{ verticalAlign: -1 }} /> {g.sets.length - tucked} set{g.sets.length - tucked === 1 ? "" : "s"}{tucked ? ` (+${tucked} older)` : ""} · {g.takes} takes</span>
        </span>
      </button>
      {open ? (
        <div data-hub-anim-sets="" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 8 }}>
          {shown.map((a) => {
            const off = a.older || hidden.includes(a.id);
            return (
              <div key={a.id} data-hub-set={a.id} data-older={a.older ? "" : undefined} data-hidden={hidden.includes(a.id) ? "" : undefined} style={{ display: "flex", alignItems: "center", gap: 6, opacity: off ? 0.55 : 1, minWidth: 0 }}>
                <div style={{ flex: 1, minWidth: 0 }}><AnimTile mod={mod} modName={modName} a={{ ...a, name: a.short }} tint={tint} /></div>
                <button type="button" data-hub-set-hide={a.id} title={hidden.includes(a.id) ? "Show this set again" : "Hide this set (the files stay)"} onClick={() => toggleHidden(a.id)} {...down}
                  style={{ ...press, height: 26, padding: "0 8px", borderRadius: 7, border: `1px solid ${EDGE}`, background: "transparent", color: DIM, font: `700 11px ${SANS}` }}>{hidden.includes(a.id) ? "Unhide" : "Hide"}</button>
              </div>
            );
          })}
          {tucked ? (
            <button type="button" data-hub-show-older={g.id} aria-pressed={older} onClick={() => setOlder(!older)} {...down}
              style={{ ...press, alignSelf: "center", justifySelf: "start", height: 28, padding: "0 12px", borderRadius: 8, border: `1px dashed ${EDGE}`, background: "transparent", color: DIM, font: `700 12px ${SANS}` }}>{older ? "Hide older" : `Show older (${tucked})`}</button>
          ) : null}
          {fpItem ? <FpClipLinks clips={fpClipsFor(g.name)} tint={tint} /> : null}
        </div>
      ) : null}
    </div>
  );
}

function AnimGroups({ mod, modName, lib, tint, only }: { mod: string; modName: string; lib: { models: LibModel[]; animations: AnimSet[] }; tint: string; /** 🗂 MODELFILES: the open folder's models (null: every one). */ only?: Set<string> | null }) {
  const all = React.useMemo(() => groupAnimations(lib.models, lib.animations), [lib]);
  const groups = React.useMemo(() => (only ? all.filter((g) => only.has(g.id)) : all), [all, only]);
  const [open, setOpen] = React.useState<string | null>(null);
  return (
    <div data-hub-animations="" data-groups={groups.length} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 10 }}>
      <FirstPersonCard tint={tint} where="animations" />
      {groups.map((g) => <AnimGroupCard key={g.id} mod={mod} modName={modName} g={g} tint={tint} open={open === g.id} onOpen={() => setOpen(open === g.id ? null : g.id)} fpItem={g.id.startsWith("item:") && fpClipsFor(g.name).length > 0} />)}
    </div>
  );
}

/** J, 1 Dec: "questions to be within each project as its own option or a feed of questions specifically to the project". */
function QuestionsFeed({ projectId, name, tint }: { projectId: string; name: string; tint: string }) {
  const feed = useLive((s) => s.lanes.feed);
  const base = useLive((s) => s.lanes.base);
  React.useEffect(() => { if (!feed) void readLanes(); }, [feed]);
  /* ❓ QFIX item 4: a question whose chat is finished and put away is not "waiting for you" (`askState.ts`). */
  const chats = React.useMemo(() => (feed?.coordinators ?? []).flatMap((c) => c.chats) as ChatLite[], [feed]);
  /* 🏠 HOMEFIX item 3: a question deleted anywhere is gone here too (one hidden list). */
  const hidden = useDismissed((s) => s.hidden);
  const list = React.useMemo(() => sortAsks(questionsFor(projectId, ((feed?.questions ?? []) as AskedQ[]).filter((q) => !hidden[q.id])) as (AskedQ & Partial<Decision>)[], chats), [feed, projectId, chats, hidden]);
  const [opened, setOpened] = React.useState<string | null>(null);
  const [asked, setAsked] = React.useState(ROWS);
  const { shown, more } = rowWindow(asked, list.length);
  if (!list.length) return (
    <div data-hub-questions="" data-count="0" style={{ padding: 20, borderRadius: 14, border: `1px dashed ${tint}66`, color: DIM, font: `600 14px ${SANS}` }}>{feed ? `No questions about ${name} right now.` : "Reading the questions…"}</div>
  );
  return (
    <div data-hub-questions="" data-count={list.length} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <style>{"[data-hub-option-pic]{transition:transform 140ms ease}[data-hub-option-pic]:hover{transform:scale(1.9);z-index:3;position:relative;box-shadow:0 8px 30px rgba(0,0,0,.7)}"}</style>
      {list.slice(0, shown).map((q) => <AskRow key={q.id} q={q} look={askLook(q, chats)} tint={tint} base={base} open={opened === q.id} onFlip={() => setOpened(opened === q.id ? null : q.id)} />)}
      <MoreRows shown={shown} more={more} total={list.length} onShow={setAsked} />
    </div>
  );
}

/**
 * ❓ QFIX item 1 (J, 2 Dec 01:37: "I cant answer my questions here"): a press on a row expands it in place into the whole
 * question (What / Why / How, every option with its picture, the letters, Choose, + line and a typed answer); a press on
 * its head again folds it. Answering writes what the C-Panel's question card writes (`/lanes/answer`, {id, answer}).
 * Pointing at a picture only makes it bigger: nothing opens on hover.
 */
function AskRow({ q, look, tint, base, open, onFlip }: { q: AskedQ & Partial<Decision>; look: AskLook; tint: string; base: string; open: boolean; onFlip: () => void }) {
  const live = look === "waiting";
  const options = q.options ?? [];
  const multi = q.multi !== false;
  /* 🎚 RATESEND: pictures and models are rated (a 10 is the pick); words keep their answer keys. */
  const rated = options.some((o) => !!(o.picture || o.glb));
  const keys = options.map((o) => o.key);
  const [picks, setPicks] = React.useState<string[]>([]);
  const [own, setOwn] = useDraft(`modq:${q.id}`);
  const [busy, setBusy] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const pick = (k: string) => setPicks((p) => (multi ? togglePick(p, k) : p[0] === k ? [] : [k]));
  const send = async (answer: string): Promise<string> => {
    if (!answer.trim() || busy) return "";
    setBusy(true); setSaid("");
    const r = await post(`${HELPER_ORIGIN}/lanes/answer`, { id: q.id, answer });
    setBusy(false);
    if (!r.ok) { setSaid(r.says); return /^Not/.test(r.says) ? r.says : `Not sent: ${r.says}`; }
    setPicks([]); setOwn("");
    setSaid(`Sent ${answer.length <= 12 ? answer.toUpperCase() : "your answer"}. ${q.about || "The chat"} hears it next.`);
    void readLanes();
    return "";
  };
  const chosen = picksAnswer(picks, keys);
  const btn = (on: boolean): React.CSSProperties => ({ ...press, height: 28, padding: "0 11px", borderRadius: 8, border: `1px solid ${on ? "#fff" : EDGE}`, background: on ? "#fff" : "rgba(255,255,255,.08)", color: on ? "#120a20" : INK, font: `800 12px ${SANS}` });
  return (
    <div data-hub-question={q.id} data-open={live ? "" : undefined} data-look={look} data-expanded={open ? "1" : "0"} style={{ display: "flex", flexDirection: "column", borderRadius: 12, border: `1px solid ${open ? tint : live ? `${tint}88` : EDGE}`, background: "rgba(10,8,26,0.5)", opacity: look === "ended" || look === "closed" ? 0.65 : 1 }}>
      <div style={{ display: "flex", alignItems: "flex-start" }}>
        <button type="button" data-hub-question-toggle={q.id} aria-expanded={open} onClick={onFlip} title={open ? "Fold it" : "Open it to answer"}
        style={{ ...press, display: "flex", gap: 10, padding: "10px 12px", border: "none", background: "transparent", textAlign: "left", flex: 1, minWidth: 0 }}>
        <MessageCircleQuestion size={16} style={{ color: live ? tint : DIM, flex: "none", marginTop: 2 }} />
        <span style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
          <span style={{ color: INK, font: `700 14px ${SANS}` }}>{q.question || q.what || q.id}</span>
          <span style={{ color: DIM, font: `500 12px ${SANS}` }}>{q.about ? `${q.about} · ` : ""}{askWords(look, q.answer)}</span>
        </span>
      </button>
        <DeleteQuestion id={q.id} title={q.question || q.what || ""} style={{ margin: "10px 12px 0 0" }} />
      </div>
      {open ? (
        <div data-hub-question-body={q.id} style={{ display: "flex", flexDirection: "column", gap: 10, padding: "0 14px 14px 38px" }}>
          {q.what || q.why || q.how ? (
            <dl style={{ display: "grid", gridTemplateColumns: "3.4em 1fr", gap: "2px 8px", margin: 0, color: DIM, font: `500 12.5px/1.35 ${SANS}` }}>
              {q.what ? <><dt style={{ color: INK, fontWeight: 700 }}>What</dt><dd style={{ margin: 0 }}>{q.what}</dd></> : null}
              {q.why ? <><dt style={{ color: INK, fontWeight: 700 }}>Why</dt><dd style={{ margin: 0 }}>{q.why}</dd></> : null}
              {q.how ? <><dt style={{ color: INK, fontWeight: 700 }}>How</dt><dd style={{ margin: 0 }}>{q.how}</dd></> : null}
            </dl>
          ) : null}
          {options.length ? (
            <div data-hub-options={options.length} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {options.map((o) => {
                const on = picks.includes(o.key);
                return (
                  <button key={o.key} type="button" data-hub-option={o.key} aria-pressed={on} onClick={() => pick(o.key)} title={`${rated ? "Rate" : "Answer"} ${o.key.toUpperCase()}`}
                    style={{ ...press, display: "flex", alignItems: "center", gap: 10, padding: "5px 8px", borderRadius: 9, border: `1px solid ${on ? tint : "transparent"}`, background: on ? `${tint}22` : "rgba(255,255,255,.04)", textAlign: "left", color: INK }}>
                    {o.picture && base && pictureKind(o.picture) === "image" ? (
                      <img data-hub-option-pic={o.key} src={pictureUrl(base, o.picture)} alt="" draggable={false} style={{ width: 84, height: 54, flex: "none", objectFit: "cover", borderRadius: 6, background: "#000" }} />
                    ) : null}
                    <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
                      <span style={{ font: `700 13px ${SANS}` }}><b>{o.key.toUpperCase()}</b> · {o.label}{o.pick ? <span style={{ marginLeft: 6, color: "#7dff8a", font: `800 10px ${SANS}` }}>pick</span> : null}</span>
                      {o.desc ? <span style={{ color: DIM, font: `500 11.5px ${SANS}` }}>{o.desc}</span> : null}
                    </span>
                    {on ? <Check size={14} style={{ marginLeft: "auto", color: tint, flex: "none" }} /> : null}
                  </button>
                );
              })}
            </div>
          ) : null}
          <div data-hub-question-controls="" style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            {options.map((o) => (
              <button key={o.key} type="button" data-hub-letter={o.key} aria-pressed={picks.includes(o.key)} onClick={() => pick(o.key)} {...down} style={{ ...btn(picks.includes(o.key)), width: 30, padding: 0 }}>{o.key.toUpperCase()}</button>
            ))}
            {chosen && !multi || rated ? picks.map((k) => <VerdictButtons key={k} question={q.id} option={k} words={!rated} disabled={busy} size="tiny" subject={`${q.question ?? ""} ${options.find((o) => o.key === k)?.label ?? ""}`} />)
              : options.length ? <button type="button" data-hub-choose={chosen} disabled={!chosen || busy} onClick={() => void send(chosen)} {...down} style={{ ...btn(!!chosen), opacity: chosen ? 1 : 0.5 }}>{chosen ? `Send ${chosen.toUpperCase()}` : "Tick an answer"}</button> : null}
            <SendRound id={q.id} title={q.question} several={multi} onPicks={(p) => send(Object.values(p).flat().join(", "))} />
            <button type="button" data-hub-line={q.id} title="Type a line about this one" onClick={() => ask(`About "${q.question || q.id}"${q.about ? ` (${q.about})` : ""}: `)()} {...down} style={btn(false)}>+ line</button>
            <form data-hub-own={q.id} onSubmit={(e) => { e.preventDefault(); void send(own.trim()); }} style={{ display: "flex", gap: 6, flex: "1 1 220px", minWidth: 0 }}>
              <input data-hub-own-words="" aria-label={`Or type your answer to: ${q.question || q.id}`} placeholder="Or type your answer…" value={own} onChange={(e) => setOwn(e.target.value)} onKeyDown={(e) => e.stopPropagation()}
                style={{ flex: 1, minWidth: 0, height: 28, padding: "0 10px", borderRadius: 8, border: `1px solid ${EDGE}`, background: "rgba(0,0,0,.5)", color: INK, font: `500 12px ${SANS}` }} />
              <button type="submit" data-hub-own-send="" disabled={!own.trim() || busy} style={{ ...btn(!!own.trim()), opacity: own.trim() ? 1 : 0.5 }}>Answer</button>
            </form>
          </div>
          {said ? <span data-hub-question-said="" role="status" style={{ color: /^Not/.test(said) ? "#ffc9c9" : "#b8f5c8", font: `600 12px ${SANS}` }}>{said}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

function AnimTile({ mod, modName, a, tint }: { mod: string; modName: string; a: AnimSet; tint: string }) {
  return (
    <button type="button" data-hub-anim={a.id} disabled={!a.open} title={`${a.count} takes; opens the newest`} onClick={() => a.open && openInView(mod, modName, a.open, a.files)} {...down}
      style={{ ...press, display: "flex", alignItems: "center", gap: 12, padding: 10, borderRadius: 12, border: `1px solid ${EDGE}`, background: "rgba(10,8,26,0.5)", color: INK, textAlign: "left" }}>
      <Pic mod={mod} f={a.open} size={64} tint={tint} />
      <span style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
        <span style={{ font: `700 14px ${SANS}` }}>{a.name}</span>
        <span style={{ color: DIM, font: `500 11px ${SANS}` }}><Clapperboard size={11} style={{ verticalAlign: -1 }} /> {a.count} takes</span>
      </span>
    </button>
  );
}

export function ModPage() {
  const mod = useMod((s) => s.mod);
  const section = useMod((s) => s.section);
  const done = useMod((s) => s.done);
  /* 🔌 HELPERPROJ: the mod's files come only through this browser's Helper; without it the page offers Connect. */
  const { list, state } = useHelperProjects();
  const project = list?.projects.find((p) => p.id === mod) ?? null;
  const lib = React.useMemo(() => modLibrary(project?.groups ?? [], done), [project, done]);
  const scrapped = useScrapped((s) => s.list);
  const [trash, setTrash] = React.useState(false);
  const look = useLook();
  const shownModels = React.useMemo(() => notScrapped(lib.models, scrapped), [lib, scrapped]);
  const [lab, setLab] = React.useState<string | null>(null);
  /* 🦕 MODELFLOOR (J, 11 Dec: "completely reformat the model grid … this will be one view"): Models is the floor; the
     cards (takes, finish, scrap) are one press away. */
  const [cards, setCards] = React.useState(false);
  const floorMobs = React.useMemo(() => (mod ? shownModels.filter((m) => m.kind === "Creature").flatMap((m) => { const f = sandboxFile(m); return f ? [{ id: m.id, name: m.name, url: modelUrl(mod, f.path) }] : []; }) : []), [mod, shownModels]);
  const floorItems = React.useMemo(() => (mod ? shownModels.filter(onBench).flatMap((m) => { const f = glbOf(m); return f ? [{ id: m.id, name: m.name, url: modelUrl(mod, f.path) }] : []; }) : []), [mod, shownModels]);
  /* 🏠 HOMEHUB2: every creature with a .glb: the animation map plays them, the moves screen lists them, and the sandbox swaps between them. */
  const swap = React.useMemo(() => swapSet(shownModels), [shownModels]);
  /* 🗂 MODELFILES: the models as a file system (folders J makes, moves and deletes; the first visit's by kind and colour). */
  const things = React.useMemo<Thing[]>(() => shownModels.map((m) => ({ id: m.id, name: m.name, kind: m.kind, ...(m.shelf ? { shelf: m.shelf } : {}), ...(m.cover?.path ? { path: m.cover.path } : {}) })), [shownModels]);
  const fs = useModFiles(mod ?? "", things);
  const hereIds = React.useMemo(() => new Set(fs.here.map((t) => t.id)), [fs.here]);
  const underIds = React.useMemo(() => (fs.open == null ? null : new Set(fs.under.map((t) => t.id))), [fs.open, fs.under]);
  const kindFolder = (kind: string) => { const f = fs.files.folders.find((x) => x.auto === `kind:${kind}`); if (mod && f) openFolder(mod, f.id); };
  const screenModels = React.useMemo(() => (mod ? shownModels.filter((m) => m.kind === "Creature").flatMap((m) => { const f = sandboxFile(m); return f ? [{ id: m.id, name: m.name, url: modelUrl(mod, f.path) }] : []; }) : []), [mod, shownModels]);
  React.useEffect(() => { if (screenModels.length) setMapModels(screenModels); }, [screenModels]);
  /* The Feed's creature tiles open a model too: the same swap list rides with them (their own addresses). */
  React.useEffect(() => { if (mod && section === "feed") setCycle(lib.models.filter((m) => m.kind === "Creature" && m.cover).map((m) => ({ name: m.name, url: modelUrl(mod, m.cover!.path) }))); }, [mod, section, lib]);
  /* 🧰 SANDPANELS (J, 9 Dec: "pulled up in the sandbox only instead of home"): with a sandbox open, the Rage Bull lab and the animation map open there, over it. */
  const sandboxOpen = useSandbox((s) => !!s.view);
  const toSandbox = (w: "bull" | "animmap") => { if (openWideInSandbox(w, sandboxOpen)) { leaveHome(); return true; } return false; };
  if (!mod) return null;
  if (!project) return (
    <section data-hub-mod={mod} data-hub-mod-off="" style={{ display: "flex", flexDirection: "column", gap: 14, padding: "16px 36px 28px" }}>
      <button type="button" data-hub-mod-back="" onClick={() => openMod(null)} {...down}
        style={{ ...press, alignSelf: "flex-start", display: "flex", alignItems: "center", gap: 6, height: 26, padding: "0 10px", borderRadius: 7, border: `1px solid ${EDGE}`, background: "transparent", color: DIM, font: `700 12px ${SANS}` }}><ArrowLeft size={13} />My projects</button>
      <span style={{ color: DIM, font: `500 13px ${SANS}` }}>{state === "ok" ? "Your Helper has no project by this name on this PC." : "This project lives on your PC and opens through your Helper."}</span>
      {state === "ok" ? null : <HelperConnect width={420} height={64} wide />}
    </section>
  );
  const name = project.name;
  const tint = colourOf(`models:${mod}`);
  const sec = MOD_SECTIONS.find((s) => s.id === section) ?? MOD_SECTIONS[0];
  return (
    <section data-hub-mod={mod} data-section={section} style={{ display: "flex", flexDirection: "column", gap: 16, padding: "16px 36px 28px" }}>
      <style>{"@keyframes hub-spin{to{rotate:360deg}}"}</style>
      <PromptTab />
      <div style={{ display: "flex", alignItems: "center", gap: 24, paddingRight: 190 }}>
        <Orbit mod={mod} models={notScrapped(lib.models, scrapped)} tint={tint} />
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <button type="button" data-hub-mod-back="" onClick={() => openMod(null)} {...down}
            style={{ ...press, alignSelf: "flex-start", display: "flex", alignItems: "center", gap: 6, height: 26, padding: "0 10px", borderRadius: 7, border: `1px solid ${EDGE}`, background: "transparent", color: DIM, font: `700 12px ${SANS}` }}><ArrowLeft size={13} />My projects</button>
          <span style={{ color: INK, font: `800 30px ${SANS}` }}>{name}</span>
          <span style={{ color: DIM, font: `500 13px ${SANS}` }}>Mod · {lib.models.length} models · {lib.animations.length} animation sets</span>
          <div data-hub-sections="" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {MOD_SECTIONS.map((s) => (
              <button key={s.id} type="button" data-hub-section={s.id} aria-pressed={s.id === section} onClick={() => { setLab(null); useMod.setState({ section: s.id }); }} {...down}
                style={{ ...press, height: 30, padding: "0 12px", borderRadius: 8, border: `1px solid ${s.id === section ? tint : EDGE}`, background: s.id === section ? `${tint}22` : "transparent", color: s.id === section ? INK : DIM, font: `700 13px ${SANS}` }}>{s.label}</button>
            ))}
            {/* 🔦 FPLAB: the first-person lab, where the lantern is held and its charge plays in 1st and 3rd person. */}
            {/* 🐂 CONSTRUCTLAB: the Red ring's Rage Bull, every setting, its run from above and its ram on loop. */}
            <button type="button" data-hub-constructlab="rage_bull" aria-pressed={lab === "rage_bull"} title={sandboxOpen ? "Opens over your sandbox, beside the creatures" : "Open a creature in the sandbox to have the lab there; until then it opens here"} onClick={() => { if (!lab && toSandbox("bull")) return; setLab(lab ? null : "rage_bull"); }} {...down}
              style={{ ...press, display: "flex", alignItems: "center", height: 30, padding: "0 12px", borderRadius: 8, border: `1px solid ${lab ? "#ff3b3b" : EDGE}`, background: lab ? "#ff3b3b22" : "transparent", color: lab ? INK : DIM, font: `700 13px ${SANS}` }}>🐂 Red ring · Rage Bull</button>
            <a data-hub-fplab="" href="/fplab" {...down} style={{ ...press, display: "flex", alignItems: "center", height: 30, padding: "0 12px", borderRadius: 8, border: `1px solid ${EDGE}`, color: DIM, font: `700 13px ${SANS}`, textDecoration: "none" }}>🔦 First-person lab</a>
          </div>
        </div>
      </div>
      {lab ? (
        <React.Suspense fallback={<span style={{ color: DIM, font: `600 13px ${SANS}` }}>Opening the bull…</span>}>
          <ConstructLab id={lab} onBack={() => setLab(null)} />
        </React.Suspense>
      ) : section === "models" && !cards && (floorMobs.length || floorItems.length) ? (
        <ModelFloor mobs={floorMobs} items={floorItems} tint={tint} onCards={() => setCards(true)}
          onSandbox={(id) => { const m = shownModels.find((x) => x.id === id); if (m) openSandbox(mod, name, m, null, swap); }}
          tools={(id) => { const m = shownModels.find((x) => x.id === id); return m ? <PolishBar project={name} model={{ id: m.id, name: m.name, path: shownFile(m)?.path ?? m.cover?.path ?? null }} tint={tint} onMap={() => { useMovesScreen.getState().set({ model: m.id }); useMod.setState({ section: "animations" }); }} /> : null; }} />
      ) : section === "models" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <style>{LOOK_CSS}</style>
        <LookBar>
          {floorMobs.length || floorItems.length ? (
            <button type="button" data-hub-floor="" title="Back to the floor: every model in one line, biggest to smallest" onClick={() => setCards(false)} {...down}
              style={{ ...press, display: "flex", alignItems: "center", gap: 6, height: 26, padding: "0 10px", borderRadius: 7, border: `1px solid ${tint}`, background: `${tint}22`, color: INK, font: `700 12px ${SANS}` }}><Layers3 size={12} />The floor</button>
          ) : null}
          {scrapped.length ? (
            <div data-hub-trash="" data-open={trash ? "" : undefined} style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <button type="button" data-hub-trash-toggle="" aria-expanded={trash} onClick={() => setTrash(!trash)} {...down}
                style={{ ...press, display: "flex", alignItems: "center", gap: 6, height: 26, padding: "0 10px", borderRadius: 7, border: `1px solid ${EDGE}`, background: "transparent", color: DIM, font: `700 12px ${SANS}` }}><Trash2 size={12} />Trash · {scrapped.length}</button>
              {trash ? scrapped.map((s) => (
                <button key={s.id} type="button" data-hub-unscrap={s.id} title={`Put ${s.name} back`} onClick={() => unscrap(s.id)} {...down}
                  style={{ ...press, display: "flex", alignItems: "center", gap: 5, height: 26, padding: "0 10px", borderRadius: 13, border: `1px solid ${tint}55`, background: "rgba(8,6,20,0.55)", color: INK, font: `600 12px ${SANS}` }}><Undo2 size={12} />{s.name}</button>
              )) : null}
            </div>
          ) : null}
        </LookBar>
        {/* 🗂 MODELFILES (J, 11 Dec): the kind chips became folders he runs: the path bar, then the folders, then the cards in the open one. */}
        <style>{RIM_CSS}</style>
        <FolderBar mod={mod} files={fs.files} open={fs.open} tint={tint} count={fs.under.length} />
        <div data-hub-models="" data-card-size={look.size} data-folder={fs.open ?? ""} style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, ${look.size}px)`, gap: 14 }}>
          <FolderTiles mod={mod} files={fs.files} folders={fs.folders} things={things} tint={tint} round={look.round}
            picOf={(id) => { const m = shownModels.find((x) => x.id === id); return m ? <Pic mod={mod} f={shownFile(m)} size="100%" tint={tint} /> : null; }} />
          {shownModels.filter((m) => hereIds.has(m.id)).map((m) => <ModelCard key={m.id} mod={mod} modName={name} m={m} tint={LAMP} done={done.includes(m.id)} look={look} swap={swap} files={fs.files} things={things} onKind={kindFolder} />)}
        </div>
        </div>
      ) : section === "animations" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* 🎞 ANIMMAP: the animation map from J's drawing (6 Dec), above the cards of every set. */}
          {sandboxOpen ? (
            <div data-animmap-in-sandbox="" style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 12, border: `1px dashed ${EDGE}`, color: DIM, font: `600 13px ${SANS}` }}>
              The animation map opens in your sandbox, over it, beside the creatures.
              <button type="button" data-animmap-open-sandbox="" onClick={() => toSandbox("animmap")} {...down} style={{ ...press, height: 26, padding: "0 10px", borderRadius: 8, border: `1px solid ${tint}`, background: `${tint}22`, color: INK, font: `700 12px ${SANS}` }}>Open it in the sandbox</button>
            </div>
          ) : <AnimMap tint={tint} />}
          {/* 🏠 HOMEHUB2 (J, 10 Dec 06:27): a screen of every animation a model has, each from its best angle. */}
          {screenModels.length ? <MovesScreen models={screenModels} tint={tint} onSandbox={(sm) => { const m = shownModels.find((x) => x.id === sm.id); if (m) openSandbox(mod, name, m, null, swap); }} /> : null}
          {/* 🗂 MODELFILES: the same folders narrow the animal cards. */}
          <FolderBar mod={mod} files={fs.files} open={fs.open} tint={tint} count={fs.under.length}>
            <FolderChips mod={mod} folders={fs.folders} files={fs.files} things={things} tint={tint} />
          </FolderBar>
          <AnimGroups mod={mod} modName={name} lib={lib} tint={tint} only={underIds} />
        </div>
      ) : section === "feed" ? (
        <React.Suspense fallback={<span style={{ color: DIM, font: `600 13px ${SANS}` }}>Opening the Feed…</span>}>
          <FeedView tint={tint} onCreature={(id) => { if (!floorMobs.some((m) => m.id === id)) return false; setCards(false); openOnFloor(id); useMod.setState({ section: "models" }); return true; }} pcCreatures={lib.models.filter((m) => m.kind === "Creature").map((m) => ({ id: m.id, name: m.name, note: `${m.anims.length} animation sets · ${m.count} files`, url: m.cover ? modelUrl(mod, m.cover.path) : null, picture: m.cover ? previewUrl(mod, m.cover.path) : null }))} />
        </React.Suspense>
      ) : section === "questions" ? (
        <QuestionsFeed projectId={`mod:${mod}`} name={name} tint={tint} />
      ) : (
        <div data-hub-slot={section} style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 10, padding: 20, borderRadius: 14, border: `1px dashed ${tint}66`, background: "rgba(10,8,26,0.4)" }}>
          <span style={{ color: INK, font: `700 15px ${SANS}` }}>No {sec.label.toLowerCase()} in {name} yet</span>
          <button type="button" data-hub-slot-start={section} onClick={() => ask(sec.start)()} {...down}
            style={{ ...press, height: 32, padding: "0 14px", borderRadius: 9, border: `1px solid ${tint}`, background: `${tint}22`, color: INK, font: `700 13px ${SANS}` }}>Start one</button>
        </div>
      )}
    </section>
  );
}

if (typeof window !== "undefined") (window as unknown as { __hubMod?: unknown }).__hubMod = { look: setLook, open: openMod, section: (s: ModSection) => useMod.setState({ section: s }), state: () => useMod.getState() };

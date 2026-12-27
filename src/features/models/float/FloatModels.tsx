"use client";
/**
 * 🪐 FLOATMODEL: the floating models, drawn on the board (`store.ts` says what and why).
 *
 * Mounted by the board (`DesktopCanvas`) in the layer that carries the pan, beside the zoomed page rather than in
 * it: a box is its board units times the zoom, so a model pans and zooms with the board like any part, while its
 * canvas stays real pixels (three.js under CSS zoom reads its own size wrong). Each model is MARK3D's viewer
 * (`viewer.ts`) with `floating` on: a clear canvas and nothing behind the model. Drag turns it, the wheel brings
 * it nearer (Ctrl + wheel or a pinch still zooms the board), its head moves it, its corner sizes it.
 */
import { workspaceMouse } from "./workspaceMouse";
import { itemKind } from "../anvil/items";
import { GunTune } from "../held/GunTune";
import * as React from "react";
import { frameLoop, viewInterval } from "@/core/lib/atRest";
import { createPortal } from "react-dom";
import { AppWindow, Camera, ChevronLeft, ChevronRight, Circle, GripHorizontal, Palette, PenLine, Plus, Square, X } from "lucide-react";
import { FrameMeter } from "../FrameMeter";
import { CONSOLE_CSS, CONSOLE_LOOK, consolePlace, foldOnEntry } from "./consoleLook";
import { RATE_CARDS, drawnBoxes, rateSpot } from "./clear";
import { closeMarkup, openMarkup, useIterations, useMarkup, withIterations, type Iterations } from "@/features/markup/store";
import { IterPick } from "./IterPick";
import { SelectChips, SelectTool, type SelectMode } from "../select/SelectTool";
import { SandUi } from "@/features/hub/sandui/SandUi";
import { ZombiesHud, ZombiesToggle, ZombiesTune, useZombies } from "@/features/zombies/ZombiesHud";
import { useSandUi } from "@/features/hub/sandui/sandStore";
import { LightKey } from "../light/LightKey";
import { useGalleryRating } from "./GalleryRating";
import { noteCamera, notePlay, noteStill, noteStroke, startRecording, stopRecording, useRecording } from "./record";
import { PlayBar } from "../PlayBar";
import { startView } from "./startView";
import { changeModel } from "./swapMain";
import { ClipSounds } from "@/features/sound/ClipSounds";
import { QuestionRow, useAskTone } from "@/features/agents/QuestionRow";
import { useAsks } from "@/features/agents/askStore";
import { paneWidth } from "@/features/hub/simRules";
import { Minimap } from "@/features/creatures/minimap/Minimap";
import { MarkStatuses } from "@/features/creatures/minimap/MarkStatuses";
import { ViewBar } from "../ViewBar";
import { AnvilUi, pressAnvil } from "../anvil/AnvilUi";
import { onAnvil } from "../anvil/items";
import { RoundUi, pressRound } from "@/features/sandrounds/RoundUi";
import { TreeUi, pressTree } from "@/features/animmap/tree/TreeUi";
import { useTree } from "@/features/animmap/tree/store";
import { useSandRounds } from "@/features/sandrounds/store";
import { CloseMenu } from "../split/CloseMenu";
import { closeActor, focusActor, joinWorld, oneViewHooks, syncRatingHand, useOneFocus } from "./oneFocus";
import { readCycle, stepFrom } from "../CycleBar";
import { RoundDesk, useTakeRound, type PickedPart } from "../RoundDesk";
import { modelTake } from "@/features/agents/shownOption";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { roundCycle } from "../roundmix";
import { useRoundDesk } from "../deskstore";
import { isPartKey } from "../partPalette";
import { Mark3dPanel } from "@/features/markup/model/Mark3dPanel";
import { MarkWords3d, NotesWaiting, type WordSpot } from "@/features/markup/model/MarkWords3d";
import { AdhereChips } from "@/features/markup/model/AdhereChips";
import type { ModelStage } from "../viewer";
import type { Mark3d } from "@/features/markup/model/session";
import type { Adhere } from "@/features/markup/model/correction";
import { SplitStage } from "../split/SplitStage";
import { FocusBanner } from "./FocusBanner";
import { takePending } from "./open";
import { wheelIsPanels } from "./panelWheel";
import { BlenderTools } from "./BlenderTools";
import { ChangeBoxes, RateDrawer, useRatingModel, type RatingToolbarProps } from "./RateDrawer";
import { Button, Slider, VirtualList } from "@/core/ui";
import { boxOpen, notesAction, readScale, saveBox, saveScale, selectPart, type RatingBox } from "./rateCustomize";
import { defaultBackdrop, fragmentParts, isArchitectural, isUndoKey, readBackdrop, saveBackdrop, UndoStack, type Backdrop } from "./rateCustomize";
import type { Version } from "./drawerRules";
import { TuneButton } from "@/features/tune/TunePanel";
import { BehaviourPane, type Sandbox } from "@/features/hub/BehaviourPane";
import { useLayout } from "@/features/hub/pane/PaneLayout";
import { usePanels } from "@/features/hub/pane/panels";
import { RigPane } from "@/features/rig/RigPane";
import { heldKind } from "@/features/models/held/fit";
import { useSandbox } from "@/features/creatures/sandbox";
import { PhoneHand } from "@/features/phone/pen/PhoneHand";
import { fileName as sceneFileName } from "@/features/creatures/scenefile";
import { sameFile, takeSpawn, useSpawn } from "../spawn";
import { simFor } from "@/features/hub/hubData";
import { pathOf } from "@/features/hub/simStudio";
import { glowUrl } from "@/features/hub/glow";
import { linkStep, shareFrames, trioStep, useCompare } from "../split/compare";
import { addFloating, bringToCentre, centreOf, focusOf, readCameraWith, takeCarried, loadFloating, moveFloating, registerSink, removeFloating, selectFloating, setStageBg, settleFloating, keepView, readView, keepMarks, readMarks, takePendingView, useLostView, STAGE_BGS, bgFill, sourceOf, stepModel, stepHooks, quietly, useFloatModels, viewModel, type FloatModel, type FloatSource } from "./store";
import { boardHooks } from "./hooks/board";
import { marksHooks } from "./hooks/marks";
import { flyHooks } from "./hooks/fly";
import { sandboxHooks } from "./hooks/sandbox";
import { placesHooks } from "./hooks/places";
import { takesHooks } from "./hooks/takes";
import { fightsHooks } from "./hooks/fights";
import { sensesHooks } from "./hooks/senses";
import { useDraft, usePromptPictures } from "@/features/agents/park/promptPictures";
import { useChartLive } from "@/features/sizechart/live";
import { takeRound, wildlife, type Round } from "@/features/previews/rounds";
import { startWoundPlay } from "./woundRound";
import * as THREE from "three";
import { attachmentName } from "../anvil/gunParts";
import { layoutPartLabels, spreadAttachmentPulls, type Vec3 } from "@/features/play/adsViewmodelRules";
import { useAnvil } from "../anvil/store";
import { an94Name } from "../modelGrid";
import { addStep, CycleDriver, cycleFrame, defaultCycle, loadCycle, MAX_SECONDS, MIN_SECONDS, moveStep, removeStep, saveCycle, setSeconds, STEP_KINDS, STEP_LABELS, type CycleAnvil, type CycleConfig, type CycleStage, type StepKind } from "./previewCycle";

type Live = { stage: ModelStage; mark: Mark3d; seat: typeof import("./seat") };
const live = new Map<string, Live>();
const MIN = 120;
/** ✏️ MARKUP3: a right-click that moved under 5 px is a click (the menu), not a right-drag (moving the model). */
export const stayedPut = (d: { x: number; y: number } | null, e: { clientX: number; clientY: number }) => !!d && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5;
/** What a model tile in the C-Panel's files carries (`agents/coordpanel/files/data.ts`, MODEL_DRAG). */
const MODEL_DRAG = "application/x-polio-model";

type Box = { x: number; y: number; w: number; h: number };
/** The page's box now (board units), for a model opened or stepped to from the C-Panel. */
let pageNow: () => Box | null = () => null;

/** For the checks (tests/float-model.mjs) and for a chat that sends takes: float, read and drive them. */
/**
 * 🌊 SIMVIEW3 (J, 2 Dec 03:24: "clicking a model in teh left c panel should not open a whole new sandbox anymore instead
 * it should add it to the sandbox were in"): while a sandbox is in view, a model pressed anywhere (the C-Panel's list)
 * joins it (near where you look; a creature of the water in the nearest water) instead of opening on its own. One
 * already in it is selected. Hands back the sandbox's view id, or null when no sandbox is in view.
 */
function toSandbox(src: FloatSource): string | null {
  const sb = useSandbox.getState();
  if (!sb.main || !src.url || (src.ext && src.ext !== "glb")) return null;
  /* 🌌 W23 VOID (J: "the floating neighborhood models should be in a void instead of this sandbox its not a mob or a
     item"): a place opens alone in its own void view, never as a guest of the sandbox. */
  if (isArchitectural(src.name, src.url)) return null;
  const fm = useFloatModels.getState();
  /* 💾 SCENEFILE: the sandbox belongs to one view (its scene), not to every view of the same model. */
  const head = fm.models.find((x) => x.id === sb.view) ?? fm.models.find((x) => x.url === sb.main);
  /* 💾 SCENEFILE (J, 3 Dec 01:40: "the models im clicking here are creating new sandboxes instead of adding the models
     to the existing one"): the sandbox's own view takes it whenever it is open, its world built or not. */
  if (!head || !live.get(head.id)) return null;
  /* 🌎 ONEVIEW (note 2380): one world, one focus. A model already there takes the focus; a new one joins, and only an item
     J pressed takes it (a mob joining never swings the view off the gun he is on). */
  joinWorld({ name: src.name, url: src.url });
  return head.id;
}

/** 🧩 STAGESPLIT: what the hook groups in `float/hooks/` borrow from this file. */
/* 💾 SCENEFILE: a sandbox's view stepped to another take or file keeps its sandbox. */
if (typeof window !== "undefined" && !stepHooks.length) stepHooks.push((from, to) => useSandbox.getState().carry(from, to));

function hookCtx(page: () => Box | null) {
  return { live, page, toSandbox };
}
export type HookCtx = ReturnType<typeof hookCtx>;

function installHook(page: () => Box | null) {
  const c = hookCtx(page);
  (window as unknown as { __floatModels?: unknown }).__floatModels = { ...boardHooks(c), ...marksHooks(c), ...flyHooks(c), ...sandboxHooks(c), ...placesHooks(c), ...takesHooks(c), ...fightsHooks(c), ...sensesHooks(c), ...oneViewHooks() };
}

/* ───────────── 🧩 FLOATING ATTACHMENT LABELS (J, 21 Dec 2026) ─────────────
 * "lets make the attachment float separation better and each name should pop up with the part of the floating attachment
 * or at least on hover". While the anvil's attachments float: spread them wider once (no crowding), and badge each part
 * with its name: the hovered one only, or all of them with "Always show labels". The badges never take the pointer. */
type FloatPartLike = { node: THREE.Object3D; pull: THREE.Vector3 };
type FloatsLike = { open: boolean; parts: FloatPartLike[] };
const spreadDone = new WeakSet<object>();
const LABELS_KEY = "polio:float-labels-always";
const LABEL_V = new THREE.Vector3(), LABEL_BOX = new THREE.Box3();

/** The anvil's floats, read through its private field (stage/anvil.ts owns them; we only widen the pulls once). */
function floatsOf(stage: ModelStage | null): FloatsLike | null {
  const f = (stage?.anvil as unknown as { floats?: FloatsLike } | null | undefined)?.floats;
  return f && Array.isArray(f.parts) ? f : null;
}

function widenFloats(f: FloatsLike) {
  if (spreadDone.has(f) || !f.parts.length) return;
  spreadDone.add(f);
  const wide = spreadAttachmentPulls(f.parts.map(p => p.pull.toArray() as Vec3));
  f.parts.forEach((p, i) => p.pull.fromArray(wide[i]!));
}

function AttachmentLabels({ getStage, host }: { getStage: () => ModelStage | null; host: React.RefObject<HTMLDivElement | null> }) {
  const [always, setAlways] = React.useState(false);
  const [labels, setLabels] = React.useState<{ name: string; x: number; y: number; ax: number; ay: number; hot: boolean }[]>([]);
  const [on, setOn] = React.useState(false);
  const mouse = React.useRef<{ x: number; y: number } | null>(null);
  React.useEffect(() => { try { setAlways(localStorage.getItem(LABELS_KEY) === "1"); } catch { /* private mode */ } }, []);
  React.useEffect(() => {
    const el = host.current;
    if (!el) return;
    const move = (e: PointerEvent) => { const r = el.getBoundingClientRect(); mouse.current = { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const leave = () => { mouse.current = null; };
    el.addEventListener("pointermove", move); el.addEventListener("pointerleave", leave);
    return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); };
  }, [host]);
  React.useEffect(() => {
    let frame = 0, last = "", wasOn = false;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const stage = getStage(), f = floatsOf(stage), el = host.current, root = stage?.anvil?.now?.root;
      const open = !!(f?.open && stage && el && root);
      if (open !== wasOn) { wasOn = open; setOn(open); }
      if (!open) { if (last) { last = ""; setLabels([]); } return; }
      widenFloats(f!);
      const canvas = stage!.renderer.domElement.getBoundingClientRect(), box = el!.getBoundingClientRect();
      const spots: { name: string; x: number; y: number; hot: boolean }[] = [];
      const seen = new Set<string>();
      for (const p of f!.parts) {
        LABEL_BOX.setFromObject(p.node);
        if (LABEL_BOX.isEmpty()) continue;
        let mesh: THREE.Object3D | null = null;
        p.node.traverse(o => { if (!mesh && o instanceof THREE.Mesh) mesh = o; });
        const name = (mesh ? attachmentName(mesh, root!) : "") || p.node.name.replace(/[_-]+/g, " ") || "part";
        if (seen.has(name)) continue;
        seen.add(name);
        // The part's screen box: its centre for the badge, its corners for hover.
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (let i = 0; i < 8; i++) {
          LABEL_V.set(i & 1 ? LABEL_BOX.max.x : LABEL_BOX.min.x, i & 2 ? LABEL_BOX.max.y : LABEL_BOX.min.y, i & 4 ? LABEL_BOX.max.z : LABEL_BOX.min.z).project(stage!.camera);
          const sx = (LABEL_V.x + 1) / 2 * canvas.width + canvas.left - box.left, sy = (1 - LABEL_V.y) / 2 * canvas.height + canvas.top - box.top;
          minX = Math.min(minX, sx); maxX = Math.max(maxX, sx); minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
        }
        const m = mouse.current, pad = 6;
        const hot = !!m && m.x >= minX - pad && m.x <= maxX + pad && m.y >= minY - pad && m.y <= maxY + pad;
        spots.push({ name, x: maxX, y: (minY + maxY) / 2, hot });
      }
      const laid = layoutPartLabels(spots).map(l => ({ ...l, hot: spots.find(s => s.name === l.name)!.hot }));
      const key = laid.map(l => `${l.name}:${Math.round(l.x)},${Math.round(l.y)},${l.hot ? 1 : 0}`).join("|");
      if (key !== last) { last = key; setLabels(laid); }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [getStage, host]);
  if (!on) return null;
  const shown = always ? labels : labels.filter(l => l.hot);
  return <>
    <svg data-float-attach-leaders="" className="pointer-events-none absolute inset-0 h-full w-full" style={{ zIndex: 4 }} aria-hidden>
      {shown.map(l => <line key={l.name} x1={l.ax} y1={l.ay} x2={l.x} y2={l.y + 10} stroke="rgba(127,232,255,.7)" strokeWidth={1} />)}
    </svg>
    {shown.map(l => <div key={l.name} data-float-attach-label={l.name}
      className="pointer-events-none absolute whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-semibold leading-4 text-white shadow-lg"
      style={{ left: l.x, top: l.y, zIndex: 5, background: l.hot ? "rgba(20,110,150,.92)" : "rgba(12,18,26,.85)", border: "1px solid rgba(127,232,255,.55)" }}>{l.name}</div>)}
    <button type="button" data-float-attach-labels={always ? "always" : "hover"} aria-pressed={always}
      title="Show every floating part's name, or only the one under the pointer"
      className="tactile absolute left-2 rounded-full px-2 py-0.5 text-[11px] text-white"
      style={{ bottom: 44, zIndex: 6, background: always ? "rgba(20,110,150,.92)" : "rgba(12,18,26,.8)", border: "1px solid rgba(127,232,255,.45)" }}
      onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()}
      onClick={() => { const next = !always; setAlways(next); try { localStorage.setItem(LABELS_KEY, next ? "1" : "0"); } catch { /* private mode */ } }}>
      {always ? "Labels: always" : "Labels: on hover"}
    </button>
  </>;
}

/* The sandbox's placed buttons (Doom and J's own) go under Rounds while any of it is out: a round on the anvil, a picture
 * round, the grid of every open question, or the unfolded bar (it folds itself when a picture opens). RoundUi stands at 5; the buttons' layer (7) also holds the sandbox's windows and menus, so it stops being a layer
 * of its own the whole time Rounds is open, and the buttons, their names and the launcher's key go down to 4. What is in use
 * stays over Rounds: the right-click shade, the pick banner and its label, and a drag's landing ring at 7; a button's own menu
 * (1000, 1001) and the dragged copy (999) already carry their own height in SandUi. */
const ROUNDS_OPEN = "[data-float-model]:has([data-sandrounds]:not([data-round='']),[data-sandrounds-picture],[data-sandrounds-icons],[data-sandrounds-bar]:not([hidden])>span>[aria-expanded=true]) [data-sandui]";
const ROUNDS_OVER_BADGES_CSS = `${ROUNDS_OPEN}{z-index:auto!important}${ROUNDS_OPEN} :is([data-sandui-placed],[data-sandui-placed]+span,[data-sandui-edit-folder]){z-index:4!important}${ROUNDS_OPEN} :is([data-sandui-menu-shade],[data-sandui-picking],[data-sandui-picking-label],[data-sandui-snap],[data-sandui-said]){z-index:7}`;
/* A round's models are drawn on the canvas, under every button: a loose button (Doom) in the middle of it covered a gun and
 * took its press. Loose ones wait while a round is out (not in Play: there they keep clear of the hotbar); the docked ones at the edges stay. */
const ROUND_HIDES_BADGES_CSS = `[data-float-model]:has([data-sandrounds]:is([data-view="grid"],[data-view="one"])):not(:has([data-play-hotbar])) :is([data-sandui-placed]:not([data-edge="left"],[data-edge="right"],[data-edge="bottom"]),[data-sandui-placed]:not([data-edge="left"],[data-edge="right"],[data-edge="bottom"])+span){visibility:hidden!important;pointer-events:none!important}`;

/* ───────────── 🔁 PREVIEW CYCLE (J, 20 Dec 2026: "give me the chance to create a cycle gun previews go through") ─────────────
 * One pill on the console line. It opens the steps (order, seconds, pauses, part spin) with Play, Step and Stop. The clock
 * and the movement are `previewCycle.ts`; it keeps running with the box shut. */
const OLD_CYCLE_CSS = "[data-anvil-cycle],[data-anvil-cycle]+button{display:none!important}";
function PreviewCycleControl({ getStage, gun, host }: { getStage: () => ModelStage | null; gun: boolean; host: React.RefObject<HTMLDivElement | null> }) {
  useAnvil((s) => s.rev);
  const [open, setOpen] = React.useState(false);
  const [config, setConfig] = React.useState<CycleConfig>(() => (typeof window === "undefined" ? defaultCycle() : loadCycle(ratingStorage)));
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const configRef = React.useRef(config);
  configRef.current = config;
  const driver = React.useRef<{ anvil: object; d: CycleDriver } | null>(null);
  /* A dragged slider writes once a frame. */
  const saving = React.useRef(0);
  const change = (next: CycleConfig, label: string, record = true) => {
    const was = configRef.current;
    if (next === was) return;
    if (record) customizeUndo.push(`cycle:${label}`, `preview cycle: ${label}`, () => change(was, label, false), true);
    configRef.current = next;
    setConfig(next);
    cancelAnimationFrame(saving.current);
    saving.current = requestAnimationFrame(() => saveCycle(ratingStorage, configRef.current));
    if (driver.current?.d.active) getStage()?.wakeFights();
  };
  React.useEffect(() => () => { driver.current?.d.stop(); }, []);
  const stage = getStage(), anvil = stage?.anvil ?? null, now = anvil?.now;
  const isGun = now ? itemKind(now.name, now.url) === "gun" : gun;
  if (!isGun) return null;
  const drive = () => {
    const st = getStage(), a = st?.anvil;
    if (!st || !a) return null;
    if (driver.current?.anvil !== a) {
      driver.current?.d.stop();
      driver.current = { anvil: a, d: new CycleDriver(a as unknown as CycleAnvil, st as unknown as CycleStage, () => configRef.current, redraw) };
    }
    return driver.current.d;
  };
  const d = driver.current?.anvil === anvil ? driver.current?.d : undefined;
  const run = d?.active ? d.run : null;
  const running = run?.status === "playing" || run?.status === "stepping";
  const at = run ? cycleFrame(config, run, d!.clipSeconds) : null;
  const ready = !!now;
  const btn = "tactile inline-flex shrink-0 items-center justify-center rounded-md px-1.5 text-[11.5px] font-semibold text-white disabled:opacity-40";
  const skin = (hot: boolean): React.CSSProperties => ({ height: 22, background: hot ? "rgba(127,232,255,.3)" : "rgba(255,255,255,.08)", border: `1px solid ${hot ? "#7fe8ff" : "rgba(255,255,255,.2)"}` });
  return (
    <span data-preview-cycle={run?.status ?? "idle"} data-preview-step={at?.kind ?? ""} className="relative inline-flex shrink-0 items-center gap-1"
      onKeyDown={(e) => { if (e.key === "Escape" && open) { e.preventDefault(); e.stopPropagation(); setOpen(false); } }}>
      {/* This pill replaces the anvil bar's fixed "Preview Cycle" and its pause key: they stay out of sight while it is here. */}
      <style>{OLD_CYCLE_CSS}</style>
      <button type="button" data-preview-cycle-open="" aria-expanded={open} className={btn} style={{ ...skin(open || !!run), height: 24 }}
        title="Preview cycle: choose what the gun goes through, then play, pause or step it" onClick={() => setOpen(!open)}>
        Cycle{at ? ` · ${STEP_LABELS[at.kind]}` : ""}
      </button>
      {/* in the view's top-left corner, clear of the anvil's own box along the bottom */}
      {open && host.current ? createPortal(
        <div data-preview-cycle-panel="" role="dialog" aria-label="Preview cycle" className="absolute flex w-[290px] flex-col gap-1.5 rounded-lg p-2 text-white"
          style={{ left: 50, top: 40, maxHeight: "max(220px, min(calc(100% - 290px), 460px))", cursor: "default", background: "rgba(10,6,20,.95)", border: "1px solid rgba(255,255,255,.2)", zIndex: 40 }}>
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" data-preview-cycle-play="" disabled={!ready} className={btn} style={skin(running)}
              onClick={() => { const x = drive(); if (!x) return; if (running) x.pause(); else x.play(); }}>{running ? "Pause" : run ? "Resume" : "Play"}</button>
            <button type="button" data-preview-cycle-next="" disabled={!ready} className={btn} style={skin(false)} title="Play just the next step, then hold" onClick={() => drive()?.stepOnce()}>Step</button>
            <button type="button" data-preview-cycle-stop="" disabled={!run} className={btn} style={skin(false)} onClick={() => d?.stop()}>Stop</button>
            <button type="button" data-preview-cycle-spin="" aria-pressed={config.spin} className={btn} style={skin(config.spin)} title="Floating parts turn in place"
              onClick={() => change({ ...config, spin: !config.spin }, "part spin")}>Spin parts</button>
            <button type="button" data-preview-cycle-loop="" aria-pressed={config.loop} className={btn} style={skin(config.loop)} title="Start again after the last step"
              onClick={() => change({ ...config, loop: !config.loop }, "loop")}>Loop</button>
          </div>
          {!ready ? <p role="status" className="m-0 text-[11px] text-white/70">The gun needs to be on the anvil: switch the backdrop to Sandbox.</p>
            : d?.active && at?.kind === "reload_floating" && !d.clipSeconds ? <p role="status" className="m-0 text-[11px] text-white/70">This gun has no reload clip: it tips over and back.</p> : null}
          <ol className="m-0 flex min-h-0 flex-1 list-none flex-col gap-1 overflow-y-auto p-0 pb-1">
            {config.steps.map((s, i) => (
              <li key={i} data-preview-cycle-row={s.kind} aria-current={run?.index === i ? "step" : undefined} className="rounded px-1.5 py-0.5"
                style={{ background: run?.index === i ? "rgba(127,232,255,.18)" : "rgba(255,255,255,.05)" }}>
                <div className="flex items-center gap-1 text-[11px]">
                  <span className="min-w-0 flex-1 truncate">{i + 1}. {STEP_LABELS[s.kind]}</span>
                  <span className="tabular-nums text-white/70">{s.seconds.toFixed(1)}s</span>
                  <button type="button" aria-label={`Move step ${i + 1} up`} disabled={i === 0} className="tactile px-1 disabled:opacity-30" onClick={() => change(moveStep(config, i, -1), "order")}>↑</button>
                  <button type="button" aria-label={`Move step ${i + 1} down`} disabled={i === config.steps.length - 1} className="tactile px-1 disabled:opacity-30" onClick={() => change(moveStep(config, i, 1), "order")}>↓</button>
                  <button type="button" aria-label={`Remove step ${i + 1}`} disabled={config.steps.length < 2} className="tactile px-1 disabled:opacity-30" onClick={() => change(removeStep(config, i), "remove")}>×</button>
                </div>
                <input type="range" aria-label={`Seconds for step ${i + 1}, ${STEP_LABELS[s.kind]}`} min={MIN_SECONDS[s.kind]} max={MAX_SECONDS} step={0.1} value={s.seconds}
                  className="m-0 block h-3 w-full" style={{ accentColor: "#7fe8ff" }} onChange={(e) => change(setSeconds(config, i, Number(e.target.value)), `step ${i + 1} seconds`)} />
              </li>
            ))}
          </ol>
          <div className="flex items-center gap-1">
            <select aria-label="Add a step" data-preview-cycle-add="" value="" className="min-w-0 flex-1 rounded bg-black/60 px-1 text-[11px] text-white" style={{ height: 22, border: "1px solid rgba(255,255,255,.2)" }}
              onChange={(e) => { if (e.target.value) change(addStep(config, e.target.value as StepKind), "add"); }}>
              <option value="">+ Add a step…</option>
              {STEP_KINDS.map((k) => <option key={k} value={k}>{STEP_LABELS[k]}</option>)}
            </select>
            <button type="button" data-preview-cycle-reset="" className={btn} style={skin(false)} onClick={() => change(defaultCycle(), "reset")}>Reset to defaults</button>
          </div>
        </div>, host.current) : null}
    </span>
  );
}

function FloatModelView({ m, zoom, selected, focused, side = false }: { m: FloatModel; zoom: number; selected: boolean; focused: boolean; side?: boolean }) {
  const askTone = useAskTone();
  /* 🎥 TAKEVIEW: a side take of three plays its climax; only the centre one has the controls. */
  const ctrl = focused && !side;
  const wrap = React.useRef<HTMLDivElement>(null);
  const host = React.useRef<HTMLDivElement>(null);
  const [said, setSaid] = React.useState("");
  const [hover, setHover] = React.useState(false);
  /* 🏮 MODELBOARD: the mark-up's panel (Send to the coordinator) beside the model in view, closed by × or Escape. */
  const [panel, setPanel] = React.useState(false);
  /* 🎯 SANDSELECT (J, 10 Dec: "markup in the sandbox should first start with a selection tool"): Mark models opens on Select. */
  const [selMode, setSelMode] = React.useState<SelectMode>("select");
  const panelOpen = React.useRef(false);
  panelOpen.current = panel;
  const [note, setNote] = useDraft("mark3d");
  const notePics = usePromptPictures(note, setNote, "mark3d");
  /* 🧊 ONESANDBOX: the attempts asked for with this mark-up (off, 3, 6, 9). */
  const [iters, setIters] = React.useState<Iterations>(0);
  /* ✏️ MARKUP3 (J, 8 Dec 02:17: "iterations button doesnt work unless im in this chat mode"): a pick on the coordinator's
     Iterations key reaches this prompt too, so it works while marking a model, not only in the chat. */
  React.useEffect(() => useIterations.subscribe((st, was) => { if (st.at !== was.at) setIters(st.n); }), []);
  /* 🧊 ONESANDBOX: the box's size, so the sandbox map can fill its corner. */
  const [boxSize, setBoxSize] = React.useState({ w: 0, h: 0 });
  React.useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let late = 0;
    const ro = new ResizeObserver(() => { const r = el.getBoundingClientRect(); setBoxSize((b) => (Math.abs(b.w - r.width) < 2 && Math.abs(b.h - r.height) < 2 ? b : { w: r.width, h: r.height })); window.clearTimeout(late); late = window.setTimeout(() => live.get(m.id)?.stage.onChange(), 120); /* 🖍 MARKNOTES: the notes' boxes are laid again beside their marks */ });
    ro.observe(el);
    return () => { ro.disconnect(); window.clearTimeout(late); };
  }, []);
  const [session, setSession] = React.useState<Mark3d | null>(null);
  const bg = useFloatModels((s) => s.bg);
  const getStage = React.useCallback(() => live.get(m.id)?.stage ?? null, [m.id]);
  React.useEffect(() => {
    if (!ctrl || !getStage() || !session) return;
    return frameLoop(() => syncRatingHand(m.id));
  }, [ctrl, session, getStage, m.id]);
  /* 🌌 W23 VOID: a place (neighbourhood, city, house, map, terrain) opens in a clean void; Void / Sandbox swaps it in one
     press (kept per model). A swap builds the view again with or without the world, and Ctrl+Z puts it back. */
  const backdropKey = m.url || m.name;
  const [backdrop, setBackdropNow] = React.useState<Backdrop>(() => (typeof window === "undefined" ? defaultBackdrop(m.name, m.url) : readBackdrop(ratingStorage, backdropKey, m.name, m.url)));
  const backdropRef = React.useRef(backdrop);
  backdropRef.current = backdrop;
  const [worldRev, setWorldRev] = React.useState(0);
  const changeBackdrop = React.useCallback((next: Backdrop, record = true) => {
    const was = backdropRef.current;
    if (next === was) return;
    saveBackdrop(ratingStorage, backdropKey, next);
    backdropRef.current = next;
    setBackdropNow(next);
    setWorldRev((r) => r + 1);
    if (record) customizeUndo.push(`backdrop:${m.id}`, `Backdrop back to ${was === "void" ? "Void" : "Sandbox"}`, () => changeBackdrop(was, false));
  }, [backdropKey, m.id]);
  /* Stepped to another file: that file's own backdrop (a house after a gun opens in the void). */
  const firstKey = React.useRef(backdropKey);
  React.useEffect(() => {
    if (firstKey.current === backdropKey) return;
    firstKey.current = backdropKey;
    const next = readBackdrop(ratingStorage, backdropKey, m.name, m.url);
    if (next !== backdropRef.current) { backdropRef.current = next; setBackdropNow(next); setWorldRev((r) => r + 1); }
  }, [backdropKey, m.name, m.url]);
  /* 🎛 ROUNDDESK: the take's round, the Round panel and the part picked on the model while it is open. */
  const round = useTakeRound(m.name);
  const [desk, setDesk] = React.useState(false);
  const deskOpen = React.useRef(false);
  deskOpen.current = desk && !panel;
  const [part, setPart] = React.useState<PickedPart | null>(null);
  const downAt = React.useRef<{ x: number; y: number } | null>(null);
  /* ✏️ MARKUP3: where the right button went down, kept past pointer-up (the context menu comes after it). */
  const rightAt = React.useRef<{ x: number; y: number } | null>(null);
  React.useEffect(() => { if (!ctrl) setDesk(false); }, [ctrl]);
  React.useEffect(() => { if (!desk) { setPart(null); getStage()?.mark(null); } }, [desk, getStage]);
  /* Another version of this model: into the sandbox as it stands (the hotbar, the player, the blocks and the camera stay). */
  const [modelRev, setModelRev] = React.useState(0);
  const change = React.useCallback((next: FloatSource) => {
    const st = getStage();
    changeModel(m.id, next, {
      stage: st, page: pageNow(), failed: setSaid,
      fits: readBackdrop(ratingStorage, next.url || next.name, next.name, next.url) === backdropRef.current,
      before: (s) => { setSaid(""); live.get(m.id)?.seat.watchSwap(s); },
      shown: (s, now) => {
        live.get(m.id)?.seat.seatMain(s, now.url!);
        live.get(m.id)?.mark.setModel({ name: now.name });
        s.mark(null); setPart(null);
        setModelRev((n) => n + 1);
      },
    });
  }, [m.id, getStage]);
  /* The colours J gave this take's parts come back with it. */
  React.useEffect(() => {
    const st = getStage();
    if (!st || !session) return;
    for (const [mat, hex] of Object.entries(useRoundDesk.getState().colours[m.name] ?? {})) {
      /* 🚀 RENDERFIX: "part|#was" is one colour of one part; a bare name is a whole material. */
      if (isPartKey(mat)) { const [mesh, was] = mat.split("|"); st.recolourPart(mesh!, was!, hex); } else st.recolour(mat, hex);
    }
  }, [session, getStage, m.name, modelRev]);
  const [tuning, setTuning] = React.useState(false);
  React.useEffect(() => { setTuning(false); }, [m.url, ctrl]);
  const pickPart = (e: React.PointerEvent) => {
    const d = downAt.current; downAt.current = null;
    if (!d || e.button !== 0 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) return;
    const st = getStage(), hit = st?.pick(e.clientX, e.clientY);
    if (!st || !hit) return;
    if (!deskOpen.current) {
      if (panel || st.flyer?.on || e.target !== st.renderer.domElement || !m.url ||
          workspaceMouse(e.button, itemKind(m.name, m.url) === "gun", Math.hypot(e.clientX-d.x, e.clientY-d.y)) !== "tune") return;
      setTuning(true);
    }
    st.mark(hit.mesh);
    setPart({ mesh: hit.mesh.name || hit.name, material: st.materialOf(hit.mesh), ...(hit.swatch ? { swatch: hit.swatch } : {}) });
  };
  /* 🏮 MODELBOARD 2: Record, while this model is the one recording. */
  const recState = useRecording();
  const rec = recState.id === m.id;
  const stopRec = React.useCallback(async () => {
    const r = wrap.current?.getBoundingClientRect();
    await stopRecording(r ? { x: r.left, y: r.top, w: r.width, h: r.height } : { x: 0, y: 0, w: 1, h: 1 });
  }, []);
  /* Part 7: while in view, its frame, play state and camera are kept (every half second, and as the page goes). */
  React.useEffect(() => {
    if (!ctrl) return;
    const save = () => {
      const st = live.get(m.id)?.stage;
      if (!st || readView()?.id !== m.id) return;
      const tl = st.timeline();
      const p = st.camera.position, t = st.controls.target;
      keepView({ id: m.id, name: m.name, ...(tl ? { frame: Math.floor(tl.time * 24) + 1, paused: tl.paused } : {}), cam: { p: [p.x, p.y, p.z], t: [t.x, t.y, t.z] }, ...(panelOpen.current ? { markup: true } : {}) });
    };
    const iv = viewInterval(save, 500);
    window.addEventListener("pagehide", save);
    return () => { save(); window.clearInterval(iv); window.removeEventListener("pagehide", save); };
  }, [ctrl, m.id, m.name]);
  /* Leaving the view stops a recording, so nothing records unseen. */
  React.useEffect(() => { if (!ctrl && useRecording.getState().id === m.id) void stopRec(); }, [ctrl, m.id, stopRec]);
  /* 💡 LIGHTLOOP: the marks' way of sitting, and the way back to the view an "as drawn" mark was drawn from. */
  const [marks, setMarks] = React.useState<{ count: number; adhere: Adhere; away: ReturnType<Mark3d["awayMarks"]>; words: WordSpot[]; width: number }>({ count: 0, adhere: "drawn", away: [], words: [], width: 0 });

  /* three.js, the viewer and MARK3D's session load with the first floating model only. */
  React.useEffect(() => {
    let gone = false;
    let stage: ModelStage | null = null;
    let unsink = () => {};
    /* ♊ NEONFIX: guards the closed view: its queued frame and its waiting save are the effect's own, so the cleanup
       below can cancel the one and write the other before the stage goes. */
    let queued = 0, saving = 0, saveMarks = () => {};
    let marker: Mark3d | null = null;
    void startView(async () => {
      const [{ ModelStage }, { Mark3d }, seat] = await Promise.all([import("../viewer"), import("@/features/markup/model/session"), import("./seat")]);
      const src = sourceOf(m.id);
      if (gone || !host.current || !src) { if (!src) setSaid("This model's file is gone: float it again."); return; }
      stage = new ModelStage(host.current, { floating: true });
      const mark = marker = new Mark3d(stage);
      try {
        await stage.load(src, m.name);
        /* ♊ NEONFIX: guards a stage disposed while its file loaded (the model closed): no world or glow is put on it. */
        if (gone) return;
        /* 🏠 HUB 5: a creature opens in its own scene (ocean, steppe), shaded like every model here. */
        /* 🌌 W23 VOID: in the void there is no world at all; a place swapped to Sandbox stands on the plain ground. */
        const voidOn = backdropRef.current === "void";
        const sim = !voidOn && m.url ? simFor(m.url) : null;
        /* 🔨 ANVIL (J, 11 Dec, on a lantern alone: "why is it in the dark i need it on the anvil in a real simulated environment"). */
        const item = !voidOn && !sim && (onAnvil(m.name, m.url ?? "") || isArchitectural(m.name, m.url));
        if (item) await stage.setWorld({ envUrl: "", water: false, anchor: [0, 0, 0], floor: true, person: [2.6, 0, -1.4], look: "_root" }).catch(() => { if (!gone) setSaid("The sandbox did not load: the item shows alone"); });
        if (sim) await stage.setWorld(sim.world).catch(() => { if (!gone) setSaid(`${sim.label} did not load: the ${sim.name} shows alone`); });
        if (gone) return;
        /* 🎬 SIMONE part 3 (J: the lantern's glow "should be put in here with the model's controls"): its glow file, on it. */
        const glow = typeof src === "string" ? glowUrl(src) : null;
        if (glow) void stage.addGlow(glow).catch(() => {});
      } catch (e) {
        if (!gone) setSaid(`That model could not open: ${(e as Error).message}`);
        return;
      }
      if (gone) return;
      mark.setModel({ name: m.name, bytes: m.bytes || undefined });
      const read = () => {
        queued = 0;
        // No stroke can project a label without a correction. Clear once on
        // deletion, then leave the workspace alone while the camera moves.
        if (!mark.corrections.length) {
          setMarks((old) => old.count ? { count: 0, adhere: "drawn", away: [], words: [], width: 0 } : old);
          return;
        }
        const r = wrap.current?.getBoundingClientRect();
        const away = mark.awayMarks().map((a) => ({ ...a, x: a.x - (r?.left ?? 0), y: a.y - (r?.top ?? 0) }));
        const words = mark.wordSpots().map((a) => ({ ...a, x: a.x - (r?.left ?? 0), x0: a.x0 - (r?.left ?? 0), y: a.y - (r?.top ?? 0), y0: a.y0 - (r?.top ?? 0), y1: a.y1 - (r?.top ?? 0) }));
        setMarks({ count: mark.corrections.length, adhere: mark.adhereOf(), away, words, width: r?.width ?? 0 });
      };
      const later = () => { if (!queued && !gone) queued = requestAnimationFrame(read); };
      stage.onChange = () => { mark.look(); if (mark.corrections.length) later(); noteCamera(m.id); };
      mark.subscribe(later);
      live.set(m.id, { stage, mark, seat });
      setSession(mark);
      /* Part 7: a reload brings back the frame, the play state and the camera it was left on. */
      const back = takePendingView(m.id);
      /* 🎯 MARKVIEW part 3: the unsent marks (and the views added to them) laid again, then kept as they change. */
      try { mark.restore(readMarks(m.id)); } catch { /* a kept mark-up that no longer lays is left out */ }
      /* 🧱 SANDROUNDS: marks on a round's option are kept with that option, not with this file */
      saveMarks = () => { saving = 0; if (stage?.rounds?.id) return; keepMarks(m.id, mark.corrections.length ? mark.saved() : null); };
      mark.subscribe(() => {
        if (saving || gone) return;
        saving = window.setTimeout(saveMarks, 300);
      });
      /* 🎥 KEEPZOOM: stepped to from another file: J's zoom, angle and aim come with him. */
      const carry = takeCarried(m.id);
      /* 🔨 ANVIL: an item's view is the one over its anvil. */
      if (carry && !stage.anvil?.has(stage.root)) stage.applyView(carry);
      if (back?.markup) { setPanel(true); openMarkup("model"); }
      if (back) {
        if (back.cam && !stage.anvil?.has(stage.root)) stage.setViewAt(back.cam.p, back.cam.t);
        if (typeof back.frame === "number") stage.seek((back.frame - 1) / (stage.fps() ?? 24));
        if (back.paused) stage.paused = true;
      }
      if (wrap.current) {
        unsink = registerSink({ id: m.id, el: wrap.current, take: (pts, tool) => {
          const s = mark.addStroke(pts, tool);
          if (s) selectFloating(m.id);
          if (s && wrap.current) noteStroke(m.id, pts, tool, wrap.current.getBoundingClientRect());
          return !!s;
        }, undo: () => { if (!mark.corrections.length) return false; mark.undo(); return true; } });
      }
      wrap.current?.setAttribute("data-float-ready", "");
    }, {
      gone: () => gone,
      say: setSaid,
      undo: () => {
        unsink(); unsink = () => {};
        cancelAnimationFrame(queued); queued = 0;
        window.clearTimeout(saving); saving = 0;
        if (live.delete(m.id)) setSession(null);
        const was = stage; stage = null;
        try { marker?.dispose(); } finally { marker = null; was?.dispose(); }
      },
    });
    return () => {
      gone = true;
      unsink();
      /* ♊ NEONFIX: the frame queued to read the marks is cancelled; a save still waiting is written now (it used to
         fire 300 ms after the stage was disposed). */
      cancelAnimationFrame(queued);
      if (saving) { window.clearTimeout(saving); try { saveMarks(); } catch { /* the marks kept last stay */ } }
      /* ♊ NEONFIX: the closed model's canvas reader is taken off (`Mark3d.dispose`), so nothing keeps its stage. */
      live.get(m.id)?.mark.dispose();
      live.delete(m.id);
      stage?.dispose();
    };
    // One viewer per model, for its whole life on the board (built again only when its backdrop is swapped).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.id, worldRev]);

  /* The wheel brings the model nearer; Ctrl + wheel (a pinch) is left to the board, which zooms everything (focused,
     there is no board under it: a pinch zooms the model too). */
  React.useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (e.target instanceof Element && e.target.closest("[data-gallery-rating], [data-preview-cycle-panel]")) return;
      if ((e.ctrlKey || e.metaKey) && !focused) return;
      /* 🖱 C117: over a panel (Add a model, the Animation map) the wheel scrolls it; a pinch still zooms the model. */
      if (!e.ctrlKey && !e.metaKey && wheelIsPanels(e.target, el)) return;
      e.preventDefault();
      e.stopPropagation();
      const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (side) return;
      live.get(m.id)?.stage.zoom(d > 0 ? 1.1 : 1 / 1.1);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [m.id, focused, side]);

  /* In view, the background J picked, with the faint red and green axes under the model; on the board, alone. */
  React.useEffect(() => { if (!ctrl) setPanel(false); }, [ctrl]);
  React.useEffect(() => {
    if (!panel) return;
    /* Caught first, so Escape shuts the panel before it puts the board back. */
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !(e.target as Element | null)?.closest?.("input, textarea")) { e.preventDefault(); e.stopImmediatePropagation(); setPanel(false); closeMarkup(); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [panel]);
  /* The folder's list this model came from (CPFILES' arrows), to step through in place. */
  /* 🎛 ROUNDDESK (J: "seperate the cycler only by what is in its round"): a take in a round steps through its round only. */
  const cycle = React.useMemo(() => (ctrl && m.url ? roundCycle(readCycle(), round?.round ?? null) : []), [ctrl, m.url, round]);
  const at = m.url ? cycle.findIndex((x) => x.url === m.url) : -1;
  const step = React.useCallback((by: number) => {
    const next = m.url ? stepFrom(cycle, m.url, by) : null;
    if (!next) return;
    /* 🔨 ANVIL (J, 11 Dec: "the button i imported doesnt work"): the sandbox goes with the step. Its scene still named the
       model before, so the view was put straight back on it. */
    change({ ...next, project: m.project, ext: m.ext });
  }, [m.url, m.project, m.ext, cycle, change]);
  /* 📡 FEEDIN 4: the Source card's ‹ ›: the next take of this round that has a model, through the Helper's Lanterns project. */
  const stepRound = React.useCallback((by: number) => {
    if (!round) return;
    const opts = round.round.options, at = opts.indexOf(round.option);
    for (let i = 1; i <= opts.length; i++) {
      const o = opts[(((at + by * i) % opts.length) + opts.length) % opts.length]!;
      const t = modelTake(o, HELPER_ORIGIN);
      if (t && o !== round.option) { change({ name: t.name, url: t.url, project: m.project, ext: "glb" }); return; }
    }
  }, [round, m.project, change]);
  /* 🎬 SIMONE: the one right-hand pane, except while Round fills that side. 🗺 MINIMAP (J, 3 Dec: "my markup shouldnt hid
     the behaviour pane"): Mark up opens beside it instead, and takes the statuses set there with the markup. */
  const paneOn = ctrl && !desk;
  /* 🦀 RIGSCROLL (J, 3 Dec: "while im in rigging mode i shouldnt be able to ping this ... I only really want to see the rigging settings"). */
  const [rigOn, setRigOn] = React.useState(false);
  const [statusLine, setStatusLine] = React.useState("");
  /* 🌊 SIMVIEW2 step 0: the sandbox this model heads (its guests live in its world), and its behaviour panes. */
  const sbView = useSandbox((x) => x.view), sbGuests = useSandbox((x) => x.guests), sbSel = useSandbox((x) => x.selected), sbRev = useSandbox((x) => x.rev);
  /* 💾 SCENEFILE (J: "my megaladon from another interface is bleeding into my sandbox"): the view in control holds its
     own scene; another view (another interface) starts with only its own model. */
  React.useEffect(() => { if (ctrl && m.url) useSandbox.getState().bind(m.id, m.url, m.name); }, [ctrl, m.id, m.url, m.name]);
  const inSandbox = ctrl && !!m.url && sbView === m.id;
  /* 🌎 ONEVIEW: the one actor J is on in this view (main or a guest, items too): what the rail rates and Close closes. */
  const oneActor = useOneFocus((x) => (x.view === m.id ? x.actor : "main"));
  const focusId = inSandbox && sbGuests.some((g) => g.id === oneActor) ? oneActor : "main";
  const focusName = focusId === "main" ? m.name : sbGuests.find((g) => g.id === focusId)?.name ?? m.name;
  /* 🧭 C96-MENU-03 (J's screenshot: Models here open over the view, under the round's rail): it starts folded each time the
     sandbox opens, one press away (+ Add on the console line, or its icon). Only the panel folds: the model in view, the
     camera and every unsent rating stay as they were. */
  React.useEffect(() => {
    if (!inSandbox) return;
    const p = usePanels.getState(); p.load();
    if (p.open.length !== foldOnEntry(p.open).length) p.close("models");
  }, [inSandbox]);
  /* 🏷 ICONS3: the console is one thin line along the bottom (J scored it 9, round sandface2-console-1 D); the other looks are gone. */
  const look = CONSOLE_LOOK;
  /* 🧭 SANDUI: the Interfaces list stands where the map is: the map steps aside while it is open */
  const sandLauncher = useSandUi((s) => s.launcher);
  /* 🧱 SANDROUNDS: a round out has the cards where the map is */
  /* 🔫 GUNHAND: key 2 in Play froze the view but never opened this pane, so Select was off and nothing in his hand could be picked */
  const marksModel = useMarkup((s) => s.on && s.mode === "model");
  React.useEffect(() => { if (marksModel && ctrl && inSandbox) { setDesk(false); setPanel(true); } }, [marksModel, ctrl, inSandbox]);
  const roundOut = useSandRounds((s) => !!s.open), treeOut = useTree((s) => !!s.tree);
  /* 🎯 SANDSELECT: in the sandbox Mark models opens on Select; on a lone model, on Draw (Select one press away). */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useEffect(() => { if (panel) setSelMode(inSandbox ? "select" : "draw"); }, [panel]);
  const iconsOn = useLayout() === "icons", wideOn = usePanels((s) => !!s.wide);
  // A closed icon panel has no column. Keep Charge and the rating rail at the edge.
  const hasPanel = usePanels((s) => s.open.length > 0);
  const reservePane = paneOn && (!inSandbox || !iconsOn || hasPanel || wideOn);
  /* 🧱 SANDFIX2 (J, 7 Dec: "remove these horizontal red lines why are they here"): Blender's red and green axis lines under a lone
     model are a guide; in the sandbox the world is the floor, and the red X axis ran across it as a long horizontal line. */
  React.useEffect(() => { live.get(m.id)?.stage.setFloor(focused && !inSandbox && backdrop !== "void"); }, [m.id, focused, bg, session, inSandbox, backdrop]);
  /* ↶ W23 UNDO: Ctrl+Z (Cmd+Z) in the model in view takes back the newest customization (scale, part, backdrop). The
     mark-up's own undo wins while marking; with nothing of ours to undo the key goes on to the board. */
  React.useEffect(() => {
    if (!ctrl) return;
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (!isUndoKey(e, !!t?.closest?.("input, textarea, select, [contenteditable=true], [contenteditable='']")) || !customizeUndo.size || useMarkup.getState().on) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const label = customizeUndo.undo();
      if (label) setSaid(`Undone: ${label}`);
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [ctrl]);
  /* ✏️ MARKCREATE (J, 8 Dec 02:03: "pressing mark the builder closes my mark models pane which is what im trying to edit, it should
     never affect the workspace"): the Builder's Mark up lies over the screen as it is; the Mark models pane stays open under it, to be
     marked like any other part. When the Builder's Mark up ends with the pane still open, the pane's own Mark up takes up again. */
  const markingBuilder = useMarkup((s) => s.on && s.mode === "builder");
  const wasBuilder = React.useRef(false);
  React.useEffect(() => {
    if (wasBuilder.current && !markingBuilder && panel && !useMarkup.getState().on) openMarkup("model");
    wasBuilder.current = markingBuilder;
  }, [markingBuilder, panel]);
  /* 💾 A scene opened here whose first model is another file: swap the main actor IN-PLACE on the live stage so removing a mob never reloads the whole sandbox. */
  const sbMain = useSandbox((x) => x.main);
  React.useEffect(() => {
    const main = useSandbox.getState().main;
    if (!inSandbox || !main || !m.url || sameFile(main, m.url)) return;
    /* A pick that is already loading here set both at once: only a change from outside (a scene opened, a mob closed) loads. */
    const now = useFloatModels.getState().models.find((x) => x.id === m.id)?.url;
    if (now && sameFile(main, now)) return;
    change({ name: sceneFileName(main), url: main, project: m.project, ext: "glb" });
  }, [inSandbox, sbMain, m.url, m.id, m.project, change]);
  /* 💾 The scene's picks go on the stage when it is bound or opened; J's changes on the stage come back into the scene. */
  React.useEffect(() => {
    const st = getStage();
    if (!inSandbox || !session || !st) return;
    const p = useSandbox.getState().picks;
    st.setPicks({ senses: p.senses, tune: p.tune, shake: p.shake });
    st.onPicks = (p) => useSandbox.getState().capture(p);
    return () => { if (st.onPicks) st.onPicks = undefined; };
  }, [inSandbox, session, sbRev, getStage]);
  /* 📏 SIZECHART: a size changed on the chart is worn at once here; a pair he asked for stands side by side */
  useChartLive(getStage, inSandbox && session ? m.url : undefined);
  const guestKey = inSandbox ? JSON.stringify(sbGuests) : "[]";
  React.useEffect(() => {
    const st = getStage();
    if (!st || !session) return;
    const list = (JSON.parse(guestKey) as { id: string; name: string; url: string }[]).map((g) => {
      const w = simFor(g.url)?.world;
      return { ...g, floor: w ? w.floor : true, y: w && !w.floor ? w.anchor[1] : 0, water: !!w?.water };
    });
    void st.setGuests(list).then((bad) => { if (bad.length) setSaid(`Not in the sandbox: ${bad.join("; ")}`); });
  }, [guestKey, session, getStage]);
  React.useEffect(() => { if (inSandbox && session) getStage()?.lookAtMember(sbSel); }, [inSandbox, sbSel, session, getStage]);
  const sandbox: Sandbox | undefined = ctrl && m.url ? {
    /* 🔨 ANVIL: the items are the anvil's (right-click it), not creatures of the sandbox */
    /* 🌎 ONEVIEW (J: "which i cant close one or the other"): an item in the world is listed too, so it can be picked and closed. */
    members: [{ id: "main", name: m.name, url: m.url }, ...(inSandbox ? sbGuests : [])],
    selected: inSandbox ? focusId : "main",
    select: (id) => { if (!focusActor(id)) useSandbox.getState().select(id); },
    add: (src) => { useSandbox.getState().add(src); },
    swap: (id, src) => useSandbox.getState().swap(id, src),
    /* 💾 SCENEFILE (J: "make every model deletable including the main first one"): the first one out, the next one
       leads the sandbox (the view steps to it); the last one out closes the view. */
    remove: (id) => {
      const sb = useSandbox.getState();
      if (id !== "main") { sb.remove(id); return; }
      if (inSandbox && closeActor("main")) return;
      removeFloating(m.id);
    },
    guest: (id) => getStage()?.guest(id) ?? null,
    scene: (id, s, part) => { getStage()?.doScene(id, s, part); },
    /* 💾 SCENEFILE: where each creature stands now, the camera and the place, into the scene before a Save or a Send. */
    snap: () => {
      const st = getStage();
      if (!st || !inSandbox) return;
      const w = st.worldState();
      const v3 = (a: readonly number[] | null | undefined) => (a && a.length >= 3 ? [a[0]!, a[1]!, a[2]!] as [number, number, number] : null);
      useSandbox.getState().capture({
        place: st.placeNow(),
        camera: w && v3(w.camera) && v3(w.look) ? { at: v3(w.camera)!, look: v3(w.look)! } : null,
        creatures: [{ id: "main", at: v3(st.whereIs("main")), size: st.sizeNow() }, ...st.guestsState().map((g) => ({ id: g.id, at: v3(g.at), heading: g.heading, size: g.size }))],
      });
    },
  } : undefined;
  /* 🦶 GROUNDUP (J: "force the crab to do one of the questions or spawn in a model starting with the animation i clicked
     on"): a question's Spawn / Do it. The model view holding the sandbox takes it first (another waits a moment): the
     model already here does the clip, another one is added starting on it. */
  const spawnAt = useSpawn((x) => x.ask?.at ?? 0);
  React.useEffect(() => { if (inSandbox && m.url) useSpawn.setState({ here: [m.url, ...sbGuests.map((g) => g.url)] }); }, [inSandbox, sbGuests, m.url]);
  React.useEffect(() => {
    if (!spawnAt || !ctrl || !m.url) return;
    let t = 0, tries = 0;
    const go = () => {
      const a = useSpawn.getState().ask;
      if (!a || a.at !== spawnAt) return;
      const st = getStage();
      if (sameFile(a.url, m.url!)) {
        /* the take just opened for it: wait for its world before the clip */
        if (!st?.worldState() && tries++ < 60) { t = window.setTimeout(go, 500); return; }
        if (takeSpawn(spawnAt)) st?.startWith("main", a.clip);
        return;
      }
      if (!takeSpawn(spawnAt)) return;
      if (useSandbox.getState().view !== m.id) useSandbox.getState().bind(m.id, m.url!, m.name);
      const had = useSandbox.getState().guests.find((g) => sameFile(g.url, a.url));
      if (had) { useSandbox.getState().select(had.id); st?.startWith(had.id, a.clip); return; }
      const id = useSandbox.getState().add({ name: a.name, url: a.url });
      if (id) st?.startWith(id, a.clip);
    };
    t = window.setTimeout(go, inSandbox ? 0 : 250);
    return () => window.clearTimeout(t);
  }, [spawnAt, ctrl, inSandbox, m.url, getStage]);
  const gallery = useGalleryRating(inSandbox && paneOn && !rigOn && !panel && !marksModel && !!session, boxSize);
  /* J (0g: "click on the sandbox on the floor and it will travel to it"): a click on a model selects its pane; a click on
     the ground sends the selected one there. */
  const sandboxClick = (e: React.PointerEvent, d: { x: number; y: number } | null) => {
    if (!paneOn || rigOn || !d || e.button !== 0 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) return;
    const st = getStage();
    if (st && e.target === st.renderer.domElement && pressRound(st, e.clientX, e.clientY)) return;
    if (st && e.target === st.renderer.domElement && pressTree(st, e.clientX, e.clientY)) return;
    /* 🔨 ANVIL: a press on the anvil lifts its item for a look; while it is up the ground takes no pings. */
    if (st && e.target === st.renderer.domElement && pressAnvil(st, e.clientX, e.clientY)) return;
    if (st && e.target === st.renderer.domElement && gallery.press(st, e.clientX, e.clientY)) return;
    const hit = st?.who(e.clientX, e.clientY);
    if (!st || !hit) return;
    /* 🌊 SIMVIEW3 (J, 03:28: "if i click on something while on its pane it should attack and try to kill it"): a click on
       another creature sends the one whose pane is open at it; Shift-click (or its picture in the strip) opens its pane. */
    if ("id" in hit) {
      const me = inSandbox ? sbSel : "main";
      /* 🌎 ONEVIEW: a press on one in the world puts the one focus on it, even when the sandbox had it selected already. */
      if (e.shiftKey || hit.id === me || focusId !== me) { if (inSandbox || hit.id === "main") { if (!focusActor(hit.id)) useSandbox.getState().select(hit.id); } return; }
      if (st.attack(me, hit.id)) setSaid(`${nameOf(me)} goes for ${nameOf(hit.id)}`);
      return;
    }
    /* 🦅 PLAYIN: only place a go-to beacon on Alt+Click in orbit mode — never on plain clicks in Play/Fly or with items/scenery! */
    if (!e.altKey || st.flyer?.on || st.mainIsItem() || st.mainIsScenery() || st.anvil?.state === "up") return;
    st.ping(inSandbox ? sbSel : "main", hit.ground[0], hit.ground[1]);
  };
  const nameOf = (id: string) => (id === "main" ? m.name : sbGuests.find((g) => g.id === id)?.name ?? id);
  const zombiesOn = useZombies((s) => s.on);
  const [asks, setAsks] = React.useState(false);
  const askCount = useAsks((x) => x.chips.reduce((n, c) => n + c.ids.length, 0));
  React.useEffect(() => {
    if (!ctrl || at < 0 || cycle.length < 2) return;
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "TEXTAREA" || t.tagName === "INPUT" || t.isContentEditable)) return;
      if ((e.key !== "ArrowLeft" && e.key !== "ArrowRight") || e.altKey) return;
      e.preventDefault();
      step(e.key === "ArrowRight" ? 1 : -1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [ctrl, at, cycle.length, step]);

  const drag = React.useRef<{ kind: "move" | "size"; px: number; py: number; from: Box } | null>(null);
  const start = (kind: "move" | "size") => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    selectFloating(m.id);
    drag.current = { kind, px: e.clientX, py: e.clientY, from: { x: m.x, y: m.y, w: m.w, h: m.h } };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.px) / zoom, dy = (e.clientY - d.py) / zoom;
    moveFloating(m.id, d.kind === "move" ? { x: Math.round(d.from.x + dx), y: Math.round(d.from.y + dy) } : { w: Math.max(MIN, Math.round(d.from.w + dx)), h: Math.max(MIN, Math.round(d.from.h + dy)) });
  };
  const end = () => { if (drag.current) { drag.current = null; settleFloating(); } };
  const shown = (hover || selected) && !focused;
  const [drawerOpen, setDrawerOpen] = useRatingBox("rating");
  const openVersion = React.useCallback((v: Version) => {
    change({ name: v.name, url: v.url, project: m.project, ext: "glb" });
  }, [m.project, change]);
  /* Focused, it fills the stage and stays put: no head to move it, no corner to size it. */
  const box: React.CSSProperties = focused
    ? { left: 0, top: 0, width: "100%", height: "100%", transition: "width .18s ease", zIndex: 1, cursor: "grab", background: backdrop === "void" ? VOID_FILL : bgFill(bg) ?? undefined }
    : { left: m.x * zoom, top: m.y * zoom, width: m.w * zoom, height: m.h * zoom, zIndex: selected ? 31 : 30, outline: shown ? "1px solid rgba(160,140,255,.45)" : "none", borderRadius: 6, cursor: "grab" };

  return (
    <>
    <div
      ref={wrap}
      data-float-model={m.id}
      data-float-take={m.take}
      data-float-set={m.set}
      data-float-focused={focused ? "" : undefined}
      data-own-board="floating-model"
      role="img"
      aria-label={`${m.name}, a model floating on the board${m.takes > 1 ? `, take ${m.take} of ${m.takes}` : ""}. Drag to turn it.`}
      className="pointer-events-auto absolute"
      style={{ ...box, touchAction: "none", ["--pane-right" as string]: `${reservePane ? paneWidth + 16 : 8}px` }}
      /* Its own board: a press here turns the model and never starts a drag on the board under it. */
      onPointerDown={(e) => { e.stopPropagation(); selectFloating(m.id); downAt.current = { x: e.clientX, y: e.clientY }; if (e.button === 2) rightAt.current = { x: e.clientX, y: e.clientY }; }}
      onPointerUp={(e) => { e.stopPropagation(); const d = downAt.current; pickPart(e); sandboxClick(e, d); }}
      /* ✏️ MARKUP3 (J, 8 Dec 20:01: "cant open this menu over the sandbox, this is a re occuring issue"): a right-drag
         moves the model and opens nothing; a right-click that stayed put opens the one menu, as everywhere else. */
      onContextMenu={(e) => { e.preventDefault(); if (!stayedPut(rightAt.current, e)) e.stopPropagation(); }}
      onDragOver={(e) => e.stopPropagation()}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      /* 🏮 MODELBOARD 2 (J: "remove the drag turns instructions line"): the help shows on hover only. */
      data-take-side={side ? "" : undefined}
      title={side ? undefined : focused ? "Drag turns · Shift-drag, right or middle drag moves · wheel zooms" : undefined}
    >
      <div ref={host} data-float-canvas="" className="h-full w-full" />
      <AttachmentLabels getStage={getStage} host={wrap} />
      {gallery.card}
      {/* 🎬 SIMONE (J: "too many views we need to merge"): ONE right-hand pane for every model in view: picker, source, verdict, controls, behaviour. */}
      {paneOn && rigOn ? <RigPane name={m.name} gun={heldKind(m.name, m.url ?? "") === "gun"} /> : null /* 🖼 SANDFRAME: its "Back to the world" gives the World pane back */}
      {paneOn && !rigOn ? <BehaviourPane name={m.name} stage={getStage} onStep={stepRound} animals={m.url && simFor(m.url) ? [{ sim: simFor(m.url)!, stage: getStage }] : []} swap={m.url && (simFor(m.url) || /^creatures\//i.test(pathOf(m.url))) ? { url: m.url, to: (src) => { if (inSandbox) useSandbox.getState().setMain(src.url); stepModel(m.id, { ...src, project: m.project }, pageNow()); } } : undefined} sandbox={sandbox} /> : null}
      {/* 🗺 MINIMAP (J, 3 Dec): who rules the area, in the sandbox's corner; it also keeps the faint status rims on the models. */}
      {/* 🧰 SANDPANELS: right of the panel icons, and out of the way while a big tool is pulled over the sandbox */}
      {inSandbox && session && sandbox && !(iconsOn && wideOn) && !sandLauncher && !roundOut && !treeOut && !rigOn /* 🖼 SANDFRAME: Rig's bone list has that corner */ ? <Minimap stage={getStage} urls={Object.fromEntries(sandbox.members.map((x) => [x.id, x.url]))} onPick={sandbox.select} style={{ top: 40, left: iconsOn && paneOn ? 50 : 8 }} side={mapSide(boxSize, paneOn)} /> : null}
      {/* 🗂 RATEDRAWER: what is new on this take, a box each beside the model; a press lights it on the model. */}
      {ctrl && m.url && focusId === "main" ? <ChangeBoxes name={m.name} stage={getStage} left={iconsOn && paneOn ? 54 : 8} top={inSandbox && session && sandbox ? 40 + mapSide(boxSize, paneOn) + 12 : 44} /> : null}
      {side ? (
        /* 🎥 TAKEVIEW (J: "you have to swap to use the controls there"): a press brings this take to the centre. */
        <button type="button" data-take-to-centre={m.id} aria-label={`Bring ${m.name} to the front`} title={`${m.name}: press to bring it to the front (Alt + ← / → turns the ring)`}
          className="absolute inset-0 flex items-end justify-center pb-3" style={{ background: "transparent", border: 0, cursor: "pointer", zIndex: 3 }}
          onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); bringToCentre(useFloatModels.getState().columns.findIndex((c) => c.kind === "model" && c.id === m.id)); }}>
        </button>
      ) : null}
      {/* ✏ MARKPROMPT: each mark's words in the scene beside its ink; its key is the view (and frame) it was drawn at. */}
      {session && !side ? <MarkWords3d session={session} spots={marks.words} width={marks.width} height={boxSize.h} /> : null}
      {/* 🖍 MARKNOTES (J, 13 Dec: "how am i supposed to send this just close markup?"): shut with notes waiting, it says they are kept and keeps Send in sight. */}
      {ctrl && session && !panel ? <NotesWaiting session={session} onOpen={() => { setPanel(true); openMarkup("model"); }} /> : null}
      {/* 🪟 WORKSPACE5: a far take has no keys of its own (TAKEVIEW part 2's pause went): it sleeps until it is in front. */}
      {marks.away.map((a) => (
        <React.Fragment key={a.stroke}>
          <button
            type="button"
            data-float-back={a.stroke}
            aria-label="Back to the view this mark was drawn from"
            title="Back to the view it was drawn from"
            className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ left: a.x, top: a.y, background: a.color, boxShadow: `0 0 0 2px rgba(10,6,20,.7), 0 0 8px ${a.color}` }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); live.get(m.id)?.mark.backTo(a.stroke); }}
          />
          {/* 🎯 MARKVIEW: each view J added to this mark (press = go there), then the key that adds the view he is on. */}
          {Array.from({ length: a.views }, (_, i) => (
            <button
              key={i}
              type="button"
              data-float-view={`${a.stroke}:${i}`}
              aria-label={`Go to view ${i + 2} of this mark`}
              title={`View ${i + 2}: go there`}
              className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{ left: a.x + 14 * (i + 1), top: a.y, background: "transparent", border: `2px solid ${a.color}`, boxShadow: "0 0 0 1px rgba(10,6,20,.7)" }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); live.get(m.id)?.mark.goView(a.stroke, i); }}
            />
          ))}
          {a.views < 6 ? (
            <button
              type="button"
              data-float-addview={a.stroke}
              aria-label="Add this view to the mark"
              title="Add this view: the mark keeps the angle you see it from now"
              className="tactile absolute flex size-3.5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[10px] font-bold leading-none"
              style={{ left: a.x + 14 * (a.views + 1), top: a.y, background: "rgba(10,6,20,.8)", color: a.color, border: `1px solid ${a.color}` }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); live.get(m.id)?.mark.addView(a.stroke); }}
            >+</button>
          ) : null}
        </React.Fragment>
      ))}
      {said ? <p className="absolute inset-x-2 bottom-2 text-center text-[11px] text-white/70">{said}</p> : null}
      {/* ✒️ PENPHONE: the paired phone's pen and fingers, on the view in control */}
      <PhoneHand on={ctrl && !!session} stage={getStage} mark={session} model={m.name} />
      <SelectTool on={ctrl && !!session && panel && selMode === "select"} stage={getStage} mark={session} wrap={wrap} model={m.name} />
      {/* 🧭 SANDUI: the sandbox's right-click menu, its pop-up interfaces, placed buttons and new models coming in */}
      {ctrl && inSandbox && session ? <style>{ROUNDS_OVER_BADGES_CSS + ROUND_HIDES_BADGES_CSS}</style> : null}
      {ctrl && inSandbox && session ? <SandUi stage={getStage} wrap={wrap} model={m.name} mainUrl={m.url!} right={paneOn ? paneWidth + 16 : 8} /> : null}
      {ctrl && inSandbox && session ? <AnvilUi stage={getStage} wrap={wrap} model={m.name} mark={session} marks={marks.count} marking={panel} onMark={() => { setDesk(false); setPanel(true); openMarkup("model"); }} folder={cycle} right={paneOn ? paneWidth + 16 : 8} /> : null}
      {/* 🧱 SANDROUNDS: the round over the anvil, its cards, and the person who lives here */}
      {ctrl && inSandbox && session ? <TreeUi stage={getStage} wrap={wrap} right={paneOn ? paneWidth + 24 : 8} left={iconsOn && paneOn ? 54 : 8} /> : null}
      {ctrl && inSandbox && session && !treeOut && !sandLauncher && !rigOn && !(iconsOn && wideOn) ? <RoundUi stage={getStage} wrap={wrap} mark={session} mainUrl={m.url!} marking={panel} marks={marks.count} right={paneOn ? paneWidth + 24 : 8} left={(iconsOn && paneOn) || zombiesOn ? 54 : 8} /> : null}
      {/* 🧟 ZOMBIESAND: the Zombies mode's HUD (round, points, health, the 1911) and its big round words */}
      {ctrl && inSandbox && session ? <ZombiesHud stage={getStage} /> : null}
      {ctrl && marks.count ? (
        <div data-float-focus-head="" className="absolute" style={{ top: 38, right: paneOn ? paneWidth + 16 : 8 }} onPointerDown={(e) => e.stopPropagation()}>
          <AdhereChips value={marks.adhere} set={(v) => live.get(m.id)?.mark.setAdhere(v)} />
        </div>
      ) : null}
      {ctrl ? (
        /* 🌌 W23 VOID: Void (nothing round it) or Sandbox (its ground, its anvil, its creature world), one press each. */
        <div data-model-backdrop={backdrop} role="radiogroup" aria-label="Backdrop" className="absolute top-2 flex items-center gap-0.5 rounded-full p-0.5"
          style={{ right: 8 + STAGE_BGS.length * 20 + 24, background: "rgba(10,6,20,.7)", border: "1px solid rgba(255,255,255,.18)", zIndex: 4 }} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
          {(["void", "sandbox"] as const).map((b) => (
            <button key={b} type="button" role="radio" aria-checked={backdrop === b} data-model-backdrop-key={b}
              title={b === "void" ? "Void: the model alone in empty space (Ctrl+Z to undo)" : "Sandbox: the model on the ground of a world (Ctrl+Z to undo)"}
              className="tactile rounded-full px-2 text-[11px] font-semibold leading-5" onClick={() => changeBackdrop(b)}
              style={{ color: "#fff", background: backdrop === b ? "rgba(127,232,255,.28)" : "transparent", border: backdrop === b ? "1px solid rgba(127,232,255,.6)" : "1px solid transparent" }}>
              {b === "void" ? "Void" : "Sandbox"}
            </button>
          ))}
        </div>
      ) : null}
      {ctrl && backdrop !== "void" ? (
        /* 🏮 MODELBOARD 2 (J: "give me the option in the top right of the workspace to change the nebula background"): one swatch each, remembered. */
        <div data-model-bg-picker={bg} role="radiogroup" aria-label="Background" className="absolute right-2 top-2 flex items-center gap-1 rounded-full px-1.5 py-1"
          style={{ background: "rgba(10,6,20,.7)", border: "1px solid rgba(255,255,255,.18)", zIndex: 4 }} onPointerDown={(e) => e.stopPropagation()}>
          {STAGE_BGS.map((b) => (
            <button key={b.id} type="button" role="radio" aria-checked={bg === b.id} data-model-bg={b.id} aria-label={b.label} title={b.label}
              className="tactile rounded-full" onClick={() => setStageBg(b.id)}
              style={{ width: 16, height: 16, background: b.fill ?? "radial-gradient(circle at 35% 35%, #8a4bd6, #2a1145 70%)", border: bg === b.id ? "2px solid #fff" : "1px solid rgba(255,255,255,.35)", boxShadow: bg === b.id ? "0 0 6px rgba(255,255,255,.6)" : undefined }} />
          ))}
        </div>
      ) : null}
      {ctrl ? (
        /* 🏮 MODELBOARD 2 (J: "put the mark up buttons, 236 model cycler in the bottom in a slim format with the play button being much smaller"): one slim bar. */
        <div data-model-board-foot="" data-model-bar="" data-markup-pass="" data-console-look={look} className="absolute bottom-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-2 py-[5px]"
          style={{ ...consolePlace(desk ? 324 : reservePane ? paneWidth + 16 : 0), ["--mark-right" as string]: `${paneOn ? paneWidth + 16 : 12}px`, minHeight: 30, background: "rgba(10,6,20,.84)", border: `1px solid ${askTone ?? "rgba(255,255,255,.18)"}`, boxShadow: askTone ? `0 0 10px ${askTone}55` : undefined, zIndex: 4, fontFamily: "Inter, system-ui, sans-serif" }}
          onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
          <style>{CONSOLE_CSS}</style>
          {/* 🪟 SANDFACE2: the near-empty "+ Add" strip, folded into the line look: it opens Models here, the one way in. */}
          {inSandbox ? (
            <button type="button" data-console-add="" title="Add a model: opens Models here" className="tactile inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-semibold"
              style={{ height: 24, color: "#fff", background: "rgba(127,232,255,.16)", border: "1px solid rgba(127,232,255,.5)" }} onClick={() => window.dispatchEvent(new Event("polio:models-here"))}><Plus className="size-3.5" />Add</button>
          ) : null}
          {/* 📡 FEEDIN 5 (J: "integrate it into the centre console … a singular line"): the take's source, one line above the controls; ‹ › step the round. */}
          {session && !inSandbox ? (
            <button type="button" data-model-board-markup-open="" aria-pressed={panel} aria-label="Mark up for the modeller" title="Mark up: draw on the model, then send it to the coordinator"
              className="tactile inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-semibold" style={{ height: 24, color: "#fff", background: panel ? "rgba(255,59,107,.35)" : "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)" }}
              onClick={() => { if (panel) { setPanel(false); closeMarkup(); } else { setDesk(false); setPanel(true); openMarkup("model"); } }}><PenLine className="size-3.5" />Mark models</button>
          ) : null}
          {/* 🧭 SANDUI: the sandbox's interfaces in every panel layout (the icon column has it too in the icons layout) */}
          {session && inSandbox ? (
            <button type="button" data-sandui-foot-interfaces="" aria-pressed={sandLauncher} title="Interfaces: Builder pages that pop up over the sandbox (New mob, Questions …), and Place a button"
              className="tactile inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-semibold" style={{ height: 24, color: "#fff", background: sandLauncher ? "rgba(127,232,255,.3)" : "rgba(255,255,255,.08)", border: `1px solid ${sandLauncher ? "#7fe8ff" : "rgba(255,255,255,.2)"}` }}
              onClick={() => useSandUi.getState().setLauncher(!sandLauncher)}><AppWindow className="size-3.5" />Interfaces</button>
          ) : null}
          {/* 💎 LIGHTLAB: the light workshop of this sandbox */}
          {session && inSandbox ? <LightKey /> : null}
          {/* 🧟 ZOMBIESAND: rounds of zombies in this sandbox */}
          {session && inSandbox ? <ZombiesToggle /> : null}
          <button type="button" data-model-round-desk-open="" aria-pressed={desk && !panel} aria-label="Round: pick a part, recolour it, mix and submit" title="Round: press a part to pick it, recolour it, put it in your mix, submit the round"
            className="tactile inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-semibold" style={{ height: 24, color: "#fff", background: desk && !panel ? "rgba(79,240,143,.35)" : "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)" }}
            onClick={() => { if (desk && !panel) setDesk(false); else { if (panel) { setPanel(false); closeMarkup(); } setDesk(true); } }}><Palette className="size-3.5" />Round</button>
          {/* 🔁 PREVIEW CYCLE: the gun showcase J orders himself */}
          {session ? <PreviewCycleControl getStage={getStage} host={wrap} gun={!!m.url && itemKind(m.name, m.url) === "gun"} /> : null}
          <button type="button" data-model-record={rec ? "on" : "off"} aria-pressed={rec} aria-label={rec ? "Stop recording" : "Record"} title={rec ? "Stop: the recording goes into your terminal" : "Record your moves, their speed, your strokes and stills"}
            className="tactile inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-semibold" style={{ height: 24, color: "#fff", background: rec ? "rgba(255,59,59,.4)" : "rgba(255,255,255,.08)", border: rec ? "1px solid #ff4d4d" : "1px solid rgba(255,255,255,.2)" }}
            onClick={() => (rec ? void stopRec() : startRecording({ id: m.id, name: m.name, project: m.project?.name, ext: m.ext }, getStage))}>
            {rec ? <Square className="size-3" fill="#ff4d4d" stroke="#ff4d4d" /> : <Circle className="size-3" fill="#ff4d4d" stroke="#ff4d4d" />}{rec ? "Stop" : "Rec"}
          </button>
          {rec ? (
            <button type="button" data-model-record-still="" aria-label="Keep this view as a still" title="Keep this view as a still"
              className="tactile inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 text-[11.5px]" style={{ height: 24, color: "#fff", background: "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)" }}
              onClick={() => noteStill(m.id)}><Camera className="size-3.5" />{recState.stills || ""}</button>
          ) : null}
          {at >= 0 && cycle.length > 1 ? (
            <div data-model-cycle={at} data-count={cycle.length} role="group" aria-label="Step through the folder's models" className="flex min-w-0 shrink items-center gap-1">
              <button type="button" data-model-cycle-step="-1" aria-label="The model before (←)" title="The model before (←)" className="tactile inline-flex size-6 shrink-0 items-center justify-center rounded text-white hover:bg-white/10" onClick={() => step(-1)}><ChevronLeft className="size-4" /></button>
              <b data-model-cycle-name="" className="min-w-0 max-w-[180px] truncate text-[12px] font-extrabold text-white">{cycle[at]!.name}</b>
              <span className="shrink-0 text-[11px] text-[#a9b6c8]">{at + 1} of {cycle.length}</span>
              <button type="button" data-model-cycle-step="1" aria-label="The next model (→)" title="The next model (→)" className="tactile inline-flex size-6 shrink-0 items-center justify-center rounded text-white hover:bg-white/10" onClick={() => step(1)}><ChevronRight className="size-4" /></button>
            </div>
          ) : null}
          {inSandbox ? <FrameMeter stage={getStage} /> : null}
          <ViewBar stage={getStage} model={m.url ?? m.name} onRig={setRigOn} />
          <BlenderTools stage={getStage} />
          <TuneButton stage={getStage} id={m.id} />
          <PlayBar stage={getStage} slim style={{ flex: 1, minWidth: 230 }} onEvent={(k, f) => notePlay(m.id, k, f)} marks={session} />
          <ClipSounds stage={getStage} model={m.name} style={{ width: 22, height: 22 }} />
          {/* 💬 QHUB6: every chat's question one press away. 🎬 SIMONE (J: "too many views"): folded behind one button, opened on press. */}
          {askCount ? (
            <button type="button" data-model-questions-toggle={askCount} aria-expanded={asks} title={asks ? "Fold the chats' questions" : "Show the chats' questions"} onClick={() => setAsks(!asks)}
              className="tactile inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-semibold" style={{ height: 24, color: "#fff", background: asks ? "rgba(127,212,255,.25)" : "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)" }}>Questions {askCount}</button>
          ) : null}
          {asks ? <QuestionRow line style={{ flexBasis: "100%" }} /> : null}
          {session && inSandbox ? <ZombiesTune /> : null}
        </div>
      ) : null}
      {ctrl && session && panel ? (
        <aside data-model-board-markup="" data-markup-pass="" aria-label="Mark up for the modeller" className="absolute bottom-2 flex w-[300px] flex-col gap-2 overflow-y-auto rounded-lg p-3"
          style={{ top: 40, right: paneOn ? paneWidth + 16 : 8, ["--mark-right" as string]: `${paneOn ? paneWidth + 16 : 12}px`, background: "rgba(10,6,20,.9)", border: "1px solid rgba(255,255,255,.18)", color: "#f6f1ff", cursor: "default", zIndex: 3 }}
          onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
          <header className="flex items-center gap-2">
            <b className="flex-1 text-[13px]">Mark up for the modeller</b>
            <button type="button" data-model-board-markup-close="" aria-label="Close the mark-up panel" title="Close (Esc): your notes are kept, not sent" className="rounded p-0.5 hover:bg-white/10" onClick={() => { setPanel(false); closeMarkup(); }}><X className="size-3.5" /></button>
          </header>
          <SelectChips mode={selMode} set={setSelMode} />
          <p data-sandselect-help="" className="m-0 text-[11.5px] text-white/60">{selMode === "select" ? "Point at anything: the smallest thing lights first. Scroll down for bigger, up for smaller; click to mark it. Then send." : "Draw with Mark up: the strokes land on the model. Then send them."}</p>
          {inSandbox ? <MarkStatuses stage={getStage} onLine={setStatusLine} /> : null}
          <Mark3dPanel session={session} note={withIterations(inSandbox && statusLine ? (note.trim() ? `${note.trim()}\n\n${statusLine}` : statusLine) : note, iters)} onSent={() => { setNote(""); notePics.clear(); setIters(0); }} shape={notePics.attach} />
          {/* ✏️ MARKUP3 (J, 8 Dec 17:37: "delete this box in the markup console it takes away from the other prompt box"): the mark's own prompt is the one box. */}
          <IterPick value={iters} set={setIters} where="markup" />
        </aside>
      ) : null}
      {(() => {
        const st = getStage();
        const heldGun = st?.holding?.kind === "gun" && st.holding.url ? st.holding : null;
        const tuneUrl = heldGun?.url ?? m.url;
        const tuneName = heldGun ? (heldGun.take || m.name) : m.name;
        return ctrl && tuning && tuneUrl && (!st?.flyer?.on || !!heldGun) && !panel && !desk
          ? <GunTune url={tuneUrl} name={tuneName} onClose={() => { setTuning(false); st?.mark(null); }}
              style={{ position: "absolute", right: 8, top: 48, zIndex: 6 }} />
          : null;
      })()}
      {ctrl && desk && !panel ? <RoundDesk stage={getStage} name={m.name} picked={part} onClose={() => setDesk(false)} /> : null}
      {focused ? null : <>
      <div
        data-float-model-head=""
        className="absolute left-0 right-0 flex h-5 cursor-grab items-center gap-1 px-1.5 text-[11px] text-white/75 active:cursor-grabbing"
        style={{ top: -22, opacity: shown ? 1 : 0, transition: "opacity .15s", touchAction: "none" }}
        title="Drag to move it"
        onPointerDown={start("move")}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <GripHorizontal className="size-3.5 opacity-70" />
        <span className="truncate" title={m.name}>{an94Name(m.name, m.url) ?? m.name}</span>
        {marks.count ? <AdhereChips value={marks.adhere} set={(v) => live.get(m.id)?.mark.setAdhere(v)} /> : null}
        {m.takes > 1 ? <span data-float-take-code="" className="shrink-0 rounded px-1 text-[10px]" style={{ background: "rgba(160,140,255,.22)" }}>{m.take}/{m.takes}</span> : null}
        {/* 🧊 ONESANDBOX (J, 7 Dec: "I need one button deletes for these"): one press takes it off the board. */}
        <CloseMenu label="Take it off the board" onClose={() => removeFloating(m.id)} item={{ "data-float-remove": "" }} one />
      </div>
      <div
        data-float-model-size=""
        aria-label="Size the model"
        title="Drag to size it"
        className="absolute bottom-0 right-0 size-3.5 cursor-nwse-resize"
        style={{ opacity: shown ? 1 : 0, background: "linear-gradient(135deg, transparent 50%, rgba(200,190,255,.6) 50%)", touchAction: "none" }}
        onPointerDown={start("size")}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      />
      </>}
    </div>
    {ctrl && m.url ? (
      <RateCorner model={wrap} right={reservePane ? paneWidth + 16 : 8}>
        <RateDrawer key={m.id} name={focusName} viewId={m.id} open={drawerOpen} setOpen={setDrawerOpen} onVersion={openVersion} Toolbar={RatingToolbar} stage={getStage} />
      </RateCorner>
    ) : null}
    </>
  );
}

/** 🧹 C117: the rating keys' corner. It keeps under (or beside) the Rounds bar and Rig's tools: Restore Notes lay on both. */
function RateCorner({ model, right, children }: { model: React.RefObject<HTMLDivElement | null>; right: number; children: React.ReactNode }) {
  const me = React.useRef<HTMLDivElement>(null);
  const [at, setAt] = React.useState({ top: 44, right });
  React.useEffect(() => {
    const fit = () => {
      const host = me.current?.offsetParent?.getBoundingClientRect(), root = model.current;
      if (!host?.width || !root) return;
      /* Never the Charge pane: it stands under this corner (`--rate-corner-bottom`), so the two cannot chase each other. */
      const obstacles = drawnBoxes(root, "[data-sandrounds-bar],[data-sandrounds-unhide],[data-rig-tools],[data-rig-empty],[data-ballistics],[data-model-backdrop],[data-model-bg-picker]");
      const toolbar = me.current?.querySelector("[data-highlight-target=rating]");
      const n = rateSpot(obstacles, host, Math.min(right, Math.max(8, host.width - 336)),
        toolbar?.getBoundingClientRect().width || 320, toolbar?.getBoundingClientRect().height || 40);
      setAt((o) => (o.top === n.top && o.right === n.right ? o : n));
      const kids = me.current ? drawnBoxes(me.current, RATE_CARDS) : [];
      const lowest = kids.length ? Math.max(...kids.map((b) => b.bottom)) : 0;
      if (lowest > host.top) root.style.setProperty("--rate-corner-bottom", `${Math.ceil(lowest - root.getBoundingClientRect().top + 8)}px`);
      else root.style.removeProperty("--rate-corner-bottom");
    };
    fit();
    const t = viewInterval(fit, 300);
    return () => { window.clearInterval(t); model.current?.style.removeProperty("--rate-corner-bottom"); };
  }, [model, right]);
  return (
    <div ref={me} data-rate-corner="" className="pointer-events-none absolute inset-x-0 bottom-14 z-10 flex flex-col items-end gap-2 px-2 [&>*:not([data-round-diff-overlay])]:w-full [&>*:not([data-round-diff-overlay])]:max-w-80"
      style={{ top: at.top, paddingRight: at.right }}>{children}</div>
  );
}

/**
 * 🔭 MODELFOCUS: where the focused models and pieces stand, side by side (`split/SplitStage.tsx`). The board's pane, above the console (`--console-h`, set by the
 * console), fixed: the board steps out of sight so the model sits alone on the nebula.
 */
/**
 * 🧊 ONESANDBOX (J, 8 Dec 02:05: "the map in the sandbox here should take up the", a loop round the top-left corner):
 * the map fills that corner: up to half the height under the head and a third of the width left of the pane.
 */
export function mapSide(box: { w: number; h: number }, paneOn: boolean): number {
  if (!box.w || !box.h) return 156;
  const tall = box.h * 0.5 - 60, wide = (box.w - (paneOn ? paneWidth + 16 : 0)) * 0.34;
  return Math.round(Math.max(156, Math.min(440, tall, wide)));
}

/** 🧱 SANDFIX2: the strip under the sandbox pane for the Builder's own Mark up (height in px; 0 when no sandbox is up). */
const STRIP_H = 30;
let stripReserve = 0;
function useFocusStage(on: boolean): { stage: HTMLDivElement | null; strip: HTMLDivElement | null } {
  const [stage, setStage] = React.useState<HTMLDivElement | null>(null);
  const [strip, setStrip] = React.useState<HTMLDivElement | null>(null);
  React.useEffect(() => {
    if (!on) return;
    const el = document.createElement("div");
    el.setAttribute("data-model-focus-stage", "");
    Object.assign(el.style, { position: "fixed", zIndex: "46", overflow: "hidden" });
    document.body.append(el);
    const bar = document.createElement("div");
    bar.setAttribute("data-model-builder-strip", "");
    Object.assign(bar.style, { position: "fixed", zIndex: "46", display: "none" });
    document.body.append(bar);
    const veil = document.createElement("style");
    veil.setAttribute("data-model-focus-veil", "");
    veil.textContent = "[data-studio-scroll]{visibility:hidden!important}";
    document.head.append(veil);
    /* 🚀 RENDERFIX: fitted when the pane or the window changes size (and twice a second for the console's height), not
       every frame: a box read each frame forced the page's layout 60 times a second under a playing model (~60 ms/s). */
    let was = "", watched: Element | null = null;
    const ro = new ResizeObserver(() => fit());
    const fit = () => {
      const pane = document.querySelector<HTMLElement>("[data-studio-scroll]");
      if (pane !== watched) { if (watched) ro.unobserve(watched); watched = pane; if (pane) ro.observe(pane); }
      const r = pane?.getBoundingClientRect() ?? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
      /* 🖼 SANDFRAME (🧫 SIMTEST bug 12: "a black strip 168 px tall under the sandbox"): the console's height is kept free only
         while the console is drawn; under the sandbox it is hidden, so the view (and the Mark the Builder strip under it) reach
         the window's bottom. */
      const con = document.querySelector<HTMLElement>("[data-control-console]");
      const drawn = !!con && (con.checkVisibility ? con.checkVisibility({ visibilityProperty: true, opacityProperty: true }) : getComputedStyle(con).visibility !== "hidden");
      const below = drawn ? parseFloat(getComputedStyle(pane ?? document.documentElement).getPropertyValue("--console-h")) || 0 : 0;
      const h = Math.max(80, Math.round(r.height - below)), res = stripReserve;
      const now = `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${h - res},${res}`;
      if (now !== was) {
        was = now;
        const [l, t, w, hh, rs] = now.split(",");
        Object.assign(el.style, { left: `${l}px`, top: `${t}px`, width: `${w}px`, height: `${hh}px` });
        Object.assign(bar.style, { left: `${l}px`, top: `${Number(t) + Number(hh)}px`, width: `${w}px`, height: `${rs}px`, display: Number(rs) ? "flex" : "none" });
      }
    };
    fit();
    const iv = viewInterval(fit, 500);
    window.addEventListener("resize", fit);
    setStage(el); setStrip(bar);
    return () => { window.clearInterval(iv); window.removeEventListener("resize", fit); ro.disconnect(); veil.remove(); el.remove(); bar.remove(); setStage(null); setStrip(null); };
  }, [on]);
  return { stage, strip };
}

/**
 * 🧱 SANDFIX2 (J, 7 Dec: "I NEED A SEPERATE MARKUP THAT LETS ME MARKUP MY BUILDER UI ... make it the console liner under this sandbox pane"):
 * the Builder's own Mark up, as a line under the sandbox pane. Its tool row (the same one the rest of the Builder uses) fills this
 * strip; what it sends is a `markup` of the Builder. Shift on the panel key marks the models and the world.
 */
function BuilderMarkStrip({ strip }: { strip: HTMLDivElement }) {
  return createPortal(
    <div data-builder-markup-strip="on" data-markup-pass="" className="flex w-full items-center bg-panel px-2">
      <div data-markup-dock="open" className="min-w-0 flex-1" style={{ minHeight: 24 }} />
    </div>,
    strip,
  );
}

// Resolve storage inside the adapter so disabling localStorage still leaves the controls usable.
const ratingStorage = {
  getItem: (key: string) => window.localStorage.getItem(key),
  setItem: (key: string, value: string) => window.localStorage.setItem(key, value),
};
/** ↶ W23 UNDO: the floating view's customization steps (scale, part, backdrop), newest last; Ctrl+Z takes one back. */
const customizeUndo = new UndoStack();
/** ✂️ W23 FRAGMENTS: a file's own top node names say nothing about a part. */
const ROOT_NAME = /^(scene|root|rootnode|auxscene|sketchfab_model|gltf_scene.*|.*\.(glb|gltf|fbx))$/i;
/** 🌌 W23 VOID: the void behind a place: near black, a faint glow where the model stands. */
const VOID_FILL = "radial-gradient(ellipse at 50% 45%, #15131d 0%, #07060b 62%, #030305 100%)";

function useRatingBox(box: RatingBox) {
  const [open, setOpen] = React.useState(() => boxOpen(ratingStorage, box));
  const change = React.useCallback((next: boolean) => {
    setOpen(next);
    saveBox(ratingStorage, box, next);
  }, [box]);
  return [open, change] as const;
}

function RatingToolbar({ stage, focus, open, onOpen, notesVisible, onNotes, models, partIds }: RatingToolbarProps) {
  const [showModels, setModels] = useRatingBox("models");
  const [customize, setCustomize] = useRatingBox("customize");
  const notes = notesAction(notesVisible);
  const model = focus.url || focus.name;
  return (
    <div data-highlight-target="rating" className="flex flex-col gap-2">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-1 rounded-xl border border-border bg-panel p-1.5 shadow-lg">
        {!open && <Button size="xs" data-rate-drawer-open="" onClick={onOpen}>Rate</Button>}
        {models && <Button size="xs" aria-expanded={showModels} variant={showModels ? "subtle" : "default"}
          onClick={() => setModels(!showModels)}>Models here</Button>}
        <Button size="xs" aria-expanded={customize} variant={customize ? "subtle" : "default"}
          onClick={() => setCustomize(!customize)}>Customize</Button>
        <Button size="xs" className="ml-auto rounded-full" data-rate-notes={notes.action} aria-expanded={notesVisible}
          onClick={onNotes}>{notes.label}</Button>
      </div>
      {showModels && models && <div className="max-h-[14vh] overflow-y-auto">{models}</div>}
      <Customize stage={stage} key={model + ":" + focus.id} model={model} focus={focus} partIds={partIds} enabled={customize} />
    </div>
  );
}

function Customize({ stage, model, focus, partIds, enabled }: Pick<RatingToolbarProps, "stage" | "focus" | "partIds"> & { model: string; enabled: boolean }) {
  const [scale, setScale] = React.useState(() => readScale(ratingStorage, model));
  const [part, setPart] = React.useState<string | null>(null);
  const { meshes, matched, ready } = useRatingModel(stage, focus, scale, enabled, part);
  /* ↶ W23 UNDO: the latest values, so a way back set down earlier still knows where it was. */
  const now = React.useRef({ scale, part });
  now.current = { scale, part };
  const alive = React.useRef(true);
  React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  if (!enabled) return null;
  /* ✂️ W23 FRAGMENTS: the card's parts, every mesh and the groups above it, and the finer pieces of each name. */
  const chips = fragmentParts([...partIds, ...meshes.flatMap(m => [...m.names.filter(n => n !== m.label && !ROOT_NAME.test(n)).reverse(), m.label])]);
  const parts = chips.map(c => c.id);
  const resize = (value: number) => {
    const was = now.current.scale;
    const next = saveScale(ratingStorage, model, value);
    if (next === was) return;
    customizeUndo.push(`scale:${model}`, `scale back to ${was.toFixed(2)}×`, () => { saveScale(ratingStorage, model, was); if (alive.current) setScale(was); }, true);
    setScale(next);
  };
  const pick = (id: string | null) => {
    const was = now.current.part, next = selectPart(parts, id);
    if (next === was) return;
    customizeUndo.push(`part:${model}`, was ? `picked ${was} again` : "all parts again", () => { if (alive.current) setPart(was); });
    setPart(next);
  };
  const chip = (c: { id: string; parent: string | null }) => <Button key={c.id} size="xs" className="max-w-full rounded-full"
    title={c.parent ? `${c.id} (a piece of ${c.parent})` : c.id} aria-pressed={part === c.id} variant={part === c.id ? "primary" : "default"}
    data-part-fragment={c.parent ? "" : undefined} style={c.parent ? { opacity: part === c.id ? 1 : 0.8, fontSize: "0.92em" } : undefined}
    onClick={() => pick(c.id)}><span className="truncate">{c.parent ? "· " : ""}{c.id}</span></Button>;
  return (
    <section aria-label="Customize" className="flex max-h-[30vh] flex-col gap-1 overflow-y-auto rounded-xl border border-border bg-panel p-2 text-plain text-fg shadow-lg">
      <div className="flex items-center gap-2">
        <b>Model Scale</b><output>{scale.toFixed(2)}&times;</output>
        <span className="truncate text-fg-muted" title={focus.name}>{focus.name}</span>
        <Button size="xs" variant="ghost" className="ml-auto" onClick={() => resize(1)}>Reset</Button>
      </div>
      <Slider aria-label="Model Scale" min={0.4} max={2.5} step={0.05} value={[scale]} onValueChange={([v]) => resize(v ?? 1)} />
      <div className="flex items-center gap-2">
        <Button size="xs" aria-pressed={!part} variant={!part ? "subtle" : "default"} onClick={() => pick(null)}>All parts</Button>
        <span role="status" className="truncate">{!ready ? "Waiting for model" : part && !matched ? "No matching mesh" : part || parts.length + " parts"}</span>
        <Button size="xs" variant="ghost" className="ml-auto" data-customize-undo="" title="Undo the last change here (Ctrl+Z)"
          onClick={() => { customizeUndo.undo(); }}>Undo</Button>
      </div>
      {chips.length > 80
        ? <VirtualList items={chips} className="h-24 shrink-0" estimateSize={26} getKey={c => c.id} renderItem={chip} />
        : <div className="flex max-h-24 shrink-0 flex-wrap gap-1 overflow-y-auto">{chips.map(chip)}</div>}
    </section>
  );
}

/**
 * One model's place. Its viewer is drawn into a box of its own that moves, whole, between the board and the focus
 * stage, so the canvas (and its marks) live on: nothing reloads when J singles a model out or puts it back.
 */
function Slot({ m, zoom, selected, focused, stage, side }: { m: FloatModel; zoom: number; selected: boolean; focused: boolean; stage: HTMLDivElement | null; side: boolean }) {
  const place = React.useRef<HTMLDivElement>(null);
  const [holder] = React.useState(() => (typeof document === "undefined" ? null : Object.assign(document.createElement("div"), { style: "display:contents" })));
  React.useLayoutEffect(() => {
    const to = focused && stage ? stage : place.current;
    if (holder && to && holder.parentElement !== to) to.append(holder);
  }, [focused, stage, holder]);
  React.useEffect(() => () => holder?.remove(), [holder]);
  return (
    <>
      <div ref={place} data-float-slot={m.id} style={{ display: "contents" }} />
      {holder ? createPortal(<FloatModelView m={m} zoom={zoom} selected={selected} focused={focused && !!stage} side={side && focused && !!stage} />, holder) : null}
    </>
  );
}

/** Every floating model, at the board's zoom. `page` is the page's box in board units (nothing lands over it). */
export function FloatModels({ zoom, page }: { zoom: number; page: Box }) {
  const models = useFloatModels((s) => s.models);
  const selected = useFloatModels((s) => s.selected);
  const columns = useFloatModels((s) => s.columns);
  const { stage, strip } = useFocusStage(columns.length > 0);
  /* 🧊 ONESANDBOX: the strip is up only while the sandbox's own model is still there (closing it takes it away). */
  const sandboxUp = useSandbox((s) => !!s.view && models.some((m) => m.id === s.view));
  const markingBuilder = useMarkup((s) => s.on && s.mode === "builder");
  React.useEffect(() => { stripReserve = sandboxUp && markingBuilder ? STRIP_H : 0; return () => { stripReserve = 0; }; }, [sandboxUp, markingBuilder]);
  /* Each model column's box, where its viewer is moved in. */
  const [hosts, setHosts] = React.useState<Record<string, HTMLDivElement>>({});
  const onHost = React.useCallback((id: string, el: HTMLDivElement | null) => {
    setHosts((h) => (el ? (h[id] === el ? h : { ...h, [id]: el }) : h[id] ? (({ [id]: _gone, ...rest }) => rest)(h) : h));
  }, []);
  const standing = new Set(columns.flatMap((c) => (c.kind === "model" ? [c.id] : [])));
  /* 🎥 TAKEVIEW: three takes or more: the centre one is live, the others show their climax. */
  /* 🪟 WORKSPACE5: any ring of three or more (pieces too): only the one in front has the controls. */
  const front = focusOf(columns);
  const sideIds = new Set(front < 0 ? [] : columns.flatMap((c, i) => (c.kind === "model" && i !== front ? [c.id] : [])));
  /* 🪟 WORKSPACE5 (⚡ CPANELPERF: keep it light): a take far back draws its still and then sleeps; one further round is
     not drawn at all (hidden, so its loop stops); the one in front wakes. */
  const ringKey = columns.map((c) => (c.kind === "model" ? c.id : "")).join("|");
  React.useEffect(() => {
    const cols = useFloatModels.getState().columns;
    const f = focusOf(cols);
    const ids = cols.map((c) => (c.kind === "model" ? c.id : ""));
    const t = window.setTimeout(() => ids.forEach((id, i) => {
      const st = id ? live.get(id)?.stage : null;
      if (!st) return;
      if (f < 0 || i === f) { st.rest(false); return; }
      st.rest(false); st.rest(true);
    }), 60);
    /* A take still loading when the ring turned is put to sleep once its view is there. */
    const late = viewInterval(() => ids.forEach((id, i) => {
      const st = id ? live.get(id)?.stage : null;
      if (!st || f < 0) return;
      if (i === f) { if (st.resting) st.rest(false); }
      else if (!st.resting) st.rest(true);
    }), 1000);
    return () => { window.clearTimeout(t); window.clearInterval(late); };
  }, [ringKey]);
  /* When the row goes, every take is awake again. */
  React.useEffect(() => () => { for (const m of useFloatModels.getState().models) live.get(m.id)?.stage.rest(false); }, []);
  const startedWild = React.useRef(false);
  const pageRef = React.useRef(page);
  pageRef.current = page;
  React.useEffect(() => {
    let cancelled = false, timer = 0;
    let ready = false;
    function begin(round: Round) {
      window.clearTimeout(timer);
      const sb = useSandbox.getState();
      const existing = useFloatModels.getState().models.find(m => m.id === (sb.view ?? readView()?.id));
      const name = round === "current" || round === "wounds" || round === "rounds" ? wildlife[2] : round;
      const model = (name: string) => ({ name, url: location.origin + "/range/" + name + ".glb", ext: "glb" as const });
      const first = model(name);
      const id = viewModel(existing ?? first, pageRef.current);
      if (!id) return;
      const deadline = Date.now() + 90000;
      let joined = false;
      const tick = () => {
        if (cancelled) return;
        const s = useSandbox.getState(), st = live.get(id)?.stage;
        if (s.view === id && st?.root) {
          if (round === "rounds") {
            const ui = useSandUi.getState();
            ui.load(); ui.open("chat-previews", null, { x: 34, y: 45, w: 580, h: 400 });
            return;
          }
          if (!joined) {
            joined = true;
            if (round === "wounds") s.compareTakes([model(name),model("mammoth_r3_t1")]);
            else if (round !== "current") s.compareTakes([first]);
            if (!st.world && !useSandbox.getState().guests.length)
              void st.setWorld({envUrl:"",water:false,anchor:[0,0,0],floor:true,person:[4,0,4],look:"_root"});
            timer = window.setTimeout(tick, 350);
            return;
          }
          const current = useSandbox.getState();
          // Finish placing the group before choosing a firing position. The first
          // placement frames the whole row and can move the camera by many blocks.
          if (round === "wounds" && Date.now() < deadline - 75000 &&
              current.guests.some(g=>/\/range\/(croc_r1_t1|mammoth_r3_t1)\.glb$/.test(g.url) && !st.guests.some(x=>x.id===g.id))) {
            timer = window.setTimeout(tick,160);
            return;
          }
          const target = round === "current" ? current.selected :
            current.guests.find(g => sameFile(g.url,first.url))?.id ?? "main";
          if (startWoundPlay(st,target)) return;
        }
        if (Date.now() < deadline) timer = window.setTimeout(tick, 160);
        else useSandUi.getState().open("chat-previews", null);
      };
      tick();
    }
    const run = () => { if (ready) { const round = takeRound(); if (round) begin(round); } };
    window.addEventListener("builder-round",run);
    const startup = loadFloating();
    void startup.then(() => {
      if (cancelled) return;
      ready = true;
      const round = takeRound() ?? new URLSearchParams(location.search).get("sandbox");
      if (round === "wounds" || round === "rounds" || round === "current" || wildlife.some(n=>n===round)) begin(round as Round);
    });
    return () => { cancelled = true; window.clearTimeout(timer); window.removeEventListener("builder-round",run); };
  }, []);
  React.useEffect(() => {
    /* 🧭 ONEBAR: a model pressed while the workspace was off screen (or an old /models address) opens here. */
    void loadFloating().then(() => {
      for (const { behind, ...src } of takePending()) { if (behind) quietly(() => viewModel(src, pageRef.current)); else viewModel(src, pageRef.current); }
      if (startedWild.current || new URLSearchParams(location.search).get("sandbox") !== "wild") return;
      startedWild.current = true;
      const models = ["spider_orb", "mammoth_r3_t1", "croc_r1_t1", "titanoboa_r1_t1", "crab2_spidercrab"]
        .map(name => ({ name, url: location.origin + "/range/" + name + ".glb" }));
      const first = models[0]!;
      useSandbox.getState().open(first.url, models.slice(1));
      viewModel({ ...first, ext: "glb" }, pageRef.current);
    });
    installHook(() => pageRef.current);
    readCameraWith((id) => live.get(id)?.stage.carryView() ?? null);
    pageNow = () => pageRef.current;
    return () => { delete (window as unknown as { __floatModels?: unknown }).__floatModels; };
  }, []);
  /* A press on the board itself lets go of the picked model. */
  React.useEffect(() => {
    const off = (e: PointerEvent) => { if (!(e.target as Element | null)?.closest?.("[data-float-model]")) { if (useFloatModels.getState().selected) selectFloating(null); } };
    window.addEventListener("pointerdown", off, true);
    return () => window.removeEventListener("pointerdown", off, true);
  }, []);
  /* 📁 CPFILES: a model dragged from the C-Panel's files lands where it is let go (a .blend comes as the .glb the Helper makes). */
  const anchor = React.useRef<HTMLDivElement>(null);
  const zoomRef = React.useRef(zoom);
  zoomRef.current = zoom;
  React.useEffect(() => {
    const ours = (e: DragEvent) => !!e.dataTransfer?.types.includes(MODEL_DRAG) && !!(e.target as Element | null)?.closest?.("[data-studio-scroll]");
    const over = (e: DragEvent) => { if (ours(e)) { e.preventDefault(); e.stopPropagation(); e.dataTransfer!.dropEffect = "copy"; } };
    const drop = (e: DragEvent) => {
      if (!ours(e)) return;
      e.preventDefault(); e.stopPropagation();
      let m: { name?: unknown; url?: unknown } = {};
      try { m = JSON.parse(e.dataTransfer!.getData(MODEL_DRAG)) as typeof m; } catch { return; }
      const o = anchor.current?.getBoundingClientRect();
      if (typeof m.url !== "string" || typeof m.name !== "string" || !o) return;
      const z = zoomRef.current || 1;
      addFloating([{ name: m.name, url: m.url }], { x: (e.clientX - o.left) / z, y: (e.clientY - o.top) / z }, pageRef.current);
    };
    window.addEventListener("dragover", over, true);
    window.addEventListener("drop", drop, true);
    return () => { window.removeEventListener("dragover", over, true); window.removeEventListener("drop", drop, true); };
  }, []);
  /* 🎞 VIEWER part 5: two or more takes side by side play in step, their cameras linked ("In step" on a column's head). */
  const linked = useCompare((s) => s.linked);
  const modelCols = columns.flatMap((c) => (c.kind === "model" ? [c.id] : [])).join("|");
  React.useEffect(() => {
    const ids = modelCols ? modelCols.split("|") : [];
    const mid = centreOf(useFloatModels.getState().columns);
    if ((!linked && mid < 0) || ids.length < 2) return;
    const memo = new WeakMap();
    const step = () => {
      const stages = ids.map((id) => live.get(id)?.stage);
      /* 🎥 TAKEVIEW: wait for every take, so the shared frame is the box round all of them. */
      if (stages.every((x): x is ModelStage => !!x && x.ready())) {
        if (mid >= 0) trioStep(stages as ModelStage[], mid, memo);
        else { shareFrames(stages as ModelStage[]); linkStep(stages as ModelStage[], memo); }
      }
    };
    const stop = frameLoop(step);
    return () => {
      stop();
      /* 🎥 TAKEVIEW: a take that was showing its climax is J's again once the row changes. */
      for (const id of ids) { const st = live.get(id)?.stage; if (st?.show) { st.setShowcase(null); st.reset(); } }
    };
  }, [linked, modelCols]);
  /* 🎥 TAKEVIEW part 2: Space with no take in view (the bar's own Space then has nothing): every take on the board together. */
  const inView = columns.some((c) => c.kind === "model");
  React.useEffect(() => {
    if (inView) return;
    const key = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest?.("input, textarea, select, [contenteditable=true], [role=slider]")) return;
      const stages = useFloatModels.getState().models.map((m) => live.get(m.id)?.stage).filter((x): x is ModelStage => !!x && !!x.timeline());
      if (!stages.length) return;
      e.preventDefault();
      const pause = stages.some((st) => !st.paused);
      for (const st of stages) { st.paused = pause; st.dirty = true; }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [inView]);
  const lost = useLostView((s) => s.name);
  React.useEffect(() => { if (!lost) return; const t = setTimeout(() => useLostView.setState({ name: null }), 8000); return () => clearTimeout(t); }, [lost]);
  return (
    <>
      {lost ? createPortal(<p data-model-view-lost="" role="status" className="fixed left-1/2 top-16 m-0 -translate-x-1/2 rounded-md px-3 py-1.5 text-[12.5px] text-white" style={{ zIndex: 60, background: "rgba(10,6,20,.92)", border: "1px solid rgba(255,146,56,.6)" }}>{lost} could not come back: its file is gone. Open it again from Files.</p>, document.body) : null}
      {stage ? createPortal(<SplitStage onHost={onHost} />, stage) : null}
      <FocusBanner hosts={hosts} />
      <div ref={anchor} data-float-anchor="" aria-hidden className="pointer-events-none absolute left-0 top-0" style={{ width: 0, height: 0 }} />
      {strip && sandboxUp && markingBuilder ? <BuilderMarkStrip strip={strip} /> : null}
      {models.length ? (
        <div data-float-models={models.length} className="pointer-events-none absolute left-0 top-0">
          {models.map((m) => <Slot key={m.id} m={m} zoom={zoom} selected={selected === m.id} focused={standing.has(m.id)} stage={stage ? hosts[m.id] ?? null : null} side={sideIds.has(m.id)} />)}
        </div>
      ) : null}
    </>
  );
}

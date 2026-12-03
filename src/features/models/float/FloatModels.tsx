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
import * as React from "react";
import { createPortal } from "react-dom";
import { Camera, ChevronLeft, ChevronRight, Circle, GripHorizontal, Palette, PenLine, Square, X } from "lucide-react";
import { closeMarkup, openMarkup } from "@/features/markup/store";
import { noteCamera, notePlay, noteStill, noteStroke, startRecording, stopRecording, useRecording } from "./record";
import { PlayBar } from "../PlayBar";
import { ClipSounds } from "@/features/sound/ClipSounds";
import { QuestionRow, useAskTone } from "@/features/agents/QuestionRow";
import { useAsks } from "@/features/agents/askStore";
import { paneWidth } from "@/features/hub/simRules";
import { ViewBar } from "../ViewBar";
import { CloseMenu } from "../split/CloseMenu";
import { readCycle, stepFrom } from "../CycleBar";
import { RoundDesk, useTakeRound, type PickedPart } from "../RoundDesk";
import { modelTake } from "@/features/agents/shownOption";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { roundCycle } from "../roundmix";
import { useRoundDesk } from "../deskstore";
import { isPartKey } from "../partPalette";
import { Mark3dPanel } from "@/features/markup/model/Mark3dPanel";
import { MarkWords3d, type WordSpot } from "@/features/markup/model/MarkWords3d";
import { AdhereChips } from "@/features/markup/model/AdhereChips";
import type { ModelStage } from "../viewer";
import type { Mark3d } from "@/features/markup/model/session";
import type { Adhere } from "@/features/markup/model/correction";
import { SplitStage } from "../split/SplitStage";
import { takePending } from "./open";
import { BlenderTools } from "./BlenderTools";
import { BehaviourPane, type Sandbox } from "@/features/hub/BehaviourPane";
import { useSandbox } from "@/features/creatures/sandbox";
import { sameFile, spawnAsk, takeSpawn, useSpawn } from "../spawn";
import type { Scene } from "@/features/creatures/scenes";
import { sizeCalls } from "@/features/creatures/sizes";
import { simFor } from "@/features/hub/hubData";
import { pathOf } from "@/features/hub/simStudio";
import { glowUrl } from "@/features/hub/glow";
import { linkStep, shareFrames, trioStep, useCompare } from "../split/compare";
import { addFloating, bringToCentre, centreOf, focusOf, setColumns, readCameraWith, takeCarried, besideFloating, focusFloating, loadFloating, moveFloating, registerSink, removeFloating, selectFloating, setStageBg, settleFloating, keepView, readView, keepMarks, readMarks, takePendingView, useLostView, STAGE_BGS, bgFill, sourceOf, stepModel, useFloatModels, viewModel, type FloatModel, type FloatSource, type StageBg } from "./store";

type Live = { stage: ModelStage; mark: Mark3d };
const live = new Map<string, Live>();
const MIN = 120;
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
  if (!sb.main || !src.url || src.url === sb.main || (src.ext && src.ext !== "glb")) return null;
  const fm = useFloatModels.getState();
  const head = fm.models.find((x) => x.url === sb.main);
  if (!head || !fm.columns.some((c) => c.kind === "model" && c.id === head.id) || !live.get(head.id)?.stage.worldState()) return null;
  const had = sb.guests.find((g) => g.url === src.url);
  if (had) sb.select(had.id); else sb.add({ name: src.name, url: src.url });
  return head.id;
}

function installHook(page: () => Box | null) {
  (window as unknown as { __floatModels?: unknown }).__floatModels = {
    add: (list: FloatSource[], at?: { x: number; y: number }) => {
      const p = page();
      return addFloating(list, at ?? (p ? { x: p.x + p.w + 300, y: p.y + 260 } : { x: 300, y: 260 }), p);
    },
    list: () => useFloatModels.getState().models.map((m) => ({ ...m })),
    page,
    ready: (id: string) => !!live.get(id)?.mark.surface?.triangles,
    corrections: (id: string) => JSON.parse(JSON.stringify(live.get(id)?.mark.corrections ?? [])),
    overlay: (id: string) => live.get(id)?.stage.overlay.children.length ?? 0,
    spin: (id: string, deg: number) => live.get(id)?.stage.spin(deg),
    camera: (id: string) => live.get(id)?.stage.cameraInfo() ?? null,
    /* 🏠 HUB 5: the creature's own scene round it, and each clip's measured speed. */
    world: (id: string) => live.get(id)?.stage.worldState() ?? null,
    /* 🎬 SIMONE: the size the pane set (tests). */
    size: (id: string) => live.get(id)?.stage.sizeNow() ?? null,
    shatter: (id: string) => live.get(id)?.stage.shatterState() ?? null,
    glow: (id: string) => live.get(id)?.stage.glowNow() ?? null,
    playOnly: (id: string, name: string) => live.get(id)?.stage.playOnly(name),
    moves: (id: string) => live.get(id)?.stage.clipMoves() ?? {},
    /* 🌊 SIMVIEW (tests/simview-live.mjs): the creature's life in its world, and the ☀ shaders. */
    life: (id: string) => live.get(id)?.stage.lifeState() ?? null,
    shaders: (id: string) => live.get(id)?.stage.shadersNow() ?? null,
    gen: (id: string) => live.get(id)?.stage.genState() ?? null,
    /* 🎥 TAKEVIEW (tests/takeview.mjs): takes side by side, the centre, what a take shows, the swap. */
    takes: (ids: string[]) => setColumns(ids.map((id) => ({ kind: "model" as const, id }))),
    take: (id: string) => {
      const st = live.get(id)?.stage;
      if (!st) return null;
      const p = st.camera.position, t = st.controls.target, tl = st.timeline();
      return { show: st.show, climax: st.climax(), frame: st.frameBox(), shared: st.sharedFrame(), pos: [p.x, p.y, p.z], target: [t.x, t.y, t.z], dist: p.distanceTo(t), driven: st.controls.enabled, time: tl?.time ?? null, follow: st.follow, hidden: st.hiddenInFirst() };
    },
    toCentre: (i: number) => bringToCentre(i),
    bodyParts: (id: string) => live.get(id)?.stage.bodyParts() ?? [],
    /* 🎛 ROUNDDESK (tests/rounddesk.mjs): the take's materials and their colours now. */
    materials: (id: string) => live.get(id)?.stage.materials() ?? [],
    /* 🚀 RENDERFIX (tests/renderfix.mjs): a part's own colours. */
    partColours: (id: string, mesh: string) => live.get(id)?.stage.partColours(mesh) ?? null,
    holdAt: (id: string, seconds: number) => { const st = live.get(id)?.stage; if (st) { st.seek(seconds); st.paused = true; st.dirty = true; } },
    follow: (id: string, code: "1P" | "3P-BACK" | "3P-FRONT" | null) => live.get(id)?.stage.setFollow(code),
    /** The canvas's alpha at a fraction of its box (0 = clear). */
    alphaAt: (id: string, fx: number, fy: number) => {
      const c = live.get(id)?.stage.renderer.domElement;
      if (!c) return null;
      live.get(id)!.stage.draw();
      const o = document.createElement("canvas");
      o.width = c.width; o.height = c.height;
      const g = o.getContext("2d")!;
      g.drawImage(c, 0, 0);
      return g.getImageData(Math.min(c.width - 1, Math.floor(fx * c.width)), Math.min(c.height - 1, Math.floor(fy * c.height)), 1, 1).data[3];
    },
    remove: (id: string) => removeFloating(id),
    /* ⚙ ENGINE (tests/engine.mjs): what a view did (frames, shadow maps, in frame), the sun, and a pixel of the model. */
    engine: (id: string) => live.get(id)?.stage.engineStats() ?? null,
    lookAtSun: (id: string) => live.get(id)?.stage.lookAtSun(),
    pixelAt: (id: string, p: [number, number, number]) => live.get(id)?.stage.pixelAt(p) ?? null,
    /** 🐢 STUTTER: what the model's renderer holds on the GPU now (tests/stutter.mjs). */
    memory: (id: string) => { const r = live.get(id)?.stage.renderer; return r ? { geometries: r.info.memory.geometries, textures: r.info.memory.textures, programs: r.info.programs?.length ?? 0 } : null; },
    /* 🏮 MODELBOARD: open one in view (the C-Panel's press), step on, play / pause, the background round. */
    view: (src: FloatSource) => toSandbox(src) ?? viewModel(src, page()),
    /* 🌊 SIMVIEW2 step 0 (J: "each round just put all of the models into the same sandbox"): the first opens in view, the
       rest stand beside it in its world; the sandbox's models, where each stands and what each does (tests/simview2-live.mjs). */
    sandbox: (list: FloatSource[]) => { const [first, ...rest] = list; if (!first?.url) return null; useSandbox.getState().open(first.url, rest.filter((x) => !!x.url).map((x) => ({ name: x.name, url: x.url! }))); return viewModel(first, page()); },
    sandboxState: (id: string) => { const st = live.get(id)?.stage; const sb = useSandbox.getState(); return st ? { main: sb.main, selected: sb.selected, members: sb.guests.map((g) => g.id), mainAt: st.whereIs("main"), mainRadius: st.mainRadius(), guests: st.guestsState() } : null; },
    sandboxAdd: (src: { name: string; url: string }) => useSandbox.getState().add(src),
    sandboxSwap: (member: string, src: { name: string; url: string }) => useSandbox.getState().swap(member, src),
    sandboxRemove: (member: string) => useSandbox.getState().remove(member),
    sandboxSelect: (member: string) => useSandbox.getState().select(member),
    walkTo: (id: string, member: string, x: number, z: number) => live.get(id)?.stage.walkTo(member, x, z) ?? false,
    guestPlay: (id: string, member: string, clip: string) => live.get(id)?.stage.guest(member)?.play(clip),
    /* 🌊 SIMVIEW3: scenario buttons, click-to-attack, the fish, what a model is up to (tests/simview3-live.mjs). */
    scene: (id: string, member: string, s: Scene, part?: string) => live.get(id)?.stage.doScene(member, s, part) ?? false,
    attack: (id: string, member: string, target: string, kind?: "fight" | "chase" | "flee") => live.get(id)?.stage.attack(member, target, kind) ?? false,
    fish: (id: string) => live.get(id)?.stage.fishState() ?? null,
    mainNow: (id: string) => live.get(id)?.stage.mainNow() ?? null,
    sizeCalls: () => sizeCalls(),
    /* ⚔ FIGHTS (tests/fights-live.mjs): sides, a brawl, the fights now, camera shake, rings, slow motion, the replay. */
    matchup: (id: string, a: string[], b: string[]) => live.get(id)?.stage.matchup(a, b) ?? false,
    brawl: (id: string) => live.get(id)?.stage.brawl() ?? 0,
    fightState: (id: string) => live.get(id)?.stage.fightState() ?? null,
    /* 🦅 PLAYIN (tests/playin-live.mjs): fly or walk from the camera, keys held, land, the camera now. */
    fly: (id: string, mode?: "fly" | "walk") => live.get(id)?.stage.fly(mode) ?? false,
    land: (id: string, back?: boolean) => live.get(id)?.stage.land(back) ?? false,
    flyState: (id: string) => live.get(id)?.stage.flyState() ?? null,
    flyKeys: (id: string, keys: string[], speed?: number) => { const f = live.get(id)?.stage.flyer; if (!f) return false; f.held = new Set(keys); if (speed) f.speed = speed; live.get(id)?.stage.rest(false); return true; },
    ping: (id: string, member: string, x: number, z: number) => live.get(id)?.stage.ping(member, x, z) ?? 0,
    pingState: (id: string) => live.get(id)?.stage.pingState() ?? null,
    farState: (id: string) => live.get(id)?.stage.farState() ?? null,
    /* 🔮 FABLEVIEW: programs compiled ahead of the frame (how many times, and whether one is under way), and frames drawn. */
    warmState: (id: string) => live.get(id)?.stage.warmState() ?? null,
    pose: (id: string) => live.get(id)?.stage.cameraPose() ?? null,
    fightSet: (id: string, o: { shake?: "off" | "low" | "full"; rings?: [string, boolean]; slow?: boolean; replay?: boolean; freeze?: boolean; endReplay?: boolean }) => {
      const st = live.get(id)?.stage;
      if (!st) return false;
      if (o.shake) st.setShake(o.shake);
      if (o.rings) st.setRings(o.rings[0], o.rings[1]);
      if (o.slow !== undefined) st.setSlow(o.slow);
      if (o.endReplay) st.endReplay();
      return o.replay ? st.replayLastHit({ freeze: o.freeze }) : true;
    },
    /* 👁 SENSES (tests/senses-live.mjs): one creature's senses, J's values, a handle dragged, the Settings. */
    senseState: (id: string, member = "main") => live.get(id)?.stage.senseState(member) ?? null,
    senseSet: (id: string, member: string, o: { see?: number; width?: number; hear?: number; reach?: number } | null) => { live.get(id)?.stage.setSense(member, o); return live.get(id)?.stage.senseState(member) ?? null; },
    senseLook: (id: string, member: string) => live.get(id)?.stage.lookAtSense(member) ?? false,
    senseDrag: (id: string, member: string, kind: "see" | "width" | "hear" | "reach", p: [number, number, number]) => live.get(id)?.stage.dragSense(member, kind, p) ?? null,
    tuneSet: (id: string, t: Record<string, number> | null) => { live.get(id)?.stage.setTuning(t); return live.get(id)?.stage.tuning() ?? null; },
    /* The Creatures room's statuses per model, and the world's size (tests/simview2-live.mjs). */
    status: (id: string, member = "main") => { const st = live.get(id)?.stage; return member === "main" ? st?.statusNow() ?? null : st?.guest(member)?.stateNow().status ?? null; },
    mood: (id: string, member: string, m: "calm" | "hunting" | "enraged") => { const st = live.get(id)?.stage; if (member === "main") st?.setMood(m); else st?.guest(member)?.setMood(m); },
    hurtMember: (id: string, member: string) => { const st = live.get(id)?.stage; return member === "main" ? st?.hurt() ?? false : st?.guest(member)?.hurt() ?? false; },
    revive: (id: string, member: string) => { const st = live.get(id)?.stage; if (member === "main") st?.revive(); else st?.guest(member)?.revive(); },
    /* J (2 Dec: "why is the spider still floating"): each model's lowest foot above the ground under it (0 = standing). */
    contacts: (id: string) => live.get(id)?.stage?.contacts() ?? null,
    clipTimes: (id: string) => live.get(id)?.stage?.clipTimes() ?? null,
    spawn: (take: { name: string; url: string }, clip: string) => spawnAsk(take, clip),
    feet: (id: string) => { const st = live.get(id)?.stage; return st ? { main: st.feetNow(), guests: st.guestFeet() } : null; },
    /* 🌳 BIOMES: the loaded place (its blocks, ground and mobs at a spot), or null in the generated world. */
    place: (id: string, x = 0, z = 0) => live.get(id)?.stage?.placeState(x, z) ?? null,
    /* 🖼 SHOWCASE: the water now drawn (its look) and each name tag against the top of its creature, for tests */
    showcase: (id: string) => live.get(id)?.stage?.showcaseState() ?? null,
    worldSize: (id: string, r?: number) => { const st = live.get(id)?.stage; if (st && typeof r === "number") st.setWorldSize(r); return st?.worldSize() ?? null; },
    step: (id: string, by: number) => {
      const m = useFloatModels.getState().models.find((x) => x.id === id);
      const next = m?.url ? stepFrom(readCycle(), m.url, by) : null;
      return next ? stepModel(id, { ...next, project: m!.project, ext: m!.ext }, page()) : null;
    },
    timeline: (id: string) => live.get(id)?.stage.timeline() ?? null,
    pause: (id: string, on: boolean) => { const st = live.get(id)?.stage; if (st) { st.paused = on; st.dirty = true; } },
    bg: (b?: StageBg) => { if (b) setStageBg(b); return useFloatModels.getState().bg; },
    floor: (id: string) => live.get(id)?.stage.floorState() ?? null,
    /* 🔭 MODELFOCUS: one model alone and fixed over the board, and the frame moved (tests/modelfocus.mjs). */
    focus: (id: string | null) => focusFloating(id),
    focused: () => useFloatModels.getState().focused,
    /* Part 2: side by side. */
    beside: (col: Parameters<typeof besideFloating>[0]) => besideFloating(col),
    columns: () => JSON.parse(JSON.stringify({ columns: useFloatModels.getState().columns, sizes: useFloatModels.getState().sizes })),
    pan: (id: string, dx: number, dy: number) => live.get(id)?.stage.pan(dx, dy),
    /* 💡 LIGHTLOOP: how marks sit, and the checks (tests/light-loop.mjs). */
    strokes: (id: string) => live.get(id)?.mark.strokeIds() ?? [],
    setAdhere: (id: string, mode: Adhere) => live.get(id)?.mark.setAdhere(mode),
    inkCheck: (id: string) => live.get(id)?.mark.inkCheck() ?? null,
    drawnCheck: (id: string, stroke: number) => live.get(id)?.mark.drawnCheck(stroke) ?? null,
    paneCheck: (id: string, stroke: number) => live.get(id)?.mark.paneCheck(stroke) ?? null,
    away: (id: string) => live.get(id)?.mark.awayMarks() ?? [],
    backTo: (id: string, stroke: number) => live.get(id)?.mark.backTo(stroke),
    /* ✏ MARKPROMPT (tests/markprompt.mjs): the take's clock, and the marks' words boxes in the scene. */
    takeTime: (id: string) => live.get(id)?.stage.takeTime() ?? null,
    takeTo: (id: string, seconds: number) => { const st = live.get(id)?.stage; if (st) { st.seek(seconds); st.paused = true; st.dirty = true; } },
    wordSpots: (id: string) => live.get(id)?.mark.wordSpots() ?? [],
    /* 🎯 MARKVIEW: a mark's added views, and the record a Send carries (tests/markview.mjs). */
    addView: (id: string, stroke: number) => live.get(id)?.mark.addView(stroke) ?? 0,
    goView: (id: string, stroke: number, at: number) => live.get(id)?.mark.goView(stroke, at),
    payload: async (id: string) => { const mk = live.get(id)?.mark; if (!mk) return null; const p = await mk.payload(""); return JSON.parse(JSON.stringify(p)); },
    /* The light and what plays: the rig Blender rebuilds, the clips and the charge, a still of one moment. */
    rig: (id: string) => live.get(id)?.stage.rig() ?? null,
    playing: (id: string) => live.get(id)?.stage.playing() ?? null,
    seek: (id: string, seconds: number) => { const st = live.get(id)?.stage; if (st?.charge) { st.charge.seek(seconds); st.dirty = true; } return st?.charge?.state() ?? null; },
    hold: (id: string, on: boolean) => { const st = live.get(id)?.stage; if (st?.charge) st.charge.held = on; },
    /** The canvas as it is now (a PNG data URL), drawn fresh. */
    still: (id: string) => { const st = live.get(id)?.stage; if (!st) return null; st.draw(); return st.renderer.domElement.toDataURL("image/png"); },
  };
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
  const panelOpen = React.useRef(false);
  panelOpen.current = panel;
  const [note, setNote] = React.useState("");
  const [session, setSession] = React.useState<Mark3d | null>(null);
  const bg = useFloatModels((s) => s.bg);
  const getStage = React.useCallback(() => live.get(m.id)?.stage ?? null, [m.id]);
  /* 🎛 ROUNDDESK: the take's round, the Round panel and the part picked on the model while it is open. */
  const round = useTakeRound(m.name);
  const [desk, setDesk] = React.useState(false);
  const deskOpen = React.useRef(false);
  deskOpen.current = desk && !panel;
  const [part, setPart] = React.useState<PickedPart | null>(null);
  const downAt = React.useRef<{ x: number; y: number } | null>(null);
  React.useEffect(() => { if (!ctrl) setDesk(false); }, [ctrl]);
  React.useEffect(() => { if (!desk) { setPart(null); getStage()?.mark(null); } }, [desk, getStage]);
  /* The colours J gave this take's parts come back with it. */
  React.useEffect(() => {
    const st = getStage();
    if (!st || !session) return;
    for (const [mat, hex] of Object.entries(useRoundDesk.getState().colours[m.name] ?? {})) {
      /* 🚀 RENDERFIX: "part|#was" is one colour of one part; a bare name is a whole material. */
      if (isPartKey(mat)) { const [mesh, was] = mat.split("|"); st.recolourPart(mesh!, was!, hex); } else st.recolour(mat, hex);
    }
  }, [session, getStage, m.name]);
  const pickPart = (e: React.PointerEvent) => {
    const d = downAt.current; downAt.current = null;
    if (!deskOpen.current || !d || e.button !== 0 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) return;
    const st = getStage(), hit = st?.pick(e.clientX, e.clientY);
    if (!st || !hit) return;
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
    const iv = window.setInterval(save, 500);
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
    void Promise.all([import("../viewer"), import("@/features/markup/model/session")]).then(async ([{ ModelStage }, { Mark3d }]) => {
      const src = sourceOf(m.id);
      if (gone || !host.current || !src) { if (!src) setSaid("This model's file is gone: float it again."); return; }
      stage = new ModelStage(host.current, { floating: true });
      const mark = new Mark3d(stage);
      try {
        await stage.load(src, m.name);
        /* 🏠 HUB 5: a creature opens in its own scene (ocean, steppe), shaded like every model here. */
        const sim = m.url ? simFor(m.url) : null;
        if (sim) await stage.setWorld(sim.world).catch(() => setSaid(`${sim.label} did not load: the ${sim.name} shows alone`));
        /* 🎬 SIMONE part 3 (J: the lantern's glow "should be put in here with the model's controls"): its glow file, on it. */
        const glow = typeof src === "string" ? glowUrl(src) : null;
        if (glow) void stage.addGlow(glow).catch(() => {});
      } catch (e) {
        if (!gone) setSaid(`That model could not open: ${(e as Error).message}`);
        return;
      }
      if (gone) return;
      mark.setModel({ name: m.name, bytes: m.bytes || undefined });
      let queued = 0;
      const read = () => {
        queued = 0;
        const r = wrap.current?.getBoundingClientRect();
        const away = mark.awayMarks().map((a) => ({ ...a, x: a.x - (r?.left ?? 0), y: a.y - (r?.top ?? 0) }));
        const words = mark.wordSpots().map((a) => ({ ...a, x: a.x - (r?.left ?? 0), y: a.y - (r?.top ?? 0) }));
        setMarks({ count: mark.corrections.length, adhere: mark.adhereOf(), away, words, width: r?.width ?? 0 });
      };
      const later = () => { if (!queued) queued = requestAnimationFrame(read); };
      stage.onChange = () => { mark.look(); later(); noteCamera(m.id); };
      mark.subscribe(later);
      live.set(m.id, { stage, mark });
      setSession(mark);
      /* Part 7: a reload brings back the frame, the play state and the camera it was left on. */
      const back = takePendingView(m.id);
      /* 🎯 MARKVIEW part 3: the unsent marks (and the views added to them) laid again, then kept as they change. */
      try { mark.restore(readMarks(m.id)); } catch { /* a kept mark-up that no longer lays is left out */ }
      let saving = 0;
      mark.subscribe(() => {
        if (saving) return;
        saving = window.setTimeout(() => { saving = 0; keepMarks(m.id, mark.corrections.length ? mark.saved() : null); }, 300);
      });
      /* 🎥 KEEPZOOM: stepped to from another file: J's zoom, angle and aim come with him. */
      const carry = takeCarried(m.id);
      if (carry) stage.applyView(carry);
      if (back?.markup) { setPanel(true); openMarkup(); }
      if (back) {
        if (back.cam) stage.setViewAt(back.cam.p, back.cam.t);
        if (typeof back.frame === "number") stage.seek((back.frame - 1) / (stage.fps() ?? 24));
        if (back.paused) stage.paused = true;
      }
      if (wrap.current) {
        unsink = registerSink({ id: m.id, el: wrap.current, take: (pts, tool) => {
          const s = mark.addStroke(pts, tool);
          if (s) selectFloating(m.id);
          if (s && wrap.current) noteStroke(m.id, pts, tool, wrap.current.getBoundingClientRect());
          return !!s;
        } });
      }
      wrap.current?.setAttribute("data-float-ready", "");
    });
    return () => {
      gone = true;
      unsink();
      live.delete(m.id);
      stage?.dispose();
    };
    // One viewer per model, for its whole life on the board.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.id]);

  /* The wheel brings the model nearer; Ctrl + wheel (a pinch) is left to the board, which zooms everything (focused,
     there is no board under it: a pinch zooms the model too). */
  React.useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if ((e.ctrlKey || e.metaKey) && !focused) return;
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
  React.useEffect(() => { live.get(m.id)?.stage.setFloor(focused); }, [m.id, focused, bg, session]);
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
    if (next) stepModel(m.id, { ...next, project: m.project, ext: m.ext }, pageNow());
  }, [m.id, m.url, m.project, m.ext, cycle]);
  /* 📡 FEEDIN 4: the Source card's ‹ ›: the next take of this round that has a model, through the Helper's Lanterns project. */
  const stepRound = React.useCallback((by: number) => {
    if (!round) return;
    const opts = round.round.options, at = opts.indexOf(round.option);
    for (let i = 1; i <= opts.length; i++) {
      const o = opts[(((at + by * i) % opts.length) + opts.length) % opts.length]!;
      const t = modelTake(o, HELPER_ORIGIN);
      if (t && o !== round.option) { stepModel(m.id, { name: t.name, url: t.url, project: m.project, ext: "glb" }, pageNow()); return; }
    }
  }, [round, m.id, m.project]);
  /* 🎬 SIMONE: the one right-hand pane, except while Mark up or Round fill that side. */
  const paneOn = ctrl && !panel && !desk;
  /* 🌊 SIMVIEW2 step 0: the sandbox this model heads (its guests live in its world), and its behaviour panes. */
  const sbMain = useSandbox((x) => x.main), sbGuests = useSandbox((x) => x.guests), sbSel = useSandbox((x) => x.selected);
  const inSandbox = ctrl && !!m.url && sbMain === m.url;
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
    members: [{ id: "main", name: m.name, url: m.url }, ...(inSandbox ? sbGuests : [])],
    selected: inSandbox ? sbSel : "main",
    select: (id) => useSandbox.getState().select(id),
    add: (src) => { const sb = useSandbox.getState(); if (sb.main !== m.url) sb.open(m.url!, []); useSandbox.getState().add(src); },
    swap: (id, src) => useSandbox.getState().swap(id, src),
    remove: (id) => useSandbox.getState().remove(id),
    guest: (id) => getStage()?.guest(id) ?? null,
    scene: (id, s, part) => { getStage()?.doScene(id, s, part); },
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
      if (useSandbox.getState().main !== m.url) useSandbox.getState().open(m.url!, []);
      const had = useSandbox.getState().guests.find((g) => sameFile(g.url, a.url));
      if (had) { useSandbox.getState().select(had.id); st?.startWith(had.id, a.clip); return; }
      const id = useSandbox.getState().add({ name: a.name, url: a.url });
      if (id) st?.startWith(id, a.clip);
    };
    t = window.setTimeout(go, inSandbox ? 0 : 250);
    return () => window.clearTimeout(t);
  }, [spawnAt, ctrl, inSandbox, m.url, getStage]);
  /* J (0g: "click on the sandbox on the floor and it will travel to it"): a click on a model selects its pane; a click on
     the ground sends the selected one there. */
  const sandboxClick = (e: React.PointerEvent, d: { x: number; y: number } | null) => {
    if (!paneOn || !d || e.button !== 0 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) return;
    const st = getStage(), hit = st?.who(e.clientX, e.clientY);
    if (!st || !hit) return;
    /* 🌊 SIMVIEW3 (J, 03:28: "if i click on something while on its pane it should attack and try to kill it"): a click on
       another creature sends the one whose pane is open at it; Shift-click (or its picture in the strip) opens its pane. */
    if ("id" in hit) {
      const me = inSandbox ? sbSel : "main";
      if (e.shiftKey || hit.id === me) { if (inSandbox || hit.id === "main") useSandbox.getState().select(hit.id); return; }
      if (st.attack(me, hit.id)) setSaid(`${nameOf(me)} goes for ${nameOf(hit.id)}`);
      return;
    }
    /* 🦅 PLAYIN: a marker where you sent it; the others head there too. */
    st.ping(inSandbox ? sbSel : "main", hit.ground[0], hit.ground[1]);
  };
  const nameOf = (id: string) => (id === "main" ? m.name : sbGuests.find((g) => g.id === id)?.name ?? id);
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
  /* Focused, it fills the stage and stays put: no head to move it, no corner to size it. */
  const box: React.CSSProperties = focused
    ? { left: 0, top: 0, width: "100%", height: "100%", zIndex: 1, cursor: "grab", background: bgFill(bg) ?? undefined }
    : { left: m.x * zoom, top: m.y * zoom, width: m.w * zoom, height: m.h * zoom, zIndex: selected ? 31 : 30, outline: shown ? "1px solid rgba(160,140,255,.45)" : "none", borderRadius: 6, cursor: "grab" };

  return (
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
      style={{ ...box, touchAction: "none" }}
      /* Its own board: a press here turns the model and never starts a drag on the board under it. */
      onPointerDown={(e) => { e.stopPropagation(); selectFloating(m.id); downAt.current = { x: e.clientX, y: e.clientY }; }}
      onPointerUp={(e) => { e.stopPropagation(); const d = downAt.current; pickPart(e); sandboxClick(e, d); }}
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
      onDragOver={(e) => e.stopPropagation()}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      /* 🏮 MODELBOARD 2 (J: "remove the drag turns instructions line"): the help shows on hover only. */
      data-take-side={side ? "" : undefined}
      title={side ? undefined : focused ? "Drag turns · Shift-drag, right or middle drag moves · wheel zooms" : undefined}
    >
      <div ref={host} data-float-canvas="" className="h-full w-full" />
      {/* 🎬 SIMONE (J: "too many views we need to merge"): ONE right-hand pane for every model in view: picker, source, verdict, controls, behaviour. */}
      {paneOn ? <BehaviourPane name={m.name} stage={getStage} onStep={stepRound} animals={m.url && simFor(m.url) ? [{ sim: simFor(m.url)!, stage: getStage }] : []} swap={m.url && (simFor(m.url) || /^creatures\//i.test(pathOf(m.url))) ? { url: m.url, to: (src) => { if (inSandbox) useSandbox.getState().setMain(src.url); stepModel(m.id, { ...src, project: m.project }, pageNow()); } } : undefined} sandbox={sandbox} /> : null}
      {side ? (
        /* 🎥 TAKEVIEW (J: "you have to swap to use the controls there"): a press brings this take to the centre. */
        <button type="button" data-take-to-centre={m.id} aria-label={`Bring ${m.name} to the front`} title={`${m.name}: press to bring it to the front (Alt + ← / → turns the ring)`}
          className="absolute inset-0 flex items-end justify-center pb-3" style={{ background: "transparent", border: 0, cursor: "pointer", zIndex: 3 }}
          onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); bringToCentre(useFloatModels.getState().columns.findIndex((c) => c.kind === "model" && c.id === m.id)); }}>
        </button>
      ) : null}
      {/* ✏ MARKPROMPT: each mark's words in the scene beside its ink; its key is the view (and frame) it was drawn at. */}
      {session && !side ? <MarkWords3d session={session} spots={marks.words} width={marks.width} /> : null}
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
      {ctrl && marks.count ? (
        <div data-float-focus-head="" className="absolute" style={{ top: 38, right: paneOn ? paneWidth + 16 : 8 }} onPointerDown={(e) => e.stopPropagation()}>
          <AdhereChips value={marks.adhere} set={(v) => live.get(m.id)?.mark.setAdhere(v)} />
        </div>
      ) : null}
      {ctrl ? (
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
        <div data-model-board-foot="" data-model-bar="" data-markup-pass="" className="absolute bottom-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-2 py-[5px]"
          style={{ left: 12, right: panel || desk ? 324 : paneOn ? paneWidth + 16 : 12, marginInline: "auto", maxWidth: 900, minHeight: 34, background: "rgba(10,6,20,.84)", border: `1px solid ${askTone ?? "rgba(255,255,255,.18)"}`, boxShadow: askTone ? `0 0 10px ${askTone}55` : undefined, zIndex: 4, fontFamily: "Inter, system-ui, sans-serif" }}
          onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
          {/* 📡 FEEDIN 5 (J: "integrate it into the centre console … a singular line"): the take's source, one line above the controls; ‹ › step the round. */}
          {session ? (
            <button type="button" data-model-board-markup-open="" aria-pressed={panel} aria-label="Mark up for the modeller" title="Mark up: draw on the model, then send it to the coordinator"
              className="tactile inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-semibold" style={{ height: 24, color: "#fff", background: panel ? "rgba(255,59,107,.35)" : "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)" }}
              onClick={() => { if (panel) { setPanel(false); closeMarkup(); } else { setDesk(false); setPanel(true); openMarkup(); } }}><PenLine className="size-3.5" />Mark up</button>
          ) : null}
          <button type="button" data-model-round-desk-open="" aria-pressed={desk && !panel} aria-label="Round: pick a part, recolour it, mix and submit" title="Round: press a part to pick it, recolour it, put it in your mix, submit the round"
            className="tactile inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-semibold" style={{ height: 24, color: "#fff", background: desk && !panel ? "rgba(79,240,143,.35)" : "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)" }}
            onClick={() => { if (desk && !panel) setDesk(false); else { if (panel) { setPanel(false); closeMarkup(); } setDesk(true); } }}><Palette className="size-3.5" />Round</button>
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
          <ViewBar stage={getStage} model={m.url ?? m.name} />
          <BlenderTools stage={getStage} />
          <PlayBar stage={getStage} slim style={{ flex: 1, minWidth: 230 }} onEvent={(k, f) => notePlay(m.id, k, f)} marks={session} />
          <ClipSounds stage={getStage} model={m.name} style={{ width: 22, height: 22 }} />
          {/* 💬 QHUB6: every chat's question one press away. 🎬 SIMONE (J: "too many views"): folded behind one button, opened on press. */}
          {askCount ? (
            <button type="button" data-model-questions-toggle={askCount} aria-expanded={asks} title={asks ? "Fold the chats' questions" : "Show the chats' questions"} onClick={() => setAsks(!asks)}
              className="tactile inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 text-[11.5px] font-semibold" style={{ height: 24, color: "#fff", background: asks ? "rgba(127,212,255,.25)" : "rgba(255,255,255,.08)", border: "1px solid rgba(255,255,255,.2)" }}>Questions {askCount}</button>
          ) : null}
          {asks ? <QuestionRow style={{ flexBasis: "100%" }} /> : null}
        </div>
      ) : null}
      {ctrl && session && panel ? (
        <aside data-model-board-markup="" data-markup-pass="" aria-label="Mark up for the modeller" className="absolute bottom-2 right-2 flex w-[300px] flex-col gap-2 overflow-y-auto rounded-lg p-3"
          style={{ top: 40, background: "rgba(10,6,20,.9)", border: "1px solid rgba(255,255,255,.18)", color: "#f6f1ff", cursor: "default", zIndex: 3 }}
          onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
          <header className="flex items-center gap-2">
            <b className="flex-1 text-[13px]">Mark up for the modeller</b>
            <button type="button" data-model-board-markup-close="" aria-label="Close the mark-up panel" title="Close (Esc)" className="rounded p-0.5 hover:bg-white/10" onClick={() => { setPanel(false); closeMarkup(); }}><X className="size-3.5" /></button>
          </header>
          <p className="m-0 text-[11.5px] text-white/60">Draw with Mark up: the strokes land on the model. Then send them.</p>
          <Mark3dPanel session={session} note={note} onSent={() => setNote("")} />
          <textarea className="min-h-14 rounded-md border border-white/20 bg-transparent p-2 text-[12.5px]" placeholder="Anything else for the modeller (optional)" aria-label="Note for the modeller" value={note} onChange={(e) => setNote(e.target.value)} />
        </aside>
      ) : null}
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
        <span className="truncate">{m.name}</span>
        {marks.count ? <AdhereChips value={marks.adhere} set={(v) => live.get(m.id)?.mark.setAdhere(v)} /> : null}
        {m.takes > 1 ? <span data-float-take-code="" className="shrink-0 rounded px-1 text-[10px]" style={{ background: "rgba(160,140,255,.22)" }}>{m.take}/{m.takes}</span> : null}
        {/* 🧭 ONEBAR: closed from its ⋯ menu, never a bare × one slip away. */}
        <CloseMenu label="Take it off the board" onClose={() => removeFloating(m.id)} item={{ "data-float-remove": "" }} />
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
  );
}

/**
 * 🔭 MODELFOCUS: where the focused models and pieces stand, side by side (`split/SplitStage.tsx`). The board's pane, above the console (`--console-h`, set by the
 * console), fixed: the board steps out of sight so the model sits alone on the nebula.
 */
function useFocusStage(on: boolean): HTMLDivElement | null {
  const [stage, setStage] = React.useState<HTMLDivElement | null>(null);
  React.useEffect(() => {
    if (!on) return;
    const el = document.createElement("div");
    el.setAttribute("data-model-focus-stage", "");
    Object.assign(el.style, { position: "fixed", zIndex: "46", overflow: "hidden" });
    document.body.append(el);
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
      const below = parseFloat(getComputedStyle(pane ?? document.documentElement).getPropertyValue("--console-h")) || 0;
      const now = `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.max(80, Math.round(r.height - below))}`;
      if (now !== was) {
        was = now;
        const [l, t, w, h] = now.split(",");
        Object.assign(el.style, { left: `${l}px`, top: `${t}px`, width: `${w}px`, height: `${h}px` });
      }
    };
    fit();
    const iv = window.setInterval(fit, 500);
    window.addEventListener("resize", fit);
    setStage(el);
    return () => { window.clearInterval(iv); window.removeEventListener("resize", fit); ro.disconnect(); veil.remove(); el.remove(); setStage(null); };
  }, [on]);
  return stage;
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
  const stage = useFocusStage(columns.length > 0);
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
    const late = window.setInterval(() => ids.forEach((id, i) => {
      const st = id ? live.get(id)?.stage : null;
      if (!st || f < 0) return;
      if (i === f) { if (st.resting) st.rest(false); }
      else if (!st.resting) st.rest(true);
    }), 1000);
    return () => { window.clearTimeout(t); window.clearInterval(late); };
  }, [ringKey]);
  /* When the row goes, every take is awake again. */
  React.useEffect(() => () => { for (const m of useFloatModels.getState().models) live.get(m.id)?.stage.rest(false); }, []);
  const pageRef = React.useRef(page);
  pageRef.current = page;
  React.useEffect(() => {
    /* 🧭 ONEBAR: a model pressed while the workspace was off screen (or an old /models address) opens here. */
    void loadFloating().then(() => { for (const src of takePending()) viewModel(src, pageRef.current); });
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
    let raf = 0;
    const step = () => {
      const stages = ids.map((id) => live.get(id)?.stage);
      /* 🎥 TAKEVIEW: wait for every take, so the shared frame is the box round all of them. */
      if (stages.every((x): x is ModelStage => !!x && x.ready())) {
        if (mid >= 0) trioStep(stages as ModelStage[], mid, memo);
        else { shareFrames(stages as ModelStage[]); linkStep(stages as ModelStage[], memo); }
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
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
      <div ref={anchor} data-float-anchor="" aria-hidden className="pointer-events-none absolute left-0 top-0" style={{ width: 0, height: 0 }} />
      {models.length ? (
        <div data-float-models={models.length} className="pointer-events-none absolute left-0 top-0">
          {models.map((m) => <Slot key={m.id} m={m} zoom={zoom} selected={selected === m.id} focused={standing.has(m.id)} stage={stage ? hosts[m.id] ?? null : null} side={sideIds.has(m.id)} />)}
        </div>
      ) : null}
    </>
  );
}

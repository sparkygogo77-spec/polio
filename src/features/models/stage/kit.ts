/** Renderer pool and live frame measurements for Builder stages. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { gradientSky, REVIEW_BLOOM, TrueLight } from "../float/light";
import { Sun } from "../engine/sun";
import { SOLID } from "./common";
import { ModelStage } from "../viewer";
import { restoreAnatomyNodes } from "@/features/sandbox/anatomyLayers";
import { createFpsMonitor, duplicateMobWarning, type FrameTimes } from "../../play/fpsMonitor";
import { drawWanted } from "../../phone/pen/want";

/**
 * 📸 PERF-LIVE-01: keeping each frame after it is shown (`preserveDrawingBuffer`) costs a copy of the whole picture per frame, so
 * a stage does without. It is kept for the phone's live mirror (`phone/pen/PhoneHand.tsx` copies the canvas between frames, many
 * times a second) and for test browsers. `window.__stageCapture` (true / false), set before a stage opens, decides it outright.
 */
const keepsPicture = () => (window as unknown as { __stageCapture?: boolean }).__stageCapture ?? (!!navigator.webdriver || drawWanted());

/** A canvas that does not keep its picture. `fresh`: drawn in this very turn of the page, so it still holds it. */
type Loose = { stage: ModelStage | null; fresh: boolean; drawing: boolean; fade: () => void };
const loose = new WeakMap<object, Loose>();
/** Before a read: the picture is drawn again when the page has moved on since the last draw. Nothing for any other canvas. */
export function flushForRead(canvas: object) {
  const c = loose.get(canvas);
  if (!c?.stage || c.fresh || c.drawing) return;
  /* the same picture again, not a new one: the phone's mirror sends a frame each time this count moves */
  const { counts } = c.stage, drawn = counts.drawn;
  try { c.stage.draw(); } finally { counts.drawn = drawn; }
}
/** The canvas's own readers (the agents' screenshots, a part's picture, Mark up) flush first. */
function flushReads(canvas: HTMLCanvasElement) {
  const c: Loose = { stage: null, fresh: false, drawing: false, fade: () => { c.fresh = false; } };
  loose.set(canvas, c);
  const { toDataURL, toBlob } = canvas;
  canvas.toDataURL = function (...a) { flushForRead(this); return toDataURL.apply(this, a); };
  canvas.toBlob = function (...a) { flushForRead(this); return toBlob.apply(this, a); };
}

// StageLoop calls stepTurn for every awake view with the same RAF timestamp.
// setAnimationLoop(null) below is teardown only. Resolve the viewer lazily
// (it imports this pool), and restore its entry point on the last release.
let live: ReturnType<typeof watchStages> | undefined;

function checkActors(stage: ModelStage, names: string[], warning?: string) {
  // Loaded actors include culled guests still being simulated. Repeated mesh
  // names inside a single GLB aren't extra actors. Recount only on changes.
  const main = stage.root ? stage.name || stage.root.name : "";
  let changed = names.length !== stage.guests.length + 1 || names[0] !== main;
  names[0] = main;
  for (let i = 0; i < stage.guests.length; i++) {
    const guest = stage.guests[i]!;
    const name = guest.name || guest.root.name;
    if (names[i + 1] !== name) changed = true;
    names[i + 1] = name;
  }
  if (!changed) return warning;
  names.length = stage.guests.length + 1;
  const counts: Record<string, number> = Object.create(null);
  for (const name of names) if (name) counts[name] = (counts[name] ?? 0) + 1;
  return duplicateMobWarning(counts);
}

function watchStages() {
  const leases = new WeakMap<Kit, (() => void) | null>();
  const owned = !window.__fpsMonitor;
  const monitor = window.__fpsMonitor ??= createFpsMonitor();
  const times: FrameTimes = { render: 0, physics: 0, mobs: 0, particles: 0, beams: 0, gc_hint: 0, react: 0 };
  let stamp = -1, start = -1, users = 0;
  let warning: string | undefined;
  function restart() { stamp = start = -1; }
  document.addEventListener("visibilitychange", restart);

  // Only report GC if the runtime actually supplies a collection interval.
  const gc = typeof PerformanceObserver !== "undefined" && PerformanceObserver.supportedEntryTypes?.includes("gc")
    ? new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        if (start >= 0) times.gc_hint += Math.max(0, entry.startTime + entry.duration - Math.max(start, entry.startTime));
      }
    }) : undefined;
  gc?.observe({ entryTypes: ["gc"] });

  const turn = ModelStage.prototype.stepTurn;
  function measuredTurn(this: ModelStage, now: number, elapsed: number) {
    if (document.hidden) return turn.call(this, now, elapsed);
    if (now !== stamp) {
      const end = performance.now();
      // The work just completed belongs to the interval that just ended.
      if (start >= 0 && elapsed > 0) monitor.recordFrame(start, end, times, warning);
      stamp = now;
      start = end;
      times.render = times.physics = times.mobs = times.particles = times.beams = times.gc_hint = 0;
      warning = undefined;
    }
    const state = stages.get(this) ?? attach(this);
    if (now >= state.next || state.names.length !== this.guests.length + 1) {
      state.next = now + 250;
      state.warning = checkActors(this, state.names, state.warning);
    }
    warning ??= state.warning;
    state.active = true;
    try { return turn.call(this, now, elapsed); }
    finally { state.active = false; }
  }

  const stages = new WeakMap<ModelStage, ReturnType<typeof attach>>();
  function attach(stage: ModelStage) {
    const state = { active: false, names: [] as string[], next: 0, warning: undefined as string | undefined };
    stages.set(stage, state);
    const renderer = stage.renderer;
    const render = renderer.render;
    let rendering = false;
    renderer.render = function (scene, camera) {
      if (!state.active || rendering) return render.call(this, scene, camera);
      rendering = true;
      const before = performance.now();
      try { return render.call(this, scene, camera); }
      finally { times.render += performance.now() - before; rendering = false; }
    };
    const undo: (() => void)[] = [];
    function time(key: "stepGuests" | "stepSmart" | "stepLife" | "stepMainFall" | "stepLoose" | "stepPing",
      tag: "physics" | "mobs" | "beams") {
      const update = stage[key];
      stage[key] = function (dt: number) {
        if (!state.active) return update.call(this, dt);
        const before = performance.now();
        try { return update.call(this, dt); }
        finally { times[tag] += performance.now() - before; }
      };
      undo.push(() => { stage[key] = update; });
    }
    time("stepGuests", "mobs");
    time("stepSmart", "mobs");
    time("stepLife", "mobs");
    time("stepMainFall", "physics");
    time("stepLoose", "physics");
    time("stepPing", "beams"); // Destination beam and its ring.
    // Motes share a shading update with sky and wind. Time that callback
    // only when particles are visible, never infer GPU cost from object counts.
    const shade = stage.shadeFrame;
    stage.shadeFrame = function () {
      const before = performance.now();
      try { return shade.call(this); }
      finally { if (state.active && this.shade?.motes.visible) times.particles += performance.now() - before; }
    };
    /* A lost picture comes back empty. A view whose loop runs draws it on its next turn, but one far back in the ring
       (`restLeft`) or left alone for a while (not `inFrame`) has no next turn and stayed blank: it is drawn once here.
       Asked for after `watchStage` (engine/lifecycle.ts), so the sky is made again first. */
    const canvas = renderer.domElement;
    const redraw = () => { if (!stage.disposed && (!stage.inFrame || stage.resting)) stage.draw(); };
    canvas.addEventListener("webglcontextrestored", redraw);
    leases.set(stage.kit, () => {
      canvas.removeEventListener("webglcontextrestored", redraw);
      renderer.render = render;
      stage.shadeFrame = shade;
      for (const restore of undo) restore();
      stages.delete(stage);
    });
    return state;
  }
  ModelStage.prototype.stepTurn = measuredTurn;

  const draw = ModelStage.prototype.draw;
  ModelStage.prototype.draw = function () {
    const c = loose.get(this.renderer.domElement);
    if (!c) return draw.call(this);
    c.stage = this;
    c.drawing = true;
    try { return draw.call(this); }
    finally { c.drawing = false; c.fresh = true; queueMicrotask(c.fade); }
  };
  /* A copy onto another canvas is asked of that one, so it is caught there: only while a stage is open. */
  const paint = typeof CanvasRenderingContext2D === "undefined" ? null : CanvasRenderingContext2D.prototype;
  const drawImage = paint?.drawImage;
  if (paint && drawImage) paint.drawImage = function (this: CanvasRenderingContext2D, ...a: unknown[]) {
    if (a[0] instanceof HTMLCanvasElement) flushForRead(a[0]);
    return (drawImage as (...b: unknown[]) => void).apply(this, a);
  } as typeof drawImage;
  return {
    acquire(kit: Kit) { leases.set(kit, null); users++; },
    release(kit: Kit) {
      const c = loose.get(kit.renderer.domElement);
      if (c) c.stage = null;
      leases.get(kit)?.();
      if (!leases.delete(kit)) return;
      if (--users) return;
      ModelStage.prototype.stepTurn = turn;
      ModelStage.prototype.draw = draw;
      if (paint && drawImage) paint.drawImage = drawImage;
      document.removeEventListener("visibilitychange", restart);
      gc?.disconnect();
      if (owned && window.__fpsMonitor === monitor) delete window.__fpsMonitor;
      live = undefined;
    },
  };
}

/**
 * 🐢 STUTTER (J, 28 Nov 2026: "check the builder for stutters … if i go model to model"): what a stage needs from the GPU
 * (the WebGL renderer and its context, the sky the model is lit by, a floating model's glow passes, and the shaders all of
 * them compiled) cost most of a second to make again on every step to the next model. A stage that closes hands them to
 * the next one instead: one spare kit of each kind is kept, and any more let go of the GPU at once.
 */
export type Kit = { renderer: THREE.WebGLRenderer; env: THREE.Texture; light: TrueLight | null; floating: boolean; sun: Sun };
export const spare: Kit[] = [];
/** How to stop listening to a spare's canvas. A spare whose picture is lost while it waits is dropped: nobody would
 *  make its sky again, so the next stage would open dark. */
const parked = new WeakMap<Kit, () => void>();
function park(kit: Kit) {
  const canvas = kit.renderer.domElement;
  const lost = () => { const at = spare.indexOf(kit); if (at >= 0) dropKit(unpark(at)); };
  canvas.addEventListener("webglcontextlost", lost);
  parked.set(kit, () => canvas.removeEventListener("webglcontextlost", lost));
  spare.push(kit);
}
function unpark(at: number): Kit {
  const kit = spare.splice(at, 1)[0]!;
  parked.get(kit)?.();
  parked.delete(kit);
  return kit;
}
export function makeKit(floating: boolean): Kit {
  const keeps = keepsPicture();
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: keeps, alpha: floating, premultipliedAlpha: true });
  if (!keeps) flushReads(renderer.domElement);
  /* ⚙ ENGINE: the sun's shadows, drawn again only when something that casts moved (engine/sun.ts). */
  /* 🔮 FABLEVIEW: on the live site a program's log is not read back after every link (three.js does by default, and each
     read waits for that program: 0.9 s of a sandbox's opening). A local dev build still reads them, so a broken shader shows. */
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const env = environmentFor(renderer, floating);
  return { renderer, env, light: floating ? new TrueLight(renderer) : null, floating, sun: new Sun() };
}
/** These textures are generated on the GPU, so a restored context needs a fresh one. */
export function environmentFor(renderer: THREE.WebGLRenderer, floating: boolean) {
  if (floating) return gradientSky(renderer);
  const pm = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  try { return pm.fromScene(room, 0.04).texture; }
  finally { room.dispose(); pm.dispose(); }
}
export function takeKit(floating: boolean): Kit {
  let at = spare.findIndex((k) => k.floating === floating);
  /* the phone's mirror was switched on or off since the spare was made: a canvas cannot change over, so a new one takes its place */
  /* nor can a lost one be used (the browser tells of a loss a moment after it happens) */
  if (at >= 0 && (spare[at]!.renderer.getContext().isContextLost() || loose.has(spare[at]!.renderer.domElement) === keepsPicture())) { dropKit(unpark(at)); at = -1; }
  const kit = at < 0 ? makeKit(floating) : unpark(at);
  if (at >= 0 && kit.light) Object.assign(kit.light.bloom, REVIEW_BLOOM);
  if (typeof window !== "undefined") (live ??= watchStages()).acquire(kit);
  return kit;
}
export function giveKit(kit: Kit) {
  live?.release(kit);
  const r = kit.renderer;
  r.setRenderTarget(null);
  r.setAnimationLoop(null);
  r.renderLists.dispose();
  r.clear();
  r.domElement.remove();
  if (!r.getContext().isContextLost() && !spare.some((k) => k.floating === kit.floating)) { park(kit); return; }
  dropKit(kit);
}
function dropKit(kit: Kit) {
  const r = kit.renderer;
  kit.light?.dispose();
  kit.sun.dispose();
  kit.env.dispose();
  r.dispose();
  r.forceContextLoss();
}
/** Everything a scene holds on the GPU (geometries, materials and their pictures), let go of. */
export function freeScene(obj: THREE.Object3D, keep?: THREE.Texture) {
  restoreAnatomyNodes(obj); /* a peeled part wears a mask: its own material back first, so it is let go of too */
  const mats = new Set<THREE.Material>();
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material;
    if (mat) for (const x of Array.isArray(mat) ? mat : [mat]) mats.add(x);
    (o as THREE.SkinnedMesh).skeleton?.dispose();
  });
  for (const mat of mats) {
    if (mat === SOLID) continue;
    for (const v of Object.values(mat)) if (v instanceof THREE.Texture && v !== keep && v !== (mat as THREE.MeshStandardMaterial).envMap) v.dispose(); /* 💎 LIGHTLAB: what metal mirrors is shared */
    mat.dispose();
  }
}

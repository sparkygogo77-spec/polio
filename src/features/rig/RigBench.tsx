"use client";
/**
 * 🦴 RIGBENCH (J, 3 Dec 2026: "create rigging software … the model viewer sandbox we have now should be our rigging
 * workspace, make it full fledged but as comprehensive and intuitive as any beginner would want it to be").
 *
 * Rig mode's panel, laid over the model's own view: the tools (each with a one-line hint), the picked bone with its
 * turn, Reset and limits, every bone by its plain name, and the keys that become a clip and a new take.
 * A first run walks four steps. The rig is rigCore.ts; what is drawn on the model is rigView.ts.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import { Bone, Brush, Wand2, ChevronDown, ChevronRight, Diamond, FlaskConical, Hand, Box, Move3d, Pause, Play, Radio, Scaling, Redo2, Rotate3d, RotateCcw, Save, Split, Trash2, Undo2, X } from "lucide-react";
import type { ModelStage } from "@/features/models/viewer";
import { RigView, type RigMode, type RigTool, type Saved } from "./rigView";
import { bindRig } from "./rigSettings";
import { barsRise, modelBox } from "@/features/models/float/clear";

const ON = "rgba(63,182,255,.38)";
const key: React.CSSProperties = { height: 22, padding: "0 6px", borderRadius: 5, fontSize: 11, fontWeight: 600, color: "#fff", border: "1px solid rgba(255,255,255,.2)", whiteSpace: "nowrap", background: "rgba(255,255,255,.08)" };
const card: React.CSSProperties = { background: "rgba(10,6,20,.9)", border: "1px solid rgba(255,255,255,.2)", borderRadius: 8, color: "#fff", pointerEvents: "auto", fontFamily: "Inter, system-ui, sans-serif" };
const GUIDE_KEY = "polio.rig.guide.v1";
const AXIS = ["#ff5a6a", "#7dff7a", "#5aa8ff"];

const TOOLS: { id: RigTool; label: string; icon: React.ReactNode; hint: string }[] = [
  { id: "pose", label: "Pose", icon: <Bone style={{ width: 12, height: 12 }} />, hint: "Drag any part: it swings from its joint and everything after it comes along. Or press a dot and drag a coloured ring. Drag beside the model to look round it." },
  { id: "reach", label: "Reach", icon: <Hand style={{ width: 12, height: 12 }} />, hint: "Drag a foot (green square), or any part of a limb: the whole limb bends to follow, like pulling a real leg." },
  { id: "weights", label: "Weights", icon: <Brush style={{ width: 12, height: 12 }} />, hint: "Colour shows how much the skin follows the picked bone: red fully, blue not at all. Drag on the model to paint." },
];
const STEPS = [
  "Press a part of the model, or a dot. Each dot is a joint: the limb after it turns round it.",
  "Drag the part: it swings from its joint and takes the rest of the limb along. Undo is always there.",
  "Press Key to keep this pose. Slide the time on, pose again, press Key again.",
  "Press Play to watch your clip, then Save take. Your model's own file is never changed.",
];

declare global { interface Window { __rig?: Record<string, (...a: never[]) => unknown> } }

export function RigBench({ stage, onClose }: { stage: () => ModelStage | null; onClose: () => void }) {
  const [view, setView] = React.useState<RigView | null>(null);
  const [, setTick] = React.useState(0);
  const [why, setWhy] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState<{ bones: boolean; limits: boolean }>({ bones: false, limits: false });
  const [step, setStep] = React.useState<number>(() => { try { return localStorage.getItem(GUIDE_KEY) ? -1 : 0; } catch { return 0; } });
  const [saved, setSaved] = React.useState<Saved | "saving" | null>(null);

  React.useEffect(() => {
    let v: RigView | null = null, raf = 0, tries = 0;
    const start = () => {
      const st = stage();
      if (!st?.root) { if (++tries < 300) raf = requestAnimationFrame(start); else setWhy("No model is open here yet."); return; }
      try { v = new RigView(st); } catch (e) { setWhy(String((e as Error).message)); return; }
      if (!v.rig.count) { v.dispose(); v = null; setWhy("This model has no bones. A rig needs a skeleton: make one in Blender (Blender key in this row), then come back."); return; }
      let queued = 0;
      v.onChange = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; setTick((n) => n + 1); }); };
      setView(v);
      unbind = bindRig(v);
    };
    let unbind = () => {};
    start();
    return () => { cancelAnimationFrame(raf); unbind(); v?.dispose(); setView(null); };
  }, [stage]);

  /* Ctrl+Z / Ctrl+Y while the pointer is not in a text box. */
  React.useEffect(() => {
    if (!view) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable) && (t as HTMLInputElement).type !== "range") return;
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ") { e.preventDefault(); if (e.shiftKey) view.rig.redo(); else view.rig.undo(); view.select(view.rig.selected); }
      else if ((e.ctrlKey || e.metaKey) && e.code === "KeyY") { e.preventDefault(); view.rig.redo(); view.select(view.rig.selected); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view]);

  /* A door for tests and chats: the same things the panel does, by name and number. */
  React.useEffect(() => {
    if (!view) return;
    const r = view.rig;
    const at = (name: string | number) => (typeof name === "number" ? name : r.indexOf(name));
    const hook = {
      state: () => ({ rigged: r.rigged, joints: r.joints().length, hover: view.hover >= 0 ? r.name(view.hover) : null, live: view.live, hitbox: view.showHit, mode: view.mode, resized: r.resized().length, kind: r.kind, bones: r.count, selected: r.selected >= 0 ? r.name(r.selected) : null, tool: view.tool, mirror: r.mirror, keys: r.keys.map((k) => k.t), time: view.time, undo: r.canUndo, redo: r.canRedo, last: r.lastStep, handles: r.handles().map((i) => r.name(i)), meshes: r.meshes.length }),
      bones: () => r.bones.map((b, i) => ({ name: b.name, plain: r.plain(i), parent: r.parent[i], twin: r.twin[i], link: r.link[i], stiff: r.stiff[i], hidden: r.hidden[i] })),
      /** 🦴 RIGFEEL: Auto-rig again; where a bone's joint and far end are; its limb; what swings with it; the worst gap between joined pieces. */
      autoRig: () => view.autoRig(),
      gizmoAt: () => view.handleAt(),
      playing: () => { const st = view.stage; return { paused: st.paused, mixer: !!st.mixer, clips: st.clips.length, all: st.allClips.length, time: st.mixer?.time ?? null }; },
      camera: () => view.stage.camera.position.toArray(),
      canvas: () => { const c = view.stage.renderer.domElement.getBoundingClientRect(); return [c.left, c.top, c.width, c.height]; },
      joint: (name: string | number) => r.jointAt(at(name), view.stage.camera.position.clone()).toArray(),
      tip: (name: string | number) => r.tipAt(at(name), view.stage.camera.position.clone()).toArray(),
      limb: (name: string | number) => { const l = r.limb(at(name)); return { tip: r.name(l.tip), joints: l.joints.map((k) => r.name(k)) }; },
      after: (name: string | number) => r.after(at(name)).map((k) => r.name(k)),
      /** 🦀 RIGSCROLL: the big sections the wheel walks on a limb (body first), one wheel step, and the glow. */
      sections: (name: string | number) => view.sections(at(name)).map((k) => r.name(k)),
      step: (dir: 1 | -1, name?: string | number) => r.name(view.stepLimb(dir, name === undefined ? view.hover : at(name))),
      glow: () => ({ at: view.glowAt(), gliding: view.gliding }),
      blue: () => view.blueNow(),
      words: (name: string | number) => r.axisWords(at(name)),
      gap: () => { const a = view.stage.camera.position.clone(), b = a.clone(); let worst = 0; r.bones.forEach((_, i) => { const l = r.link[i]!; if (l >= 0 && l !== r.parent[i] && r.tail[l] && !r.hidden[i]) worst = Math.max(worst, r.jointAt(i, a).distanceTo(r.tipAt(l, b))); }); return worst; },
      /** Where a place in the world is on screen (client pixels). */
      onScreen: (p: [number, number, number]) => { const st = view.stage, c = st.renderer.domElement.getBoundingClientRect(), q = st.camera.position.clone().set(p[0], p[1], p[2]).project(st.camera); return [c.left + ((q.x + 1) / 2) * c.width, c.top + ((1 - q.y) / 2) * c.height]; },
      select: (name: string | number) => { view.select(at(name)); return r.selected; },
      tool: (t: RigTool) => view.setTool(t),
      mirror: (on: boolean) => { r.mirror = on; view.redraw(); },
      turn: (name: string | number, x: number, y: number, z: number) => { const i = at(name); r.begin(); r.turn(i, x, y, z); r.commit(`Turn ${r.plain(i)}`); return r.turned(i); },
      turned: (name: string | number) => r.turned(at(name)),
      reach: (name: string | number, to: [number, number, number]) => view.reachTo(at(name), to),
      where: (name: string | number) => { const b = r.bones[at(name)]; return b ? Array.from(b.matrixWorld.elements.slice(12, 15)) : null; },
      /** Where a point of the mesh is now (the pose counted in): the first mesh's point `v`. */
      /** Where the part of the model that follows a bone is now: a skinned point, or the middle of the part itself. */
      follow: (name: string | number) => view.follow(at(name)),
      point: (v: number) => { const m = r.meshes[0]; if (!m) return null; const p = r.posed(m); return [p[v * 3], p[v * 3 + 1], p[v * 3 + 2]]; },
      /** The point of the first mesh that follows a bone most. */
      pointOn: (name: string | number) => { const m = r.meshes[0]; if (!m) return -1; const w = r.weights(m, at(name)); let best = -1, top = 0; w.forEach((x, v) => { if (x > top) { top = x; best = v; } }); return best; },
      screen: (name: string | number) => { const b = r.bones[at(name)], st = view.stage; if (!b) return null; const c = st.renderer.domElement.getBoundingClientRect(); const p = r.jointAt(at(name), st.camera.position.clone()).project(st.camera); return [c.left + ((p.x + 1) / 2) * c.width, c.top + ((1 - p.y) / 2) * c.height]; },
      live: (on: boolean) => view.setLive(on),
      hitbox: (on: boolean) => view.setHit(on),
      /** The capsules ⚙ PHYSICS takes: creature.reshape(window.__rig.hitboxes()). */
      hitboxes: () => r.hitboxes(),
      mode: (m: RigMode) => view.setMode(m),
      size: (name: string | number, x: number, y?: number, z?: number) => { const i = at(name); r.begin(); r.setSized(i, x, y ?? x, z ?? x); r.commit(`Resize ${r.plain(i)}`); return r.sized(i); },
      sized: (name: string | number) => r.sized(at(name)),
      reset: (name: string | number) => r.resetBone(at(name)),
      rest: () => r.resetAll(),
      limit: (name: string | number, min: [number, number, number] | null, max?: [number, number, number]) => r.setLimit(at(name), min && max ? { min, max } : null),
      key: (t?: number) => { if (typeof t === "number") view.time = t; return view.key(); },
      seek: (t: number) => view.seek(t),
      undo: () => { const l = r.undo(); view.select(r.selected); return l; },
      redo: () => { const l = r.redo(); view.select(r.selected); return l; },
      save: (name?: string) => view.save(name),
      close: () => onClose(),
    };
    window.__rig = hook as never;
    return () => { if (window.__rig === (hook as never)) delete window.__rig; };
  }, [view, onClose]);

  /* The first run moves on by what J does, not by a Next button. */
  const r = view?.rig;
  React.useEffect(() => {
    if (!r || step < 0) return;
    if (step === 0 && r.selected >= 0) setStep(1);
    else if (step === 1 && r.canUndo > 0) setStep(2);
    else if (step === 2 && r.keys.length >= 2) setStep(3);
  });
  /* 🖼 SANDFRAME (🧫 SIMTEST bug 13): the key timeline stands above the sandbox's bars and left of the right pane, never under them. */
  const [rise, setRise] = React.useState(0);
  /* 🧹 C117: the first-run line stands under the tools, never on Rest and Test; the tools wrap to more rows in a narrow view. */
  const tools = React.useRef<HTMLDivElement>(null), [under, setUnder] = React.useState(92);
  const [guide, setGuide] = React.useState({ left: 230, width: 340, drop: 0 });
  React.useLayoutEffect(() => {
    const h = stage()?.host;
    if (!h) return;
    const root = modelBox(h);
    // RateCorner is a sibling of the model. Its full-width wrapper is
    // transparent, so only reserve the actual drawer's column.
    const drawer = h.closest("[data-float-model]")?.nextElementSibling?.querySelector("[data-rate-drawer]");
    const look = () => {
      const host = h.getBoundingClientRect(), u = (tools.current?.offsetHeight ?? 76) + 16;
      setUnder(u);
      setRise(barsRise(root, host.bottom, "[data-model-play],[data-model-play-scrub]"));
      const panel = drawer?.getBoundingClientRect();
      const start = 230; // bone list plus its gutters
      const end = panel?.width ? Math.min(host.right, panel.left) - host.left - 8 : host.width - 8;
      const below = panel && end - start < 200;
      const right = below ? host.width - 8 : end;
      const width = Math.min(340, Math.max(0, right - start));
      const left = Math.max(start, Math.min((host.width - width) / 2, right - width));
      const drop = below ? Math.max(0, panel.bottom - host.top + 8 - u) : 0;
      setGuide(g => g.left === left && g.width === width && g.drop === drop ? g : { left, width, drop });
    };
    look();
    const sizes = new ResizeObserver(look);
    sizes.observe(h);
    if (tools.current) sizes.observe(tools.current);
    if (drawer) sizes.observe(drawer);
    const t = window.setInterval(look, 400);
    return () => { sizes.disconnect(); window.clearInterval(t); };
  }, [stage, view]);
  const endGuide = () => { setStep(-1); try { localStorage.setItem(GUIDE_KEY, "1"); } catch { /* this tab only */ } };

  const host = stage()?.host ?? null;
  if (!host) return null;
  const stop = { onPointerDown: (e: React.PointerEvent) => e.stopPropagation(), onPointerUp: (e: React.PointerEvent) => e.stopPropagation(), onWheel: (e: React.WheelEvent) => e.stopPropagation(), onDoubleClick: (e: React.MouseEvent) => e.stopPropagation() };

  if (!view || !r) {
    return createPortal(
      <div data-rig="" data-rig-empty="" {...stop} style={{ ...card, position: "absolute", left: 8, top: 8, zIndex: 6, padding: "6px 8px", fontSize: 12, maxWidth: 360 }} className="flex items-center gap-2">
        <span>{why ?? "Reading the skeleton…"}</span>
        <button type="button" data-rig-close="" aria-label="Leave Rig mode" title="Leave Rig mode" className="tactile inline-flex items-center" style={key} onClick={onClose}><X style={{ width: 12, height: 12 }} /></button>
      </div>, host);
  }

  const sel = r.selected, tool = TOOLS.find((t) => t.id === view.tool)!;
  const turned = sel >= 0 ? r.turned(sel) : [0, 0, 0];
  const words = sel >= 0 ? r.axisWords(sel) : (["Tilt", "Twist", "Swing"] as const);
  const WORD: Record<string, string> = { Lift: "raises and lowers it from this joint", Swing: "swings it side to side from this joint", Twist: "rolls it round its own length", Tilt: "tips it" };
  const carried = sel >= 0 ? r.after(sel).filter((k) => !r.hidden[k]).length : 0;
  const joints = r.joints();
  const hov = view.hover;
  const sized = sel >= 0 ? r.sized(sel) : [1, 1, 1];
  const resized = r.resized().length;
  const limit = sel >= 0 ? r.limits.get(sel) ?? null : null;
  const span = Math.max(2, Math.ceil(r.duration + 1));
  const depth = (i: number) => { let d = 0; for (let p = r.link[i]!; p >= 0; p = r.link[p]!) if (r.shown(p)) d++; return d; };
  const doSave = async () => { setSaved("saving"); const s = await view.save(); setSaved(s); if (s.ok && step === 3) endGuide(); };

  return createPortal(
    <div data-rig="" data-rig-tool={view.tool} style={{ position: "absolute", inset: 0, zIndex: 6, pointerEvents: "none", fontFamily: "Inter, system-ui, sans-serif" }}>
      {/* The tools, top left; a one-line hint under them. */}
      <div ref={tools} data-rig-tools="" {...stop} style={{ ...card, position: "absolute", left: 8, top: 8, padding: 5, maxWidth: "calc(100% - 16px)" }}>
        <div role="group" aria-label="Rig tools" className="flex flex-wrap items-center gap-1">
          {TOOLS.filter((t) => t.id !== "weights" || r.meshes.length > 0).map((t) => (
            <button key={t.id} type="button" data-rig-tool-key={t.id} aria-pressed={view.tool === t.id} title={t.hint} className="tactile inline-flex items-center gap-1" style={{ ...key, background: view.tool === t.id ? ON : key.background }} onClick={() => view.setTool(t.id)}>{t.icon}{t.label}</button>
          ))}
          {view.tool === "pose" ? (
            <button type="button" data-rig-mode={view.mode} title={view.mode === "rotate" ? "Turning the bone. Press to move it instead." : view.mode === "translate" ? "Moving the bone. Press to resize it instead." : "Resizing the bone and what hangs on it (drag a cube; the middle one keeps its shape). Press to turn it instead."} className="tactile inline-flex items-center gap-1" style={key} onClick={() => view.setMode(view.mode === "rotate" ? "translate" : view.mode === "translate" ? "scale" : "rotate")}>
              {view.mode === "rotate" ? <Rotate3d style={{ width: 12, height: 12 }} /> : view.mode === "translate" ? <Move3d style={{ width: 12, height: 12 }} /> : <Scaling style={{ width: 12, height: 12 }} />}{view.mode === "rotate" ? "Turn" : view.mode === "translate" ? "Move" : "Size"}
            </button>
          ) : null}
          <button type="button" data-rig-mirror={r.mirror ? "on" : "off"} aria-pressed={r.mirror} title="Mirror: what you do to a left bone happens to its right twin (shown green)" className="tactile inline-flex items-center gap-1" style={{ ...key, background: r.mirror ? "rgba(93,255,168,.22)" : key.background, border: `1px solid ${r.mirror ? "rgba(93,255,168,.6)" : "rgba(255,255,255,.2)"}` }} onClick={() => { r.mirror = !r.mirror; view.redraw(); setTick((n) => n + 1); }}>
            <Split style={{ width: 12, height: 12 }} />Mirror
          </button>
          <button type="button" data-rig-auto={r.rigged ? "done" : "no"} title={r.rigged ? `Auto-rig did this for you: ${r.rigged.limbs} limbs, ${r.rigged.joints} joints, ${r.rigged.limits} joints with limits, ${r.rigged.pairs} left and right pairs${r.rigged.rest ? ", resting in its idle pose" : ""}. Press to work it out again (your pose goes back to rest).` : "Auto-rig: works out the limbs, joints, how far each may bend, and left and right pairs from the model itself, so you only drag a foot"} className="tactile inline-flex items-center gap-1" style={{ ...key, background: r.rigged ? "rgba(93,255,168,.22)" : "rgba(255,214,120,.25)", border: `1px solid ${r.rigged ? "rgba(93,255,168,.6)" : "rgba(255,214,120,.7)"}` }} onClick={() => { view.autoRig(); setTick((n) => n + 1); }}><Wand2 style={{ width: 12, height: 12 }} />{r.rigged ? "Rigged" : "Auto-rig"}</button>
          <button type="button" data-rig-live={view.live ? "on" : "off"} aria-pressed={view.live} title={view.live ? "Watching live: the creature is alive and its rig moves with it. Press a part, or here, to hold it still and pose." : "Watch live: the creature comes back to life right here and you watch its rig move with it"} className="tactile inline-flex items-center gap-1" style={{ ...key, background: view.live ? ON : key.background }} onClick={() => view.setLive(!view.live)}><Radio style={{ width: 12, height: 12 }} />{view.live ? "Watching live" : "Watch live"}</button>
          <button type="button" data-rig-hitbox={view.showHit ? "on" : "off"} aria-pressed={view.showHit} title="Hitbox: the solid shape of each part (green), as the physics takes it. It follows the pose and every resize." className="tactile inline-flex items-center gap-1" style={{ ...key, background: view.showHit ? "rgba(93,255,168,.22)" : key.background, border: `1px solid ${view.showHit ? "rgba(93,255,168,.6)" : "rgba(255,255,255,.2)"}` }} onClick={() => view.setHit(!view.showHit)}><Box style={{ width: 12, height: 12 }} />Hitbox</button>
          <button type="button" data-rig-undo="" disabled={!r.canUndo} title={r.canUndo ? `Undo: ${r.lastStep} (Ctrl+Z)` : "Nothing to undo"} aria-label="Undo" className="tactile inline-flex items-center" style={{ ...key, opacity: r.canUndo ? 1 : 0.4 }} onClick={() => { r.undo(); view.select(r.selected); }}><Undo2 style={{ width: 12, height: 12 }} /></button>
          <button type="button" data-rig-redo="" disabled={!r.canRedo} title="Redo (Ctrl+Y)" aria-label="Redo" className="tactile inline-flex items-center" style={{ ...key, opacity: r.canRedo ? 1 : 0.4 }} onClick={() => { r.redo(); view.select(r.selected); }}><Redo2 style={{ width: 12, height: 12 }} /></button>
          <button type="button" data-rig-rest="" title={r.kind === "parts" ? "Rest pose: every part back to how it was when you opened Rig (one Undo brings your pose back)" : "Rest pose: every bone back to how the model was made (one Undo brings your pose back)"} className="tactile inline-flex items-center gap-1" style={key} onClick={() => { r.resetAll(); view.select(r.selected); }}><RotateCcw style={{ width: 12, height: 12 }} />Rest</button>
          <button type="button" data-rig-test="" disabled title="Test the rig (drop it, ragdoll it, walk it): arrives with the physics engine, which is still being built" className="inline-flex items-center gap-1" style={{ ...key, opacity: 0.45 }}><FlaskConical style={{ width: 12, height: 12 }} />Test</button>
          <button type="button" data-rig-close="" aria-label="Leave Rig mode" title="Leave Rig mode: the model plays again. Keys not saved as a take are lost." className="tactile inline-flex items-center" style={{ ...key, background: "rgba(255,146,56,.25)", border: "1px solid rgba(255,146,56,.6)" }} onClick={onClose}><X style={{ width: 12, height: 12 }} /></button>
        </div>
        <div data-rig-hint="" style={{ fontSize: 11, marginTop: 4, color: "#cfe9ff", maxWidth: 440 }}>{view.live ? "Watching live: the lines and dots are the rig, moving as the creature moves. Press any part to hold it still and pose it." : tool.hint}</div>
        {r.rigged && r.kind === "parts" ? <div data-rig-report="" style={{ fontSize: 11, marginTop: 2, color: "#5dffa8", maxWidth: 440 }}>Rigged for you: {r.rigged.limbs} limbs, {r.rigged.joints} joints{r.rigged.pairs ? ", left and right paired" : ""}{r.rigged.limits ? ", bends kept natural" : ""}.</div> : null}
        {view.tool === "weights" ? (
          <div data-rig-brush="" className="flex flex-wrap items-center gap-2" style={{ fontSize: 11, marginTop: 4 }}>
            <button type="button" data-rig-brush-add={view.brush.add ? "on" : "off"} title={view.brush.add ? "Painting on: the skin follows this bone more. Press to take away." : "Taking away: the skin follows this bone less. Press to paint on."} className="tactile" style={{ ...key, background: view.brush.add ? "rgba(255,90,60,.35)" : "rgba(60,90,255,.4)" }} onClick={() => { view.brush.add = !view.brush.add; setTick((n) => n + 1); }}>{view.brush.add ? "Paint on" : "Take away"}</button>
            <label className="inline-flex items-center gap-1" title="How wide the brush is">Size<input data-rig-brush-size="" type="range" min={0.03} max={0.6} step={0.01} value={view.brush.size} style={{ width: 70 }} onChange={(e) => { view.brush.size = Number(e.target.value); setTick((n) => n + 1); }} /></label>
            <label className="inline-flex items-center gap-1" title="How much one pass changes">Strength<input data-rig-brush-strength="" type="range" min={0.02} max={1} step={0.01} value={view.brush.strength} style={{ width: 70 }} onChange={(e) => { view.brush.strength = Number(e.target.value); setTick((n) => n + 1); }} /></label>
            <span title="Brush changes show here and undo, but a saved take keeps the model's own weights for now" style={{ color: "#ffd678" }}>Not kept in a saved take yet</span>
          </div>
        ) : null}
      </div>

      {/* What is under the pointer, beside it. */}
      {hov >= 0 && view.tool !== "weights" ? (
        <div data-rig-hover={r.name(hov)} style={{ ...card, position: "absolute", left: Math.max(4, view.hoverAt.x + 14), top: Math.max(4, view.hoverAt.y + 14), padding: "2px 6px", fontSize: 11, pointerEvents: "none", whiteSpace: "nowrap", border: "1px solid rgba(255,243,168,.7)" }}>
          <b style={{ color: "#fff3a8" }}>{r.plain(hov)}</b>{" "}
          {view.tool === "reach" && r.chain(hov).length ? "drag: the whole limb follows" : (() => { const k = r.after(hov).filter((x) => !r.hidden[x]).length; return k ? `drag to swing it; ${k} part${k === 1 ? "" : "s"} follow` : "drag to swing it"; })()}
        </div>
      ) : null}

      {/* The first run: one line at a time, moved on by doing. */}
      {step >= 0 ? (
        <div data-rig-guide={step + 1} {...stop} style={{ ...card, position: "absolute", left: Math.max(236, guide.left), top: under + guide.drop, width: guide.width, padding: "6px 8px", fontSize: 12, maxWidth: 340, border: "1px solid rgba(93,255,168,.6)" }} className="flex items-center gap-2">
          <b style={{ color: "#5dffa8", whiteSpace: "nowrap" }}>{step + 1} of {STEPS.length}</b>
          <span>{STEPS[step]}</span>
          <button type="button" data-rig-guide-skip="" aria-label="Close the guide" title="Close the guide (it will not come back)" className="tactile inline-flex shrink-0 items-center" style={key} onClick={endGuide}><X style={{ width: 12, height: 12 }} /></button>
        </div>
      ) : null}

      {/* The picked bone, right. */}
      <div {...stop} data-rig-bone={sel >= 0 ? r.name(sel) : ""} style={{ ...card, position: "absolute", left: 8, top: Math.max(92, under), width: 214, padding: 6, fontSize: 11, maxHeight: `calc(100% - ${Math.max(92, under) + 58 + rise}px)`, overflowY: "auto" }}>
        {sel >= 0 ? (
          <>
            <div className="flex items-center gap-1">
              <b data-rig-bone-name="" title={`In the file: ${r.name(sel)}`} className="min-w-0 flex-1 truncate" style={{ fontSize: 12.5, color: "#ffb672" }}>{r.plain(sel)}</b>
              <button type="button" data-rig-reset="" title="Reset: this bone back to its rest pose (its twin too while Mirror is on)" className="tactile inline-flex items-center gap-1" style={key} onClick={() => { r.resetBone(sel); view.select(sel); }}><RotateCcw style={{ width: 11, height: 11 }} />Reset</button>
            </div>
            <div data-rig-carries="" style={{ color: "#ffc48a", marginTop: 1 }}>{carried ? `Turns from its joint. ${carried} part${carried === 1 ? "" : "s"} after it come${carried === 1 ? "s" : ""} along.` : "Turns from its joint."}</div>
            {words.map((label, a) => (
              <label key={a} data-rig-word={label} className="flex items-center gap-1" style={{ marginTop: 3 }} title={`${label}: ${WORD[label] ?? ""} (the ${["red", "green", "blue"][a]} ring), in degrees away from rest`}>
                <span style={{ width: 34, color: AXIS[a], fontWeight: 700 }}>{label}</span>
                <input data-rig-turn={a} type="range" min={-180} max={180} step={1} value={Math.round(turned[a]!)} style={{ flex: 1, minWidth: 0, accentColor: AXIS[a] }}
                  onPointerDown={() => r.begin()} onPointerUp={() => { r.commit(`Turn ${r.plain(sel)}`); view.select(sel); }}
                  onChange={(e) => { const t = r.turned(sel); t[a] = Number(e.target.value); r.setTurned(sel, t[0], t[1], t[2]); }} />
                <span style={{ width: 30, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{Math.round(turned[a]!)}°</span>
              </label>
            ))}
            <label className="flex items-center gap-1" style={{ marginTop: 3 }} title="Size: this part, and what hangs on it, beside how it was made (1 = as made). Its hitbox follows. Saved into the take for good.">
              <span style={{ width: 34, fontWeight: 700, color: "#5dffa8" }}>Size</span>
              <input data-rig-size="" type="range" min={0.2} max={3} step={0.05} value={Math.round(((sized[0]! + sized[1]! + sized[2]!) / 3) * 100) / 100} style={{ flex: 1, minWidth: 0, accentColor: "#5dffa8" }}
                onPointerDown={() => r.begin()} onPointerUp={() => { r.commit(`Resize ${r.plain(sel)}`); view.select(sel); }}
                onChange={(e) => r.setSized(sel, Number(e.target.value))} />
              <span style={{ width: 30, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{((sized[0]! + sized[1]! + sized[2]!) / 3).toFixed(2)}×</span>
            </label>
            <button type="button" data-rig-limits-open="" aria-expanded={open.limits} title="Limits: how far this joint may turn, so a knee cannot bend backwards. Drawn as arcs on the model." className="tactile flex w-full items-center gap-1" style={{ marginTop: 5, fontWeight: 700, color: limit ? "#5dffa8" : "#fff" }} onClick={() => setOpen((o) => ({ ...o, limits: !o.limits }))}>
              {open.limits ? <ChevronDown style={{ width: 12, height: 12 }} /> : <ChevronRight style={{ width: 12, height: 12 }} />}Limits{limit ? " on" : ""}
            </button>
            {open.limits ? (
              <div data-rig-limits="">
                <button type="button" data-rig-limit={limit ? "on" : "off"} aria-pressed={!!limit} title={limit ? "This joint is limited. Press to let it turn freely." : "Press to limit this joint (starts at 45° each way; slide to change)"} className="tactile" style={{ ...key, marginTop: 3, background: limit ? "rgba(93,255,168,.22)" : key.background }}
                  onClick={() => r.setLimit(sel, limit ? null : { min: [-45, -45, -45], max: [45, 45, 45] })}>{limit ? "Limited" : "Free: press to limit"}</button>
                {limit ? words.map((label, a) => (
                  <div key={a} className="flex items-center gap-1" style={{ marginTop: 3 }}>
                    <span style={{ width: 34, color: AXIS[a], fontWeight: 700 }}>{label}</span>
                    <input data-rig-limit-min={a} aria-label={`${label}: least`} title="Least" type="range" min={-180} max={0} step={5} value={limit.min[a]} style={{ flex: 1, minWidth: 0, accentColor: AXIS[a] }} onChange={(e) => { const l = { min: [...limit.min], max: [...limit.max] } as typeof limit; l.min[a] = Number(e.target.value); r.setLimit(sel, l); }} />
                    <input data-rig-limit-max={a} aria-label={`${label}: most`} title="Most" type="range" min={0} max={180} step={5} value={limit.max[a]} style={{ flex: 1, minWidth: 0, accentColor: AXIS[a] }} onChange={(e) => { const l = { min: [...limit.min], max: [...limit.max] } as typeof limit; l.max[a] = Number(e.target.value); r.setLimit(sel, l); }} />
                    <span style={{ width: 52, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{limit.min[a]}…{limit.max[a]}</span>
                  </div>
                )) : null}
              </div>
            ) : null}
          </>
        ) : <div data-rig-none="" style={{ color: "#cfe9ff" }}>Nothing picked. Press a part of the model, or pick a joint below.</div>}
        <button type="button" data-rig-bones-open="" aria-expanded={open.bones} title="Every joint of this model, by name" className="tactile flex w-full items-center gap-1" style={{ marginTop: 5, fontWeight: 700 }} onClick={() => setOpen((o) => ({ ...o, bones: !o.bones }))}>
          {open.bones ? <ChevronDown style={{ width: 12, height: 12 }} /> : <ChevronRight style={{ width: 12, height: 12 }} />}All {joints.length} joints
        </button>
        {open.bones ? (
          <div data-rig-bones="" style={{ maxHeight: 220, overflowY: "auto", marginTop: 2 }}>
            {joints.map((i) => { const b = r.bones[i]!; return (
              <button key={b.uuid} type="button" data-rig-bone-row={b.name} aria-pressed={i === sel} title={`In the file: ${b.name}`} className="block w-full truncate text-left" style={{ padding: "1px 4px", paddingLeft: 4 + Math.min(8, depth(i)) * 7, borderRadius: 4, background: i === sel ? "rgba(255,146,56,.3)" : i === (r.mirror ? r.twin[sel] : -2) ? "rgba(93,255,168,.18)" : "transparent" }} onClick={() => view.select(i)}>{r.plain(i)}</button>
            ); })}
          </div>
        ) : null}
      </div>

      {/* The keys: a pose kept at a time. Two or more make a clip. */}
      <div {...stop} data-rig-timeline="" data-keys={r.keys.length} style={{ ...card, position: "absolute", left: 8, right: "max(var(--pane-right, 8px), var(--rate-low, 0px))", bottom: rise + 8, padding: 5, fontSize: 11 }} className="flex items-center gap-1.5">
        <button type="button" data-rig-key="" title="Key: keep the pose as it is now at this time. Two keys or more make a clip." className="tactile inline-flex items-center gap-1" style={{ ...key, background: "rgba(255,214,120,.2)", border: "1px solid rgba(255,214,120,.55)" }} onClick={() => view.key()}><Diamond style={{ width: 11, height: 11 }} />Key</button>
        <button type="button" data-rig-play={view.playing ? "on" : "off"} disabled={r.keys.length < 2} title={r.keys.length < 2 ? "Play needs two keys" : view.playing ? "Stop" : "Play your clip, round and round"} aria-label={view.playing ? "Stop" : "Play"} className="tactile inline-flex items-center" style={{ ...key, opacity: r.keys.length < 2 ? 0.4 : 1, background: view.playing ? ON : key.background }} onClick={() => view.play()}>{view.playing ? <Pause style={{ width: 12, height: 12 }} /> : <Play style={{ width: 12, height: 12 }} />}</button>
        <div className="relative min-w-0 flex-1" style={{ height: 22 }}>
          <input data-rig-time="" aria-label="Time" title="Time: slide to see the clip at that moment. Pose, then Key, to keep a pose here." type="range" min={0} max={span} step={1 / 24} value={Math.min(span, view.time)} style={{ position: "absolute", inset: 0, width: "100%", accentColor: "#3fb6ff" }} onChange={(e) => { view.play(false); if (r.keys.length) view.seek(Number(e.target.value)); else { view.time = Number(e.target.value); setTick((n) => n + 1); } }} />
          {r.keys.map((k, i) => (
            <button key={`${k.t}-${i}`} type="button" data-rig-key-at={k.t} aria-label={`Key at ${k.t.toFixed(2)} seconds`} title={`Key at ${k.t.toFixed(2)} s: press to go to it`} style={{ position: "absolute", left: `calc(${(k.t / span) * 100}% - 5px)`, top: -3, width: 10, height: 10, transform: "rotate(45deg)", background: Math.abs(k.t - view.time) < 0.02 ? "#ff9238" : "#ffd678", border: "1px solid #000", pointerEvents: "auto" }} onClick={() => { view.play(false); view.seek(k.t); }} />
          ))}
        </div>
        <span data-rig-time-now="" style={{ width: 40, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{view.time.toFixed(2)} s</span>
        {(() => { const at = r.keys.findIndex((k) => Math.abs(k.t - view.time) < 0.02); return at >= 0 ? (
          <button type="button" data-rig-key-drop="" aria-label="Remove this key" title="Remove the key at this time" className="tactile inline-flex items-center" style={key} onClick={() => r.dropKey(at)}><Trash2 style={{ width: 11, height: 11 }} /></button>
        ) : null; })()}
        <button type="button" data-rig-save="" disabled={(!r.keys.length && !resized) || saved === "saving"} title={r.keys.length || resized ? "Save take: your keys become a clip, and resized parts keep their new size, in a NEW file beside the model (name.rig-01.glb). The model's own file is never changed." : "Save take needs a key or a resized part first"} className="tactile inline-flex items-center gap-1" style={{ ...key, opacity: r.keys.length || resized ? 1 : 0.4, background: "rgba(93,255,168,.22)", border: "1px solid rgba(93,255,168,.6)" }} onClick={() => void doSave()}><Save style={{ width: 12, height: 12 }} />{saved === "saving" ? "Saving…" : "Save take"}</button>
        {saved && saved !== "saving" ? (
          <span data-rig-saved={saved.ok ? saved.where : "no"} title={saved.ok && saved.skipped ? `${saved.skipped} moving bones were not found in the file and were left out` : undefined} className="truncate" style={{ maxWidth: 240, color: saved.ok ? "#5dffa8" : "#ff8a7a" }}>
            {saved.ok ? (saved.where === "helper" ? `Saved as ${saved.name}${saved.clip ? ` (clip “${saved.clip}”)` : ""}${saved.resized ? `, ${saved.resized} resized` : ""}` : `Downloaded ${saved.name}: put it beside the model`) : saved.error}
          </span>
        ) : null}
      </div>
    </div>, host);
}

"use client";
/**
 * 🎯 SANDSELECT (J, 10 Dec 2026: "markup in the sandbox should first start with a selection tool that lets me select
 * things and if i scroll it starts from the very smallest of whatever it is my cursor could be selecting and hovering on
 * and scrolling down makes it the bigger option, i should be able to select trees and lakes and the water beds under or
 * just most things"): Mark models opens on Select. The pointer lights the smallest thing under it (a block, a leaf, a
 * creature's part); the wheel down lights the next bigger thing it is part of (the trunk, the tree, the wood; the lake,
 * its bed; the whole creature), up the smaller; a click makes it a mark (its box in the mark's colour, its name in the
 * words). Draw puts Mark up's pen back. A drag still turns the camera; Shift + wheel still spins.
 *
 * World things come from `things.ts` (the blocks); creatures and their parts from the scene's meshes, whichever the
 * pointer meets first.
 */
import * as React from "react";
import * as THREE from "three";
import type { ModelStage } from "../viewer";
import { partName } from "../viewer";
import type { Mark3d } from "@/features/markup/model/session";
import { cellsOf, ladder, march, sizeWords, type Cells, type Thing } from "./things";
import { Glow } from "./glow";
import { alreadyLit, HeldGlow, heldRungs, type HeldRung } from "./held";
import { PICKABLE_INSTANCED, instanceRungs } from "./instances";
import { worldBodies } from "../stage/targets";

export type SelectMode = "select" | "draw";

/** One rung of what the pointer could select: a world thing (blocks) or a scene object (a creature or a part of it). */
export type Rung = { what: string; kind: string; size: string; box: THREE.Box3; blocks?: number; thing?: Thing; obj?: THREE.Object3D; parts?: string[] };

const plainName = (n: string) => n.replace(/\.(glb|gltf|blend)$/i, "").replace(/[_\-.]+/g, " ").replace(/ mesh$/i, "").replace(/\s+/g, " ").trim();

/** The scene objects that are creatures (or the person): each with the name it goes by. */
export function bodies(st: ModelStage, model: string): { root: THREE.Object3D; name: string }[] {
  const out: { root: THREE.Object3D; name: string }[] = [];
  if (st.root) out.push({ root: st.root, name: plainName(model) || "model" });
  for (const g of st.guests ?? []) out.push({ root: g.root, name: plainName(g.name) || "creature" });
  /* 🔨 ANVIL: the anvil, and what lies on it when it is not the view's own model */
  if (st.anvil?.now && st.anvil.now.root !== st.root) out.push({ root: st.anvil.now.root, name: plainName(st.anvil.now.name) || "item" });
  if (st.anvil) out.push({ root: st.anvil.block, name: "anvil" });
  if (st.world?.person) out.push({ root: st.world.person, name: st.world.person.userData.name ? `villager ${st.world.person.userData.name}` : "person (1.8 blocks)" });
  const mobs = (st.gen as unknown as { mobs?: { list: { kind: string; root: THREE.Object3D }[] } } | null)?.mobs;
  for (const s of mobs?.list ?? []) out.push({ root: s.root, name: plainName(s.kind) });
  /* 🌍 SANDWORLD (note 63: "these villagers cant be selected for some reason when everything should"): the round's villagers and the zombies */
  out.push(...worldBodies(st));
  return out;
}

export const shown = (o: THREE.Object3D | null) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

export function boxOfObj(o: THREE.Object3D): THREE.Box3 {
  let verts = 0;
  o.traverse((x) => { const g = (x as THREE.Mesh).geometry; if (g?.attributes?.position) verts += g.attributes.position.count; });
  return new THREE.Box3().setFromObject(o, verts < 30000);
}

/** The rungs for a mesh the pointer met: the part, the bigger parts it sits in, the whole creature. */
export function objectRungs(mesh: THREE.Object3D, body: { root: THREE.Object3D; name: string }): Rung[] {
  const out: Rung[] = [];
  let last = 0;
  const chain: THREE.Object3D[] = [];
  for (let o: THREE.Object3D | null = mesh; o; o = o.parent) { chain.push(o); if (o === body.root) break; }
  for (const o of chain) {
    const top = o === body.root;
    const named = top || o === mesh || (o.name && !/^(Mesh|Object|node|Scene|Armature|root)?_?\d*$/i.test(o.name) && !(o as THREE.Bone).isBone);
    if (!named) continue;
    const box = boxOfObj(o);
    if (box.isEmpty()) continue;
    const s = box.getSize(new THREE.Vector3());
    const vol = Math.max(1e-9, s.x * s.y * s.z);
    if (!top && out.length && vol < last * 1.08) continue;
    if (top && out.length && vol < last * 1.08) out.pop();
    last = vol;
    /* a part with no name of its own (only the creature's) is "a part of" it */
    const own = partName(o);
    const part = own === body.root.name || own === "unnamed part" ? "" : plainName(own);
    if (!top && !part) continue;
    out.push(top
      ? { what: `the ${body.name}`, kind: "creature", size: `${Math.max(s.x, s.y, s.z).toFixed(1)} blocks big`, box, obj: o }
      : { what: `the ${part} of the ${body.name}`, kind: "part", size: `${Math.max(s.x, s.y, s.z).toFixed(1)} blocks`, box, obj: o, parts: [partName(o)] });
  }
  return out;
}

export function thingRung(t: Thing): Rung {
  const box = new THREE.Box3(new THREE.Vector3(...t.box.min), new THREE.Vector3(...t.box.max));
  return { what: t.what, kind: t.kind, size: sizeWords(t), box, blocks: t.count, thing: t };
}

/** The box's outline on the screen (client px): the rectangle round its corners in front of the camera. */
export function outline(st: ModelStage, b: THREE.Box3): [number, number][] {
  const xs: number[] = [], ys: number[] = [];
  for (let i = 0; i < 8; i++) {
    const s = st.toScreen(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));
    if (s.front) { xs.push(s.x); ys.push(s.y); }
  }
  const r = st.renderer.domElement.getBoundingClientRect();
  if (!xs.length) return [[r.left, r.top], [r.right, r.top], [r.right, r.bottom], [r.left, r.bottom]];
  const cl = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const x0 = cl(Math.min(...xs), r.left, r.right), x1 = cl(Math.max(...xs), r.left, r.right), y0 = cl(Math.min(...ys), r.top, r.bottom), y1 = cl(Math.max(...ys), r.top, r.bottom);
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
}

type Lit = { rungs: Rung[]; at: number; key: string; x: number; y: number };

/**
 * The select tool on one model's view. `on`: Mark models is open on Select. The wrap passes Mark up's layer
 * (`data-markup-pass="whole"`) while it is on, so the pointer reaches the view.
 */
export function SelectTool({ on, stage, mark, wrap, model }: { on: boolean; stage: () => ModelStage | null; mark: Mark3d | null; wrap: React.RefObject<HTMLDivElement | null>; model: string }) {
  const [lit, setLit] = React.useState<Lit | null>(null);
  const [flash, setFlash] = React.useState<string>("");
  const litRef = React.useRef<Lit | null>(null);
  const markRef = React.useRef(mark);
  markRef.current = mark;

  React.useEffect(() => {
    const el = wrap.current;
    const st = stage();
    if (!on || !el || !st) return;
    const had = el.getAttribute("data-markup-pass");
    el.setAttribute("data-markup-pass", "whole");
    el.setAttribute("data-sandselect", "on");
    const canvas = st.renderer.domElement;
    const cursorWas = canvas.style.cursor;
    canvas.style.cursor = "crosshair";
    const glow = new Glow();
    st.scene.add(glow.group);
    const inHand = new HeldGlow(), heldOf = (r: Rung | null | undefined) => (r && "held" in r ? (r as HeldRung) : null);
    let cells: Cells | null = null, cellsOfGen: unknown = null;
    const cellsNow = (): Cells | null => {
      const gen = st.gen as unknown as { world?: Parameters<typeof cellsOf>[0]; ground?: string; seed?: number } | null;
      if (!gen?.world) return null;
      if (cellsOfGen !== gen) { cellsOfGen = gen; cells = cellsOf(gen.world, gen.ground === "sea" || gen.ground === "land" ? { ground: gen.ground, seed: gen.seed ?? 5 } : null); }
      return cells;
    };
    const set = (l: Lit | null) => {
      const prev = litRef.current;
      const r = l?.rungs[l.at] ?? null, held = heldOf(r);
      litRef.current = l; setLit(l);
      if (!r?.obj || r.obj !== (prev && prev.rungs[prev.at]?.obj)) {
        glow.tint(null);
        // Keep whole models selectable by label without skinning every surface.
        let covered = !!r?.obj && (r.obj === st.root || r.obj === st.anvil?.now?.root);
        if (!covered) r?.obj?.traverseVisible(o => { if (alreadyLit(o)) covered = true; });
        glow.show(held || covered ? null : r);
      }
      inHand.show(st, held);
      st.dirty = true;
    };

    /** Everything the pointer could select at a spot, smallest first (the nearer of a creature and the world). */
    const rungsAt = (x: number, y: number): { rungs: Rung[]; key: string } | null => {
      /* 🔫 GUNHAND: your hands are drawn over the world, so they are met first */
      const own = heldRungs(st, x, y);
      if (own) return own;
      const ray = st.rayAt(x, y);
      const rc = new THREE.Raycaster(ray.origin, ray.direction, 0, 400);
      const bs = bodies(st, model);
      const meshHit = rc.intersectObjects(bs.map((b) => b.root), true).find((h) => {
        const o = h.object as THREE.Mesh;
        return o.isMesh && !(o as unknown as THREE.InstancedMesh).isInstancedMesh && shown(o);
      });
      const c = cellsNow();
      const block = c ? march(c, ray.origin.toArray(), ray.direction.toArray(), 220) : null;
      const blockDist = block ? (block.through?.dist ?? block.dist) : Infinity;
      if (meshHit && meshHit.distance <= blockDist + 0.5) {
        const body = bs.find((b) => { for (let o: THREE.Object3D | null = meshHit.object; o; o = o.parent) if (o === b.root) return true; return false; })!;
        const rungs = objectRungs(meshHit.object, body);
        if (rungs.length) return { rungs, key: `o:${meshHit.object.uuid}` };
      }
      /* 🧺 LEFTOVERS: fish and the generated land's plants are one InstancedMesh each; met before the block behind them */
      const many: THREE.InstancedMesh[] = [];
      st.scene.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh && PICKABLE_INSTANCED[o.name] && shown(o)) many.push(o as THREE.InstancedMesh); });
      const instHit = many.length ? rc.intersectObjects(many, false).find((h) => h.instanceId != null) : undefined;
      if (instHit && instHit.distance <= blockDist + 0.5 && (!meshHit || instHit.distance < meshHit.distance)) {
        const im = instHit.object as THREE.InstancedMesh;
        const fish = (st as unknown as { fish?: { mesh: THREE.InstancedMesh; list: { school: number }[] } | null }).fish;
        const groupOf = fish && fish.mesh === im ? (j: number) => fish.list[j]?.school ?? -1 : undefined;
        const ir = instanceRungs(im, instHit.instanceId!, groupOf);
        const k = `i:${ir[0]!.key}`;
        if (litRef.current?.key === k) return { rungs: litRef.current.rungs, key: k };
        const rungs: Rung[] = ir.map((r) => ({ what: r.what, kind: r.kind, size: r.size, box: r.box, blocks: r.count }));
        if (block && c) rungs.push(...ladder(c, block).map(thingRung).filter((r) => r.box.getSize(new THREE.Vector3()).length() > rungs[rungs.length - 1]!.box.getSize(new THREE.Vector3()).length()));
        return { rungs, key: k };
      }
      if (block && c) {
        const k = `b:${block.cell.join(",")}:${block.through?.cell.join(",") ?? ""}`;
        if (litRef.current?.key === k) return { rungs: litRef.current.rungs, key: k };
        return { rungs: ladder(c, block).map(thingRung), key: k };
      }
      return null;
    };
    const hover = (x: number, y: number) => {
      const got = rungsAt(x, y);
      if (!got || !got.rungs.length) { set(null); return; }
      const was = litRef.current;
      /* the same thing under the pointer keeps the size the wheel chose; a new one starts from the smallest */
      set({ rungs: got.rungs, at: was && was.key === got.key ? Math.min(was.at, got.rungs.length - 1) : 0, key: got.key, x, y });
    };
    const step = (by: number) => {
      const l = litRef.current;
      if (!l) return;
      const at = Math.max(0, Math.min(l.rungs.length - 1, l.at + by));
      if (at !== l.at) set({ ...l, at });
    };
    let flashTimer: number | null = null;
    const pick = (): boolean => {
      const l = litRef.current, mk = markRef.current;
      const r = l?.rungs[l.at];
      if (!l || !r || !mk) return false;
      const box = r.obj ? boxOfObj(r.obj) : r.box;
      leave();
      const made = mk.addPick({ what: r.what, kind: r.kind, box, blocks: r.blocks, parts: r.parts, obj: r.obj, cells: r.thing?.cells }, heldOf(r)?.line ?? outline(st, box));
      setFlash(made ? `Marked ${r.what}` : "Mark up is full (30 marks): send first");
      if (flashTimer !== null) window.clearTimeout(flashTimer);
      flashTimer = window.setTimeout(() => { flashTimer = null; setFlash(""); }, 1600);
      return !!made;
    };

    let frame = 0, px = 0, py = 0, down: { x: number; y: number; t: number } | null = null, acc = 0;
    /* the view: the canvas, or anything over it in the model box that is not a control or a panel (word chips, pins) */
    const CONTROL = "button, a, input, textarea, select, label, [role], aside, [data-model-bar], [data-model-board-markup], [data-behaviour-pane], [data-minimap], [data-markup-press], [data-mark-words-3d], [data-note-stack], [data-model-notes-waiting]";
    /* 🖍 MARKNOTES (J, 13 Dec: "it also was still trying to select things after i clicked it so i could type"): Select rests while a box has the caret. */
    const typing = () => { const a = document.activeElement; return a instanceof HTMLElement && (a.isContentEditable || a.matches("textarea, input:not([type=range]):not([type=checkbox]):not([type=color]):not([type=button])")); };
    const onCanvas = (e: Event) => {
      const t = e.target as Element | null;
      if (t === canvas) return true;
      if (!t || !el.contains(t) || t.closest(CONTROL)) return false;
      const p = e as PointerEvent, r = canvas.getBoundingClientRect();
      return p.clientX >= r.left && p.clientX <= r.right && p.clientY >= r.top && p.clientY <= r.bottom;
    };
    const move = (e: PointerEvent) => {
      if (!onCanvas(e) || typing() || document.pointerLockElement) { leave(); return; }
      if (e.buttons) return;
      px = e.clientX; py = e.clientY;
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; hover(px, py); });
    };
    const leave = () => {
      cancelAnimationFrame(frame); frame = 0; down = null; acc = 0;
      if (litRef.current) set(null);
    };
    const wheel = (e: WheelEvent) => {
      if (!onCanvas(e) || typing() || e.shiftKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      e.stopPropagation();
      acc += Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      /* a mouse notch is one step; a touchpad's small deltas add up to one */
      if (Math.abs(acc) < 30 && e.deltaMode === 0) return;
      step(acc > 0 ? 1 : -1);
      acc = 0;
    };
    const pdown = (e: PointerEvent) => {
      /* the press that leaves the words only leaves them */
      if (typing() && onCanvas(e)) { down = null; (document.activeElement as HTMLElement).blur(); return; }
      down = onCanvas(e) && e.button === 0 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
    };
    const pup = (e: PointerEvent) => {
      const d = down;
      down = null;
      if (!d || e.button !== 0 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5 || performance.now() - d.t > 600) return;
      if (!litRef.current) hover(e.clientX, e.clientY);
      pick();
    };
    /* playing with the mouse taken, then Select: the mouse is his again, or there is nothing to point with */
    if (document.pointerLockElement) document.exitPointerLock();
    /* a creature moves: its glow follows it */
    let ticker = 0, tick = 0;
    /* 🖍 MARKNOTES: the blue blocks on the grass: ground lit under a still pointer stayed lit while he walked on. The view moved: it goes out. */
    /* Really moved (a quarter block, or about 3 degrees) since it lit: the view's own small drift is not a move. */
    const eye = new THREE.Vector3(), way = new THREE.Vector3(), eyeNow = new THREE.Vector3(), wayNow = new THREE.Vector3();
    let eyeOf: unknown = null;
    const moved = () => eyeNow.distanceTo(eye) > 0.25 || wayNow.dot(way) < 0.9986;
    const follow = () => {
      ticker = requestAnimationFrame(follow);
      const l = litRef.current, r = l?.rungs[l.at];
      st.camera.getWorldPosition(eyeNow); st.camera.getWorldDirection(wayNow);
      if (l && (typing() || !!document.pointerLockElement || (heldOf(r) && inHand.stale(st)))) leave();
      /* the view turned by itself: what is under the pointer now; he walks or flies: out */
      else if (l && !r?.obj && eyeOf === l && moved()) { if (st.flyer?.on) set(null); else { hover(l.x, l.y); const n = litRef.current; if (n && n.at !== l.at) set({ ...n, at: Math.min(l.at, n.rungs.length - 1) }); } } // the size the wheel chose stays
      if (l && eyeOf !== l) { eyeOf = l; eye.copy(eyeNow); way.copy(wayNow); }
      if (r?.obj && ++tick % 4 === 0) { glow.box(boxOfObj(r.obj)); st.dirty = true; }
    };
    ticker = requestAnimationFrame(follow);
    el.addEventListener("pointermove", move, true);
    canvas.addEventListener("pointerleave", leave);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("pointercancel", leave);
    window.addEventListener("blur", leave);
    el.addEventListener("wheel", wheel, { capture: true, passive: false });
    el.addEventListener("pointerdown", pdown, true);
    window.addEventListener("pointerup", pup, true);
    (window as unknown as { __sandselect?: unknown }).__sandselect = {
      hover: (x: number, y: number) => { hover(x, y); const l = litRef.current; return l ? l.rungs.map((r) => ({ what: r.what, kind: r.kind, size: r.size, blocks: r.blocks ?? null })) : null; },
      lit: () => { const l = litRef.current; return l ? { at: l.at, of: l.rungs.length, what: l.rungs[l.at]?.what, glow: glow.group.visible, skin: glow.skinCount() } : null; },
      step, pick,
    };
    return () => {
      cancelAnimationFrame(frame); cancelAnimationFrame(ticker);
      /* its timer is gone, so the message goes too, or it would still be up when Select comes back on */
      if (flashTimer !== null) { window.clearTimeout(flashTimer); flashTimer = null; setFlash(""); }
      el.removeEventListener("pointermove", move, true);
      canvas.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("pointercancel", leave);
      window.removeEventListener("blur", leave);
      el.removeEventListener("wheel", wheel, { capture: true } as EventListenerOptions);
      el.removeEventListener("pointerdown", pdown, true);
      window.removeEventListener("pointerup", pup, true);
      if (had === null) el.removeAttribute("data-markup-pass"); else el.setAttribute("data-markup-pass", had);
      el.removeAttribute("data-sandselect");
      canvas.style.cursor = cursorWas;
      inHand.show(st, null);
      glow.dispose();
      st.dirty = true;
      litRef.current = null;
      setLit(null);
      delete (window as unknown as { __sandselect?: unknown }).__sandselect;
    };
  }, [on, stage, wrap, model]);

  const r = lit?.rungs[lit.at];
  const box = wrap.current?.getBoundingClientRect();
  if (!on || (!r && !flash) || !box) return null;
  return (
    <div data-sandselect-label={r ? r.kind : "flash"} aria-live="polite" className="pointer-events-none absolute rounded-md px-2 py-1 text-[11.5px] leading-tight"
      style={{ left: Math.min((lit?.x ?? box.left + box.width / 2) - box.left + 14, box.width - 230), top: Math.max(4, (lit?.y ?? box.top + 60) - box.top + 16), maxWidth: 220, zIndex: 6, background: "rgba(10,6,20,.88)", border: `1px solid #3d8bff88`, color: "#fff", fontFamily: "Inter, system-ui, sans-serif" }}>
      {flash ? <b className="block" data-sandselect-flash="" style={{ color: "#3d8bff" }}>{flash}</b> : null}
      {r ? (
        <>
          <b className="block">{r.what}</b>
          <span className="text-white/65">{r.size} · {lit!.at + 1} of {lit!.rungs.length}{lit!.at < lit!.rungs.length - 1 ? " · scroll down: bigger" : ""}{lit!.at > 0 ? " · up: smaller" : ""}</span>
        </>
      ) : null}
    </div>
  );
}

/** Select or Draw, at the top of the Mark models panel. */
export function SelectChips({ mode, set }: { mode: SelectMode; set: (m: SelectMode) => void }) {
  const chip = (m: SelectMode, label: string, title: string) => (
    <button type="button" data-sandselect-mode={m} aria-pressed={mode === m} title={title} onClick={() => set(m)}
      className="tactile inline-flex items-center gap-1 rounded-md px-2 text-[11.5px] font-semibold"
      style={{ height: 24, color: "#fff", background: mode === m ? (m === "select" ? "rgba(61,139,255,.3)" : "rgba(255,59,107,.35)") : "rgba(255,255,255,.08)", border: `1px solid ${mode === m ? (m === "select" ? "#3d8bff" : "#ff3b6b") : "rgba(255,255,255,.2)"}` }}>{label}</button>
  );
  return (
    <div data-sandselect-chips={mode} role="group" aria-label="Select or draw" className="flex items-center gap-1">
      {chip("select", "🎯 Select", "Point at anything: the smallest thing under the pointer first; scroll down for the bigger thing it is part of, up for smaller; click to mark it")}
      {chip("draw", "✎ Draw", "Draw on the model and the world with Mark up's pen")}
    </div>
  );
}

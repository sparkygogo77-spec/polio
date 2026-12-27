"use client";

import * as React from "react";
import * as THREE from "three";
import { Button, VirtualList } from "@/core/ui";
import type { Flyer } from "../models/fly";
import { groupOf, slotOf } from "../models/anvil/forgeRules";
import { partOff, setOff, useTune } from "../models/anvil/tune";
import { AttachmentRoundTuning } from "../models/held/GunTune";
import { carried, keepCarried, sigOf, usePartRates } from "../models/held/partRates";
import { setPart } from "../rounds/rateRules";
import { keepRates, ratesOf, useRates } from "../rounds/rates";
import { isEffect, partName } from "../sandrounds/rules";
import { boundStage } from "@/features/tune/stageSettings";
import type { PlayKit } from "./kit";
import { floatHeld, overDrag, placeParts, type Over, type ViewRoom } from "./lookOver";

const priority = ["sight", "sight_rear", "sight_front", "barrel", "mag", "grip", "muzzle", "rail", "stock", "receiver"];
const aliases = new Map([["rear_sight", "sight_rear"], ["front_sight", "sight_front"], ["magazine", "mag"]]);
function rank(id: string) {
  const index = priority.indexOf(aliases.get(id) ?? id);
  return index < 0 ? priority.length : index;
}

/** Which part of the gun a mesh belongs to. */
function partOf(mesh: THREE.Object3D, root: THREE.Object3D) {
  let id = "", detachable = false;
  for (let node: THREE.Object3D | null = mesh; node; node = node.parent) {
    const slot = slotOf(node.name);
    if (slot) { id = groupOf(slot.slot); detachable = true; break; }
    const name = partName(node.name);
    if (name && !/^mesh\d*$/i.test(name) && (!id || (rank(id) === priority.length && rank(name) < priority.length))) id = name;
    if (node === root) break;
  }
  return { id: id || "root", detachable };
}

/** The picked part glows blue on the gun until what this gives back is called. The gun's own meshes and materials are left as they are. */
export function lightPart(root: THREE.Object3D, id: string) {
  const own: THREE.Mesh[] = [], glow: THREE.Mesh[] = [];
  root.traverse(o => {
    if (o instanceof THREE.Mesh && !(o as THREE.SkinnedMesh).isSkinnedMesh && !o.name.startsWith("__") && !isEffect(o.name) && partOf(o, root).id === id) own.push(o);
  });
  const mat = new THREE.MeshBasicMaterial({ color: 0x3d8bff, transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, fog: false, toneMapped: false });
  for (const mesh of own) {
    const over = new THREE.Mesh(mesh.geometry, mat);
    over.name = "__part_lit"; over.renderOrder = 4; over.frustumCulled = false; over.raycast = () => {};
    mesh.add(over); glow.push(over);
  }
  return () => { for (const m of glow) m.removeFromParent(); mat.dispose(); };
}

export function heldParts(root: THREE.Object3D) {
  const groups = new Map<string, { meshes: THREE.Group; detachable: boolean }>();
  root.traverse(mesh => {
    if (!(mesh instanceof THREE.Mesh) || mesh.name.startsWith("__") || isEffect(mesh.name)) return;
    const { id, detachable } = partOf(mesh, root);
    const group = groups.get(id) ?? { meshes: new THREE.Group(), detachable: false };
    // Match the round stand's geometry signature without reparenting live meshes.
    group.meshes.add(new THREE.Mesh(mesh.geometry, mesh.material));
    group.detachable ||= detachable;
    groups.set(id, group);
  });
  return Array.from(groups, ([id, group]) => ({
    id, word: id === "root" ? "Whole gun" : id.charAt(0).toUpperCase() + id.slice(1),
    sig: sigOf(group.meshes), detachable: group.detachable,
  })).sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));
}

export function useInHandParts(flyer: Flyer | null | undefined, kit: PlayKit | null | undefined,
  enabled: boolean, setTuneOpen: (open: boolean) => void) {
  const [owner, setOwner] = React.useState<PlayKit | null>(null);
  const open = !!kit && owner === kit && enabled;
  const close = () => {
    setOwner(null);
    if (flyer?.on && flyer.play) flyer.takeMouse();
  };
  React.useLayoutEffect(() => {
    if (!kit || !flyer || !enabled) { setOwner(null); return; }
    kit.onTogglePartRate = () => {
      if (open) return close();
      if (!flyer.on || !flyer.play || flyer.inventory) return;
      flyer.freeMouse();
      setTuneOpen(false);
      setOwner(kit);
    };
    return () => { kit.onTogglePartRate = undefined; };
  }, [kit, flyer, enabled, open, setTuneOpen]);

  /* The gun floats for as long as the list is open, whichever way it closes: key, Close, gun put away, another kit, off the page. */
  React.useLayoutEffect(() => {
    if (!open || !kit) return;
    kit.gun.aimDown(false);
    const back = floatHeld(kit);
    boundStage()?.wakeFights();
    return () => { back(); boundStage()?.wakeFights(); };
  }, [open, kit]);

  // Register before Play installs its window capture handlers. Flyer only forwards R/T/V.
  const handle = React.useRef<(e: KeyboardEvent) => void>(() => {});
  React.useLayoutEffect(() => {
    handle.current = e => {
      const toggle = e.code === "KeyU" && !e.ctrlKey && !e.altKey && !e.metaKey;
      if (!open) {
        const target = e.target as HTMLElement | null;
        if (!enabled || !toggle || e.type !== "keydown" || !flyer?.on || !flyer.play || flyer.inventory ||
          !kit?.holdsGun() || target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName ?? "")) return;
      }
      e.stopImmediatePropagation();
      if (toggle || e.code === "Escape") {
        e.preventDefault();
        if (e.type === "keydown" && !e.repeat) {
          if (open) close();
          else kit?.key("KeyU");
        }
      }
    };
  });
  React.useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => handle.current(e);
    window.addEventListener("keydown", key, true);
    window.addEventListener("keyup", key, true);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("keyup", key, true);
    };
  }, []);
  return { open, close };
}

type Round = { question: string; option: string };
const stop = (e: React.SyntheticEvent) => e.stopPropagation();
export function InHandPartRateOverlay({ kit, round, onClose, view }: {
  kit: PlayKit; round: Round | null; onClose: () => void; view: ViewRoom;
}) {
  const { root, url, name } = kit.itemNow();
  const [, refresh] = React.useReducer(n => n + 1, 0);
  React.useEffect(() => {
    if (root) return;
    const timer = window.setInterval(() => { if (kit.itemNow().root) refresh(); }, 150);
    return () => window.clearInterval(timer);
  }, [kit, root]);
  const parts = React.useMemo(() => root ? heldParts(root) : [], [root]);
  const [picked, pick] = React.useState("");
  const selected = parts.find(p => p.id === picked) ?? parts[0];
  const lit = selected?.id;
  React.useEffect(() => {
    if (!root || !lit) return;
    const out = lightPart(root, lit);
    boundStage()?.wakeFights();
    return () => { out(); boundStage()?.wakeFights(); };
  }, [root, lit]);
  /* the list and the gun share what is free of the view: the gun comes to rest beside the list, never behind it */
  const { w, h, left, right, top, bottom } = view;
  const place = React.useMemo(() => placeParts({ w, h, left, right, top, bottom }), [w, h, left, right, top, bottom]);
  /* after the layout pass: that is where opening the list brings the gun up */
  React.useEffect(() => {
    if (kit.lookOver) kit.lookOver = { ...kit.lookOver, at: place.spot };
    boundStage()?.wakeFights();
  }, [kit, place]);
  const drag = React.useRef<{ x: number; y: number } | null>(null);
  const turn = overDrag(drag, () => kit.lookOver, (o: Over) => { kit.lookOver = o; boundStage()?.wakeFights(); });
  const scores = usePartRates(s => s.all);
  const own = useRates(s => round ? ratesOf(s.all, round.question, round.option).parts : null);
  useTune(s => s.all);
  const off = partOff(url);
  const score = (p: typeof parts[number]) => own?.[p.word] ?? carried(scores, p.word, p.sig);
  function rate(n: number) {
    if (!selected) return;
    const { word, sig } = selected;
    if (round) {
      const { question, option } = round;
      const next = setPart(ratesOf(useRates.getState().all, question, option), word, n);
      keepRates(question, option, next);
      keepCarried(word, sig, next.parts[word] ?? null);
    } else keepCarried(word, sig, score(selected) === n ? null : n);
  }
  return (
    <div data-inhand-parts="" className="absolute inset-0 z-20 cursor-grab touch-none bg-bg/20 pointer-events-auto active:cursor-grabbing"
      onPointerDown={e => { stop(e); turn.onPointerDown(e); }} onPointerMove={e => { stop(e); turn.onPointerMove(e); }}
      onPointerUp={e => { stop(e); turn.onPointerUp(); }} onPointerCancel={turn.onPointerCancel} onWheel={turn.onWheel} onClick={stop}
      onContextMenu={e => { e.preventDefault(); stop(e); }} onKeyDown={stop} onKeyUp={stop}>
      {/* The rating panel (beside the view, not in it), the ability strip and Gun settings step aside, kept as they are, so what was open is there again after. */}
      <style>{`[data-float-model]:has([data-inhand-parts]) ~ [data-rate-corner]{visibility:hidden!important} [data-float-model]:has([data-inhand-parts]) :is([data-mod-physics],[data-physics-stack],[data-ballistics]){visibility:hidden!important}`}</style>
      <section role="dialog" data-inhand-list={place.side} aria-label="Rate gun parts" onPointerDown={stop} onPointerMove={stop} onPointerUp={stop} onWheel={stop}
        className="absolute cursor-default touch-auto overflow-y-auto overscroll-contain rounded-xl border border-border bg-panel/90 p-3 text-large text-fg shadow-xl backdrop-blur-md"
        style={{ left: place.list.left, top: place.list.top, width: place.list.width, maxHeight: place.list.height }}>
        <header className="mb-2 flex items-center gap-2">
          <strong className="flex-1 truncate">{name} · Parts</strong>
          <Button autoFocus size="xs" onClick={onClose} shortcut="esc">Close</Button>
        </header>
        <div style={{ height: Math.min(208, Math.max(36, parts.length * 30)) }}>
          <VirtualList items={parts} estimateSize={30} getKey={p => p.id} className="overscroll-contain"
            empty={root ? "No named parts found" : "Loading parts…"}
            renderItem={p => (
              <Button size="sm" className="mb-0.5 w-full justify-between" variant={selected === p ? "subtle" : "ghost"}
                aria-pressed={selected === p} onClick={() => pick(p.id)}>
                <span className="truncate">{p.word.replaceAll("_", " ")}</span>
                {off.includes(p.id) && p.detachable && <span>Off</span>}
                <span className="ml-auto tabular-nums">{score(p) ?? "–"}/10</span>
              </Button>
            )} />
        </div>
        {selected && <>
          <div className="my-2 flex min-h-6 items-center justify-between gap-2 border-t border-border pt-2">
            <strong className="truncate">Rate {selected.word.replaceAll("_", " ")}</strong>
            {selected.detachable && <Button size="xs" onClick={() => setOff(url, selected.id, !off.includes(selected.id))}>
              {off.includes(selected.id) ? "Attach" : "Detach"}
            </Button>}
          </div>
          <div className="mb-3 grid grid-cols-10 gap-1">
            {Array.from({ length: 10 }, (_, i) => i + 1).map(n =>
              <Button key={n} size="xs" aria-pressed={score(selected) === n} variant={score(selected) === n ? "primary" : "default"}
                onClick={() => rate(n)}>{n}</Button>)}
          </div>
        </>}
        {/* its button opens Gun settings, which waits out of sight while this list is open: the list makes way */}
        <div onClick={e => { if ((e.target as Element).closest("button[data-attachment-round-tuning]")) onClose(); }}><AttachmentRoundTuning url={url} /></div>
      </section>
    </div>
  );
}

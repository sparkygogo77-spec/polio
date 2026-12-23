"use client";
/**
 * 🧭 SANDUI (J, 11 Dec 2026), everything the sandbox gained in one place, drawn inside the sandbox's own box:
 *
 * 1. The right-click menu ("right click menu should work in the sandbox, reconfigure its options relevant to whatever im
 *    clicking on, allow me to recolor, select from there, create a chip in prompt mentioning something by making me
 *    select it"): a right-click that stays put on the world opens a menu about the thing under the pointer, named at its
 *    head (the wheel or − / + makes it the smaller or bigger thing it is part of, as Select does). Select, Recolour,
 *    Mention in the prompt; on a creature also Look, Its panel, Cloak, Take it out; on the ground Send the selected one
 *    here; always Pick something to mention… (the pointer lights things, a click makes the chip), the sandbox's
 *    interfaces and Place a button here.
 * 2. Builder pages as pop-ups over the sandbox (`interfaces.tsx`): each shows where it lives (Builder and sandbox
 *    project), drags by its head, sizes from its corner; a Builder interface dragged into the world (its ⤓ grip) becomes
 *    the sandbox's own.
 * 3. Placed buttons ("place and drag a button and select a temp icon and color … the button should stay and be
 *    solidified in the next turn by coordinator"): kept here, and the coordinator is told each one to make for good.
 * 4. New models from the chats come in by themselves, each built from its feet up (`beam.ts`; the stage beams every
 *    model that joins).
 */
import { equipInSandbox } from "../../play/inventory";
import type { HeldItem } from "../../play/hotbar";
import * as React from "react";
import * as THREE from "three";
import { X } from "lucide-react";
import type { ModelStage } from "@/features/models/viewer";
import { focusActor } from "@/features/models/float/oneFocus";
import { readOpacity, saveOpacity, selectMember } from "./selection";
import { Glow } from "@/features/models/select/glow";
import { onTheAnvil } from "@/features/models/anvil/AnvilUi";
import { openPartMenu } from "@/features/models/anvil/ForgeUi";
import { openAnvil } from "@/features/models/anvil/store";
import { sizeWords } from "@/features/models/select/things";
import { useSandbox } from "@/features/creatures/sandbox";
import { drawnBoxes, FOOT_BARS, keepRateLow, liftOver, modelBox } from "@/features/models/float/clear";
import { readModelList, modelUrl, useModelList } from "@/features/agents/coordpanel/files/data";
import { takesOf } from "@/features/playtest/takes";
import { postPress } from "@/features/markup/MarkupLayer";
import { usePanels } from "../pane/panels";
import { findAt, whereWords, boxNow, type Found } from "./pick";
import { SWATCHES, clearBlocks, coatCount, paintBlocks, paintObject, isPainted } from "./paint";
import { beamCount, beaming, cloak, isCloaked } from "./beam";
import { iconOf, promptKey, useMentions } from "./mentions";
import { IFACES, ifaceOf, type Iface } from "./interfaces";
import { SandWheel, type SandWheelProps } from "./SandWheel";
import { Button } from "@/core/ui";
import { buttonSlots, snapMagneticEdge, BUTTON_SIZE } from "./holdRules";
import { wheelStep } from "../../models/anvil/camoScrap";
import { buttonNote, fitWindow, opening, pinKey, layoutKey, placeNew, type Layout, useSandUi, type Placed, type Win } from "./sandStore";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)", BG = "rgba(10,8,26,0.95)";
const FONT = "500 12px Inter, system-ui, sans-serif";
/** what in the sandbox's box is a control (its own right-click, if any, is the Builder's): never the world */
const CONTROL = "button, a, input, textarea, select, label, [role], aside, [data-model-bar], [data-model-board-markup], [data-behaviour-pane], [data-minimap], [data-markup-press], [data-sandui]";

type Menu = { x: number; y: number; cx: number; cy: number; found: Found | null; at: number };

export function SandUi({ stage, wrap, model, mainUrl, right }: { stage: () => ModelStage | null; wrap: React.RefObject<HTMLDivElement | null>; model: string; mainUrl: string; /** the px the right-hand panels take */ right: number }) {
  const [menu, setMenu] = React.useState<Menu | null>(null);
  const [picking, setPicking] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const [box, setBox] = React.useState({ w: 0, h: 0 });
  /* 3. where a button placed from the menu goes (a share of the box) */
  const [placeAt, setPlaceAt] = React.useState<{ x: number; y: number } | null>(null);
  const menuRef = React.useRef<Menu | null>(null);
  menuRef.current = menu;
  const glowRef = React.useRef<Glow | null>(null);
  /** what Select keeps lit after the menu shuts */
  const chosen = React.useRef<{ found: Found; at: number } | null>(null);
  const say = React.useCallback((t: string) => { setSaid(t); window.setTimeout(() => setSaid((x) => (x === t ? "" : x)), 3200); }, []);
  React.useEffect(() => { useSandUi.getState().load(); useMentions.getState().load(); }, []);

  /* the box's size, for pop-ups and placed buttons */
  React.useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => { const r = el.getBoundingClientRect(); setBox((b) => (Math.abs(b.w - r.width) < 2 && Math.abs(b.h - r.height) < 2 ? b : { w: r.width, h: r.height })); });
    ro.observe(el);
    return () => ro.disconnect();
  }, [wrap]);

  /* the tools docked at the bottom end where the rating column starts (`clear.ts`) */
  React.useEffect(() => (wrap.current ? keepRateLow(wrap.current) : undefined), [wrap]);

  const [opacity, setOpacity] = React.useState(readOpacity);
  const bindMember = React.useCallback((id?: string) => {
    const bound = selectMember(id, () => {
      wrap.current?.querySelector<HTMLButtonElement>("[data-gun-tune-close]")?.click();
      stage()?.clearMark();
      stage()?.anvil?.leave(false);
    }, focusActor);
    if (!bound) wrap.current?.querySelector<HTMLButtonElement>("[data-rate-drawer-fold]")?.click();
  }, [stage, wrap]);
  const glow = React.useCallback((f: { found: Found; at: number } | null) => {
    const st = stage();
    if (!st) return;
    if (!glowRef.current) { glowRef.current = new Glow(); st.scene.add(glowRef.current.group); }
    // The instanced blocks and the wearable skin share Glow's shader.
    const material = (glowRef.current.group.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>).material;
    material.uniforms.c!.value.setHex(0x398bff);
    material.uniforms.k!.value = opacity / 0.13;
    const r = f ? f.found.rungs[f.at] ?? null : null;
    glowRef.current.show(r ? { ...r, box: boxNow(r) } : null);
    st.dirty = true;
  }, [stage, opacity]);
  React.useEffect(() => () => { glowRef.current?.dispose(); glowRef.current = null; }, []);
  React.useEffect(() => {
    if (menu?.found) glow({ found: menu.found, at: menu.at });
    else if (!picking) glow(chosen.current);
  }, [menu, picking, glow]);

  // Handle a stationary click after orbit controls and before the board's gun part picker.
  React.useEffect(() => {
    const el = wrap.current, st = stage();
    if (!el || !st || picking) return;
    const canvas = st.renderer.domElement;
    let down: PointerEvent | null = null;
    const start = (e: PointerEvent) => { down = e.button === 0 ? e : null; };
    const finish = (e: PointerEvent) => {
      const d = down;
      down = null;
      if (!d || d.pointerId !== e.pointerId || e.button !== 0 || e.altKey || st.flyer?.on ||
          Math.hypot(e.clientX - d.clientX, e.clientY - d.clientY) > 4 ||
          el.querySelector("[data-rig],[data-model-board-markup],[data-model-round-desk]")) return;
      const found = findAt(st, model, e.clientX, e.clientY);
      const root = found?.rungs.at(-1)?.obj;
      if (!found || !root || root === st.anvil?.block || (root === st.anvil?.now?.root && st.anvil.state === "up")) return;
      e.stopPropagation();
      bindMember(found.member);
      chosen.current = { found, at: found.rungs.length - 1 };
      glow(chosen.current);
    };
    canvas.addEventListener("pointerdown", start);
    canvas.addEventListener("pointerup", finish);
    return () => {
      canvas.removeEventListener("pointerdown", start);
      canvas.removeEventListener("pointerup", finish);
    };
  }, [wrap, stage, picking, model, glow, bindMember]);

  /* ---- 1. the right-click ---- */
  React.useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let down: PointerEvent | null = null, moved = false, pending: MouseEvent | null = null;
    const onWorld = (e: MouseEvent) => {
      const st = stage();
      if (!st) return false;
      const t = e.target as Element | null, canvas = st.renderer.domElement;
      if (t === canvas) return true;
      if (!t || !el.contains(t) || t.closest(CONTROL)) return false;
      const r = canvas.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    };
    const pdown = (e: PointerEvent) => {
      down = e.button === 2 && onWorld(e) ? e : null;
      moved = false;
      pending = null;
    };
    const track = (e: PointerEvent) => {
      if (down?.pointerId === e.pointerId && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > 4) moved = true;
    };
    const showMenu = (e: MouseEvent) => {
      const st = stage();
      const r = el.getBoundingClientRect();
      /* 🔨 ANVIL (J: "i walk up to it and right click to access models"): the anvil has its own list. */
      if (st && onTheAnvil(st, e.clientX, e.clientY)) { openAnvil({ x: e.clientX - r.left + 4, y: e.clientY - r.top + 4 }); return; }
      /* 🔨 ANVILFORGE: on the lifted gun or a part of it: that part's settings (Shift: this menu) */
      if (st && openPartMenu(st, e, r.left, r.top)) return;
      const found = st ? findAt(st, model, e.clientX, e.clientY) : null;
      setPicking(false);
      setMenu({ x: e.clientX - r.left, y: e.clientY - r.top, cx: e.clientX, cy: e.clientY, found, at: 0 });
    };
    const ctx = (e: MouseEvent) => {
      if (!onWorld(e)) return;
      e.preventDefault();
      e.stopPropagation();
      // contextmenu can arrive on press or release. Wait for the entire drag.
      if (down) pending = e;
      else if (!moved || e.button !== 2) showMenu(e);
    };
    const finish = (e: PointerEvent) => {
      if (down?.pointerId !== e.pointerId) return;
      track(e);
      if (e.type === "pointercancel") moved = true;
      if (pending && !moved) showMenu(pending);
      pending = down = null;
    };
    window.addEventListener("pointermove", track, true);
    window.addEventListener("pointerup", finish, true);
    window.addEventListener("pointercancel", finish, true);
    el.addEventListener("pointerdown", pdown, true);
    el.addEventListener("contextmenu", ctx, true);
    return () => {
      window.removeEventListener("pointermove", track, true);
      window.removeEventListener("pointerup", finish, true);
      window.removeEventListener("pointercancel", finish, true);
      el.removeEventListener("pointerdown", pdown, true);
      el.removeEventListener("contextmenu", ctx, true);
    };
  }, [wrap, stage, model]);

  /* Escape shuts the menu, the picker, then the selection */
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (menuRef.current) { setMenu(null); e.stopPropagation(); return; }
      if (picking) { setPicking(false); e.stopPropagation(); return; }
      if (chosen.current) { chosen.current = null; glow(null); }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [picking, glow]);

  /* ---- the picker: "making me select it" ---- */
  const [lit, setLit] = React.useState<{ found: Found; at: number; x: number; y: number } | null>(null);
  const litRef = React.useRef(lit);
  litRef.current = lit;
  const mention = React.useCallback((found: Found, at: number) => {
    const st = stage(), r = found.rungs[at];
    if (!st || !r) return;
    const sb = useSandbox.getState();
    const sel = sb.selected;
    const url = sel === "main" ? (sb.main ?? mainUrl) : sb.guests.find((g) => g.id === sel)?.url ?? sb.main ?? mainUrl;
    const p = st.camera.position, t = st.controls.target;
    useMentions.getState().add(promptKey(url), { what: r.what, kind: r.kind, size: r.size, where: whereWords(r), seen: { at: [p.x, p.y, p.z], look: [t.x, t.y, t.z] } });
    /* the prompt is in "Verdict & words": it opens so the chip is seen */
    const pn = usePanels.getState();
    pn.load();
    if (!pn.open.includes("take")) pn.flip("take");
    say(`${iconOf(r.kind)} ${r.what}: in the prompt`);
  }, [stage, mainUrl, say]);
  React.useEffect(() => {
    const el = wrap.current, st = stage();
    if (!picking || !el || !st) return;
    const canvas = st.renderer.domElement;
    const was = canvas.style.cursor;
    canvas.style.cursor = "crosshair";
    let frame = 0, px = 0, py = 0, down: { x: number; y: number } | null = null;
    const onCanvas = (e: MouseEvent) => e.target === canvas;
    const move = (e: PointerEvent) => {
      if (!onCanvas(e) || e.buttons) return;
      px = e.clientX; py = e.clientY;
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0;
        const f = findAt(st, model, px, py);
        const old = litRef.current;
        const at = f && old && old.found.key === f.key ? Math.min(old.at, f.rungs.length - 1) : 0;
        const r = el.getBoundingClientRect();
        setLit(f ? { found: f, at, x: px - r.left, y: py - r.top } : null);
        glow(f ? { found: f, at } : null);
      });
    };
    const wheel = (e: WheelEvent) => {
      const l = litRef.current;
      if (!onCanvas(e) || !l || e.shiftKey) return;
      e.preventDefault(); e.stopPropagation();
      const at = wheelStep(l.at, l.found.rungs.length, e.deltaY);
      litRef.current = { ...l, at };
      setLit({ ...l, at }); glow({ found: l.found, at });
    };
    const pd = (e: PointerEvent) => { down = onCanvas(e) && e.button === 0 ? { x: e.clientX, y: e.clientY } : null; if (down) e.stopPropagation(); };
    const pu = (e: PointerEvent) => {
      const d = down; down = null;
      if (!d || e.button !== 0 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) return;
      e.stopPropagation();
      const l = litRef.current ?? (() => { const f = findAt(st, model, e.clientX, e.clientY); return f ? { found: f, at: 0, x: 0, y: 0 } : null; })();
      if (!l) return;
      mention(l.found, l.at);
      setPicking(false);
    };
    el.addEventListener("pointermove", move, true);
    el.addEventListener("wheel", wheel, { capture: true, passive: false });
    el.addEventListener("pointerdown", pd, true);
    el.addEventListener("pointerup", pu, true);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", move, true);
      el.removeEventListener("wheel", wheel, { capture: true } as EventListenerOptions);
      el.removeEventListener("pointerdown", pd, true);
      el.removeEventListener("pointerup", pu, true);
      canvas.style.cursor = was;
      setLit(null);
      glow(chosen.current);
    };
  }, [picking, wrap, stage, model, mention, glow]);

  /* tests read the sandbox through this (no clicks into three.js) */
  React.useEffect(() => {
    const root = (id: string) => { const s = stage(); return !s ? null : id === "main" ? s.root : s.guests.find((g) => g.id === id)?.root ?? null; };
    (window as unknown as { __sandui?: unknown }).__sandui = {
      find: (x: number, y: number) => { const s = stage(); const f = s ? findAt(s, model, x, y) : null; return f ? { member: f.member ?? null, rungs: f.rungs.map((r) => ({ what: r.what, kind: r.kind })) } : null; },
      coats: () => { const s = stage(); return s ? coatCount(s.scene) : 0; },
      painted: (id: string) => { const r = root(id); return r ? isPainted(r) : null; },
      cloaked: (id: string) => { const r = root(id); return r ? isCloaked(r) : null; },
      beaming: (id: string) => { const r = root(id); return r ? beaming(r) : null; },
      guests: () => stage()?.guests.map((g) => g.id) ?? [],
      beams: () => beamCount(),
    };
    return () => { delete (window as unknown as { __sandui?: unknown }).__sandui; };
  }, [stage, model]);

  /* ---- 4. new models from the chats come in ---- */
  const newIn = useSandUi((s) => s.newIn);
  const list = useModelList((s) => s.list);
  const known = React.useRef<Set<string> | null>(null);
  /* only what was made since the sandbox opened (less two minutes) comes in: an old list read again brings nothing */
  const since = React.useRef(Date.now() - 120_000);
  React.useEffect(() => {
    if (!newIn) { known.current = null; return; }
    void readModelList(true);
    const iv = window.setInterval(() => { if (document.visibilityState !== "hidden") void readModelList(true); }, 15_000);
    return () => window.clearInterval(iv);
  }, [newIn]);
  React.useEffect(() => {
    if (!newIn || !list) return;
    const project = list.projects.find((p) => p.id === "lanterns") ?? list.projects[0];
    if (!project) return;
    const takes = takesOf(project.groups.flatMap((g) => g.models)).flatMap((s) => s.takes).filter((t) => t.glb);
    const ids = new Set(takes.map((t) => t.glb!.toLowerCase()));
    /* the first list read is what was there already; every take after it is new */
    if (!known.current) { known.current = ids; return; }
    const fresh = takes.filter((t) => !known.current!.has(t.glb!.toLowerCase()) && t.at >= since.current);
    known.current = ids;
    if (!fresh.length) return;
    const sb = useSandbox.getState();
    const come = fresh.slice(0, 6).map((t) => ({ name: t.name, url: modelUrl(project.id, t.glb!) }));
    if (come.length > 1) sb.compareTakes(come); else sb.add(come[0]!);
    say(`🧭 New from a chat: ${come.map((c) => c.name).join(", ")} came into the sandbox`);
  }, [list, newIn, say]);

  /* ---- the menu's actions ---- */
  const st = stage();
  const r = menu?.found?.rungs[menu.at] ?? null;
  const member = menu?.found?.member;
  const memberRoot = (id: string | undefined): THREE.Object3D | null => (!st || !id ? null : id === "main" ? st.root : st.guests.find((g) => g.id === id)?.root ?? null);
  const nameOfMember = (id: string) => (id === "main" ? model : useSandbox.getState().guests.find((g) => g.id === id)?.name ?? id);
  const shut = () => setMenu(null);
  const wheelAt = React.useMemo(() => ({ x: menu?.cx ?? 0, y: menu?.cy ?? 0 }), [menu?.cx, menu?.cy]);
  const step = (by: number) => setMenu((m) => (m && m.found ? { ...m, at: Math.max(0, Math.min(m.found.rungs.length - 1, m.at + by)) } : m));
  const colour = (hex: string | null) => {
    if (!st || !r) return;
    if (r.obj) { const n = paintObject(r.obj, hex); say(hex ? `${r.what}: ${hex} (${n} parts)` : `${r.what}: its own colours`); }
    else if (hex) { const n = paintBlocks(st.scene, r, hex); say(n ? `${r.what}: ${hex} (${n} blocks)` : "Nothing to colour there"); }
    else { clearBlocks(st.scene, r); say(`${r.what}: back to its blocks`); }
    st.dirty = true;
    shut();
  };
  const groundAt = (): [number, number] | null => {
    if (!r) return null;
    const c = boxNow(r).getCenter(new THREE.Vector3());
    return [c.x, c.z];
  };

  const swatches = () => (
    <>
      <div data-sandui-swatches="" className="grid gap-1 p-1" style={{ gridTemplateColumns: "repeat(5, 1fr)" }}>
        {SWATCHES.map((c) => <button key={c} type="button" data-sandui-swatch={c} aria-label={`Colour ${c}`} title={c} onClick={() => colour(c)} className="tactile rounded-md" style={{ height: 26, background: c, border: "1px solid rgba(255,255,255,.35)" }} />)}
      </div>
      <label className="flex items-center gap-2 px-2" style={{ height: 28, color: DIM }}>Any colour <input type="color" data-sandui-colour-any="" onChange={(e) => colour(e.target.value)} style={{ width: 36, height: 22, background: "transparent", border: 0 }} /></label>
      {!r?.obj || isPainted(r.obj) ? <button type="button" data-sandui-item="own-colours" onClick={() => colour(null)} className="tactile rounded-md px-2" style={{ height: 26, color: INK, background: "rgba(255,255,255,.08)", border: `1px solid ${EDGE}`, font: FONT }}>↺ {r?.obj ? "Its own colours" : "Back to its blocks"}</button> : null}
    </>
  );
  /* 🎡 WHEELBACK: what the wheel can do about the thing under the pointer. */
  const about = (): SandWheelProps["act"] => {
    const root = member && r?.obj ? memberRoot(member) : null, sel = useSandbox.getState().selected, g = r && !r.obj ? groundAt() : null;
    return {
      pick: () => setPicking(true),
      place: () => { if (!menu) return; setPlaceAt({ x: menu.x / Math.max(1, box.w - right), y: menu.y / Math.max(1, box.h) }); useSandUi.getState().setPlacing(true); },
      open: (f) => openIface(f, box),
      ...(r && menu?.found ? {
        select: () => { chosen.current = { found: menu.found!, at: menu.at }; if (r.obj) bindMember(member); glow(chosen.current); say(`Selected ${r.what} (Esc lets go)`); },
        colour: swatches,
        mention: () => mention(menu.found!, menu.at),
      } : {}),
      ...(member && r?.obj ? {
        look: () => st?.lookAtMember(member),
        panel: () => { bindMember(member); const pn = usePanels.getState(); pn.load(); if (!pn.open.includes("creature")) pn.flip("creature"); },
        ...(root && st ? { cloak: { on: isCloaked(root), run: () => { const on = !isCloaked(root); cloak(st, root, on); say(on ? `${nameOfMember(member)} goes invisible from the feet up` : `${nameOfMember(member)} comes back`); } } } : {}),
        ...(member !== "main" ? { out: () => useSandbox.getState().remove(member) } : {}),
      } : {}),
      ...(g && st ? { send: { who: nameOfMember(sel), run: () => { st.ping(sel, g[0], g[1]); say(`${nameOfMember(sel)} heads there`); } } } : {}),
    };
  };

  return (
    <div data-sandui="" style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 7 }}>
      <PlacedButtons box={{ ...box, w: Math.max(0, box.w - right) }} say={say} />
      <Windows equip={item => equipInSandbox(stage(), item)} box={box} right={right} wrap={wrap} look={(id) => stage()?.lookAtMember(id)} play={(id, clip) => stage()?.startWith(id, clip)} say={say} />
      <Launcher box={box} placeAt={placeAt} clearPlaceAt={() => setPlaceAt(null)} say={say} />
      {menu ? (
        <>
          <div data-sandui-menu-shade="" style={{ position: "absolute", inset: 0, pointerEvents: "auto" }} onPointerDown={(e) => { e.stopPropagation(); shut(); }} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); shut(); }} />
          <SandWheel opacity={opacity} setOpacity={v => setOpacity(saveOpacity(v))} at={wheelAt} kind={r?.kind ?? "none"} what={r?.what ?? ""} title={r ? `About ${r.what}` : "The sandbox"} step={step} onClose={shut} act={about()}
            head={r && menu.found ? (
              <div data-sandui-menu-head="" className="flex items-center gap-1" style={{ font: FONT, color: INK }}>
                <span aria-hidden style={{ fontSize: 15 }}>{iconOf(r.kind)}</span>
                <span className="min-w-0 flex-1"><b className="block truncate" title={r.what}>{r.what}</b><span style={{ color: DIM, fontSize: 10.5 }}>{r.blocks ? sizeWords({ count: r.blocks, capped: r.thing?.capped }) : r.size} · {menu.at + 1} of {menu.found.rungs.length}</span></span>
                <button type="button" data-sandui-smaller="" aria-label="The smaller thing" title="Smaller (wheel up)" disabled={menu.at <= 0} onClick={() => step(-1)} className="tactile rounded-md" style={stepBtn}>−</button>
                <button type="button" data-sandui-bigger="" aria-label="The bigger thing it is part of" title="Bigger: what it is part of (wheel down)" disabled={menu.at >= menu.found.rungs.length - 1} onClick={() => step(1)} className="tactile rounded-md" style={stepBtn}>+</button>
              </div>
            ) : null} />
        </>
      ) : null}
      {picking ? (
        <div data-sandui-picking="" style={{ position: "absolute", left: "50%", top: 44, transform: "translateX(-50%)", pointerEvents: "auto", background: BG, border: "1px solid #ffe14d88", borderRadius: 8, padding: "4px 10px", color: INK, font: FONT, display: "flex", gap: 8, alignItems: "center" }}>
          🖱 Click what to mention (wheel: bigger / smaller)
          <button type="button" data-sandui-picking-stop="" onClick={() => setPicking(false)} className="tactile rounded-md px-2" style={{ height: 22, color: DIM, background: "transparent", border: `1px solid ${EDGE}`, font: FONT }}>Esc</button>
        </div>
      ) : null}
      {picking && lit ? (
        <div data-sandui-picking-label={lit.found.rungs[lit.at]?.kind} style={{ position: "absolute", left: Math.min(lit.x + 14, box.w - 230), top: lit.y + 16, maxWidth: 220, pointerEvents: "none", background: "rgba(10,6,20,.88)", border: "1px solid #ffe14d88", borderRadius: 6, padding: "3px 8px", color: "#fff", font: FONT }}>
          <b className="block">{lit.found.rungs[lit.at]?.what}</b>
          <span style={{ color: "rgba(255,255,255,.65)" }}>{lit.found.rungs[lit.at]?.size} · click to mention</span>
        </div>
      ) : null}
      {said ? <p data-sandui-said="" style={{ position: "absolute", left: "50%", bottom: 52, transform: "translateX(-50%)", margin: 0, pointerEvents: "none", background: BG, border: `1px solid ${EDGE}`, borderRadius: 8, padding: "4px 10px", color: INK, font: FONT, whiteSpace: "nowrap", maxWidth: "80%", overflow: "hidden", textOverflow: "ellipsis" }}>{said}</p> : null}
    </div>
  );
}
const stepBtn: React.CSSProperties = { width: 24, height: 24, color: INK, background: "rgba(255,255,255,.08)", border: `1px solid ${EDGE}`, font: "700 14px Inter, system-ui, sans-serif", cursor: "pointer" };

/** Open an interface over the sandbox (a big tool opens in its place on the left side). */
export function openIface(f: Iface, box: { w: number; h: number }, owner: "builder" | "sandbox" | null = null) {
  if (f.run) { const pn = usePanels.getState(); pn.load(); pn.setWide(null); f.run(); return; }
  if (f.wide) { const pn = usePanels.getState(); pn.load(); pn.setWide(f.wide); return; }
  const ui = useSandUi.getState();
  ui.load();
  const s = useSandUi.getState();
  const who = owner ?? (s.own.includes(f.id) ? "sandbox" : "builder");
  // Pins already persist in sandStore. Reopen the last pinned dimensions
  // even when a resize took the window away from its catalog size.
  let size = f.size;
  for (const key of Object.keys(s.pins).reverse()) {
    try {
      const [owner, id, w, h] = JSON.parse(key);
      if (owner === who && id === f.id && Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
        size = { w, h };
        break;
      }
    } catch { /* ignore malformed saved keys */ }
  }
  s.open(f.id, who, opening(s, f.id, who, box, size));
}

/* ---- 2. the pop-ups ---- */

function Windows({ box, right, wrap, look, play, equip, say }: { equip: (item: HeldItem) => boolean; box: { w: number; h: number }; right: number; wrap: React.RefObject<HTMLDivElement | null>; look: (id: string) => void; play: (id: string, clip: string) => void; say: (t: string) => void }) {
  const wins = useSandUi((s) => s.windows);
  return <>{wins.map((w) => <Window equip={equip} key={layoutKey(w)} w={w} box={box} right={right} wrap={wrap} look={look} play={play} say={say} />)}</>;
}

function Window({ w, box, right, wrap, look, play, equip, say }: { equip: (item: HeldItem) => boolean; w: Win; box: { w: number; h: number }; right: number; wrap: React.RefObject<HTMLDivElement | null>; look: (id: string) => void; play: (id: string, clip: string) => void; say: (t: string) => void }) {
  const f = ifaceOf(w.id);
  const ui = useSandUi.getState;
  const [ghost, setGhost] = React.useState<{ x: number; y: number; over: boolean } | null>(null);
  const pin = useSandUi(s => s.pins[pinKey(w)]);
  const key = layoutKey(w, f?.revision);
  const [anchor, setAnchor] = React.useState<Anchor | null>(null);
  const rating = useSandUi(s => s.ratings[layoutKey(w)]);
  const winner = useSandUi(s => s.layouts[key]);
  const [preview, setPreview] = React.useState<Layout>(winner ?? "rows");
  const [expanded, setExpanded] = React.useState(false);
  const cards = (winner ?? preview) === "cards";
  const keep = (layout: Layout) => ui().keepLayout(key, layout);
  if (!f || !f.render) return null;
  const fit = expanded && box.w ? { ...w, x: 0, y: 0, w: box.w, h: box.h } : box.w ? fitWindow({ ...w, ...pin }, box) : w;
  const togglePin = () => {
    if (pin) ui().move(w.id, pin);
    const pos = expanded ? fitWindow(w, box) : fit;
    ui().pin({ ...w, x: pos.x, y: pos.y }, !pin);
    setAnchor(null);
  };
  const sandbox = w.owner === "sandbox";
  /* drag by the head (the window hears the pointer first, in capture: the sandbox's view stops pointer-up bubbling) */
  const drag = (e: React.PointerEvent, kind: "move" | "size") => {
    if (expanded) return;
    if (pin && kind === "move") return;
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    ui().front(w.id);
    const sx = e.clientX, sy = e.clientY, start = { ...fit };
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      const next = fitWindow({ ...start, x: start.x + dx, y: start.y + dy }, box);
      if (kind === "move") ui().move(w.id, { x: next.x, y: next.y });
      else ui().move(w.id, { w: Math.max(260, Math.round(start.w + dx)), h: Math.max(180, Math.round(start.h + dy)) });
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
      if (kind !== "size" || ev.type === "pointercancel") return;
      const current = ui().windows.find(win => win.id === w.id);
      if (current && pin && !ui().pins[pinKey(current)]) ui().pin({ ...current, ...pin }, true);
    };
    window.addEventListener("pointercancel", up, true);
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", up, true);
  };
  /* ⤓ the grip: dragged into the world (anywhere outside this window, over the sandbox's view), it becomes the sandbox's own */
  const dropIn = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const el = wrap.current;
    if (!el) return;
    const sx = e.clientX, sy = e.clientY;
    const overWorld = (x: number, y: number) => {
      const r = el.getBoundingClientRect();
      const inBox = x > r.left && x < r.right - right && y > r.top && y < r.bottom;
      const me = el.querySelector(`[data-sandui-window="${w.id}"]`)?.getBoundingClientRect();
      const onMe = me && x > me.left && x < me.right && y > me.top && y < me.bottom;
      return inBox && !onMe;
    };
    const move = (ev: PointerEvent) => { const r = el.getBoundingClientRect(); setGhost({ x: ev.clientX - r.left, y: ev.clientY - r.top, over: overWorld(ev.clientX, ev.clientY) }); };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move, true); window.removeEventListener("pointerup", up, true);
      setGhost(null);
      const moved = Math.hypot(ev.clientX - sx, ev.clientY - sy) > 6;
      if (!moved || overWorld(ev.clientX, ev.clientY)) {
        ui().makeOwn(w.id);
        say(f.ownVersion ? `${f.emoji} ${f.name} is the sandbox's own now (the Builder keeps its own)` : `${f.emoji} ${f.name} is a sandbox interface now`);
      }
    };
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", up, true);
  };
  return (
    <>
      <section data-sandui-window={w.id} data-owner={w.owner} aria-label={`${f.name}, ${sandbox ? "the sandbox's own interface" : "a Builder interface"}`}
        onPointerDown={(e) => { e.stopPropagation(); ui().front(w.id); }} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}
        className="flex flex-col" style={{ position: "absolute", left: fit.x, top: fit.y, width: fit.w, height: fit.h, zIndex: 10 + w.z, pointerEvents: "auto", background: BG, border: `1px solid ${sandbox ? "#7fe8ff88" : `${f.colour}88`}`, borderRadius: 12, color: INK, font: FONT, boxShadow: `0 14px 40px rgba(0,0,0,.55), 0 0 0 1px ${sandbox ? "#7fe8ff22" : `${f.colour}22`}`, overflow: "hidden" }}>
        {!winner && w.id !== "chat-previews" && <div className="flex flex-wrap items-center gap-1 px-2 py-1" role="group" aria-label="Preview a layout">
          {(["rows", "cards"] as const).map(layout => (
            <button key={layout} type="button" aria-pressed={layout === preview} title="Click to preview, double-click to keep"
              onClick={() => setPreview(layout)} onDoubleClick={() => keep(layout)}
              className="tactile rounded-md px-2" style={{ ...headBtn, background: layout === preview ? "#245368" : "transparent" }}>
              {layout === "cards" ? "Grouped cards" : "Compact rows"}
            </button>
          ))}
          <button type="button" onClick={() => keep(preview)} className="tactile rounded-md px-2" style={headBtn}>Keep</button>
        </div>}
        <header data-sandui-window-head="" onContextMenu={e => setAnchor(menuAnchor(e))} onPointerDown={(e) => drag(e, "move")} className="flex items-center gap-2" style={{ ...(cards ? { margin: "8px 8px 0", outline: "1px solid " + EDGE, borderRadius: 10 } : {}), padding: "6px 8px", borderBottom: `1px solid ${EDGE}`, cursor: pin ? "default" : "grab", touchAction: "none", flexWrap: "wrap", userSelect: "none", background: `linear-gradient(90deg, ${sandbox ? "#7fe8ff" : f.colour}22, transparent 70%)` }}>
          <span aria-hidden style={{ fontSize: 16 }}>{f.emoji}</span>
          <span className="min-w-0 flex-1" style={{ flexBasis: cards || fit.w < 410 ? "80%" : undefined }}>
            <b style={{ fontSize: 13 }}>{f.name}</b>
            <span data-sandui-owner={w.owner} className="ml-2 rounded-full px-2" style={{ fontSize: 10.5, fontWeight: 800, color: "#04121c", background: sandbox ? "#7fe8ff" : f.colour }}>{sandbox ? "Sandbox interface" : "Builder interface"}</span>
            <span data-sandui-where="" className="block truncate" style={{ color: DIM, fontSize: 11 }} title={`${f.sandbox}\nIn the Builder: ${f.builder}`}>{sandbox ? f.sandbox : `In the Builder: ${f.builder}`}</span>
          </span>
          {sandbox
            ? (f.ownVersion ? <button type="button" data-sandui-builders={w.id} onPointerDown={(e) => e.stopPropagation()} onClick={() => ui().open(w.id, "builder")} title="Show the Builder's own instead (this one stays the sandbox's)" className="tactile shrink-0 rounded-md px-2" style={headBtn}>Builder's</button> : null)
            : <button type="button" data-sandui-drop-in={w.id} onPointerDown={dropIn} onClick={() => { if (!useSandUi.getState().own.includes(w.id)) { ui().makeOwn(w.id); say(`${f.emoji} ${f.name} is the sandbox's own now`); } }} title="Drag this into the world (or press it): it becomes the sandbox's own interface" className="tactile shrink-0 rounded-md px-2" style={{ ...headBtn, cursor: "grab", color: "#04121c", background: "#7fe8ff", border: 0, fontWeight: 800 }}>⤓ Into the sandbox</button>}
          {w.id === "chat-previews" && <button type="button" data-expand-rounds="" aria-pressed={expanded} style={headBtn} onPointerDown={e=>e.stopPropagation()} onClick={()=>setExpanded(!expanded)}>{expanded ? "Restore" : "Fill workspace"}</button>}
          <button type="button" data-sandui-pin={w.id} aria-pressed={!!pin} title={`${pin ? "Unpin" : "Lock opening position at"} ${w.w} × ${w.h}`} onPointerDown={e => e.stopPropagation()}
            onClick={togglePin}
            className="tactile rounded-md px-2" style={{ ...headBtn, color: pin ? "#7fe8ff" : INK }}>{pin ? "Unpin" : "Pin"}</button>
          <button type="button" data-sandui-window-close={w.id} aria-label={`Shut ${f.name}`} title="Shut it (right-click the world › Open an interface brings it back)" onPointerDown={(e) => e.stopPropagation()} onClick={() => ui().close(w.id)} className="tactile grid shrink-0 place-items-center rounded-md" style={{ width: 26, height: 26, color: DIM, background: "transparent", border: `1px solid ${EDGE}` }}><X className="size-3.5" /></button>
        </header>
        <div data-sandui-window-body="" className="relative min-h-0 flex-1" style={{ overflow: "auto", ...(cards ? { margin: 8, background: "#ffffff09", border: "1px solid " + EDGE, borderRadius: 10 } : {}), padding: f.id === "mob" ? 0 : 10 }}>
          <React.Suspense fallback={<span style={{ color: DIM, padding: 10, display: "block" }}>Opening…</span>}>
            {f.render({ equip, owner: w.owner, close: () => ui().close(w.id), look, play })}
          </React.Suspense>
        </div>
        <div aria-hidden data-sandui-window-size="" onPointerDown={(e) => drag(e, "size")} style={{ position: "absolute", right: 0, bottom: 0, width: 16, height: 16, touchAction: "none", cursor: "nwse-resize", background: `linear-gradient(135deg, transparent 50%, ${EDGE} 50%)` }} />
      </section>
      {anchor && <Actions anchor={anchor} close={() => setAnchor(null)} rating={rating} rate={n => ui().rateWindow(w, n)}>
        <Button size="sm" onClick={togglePin}>{pin ? "Unpin this size" : "Pin at this size and position"}</Button>
        <Button size="sm" onClick={() => {
          const { x, y } = placeNew([], box, w);
          ui().pin(w, false);
          ui().move(w.id, { x, y });
          setExpanded(false);
          setAnchor(null);
        }}>Reset position</Button>
        <Button size="sm" onClick={() => ui().close(w.id)}>Close window</Button>
      </Actions>}
      {ghost ? (
        <div data-sandui-drop-ghost={ghost.over ? "over" : ""} style={{ position: "absolute", left: ghost.x - 70, top: ghost.y - 16, width: 140, height: 32, zIndex: 999, pointerEvents: "none", display: "grid", placeItems: "center", borderRadius: 8, font: FONT, color: "#04121c", background: ghost.over ? "#7fe8ff" : "rgba(127,232,255,.45)", boxShadow: ghost.over ? "0 0 18px #7fe8ff" : undefined }}>
          {f.emoji} {ghost.over ? "Let go: the sandbox's" : "Into the world…"}
        </div>
      ) : null}
    </>
  );
}
const headBtn: React.CSSProperties = { height: 24, fontSize: 11.5, color: INK, background: "rgba(255,255,255,.07)", border: `1px solid ${EDGE}`, cursor: "pointer" };

/* ---- the Interfaces list (from the panel icons' 🪟) and Place a button ---- */

const ICONS = ["⭐", "🧬", "❓", "🐂", "🕸️", "🔫", "🧟", "🦎", "🗺️", "🎬", "🎨", "🧪", "📦", "🚪", "🔥", "💡"];

function Launcher({ box, placeAt, clearPlaceAt, say }: { box: { w: number; h: number }; placeAt: { x: number; y: number } | null; clearPlaceAt: () => void; say: (t: string) => void }) {
  const open = useSandUi((s) => s.launcher), placing = useSandUi((s) => s.placing), newIn = useSandUi((s) => s.newIn), own = useSandUi((s) => s.own);
  const ui = useSandUi.getState;
  const [to, setTo] = React.useState(IFACES[0]!.id);
  const [label, setLabel] = React.useState("");
  const [icon, setIcon] = React.useState(ICONS[0]!);
  const [colour, setColour] = React.useState<string>(SWATCHES[5]);
  const hidden = useSandUi(s => s.hidden);
  const buttons = useSandUi(s => s.buttons);
  const layouts = useSandUi(s => s.layouts);
  /* 🧹 C117: it stood on World, Light and Interfaces, and on Rig's keys: it keeps above whatever is along the bottom, in its own column. */
  const me = React.useRef<HTMLButtonElement>(null), [lift, setLift] = React.useState(8);
  React.useEffect(() => {
    if (open) return;
    const fit = () => {
      const el = me.current, host = el?.offsetParent?.getBoundingClientRect(), r = el?.getBoundingClientRect();
      if (el && host && r?.width) setLift(liftOver(drawnBoxes(modelBox(el), FOOT_BARS), r, r.height, host.bottom));
    };
    fit();
    const t = window.setInterval(fit, 400);
    return () => window.clearInterval(t);
  }, [open]);
  if (!open) return (
    <Button ref={me} data-sandui-edit-folder="" aria-expanded={false} size="xs" className="max-w-24 rounded-full" style={{ position: "absolute", bottom: lift, left: 48, pointerEvents: "auto", zIndex: 30 }}
      onPointerDown={e => e.stopPropagation()} onClick={() => ui().setLauncher(true)}>Test Folder</Button>
  );
  const duplicateDoom = to === "doom" && buttons.some(b => b.to === to);
  const place = async () => {
    if (duplicateDoom) return;
    const f = ifaceOf(to);
    const b = ui().place({ to, label: label.trim() || f?.name || to, icon, colour,
      docked: !placeAt, edge: placeAt ? "free" : "left", x: placeAt?.x ?? 0, y: placeAt?.y ?? 0.4 });
    clearPlaceAt();
    ui().setPlacing(false);
    ui().setLauncher(false);
    setLabel("");
    say(`📌 ${b.icon} ${b.label} placed: drag it where you want it`);
    const r = await postPress({ kind: "say", target: "coordinator", text: buttonNote(b, f ? `${f.emoji} ${f.name} (${f.builder})` : to, `${Math.round(box.w)}×${Math.round(box.h)} px box`) });
    if (!r) ui().told(b.id); else say(`📌 Placed and kept here; the coordinator was not told yet: ${r}`);
  };
  return (
    <div data-sandui-edit-folder="" data-sandui-launcher="" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}
      style={{ position: "absolute", left: 48, bottom: lift, width: 290, maxWidth: "calc(100% - 56px)", maxHeight: box.h - lift - 8, overflowY: "auto", zIndex: 30, pointerEvents: "auto", background: BG, border: `1px solid ${EDGE}`, borderRadius: 10, padding: 8, color: INK, font: FONT, boxShadow: "0 10px 30px rgba(0,0,0,.5)" }}>
      <div className="flex items-center gap-2" style={{ marginBottom: 6 }}>
        <Button size="sm" aria-expanded onClick={() => ui().setLauncher(false)}>📂 Test Folder</Button>
        <button type="button" aria-label="Shut" data-sandui-launcher-close="" onClick={() => ui().setLauncher(false)} className="tactile ml-auto grid place-items-center rounded-md" style={{ width: 24, height: 24, color: DIM, background: "transparent", border: `1px solid ${EDGE}` }}><X className="size-3.5" /></button>
      </div>
      {!placing ? (
        <>
          {buttons.map(b => (
            <div key={b.id} className="py-1">
              <div className="flex items-center gap-1">
                <span className="min-w-0 flex-1 truncate" title={b.label}>{b.icon} {b.label}</span>
                <Button size="xs" onClick={() => ui().editButton(b.id, { inFolder: !b.inFolder })}>
                  {b.inFolder ? "Take out" : "Put in Test Folder"}
                </Button>
              </div>
              {b.inFolder && <ShortcutEditor b={b} />}
            </div>
          ))}
          <details className="rounded-md p-2" style={{ background: "#ffffff09" }}>
            <summary className="cursor-pointer font-bold">Customize</summary>
            <div className="flex flex-col gap-2 pt-2">
              <b>Show in Interfaces</b>
              {[["newIn", "New models from chats"], ["place", "Place a button"], ...IFACES.map(f => [f.id, f.name])].map(([id, name]) =>
                <label key={id} className="flex items-center gap-2">
                  <input type="checkbox" checked={!hidden.includes(id!)} onChange={e => ui().show(id!, e.target.checked)} />{name}
                </label>)}
              <b>Magnetic buttons</b>
              <div className="flex gap-1">
                <select className="min-w-0 flex-1" aria-label="Dock shortcut" style={{ background: BG }} value={to} onChange={e => setTo(e.target.value)}>
                  {IFACES.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
                <button type="button" className="tactile rounded-md px-2" style={headBtn} disabled={duplicateDoom || buttons.some(b => b.docked && b.to === to)}
                  onClick={() => {
                    const f = ifaceOf(to);
                    if (f) ui().place({ to, label: f.name, icon: f.emoji, colour: f.colour, x: 0.5, y: 0.4, docked: true, edge: "left" });
                  }}>Add</button>
              </div>
              {buttons.map(b => <div key={b.id} className="flex items-center gap-2">
                <span className="flex-1 truncate">{b.icon} {b.label}</span>
                <button type="button" style={headBtn} disabled={b.pinned || b.inFolder} onClick={() => ui().moveButton(b.id, b.docked ? 0.5 : b.x, b.y, !b.docked)}>{b.docked ? "Float" : "Dock"}</button>
                <button type="button" style={headBtn} onClick={() => ui().unplace(b.id)}>Remove</button>
              </div>)}
              {IFACES.flatMap(f => (["builder", "sandbox"] as const).map(owner => {
                const key = layoutKey({ owner, id: f.id }, f.revision);
                return layouts[key] && <button key={key} type="button" style={headBtn} onClick={() => ui().keepLayout(key, null)}>Choose again · {f.name} ({owner})</button>;
              }))}
            </div>
          </details>
          {IFACES.filter(f => !hidden.includes(f.id)).map((f) => (
            <button key={f.id} type="button" data-sandui-open={f.id} onClick={() => { openIface(f, box); ui().setLauncher(false); }} title={`In the Builder: ${f.builder}`}
              className="tactile flex w-full items-start gap-2 rounded-md px-2 py-1 text-left" style={{ color: INK, background: "transparent", border: 0, font: FONT, cursor: "pointer" }}>
              <span aria-hidden style={{ fontSize: 16 }}>{f.emoji}</span>
              <span className="min-w-0 flex-1"><b>{f.name}</b>{own.includes(f.id) ? <span style={{ color: "#7fe8ff" }}> · the sandbox's own</span> : null}<span className="block truncate" style={{ color: DIM, fontSize: 11 }}>{f.wide || f.run ? f.sandbox : `Builder: ${f.builder}`}</span></span>
            </button>
          ))}
          <div style={{ height: 1, margin: "6px 0", background: EDGE }} />
          {!hidden.includes("place") && <button type="button" data-sandui-place-open="" onClick={() => ui().setPlacing(true)} className="tactile flex w-full items-center gap-2 rounded-md px-2 text-left" style={{ height: 28, color: INK, background: "transparent", border: 0, font: FONT, cursor: "pointer" }}>📌 Place a button…</button>}
          {!hidden.includes("newIn") && <label className="flex items-center gap-2 px-2" style={{ height: 28, color: INK }} title="A model a chat makes comes into this sandbox by itself, built from its feet up">
            <input type="checkbox" data-sandui-newin="" checked={newIn} onChange={(e) => ui().setNewIn(e.target.checked)} /> New models from the chats come in here
          </label>}
        </>
      ) : (
        <div data-sandui-place-form="" className="flex flex-col gap-2">
          <label className="flex flex-col gap-1">Opens
            <select data-sandui-place-to="" value={to} onChange={(e) => setTo(e.target.value)} style={{ height: 26, color: INK, background: "#141029", border: `1px solid ${EDGE}`, borderRadius: 6, font: FONT }}>
              {IFACES.map((f) => <option key={f.id} value={f.id}>{f.emoji} {f.name}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1">Its words
            <input data-sandui-place-label="" value={label} placeholder={ifaceOf(to)?.name} onChange={(e) => setLabel(e.target.value)} style={{ height: 26, padding: "0 6px", color: INK, background: "#141029", border: `1px solid ${EDGE}`, borderRadius: 6, font: FONT }} />
          </label>
          <span>Icon (for now)</span>
          <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(8, 1fr)" }}>
            {ICONS.map((i) => <button key={i} type="button" data-sandui-place-icon={i} aria-pressed={icon === i} onClick={() => setIcon(i)} className="tactile rounded-md" style={{ height: 28, fontSize: 15, background: icon === i ? "rgba(127,232,255,.3)" : "rgba(255,255,255,.05)", border: `1px solid ${icon === i ? "#7fe8ff" : EDGE}` }}>{i}</button>)}
          </div>
          <span>Colour</span>
          <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(5, 1fr)" }}>
            {SWATCHES.map((c) => <button key={c} type="button" data-sandui-place-colour={c} aria-label={`Colour ${c}`} aria-pressed={colour === c} onClick={() => setColour(c)} className="tactile rounded-md" style={{ height: 22, background: c, border: colour === c ? "2px solid #fff" : "1px solid rgba(255,255,255,.3)" }} />)}
          </div>
          <div className="flex items-center gap-2">
            <span aria-hidden className="grid place-items-center rounded-full" style={{ width: 34, height: 34, fontSize: 17, background: colour, boxShadow: `0 0 10px ${colour}88` }}>{icon}</span>
            <span className="min-w-0 flex-1" style={{ color: DIM }}>{placeAt ? "Goes where you right-clicked" : "Starts on the left rail"}. Drag to move.</span>
          </div>
          <div className="flex gap-2">
            <button type="button" data-sandui-place-go="" disabled={duplicateDoom} onClick={() => void place()} className="tactile flex-1 rounded-md" style={{ height: 28, color: "#04121c", background: "#7fe8ff", border: 0, font: FONT, fontWeight: 800 }}>{duplicateDoom ? "Doom already exists" : "📌 Place it"}</button>
            <button type="button" onClick={() => { ui().setPlacing(false); clearPlaceAt(); }} className="tactile rounded-md px-3" style={{ height: 28, color: INK, background: "transparent", border: `1px solid ${EDGE}`, font: FONT }}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}

function ShortcutEditor({ b, onSave }: { b: Placed; onSave?: () => void }) {
  return (
    <form className="flex items-center gap-1" onSubmit={e => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      useSandUi.getState().editButton(b.id, {
        label: String(data.get("label")).trim() || b.label, colour: String(data.get("colour")),
      });
      onSave?.();
    }}>
      <input className="min-w-0 flex-1 rounded border border-border bg-panel px-1 text-fg" aria-label="Rename" name="label" defaultValue={b.label} maxLength={40} />
      <input className="w-7" type="color" aria-label="Color" name="colour" defaultValue={b.colour} />
      <Button type="submit" size="xs" optimistic doneLabel="Saved">Save</Button>
    </form>
  );
}

function PlacedButtons({ box, say }: { box: { w: number; h: number }; say: (t: string) => void }) {
  const buttons = useSandUi((s) => s.buttons);
  const [menuFor, setMenuFor] = React.useState<string | null>(null);
  const [drag, setDrag] = React.useState<ButtonDrag | null>(null);
  if (!box.w) return null;
  const { occupied, visible } = buttonSlots(buttons, box);
  const items = visible.map(({ b, pos }) => {
    return <PlacedButton key={b.id} b={b} pos={pos} occupied={occupied} box={box} say={say} setDrag={setDrag}
      menu={menuFor === b.id} setMenu={on => setMenuFor(on ? b.id : null)} />;
  });
  const snap = drag && snapMagneticEdge(drag, box, drag.neighbors);
  return (
    <div data-sandui-dock="">
      {items}
      {snap?.docked && <div data-sandui-snap={snap.edge} className="absolute size-10 rounded-full" style={{ left: snap.left, top: snap.top, border: "2px dashed var(--accent)" }} />}
      {drag && <div className="absolute grid size-10 place-items-center rounded-full" style={{ pointerEvents: "none", zIndex: 999,
        top: drag.top, left: drag.left, background: drag.b.colour, opacity: 0.75 }}>{drag.b.icon}</div>}
    </div>
  );
}

type Slot = { left: number; top: number };
type ButtonDrag = { neighbors: Slot[]; b: Placed; left: number; top: number };

function PlacedButton({ b, pos, occupied, box, say, menu, setMenu, setDrag }: { pos: Slot; occupied: Slot[]; b: Placed; box: { w: number; h: number }; say: (t: string) => void; menu: boolean; setMenu: (on: boolean) => void; setDrag: (drag: ButtonDrag | null) => void }) {
  const ui = useSandUi.getState;
  const f = ifaceOf(b.to);
  const S = BUTTON_SIZE;
  const { left, top } = pos;
  const [anchor, setAnchor] = React.useState({ x: 0, y: 0 });
  const down = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    setMenu(false);
    const rect = e.currentTarget.getBoundingClientRect();
    const root = e.currentTarget.closest("[data-sandui]")!.getBoundingClientRect();
    const sx = e.clientX, sy = e.clientY;
    let moved = false;
    const position = (ev: PointerEvent) => ({
      b, neighbors: occupied.filter(p => p !== pos), left: Math.max(0, Math.min(box.w - S, rect.left - root.left + ev.clientX - sx)),
      top: Math.max(0, Math.min(box.h - S, rect.top - root.top + ev.clientY - sy)),
    });
    const move = (ev: PointerEvent) => {
      if (b.pinned || (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5)) return;
      moved = true;
      setDrag(position(ev));
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
      setDrag(null);
      if (ev.type === "pointercancel") return;
      const drop = position(ev);
      if (moved) {
        const snap = snapMagneticEdge(drop, box, drop.neighbors);
        ui().moveButton(b.id, (snap.left + S / 2) / box.w, (snap.top + S / 2) / box.h, snap.edge);
      }
      else if (f) openIface(f, box);
    };
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
  };
  return (
    <>
      <Button size="icon" type="button" data-sandui-placed={b.id} data-edge={b.edge} onClick={e => { if (!e.detail && f) openIface(f, box); }} data-placed-to={b.to} data-told={b.told ? "" : undefined} title={`${b.label}: opens ${f?.name ?? b.to} · drag to move · right-click for more${b.told ? "" : " · the coordinator is not told yet"}`} aria-label={b.label}
        onPointerDown={down} onPointerUp={(e) => e.stopPropagation()} onContextMenu={(e) => { setAnchor(menuAnchor(e)); setMenu(!menu); }}
        className="tactile grid place-items-center rounded-full" style={{ position: "absolute", left, top, width: S, height: S, zIndex: b.docked ? 9 : 6, pointerEvents: "auto", fontSize: 18, background: b.colour, border: "2px solid rgba(255,255,255,.85)", boxShadow: `0 0 12px ${b.colour}aa, 0 3px 8px rgba(0,0,0,.45)`, cursor: "pointer", touchAction: "none" }}>
        <span aria-hidden>{b.icon}</span>
      </Button>
      {!b.docked && <span aria-hidden style={{ position: "absolute", left: left - 30, top: top + S + 2, width: S + 60, textAlign: "center", zIndex: 6, pointerEvents: "none", font: "700 10.5px Inter, system-ui, sans-serif", color: "#fff", textShadow: "0 1px 3px #000" }}>{b.label}</span>}
      {menu ? (
        <Actions id={b.id} anchor={anchor} close={() => setMenu(false)} rating={b.rating} rate={rating => ui().editButton(b.id, { rating })}>
          <Button size="sm" onClick={() => { setMenu(false); ui().editButton(b.id, { inFolder: true }); }}>Put in Test Folder</Button>
          <Button size="sm" onClick={() => {
            if (!b.pinned && b.docked) ui().moveButton(b.id, (left + S / 2) / box.w, (top + S / 2) / box.h, b.edge ?? "left");
            ui().editButton(b.id, { pinned: !b.pinned });
            setMenu(false);
          }}>{b.pinned ? "Unpin" : "Pin position"}</Button>
          <ShortcutEditor b={b} onSave={() => setMenu(false)} />
          <button type="button" role="menuitem" onClick={() => { setMenu(false); if (f) openIface(f, box); }} className="tactile w-full rounded-md px-2 text-left" style={rowBtn}>{f?.emoji} Open {f?.name}</button>
          {!b.told ? <button type="button" role="menuitem" data-sandui-placed-tell={b.id} onClick={async () => { setMenu(false); const r = await postPress({ kind: "say", target: "coordinator", text: buttonNote(b, f ? `${f.emoji} ${f.name} (${f.builder})` : b.to, `${Math.round(box.w)}×${Math.round(box.h)} px box`) }); if (!r) { ui().told(b.id); say("📌 The coordinator has it"); } else say(r); }} className="tactile w-full rounded-md px-2 text-left" style={rowBtn}>📨 Tell the coordinator</button> : null}
          <button type="button" role="menuitem" data-sandui-placed-remove={b.id} onClick={() => { setMenu(false); ui().unplace(b.id); }} className="tactile w-full rounded-md px-2 text-left" style={rowBtn}>🗑 Remove this button</button>
        </Actions>
      ) : null}
    </>
  );
}
const rowBtn: React.CSSProperties = { height: 28, color: INK, background: "transparent", border: 0, font: FONT, cursor: "pointer" };

type Anchor = { x: number; y: number };
function menuAnchor(e: React.MouseEvent): Anchor {
  e.preventDefault();
  e.stopPropagation();
  const root = e.currentTarget.closest("[data-sandui]")!.getBoundingClientRect();
  return { x: e.clientX - root.left, y: e.clientY - root.top };
}

function Actions({ anchor, close, children, rating, rate, id }: {
  anchor: Anchor; close: () => void; children: React.ReactNode; rating?: number; rate: (n: number) => void; id?: string;
}) {
  const dialog = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { dialog.current?.focus(); }, []);
  return <>
    <div className="absolute inset-0" style={{ pointerEvents: "auto", zIndex: 1000 }}
      onPointerDown={e => { e.stopPropagation(); close(); }} onContextMenu={e => e.preventDefault()} />
    <div data-sandui-placed-menu={id} role="dialog" aria-label="Sandbox actions" ref={dialog} tabIndex={-1}
      onPointerDown={e => e.stopPropagation()} onWheel={e => e.stopPropagation()}
      onKeyDown={e => { e.stopPropagation(); if (e.key === "Escape") close(); }}
      className="absolute flex flex-col gap-1 overflow-auto rounded-lg border border-border bg-panel p-2 text-fg shadow-lg"
      style={{ left: `max(0px, min(${anchor.x}px, 100% - 224px))`, top: `max(0px, min(${anchor.y}px, 100% - 248px))`,
        width: 224, maxHeight: "100%", pointerEvents: "auto", zIndex: 1001, font: FONT }}>
      {children}
      <label className="flex items-center gap-2">Rate
        <select className="flex-1 bg-panel" value={rating ?? ""} onChange={e => rate(+e.target.value)}>
          <option disabled value="">Choose score</option>
          {Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}/10</option>)}
        </select>
      </label>
    </div>
  </>;
}

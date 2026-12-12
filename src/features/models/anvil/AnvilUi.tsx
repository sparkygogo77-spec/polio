"use client";
/**
 * 🔨 ANVIL (J, 11 Dec 2026): looking an item over on the anvil ("rotatable the model alone and zoomable and each part of
 * the gun selectable and markable"), and the list a right click on the anvil opens ("i walk up to it and right click to
 * access models as well, or items more specifically").
 *
 * Up: a drag turns the item alone, the wheel comes nearer (far back is walking away), a click picks the part under the
 * pointer (its name, Mark, whole item), Esc or a walking key puts it down. While Mark models is open, or marks are on it,
 * a drag turns the view round it instead, so the marks stay where they were drawn.
 */
import * as React from "react";
import * as THREE from "three";
import type { ModelStage } from "../viewer";
import type { Mark3d } from "@/features/markup/model/session";
import { useSandbox } from "@/features/creatures/sandbox";
import { GUNS, ITEMS } from "@/features/play/hotbar";
import { Glow } from "../select/glow";
import { bodies, boxOfObj, objectRungs, outline, type Rung } from "../select/SelectTool";
import { sameFile } from "../spawn";
import { baseName, itemKind, onAnvil, type ItemRef } from "./items";
import { openAnvil, useAnvil } from "./store";
import { ForgeStrip, PartMenu } from "./ForgeUi";
import { useTune } from "./tune";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)", BG = "rgba(10,8,26,0.95)";
const FONT = "500 12px Inter, system-ui, sans-serif";
const ICON = { gun: "🔫", lantern: "🏮", thing: "💍" } as const;
const WALK = new Set(["KeyW", "KeyA", "KeyS", "KeyD"]);
/** The game's own items, always in the anvil's list. */
const GAME = [...ITEMS.filter((i) => i.kind === "lantern"), ...GUNS].filter((i) => i.url).map((i) => ({ name: i.label, url: i.url! }));

export function AnvilUi({ stage, wrap, model, mark, marks, marking, onMark, folder, right }: {
  stage: () => ModelStage | null; wrap: React.RefObject<HTMLDivElement | null>; model: string; mark: Mark3d | null; /** marks on the model now */ marks: number;
  /** Mark models is open */ marking: boolean; onMark: () => void; /** the folder's list (‹ ›) */ folder: { name: string; url: string }[]; /** px the right-hand panel takes */ right: number;
}) {
  const menu = useAnvil((s) => s.menu);
  useAnvil((s) => s.rev);
  const a = stage()?.anvil ?? null;
  const up = a?.state === "up", now = a?.now ?? null;
  const [part, setPart] = React.useState<{ rungs: Rung[]; at: number } | null>(null);
  const [foot, setFoot] = React.useState(80);
  /* 🔨 ANVILFORGE: the part under the pointer (it stays while the pointer goes to the strip) */
  const [over, setOver] = React.useState<string | null>(null);
  React.useEffect(() => { setOver(null); }, [now?.id, now?.url]);
  const glow = React.useRef<Glow | null>(null);
  const keep = React.useRef({ marks, marking });
  keep.current = { marks, marking };
  const light = React.useCallback((r: Rung | null) => {
    const st = stage();
    if (!st) return;
    if (!glow.current) glow.current = new Glow();
    if (glow.current.group.parent !== st.scene) st.scene.add(glow.current.group);
    glow.current.show(r ? { ...r, box: r.obj ? boxOfObj(r.obj) : r.box } : null);
    st.dirty = true;
  }, [stage]);
  React.useEffect(() => () => { glow.current?.dispose(); glow.current = null; openAnvil(null); }, []);
  React.useEffect(() => { setPart(null); }, [up, now?.id, now?.url]);
  React.useEffect(() => { light(part && !marking ? part.rungs[part.at] ?? null : null); }, [part, marking, light]);

  /* the bar stands on whatever is along the bottom (the model bar grows and wraps) */
  React.useEffect(() => {
    if (!up) return;
    const fit = () => {
      const el = wrap.current?.getBoundingClientRect(), f = wrap.current?.querySelector("[data-model-board-foot]")?.getBoundingClientRect();
      if (el && f) setFoot(Math.round(el.bottom - f.top) + 8);
    };
    fit();
    const t = window.setInterval(fit, 300);
    return () => window.clearInterval(t);
  }, [up, wrap]);

  /* 🔨 ANVILFORGE: Play's own line stands under the rounds' bar, never behind it */
  React.useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () => { const b = el.querySelector("[data-sandrounds-bar]")?.getBoundingClientRect(); el.style.setProperty("--rounds-foot", `${b && b.height > 4 ? Math.round(b.bottom - el.getBoundingClientRect().top) + 6 : 8}px`); };
    fit();
    const t = window.setInterval(fit, 400);
    return () => { window.clearInterval(t); el.style.removeProperty("--rounds-foot"); };
  }, [wrap]);

  /* ---- up: turn it, come nearer, pick a part, put it down ---- */
  React.useEffect(() => {
    const el = wrap.current, st = stage();
    if (!up || !el || !st) return;
    const canvas = st.renderer.domElement, was = canvas.style.cursor;
    canvas.style.cursor = "grab";
    let drag: { x: number; y: number; sx: number; sy: number } | null = null;
    /* its marks stay where they were drawn: then the view turns, not the item */
    const alone = () => !keep.current.marking && !keep.current.marks;
    const down = (e: PointerEvent) => {
      if (e.target !== canvas || e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY };
      st.controls.enabled = !alone();
      if (alone()) canvas.style.cursor = "grabbing";
    };
    let raf = 0;
    const look = (e: PointerEvent) => {
      if (e.target !== canvas || e.buttons || raf) return;
      const { clientX, clientY } = e;
      raf = requestAnimationFrame(() => { raf = 0; const f = st.anvil?.forge; if (st.disposed || !f?.parts.length || f.busy) return; const h = st.anvil!.hit(st.rayAt(clientX, clientY)), p = h?.item ? f.partAt(h.mesh) : null; if (p) setOver(p.group); canvas.style.cursor = p ? "pointer" : "grab"; });
    };
    const move = (e: PointerEvent) => {
      look(e);
      if (!drag || !(e.buttons & 1)) return;
      if (alone()) st.anvil?.spin(e.clientX - drag.x, e.clientY - drag.y);
      drag.x = e.clientX; drag.y = e.clientY;
    };
    const lift = (e: PointerEvent) => {
      const d = drag; drag = null;
      st.controls.enabled = true; canvas.style.cursor = "grab";
      if (!d || e.button !== 0 || Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 4 || keep.current.marking) return;
      const h = st.anvil?.hit(st.rayAt(e.clientX, e.clientY));
      /* 🔨 ANVILFORGE: a press on a part goes to its own option ("take me to the option it is"), when it has another */
      const p = h?.item ? st.anvil!.forge.partAt(h.mesh) : null;
      if (p) { setOver(p.group); const go = [...el.querySelectorAll<HTMLElement>("[data-forge-info]")].find((x) => x.dataset.forgeInfo === p.group)?.querySelector<HTMLElement>("[data-forge-option]"); if (go) { go.click(); return; } }
      const body = h?.item ? bodies(st, model).find((b) => b.root === st.anvil?.now?.root) : null;
      const rungs = body && h ? objectRungs(h.mesh, { ...body, name: st.anvil!.now!.name.replace(/[_-]+/g, " ") }) : [];
      setPart(rungs.length ? { rungs, at: 0 } : null);
    };
    const wheel = (e: WheelEvent) => {
      if (e.target !== canvas || e.shiftKey || keep.current.marking) return;
      e.preventDefault(); e.stopPropagation();
      st.anvil?.zoom(e.deltaY > 0 ? 1.12 : 1 / 1.12);
    };
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
      if (useAnvil.getState().menu || useTune.getState().menu || keep.current.marking) return;
      if (e.code !== "Escape" && !(WALK.has(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      st.anvil?.leave();
    };
    el.addEventListener("pointerdown", down, true);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", lift, true);
    el.addEventListener("wheel", wheel, { capture: true, passive: false });
    window.addEventListener("keydown", key, true);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", lift, true);
      el.removeEventListener("wheel", wheel, { capture: true } as EventListenerOptions);
      window.removeEventListener("keydown", key, true);
      st.controls.enabled = !st.flyer?.on;
      canvas.style.cursor = was;
    };
  }, [up, wrap, stage, model]);

  /* ---- the anvil's list ---- */
  React.useEffect(() => {
    if (!menu) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); openAnvil(null); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [menu]);
  const shelf: ItemRef[] = a?.shelf ?? [];
  const same = (a: string, b: string) => sameFile(a, b) || baseName(a) === baseName(b);
  const have = (url: string) => shelf.some((x) => x.url && same(x.url, url));
  const pickHere = (id: string) => { openAnvil(null); void a?.show(id).then(() => a.lift()); };
  const bring = (x: { name: string; url: string }) => {
    const st = stage(), id = useSandbox.getState().add({ name: x.name, url: x.url });
    openAnvil(null);
    if (!id || !st) return;
    /* it comes through the sandbox's own list, then up for a look */
    let n = 0;
    const wait = window.setInterval(() => { if (st.disposed || n++ > 80) return window.clearInterval(wait); if (st.anvil?.now?.id === id) { window.clearInterval(wait); st.anvil.lift(); } }, 100);
  };
  const more = folder.filter((x) => onAnvil(x.name, x.url) && !have(x.url) && !GAME.some((g) => same(g.url, x.url)));
  const row = (key: string, x: { name: string; url: string }, go: () => void, on: boolean, drop?: () => void) => (
    <div key={key} className="flex items-center">
      <button type="button" role="menuitemradio" aria-checked={on} data-anvil-item={x.name} onClick={go} className="tactile flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 text-left hover:bg-white/10"
        style={{ height: 28, color: INK, background: on ? "rgba(127,232,255,.16)" : "transparent", border: 0, font: FONT, cursor: "pointer" }}>
        <span aria-hidden>{ICON[itemKind(x.name, x.url) ?? "thing"]}</span><span className="min-w-0 truncate">{x.name}</span>
      </button>
      {drop ? <button type="button" data-anvil-drop={x.name} aria-label={`Take ${x.name} off the list`} title="Take it out of the sandbox" onClick={drop} className="tactile shrink-0 rounded px-1.5" style={{ color: DIM, background: "transparent", border: 0, cursor: "pointer" }}>×</button> : null}
    </div>
  );
  const head = (t: string) => <p style={{ margin: "6px 8px 2px", color: DIM, font: "600 10.5px Inter, system-ui, sans-serif" }}>{t}</p>;
  const box = wrap.current?.getBoundingClientRect();
  const r = part?.rungs[part.at] ?? null;
  const btn: React.CSSProperties = { height: 24, padding: "0 8px", borderRadius: 6, color: "#fff", background: "rgba(255,255,255,.1)", border: "1px solid rgba(255,255,255,.2)", font: "600 11.5px Inter, system-ui, sans-serif", whiteSpace: "nowrap", cursor: "pointer" };
  const markPart = () => {
    const st = stage();
    if (!st || !mark || !r?.obj) return;
    /* Mark models opens first, then the mark is laid in it (laid before it opened, the page stood still). */
    const obj = r.obj;
    setPart(null);
    onMark();
    window.setTimeout(() => { if (st.disposed) return; const b = boxOfObj(obj); mark.addPick({ what: r.what, kind: r.kind, box: b, parts: r.parts }, outline(st, b)); }, 300);
  };
  return (
    <div data-anvil-ui="" style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 6 }}>
      {up && now && !marking ? (
        <div style={{ position: "absolute", left: 60, right: right + 8, bottom: foot, display: "flex", justifyContent: "center" }}>
          <div data-anvil-bar="" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} title="Drag turns it · wheel comes nearer · click a part · Esc or W A S D puts it down"
            className="flex flex-col items-center gap-1 rounded-lg px-2 py-1" style={{ pointerEvents: "auto", background: BG, border: `1px solid ${EDGE}`, color: INK, font: FONT, maxWidth: "100%" }}>
            <ForgeStrip stage={stage} wrap={wrap} hover={over} onHover={setOver} marking={marking} />
            <div className="flex flex-wrap items-center justify-center gap-1.5">
            <b className="truncate" data-anvil-name="" style={{ maxWidth: 180 }}>{now.name}</b>
            {r ? <>
              <span data-anvil-part={r.what} style={{ color: "#7fe8ff" }}>{r.what.replace(/ of the .*/, "").replace(/^the /, "")}</span>
              {part!.rungs.length > 1 ? <button type="button" data-anvil-bigger="" style={btn} title="The bigger thing it is part of" onClick={() => setPart({ ...part!, at: (part!.at + 1) % part!.rungs.length })}>{part!.at < part!.rungs.length - 1 ? "Bigger" : "Smallest"}</button> : null}
              <button type="button" data-anvil-mark="" style={{ ...btn, background: "rgba(255,59,107,.35)" }} onClick={markPart}>Mark it</button>
            </> : null}
            <button type="button" data-anvil-items="" style={btn} onClick={() => openAnvil({ x: (box?.width ?? 400) / 2 - 130, y: 60 })}>Items</button>
            <button type="button" data-anvil-hold="" style={btn} title="1st person: in your hand" onClick={() => stage()?.holdItem()}>Hold it</button>
            {itemKind(now.name, now.url) === "gun" ? <button type="button" data-anvil-aim="" style={{ ...btn, background: "rgba(127,232,255,.28)" }} title="In your hand with the sights up · left click fires · right click lowers them" onClick={() => stage()?.holdItem(true)}>Aim</button> : null}
            <button type="button" data-anvil-down="" style={btn} onClick={() => a?.leave()}>Put it down</button>
            </div>
          </div>
        </div>
      ) : null}
      <PartMenu stage={stage} wrap={wrap} right={right} />
      {menu ? <>
        <div style={{ position: "absolute", inset: 0, pointerEvents: "auto" }} onPointerDown={(e) => { e.stopPropagation(); openAnvil(null); }} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); openAnvil(null); }} />
        <div role="menu" aria-label="Items for the anvil" data-anvil-menu="" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
          style={{ position: "absolute", left: Math.max(4, Math.min(menu.x, (box?.width ?? 900) - right - 268)), top: Math.max(4, Math.min(menu.y, (box?.height ?? 600) - 360)), width: 260, maxHeight: Math.min(350, (box?.height ?? 600) - 8), overflowY: "auto", pointerEvents: "auto", background: BG, border: `1px solid ${EDGE}`, borderRadius: 10, padding: 4, color: INK, font: FONT, boxShadow: "0 10px 30px rgba(0,0,0,.5)" }}>
          {shelf.length ? <>{head("On the anvil")}{shelf.map((x) => row(`s-${x.id}`, x, () => pickHere(x.id), now?.id === x.id, x.id === "main" ? undefined : () => useSandbox.getState().remove(x.id)))}</> : null}
          {more.length ? <>{head("In this folder")}{more.map((x) => row(`f-${x.url}`, x, () => bring(x), false))}</> : null}
          {head("From the game")}{GAME.filter((x) => !have(x.url)).map((x) => row(`g-${x.url}`, x, () => bring(x), false))}
        </div>
      </> : null}
    </div>
  );
}

/** A press on the anvil or its item (a click in the sandbox): up for a look; true when it was one. */
export function pressAnvil(st: ModelStage, x: number, y: number): boolean {
  if (st.anvil?.state === "up") return true;
  return !!st.anvil && reach(st, x, y) !== null && st.anvil.lift();
}
/** A right click on the anvil (not on the lifted item, which keeps the sandbox's own menu for its parts). */
export function onTheAnvil(st: ModelStage, x: number, y: number): boolean {
  const h = reach(st, x, y);
  return !!h && !(h.item && st.anvil!.state === "up");
}
/** The anvil under the pointer with nothing of the sandbox in front of it. */
function reach(st: ModelStage, x: number, y: number) {
  const ray = st.rayAt(x, y), h = st.anvil?.hit(ray);
  if (!h) return null;
  const rc = new THREE.Raycaster(ray.origin, ray.direction, 0, h.dist - 0.02);
  const front = rc.intersectObjects([...st.guests.map((g) => g.root), ...(st.root && !st.anvil!.has(st.root) ? [st.root] : []), ...(st.gen ? [st.gen.group] : [])], true).some((o) => o.object.visible && !/grass|plant|flower|fern/i.test(o.object.name));
  return front ? null : h;
}

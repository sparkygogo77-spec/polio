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
import { plainName } from "../modelGrid";
import { Glow } from "../select/glow";
import { bodies, boxOfObj, objectRungs, outline, type Rung } from "../select/SelectTool";
import { itemKind, onAnvil } from "./items";
import { openAnvil, useAnvil } from "./store";
import { actorsOf, focusActor, useOneFocus } from "../float/oneFocus";
import { ForgeStrip, PartMenu } from "./ForgeUi";
import { useTune } from "./tune";

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)", BG = "rgba(10,8,26,0.95)";
const FONT = "500 12px Inter, system-ui, sans-serif";
const WALK = new Set(["KeyW", "KeyA", "KeyS", "KeyD"]);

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
    let hold: ReturnType<typeof setTimeout> | undefined;
    const clearHold = () => { clearTimeout(hold); hold=undefined; };
    const menu = (e: MouseEvent) => {
      if (e.target!==canvas || !alone()) return;
      e.preventDefault(); e.stopImmediatePropagation();
    };
    const down = (e: PointerEvent) => {
      if (e.target !== canvas || (e.button !== 0 && !(e.button===2 && alone()))) return;
      clearHold();
      if (e.button===2) {
        e.preventDefault(); e.stopImmediatePropagation();
        const x=e.clientX,y=e.clientY;
        hold=setTimeout(()=>{drag=null;canvas.style.cursor="grab";st.controls.enabled=!st.flyer?.on;openAnvil({x,y});},300);
      }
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
      if (!drag || !(e.buttons & 3)) return;
      if (hold!==undefined && Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<=4) return;
      clearHold();
      if (alone()) st.anvil?.spin(e.clientX - drag.x, e.clientY - drag.y);
      drag.x = e.clientX; drag.y = e.clientY;
    };
    const lift = (e: PointerEvent) => {
      clearHold();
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
    el.addEventListener("contextmenu", menu, true);
    window.addEventListener("pointercancel", lift, true);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", lift, true);
    el.addEventListener("wheel", wheel, { capture: true, passive: false });
    window.addEventListener("keydown", key, true);
    return () => {
      cancelAnimationFrame(raf);
      clearHold();
      el.removeEventListener("contextmenu", menu, true);
      window.removeEventListener("pointercancel", lift, true);
      el.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", lift, true);
      el.removeEventListener("wheel", wheel, { capture: true } as EventListenerOptions);
      window.removeEventListener("keydown", key, true);
      st.controls.enabled = !st.flyer?.on;
      canvas.style.cursor = was;
    };
  }, [up, wrap, stage, model]);

  /* 🪟 SANDFACE + NEONFIX: clicking any gun/item in Models here updates useOneFocus.actor (without swinging creature camera);
     listen to BOTH useOneFocus.actor and useSandbox.selected, register missing items onto v.shelf, and swap the anvil immediately. */
  React.useEffect(() => { if (menu) { openAnvil(null); window.dispatchEvent(new Event("polio:models-here")); } }, [menu]);
  const chosenSb = useSandbox((s) => s.selected);
  const chosenFocus = useOneFocus((s) => s.actor);
  const chosen = chosenFocus || chosenSb;
  const first = React.useRef(chosen);
  React.useEffect(() => {
    if (first.current === chosen) return;
    first.current = chosen;
    let n = 0;
    const wait = window.setInterval(() => {
      const st = stage(), v = st?.anvil;
      if (!st || st.disposed || n++ > 80) return window.clearInterval(wait);
      if (!v) return;
      if (!v.shelf.some((x) => x.id === chosen)) {
        const hit = actorsOf().find((a) => a.id === chosen && onAnvil(a.name, a.url));
        if (hit) v.shelf.push({ id: hit.id, name: hit.name, url: hit.url });
      }
      if (!v.shelf.some((x) => x.id === chosen)) return;
      window.clearInterval(wait);
      if (v.now?.id === chosen) v.lift(); else void v.show(chosen).then(() => v.lift());
    }, 80);
    return () => window.clearInterval(wait);
  }, [chosen, stage]);
  const isGun = !!(now && itemKind(now.name, now.url) === "gun");
  const gunList = React.useMemo(() => {
    const out: { id: string; name: string; url: string }[] = [];
    const seen = new Set<string>();
    for (const x of [...(a?.shelf ?? []), ...actorsOf()]) {
      if (itemKind(x.name, x.url) === "gun" && !seen.has(x.url)) { seen.add(x.url); out.push({ id: x.id, name: x.name, url: x.url }); }
    }
    return out;
  }, [a?.shelf, now?.url, chosen]);
  const gunIdx = now ? gunList.findIndex((g) => g.url === now.url || g.id === now.id) : -1;
  const swapGun = (delta: number) => {
    const st = stage(), v = st?.anvil;
    if (!v || gunList.length < 2) return;
    const next = gunList[((gunIdx < 0 ? 0 : gunIdx) + delta + gunList.length) % gunList.length]!;
    if (!v.shelf.some((x) => x.id === next.id)) v.shelf.push(next);
    focusActor(next.id);
    void v.show(next.id).then(() => v.lift());
  };
  const gunParts = React.useMemo(() => {
    if (!isGun || !now?.root) return [] as string[];
    const found = new Set<string>();
    now.root.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh || !o.name) return;
      const k = /^(barrel|receiver|body|grip|stock|mag|magazine|sight|scope|muzzle|rail|trigger|bolt|slide|drum|cylinder|pump|handguard|forend|fin|coil|dial)/i.exec(o.name.replace(/^[^a-z]+/i, ""))?.[1];
      if (k) found.add(k.toLowerCase());
    });
    return [...found].slice(0, 7);
  }, [isGun, now?.root, now?.url]);
  const [gunNotice, setGunNotice] = React.useState("");
  React.useEffect(() => { if (!gunNotice) return; const t = window.setTimeout(() => setGunNotice(""), 4500); return () => window.clearTimeout(t); }, [gunNotice]);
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
            {isGun ? (
              <div data-anvil-gun-float="" className="flex flex-wrap items-center justify-center gap-1" style={{ width: "100%", paddingBottom: 2, borderBottom: "1px solid rgba(127,232,255,.18)" }}>
                {gunList.length > 1 ? (
                  <>
                    <button type="button" data-anvil-prev="" style={{ ...btn, height: 22, background: "rgba(96,165,250,.22)" }} title="Swap to previous gun" onClick={() => swapGun(-1)}>‹ Prev gun</button>
                    <span style={{ fontSize: 10.5, color: "#93c5fd", fontWeight: 700 }}>{gunIdx >= 0 ? `${gunIdx + 1}/${gunList.length}` : gunList.length}</span>
                    <button type="button" data-anvil-next="" style={{ ...btn, height: 22, background: "rgba(96,165,250,.22)" }} title="Swap to next gun" onClick={() => swapGun(1)}>Next gun ›</button>
                  </>
                ) : null}
                {a?.forge ? (
                  <button type="button" data-anvil-float-attach="" style={{ ...btn, height: 22, background: a.forge.isApart ? "rgba(255,157,60,.38)" : "rgba(127,232,255,.2)" }}
                    title="Expand or close floating gun attachments" onClick={() => { a.forge.setApart(!a.forge.isApart); setGunNotice(a.forge.isApart ? "Attachments floated apart" : "Attachments locked together"); }}>
                    {a.forge.isApart ? "Close Attachments" : "Float Attachments"}
                  </button>
                ) : null}
                {gunParts.map((gp) => (
                  <button key={gp} type="button" style={{ ...btn, height: 20, padding: "0 6px", fontSize: 10.5, background: "rgba(255,255,255,.06)", color: "#bfefff" }}
                    onClick={() => {
                      const st = stage(); if (!st || !now?.root) return;
                      let hit: THREE.Object3D | null = null;
                      now.root.traverse((o) => { if (!hit && (o as THREE.Mesh).isMesh && o.name.toLowerCase().includes(gp)) hit = o; });
                      if (hit) { const body = bodies(st, model).find((b) => b.root === now.root); const rungs = body ? objectRungs(hit, { ...body, name: now.name.replace(/[_-]+/g, " ") }) : []; if (rungs.length) setPart({ rungs, at: 0 }); }
                    }}>{gp}</button>
                ))}
                <button type="button" data-anvil-whatsnew="" style={{ ...btn, height: 22, background: "rgba(52,227,162,.2)", color: "#a7f3d0" }}
                  title="Replay What's New updates" onClick={() => { window.dispatchEvent(new Event("polio:whats-new-replay")); setGunNotice("Gun Swap + Floating Attachments + Clean Rings live!"); }}>
                  ✨ What&apos;s New
                </button>
                {gunNotice ? <span style={{ fontSize: 10.5, color: "#7fe8ff" }}>{gunNotice}</span> : null}
              </div>
            ) : null}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
            <b className="truncate" data-anvil-name="" style={{ maxWidth: 180 }}>{plainName(now.name)}</b>
            {r ? <>
              <span data-anvil-part={r.what} style={{ color: "#7fe8ff" }}>{r.what.replace(/ of the .*/, "").replace(/^the /, "")}</span>
              {part!.rungs.length > 1 ? <button type="button" data-anvil-bigger="" style={btn} title="The bigger thing it is part of" onClick={() => setPart({ ...part!, at: (part!.at + 1) % part!.rungs.length })}>{part!.at < part!.rungs.length - 1 ? "Bigger" : "Smallest"}</button> : null}
              <button type="button" data-anvil-mark="" style={{ ...btn, background: "rgba(255,59,107,.35)" }} onClick={markPart}>Mark it</button>
            </> : null}
            <button type="button" data-anvil-items="" style={btn} title="Models here: bring in or change the item" onClick={() => openAnvil({ x: 0, y: 0 })}>Change</button>
            <button type="button" data-anvil-hold="" style={btn} title="1st person: in your hand" onClick={() => stage()?.holdItem()}>Hold it</button>
            {itemKind(now.name, now.url) === "gun" ? <button type="button" data-anvil-aim="" style={{ ...btn, background: "rgba(127,232,255,.28)" }} title="In your hand with the sights up · left click fires · right click lowers them" onClick={() => stage()?.holdItem(true)}>Aim</button> : null}
            <button type="button" data-anvil-down="" style={btn} onClick={() => a?.leave()}>Put it down</button>
            </div>
          </div>
        </div>
      ) : null}
      <PartMenu stage={stage} wrap={wrap} />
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

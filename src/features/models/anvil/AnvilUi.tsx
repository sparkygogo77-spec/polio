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
import { useLive } from "@/features/agents/feed";
import { roundOfTake, type DeskRound } from "@/features/models/roundmix";
import { sendVerdict, useVerdicts } from "@/features/verdict/verdictStore";
import { SCORES, scoreColour } from "@/features/verdict/verdictRules";
import { ForgeStrip, PartMenu } from "./ForgeUi";
import { Button, Input, Popover } from "@/core/ui";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { keepSentNotes } from "@/features/agents/coordpanel/sentNotes";
import { useDraft, usePromptPictures } from "@/features/agents/park/promptPictures";
import { modelChips, NoteUpload } from "@/features/agents/cpages/ModelNote";
import { CAMO_PART_ORDER, finishes, partsForCoverage, previewFinish, voxelBoxes, type CamoPart, type Finish } from "./gunParts";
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
      if (p) { setOver(p.group); const go = [...el.querySelectorAll<HTMLElement>("[data-forge-info]")].find((x) => x.dataset.forgeInfo === p.group)?.querySelector<HTMLElement>("[data-forge-option]"); if (go && itemKind(st.anvil!.now!.name, st.anvil!.now!.url) !== "gun") { go.click(); return; } }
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
      if (document.querySelector("[data-finish-palette]")) return;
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
      const k = /^(barrel|receiver|body|grip|stock|mag|magazine|sight|scope|muzzle|rail|trigger|bolt|slide|drum|cylinder|pump|handguard|forend|fin|coil|dial)/i.exec(o.name.replace(/^[^a-z]+/i, "").replace(/^[gha]_/i, ""))?.[1];
      if (k) found.add(k.toLowerCase());
    });
    return [...found].slice(0, 7);
  }, [isGun, now?.root, now?.url]);
  const [gunNotice, setGunNotice] = React.useState("");
  React.useEffect(() => { if (!gunNotice) return; const t = window.setTimeout(() => setGunNotice(""), 4500); return () => window.clearTimeout(t); }, [gunNotice]);
  const [apart, setApart] = React.useState(false);
  const basePosRef = React.useRef(new WeakMap<THREE.Object3D, THREE.Vector3>());
  const applyExplode = React.useCallback((root: THREE.Object3D | undefined, on: boolean) => {
    if (!root) return;
    const saved = basePosRef.current;
    const box = new THREE.Box3().setFromObject(root);
    const sz = box.getSize(new THREE.Vector3());
    const span = Math.max(0.18, sz.x, sz.y, sz.z);
    const step = span * 0.24;
    root.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh || !o.name) return;
      if (!saved.has(o)) saved.set(o, o.position.clone());
      const base = saved.get(o)!;
      if (!on) { o.position.copy(base); return; }
      const n = o.name.toLowerCase();
      let dx = 0, dy = 0, dz = 0;
      if (/mag|drum|clip|cell/.test(n)) { dy = -step * 1.15; }
      else if (/sight|scope|optic|iron|carry/.test(n)) { dy = step * 1.05; }
      else if (/stock|butt/.test(n)) { dx = -step * 1.2; }
      else if (/muzzle|comp|suppressor|flash/.test(n)) { dx = step * 1.35; }
      else if (/barrel|handguard|forend|shroud|rail|pump/.test(n)) { dx = step * 0.72; dy = step * 0.22; }
      else if (/grip|trigger|handle/.test(n)) { dy = -step * 0.85; dx = -step * 0.3; }
      else if (/bolt|slide|charging|latch|cylinder/.test(n)) { dz = step * 0.8; }
      else if (/fin|coil|dial|wire|cable/.test(n)) { dy = step * 0.55; dz = step * 0.45; }
      o.position.set(base.x + dx, base.y + dy, base.z + dz);
    });
    const st = stage();
    if (st) st.dirty = true;
  }, [stage]);
  React.useEffect(() => {
    setApart(false);
    const r = now?.root;
    return () => { applyExplode(r, false); };
  }, [now?.id, now?.url, now?.root, applyExplode]);
  const toggleApart = () => {
    const next = !apart;
    setApart(next);
    a?.forge?.setApart(next);
    applyExplode(now?.root, next);
    setGunNotice(next ? "Attachments floated apart" : "Attachments locked together");
  };
  const rounds = useLive((s) => s.lanes.feed?.rounds);
  const cleanGunName = (now?.name ?? "").replace(/\s+sandbox$/i, "").trim();
  const rateTarget = React.useMemo(() => {
    if (!cleanGunName) return { question: "", option: "take" };
    const hit = roundOfTake((rounds ?? []) as unknown as DeskRound[], cleanGunName);
    return { question: hit ? hit.round.id : `take:${cleanGunName}`.slice(0, 120), option: hit ? hit.option.key : "take" };
  }, [rounds, cleanGunName]);
  const gunScore = useVerdicts((s) => (rateTarget.question ? s.all[rateTarget.question]?.[rateTarget.option]?.score : undefined));
  const rateGun = async (n: number) => {
    if (!rateTarget.question) return;
    const level = n >= 8 ? "pick" : n <= 4 ? "bad" : "again";
    const err = await sendVerdict(rateTarget.question, rateTarget.option, level, "", { score: n, answer: false });
    setGunNotice(err ? `Saved ${n}/10 locally` : `Rated ${n}/10 ✓`);
  };
  const selectGun = (g: { id: string; name: string; url: string }) => {
    const st = stage(), v = st?.anvil;
    if (!v) return;
    if (!v.shelf.some((x) => x.id === g.id)) v.shelf.push(g);
    focusActor(g.id);
    void v.show(g.id).then(() => v.lift());
  };
  const r = part?.rungs[part.at] ?? null;
  const partName = r?.what.replace(/ of the .*/, "").replace(/^the /, "");
  const boxes = isGun && r?.obj ? voxelBoxes(r.obj) : null;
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
          <div data-anvil-bar="" data-model={cleanGunName} data-part={partName} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} title="Drag turns it · wheel comes nearer · click a part · Esc or W A S D puts it down"
            className="flex flex-col items-center gap-1 rounded-lg px-2 py-1" style={{ pointerEvents: "auto", background: BG, border: `1px solid ${EDGE}`, color: INK, font: FONT, maxWidth: "100%" }}>
            <ForgeStrip stage={stage} wrap={wrap} hover={over} onHover={setOver} marking={marking} />
            {isGun ? (
              <div data-anvil-gun-float="" className="flex flex-col items-center gap-1" style={{ width: "100%", paddingBottom: 3, borderBottom: "1px solid rgba(127,232,255,.18)" }}>
                <GunControls key={now.root.uuid} root={now.root} stage={stage} model={cleanGunName} part={partName} boxes={boxes} />
                {/* Row 1: Direct 1-10 Gun Rating right on the Anvil */}
                <div data-anvil-rate="" className="flex flex-wrap items-center justify-center gap-1">
                  <span style={{ fontSize: 10.5, fontWeight: 800, color: "#ffd166" }}>Rate gun:</span>
                  {SCORES.map((n) => {
                    const on = gunScore === n;
                    return (
                      <button key={n} type="button" data-anvil-score={n} aria-pressed={on} onClick={() => void rateGun(n)}
                        style={{ width: 22, height: 21, borderRadius: 5, fontSize: 11, fontWeight: 800, cursor: "pointer",
                          color: on ? "#0b0616" : "#eef2ff", background: on ? scoreColour(n) : "rgba(255,255,255,.07)",
                          border: `1px solid ${on ? scoreColour(n) : "rgba(255,255,255,.18)"}` }}>{n}</button>
                    );
                  })}
                  {gunScore ? <span style={{ fontSize: 10.5, fontWeight: 800, color: scoreColour(gunScore) }}>{gunScore}/10 ✓</span> : null}
                </div>
                {/* Row 2: Clickable gun chips + Float Attachments + Parts + What's New */}
                <div className="flex flex-wrap items-center justify-center gap-1">
                  {gunList.length > 1 ? (
                    <>
                      <button type="button" data-anvil-prev="" style={{ ...btn, height: 22, background: "rgba(96,165,250,.22)" }} title="Swap to previous gun" onClick={() => swapGun(-1)}>‹</button>
                      {gunList.slice(0, 6).map((g) => {
                        const active = g.url === now.url || g.id === now.id;
                        return (
                          <button key={g.id} type="button" onClick={() => selectGun(g)} aria-pressed={active}
                            style={{ ...btn, height: 22, maxWidth: 120, overflow: "hidden", textOverflow: "ellipsis",
                              background: active ? "rgba(96,165,250,.38)" : "rgba(255,255,255,.07)",
                              border: `1px solid ${active ? "#7fe8ff" : "rgba(255,255,255,.18)"}` }}>
                            {plainName(g.name).replace(/^(?:Neon|Astra\d*)\s+gun\s+/i, "")}
                          </button>
                        );
                      })}
                      <button type="button" data-anvil-next="" style={{ ...btn, height: 22, background: "rgba(96,165,250,.22)" }} title="Swap to next gun" onClick={() => swapGun(1)}>›</button>
                    </>
                  ) : null}
                  <button type="button" data-anvil-float-attach="" aria-pressed={apart} style={{ ...btn, height: 22, background: apart ? "rgba(255,157,60,.42)" : "rgba(127,232,255,.22)" }}
                    title="Explode or close gun attachments right on the anvil" onClick={toggleApart}>
                    {apart ? "Close Attachments" : "Float Attachments"}
                  </button>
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
                    title="Replay What's New updates" onClick={() => { window.dispatchEvent(new Event("polio:whats-new-replay")); setGunNotice("Gun Rating + Exploded Attachments + Clean Rings live!"); }}>
                    ✨ What&apos;s New
                  </button>
                  {gunNotice ? <span style={{ fontSize: 10.5, color: "#7fe8ff" }}>{gunNotice}</span> : null}
                </div>
              </div>
            ) : null}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
            <b className="truncate" data-anvil-name="" style={{ maxWidth: 180 }}>{plainName(now.name)}</b>
            {r ? <>
              <span data-anvil-part={r.what} style={{ color: "#7fe8ff" }}>{partName}</span>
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

function GunControls({ root, stage, model, part, boxes }: {
  root: THREE.Object3D; stage: () => ModelStage | null; model: string; part?: string; boxes: number | null;
}) {
  const [finish, setFinish] = React.useState<Finish>("Original");
  const [coverage, setCoverage] = React.useState(67);
  const [customParts, setCustomParts] = React.useState<CamoPart[] | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [notice, setNotice] = React.useState("");
  const draftKey = `anvil-note:${model}:${part ?? ""}`;
  const [draft, write] = useDraft(draftKey);
  const pictures = usePromptPictures(draft, write, draftKey);
  const target = useLive(s => s.lanes.feed?.coordinators.flatMap(c => c.chats)
    .find(c => !c.archived && !c.hidden && (c.id === "antigravity-neon-1" || /\bneon\b/i.test(c.name ?? "")))?.id ?? "antigravity-neon-1");
  const activeParts = React.useMemo(() => customParts ?? partsForCoverage(coverage), [customParts, coverage]);
  React.useEffect(() => {
    const st = stage();
    const reset = previewFinish(root, finish, coverage, customParts);
    if (st) st.dirty = true;
    return () => { reset(); if (st) st.dirty = true; };
  }, [root, stage, finish, coverage, customParts]);

  const toggleCamoPart = (p: CamoPart) => {
    const cur = customParts ?? partsForCoverage(coverage);
    const next = cur.includes(p) ? cur.filter(x => x !== p) : [...cur, p];
    setCustomParts(next);
  };

  const queue = async (delta?: number) => {
    if (busy || pictures.reading) return;
    const words = delta && boxes !== null
      ? `${delta > 0 ? "Add" : "Remove"} 50 boxes of detail (${boxes} → ${Math.max(1, boxes + delta)} boxes). Keep the silhouette.`
      : draft.trim();
    if (!words && !pictures.count) return;
    const text = `${modelChips(model, part)} ${words}`;
    const note = { kind: "note", target, text };
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(HELPER_ORIGIN + "/lanes/press", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(delta ? note : pictures.press(note)), signal: AbortSignal.timeout(12000),
      });
      if (!response.ok || !(await response.json()).ok) throw Error();
      keepSentNotes(text, { id: target, label: "Neon" });
      if (!delta) { pictures.clear(); write(""); }
      setNotice("Queued for Neon");
    } catch { setNotice("Couldn’t confirm delivery. Try again."); }
    finally { setBusy(false); }
  };

  return <>
    <form className="flex w-full flex-wrap items-center justify-center gap-1 text-plain" data-anvil-note=""
      onSubmit={event => { event.preventDefault(); void queue(); }}>
      <Popover side="top" align="center" className="w-64 p-2" content={
        <div data-finish-palette="" role="group" aria-label="Gun camo and part coverage" className="flex flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-0.5">
            {(Object.keys(finishes) as Finish[]).map(name => {
              const paint = finishes[name];
              return <Button key={name} type="button" className="justify-start px-1.5 text-[11px]" size="sm"
                variant={finish === name ? "subtle" : "ghost"} aria-pressed={finish === name} onClick={() => setFinish(name)}>
                <span className="size-3.5 shrink-0 rounded-full border border-border" style={paint ? {
                  background: `linear-gradient(135deg, ${paint.colors[0]} 34%, ${paint.colors[1]} 34% 68%, ${paint.colors[2]} 68%)`,
                } : undefined} />
                <span className="truncate">{name}</span>
              </Button>;
            })}
          </div>
          {finish !== "Original" ? (
            <div className="flex flex-col gap-1 border-t border-white/15 pt-1.5">
              <label className="flex items-center justify-between text-[10.5px] font-bold text-slate-200">
                <span>Part Coverage (jumps parts)</span>
                <span className="tabular-nums text-sky-300">{customParts ? `${activeParts.length}/${CAMO_PART_ORDER.length}` : `${coverage}%`}</span>
              </label>
              <input data-camo-coverage="" type="range" min={0} max={100} step={17} value={coverage}
                onChange={e => { setCustomParts(null); setCoverage(Number(e.target.value)); }}
                className="w-full accent-sky-400" />
              <div className="flex flex-wrap gap-1">
                {CAMO_PART_ORDER.map(cp => {
                  const on = activeParts.includes(cp);
                  return (
                    <button key={cp} type="button" data-camo-part={cp} aria-pressed={on} onClick={() => toggleCamoPart(cp)}
                      style={{ padding: "1px 6px", borderRadius: 999, fontSize: 10.5, fontWeight: 700, cursor: "pointer",
                        background: on ? "rgba(96,165,250,.35)" : "rgba(255,255,255,.06)",
                        border: `1px solid ${on ? "#7fe8ff" : "rgba(255,255,255,.16)"}`, color: on ? "#fff" : "#94a3b8" }}>
                      {cp}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      }>
        <Button type="button" data-anvil-finish="" className="rounded-full" size="xs" variant="subtle">
          Camo{finish === "Original" ? "" : ` · ${finish} (${activeParts.length}/${CAMO_PART_ORDER.length})`}
        </Button>
      </Popover>
      {boxes !== null && <>
        <b data-anvil-boxes={boxes}>{boxes} boxes</b>
        <Button type="button" size="xs" disabled={busy || pictures.reading} onClick={() => void queue(50)}>+50 boxes</Button>
        <Button type="button" size="xs" disabled={busy || pictures.reading || boxes <= 50}
          title={boxes <= 50 ? "Select a larger part to remove 50 boxes" : undefined} onClick={() => void queue(-50)}>-50 boxes</Button>
      </>}
      <Input {...pictures.field} disabled={busy} className="h-6 min-w-28 max-w-64 flex-1 text-plain"
        value={draft} onChange={event => { write(event.target.value); setNotice(""); }}
        aria-label="Quick note to Neon" placeholder={part ? `Note on ${part}…` : "Quick note to Neon…"} onKeyDown={event => event.stopPropagation()} />
      <NoteUpload pictures={pictures} busy={busy} />
      <Button type="submit" size="xs" disabled={busy || pictures.reading || (!draft.trim() && !pictures.count)}>Queue note</Button>
      {pictures.row}
      <span role="status">{notice}</span>
    </form>
  </>;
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

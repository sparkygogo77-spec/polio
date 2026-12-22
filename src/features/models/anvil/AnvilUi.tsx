"use client";
/**
 * 🔨 ANVIL (J, 11 Dec 2026): looking an item over on the anvil ("rotatable the model alone and zoomable and each part of
 * the gun selectable and markable"), and the list a right click on the anvil opens ("i walk up to it and right click to
 * access models as well, or items more specifically").
 *
 * While lifted, the camera orbits and pans. A stationary gun click opens the part wheel.
 */
import { boxBatch, boxNote } from "../held/boxDelta";
export { accumulateBoxDelta } from "../held/boxDelta";
import * as React from "react";
import * as THREE from "three";
import type { ModelStage } from "../viewer";
import type { Mark3d } from "@/features/markup/model/session";
import { useSandbox } from "@/features/creatures/sandbox";
import { plainName } from "../modelGrid";
import { Glow } from "../select/glow";
import { bodies, boxOfObj, objectRungs, outline, type Rung } from "../select/SelectTool";
import { itemKind } from "./items";
import { bumpAnvil, openAnvil, useAnvil } from "./store";
import { canInspectGun } from "@/features/hub/sandui/selection";
import { gunTarget, stampRating } from "./gunRatings";
import { actorsOf, focusActor, useOneFocus, targetName, takeKey } from "../float/oneFocus";
import { useLive } from "@/features/agents/feed";
import { roundOfTake, type DeskRound } from "@/features/models/roundmix";
import { putVerdicts, sendVerdict, useVerdicts } from "@/features/verdict/verdictStore";
import { SCORES, scoreColour } from "@/features/verdict/verdictRules";
import { ForgeStrip, PartMenu, openPartMenu } from "./ForgeUi";
import { camoAction, emptyCamos, fragmentRungs, readCamos, wheelStep } from "./camoScrap";
import { defaultsFor, useBallistics, type FireMode } from "@/features/play/ballistics";
import { CraterSimulator, RingLab } from "@/features/play/SandboxLabs";
import { Button, Input, Popover, Segmented, Slider } from "@/core/ui";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { keepSentNotes } from "@/features/agents/coordpanel/sentNotes";
import { useDraft, usePromptPictures } from "@/features/agents/park/promptPictures";
import { modelChips, NoteUpload } from "@/features/agents/cpages/ModelNote";
import { noteRound } from "../deskstore";
import { keepRates, ratesOf, useRates } from "@/features/rounds/rates";
import { setPart as setPartScore } from "@/features/rounds/rateRules";
import { attachmentName, listAttachments, CAMO_PART_ORDER, finishes, partsForCoverage, previewFinish, voxelBoxes, type CamoPart, type Finish } from "./gunParts";
import { addStep, partAxes, sizeNow, workspaceAction } from "./blocks";
import { meshesOf, PickLight } from "./shape";
import { AttachmentRoundTuning } from "../held/GunTune";
import { partSteps, remember, setSteps, useTune } from "./tune";

function anvilRungs(mesh: THREE.Object3D, body: { root: THREE.Object3D; name: string }) {
  return fragmentRungs(mesh, body.root, objectRungs(mesh, body), boxOfObj);
}

const INK = "#f6f1ff", DIM = "#a9b6c8", EDGE = "rgba(190,200,255,0.2)", BG = "rgba(10,8,26,0.95)";
const FONT = "500 12px Inter, system-ui, sans-serif";
const WALK = new Set(["KeyW", "KeyA", "KeyS", "KeyD"]);

export function AnvilUi({ stage, wrap, model, mark, marking, onMark, folder, right }: {
  stage: () => ModelStage | null; wrap: React.RefObject<HTMLDivElement | null>; model: string; mark: Mark3d | null; /** marks on the model now */ marks: number;
  /** Mark models is open */ marking: boolean; onMark: () => void; /** the folder's list (‹ ›) */ folder: { name: string; url: string }[]; /** px the right-hand panel takes */ right: number;
}) {
  const menu = useAnvil((s) => s.menu);
  const revision = useAnvil((s) => s.rev);
  const a = stage()?.anvil ?? null;
  const up = a?.state === "up", now = a?.now ?? null;
  const [part, setPart] = React.useState<{ rungs: Rung[]; at: number } | null>(null);
  const [selected, setSelected] = React.useState<string | null>(null);
  const [hideLow, setHideLow] = React.useState(false);
  const [foot, setFoot] = React.useState(80);
  /* 🔨 ANVILFORGE: the part under the pointer (it stays while the pointer goes to the strip) */
  const [over, setOver] = React.useState<string | null>(null);
  React.useEffect(() => { setOver(null); }, [now?.id, now?.url]);
  const glow = React.useRef<Glow | null>(null);
  const keep = React.useRef({ marking, part });
  keep.current = { marking, part };
  const picker = React.useRef<((mesh: THREE.Object3D | null) => void) | null>(null);
  const light = React.useCallback((r: Rung | null) => {
    const st = stage();
    if (!st) return;
    if (!glow.current) glow.current = new Glow();
    if (glow.current.group.parent !== st.scene) st.scene.add(glow.current.group);
    glow.current.show(r ? { ...r, box: r.obj ? boxOfObj(r.obj) : r.box } : null);
    st.dirty = true;
  }, [stage]);
  React.useEffect(() => () => { glow.current?.dispose(); glow.current = null; openAnvil(null); }, []);
  React.useEffect(() => { setPart(null); setSelected(null); }, [up, now?.id, now?.url, now?.root]);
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
    let drag: { start: PointerEvent; moved: boolean; menu: boolean } | null = null;
    const menu = (e: MouseEvent) => {
      if (e.target === canvas) e.preventDefault();
    };
    const down = (e: PointerEvent) => {
      if (e.target !== canvas || drag || keep.current.marking || useTune.getState().menu) return;
      const a = st.anvil;
      const gun = a?.now && itemKind(a.now.name, a.now.url) === "gun";
      const target = gun && e.button === 0 && !e.shiftKey ? a?.hit(st.rayAt(e.clientX, e.clientY)) : null;
      const hit = !!target?.item;
      const action = workspaceAction(e.button, hit);
      if (!action) return;
      // The stage's OrbitControls already bind right to pan and left to rotate.
      if (picker.current && target?.item) {
        e.preventDefault(); e.stopPropagation();
        picker.current(target.mesh);
        return;
      }
      if (action !== "menu") {
        st.controls.enabled = !st.flyer?.on;
        if (action === "pan") return;
      } else {
        e.stopPropagation();
        canvas.setPointerCapture(e.pointerId);
      }
      drag = { start: e, moved: false, menu: action === "menu" };
    };
    let raf = 0;
    const look = (e: PointerEvent) => {
      if (e.target !== canvas || e.buttons || raf) return;
      const { clientX, clientY } = e;
      raf = requestAnimationFrame(() => { raf = 0; const f = st.anvil?.forge; if (st.disposed || !f?.parts.length || f.busy) return; const h = st.anvil!.hit(st.rayAt(clientX, clientY)), p = h?.item ? f.partAt(h.mesh) : null; if (p) setOver(p.group); canvas.style.cursor = picker.current ? "crosshair" : p ? "pointer" : "grab"; });
    };
    const move = (e: PointerEvent) => {
      look(e);
      if (drag && drag.start.pointerId === e.pointerId &&
          Math.hypot(e.clientX - drag.start.clientX, e.clientY - drag.start.clientY) > 4) drag.moved = true;
    };
    const lift = (e: PointerEvent) => {
      const d = drag;
      if (!d || d.start.pointerId !== e.pointerId) return;
      drag = null;
      if (e.type !== "pointerup" || d.moved || e.button !== 0 || keep.current.marking ||
          Math.hypot(e.clientX - d.start.clientX, e.clientY - d.start.clientY) > 4) return;
      let openedWheel = false;
      if (d.menu) {
        const rect = el.getBoundingClientRect();
        if (openPartMenu(st, e, rect.left, rect.top)) {
          openedWheel = true;
          e.stopPropagation();
        }
      }
      const h = st.anvil?.hit(st.rayAt(e.clientX, e.clientY));
      /* 🔨 ANVILFORGE: a press on a part goes to its own option ("take me to the option it is"), when it has another */
      const p = h?.item ? st.anvil!.forge.partAt(h.mesh) : null;
      if (p) { setOver(p.group); const go = [...el.querySelectorAll<HTMLElement>("[data-forge-info]")].find((x) => x.dataset.forgeInfo === p.group)?.querySelector<HTMLElement>("[data-forge-option]"); if (go && itemKind(st.anvil!.now!.name, st.anvil!.now!.url) !== "gun") { go.click(); return; } }
      setSelected(h?.item && st.anvil?.now ? attachmentName(h.mesh, st.anvil.now.root) : null);
      if (openedWheel) {
        /* GunWheel draws its own single PickLight for the clicked block/piece/part — never stack Glow's full-gun blue skin on top. */
        setPart(null);
        return;
      }
      const body = h?.item ? bodies(st, model).find((b) => b.root === st.anvil?.now?.root) : null;
      const rungs = body && h ? anvilRungs(h.mesh, { ...body, name: st.anvil!.now!.name.replace(/[_-]+/g, " ") }) : [];
      setPart(rungs.length ? { rungs, at: 0 } : null);
    };
    const wheel = (e: WheelEvent) => {
      if (e.target !== canvas || e.shiftKey || keep.current.marking || !e.deltaY) return;
      e.preventDefault(); e.stopPropagation();
      const current = keep.current.part;
      const obj = current?.rungs[current.at]?.obj;
      const hit = obj && st.anvil?.hit(st.rayAt(e.clientX, e.clientY));
      if (current && obj && hit?.item && obj.getObjectById(hit.mesh.id)) {
        const at = wheelStep(current.at, current.rungs.length, e.deltaY);
        keep.current.part = { ...current, at };
        setPart(keep.current.part);
        const next = current.rungs[at]?.obj;
        const root = st.anvil?.now?.root;
        setSelected(root && next && next !== root ? attachmentName(next, root) : null);
        return;
      }
      st.anvil?.zoom(e.deltaY > 0 ? 1.12 : 1 / 1.12);
    };
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
      if (picker.current && e.key === "Escape") {
        e.stopImmediatePropagation();
        picker.current(null);
        return;
      }
      if (document.querySelector("[data-finish-palette]")) return;
      if (useAnvil.getState().menu || useTune.getState().menu || keep.current.marking) return;
      if (e.code !== "Escape" && !(WALK.has(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      st.anvil?.leave();
    };
    el.addEventListener("pointerdown", down, true);
    el.addEventListener("contextmenu", menu, true);
    window.addEventListener("pointercancel", lift, true);
    window.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", lift, true);
    el.addEventListener("wheel", wheel, { capture: true, passive: false });
    window.addEventListener("keydown", key, true);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("contextmenu", menu, true);
      window.removeEventListener("pointercancel", lift, true);
      el.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointermove", move, true);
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
      const hit = actorsOf().find(a => a.id === chosen);
      if (!hit) return;
      window.clearInterval(wait);
      if (hit.kind !== "item") { v.leave(false); return; }
      if (!v.shelf.some(x => x.id === chosen)) v.shelf.push({ id: hit.id, name: hit.name, url: hit.url });
      void v.show(chosen).then(() => {
        if (!st.disposed && canInspectGun(hit, useOneFocus.getState().actor, v.now)) v.lift();
      });
    }, 80);
    return () => window.clearInterval(wait);
  }, [chosen, stage]);
  const isGun = !!(now && itemKind(now.name, now.url) === "gun");
  const rounds = useLive((s) => s.lanes.feed?.rounds);
  const verdicts = useVerdicts(s => s.all);
  const targetFor = React.useCallback((name: string) => {
    const clean = targetName(name);
    const hit = roundOfTake((rounds ?? []) as unknown as DeskRound[], clean);
    return gunTarget(hit, clean ? takeKey(clean) : "");
  }, [rounds]);
  const gunList = React.useMemo(() => {
    const out: { id: string; name: string; url: string }[] = [];
    const seen = new Set<string>();
    for (const x of [...(a?.shelf ?? []), ...actorsOf()]) {
      if (itemKind(x.name, x.url) === "gun" && !seen.has(x.url)) { seen.add(x.url); out.push({ id: x.id, name: x.name, url: x.url }); }
    }
    return hideLow ? out.filter(g => {
      const { question, option } = targetFor(g.name);
      const score = verdicts[question]?.[option]?.score;
      return score == null || score > 4;
    }) : out;
  }, [a?.shelf, now?.url, chosen, hideLow, targetFor, verdicts, revision]);
  const gunIdx = now ? gunList.findIndex((g) => g.url === now.url || g.id === now.id) : -1;
  const swapGun = (delta: number) => {
    if (!gunList.length) return;
    const start = gunIdx < 0 && delta > 0 ? -1 : Math.max(0, gunIdx);
    selectGun(gunList[(start + delta + gunList.length) % gunList.length]!);
  };
  const gunParts = React.useMemo(() => isGun && now ? listAttachments(now.root) : [], [isGun, now?.root, revision]);
  const [gunNotice, setGunNotice] = React.useState("");
  React.useEffect(() => { if (!gunNotice) return; const t = window.setTimeout(() => setGunNotice(""), 4500); return () => window.clearTimeout(t); }, [gunNotice]);
  const apart = a?.floating ?? false;
  const preview = a?.previewStage;
  const cleanGunName = (now?.name ?? "").replace(/\s+sandbox$/i, "").trim();
  const rateTarget = targetFor(cleanGunName);
  const gunScore = verdicts[rateTarget.question]?.[rateTarget.option]?.score;
  const scores = useRates(s => ratesOf(s.all, rateTarget.question, rateTarget.option).parts);
  const active = selected ?? (apart || a?.forge.isApart ? gunParts[0]?.name : null);
  const rateAttachment = async (name: string, n: number) => {
    const { question, option } = rateTarget;
    const next = setPartScore(ratesOf(useRates.getState().all, question, option), name, n);
    keepRates(question, option, next);
    const result = next.parts[name] ? n + "/10" : "rating cleared";
    const error = await noteRound(question, [option, cleanGunName, name, result].join(" · "));
    if (error) setGunNotice(name + " saved locally. Helper sync failed.");
  };
  const rateGun = async (n: number) => {
    if (!rateTarget.question) return;
    const level = n >= 8 ? "pick" : n <= 4 ? "bad" : "again";
    const { question, option } = rateTarget;
    const current = () => useVerdicts.getState().all[question]?.[option];
    const previous = current();
    // sendVerdict writes synchronously and protects the key while queued.
    const delivery = sendVerdict(question, option, level, "", { score: n, answer: false });
    const optimistic = stampRating(current()!, previous, Date.now());
    putVerdicts([{ question, option, was: optimistic }]);
    const err = await delivery;
    if (current() !== optimistic) return;
    if (!err) putVerdicts([{ question, option, was: stampRating(optimistic, previous, Date.now()) }]);
    if (stage()?.anvil?.now?.url !== now?.url) return;
    setGunNotice(err ? `Saved ${n}/10 locally` : `Rated ${n}/10 ✓`);
  };
  const selectGun = (g: { id: string; name: string; url: string }) => {
    const st = stage(), v = st?.anvil;
    if (!v) return;
    if (!v.shelf.some((x) => x.id === g.id)) v.shelf.push(g);
    focusActor(g.id);
    const focus = useOneFocus.getState();
    void v.show(g.id).then(() => {
      if (focus === useOneFocus.getState() && canInspectGun(g, g.id, v.now)) v.lift();
    });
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
          <div data-anvil-bar="" data-model={cleanGunName} data-part={partName} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} title="Right drag pans, left drag orbits, left click edits · wheel over selection changes part size, elsewhere zooms · click a part · Esc or W A S D puts it down"
            className="flex flex-col items-center gap-1 rounded-lg px-2 py-1" style={{ pointerEvents: "auto", background: BG, border: `1px solid ${EDGE}`, color: INK, font: FONT, maxWidth: "100%" }}>
            <ForgeStrip stage={stage} wrap={wrap} hover={over} onHover={setOver}
              onPart={isGun ? name => { setPart(null); setSelected(name); } : undefined} marking={marking} />
            {isGun ? (
              <div data-anvil-gun-float="" className="flex flex-col items-center gap-1" style={{ width: "100%", paddingBottom: 3, borderBottom: "1px solid rgba(127,232,255,.18)" }}>
                <GunControls url={now.url} picker={picker} picked={r?.obj} key={now.root.uuid} root={now.root} stage={stage} model={cleanGunName} part={partName} boxes={boxes} />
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
                  <Button type="button" size="xs" data-anvil-hide-low="" aria-pressed={hideLow}
                    variant={hideLow ? "subtle" : "ghost"} onClick={() => setHideLow(!hideLow)}>
                    Hide ≤4/10{hideLow ? " ✓" : ""}
                  </Button>
                  {hideLow && !gunList.length && <span role="status">No guns match</span>}
                  {gunList.length > 1 || (gunIdx < 0 && gunList.length === 1) ? (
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
                  <Button type="button" size="xs" data-anvil-float-attach="" aria-pressed={apart} disabled={!!preview}
                    onClick={() => a?.floatAttachments(!apart)}>
                    {apart ? "Close Attachments" : "Float Attachments"}
                  </Button>
                  <Button type="button" size="xs" data-anvil-spin="" aria-pressed={a?.spinParts}
                    title="Turn floated parts in place" onClick={() => a?.togglePartSpin()}>
                    {a?.spinParts ? "Spin on" : "Spin off"}
                  </Button>
                  {preview ? <>
                    <span role="status" className="text-plain capitalize">{preview}</span>
                    <Button type="button" size="xs" data-anvil-pause="" onClick={() => a?.pausePreview()}>
                      {a?.previewPaused ? "Resume" : "Pause"}
                    </Button>
                    <Button type="button" size="xs" data-anvil-stop="" onClick={() => a?.stopPreview()}>Stop</Button>
                  </> : <>
                    <Button type="button" size="xs" data-anvil-cycle="" onClick={() => a?.startPreview()}>Preview Cycle</Button>
                    <Button type="button" size="xs" variant="subtle" title="Change the pause between stages"
                      onClick={() => { if (a) { a.previewPause = a.previewPause === 1 ? 2 : a.previewPause === 2 ? .5 : 1; bumpAnvil(); } }}>
                      {a?.previewPause}s pauses
                    </Button>
                  </>}
                  <button type="button" data-anvil-whatsnew="" style={{ ...btn, height: 22, background: "rgba(52,227,162,.2)", color: "#a7f3d0" }}
                    title="Replay What's New updates" onClick={() => { window.dispatchEvent(new Event("polio:whats-new-replay")); setGunNotice("Gun Rating + Exploded Attachments + Clean Rings live!"); }}>
                    ✨ What&apos;s New
                  </button>
                  {gunNotice ? <span style={{ fontSize: 10.5, color: "#7fe8ff" }}>{gunNotice}</span> : null}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-1">
                  {gunParts.map(({ name, boxes, meshes }) => (
                    <Button key={name} size="xs" type="button" data-anvil-attachment={name}
                      title={meshes + " meshes · " + boxes + " boxes"} aria-pressed={active === name}
                      variant={active === name ? "subtle" : "ghost"}
                      className={active === name ? "ring-1 ring-accent" : ""}
                      onClick={() => {
                        setSelected(name);
                        const st = stage();
                        if (!st) return;
                        const body = bodies(st, model).find(b => b.root === now.root);
                        let hit: THREE.Mesh | undefined;
                        now.root.traverseVisible(o => {
                          if (!hit && o instanceof THREE.Mesh && attachmentName(o, now.root) === name) hit = o;
                        });
                        const rungs = body && hit ? anvilRungs(hit, { ...body, name: now.name.replace(/[_-]+/g, " ") }) : [];
                        setPart(rungs.length ? { rungs, at: 0 } : null);
                      }}>
                      {name}
                      {scores[name] && <span className={"rounded-full px-1 font-bold " + scoreTone(scores[name]!)}>
                        {scores[name]}/10
                      </span>}
                    </Button>
                  ))}
                </div>
                {selected && <PartSizing root={now.root} url={now.url} name={selected} stage={stage} />}
                {active && <div data-anvil-part-rate={active} role="group" aria-label={"Rate " + active}
                  className="flex flex-wrap items-center justify-center gap-1 text-plain">
                  <b>Rate {active}</b>
                  {SCORES.map(n => <Button type="button" size="xs" key={n} data-anvil-part-score={n}
                    title={scores[active] === n ? "Clear rating" : active + " " + n + "/10"}
                    aria-pressed={scores[active] === n}
                    className={"rounded-full px-2 font-bold " + scoreTone(n) + (scores[active] === n ? " ring-2 ring-current" : "")}
                    onClick={() => void rateAttachment(active, n)}>{n}</Button>)}
                </div>}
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

function scoreTone(n: number) {
  return n >= 7 ? "bg-up/15 text-up" : n >= 5 ? "bg-warn/15 text-warn" : "bg-down/15 text-down";
}

export function boxStep(currentBoxes: number) {
  return Math.max(1, Math.round(currentBoxes * 0.1));
}

function GunSettings({ url, name, stage }: { url: string; name: string; stage: () => ModelStage | null }) {
  const gun = useBallistics(s => s.guns[url]) ?? defaultsFor(name);
  React.useEffect(() => { useBallistics.getState().load(url, name); }, [url, name]);
  const patch = useBallistics(s => s.update);
  const st = stage(), flyer = st?.flyer, kit = st?.playKit();
  const [speed, setSpeed] = React.useState(flyer?.speed ?? 1);
  const slider = (key: Exclude<keyof typeof gun, "mode">, label: string, min: number, max: number, step: number) =>
    <div>{label} · {gun[key]}
      <Slider aria-label={label} min={min} max={max} step={step} value={[gun[key]]}
        onValueChange={([v]) => { if (v !== undefined) patch(url, name, { [key]: v }); }} />
    </div>;
  return <>
    <b>Fire</b>
    <Segmented aria-label="Fire mode" value={gun.mode} options={["Semi", "Burst", "Auto"].map(value => ({ label: value, value }))}
      onChange={mode => patch(url, name, { mode: mode as FireMode })} />
    {slider("rpm", "RPM", 60, 1200, 10)}
    {gun.mode === "Burst" && <>{slider("burstCount", "Shots", 2, 5, 1)}{slider("gapMs", "Gap (ms)", 0, 1000, 10)}</>}
    <b>Ballistics</b>
    {slider("bulletMm", "Bullet (mm)", 4, 25, .01)}
    {slider("power", "Power", .5, 6, .1)}
    {slider("chipScale", "Chip force", .2, 3, .1)}
    <b>Tuning</b>
    {slider("kickScale", "Recoil", .2, 3, .1)}
    {slider("flashScale", "Muzzle flash", 0, 3, .1)}
    <div className="grid grid-cols-3 gap-3">
      {slider("handX", "Hand X", -.25, .25, .01)}
      {slider("handY", "Hand Y", -.25, .25, .01)}
      {slider("handZ", "Hand Z", -.25, .25, .01)}
    </div>
    {flyer && <div>Move speed · {speed}
      <Slider aria-label="Move speed" min={1} max={400} step={1} value={[speed]}
        onValueChange={([v]) => { if (v !== undefined) { flyer.speed = v; setSpeed(v); } }} />
    </div>}
    <AttachmentRoundTuning url={url} />
    {kit && <details><summary className="cursor-pointer">Crater</summary><CraterSimulator kit={kit} /></details>}
  </>;
}

function GunControls({ root, stage, model, part, boxes, url, picker, picked }: {
  url: string; picker: React.RefObject<((mesh: THREE.Object3D | null) => void) | null>; picked?: THREE.Object3D;
  root: THREE.Object3D; stage: () => ModelStage | null; model: string; part?: string; boxes: number | null;
}) {
  const [finish, setFinish] = React.useState<Finish>("Original");
  const storageKey = "anvil.camo:" + url;
  const [camos, change] = React.useReducer((state: typeof emptyCamos, action: [Parameters<typeof camoAction>[1], string]) =>
    camoAction(state, ...action), storageKey, key => {
      try { return readCamos(localStorage.getItem(key)); } catch { return emptyCamos; }
    });
  React.useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(camos)); } catch { /* session only */ }
  }, [storageKey, camos]);
  const [aiming, aim] = React.useState(false);
  const [bare, strip] = React.useState<THREE.Object3D[]>([]);
  React.useEffect(() => {
    const canvas = stage()?.renderer.domElement;
    if (!aiming || !canvas) return;
    const was = canvas.style.cursor;
    canvas.style.cursor = "crosshair";
    picker.current = mesh => {
      if (mesh) strip(prev => [...new Set([...prev, mesh])]);
      aim(false);
    };
    return () => { picker.current = null; canvas.style.cursor = was; };
  }, [aiming, picker, stage]);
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
    // Preserve the original materials on exactly the fragments picked.
    const originals = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
    for (const obj of bare) obj.traverse(m => { if (m instanceof THREE.Mesh) originals.set(m, m.material); });
    const reset = previewFinish(root, finish, coverage, customParts);
    originals.forEach((material, mesh) => { mesh.material = material; });
    if (st) st.dirty = true;
    return () => { reset(); if (st) st.dirty = true; };
  }, [root, stage, finish, coverage, customParts, bare]);

  const toggleCamoPart = (p: CamoPart) => {
    const cur = customParts ?? partsForCoverage(coverage);
    const next = cur.includes(p) ? cur.filter(x => x !== p) : [...cur, p];
    setCustomParts(next);
  };

  const batch = React.useMemo(() => boxBatch(boxes ?? 1), [draftKey, boxes]);
  React.useEffect(() => batch.flush, [batch]);
  const [, refresh] = React.useReducer(n => n + 1, 0);
  const count = (boxes ?? 0) + batch.delta;
  const stack = (change: number) => {
    batch.add(change, delta => { refresh(); void queue(delta); });
    refresh();
  };
  const step = boxes === null ? 0 : boxStep(boxes);
  const queue = async (delta?: number, request?: string) => {
    if (!delta && (busy || pictures.reading)) return;
    const words = request || (delta && boxes !== null
      ? boxNote(boxes, delta)
      : draft.trim());
    if (!words && !pictures.count) return;
    const text = request || `${modelChips(model, part)} ${words}`;
    if (request) change(["request", request]);
    const note = { kind: "note", target, text };
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(HELPER_ORIGIN + "/lanes/press", {
        method: "POST", headers: { "Content-Type": "application/json" },
        keepalive: !!delta, body: JSON.stringify(delta || request ? note : pictures.press(note)), signal: AbortSignal.timeout(12000),
      });
      if (!response.ok || !(await response.json()).ok) throw Error();
      keepSentNotes(text, { id: target, label: "Neon" });
      if (request) change(["sent", request]);
      else if (!delta) { pictures.clear(); write(""); }
      setNotice("Queued for Neon");
    } catch { setNotice("Couldn’t confirm delivery. Try again."); }
    finally { setBusy(false); }
  };

  return <>
    <form className="flex w-full flex-wrap items-center justify-center gap-1 text-plain" data-anvil-note=""
      onSubmit={event => { event.preventDefault(); void queue(); }}>
      {stage()?.playKit()?.hotbar.slots.some(item => item?.kind === "ring" || item?.id === "lab-ring") &&
        <Popover side="top" align="start" content={<RingLab kit={stage()?.playKit()} />}>
          <Button type="button" size="xs" aria-label="Ring abilities">💍</Button>
        </Popover>}
      <Popover side="top" align="center" className="max-h-[70vh] w-80 max-w-[95vw] overflow-y-auto overscroll-contain p-3" content={
        <div data-finish-palette="" role="group" aria-label="Gun camo and part coverage" className="flex flex-col gap-1.5">
          <GunSettings url={url} name={model} stage={stage} />
          <b>Finish</b>
          <div className="grid grid-cols-2 gap-0.5">
            {(Object.keys(finishes) as Finish[]).filter(name => !camos.scrapped.includes(name)).map(name => {
              const paint = finishes[name];
              return <Button key={name} type="button" className="justify-start px-1.5 text-[11px]" size="sm"
                variant={finish === name ? "subtle" : "ghost"} aria-pressed={finish === name} onClick={() => { setFinish(name); strip([]); aim(false); }}>
                <span className="size-3.5 shrink-0 rounded-full border border-border" style={paint ? {
                  background: `linear-gradient(135deg, ${paint.colors[0]} 34%, ${paint.colors[1]} 34% 68%, ${paint.colors[2]} 68%)`,
                } : undefined} />
                <span className="truncate">{name}</span>
              </Button>;
            })}
          </div>
          <div className="flex flex-wrap gap-1">
            <Button type="button" size="xs" disabled={finish === "Original"} onClick={() => {
              change(["scrap", finish]); setFinish("Original"); strip([]); aim(false);
            }}>Scrap camo</Button>
            {!!camos.scrapped.length && <Button type="button" size="xs" variant="ghost"
              onClick={() => change(["restore", camos.scrapped.at(-1)!])}>Restore {camos.scrapped.at(-1)}</Button>}
            <Button type="button" size="xs" disabled={busy || pictures.reading}
              onClick={() => void queue(undefined, camos.pending[0] ??
                `${modelChips(model, part)} Request a new camo. Replace ${finish === "Original" ? camos.scrapped.at(-1) ?? "the original finish" : finish}.`)}>
              {camos.pending.length ? "Retry camo request" : "Request new camo"}
            </Button>
            {notice && <span role="status">{notice}</span>}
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
          Gun setup · Camo{finish === "Original" ? "" : ` · ${finish} (${activeParts.length}/${CAMO_PART_ORDER.length})`}
        </Button>
      </Popover>
      {finish !== "Original" && <>
        <Button type="button" size="xs" aria-pressed={aiming} onClick={() => aim(!aiming)}>
          {aiming ? "Cancel · click a piece to strip" : "⌖ Pick camo to strip"}
        </Button>
        {picked && <Button type="button" size="xs" onClick={() => strip(prev => [...new Set([...prev, picked])])}>Strip {part}</Button>}
        {!!bare.length && <Button type="button" size="xs" onClick={() => strip(prev => prev.slice(0, -1))}>Undo strip</Button>}
      </>}
      {boxes !== null && <>
        <b data-anvil-boxes={boxes}>{boxes}{batch.delta ? <> &rarr; {count} boxes ({batch.delta > 0 ? "+" : ""}{batch.delta})</> : " boxes"}</b>
        <Button type="button" size="xs" disabled={busy || pictures.reading} onClick={() => stack(step)}>+10% → {count + step}</Button>
        <Button type="button" size="xs" disabled={busy || pictures.reading || count <= 1}
          onClick={() => stack(-step)}>-10% → {Math.max(1, count - step)}</Button>
        {!!batch.delta && <Button type="button" size="xs" onClick={batch.flush}>Send now</Button>}
      </>}
      {[model, part || "Whole model"].map((label, i) => (
        <span key={i} data-inspection-chip={i ? "part" : "model"} title={label}
          className="inline-flex max-w-48 items-center gap-1 rounded-full border border-border bg-accent-soft px-2 py-0.5 text-plain">
          <span className="text-fg-muted">{i ? "Part" : "Model"}</span>
          <b className="truncate">{label}</b>
        </span>
      ))}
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


function PartSizing({ root, url, name, stage }: {
  root: THREE.Object3D; url: string; name: string; stage: () => ModelStage | null;
}) {
  const all = useTune(s => s.all);
  const menu = useTune(s => s.menu);
  const on = React.useMemo(() => meshesOf(root)
    .filter(o => attachmentName(o.mesh, root) === name).map(o => ({ m: o.g.name })), [root, name]);
  React.useEffect(() => {
    const st = stage();
    if (!st || menu || !on.length) return;
    const light = new PickLight();
    light.show(root, on);
    st.dirty = true;
    return () => { light.show(null, null); st.dirty = true; };
  }, [root, on, stage, menu, all]);
  if (!on.length) return null;
  return <div data-anvil-sizing={name} className="flex flex-wrap justify-center gap-2 text-plain">
    {partAxes(name).map(({ ax, label, from }) => {
      const value = Math.round(sizeNow(partSteps(url), on, ax) * 100);
      return <label key={ax} className="flex items-center gap-1">{label}
        <Input type="range" aria-label={label} className="h-5 w-24 p-0 accent-accent" min={40} max={180} step={2} value={value}
          onChange={e => {
            remember(url, name + ":size:" + ax);
            setSteps(url, addStep(partSteps(url), { t: "size", on, ax, from, k: Number(e.target.value) / 100, follow: true }));
            stage()?.anvil?.forge.tune();
          }} />
        <span className="tabular-nums">{value}%</span>
      </label>;
    })}
  </div>;
}

"use client";
/**
 * 🎞 VIEWER parts 3 and 4 (J, 28 Nov 2026: "more buttons in the bottom row such as first person view, third person back
 * camera angles that follow of course … another button that instantly screenshots my camera angle of the model as a
 * reference … 1st and 3rd person front please always an option").
 *
 * In the bottom row: Free (the orbit), 1st, 3rd back, 3rd front. Each game camera follows the body as it moves; the
 * file's own camera of that name is used when it has one (a small dot on the key), else it is made from the body (eyes
 * 1.62 blocks up, 4 blocks out). Then the camera key: one press keeps a still of this view with its camera; the
 * number opens the stills, and a press on one goes back to that view (and its frame).
 */
import * as React from "react";
import { frameLoop } from "@/core/lib/atRest";
import { Bird, Bone, Camera, ChevronRight, Download, Flashlight, Gamepad2, Orbit, Undo2, X, Sun } from "lucide-react";
import { FOLLOWS, type FollowCode, type ModelStage } from "./viewer";
import { addRef, removeRef, smallJpeg, useRefs, type ModelRef } from "./refs";
import { createPortal } from "react-dom";
import { FOV_MAX, FOV_MIN, keptFov } from "@/features/playtest/fov";
import { FeelSwitch } from "@/features/playtest/feel/FeelSwitch";
import { PlayHotbar } from "@/features/play/PlayBar";
import { ChargePane } from "./hub/pane/charge";
import { ResearchLink } from "@/features/modelpipe/ResearchLink";
import { NewModels } from "@/features/modelpipe/Models";
import type { Control } from "@/features/play/hotbar";
import { openMarkup, useMarkup } from "@/features/markup/store";
import { HINT_YIELDS, hintMode, type Box, type HintMode } from "./float/consoleLook";

const ON = "rgba(63,182,255,.38)";
/** 🎮 PLAYTEST: the playable web swing, loaded only when Play is pressed. */

/** 🦴 RIGBENCH: Rig mode (pick a bone, pose it, key a clip), loaded only when Rig is pressed. */
/** 🌫 SANDREAL3: the first-person lab's panel (item, grip, clips, takes), docked on the sandbox's own Held view. */
const LabPanel = React.lazy(() => import("@/features/fplab/FpLab").then((m) => ({ default: m.LabPanel })));
const RigBench = React.lazy(() => import("@/features/rig/RigBench").then((m) => ({ default: m.RigBench })));
const key: React.CSSProperties = { height: 22, padding: "0 6px", borderRadius: 5, fontSize: 11, fontWeight: 600, color: "#fff", border: "1px solid rgba(255,255,255,.2)", whiteSpace: "nowrap" };

/** Takes a still of the stage as it is now, with its camera and frame, into the model's references. */
export async function takeRef(st: ModelStage, model: string): Promise<ModelRef> {
  const t = st.timeline();
  const fps = st.fps() ?? 24;
  const p = st.camera.position, a = st.controls.target;
  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  return addRef(model, {
    frame: t ? Math.floor(t.time * fps) + 1 : null,
    time: t ? t.time : null,
    cam: { p: [r3(p.x), r3(p.y), r3(p.z)], t: [r3(a.x), r3(a.y), r3(a.z)], fov: st.camera.fov, follow: st.follow },
    picture: await smallJpeg(st.snapshot()),
  });
}

/** Back to a still's view: its game camera, or its place and aim; its frame, held. */
export function goToRef(st: ModelStage, r: ModelRef) {
  const fps = st.fps() ?? 24;
  /* The exact moment it was taken; an older still has only its frame: the middle of that frame. */
  if (typeof r.time === "number") { st.seek(r.time); st.paused = true; }
  else if (r.frame) { st.seek((r.frame - 0.5) / fps); st.paused = true; }
  if (r.cam.follow) st.setFollow(r.cam.follow);
  else st.setViewAt(r.cam.p, r.cam.t);
  st.dirty = true;
}

/**
 * 🎬 ANIMPLAY's mode line (J, 3 Dec: "esc should enable cursor mode … esc should make me free cam again?"), on the view itself.
 * 🧭 C96-MENU-03: it gives way to the controls (the round's 1-10 rail and bar, open panels, the pane): the whole line while it
 * has its own pixels, the short line when that has room, else out of sight. Esc and F work the same in every case.
 */
function PlayHint({ look, on, host }: { look: "mouse" | "cursor" | "drag"; on: boolean; host: HTMLElement }) {
  const el = React.useRef<HTMLDivElement>(null), widths = React.useRef({ full: 0, short: 0 });
  const [mode, setMode] = React.useState<HintMode>("full");
  React.useEffect(() => { widths.current = { full: 0, short: 0 }; setMode("full"); }, [look, on]);
  React.useEffect(() => {
    const fit = () => {
      const me = el.current; if (!me) return;
      if (mode !== "off") widths.current[mode] = me.offsetWidth;
      const mb = me.getBoundingClientRect(), wrap = host.ownerDocument;
      const blocks: Box[] = [];
      for (const o of wrap.querySelectorAll<HTMLElement>(HINT_YIELDS)) { const b = o.getBoundingClientRect(); if (b.width > 8 && b.height > 8) blocks.push(b); }
      const next = hintMode(mb.left + mb.width / 2, mb.top, mb.height || 22, widths.current, blocks);
      setMode((m) => (m === next ? m : next));
    };
    fit(); const t = window.setInterval(fit, 400);
    return () => window.clearInterval(t);
  }, [host, mode]);
  const free = look !== "mouse", name = look === "mouse" ? <b style={{ color: "#5dffa8" }}>Mouse look</b> : <b style={{ color: "#ffcf5d" }}>Cursor free</b>;
  return (
    <div ref={el} data-model-play-mode={look} data-hint-fit={mode} aria-hidden={mode === "off" ? true : undefined} className="pointer-events-none" style={{ position: "absolute", left: "50%", top: "var(--rounds-foot, 8px)", transform: "translateX(-50%)", zIndex: 4, padding: "3px 9px", borderRadius: 7, background: "rgba(10,6,20,.78)", border: `1px solid ${free ? "rgba(255,207,93,.7)" : "rgba(93,255,168,.6)"}`, color: "#fff", fontSize: 11.5, whiteSpace: "nowrap", fontFamily: "Inter, system-ui, sans-serif", visibility: mode === "off" ? "hidden" : undefined }}>
      {mode !== "full" ? <>{name} · <b>Esc</b></>
        : <>{look === "mouse" ? <>{name} · Esc frees the mouse</>
          : look === "cursor" ? <>{name} · the view holds still · Esc or a press on the view looks again</>
          : <>{name} · press the view to look with the mouse</>}
          {on ? <> · <b>F</b> free cam</> : <> · <b>F</b> lands</>}</>}
    </div>
  );
}

export function ViewBar({ stage, model, style, onRig }: { stage: () => ModelStage | null; model: string; style?: React.CSSProperties; onRig?: (on: boolean) => void }) {
  const [follow, setFollowState] = React.useState<FollowCode | null>(null);
  const [own, setOwn] = React.useState<FollowCode[]>([]);
  const [open, setOpen] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [playing, setPlaying] = React.useState(false);
  /* 🔦 FPLAB4 (J, 2 Dec 2026: "IT SHOUDL BE ADDED AS VIEW IN THE CURRENT SANDBOX MODELER"): Held, the first-person
     held-item view: Play in 1st person with the item in your hand and the clips' panel at the right. */
  const [held, setHeld] = React.useState(false);
  /* 🌊 SIMVIEW: the ☀ button is Shaders on/off (J: "this button is supposed to toggle shaders, it's making me look at the sun still"). */
  const [shaded, setShaded] = React.useState(true);
  const [rigging, setRigging] = React.useState(false);
  const endRig = React.useCallback(() => setRigging(false), []);
  /* 🦀 RIGSCROLL: the sandbox hears when Rig opens and closes (its right pane shows only the rig, the ground takes no pings). */
  React.useEffect(() => { onRig?.(rigging); }, [rigging, onRig]);
  React.useEffect(() => () => onRig?.(false), [onRig]);
  const [takeOver, setTakeOver] = React.useState<{ url: string; name: string; at: number } | null>(null);
  const refs = useRefs((s) => s.all[model]?.refs) ?? [];
  /* 🦅 PLAYIN: flying / walking in this sandbox (read from the stage, which can land by itself). */
  const [flying, setFlying] = React.useState<"fly" | "walk" | null>(null);
  /* 🎬 ANIMPLAY: Play in the sandbox: on or not, how the mouse is used, the view's width, rings asked for. */
  const [play, setPlay] = React.useState<{ on: boolean; look: "mouse" | "cursor" | "drag" | null }>({ on: false, look: null });
  const [fov, setFov] = React.useState(() => keptFov());
  const [rings, setRings] = React.useState(false);
  /* 🌍 ONEWORLD: Held in a sandbox walks the one player through this sandbox's own world (read from the stage). */
  const [hand, setHand] = React.useState(false);
  /* 🌳 ANIMTREE: the map's "In your hand" place takes the item up, as the Held key does */
  const heldKey = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => { const f = () => { if (heldKey.current?.getAttribute("aria-pressed") !== "true") heldKey.current?.click(); }; window.addEventListener("polio:hold", f); return () => window.removeEventListener("polio:hold", f); }, []);
  /* 🌫 SANDREAL3 (J, 11 Dec: "the first person lab is seperate from the other sandbox, import it into the other sandbox"):
     Held in a sandbox brings the lab with it: its panel at the right of this view, its rig riding on this world's Play. */
  const labStage = hand ? stage() : null;
  const labHost = React.useMemo(() => labStage?.labHost() ?? null, [labStage]);
  /* 🎞 ANIMAUDIT: the right-click menu while you play (cursor mode, common buttons in the middle of the view). */
  const [playMenu, setPlayMenu] = React.useState(false);
  /* The stage can leave a game camera by itself (a numpad view, Reset): the keys read it. */
  React.useEffect(() => {
    let last = "";
    const read = () => {
      const st = stage();
      const fl = st?.flyer?.on ? st.flyer.mode : null;
      const lk = st?.flyer?.on ? st.flyer.lookNow() : null, pl = !!st?.flyer?.on && st.flyer.play, mn = !!st?.flyer?.on && st.flyer.menu;
      const hd = !!(st?.flyer?.on && st.flyer.hand);
      const k = `${st?.follow ?? ""}|${st?.ownCameras().join(",") ?? ""}|${fl ?? ""}|${lk ?? ""}|${pl}|${hd}|${mn}|${!!st?.holding}|${st?.playKit()?.hotbar.held.kind ?? ""}`;
      if (k !== last) { last = k; setFollowState(st?.follow ?? null); setOwn(st?.ownCameras() ?? []); setFlying(fl); setPlay({ on: pl, look: lk }); setRings(!!st?.playRings); setHand(hd); setPlayMenu(mn); setHolding(!!st?.holding); setLantern((st?.playKit()?.hotbar.held.kind ?? "lantern") === "lantern"); }
    };
    return frameLoop(read);
  }, [stage]);
  /* 🔨 ANVIL (J, 11 Dec: "1st person camera button literal gives me the eyes of the gun instead of someone holding and
     weilding the gun"): 1st on an item is you, with it in your hand, at the anvil. */
  const pickFollow = (c: FollowCode | null) => {
    const st = stage();
    if (c === "1P" && st?.holding) { st.land(); return; }
    if (c === "1P" && st?.holdItem()) { setFlying("walk"); return; }
    st?.setFollow(c); setFollowState(c);
  };
  const [holding, setHolding] = React.useState(false);
  /* 🪟 SANDFACE (J, 13 Dec: "condense or slim down the bottom console"; "some can be within others for sure"): the four
     cameras are one key and Play, Held, Fly and Back another; a press opens the rest in the bar, a choice folds it again. */
  const [fold, setFold] = React.useState<"cams" | "play" | null>(null);
  const camNow = holding ? "1P" : follow, camWord = camNow ? FOLLOWS.find((f) => f.code === camNow)?.label ?? "Free" : "Free";
  const playHelp = flying === "fly" ? "WASD · mouse · Space/Shift · wheel speed · Esc frees the mouse · F lands" : hand ? "Held · WASD · mouse · Space jumps · Space twice flies · Held again lands" : flying ? "WASD · mouse · Space jumps · Space twice flies · H bare fists · Esc or right click frees the mouse · F free cam" : "";
  const [lantern, setLantern] = React.useState(true);
  /* 🦅 PLAYIN (J, 2 Dec 2026: "pop out like im flying looking at the landscape from the same view im watching now"):
     Fly takes the camera from exactly here; F (with the pointer over this view) flies and lands. */
  const toggleFly = React.useCallback((mode: "fly" | "walk" = "fly") => {
    const st = stage();
    if (!st) return;
    if (st.flyer?.on && st.flyer.mode === mode) { st.land(); setFlying(null); }
    else { st.fly(mode); setFlying(mode); }
  }, [stage]);
  React.useEffect(() => {
    let at = { x: -1, y: -1 };
    const move = (e: PointerEvent) => { at = { x: e.clientX, y: e.clientY }; };
    const key = (e: KeyboardEvent) => {
      if (e.code !== "KeyF" || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      const st = stage(), el = st?.renderer.domElement;
      if (!st || !el) return;
      const over = document.pointerLockElement === el || (at.x >= 0 && el.contains(document.elementFromPoint(at.x, at.y)));
      if (!over && !st.flyer?.on) return;
      e.preventDefault();
      if (st.flyer?.on) { st.land(); setFlying(null); } else { st.fly("fly"); setFlying("fly"); }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("keydown", key); };
  }, [stage]);
  /* ✋ PLAYHAND (J, 3 Dec 2026: "the rest should be contorls like markup which freezes and lets me draw and add the
     note"): keys 2 to 0 while you Play run the bar's own buttons; Mark up holds the sandbox still, frees the mouse and
     opens the Builder's Mark up over the frozen view (its note and Send as for any mark-up); the sandbox goes on when
     Mark up closes. */
  const barRef = React.useRef<HTMLDivElement>(null);
  /* ♊ NEONFIX: guards the Mark up waits below: each ends itself when Mark up closes, but one still waiting when the bar
     goes was left on the store, holding a closed view and waking it later. They are dropped with the bar. */
  const markupWaits = React.useRef(new Set<() => void>());
  React.useEffect(() => { const waits = markupWaits.current; return () => { for (const off of waits) off(); waits.clear(); }; }, []);
  React.useEffect(() => {
    const st = stage();
    if (!st || !play.on) return;
    const click = (sel: string) => (barRef.current?.querySelector(sel) as HTMLElement | null)?.click();
    st.onPlayControl((c: Control) => {
      const s = stage();
      if (!s) return;
      if (c === "markup") {
        s.paused = true; s.isDirty = true;
        s.flyer?.freeMouse();
        openMarkup("model");
        const off = useMarkup.subscribe((m) => { if (!m.on) { off(); markupWaits.current.delete(off); s.paused = false; s.isDirty = true; } });
        markupWaits.current.add(off);
      } else if (c === "still") click("[data-model-still]");
      else if (c === "rings") click("[data-model-play-rings]");
      else if (c === "free") toggleFly("fly");
      else if (c === "shaders") click("[data-model-sun]");
      else if (c === "rig") click("[data-model-rig]");
      else if (c === "back") click("[data-model-fly-back]");
      else if (c === "leave") { s.land(); setFlying(null); }
    });
    return () => { stage()?.onPlayControl(null); };
  }, [stage, play.on, toggleFly]);
  const readHotbar = React.useCallback(() => {
    const h = stage()?.playHand();
    return h ? { item: h.item, selected: h.selected, breaking: h.breaking, sprinting: h.sprinting, ammo: h.gun ? `${h.gun.loaded} / ${h.gun.reserve}` : null } : null;
  }, [stage]);
  const shoot = async () => {
    const st = stage();
    if (!st || busy) return;
    setBusy(true);
    try { await takeRef(st, model); } finally { setBusy(false); }
  };
  return (
    <div ref={barRef} data-model-viewbar="" role="group" aria-label="Cameras and stills" className="relative flex min-w-0 flex-wrap items-center gap-1" style={{ fontFamily: "Inter, system-ui, sans-serif", ...style }}
      onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      <button type="button" data-model-cams={camNow ?? "free"} aria-expanded={fold === "cams"} title="Camera: free, 1st person, behind, in front" className="tactile inline-flex items-center gap-1" style={{ ...key, background: ON }} onClick={() => setFold(fold === "cams" ? null : "cams")}><Orbit style={{ width: 12, height: 12 }} />{camWord}</button>
      <span data-model-cams-open={fold === "cams" ? "" : undefined} className="items-center gap-1" style={{ display: fold === "cams" ? "inline-flex" : "none" }} onClick={() => setFold(null)}>
      <button type="button" data-model-follow="free" aria-pressed={!follow && !holding} title="Free: drag to orbit round the model" className="tactile inline-flex items-center gap-1"
        style={{ ...key, background: !follow && !holding ? ON : "rgba(255,255,255,.08)" }} onClick={() => pickFollow(null)}><Orbit style={{ width: 12, height: 12 }} />Free</button>
      {FOLLOWS.map((f) => (
        <button key={f.code} type="button" data-model-follow={f.code} data-own={own.includes(f.code) ? "" : undefined} aria-pressed={follow === f.code || (holding && f.code === "1P")}
          title={`${f.title}${own.includes(f.code) ? " (the file's own camera)" : ""}`} className="tactile relative inline-flex items-center"
          style={{ ...key, background: follow === f.code || (holding && f.code === "1P") ? ON : "rgba(255,255,255,.08)" }} onClick={() => pickFollow(f.code)}>
          {f.label}
          {own.includes(f.code) ? <span aria-hidden style={{ position: "absolute", top: 2, right: 2, width: 4, height: 4, borderRadius: 4, background: "#ff9238" }} /> : null}
        </button>
      ))}
      </span>
      <NewModels stage={stage} style={{ ...key, background: "rgba(255,210,63,.2)", border: "1px solid rgba(255,210,63,.6)" }} />
      <ResearchLink model={model} style={{ ...key, background: "rgba(120,170,255,.22)", border: "1px solid rgba(120,170,255,.6)" }} />
      <button type="button" data-model-sun="" data-model-shaders={shaded ? "on" : "off"} aria-pressed={shaded} aria-label={shaded ? "Shaders on: press for plain light" : "Shaders off: press for the sun, shadows and reflections"}
        title={shaded ? "Shaders on (sun, shadows, reflections): press for plain light. The camera stays where it is." : "Shaders off (plain light): press for the sun, shadows and reflections. The camera stays where it is."} className="tactile inline-flex items-center"
        style={{ ...key, background: shaded ? "rgba(255,214,120,.2)" : "rgba(255,255,255,.08)", border: `1px solid ${shaded ? "rgba(255,214,120,.55)" : "rgba(255,255,255,.2)"}` }} onClick={() => { const st = stage(); const on = !(st ? st.shadersNow() : shaded); st?.setShaders(on); setShaded(on); }}>
        <Sun style={{ width: 12, height: 12, opacity: shaded ? 1 : 0.5 }} />
      </button>
      <button type="button" data-model-game="" data-model-fly-help={playHelp || undefined} aria-pressed={playing || play.on} title={playHelp || "Play: in a sandbox, walk in it from right here (WASD, mouse, Space jumps, Space twice flies); else take this take over from the frame it is on"} className="tactile inline-flex items-center gap-1"
        style={{ ...key, background: "rgba(93,255,168,.22)", border: "1px solid rgba(93,255,168,.6)" }} onClick={() => {
          /* 🎥 TAKEVIEW part 2 (J: "pressing play should put me in the scenario of the video loop taken over by me"): the take, at the frame it is on. */
          const st = stage(), tl = st?.timeline();
          /* 🦅 PLAYIN (J: "make sure the fights and play exist IN THIS SANDBOX"): in a sandbox, Play walks in it from
             right here (Play's own block world is "Old world"). */
          /* 🎛 SANDGUN3 (J, 16 Dec, note 195: "this place shouldnt exist these menus any of it"): Play's old test place (Tower, Flat,
             Pillars, Bench, Creatures, Takes) is gone; Play walks in this world everywhere. */
          void tl; toggleFly("walk");
        }}>
        <Gamepad2 style={{ width: 12, height: 12 }} />{flying === "fly" ? "Flying" : hand ? "Held" : flying ? "Playing" : "Play"}
      </button>
      <button type="button" data-model-play-more="" aria-expanded={fold === "play"} aria-label="Held, Fly and Back" title="Held, Fly and Back" className="tactile inline-flex items-center" style={{ ...key, padding: "0 4px", marginLeft: -3, background: fold === "play" ? ON : "rgba(93,255,168,.14)" }} onClick={() => setFold(fold === "play" ? null : "play")}><ChevronRight style={{ width: 11, height: 11, transform: fold === "play" ? "rotate(180deg)" : undefined }} /></button>
      <span data-model-play-open={fold === "play" ? "" : undefined} className="items-center gap-1" style={{ display: fold === "play" ? "inline-flex" : "none" }} onClick={() => setFold(null)}>
      <button ref={heldKey} type="button" data-model-follow="held" data-model-held={hand ? "sandbox" : playing && held ? "old" : undefined} aria-pressed={(playing && held) || hand} title="Held: in a sandbox, 1st person in this same world (the creatures go on living; Space twice flies); the old Held world with the item's clips is behind Old world" className="tactile inline-flex items-center gap-1"
        style={{ ...key, background: (playing && held) || hand ? ON : "rgba(255,255,255,.08)" }} onClick={() => {
          const st = stage();
          /* 🌍 ONEWORLD (playin.md Not done: "Held still opens Play's own block world"): in a sandbox, Held walks the one
             player through this sandbox's world from right here; pressed again, it lands. */
          if (st) {
            if (st.flyer?.on && st.flyer.hand) { st.land(); setFlying(null); setHand(false); return; }
            st.fly("walk");
            if (st.flyer) st.flyer.hand = true;
            setFlying("walk"); setHand(true);
            return;
          }
        }}>
        <Flashlight style={{ width: 12, height: 12 }} />Held
      </button>
      <button type="button" data-model-fly="" aria-pressed={flying === "fly"} title="Fly (F): from exactly this view, WASD + mouse, Space up, Shift down, wheel = speed, Ctrl faster. F again lands where you are." className="tactile inline-flex items-center gap-1"
        style={{ ...key, background: flying === "fly" ? ON : "rgba(255,255,255,.08)" }} onClick={() => toggleFly("fly")}>
        <Bird style={{ width: 12, height: 12 }} />Fly
      </button>
      {flying ? <button type="button" data-model-fly-back="" title="Back to the view you flew from" className="tactile inline-flex items-center gap-1" style={{ ...key, background: "rgba(255,255,255,.08)" }}
        onClick={() => { stage()?.land(true); setFlying(null); }}><Undo2 style={{ width: 12, height: 12 }} />Back</button> : null}
      </span>
      <button type="button" data-model-rig={rigging ? "on" : "off"} aria-pressed={rigging} title="Rig: see the skeleton, pick a bone, pose it, key a clip and save it as a new take" className="tactile inline-flex items-center gap-1"
        style={{ ...key, background: rigging ? ON : "rgba(255,255,255,.08)" }} onClick={() => { const st = stage(); if (!rigging && st?.flyer?.on) { st.land(); setFlying(null); } if (!rigging) pickFollow(null); setRigging((r) => !r); }}>
        <Bone style={{ width: 12, height: 12 }} />Rig
      </button>
      {rigging ? <React.Suspense fallback={null}><RigBench stage={stage} onClose={endRig} /></React.Suspense> : null}
      {flying ? (
        <>
          {play.on ? (
            <>
              {/* 🎬 ANIMPLAY (J, 3 Dec: "Fov is wrong"): the game's field of view, 70 as in Minecraft, 30 to 110 (Quake Pro). */}
              <label data-model-play-fov="" className="inline-flex items-center gap-1" title={`Field of view: ${fov}° (Minecraft's Normal is 70, Quake Pro 110; double-click for 70)`} style={{ fontSize: 10, color: "#fff", whiteSpace: "nowrap" }}
                onDoubleClick={() => setFov(stage()?.setPlayFov(70) ?? 70)}>
                FOV
                <input type="range" min={FOV_MIN} max={FOV_MAX} step={1} value={fov} style={{ width: 64, height: 12, accentColor: "#5dffa8" }} onChange={(e) => setFov(stage()?.setPlayFov(Number(e.target.value)) ?? Number(e.target.value))} />
                <b data-model-play-fov-value="" style={{ width: 26, fontVariantNumeric: "tabular-nums" }}>{fov}°</b>
              </label>
              <button type="button" data-model-play-rings="" aria-pressed={rings} title="Show the sense rings and footfall waves while you play (off: nothing drawn across your view)" className="tactile inline-flex items-center" style={{ ...key, background: rings ? ON : "rgba(255,255,255,.08)" }}
                onClick={() => { const on = !rings; stage()?.setPlayRings(on); setRings(on); }}>Rings</button>
            </>
          ) : null}
          {(() => {
            const host = stage()?.renderer.domElement.parentElement;
            return host && play.on ? <><PlayHotbar host={host} read={readHotbar} press={(i) => stage()?.playKit()?.slot(i)} />{/* 🔨 ANVIL: the lantern's lab only with a lantern in hand */}{lantern ? <ChargePane host={host} rig={() => stage()?.chargeRig() ?? null} /> : null}</> : null;
          })()}
          {/* 🎞 ANIMAUDIT (J, 3 Dec, on where the cursor is after Esc: "Pick: C. make this the right click menu instead and
              it should put me in cursor mode"): a right press while you play frees the mouse and puts the common buttons
              at the view's right edge (🪟 SANDFACE: never in the middle); Look again (or Esc, or a press on the view) puts them away. */}
          {(() => {
            const host = stage()?.renderer.domElement.parentElement;
            if (!host || !play.on || !playMenu) return null;
            const item: React.CSSProperties = { ...key, height: 26, padding: "0 10px", fontSize: 12, background: "rgba(255,255,255,.1)" };
            return createPortal(
              <div data-model-play-menu="" onContextMenu={(e) => e.preventDefault()} style={{ position: "absolute", right: "calc(var(--pane-right, 0px) + var(--lab-w, 0px) + 8px)", top: "calc(var(--rounds-foot, 8px) + 34px)", zIndex: 5, display: "flex", flexDirection: "column", alignItems: "stretch", gap: 6, width: 176, padding: 10, borderRadius: 10, background: "rgba(10,6,20,.86)", border: "1px solid rgba(255,207,93,.7)", color: "#fff", fontSize: 12, fontFamily: "Inter, system-ui, sans-serif" }}>
                <button type="button" data-model-play-menu-look="" className="tactile" style={{ ...item, background: "rgba(93,255,168,.25)", border: "1px solid rgba(93,255,168,.6)" }} onClick={() => stage()?.flyer?.takeMouse()}>Look again</button>
                <button type="button" data-model-play-menu-rings="" aria-pressed={rings} className="tactile" style={{ ...item, background: rings ? ON : "rgba(255,255,255,.1)" }} onClick={() => { const on = !rings; stage()?.setPlayRings(on); setRings(on); }}>Rings</button>
                <button type="button" data-model-play-menu-free="" className="tactile" style={item} onClick={() => toggleFly("fly")}>Free cam</button>
                <label data-model-play-menu-fov="" className="inline-flex items-center gap-1" style={{ whiteSpace: "nowrap" }}>
                  FOV
                  <input type="range" min={FOV_MIN} max={FOV_MAX} step={1} value={fov} style={{ width: 120, height: 14, accentColor: "#5dffa8" }} onChange={(e) => setFov(stage()?.setPlayFov(Number(e.target.value)) ?? Number(e.target.value))} />
                  <b style={{ width: 30, fontVariantNumeric: "tabular-nums" }}>{fov}°</b>
                </label>
                <FeelSwitch size={12} />
              </div>,
              host,
            );
          })()}
          {/* 🎬 ANIMPLAY (J, 3 Dec: "esc should enable cursor mode … esc should make me free cam again?"): which mode you are in, on the view itself. */}
          {(() => {
            const host = stage()?.renderer.domElement.parentElement;
            if (!host || !play.look) return null;
            return createPortal(<PlayHint look={play.look} on={play.on} host={host} />, host);
          })()}
        </>
      ) : null}
      {hand && labHost && labStage?.renderer.domElement.parentElement ? createPortal(
        <div data-sandbox-lab="" className="pointer-events-none absolute inset-0" style={{ zIndex: 5 }} onKeyDown={(e) => e.stopPropagation()}>
          <React.Suspense fallback={null}><LabPanel play={labHost} /></React.Suspense>
        </div>,
        labStage.renderer.domElement.parentElement,
      ) : null}

      <button type="button" data-model-still="" aria-label="Keep a still of this view" title="Keep a still of this view, with its camera, as a reference" disabled={busy}
        className="tactile inline-flex items-center gap-1" style={{ ...key, background: "rgba(255,146,56,.25)", border: "1px solid rgba(255,146,56,.6)" }} onClick={() => void shoot()}>
        <Camera style={{ width: 12, height: 12 }} />
      </button>
      {refs.length ? (
        <button type="button" data-model-stills={refs.length} aria-expanded={open} title="Your stills of this model: press one to go back to its view" className="tactile inline-flex items-center"
          style={{ ...key, background: open ? ON : "rgba(255,255,255,.08)" }} onClick={() => setOpen((o) => !o)}>{refs.length}</button>
      ) : null}
      {open && refs.length ? (
        <div data-model-stills-list="" className="absolute flex gap-1.5 overflow-x-auto rounded-md p-1.5" style={{ bottom: 30, left: 0, maxWidth: "min(560px, 80vw)", background: "rgba(10,6,20,.94)", border: "1px solid rgba(255,255,255,.2)", zIndex: 5 }}>
          {[...refs].reverse().map((r) => (
            <div key={r.id} className="relative shrink-0">
              <button type="button" data-model-still-go={r.id} title={`Back to this view${r.cam.follow ? ` (${r.cam.follow})` : ""}${r.frame ? `, frame ${r.frame}` : ""}`} className="block overflow-hidden rounded"
                style={{ width: 96, height: 60, border: "1px solid rgba(255,255,255,.25)", padding: 0, background: "#16121f" }}
                onClick={() => { const st = stage(); if (st) goToRef(st, r); setOpen(false); }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={r.picture} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              </button>
              <span className="absolute flex gap-0.5" style={{ top: 2, right: 2 }}>
                <a href={r.picture} download={`${model.replace(/[^\w.-]+/g, "_")}-still-${r.frame ?? 0}.jpg`} aria-label="Save this still" title="Save this still" className="rounded bg-black/60 p-0.5 text-white"><Download style={{ width: 10, height: 10 }} /></a>
                <button type="button" data-model-still-drop={r.id} aria-label="Drop this still" title="Drop this still" className="rounded bg-black/60 p-0.5 text-white" onClick={() => removeRef(model, r.id)}><X style={{ width: 10, height: 10 }} /></button>
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

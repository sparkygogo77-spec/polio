"use client";
/**
 * 🔫 GUNHAND (J, 13 Dec 2026: "i need the settings for whatever im using to come back up"; "try to make it transparent and everything
 * floating and proper icons … and the animations seperate from the physical attachments … WITHIN the attachment categories";
 * "give me the controls and a check near them as alist but it doesnt go away it just fades and is crossed and checked off"):
 * what is in your hand, at the right of the view. B brings it back, always here, for guns, rings, lanterns and the rest. Every
 * change is on the thing in your hand. Three shapes (rail, arc, strip): round gunhand-panel-1.
 */
import * as React from "react";
import { ArrowDownToLine, Aperture, Check, Crosshair, Eye, Flashlight, Flame, Footprints, Glasses, Grip, Hand, ListChecks, MousePointerClick, Pause, Play, Power, RectangleVertical, RefreshCcw, RotateCcw, RotateCw, ScanEye, Snowflake, Spline, Target, Undo2, UserRound, VolumeX, Wind, X, Zap, Clapperboard, CircleOff, Sparkles, GripHorizontal, Mountain, Shuffle } from "lucide-react";
import { DIALS, FEELS, dialsNow, feelNow, onFeel, resetDials, setDial, setFeel } from "../skins/doom/feels";
import { POWER_DIALS, POWER_NAMES, feelLabel, isPower, onPowerDials, powerDials, resetPowerDials, setPowerDial, type PowerId } from "../skins/doom/powerDials";
import { create } from "zustand";
import { useMobCtx } from "../hub/mob/mobCtx";
import { groupOf, settingsFor, slotOf, type PartKind, type Values } from "../models/anvil/forgeRules";
import { applyLook } from "../models/anvil/partLook";
import { dropValues, partBase, partOff, partValues, partWords, resetPart, setOff, setValue, useTune } from "../models/anvil/tune";
import { moves as heldMoves } from "./handMoves";
import { colourSet, DESIGNS, moveOf, triesFor, viewsFor, type HandKind } from "./handRules";
import { Button } from "@/core/ui";
import { TEXTURES } from "../models/anvil/shape";
import { AttachmentRoundTuning, HandToggle } from "../models/held/GunTune";
import type { PlayKit } from "./kit";
import { DoomBeamLabBody } from "./DoomBeamLabPanel";

type Icon = React.ComponentType<{ style?: React.CSSProperties }>;
export const HAND_ICONS: Record<string, Icon> = {
  power: Zap, feel: Sparkles, ravine: Mountain, next: Shuffle,
  fire: Flame, fire_last: Zap, burst: Wind, dry: CircleOff, empty: ArrowDownToLine, reload: RefreshCcw, reload_empty: RotateCw, inspect: ScanEye, idle: Pause, aim: Crosshair, walk: Footprints, run: Wind, third: UserRound, freeze: Snowflake, light: Flashlight, play: Play,
  gun: Target, mag: RectangleVertical, sight: Glasses, muzzle: VolumeX, rail: Flashlight, guard: Spline, side: Spline, grip: Grip, lantern: Flashlight, ring: Aperture, glove: Hand, thing: Hand, hand: Hand, block: Hand, moves: Clapperboard, tries: ListChecks,
};
export const IconFor = ({ icon, size = 15 }: { icon: string; size?: number }) => { const I = HAND_ICONS[icon] ?? Play; return <I style={{ width: size, height: size }} />; };
export type Shape = "rail" | "arc" | "strip";
const KEY = "polio.hand.tried.v1", SHAPE = "polio.hand.shape.v1", SHOWN = "polio.hand.shown.v1", POS = "polio.hand.pos.v1";
const kept = <T,>(k: string, d: T): T => { try { return (JSON.parse(localStorage.getItem(k) ?? "null") as T) ?? d; } catch { return d; } };
/* 🎭 DOOMBEAM (J, 15 Dec 2026: "my settings panel for the guns and doom gauntlets should be imported like any other icon since its new,
   instaed of always sitting where it is"): the panel is shut until its icon in the sandbox's panel column (or B) opens it, and it
   can be dragged anywhere by its grip; both are kept in this browser. */
export const useHand = create<{ open: string | null; shape: Shape; tried: Record<string, string[]>; shown: boolean; pos: { x: number; y: number } | null }>(() => ({ shown: typeof window === "undefined" ? false : kept<boolean>(SHOWN, false), pos: typeof window === "undefined" ? null : kept<{ x: number; y: number } | null>(POS, null), open: null, shape: typeof window === "undefined" ? "rail" : kept<Shape>(SHAPE, "rail"), tried: typeof window === "undefined" ? {} : kept(KEY, {}) }));
/** Open or shut the panel (its icon, and B). */
export const showHand = (shown: boolean) => { useHand.setState(shown ? { shown } : { shown, open: null }); try { localStorage.setItem(SHOWN, JSON.stringify(shown)); } catch { /* this visit */ } };
const keepPos = (pos: { x: number; y: number } | null) => { useHand.setState({ pos }); try { localStorage.setItem(POS, JSON.stringify(pos)); } catch { /* this visit */ } };
export const setShape = (shape: Shape) => { useHand.setState({ shape }); try { localStorage.setItem(SHAPE, JSON.stringify(shape)); } catch { /* this visit */ } };
const tick = (item: string, id: string) => { const t = useHand.getState().tried; if (t[item]?.includes(id)) return; const tried = { ...t, [item]: [...(t[item] ?? []), id] }; useHand.setState({ tried }); try { localStorage.setItem(KEY, JSON.stringify(tried)); } catch { /* this visit */ } };
const untick = (item: string) => { const tried = { ...useHand.getState().tried, [item]: [] }; useHand.setState({ tried }); try { localStorage.setItem(KEY, JSON.stringify(tried)); } catch { /* this visit */ } };

const INK = "#f6f1ff", DIM = "rgba(235,238,255,.72)", ON = "#ffd27a", SHADOW = "0 1px 2px #000, 0 0 5px rgba(0,0,0,.75)";
const chip = (on: boolean): React.CSSProperties => ({ width: 32, height: 32, display: "grid", placeItems: "center", borderRadius: 16, color: on ? "#1a1206" : INK, background: on ? ON : "rgba(12,14,24,.38)", border: `1px solid ${on ? ON : "rgba(255,255,255,.22)"}`, backdropFilter: "blur(3px)", padding: 0, cursor: "pointer", flex: "none" });
const line: React.CSSProperties = { display: "flex", alignItems: "center", gap: 6, color: INK, background: "rgba(12,14,24,.3)", border: "1px solid rgba(255,255,255,.14)", borderRadius: 12, padding: "2px 8px 2px 6px", height: 24, font: "600 11.5px Inter,system-ui,sans-serif", cursor: "pointer", textShadow: SHADOW };

/** The parts on the model in your hand, by their slot. */
function partsOf(kit: PlayKit): { id: string; kind: PartKind }[] {
  const out = new Map<string, PartKind>();
  kit.itemNow().root?.traverse((o) => { const s = slotOf(o.name); if (s && !out.has(groupOf(s.slot))) out.set(groupOf(s.slot), s.kind); });
  return [...out].map(([id, kind]) => ({ id, kind }));
}
const NAMES: Record<string, string> = { gun: "Gun", mag: "Magazine", rail: "Light", guard: "Laser", side: "Laser", muzzle: "Silencer", sight: "Sight", grip: "Grip", moves: "Moves", tries: "Try" };

function Knobs({ url, part, kind, done }: { url: string; part: string; kind: PartKind | "Gun" | "Lantern" | "Thing"; done: () => void }) {
  const all = useTune((s) => s.all), v: Values = partValues(url, part), base = partBase(url, part), list = settingsFor(kind, null, partWords(url, part));
  void all;
  const put = (id: string, n: number) => { setValue(url, part, id, n); done(); }, hex = `#${(v.tint ?? 0xb9bcc2).toString(16).padStart(6, "0")}`;
  const row = (id: string, label: string, min: number, max: number, step: number, value: number) => (
    <label key={id} style={{ display: "grid", gridTemplateColumns: "108px 1fr 38px", alignItems: "center", gap: 6, font: "500 11px Inter,system-ui,sans-serif", color: DIM, textShadow: SHADOW }}>
      <span data-hand-knob-label="" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>
      <input type="range" data-hand-knob={id} min={min} max={max} step={step} value={value} onChange={(e) => put(id, Number(e.target.value))} style={{ width: "100%", minWidth: 0, accentColor: ON, height: 14 }} />
      <span data-hand-knob-value="" style={{ color: INK, textAlign: "right", whiteSpace: "nowrap" }}>{Math.round(value * 100) / 100}</span>
    </label>);
  return (
    <>
      <div style={{ display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap" }}>
        {DESIGNS.map((d) => <button key={d.id} type="button" data-hand-design={d.id} title={d.label} aria-label={d.label} onClick={() => { dropValues(url, part, ["shine", "metal", "shade", "tint", "much"]); for (const [k, n] of Object.entries(d.values)) setValue(url, part, k, n); done(); }} style={{ width: 20, height: 20, borderRadius: 10, border: "1px solid rgba(255,255,255,.55)", background: d.show, padding: 0, cursor: "pointer" }} />)}
        <input type="color" data-hand-colour="" title="Any colour" aria-label="Any colour" value={hex} onChange={(e) => { const c = colourSet(e.target.value, v.much); setValue(url, part, "much", c.much); put("tint", c.tint); }} style={{ width: 24, height: 22, padding: 0, border: 0, background: "none", cursor: "pointer" }} />
        <button type="button" data-hand-reset="" title="All its own again" aria-label="All its own again" onClick={() => { resetPart(url, part); done(); }} style={{ ...chip(false), width: 22, height: 22, marginLeft: "auto" }}><RotateCcw style={{ width: 12, height: 12 }} /></button>
      </div>
      {kind === "Gun" && <div className="flex gap-1" role="group" aria-label="Materials">
        {TEXTURES.map((texture,i) => <Button key={texture.name} size="xs" className="flex-1 aria-pressed:border-accent"
          aria-label={texture.name} title={texture.name} aria-pressed={v.tex === i}
          style={{backgroundColor:"#"+texture.colour.toString(16).padStart(6,"0")}} onClick={()=>put("tex",i)}/>)}
      </div>}
      {v.tint !== undefined ? row("much", "Colour", 0.05, 1, 0.05, v.much ?? 1) : null}
      {list.map((s) => row(s.id, s.label, s.min, s.max, s.step, v[s.id] ?? base[s.id] ?? s.value))}
    </>
  );
}

/** 🎭 DOOMBEAM: the beam's feels (V goes to the next) and six live dials over the one that is on. */
/** 🎭 DOOMBEAM (brief 8): how to find Doom and use him, in the panel J opens with B. Folded: one line until opened. */
const HOW: [string, string][] = [
  ["Find him", "In any sandbox press Play, then open inventory with E and pick a Doom power. The 🧤 icon on the left, or B, opens this panel."],
  ["Fire", "Hold the left button: the beam. Aim at the ground (look down) and it splits it into a glowing ravine, deeper the longer you hold, loose blocks falling in."],
  ["Powers", "R goes to the next power: gauntlet, twin beams (a wider, deeper ravine), sphere and nova (hold, then let go)."],
  ["Feels", "V or the chips above: Rift, Plasma, Storm, Inferno, Classic (the old look). The sliders scale width, glow, light, ruin, speed and shake."],
  ["Suit", "Skins page, Doom: M or the Mask key takes the mask off and the whole suit goes back into it; again and it runs out over him from the mask."],
];
function DoomHow() {
  return (
    <details data-doom-how="" onToggle={(e) => { const d = e.currentTarget; if (d.open) requestAnimationFrame(() => d.scrollIntoView({ block: "nearest" })); }} style={{ font: "500 11px Inter,system-ui,sans-serif", color: DIM, textShadow: SHADOW, lineHeight: 1.35 }}>
      <summary style={{ cursor: "pointer", color: INK }}>How to find and use Doom</summary>
      {HOW.map(([k, v]) => <div key={k} style={{ marginTop: 3 }}><b style={{ color: ON }}>{k}</b> {v}</div>)}
    </details>
  );
}

/** 🎛 SANDGUN3 (J, 16 Dec, note 167: "why do i only have settings for the beam instead of the power im on?"): the power in hand by
 *  its own name; a sphere or a burst has no beam, so no beam width. */
const POWER_WORD: Record<string, string> = { gauntlet: "gauntlet beam", twin: "twin beam", sphere: "sphere", nova: "burst" };
const NO_BEAM = new Set(["sphere", "nova"]);
function FeelBody({ take = "" }: { take?: string }) {
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => onFeel(redraw), []);
  const f = feelNow(), d = dialsNow();
  return (
    <>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
        {FEELS.map((x) => <button key={x.id} type="button" data-doom-feel={x.id} aria-pressed={x.id === f.id} title={x.note} onClick={() => setFeel(x.id)} style={{ ...line, height: 24, ...(x.id === f.id ? { color: "#1a1206", background: ON, textShadow: "none" } : {}) }}><span aria-hidden>{x.emoji}</span>{x.name}</button>)}
      </div>
      <div style={{ font: "500 11px Inter,system-ui,sans-serif", color: DIM, textShadow: SHADOW, lineHeight: 1.35 }}>{f.note} <b style={{ color: ON }}>V</b> next feel.</div>
      {DIALS.filter((x) => !(x.id === "width" && NO_BEAM.has(take))).map((x) => (
        <label key={x.id} style={{ display: "grid", gridTemplateColumns: "92px 1fr 34px", alignItems: "center", gap: 6, font: "500 11px Inter,system-ui,sans-serif", color: DIM, textShadow: SHADOW }}>
          <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{x.label}</span>
          <input type="range" data-doom-dial={x.id} min={x.min} max={x.max} step={0.05} value={d[x.id]} onChange={(e) => setDial(x.id, Number(e.target.value))} style={{ width: "100%", minWidth: 0, accentColor: ON, height: 14 }} />
          <span style={{ color: INK, textAlign: "right" }}>{Math.round(d[x.id] * 100)}%</span>
        </label>))}
      <button type="button" data-doom-dials-reset="" onClick={() => resetDials()} style={{ ...line, height: 22, alignSelf: "flex-start" }}><RotateCcw style={{ width: 12, height: 12 }} />Dials as made</button>
      <DoomHow />
    </>
  );
}

/** 🔦 LABFIX (J, 16 Dec 2026: "why do i only have settings for the beam instead of the power im on?"): the power in hand's own
 * dials (the sphere's gather, size, flight and blast; the burst's width and throw; a beam's reach and speed). */
function PowerBody({ power }: { power: PowerId }) {
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => onPowerDials(redraw), []);
  const v = powerDials(power);
  return (
    <>
      {POWER_DIALS[power].map((x) => (
        <label key={x.id} style={{ display: "grid", gridTemplateColumns: "92px 1fr 38px", alignItems: "center", gap: 6, font: "500 11px Inter,system-ui,sans-serif", color: DIM, textShadow: SHADOW }}>
          <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{x.label}</span>
          <input type="range" data-power-dial={x.id} min={x.min} max={x.max} step={x.step} value={v[x.id]} onChange={(e) => setPowerDial(power, x.id, Number(e.target.value))} style={{ width: "100%", minWidth: 0, accentColor: ON, height: 14 }} />
          <span style={{ color: INK, textAlign: "right" }}>{Math.round(v[x.id]! * 10) / 10}{x.unit}</span>
        </label>))}
      <button type="button" data-power-dials-reset="" onClick={() => resetPowerDials(power)} style={{ ...line, height: 22, alignSelf: "flex-start" }}><RotateCcw style={{ width: 12, height: 12 }} />As made</button>
    </>
  );
}

/** 🎭 DOOMBEAM: the feel's name, big for a moment, when V changes it (the panel can be shut). */
function FeelToast() {
  const [at, setAt] = React.useState(0);
  React.useEffect(() => onFeel(() => setAt(performance.now())), []);
  React.useEffect(() => { if (!at) return; const t = window.setTimeout(() => setAt(0), 1500); return () => window.clearTimeout(t); }, [at]);
  if (!at) return null;
  const f = feelNow();
  return <div data-doom-feel-toast={f.id} style={{ position: "absolute", left: "50%", top: "62%", transform: "translate(-50%,-50%)", zIndex: 6, pointerEvents: "none", font: "800 22px Inter,system-ui,sans-serif", color: INK, textShadow: "0 0 12px rgba(40,255,120,.8), 0 2px 3px #000", letterSpacing: 0.5 }}>{f.emoji} {f.name}</div>;
}

export function HandPanel() {
  /* the sandbox hands over a new context at every redraw: kept in a ref, so the clock and the keys below are set up once */
  const ctx = useMobCtx((s) => s.c), here = React.useRef(ctx); here.current = ctx;
  const c = React.useMemo(() => ({ stage: () => here.current?.stage() ?? null }), []), { open, shape, tried, shown, pos } = useHand(), [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const seen = React.useRef({ shots: 0, uses: 0, walk: 0, name: "" }), drag = React.useRef<{ x: number; y: number } | null>(null), looked = React.useRef("");
  /* 🎭 DOOMBEAM (J's rule: no overlapping layouts): where the hotbar crosses the panel's column, the panel keeps to the side of
   * it with room: above it (the body shortened) when its icons fit there, else just below it. A dragged panel stays put. */
  const panel = React.useRef<HTMLDivElement>(null), [fitAt, setFitAt] = React.useState<{ top: number; room: number; at: number } | null>(null), fitRef = React.useRef(fitAt); fitRef.current = fitAt;
  React.useEffect(() => {
    const fit = () => {
      const me = panel.current, hbEl = document.querySelector<HTMLElement>("[data-play-hotbar]"), hb = hbEl?.getBoundingClientRect(), was = fitRef.current; if (!me || !hb || !hb.width || !hb.height) { if (was) setFitAt(null); return; }
      const r = me.getBoundingClientRect(), host = (me.offsetParent as HTMLElement | null)?.getBoundingClientRect() ?? new DOMRect(0, 0, innerWidth, innerHeight), anchor = Math.max(was ? was.at : r.top, host.top + (parseFloat(getComputedStyle(me).getPropertyValue("--sandrounds-bottom")) || 0)), icons = me.querySelector("[data-hand-icons]")?.getBoundingClientRect().height ?? 0, bodyEl = me.querySelector<HTMLElement>("[data-hand-body]"), natural = Math.max(icons, bodyEl ? Math.min(380, innerHeight * 0.52) : r.height);
      if (!(r.left < hb.right && r.right > hb.left && anchor < hb.bottom && anchor + natural > hb.top)) { if (was) setFitAt(null); return; }
      const foot = Math.min(host.bottom, ...["[data-model-board-foot]", "[data-model-board-markup]"].map((s) => document.querySelector(s)?.getBoundingClientRect()).filter((b): b is DOMRect => !!b && b.height > 0 && b.top > hb.bottom).map((b) => b.top)), above = hb.top - 8 - anchor, below = foot - 8 - (hb.bottom + 8);
      const next = above >= icons + 6 && above >= Math.min(150, below) ? { top: anchor - host.top, room: Math.max(80, Math.floor(above)), at: anchor } : { top: hb.bottom + 8 - host.top, room: Math.max(80, Math.floor(below)), at: anchor };
      if (!was || was.top !== next.top || was.room !== next.room) setFitAt(next);
    };
    fit(); const t = window.setInterval(fit, 400); window.addEventListener("resize", fit); return () => { window.clearInterval(t); window.removeEventListener("resize", fit); };
  }, []);
  const room = fitAt ? fitAt.room - (panel.current ? Math.max(0, (panel.current.querySelector("[data-hand-body]")?.getBoundingClientRect().top ?? 0) - panel.current.getBoundingClientRect().top) : 0) : null;
  const st = c.stage(), kit = st?.playKit() ?? null;
  const now = React.useCallback(() => c?.stage()?.playKit() ?? null, [c]);
  const draw = React.useCallback(() => { const s = c?.stage(); if (s) s.isDirty = true; redraw(); }, [c]);

  /* what is held wears its numbers (a gun puts on its own); what you try is crossed off */
  React.useEffect(() => {
    const t = window.setInterval(() => {
      const k = now(), s = c?.stage(); if (!k || !s) return;
      const i = k.itemNow(), h = k.state(), was = seen.current;
      if (!k.holdsGun() && i.root) { const v = JSON.stringify(partValues(i.url, "gun")), key = `${i.url}|${i.root.uuid}|${i.root.children[0]?.uuid ?? ""}|${v}`; if (looked.current !== key) { looked.current = key; for (const r of [i.root, ...(i.root.name === "play_lantern" ? s.chargeRig()?.itemRoots() ?? [] : [])]) applyLook(r, partValues(i.url, "gun")); s.isDirty = true; } }
      const g = h.gun, w = h.worn, uses = g ? g.shots : w ? w.uses : h.swings;
      if (was.name !== i.name) { seen.current = { name: i.name, shots: g?.shots ?? 0, uses, walk: h.walk }; /* 🎛 SANDGUN3 (note 167): the panel follows what is in hand */ if (useHand.getState().open) useHand.setState({ open: k.holdsPower() ? "feel" : "gun" }); redraw(); return; }
      const did = (id: string) => tick(i.name, id);
      if (g) { if (g.shots > was.shots) did("fire"); if (g.aim > 0.8) did("aim"); if (g.act === "reload" || g.act === "reload_empty" || g.act === "dry" || g.act === "inspect") did(g.act); } else { if (uses > was.uses) did("use"); if ((w?.aim ?? 0) > 0.8) did("raise"); }
      const dm = h.doom as { fired: number; cut: number; feel: string } | null; if (dm) { if (dm.fired > 0) did("beam"); if (dm.cut > 0) did("ravine"); if (dm.feel !== "rift") did("feel"); }
      if (h.walk > was.walk + 0.5) did("walk"); if (s.playHand()?.sprinting) did("sprint"); if (g?.outside || s.chargeRig()?.state().third.on) did("third"); if (h.frozen) did("freeze");
      seen.current = { name: i.name, shots: g?.shots ?? 0, uses, walk: h.walk };
      redraw();
    }, 180);
    return () => window.clearInterval(t);
  }, [c, now]);

  const show = React.useCallback((id: string | null) => {
    const s = c?.stage(); if (!s) return;
    if (id) s.flyer?.freeMouse(); else { const k = s.playKit(); if (k) k.lookOver = null; }
    useHand.setState({ open: id }); s.isDirty = true;
  }, [c]);
  /* B: the settings of what you hold, here every time; B again: back to it */
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code !== "KeyB" || e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement | null)?.tagName ?? "") && (e.target as HTMLInputElement).type !== "range") return;
      if (!now() || (e.target as HTMLElement | null)?.isContentEditable) return;
      e.preventDefault(); e.stopPropagation();
      const s0 = useHand.getState(); if (s0.shown && s0.open) { show(null); showHand(false); return; }
      showHand(true); show(now()?.holdsPower() ? "power" : "gun");
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [now, show]);
  React.useEffect(() => () => { const k = now(); if (k) k.lookOver = null; }, [now]);

  if (!st || !kit) return null;
  if (!shown) return <FeelToast />;
  const power = kit.holdsPower();
  const item = kit.itemNow(), kind = kit.hotbar.held.kind as HandKind, gun = kit.holdsGun(), parts = partsOf(kit), tries = triesFor(kind), did = tried[item.name] ?? [];
  const clips = gun ? kit.gun.info().clips.filter((x) => x !== "g_idle").map((x) => ({ id: x, ...moveOf(x) })) : heldMoves(kit), over = kit.lookOver;
  const play = (id: string) => { if (gun) kit.gun.playMove(id); else kit.worn.playMove(id); draw(); };
  const look = (v: { yaw: number; pitch: number; zoom: number } | null) => { kit.lookOver = v; draw(); };
  const pw: PowerId = isPower(kit.doom.power) ? kit.doom.power : "gauntlet";
  const canLook = gun || kit.holdsWorn(), take = (kit.hotbar.held as { take?: string }).take ?? "", cats = power ? [{ id: "power", icon: "power", label: take === "air" ? "Twin air-beam" : take === "lift" ? "Mountain lift" : POWER_NAMES[pw] }, { id: "feel", icon: "feel", label: POWER_WORD[take] ? `Feel of the ${POWER_WORD[take]}` : feelLabel(pw) }, { id: "tries", icon: "tries", label: "Try" }] : [{ id: "gun", icon: gun ? "gun" : kind, label: gun ? "Gun" : item.name }, ...(gun && !parts.some((p) => p.id === "mag") ? [{ id: "mag", icon: "mag", label: "Magazine" }] : []), ...parts.map((p) => ({ id: p.id, icon: p.id, label: NAMES[p.id] ?? p.kind })), ...(clips.length ? [{ id: "moves", icon: "moves", label: "Moves" }] : []), { id: "tries", icon: "tries", label: "Try" }];
  const cat = open ? cats.find((x) => x.id === open) ?? cats[0]! : null, off = cat ? partOff(item.url).includes(cat.id) : false, real = parts.find((p) => p.id === cat?.id);
  const partKind = real?.kind ?? (cat?.id === "mag" ? null : gun ? "Gun" : kind === "lantern" ? "Lantern" : "Thing");
  /* the grip: drag the panel anywhere in the view (double click: back where it was) */
  const grip = <button type="button" data-hand-grip="" title="Drag me anywhere · double click: back to my place" aria-label="Move this panel" onDoubleClick={() => keepPos(null)}
    onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); const box = (e.currentTarget.closest("[data-hand-panel]") as HTMLElement).getBoundingClientRect(), host = (e.currentTarget.closest("[data-hand-panel]") as HTMLElement).offsetParent?.getBoundingClientRect(); drag.current = { x: e.clientX - box.left + (host?.left ?? 0), y: e.clientY - box.top + (host?.top ?? 0) }; }}
    onPointerMove={(e) => { const d = drag.current; if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return; keepPos({ x: Math.max(0, e.clientX - d.x), y: Math.max(0, e.clientY - d.y) }); }}
    onPointerUp={(e) => { drag.current = null; e.currentTarget.releasePointerCapture(e.pointerId); }} style={{ ...chip(false), cursor: "grab", touchAction: "none" }}><GripHorizontal style={{ width: 15, height: 15 }} /></button>;
  const mine = cat ? clips.filter((x) => x.part === cat.id) : [];
  const moveRow = (list: typeof clips) => <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>{list.map((m) => <button key={m.id} type="button" data-hand-move={m.id} title={m.label} onClick={() => play(m.id)} style={line}><IconFor icon={m.icon} size={13} />{m.label}</button>)}</div>;
  const wide = shape === "strip", checklist = (
    <div data-hand-tries="" style={{ display: "flex", flexDirection: wide ? "row" : "column", flexWrap: "wrap", gap: 3, alignItems: wide ? "center" : "flex-end" }}>
      {tries.map((t) => { const ok = did.includes(t.id); return (
        <button key={t.id} type="button" data-hand-try={t.id} data-tried={ok ? "1" : "0"} title={`${t.label}: ${t.key}`} onClick={() => show(cats.some((x) => x.id === t.part) ? t.part : "gun")} style={{ ...line, background: "none", border: 0, height: 20, opacity: ok ? 0.45 : 1, transition: "opacity .6s" }}>
          <span style={{ textDecoration: ok ? "line-through" : "none" }}>{t.label}</span><span style={{ color: ON, fontSize: 10, minWidth: 24, textAlign: "center", border: "1px solid rgba(255,210,122,.4)", borderRadius: 4 }}>{t.key}</span>{ok ? <Check style={{ width: 13, height: 13, color: "#7dffb0" }} /> : <IconFor icon={t.icon} size={13} />}
        </button>); })}
    </div>);
  return (
    <>
      {over ? <div data-hand-over="" onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; }}
        onPointerMove={(e) => { const d = drag.current; if (!d) return; look({ ...over, yaw: over.yaw + (e.clientX - d.x) * 0.5, pitch: Math.max(-89, Math.min(89, over.pitch + (e.clientY - d.y) * 0.5)) }); drag.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={() => { drag.current = null; }} onWheel={(e) => { e.stopPropagation(); look({ ...over, zoom: Math.max(0.6, Math.min(3, over.zoom * Math.exp(-e.deltaY * 0.001))) }); }}
        style={{ position: "absolute", inset: 0, zIndex: 3, cursor: "grab", touchAction: "none" }} /> : null}
      <FeelToast />
      <div ref={panel} data-hand-panel={shape} data-hand-open={cat?.id ?? ""} data-hand-item={item.name} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}
        style={{ position: "absolute", zIndex: 5, ...(pos ? { left: pos.x, top: pos.y } : { right: "calc(var(--pane-right, 0px) + var(--lab-w, 0px) + var(--rate-w, 0px) + 12px)", top: fitAt ? fitAt.top : "max(52px, var(--sandrounds-bottom, 0px), calc(var(--rounds-foot, 8px) + 34px))", maxHeight: fitAt ? fitAt.room : undefined }), display: "flex", flexDirection: wide ? "column" : "row-reverse", alignItems: "flex-end", gap: 8, maxWidth: "46%", fontFamily: "Inter,system-ui,sans-serif", color: INK, userSelect: "none" }}>
        <div data-hand-icons="" style={{ display: "flex", flexDirection: wide ? "row" : "column", gap: 6, alignSelf: "flex-start", marginLeft: wide ? "auto" : 0 }}>
          {grip}
          {cats.map((x, i) => <button key={x.id} type="button" data-hand-cat={x.id} title={x.label} aria-label={x.label} aria-pressed={cat?.id === x.id} onClick={() => show(cat?.id === x.id ? null : x.id)} style={{ ...chip(cat?.id === x.id), ...(shape === "arc" ? { transform: `translateX(${-Math.round(26 * Math.sin((Math.PI * (i + 0.5)) / cats.length))}px)` } : {}) }}><IconFor icon={x.icon} /></button>)}
          {canLook ? <button type="button" data-hand-look="" title={over ? "Put it back in your hand" : "Look it over: drag it round"} aria-label={over ? "Put it back in your hand" : "Look it over"} aria-pressed={!!over} onClick={() => { if (over) look(null); else { if (!cat) show("gun"); look({ yaw: 0, pitch: 0, zoom: 1 }); } }} style={chip(!!over)}>{over ? <Undo2 style={{ width: 15, height: 15 }} /> : <Eye style={{ width: 15, height: 15 }} />}</button> : null}
          <button type="button" data-hand-close="" title="Shut (B, or its icon at the top left)" aria-label="Shut (B)" onClick={() => { show(null); showHand(false); st.flyer?.takeMouse(); }} style={chip(false)}><X style={{ width: 15, height: 15 }} /></button>
        </div>
        {!cat ? <div style={{ marginRight: shape === "arc" ? 26 : 0 }}><div style={{ ...line, background: "none", border: 0, justifyContent: "flex-end" }}><MousePointerClick style={{ width: 12, height: 12 }} />B settings</div>{checklist}</div> : (
          <div data-hand-body="" style={{ width: 226, maxHeight: room ? `min(52vh, 380px, ${room}px)` : "min(52vh, 380px)", overflowY: "auto", overflowX: "hidden", display: "flex", flexDirection: "column", gap: 7, padding: 9, marginRight: shape === "arc" ? 26 : 0, borderRadius: 14, background: "rgba(10,12,22,.34)", border: "1px solid rgba(255,255,255,.12)", backdropFilter: "blur(2px)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, font: "700 12.5px Inter,system-ui,sans-serif", textShadow: SHADOW }}><IconFor icon={cat.icon} size={14} />{cat.label}
              {real ? <button type="button" data-hand-off="" aria-pressed={!off} title={off ? "Put it on" : "Take it off"} aria-label={off ? "Put it on" : "Take it off"} onClick={() => { setOff(item.url, cat.id, !off); draw(); }} style={{ ...chip(!off), width: 24, height: 24, marginLeft: "auto" }}><Power style={{ width: 12, height: 12 }} /></button> : null}
              {cat.id === "tries" && did.length ? <button type="button" data-hand-again="" title="All of them again" aria-label="All of them again" onClick={() => untick(item.name)} style={{ ...chip(false), width: 24, height: 24, marginLeft: "auto" }}><RotateCcw style={{ width: 12, height: 12 }} /></button> : null}</div>
            {cat.id === "power" && power ? <><DoomBeamLabBody kit={kit} />{take !== "air" && take !== "lift" ? <PowerBody power={pw} /> : null}</> : cat.id === "feel" ? <FeelBody take={take} /> : cat.id === "tries" ? <>{checklist}<div style={{ display: "flex", gap: 4 }}>{(["rail", "arc", "strip"] as Shape[]).map((x) => <button key={x} type="button" data-hand-shape={x} aria-pressed={shape === x} title={`This panel as ${x === "arc" ? "an arc" : `a ${x}`}`} onClick={() => setShape(x)} style={{ ...line, height: 20, fontSize: 10.5, ...(shape === x ? { color: "#1a1206", background: ON, textShadow: "none" } : {}) }}>{x[0]!.toUpperCase() + x.slice(1)}</button>)}</div></> : cat.id === "moves" ? moveRow(clips) : (
              <>
                {canLook ? <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>{viewsFor(cat.id).map((v) => <button key={v.id} type="button" data-hand-view={v.id} onClick={() => look({ yaw: v.yaw, pitch: v.pitch, zoom: v.zoom })} style={{ ...line, height: 20, fontSize: 10.5 }}>{v.label}</button>)}</div> : null}
                {mine.length && cat.id !== "gun" ? moveRow(mine) : null}
                {partKind ? <Knobs url={item.url} part={cat.id} kind={partKind} done={draw} /> : <Knobs url={item.url} part="gun" kind="Gun" done={draw} />}
              </>)}
          </div>)}
      </div>
    </>
  );
}
/* tests, and the round's pictures */
if (typeof window !== "undefined") (window as unknown as { __hand?: unknown }).__hand = { setShape, state: () => useHand.getState() };


export function GunFinish({ kit }: { kit?: PlayKit | null }) {
  const [, draw] = React.useReducer(n => n + 1, 0);
  const [part, select] = React.useState("gun");
  React.useEffect(() => () => { if (kit) kit.lookOver = null; }, [kit]);
  if (!kit) return null;
  const { url } = kit.itemNow();
  const parts = partsOf(kit), active = parts.find(p=>p.id===part);
  return <div className="flex flex-col gap-2">
    <div className="flex flex-wrap items-center gap-1">
      <HandToggle />
      {viewsFor(part).map(v => <Button key={v.id} size="xs" variant="ghost"
        onClick={() => { kit.lookOver = { yaw: v.yaw, pitch: v.pitch, zoom: v.zoom }; draw(); }}>{v.label}</Button>)}
      <Button size="xs" onClick={() => { kit.lookOver = null; draw(); }}>In hand</Button>
    </div>
    {!!parts.length && <div className="flex flex-wrap gap-1">
      <Button size="xs" aria-pressed={!active} onClick={()=>select("gun")}>Gun</Button>
      {parts.map(p=><Button key={p.id} size="xs" aria-pressed={p===active} onClick={()=>select(p.id)}>{NAMES[p.id]??p.kind}</Button>)}
      {active && <Button size="xs" onClick={()=>{setOff(url,part,!partOff(url).includes(part));draw();}}>
        {partOff(url).includes(part)?"Attach":"Detach"}</Button>}
    </div>}
    <AttachmentRoundTuning url={url} onChanged={draw} />
    <Knobs url={url} part={active?.id??"gun"} kind={active?.kind??"Gun"} done={draw} />
    <div className="flex flex-wrap gap-1">
      {kit.gun.info().clips.filter(id=>id!=="g_idle").map(id=>
        <Button size="xs" variant="ghost" key={id} onClick={()=>kit.gun.playMove(id)}>{id.replace(/^g_/,"")}</Button>)}
    </div>
  </div>;
}

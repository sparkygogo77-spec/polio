"use client";
/**
 * 🔫 GUNHAND (J, 13 Dec 2026: "i need the settings for whatever im using to come back up"; "try to make it transparent and everything
 * floating and proper icons … and the animations seperate from the physical attachments … WITHIN the attachment categories";
 * "give me the controls and a check near them as alist but it doesnt go away it just fades and is crossed and checked off"):
 * what is in your hand, at the right of the view. B brings it back, always here, for guns, rings, lanterns and the rest. Every
 * change is on the thing in your hand. Three shapes (rail, arc, strip): round gunhand-panel-1.
 */
import * as React from "react";
import { ArrowDownToLine, Aperture, Check, Crosshair, Eye, Flashlight, Flame, Footprints, Glasses, Grip, Hand, ListChecks, MousePointerClick, Pause, Play, Power, RectangleVertical, RefreshCcw, RotateCcw, RotateCw, ScanEye, Snowflake, Spline, Target, Undo2, UserRound, VolumeX, Wind, X, Zap, Clapperboard, CircleOff } from "lucide-react";
import { create } from "zustand";
import { useMobCtx } from "../hub/mob/mobCtx";
import { groupOf, settingsFor, slotOf, type PartKind, type Values } from "../models/anvil/forgeRules";
import { applyLook } from "../models/anvil/partLook";
import { dropValues, partBase, partOff, partValues, partWords, resetPart, setOff, setValue, useTune } from "../models/anvil/tune";
import { moves as heldMoves } from "./handMoves";
import { colourSet, DESIGNS, moveOf, triesFor, viewsFor, type HandKind } from "./handRules";
import type { PlayKit } from "./kit";

type Icon = React.ComponentType<{ style?: React.CSSProperties }>;
export const HAND_ICONS: Record<string, Icon> = {
  fire: Flame, fire_last: Zap, burst: Wind, dry: CircleOff, empty: ArrowDownToLine, reload: RefreshCcw, reload_empty: RotateCw, inspect: ScanEye, idle: Pause, aim: Crosshair, walk: Footprints, run: Wind, third: UserRound, freeze: Snowflake, light: Flashlight, play: Play,
  gun: Target, mag: RectangleVertical, sight: Glasses, muzzle: VolumeX, rail: Flashlight, guard: Spline, side: Spline, grip: Grip, lantern: Flashlight, ring: Aperture, glove: Hand, thing: Hand, hand: Hand, block: Hand, moves: Clapperboard, tries: ListChecks,
};
export const IconFor = ({ icon, size = 15 }: { icon: string; size?: number }) => { const I = HAND_ICONS[icon] ?? Play; return <I style={{ width: size, height: size }} />; };
export type Shape = "rail" | "arc" | "strip";
const KEY = "polio.hand.tried.v1", SHAPE = "polio.hand.shape.v1";
const kept = <T,>(k: string, d: T): T => { try { return (JSON.parse(localStorage.getItem(k) ?? "null") as T) ?? d; } catch { return d; } };
export const useHand = create<{ open: string | null; shape: Shape; tried: Record<string, string[]> }>(() => ({ open: null, shape: typeof window === "undefined" ? "rail" : kept<Shape>(SHAPE, "rail"), tried: typeof window === "undefined" ? {} : kept(KEY, {}) }));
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
    <label key={id} style={{ display: "grid", gridTemplateColumns: "78px 1fr 34px", alignItems: "center", gap: 6, font: "500 11px Inter,system-ui,sans-serif", color: DIM, textShadow: SHADOW }}>
      <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span>
      <input type="range" data-hand-knob={id} min={min} max={max} step={step} value={value} onChange={(e) => put(id, Number(e.target.value))} style={{ width: "100%", minWidth: 0, accentColor: ON, height: 14 }} />
      <span style={{ color: INK, textAlign: "right" }}>{Math.round(value * 100) / 100}</span>
    </label>);
  return (
    <>
      <div style={{ display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap" }}>
        {DESIGNS.map((d) => <button key={d.id} type="button" data-hand-design={d.id} title={d.label} aria-label={d.label} onClick={() => { dropValues(url, part, ["shine", "metal", "shade", "tint", "much"]); for (const [k, n] of Object.entries(d.values)) setValue(url, part, k, n); done(); }} style={{ width: 20, height: 20, borderRadius: 10, border: "1px solid rgba(255,255,255,.55)", background: d.show, padding: 0, cursor: "pointer" }} />)}
        <input type="color" data-hand-colour="" title="Any colour" aria-label="Any colour" value={hex} onChange={(e) => { const c = colourSet(e.target.value, v.much); setValue(url, part, "much", c.much); put("tint", c.tint); }} style={{ width: 24, height: 22, padding: 0, border: 0, background: "none", cursor: "pointer" }} />
        <button type="button" data-hand-reset="" title="All its own again" aria-label="All its own again" onClick={() => { resetPart(url, part); done(); }} style={{ ...chip(false), width: 22, height: 22, marginLeft: "auto" }}><RotateCcw style={{ width: 12, height: 12 }} /></button>
      </div>
      {v.tint !== undefined ? row("much", "Colour", 0.05, 1, 0.05, v.much ?? 1) : null}
      {list.map((s) => row(s.id, s.label, s.min, s.max, s.step, v[s.id] ?? base[s.id] ?? s.value))}
    </>
  );
}

export function HandPanel() {
  /* the sandbox hands over a new context at every redraw: kept in a ref, so the clock and the keys below are set up once */
  const ctx = useMobCtx((s) => s.c), here = React.useRef(ctx); here.current = ctx;
  const c = React.useMemo(() => ({ stage: () => here.current?.stage() ?? null }), []), { open, shape, tried } = useHand(), [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const seen = React.useRef({ shots: 0, uses: 0, walk: 0, name: "" }), drag = React.useRef<{ x: number; y: number } | null>(null), looked = React.useRef("");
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
      if (was.name !== i.name) { seen.current = { name: i.name, shots: g?.shots ?? 0, uses, walk: h.walk }; redraw(); return; }
      const did = (id: string) => tick(i.name, id);
      if (g) { if (g.shots > was.shots) did("fire"); if (g.aim > 0.8) did("aim"); if (g.act === "reload" || g.act === "reload_empty" || g.act === "dry" || g.act === "inspect") did(g.act); } else { if (uses > was.uses) did("use"); if ((w?.aim ?? 0) > 0.8) did("raise"); }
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
      e.preventDefault(); e.stopPropagation(); show(useHand.getState().open ? null : "gun");
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [now, show]);
  React.useEffect(() => () => { const k = now(); if (k) k.lookOver = null; }, [now]);

  if (!st || !kit) return null;
  const item = kit.itemNow(), kind = kit.hotbar.held.kind as HandKind, gun = kit.holdsGun(), parts = partsOf(kit), tries = triesFor(kind), did = tried[item.name] ?? [];
  const clips = gun ? kit.gun.info().clips.filter((x) => x !== "g_idle").map((x) => ({ id: x, ...moveOf(x) })) : heldMoves(kit), over = kit.lookOver;
  const play = (id: string) => { if (gun) kit.gun.playMove(id); else kit.worn.playMove(id); draw(); };
  const look = (v: { yaw: number; pitch: number; zoom: number } | null) => { kit.lookOver = v; draw(); };
  const canLook = gun || kit.holdsWorn(), cats = [{ id: "gun", icon: gun ? "gun" : kind, label: gun ? "Gun" : item.name }, ...(gun && !parts.some((p) => p.id === "mag") ? [{ id: "mag", icon: "mag", label: "Magazine" }] : []), ...parts.map((p) => ({ id: p.id, icon: p.id, label: NAMES[p.id] ?? p.kind })), ...(clips.length ? [{ id: "moves", icon: "moves", label: "Moves" }] : []), { id: "tries", icon: "tries", label: "Try" }];
  const cat = open ? cats.find((x) => x.id === open) ?? cats[0]! : null, off = cat ? partOff(item.url).includes(cat.id) : false, real = parts.find((p) => p.id === cat?.id);
  const partKind = real?.kind ?? (cat?.id === "mag" ? null : gun ? "Gun" : kind === "lantern" ? "Lantern" : "Thing");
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
      <div data-hand-panel={shape} data-hand-open={cat?.id ?? ""} data-hand-item={item.name} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}
        style={{ position: "absolute", zIndex: 5, right: "calc(var(--pane-right, 0px) + var(--lab-w, 0px) + 12px)", top: "max(52px, calc(var(--rounds-foot, 8px) + 34px))", display: "flex", flexDirection: wide ? "column" : "row-reverse", alignItems: "flex-end", gap: 8, maxWidth: "46%", fontFamily: "Inter,system-ui,sans-serif", color: INK, userSelect: "none" }}>
        <div data-hand-icons="" style={{ display: "flex", flexDirection: wide ? "row" : "column", gap: 6, alignSelf: "flex-start", marginLeft: wide ? "auto" : 0 }}>
          {cats.map((x, i) => <button key={x.id} type="button" data-hand-cat={x.id} title={x.label} aria-label={x.label} aria-pressed={cat?.id === x.id} onClick={() => show(cat?.id === x.id ? null : x.id)} style={{ ...chip(cat?.id === x.id), ...(shape === "arc" ? { transform: `translateX(${-Math.round(26 * Math.sin((Math.PI * (i + 0.5)) / cats.length))}px)` } : {}) }}><IconFor icon={x.icon} /></button>)}
          {canLook ? <button type="button" data-hand-look="" title={over ? "Put it back in your hand" : "Look it over: drag it round"} aria-label={over ? "Put it back in your hand" : "Look it over"} aria-pressed={!!over} onClick={() => { if (over) look(null); else { if (!cat) show("gun"); look({ yaw: 0, pitch: 0, zoom: 1 }); } }} style={chip(!!over)}>{over ? <Undo2 style={{ width: 15, height: 15 }} /> : <Eye style={{ width: 15, height: 15 }} />}</button> : null}
          {cat ? <button type="button" data-hand-close="" title="Away (B)" aria-label="Away (B)" onClick={() => { show(null); st.flyer?.takeMouse(); }} style={chip(false)}><X style={{ width: 15, height: 15 }} /></button> : null}
        </div>
        {!cat ? <div style={{ marginRight: shape === "arc" ? 26 : 0 }}><div style={{ ...line, background: "none", border: 0, justifyContent: "flex-end" }}><MousePointerClick style={{ width: 12, height: 12 }} />B settings</div>{checklist}</div> : (
          <div data-hand-body="" style={{ width: 226, maxHeight: "min(52vh, 380px)", overflowY: "auto", overflowX: "hidden", display: "flex", flexDirection: "column", gap: 7, padding: 9, marginRight: shape === "arc" ? 26 : 0, borderRadius: 14, background: "rgba(10,12,22,.34)", border: "1px solid rgba(255,255,255,.12)", backdropFilter: "blur(2px)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, font: "700 12.5px Inter,system-ui,sans-serif", textShadow: SHADOW }}><IconFor icon={cat.icon} size={14} />{cat.label}
              {real ? <button type="button" data-hand-off="" aria-pressed={!off} title={off ? "Put it on" : "Take it off"} aria-label={off ? "Put it on" : "Take it off"} onClick={() => { setOff(item.url, cat.id, !off); draw(); }} style={{ ...chip(!off), width: 24, height: 24, marginLeft: "auto" }}><Power style={{ width: 12, height: 12 }} /></button> : null}
              {cat.id === "tries" && did.length ? <button type="button" data-hand-again="" title="All of them again" aria-label="All of them again" onClick={() => untick(item.name)} style={{ ...chip(false), width: 24, height: 24, marginLeft: "auto" }}><RotateCcw style={{ width: 12, height: 12 }} /></button> : null}</div>
            {cat.id === "tries" ? <>{checklist}<div style={{ display: "flex", gap: 4 }}>{(["rail", "arc", "strip"] as Shape[]).map((x) => <button key={x} type="button" data-hand-shape={x} aria-pressed={shape === x} title={`This panel as ${x === "arc" ? "an arc" : `a ${x}`}`} onClick={() => setShape(x)} style={{ ...line, height: 20, fontSize: 10.5, ...(shape === x ? { color: "#1a1206", background: ON, textShadow: "none" } : {}) }}>{x[0]!.toUpperCase() + x.slice(1)}</button>)}</div></> : cat.id === "moves" ? moveRow(clips) : (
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

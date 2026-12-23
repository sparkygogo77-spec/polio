"use client";
/**
 * 🎡 WHEELBACK (J, 12 Dec 2026: "the right click wheel in the sandbox, for a regular loadout"; on the Charge panel: "why is the
 * menu doing this on the right"): the sandbox's right click is the quadrant wheel, about the thing under the pointer. Its
 * crosshair quarter puts that thing in the prompt; Held is what is in his hand: the lantern's settings as slices he scrolls
 * or drags, so no panel has to stand over the view.
 */
import * as React from "react";
import { Slider } from "@/core/ui";
import { createPortal } from "react-dom";
import { AppWindow, ArrowLeftRight, Layers, Volume2, Zap, ArrowUpDown, Axis3d, Bug, CircleHelp, Clock, Crosshair, Dna, Eye, EyeOff, Flag, Gauge, Hand, Hourglass, Lamp, LampDesk, LogOut, MessageSquarePlus, MousePointerClick, Network, Palette, PanelRight, Pin, RotateCcw, Ruler, Sparkles, SunMedium, Target, Timer, Video, Vibrate, type LucideIcon } from "lucide-react";
import { SmallWheel, rangeDial, type WheelKey } from "@/features/studio/radial/SmallWheel";
import { MODELS, TAKES } from "@/features/play/chargeRig";
import { RANGES, chargeSettings, gameValues, onCharge, setCharge, times } from "@/features/play/charge";
import { IFACES, type Iface } from "./interfaces";
import { settingsFor } from "@/features/models/anvil/forgeRules";
import { partValues, resetPart, setValue, useTune } from "@/features/models/anvil/tune";
import { gunInHand, onGunInHand } from "@/features/play/inHand";

type Num = keyof typeof RANGES;
const IFACE_ICON: Record<string, LucideIcon> = { mob: Dna, questions: CircleHelp, bull: Bug, animmap: Network };

/** 🎛 SANDGUN2: the gun's own numbers (the anvil's, kept per model file), one slice each, scrolled or dragged; As made puts them back. */
const GUN_ICON: Record<string, LucideIcon> = { damage: Target, rounds: Layers, reload: RotateCcw, rate: Gauge, kick: Zap, volume: Volume2 };
export function gunKeys(url: string): WheelKey {
  const v = partValues(url, "gun"), list = settingsFor("Gun").filter((s) => GUN_ICON[s.id]);
  const say = (x: number, unit: string) => `${Math.round(x * 100) / 100}${unit === "×" ? "×" : ""}`;
  return { id: "held-gun", label: "Gun", icon: Crosshair, title: "This gun's own numbers, as on the anvil", keys: [
    ...list.map((s): WheelKey => { const now = v[s.id] ?? s.value; return { id: `held-gun-${s.id}`, label: s.label, icon: GUN_ICON[s.id]!, dial: rangeDial(now, [s.min, s.max], s.step, (x) => setValue(url, "gun", s.id, x), say(now, s.unit)) }; }),
    { id: "held-gun-reset", label: "As made", icon: RotateCcw, stay: true, title: "Its own numbers again", act: () => resetPart(url, "gun") },
  ] };
}

/** What is in his hand: the gun's numbers when a gun is, and the lantern's, by the same saved numbers as the Charge panel. */
export function heldKeys(): WheelKey[] {
  const s = chargeSettings(), take = TAKES.find((t) => t.id === s.take) ?? TAKES[0]!, t = times(take, s);
  const num = (id: Num, label: string, icon: LucideIcon, value: number, digits = 2, unit = ""): WheelKey => ({
    id: `held-${id}`, label, icon, dial: rangeDial(value, RANGES[id], RANGES[id][1] - RANGES[id][0] > 20 ? 1 : 0.01, (v) => setCharge({ [id]: v }), `${value.toFixed(digits)}${unit}`),
  });
  const cycle = <T extends { id: string }>(list: readonly T[], now: string, by: number) => list[(Math.max(0, list.findIndex((x) => x.id === now)) + by + list.length) % list.length]!.id;
  const nextTake = (by: 1 | -1) => setCharge({ take: cycle(TAKES, s.take, by), charge: null, hold: null, release: null });
  const nextModel = (by: 1 | -1) => setCharge({ model: cycle(MODELS, s.model, by) });
  const gun = gunInHand();
  return [
    ...(gun ? [gunKeys(gun)] : []),
    { id: "held-light", label: "Light", icon: SunMedium, keys: [
      num("glow", "Glow", SunMedium, s.glow, 2, "×"),
      { id: "held-colour", label: "Colour", icon: Palette, swatch: s.colour, panel: () => <input type="color" data-held-colour="" aria-label="The light's colour" value={s.colour} onChange={(e) => setCharge({ colour: e.target.value })} style={{ width: "100%", height: 46, background: "transparent", border: 0, cursor: "pointer" }} /> },
      num("reach", "Reach", Ruler, s.reach, 0), num("motes", "Motes", Sparkles, s.motes),
    ] },
    { id: "held-time", label: "Timing", icon: Timer, keys: [num("charge", "Charge", Hourglass, t.charge, 1, "s"), num("hold", "Hold", Clock, t.hold, 1, "s"), num("release", "Release", Timer, t.release, 1, "s"), num("speed", "Speed", Gauge, s.speed, 2, "×")] },
    { id: "held-arm", label: "Arm", icon: Hand, keys: [num("shake", "Shake", Vibrate, s.shake, 2, "×"), num("raise", "Raise", ArrowUpDown, s.raise), num("gripX", "Grip across", ArrowLeftRight, s.gripX), num("gripY", "Grip up", ArrowUpDown, s.gripY), num("gripZ", "Grip deep", Axis3d, s.gripZ), num("turn", "Turn", RotateCcw, s.turn, 0, "°")] },
    { id: "held-view", label: "View", icon: Video, keys: [
      { id: "held-eye", label: "From", icon: Eye, stay: true, act: () => setCharge({ view: s.view === "fp" ? "shoulder" : "fp" }), dial: { word: s.view === "fp" ? "your eyes" : s.view === "front" ? "front" : "shoulder", turn: () => setCharge({ view: s.view === "fp" ? "shoulder" : "fp" }) } },
      num("dist", "Distance", Ruler, s.dist, 1), num("side", "Side", ArrowLeftRight, s.side),
    ] },
    { id: "held-model", label: "Lantern", icon: Lamp, stay: true, act: () => nextModel(1), dial: { word: MODELS.find((m) => m.id === s.model)?.label ?? s.model, turn: nextModel } },
    { id: "held-take", label: "Take", icon: LampDesk, stay: true, act: () => nextTake(1), dial: { word: take.label, turn: nextTake } },
    { id: "held-game", label: "As in game", icon: RotateCcw, stay: true, act: gameValues },
  ];
}

export interface SandWheelProps {
  opacity: number; setOpacity: (value: number) => void;
  at: { x: number; y: number };
  kind: string; what: string; title: string;
  head: React.ReactNode;
  /** One thing smaller (-1) or bigger (1). */ step: (by: number) => void;
  onClose: () => void;
  act: {
    select?: () => void; colour?: () => React.ReactNode; mention?: () => void; pick: () => void; place: () => void; open: (f: Iface) => void;
    look?: () => void; panel?: () => void; cloak?: { on: boolean; run: () => void }; out?: () => void; send?: { who: string; run: () => void };
  };
}

export function SandWheel({ opacity, setOpacity, at, kind, what, title, head, step, onClose, act }: SandWheelProps) {
  const [, tick] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => onCharge(tick), []);
  React.useEffect(() => onGunInHand(tick), []);
  React.useEffect(() => useTune.subscribe((a, b) => { if (a.all !== b.all) tick(); }), []);
  const creature: WheelKey[] = [
    ...(act.look ? [{ id: "look", label: "Look at it", icon: Eye, act: act.look }] : []),
    ...(act.panel ? [{ id: "panel", label: "Its panel", icon: PanelRight, act: act.panel }] : []),
    ...(act.cloak ? [{ id: "cloak", label: act.cloak.on ? "Come back" : "Cloak", icon: act.cloak.on ? Eye : EyeOff, title: act.cloak.on ? "Come back into view" : "Invisible, from the feet up", act: act.cloak.run }] : []),
    ...(act.out ? [{ id: "out", label: "Take out", icon: LogOut, title: "Take it out of the sandbox", act: act.out }] : []),
  ];
  const keys: WheelKey[] = [
    ...(act.select ? [{ id: "select", label: "Select", icon: Target, title: "Light it and keep it lit; a creature's panel turns to it", act: act.select }] : []),
    ...(act.colour ? [{ id: "colour", label: "Recolour", icon: Palette, panel: act.colour }] : []),
    ...(creature.length ? [{ id: "creature", label: "Creature", icon: Bug, keys: creature }] : []),
    { id: "selection-settings", label: "Settings", icon: Gauge, inner: true, panel: () => (
      <div className="w-full space-y-1 text-plain">
        Selection Opacity
        <Slider aria-label="Selection Opacity" min={0.15} max={1} step={0.01} value={[opacity]}
          readout={v => Math.round(v * 100) + "%"} onValueChange={([v]) => { if (v != null) setOpacity(v); }} />
      </div>
    ) },
    { id: "held", label: "Held", icon: Lamp, title: "What is in your hand: its light, timing, arm and view", keys: heldKeys() },
    { id: "open", label: "Open", icon: AppWindow, title: "Open an interface over the sandbox", inner: !!creature.length, keys: IFACES.map((f) => ({ id: `open-${f.id}`, label: f.name, title: f.builder, icon: IFACE_ICON[f.id] ?? AppWindow, act: () => act.open(f) })) },
    { id: "place", label: "Place a button here", icon: Pin, inner: true, act: act.place },
    ...(act.send ? [{ id: "send", label: `Send ${act.send.who} here`, icon: Flag, inner: true, act: act.send.run }] : []),
    { id: "prompt", label: "To prompt", icon: Crosshair, whole: true, keys: [
      ...(act.mention ? [{ id: "mention", label: "Mention it", icon: MessageSquarePlus, title: "A chip in the sandbox prompt naming it, where it is and the view you saw it from", act: act.mention }] : []),
      { id: "pick", label: "Pick another", icon: MousePointerClick, title: "The pointer lights what it is on (wheel: bigger or smaller); a click makes the chip", act: act.pick },
    ] },
  ];
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return createPortal(
    <div style={{ display: "contents" }} onPointerDown={e => {
      e.stopPropagation();
      // Dismiss on the first press, before the stage can take the pointer.
      // Nested wheels still use SmallWheel's Back action.
      if (e.button === 0 && (e.target as Element).closest('[data-small-wheel=""] [data-small-wheel-middle]')) {
        e.preventDefault();
        onClose();
      }
    }} onPointerUp={stop} onClick={stop} onKeyDown={stop} onWheel={(e) => { e.stopPropagation(); if ((e.target as Element).closest("[data-sandui-menu-head]")) step(e.deltaY > 0 ? 1 : -1); }}>
      <SmallWheel data-sandui-menu={kind} data-sandui-what={what} at={at} keys={keys} title={title} head={head} onClose={onClose} />
    </div>,
    document.fullscreenElement ?? document.body,
  );
}

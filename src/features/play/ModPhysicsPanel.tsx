"use client";

import { rateCornerFor, RATE_CARDS } from "@/features/models/float/clear";
import * as React from "react";
import { GripVertical, Orbit, X } from "lucide-react";
import { Button, Kbd, Segmented, Slider, Switch } from "@/core/ui";
import { ctxProps } from "@/core/context-menu/ctx";
import type { ModelStage } from "../models/viewer";
import type { Player } from "../world/player";
import { bindModPhysics, crushDefaults, crushRanges, slideFov, slideRanges, slideSpeedRanges, useModPhysics, type SlideSettings } from "./modPhysics";
import { WALL_JUMP_RANGES, useWallJump, type CameraFlipMode, type GunFlipStyle } from "./wallJump";
import { bindPortalReflect, usePortalReflect } from "./portalReflect";
import { bindTreePhysics } from "./treePhysics";
import { usePowerSlam } from "./powerSlam";
import {
  PIXELGORE_FIELDS,
  PIXELGORE_SWITCHES,
  resetPixelGoreSettings,
  updatePixelGoreSettings,
  usePixelGoreSettings,
} from "./physicsSettings";
import { WEAPON_SHAPE_PROFILES, WEAPON_SHAPES, type WeaponShape } from "./pixelGore";

import { RingLab, CraterSimulator } from "./SandboxLabs";
const panels = {
  Move: { icon: "🏃", title: "Movement" },
  Speed: { icon: "⚡", title: "Speedster" },
  Crater: { icon: "\u25ce", title: "Crater Simulator" },
  Ring: { icon: "💍", title: "Lantern Ring Abilities" },
};
export type PanelId = keyof typeof panels;

export function openPanel(list: PanelId[], id: PanelId): PanelId[] {
  return list.includes(id) ? list.filter(item => item !== id) : [...list.slice(-1), id];
}

const landingModes = ["dissolve", "plough", "stop"] as const;
function selectLanding(value: string) {
  const mode = landingModes.find(mode => mode === value);
  if (mode) usePowerSlam.getState().setMode(mode);
}

function SlideCurve({ cfg }: { cfg: SlideSettings }) {
  const x = (u: number) => 5 + u * 230;
  const y = (u: number) => 46 - slideFov(u, cfg) * 1.35;
  const points = Array.from({ length: 101 }, (_, i) => `${x(i / 100)},${y(i / 100)}`).join(" ");
  const peak = cfg.slideFovPeakAt;
  return <svg role="img" aria-label={`Slide FOV from +${cfg.slideFovStart}° to +${cfg.slideFovPeak}° at ${Math.round(peak * 100)}%, ending at +${cfg.slideFovEnd}°`}
    viewBox="0 0 240 52" className="w-full rounded-md bg-accent-soft text-accent">
    <path d={`M5 46H235 M${x(peak)} 5V46`} stroke="currentColor" opacity=".35" strokeDasharray="3 3" />
    <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" />
    {[0, peak, 1].map(u => <circle key={u} cx={x(u)} cy={y(u)} r="3" fill="currentColor" />)}
  </svg>;
}

const cameraFlipModes: { value: CameraFlipMode; label: string }[] = [
  { value: "quick_whip", label: "Quick Whip" },
  { value: "full_flip", label: "360° Flip" },
  { value: "gun_only", label: "Level Cam" },
];
const gunFlipStyles: { value: GunFlipStyle; label: string }[] = [
  { value: "invert", label: "180° Invert" },
  { value: "barrel360", label: "360° Spin" },
  { value: "whip", label: "Cant" },
];

const pixelGoreShapes: { value: WeaponShape; label: string }[] = WEAPON_SHAPES.map(shape => ({
  value: shape,
  label: WEAPON_SHAPE_PROFILES[shape].label,
}));

export function PixelGoreControls({ stage }: { stage?: ModelStage | null }) {
  const [dragNote, setDragNote] = React.useState("");
  const wounds = stage?.playKit()?.gun.wounds;
  const release = () => { wounds?.releaseBody(); setDragNote(""); };
  const pg = usePixelGoreSettings();
  React.useEffect(() => {
    if (!pg.corpseDragging) release();
    return () => wounds?.releaseBody();
  }, [wounds, pg.corpseDragging]);
  const decayField = PIXELGORE_FIELDS.decayMinutes;
  return <details open className="space-y-1.5 border-t border-border pt-2" data-pixelgore-controls="">
    <summary className="flex cursor-pointer items-center justify-between gap-1 font-medium">
      <span>PixelGore+</span>
      <span className="text-small font-normal text-fg-muted">{WEAPON_SHAPE_PROFILES[pg.weaponShape].label}</span>
    </summary>
    <div className="space-y-2 pt-1">
      <div className="flex items-center justify-between gap-1">
        <span className="text-small text-fg-muted">Weapon Wound Shape</span>
        <Button size="xs" variant="subtle" onClick={() => { release(); resetPixelGoreSettings(); }} title="Reset PixelGore+ defaults">Reset</Button>
      </div>
      <Segmented size="xs" aria-label="Weapon Wound Shape" className="grid h-auto min-h-6 grid-cols-3 gap-1 p-1"
        value={pg.weaponShape}
        onChange={v => updatePixelGoreSettings({ weaponShape: v as WeaponShape })}
        options={pixelGoreShapes} />
      <div className="space-y-1">
        {PIXELGORE_SWITCHES.map(key => {
          const label = PIXELGORE_FIELDS[key].label;
          return <label key={key} className="flex items-center justify-between gap-2 text-small">
            <span>{label}</span>
            <Switch size="sm" aria-label={label} checked={pg[key]}
              onCheckedChange={checked => updatePixelGoreSettings({ [key]: checked })} />
          </label>;
        })}
      </div>
      <div>
        <div className="flex justify-between gap-1 text-small text-fg-muted">
          <span>{decayField.label}</span>
          <b className="shrink-0 text-fg">{pg.decayMinutes <= 0 ? "Frozen" : `${pg.decayMinutes.toFixed(1)}${decayField.unit}`}</b>
        </div>
        <Slider aria-label={decayField.label} min={decayField.min} max={decayField.max} step={decayField.step}
          value={[pg.decayMinutes]}
          onValueChange={([v]) => updatePixelGoreSettings({ decayMinutes: v! })} />
      </div>
      {pg.corpseDragging && wounds && <div className="flex flex-wrap items-center gap-1">
        <Button size="xs" onClick={() => {
          const player = stage?.flyer?.player;
          const ok = player && wounds.dragNearest(player);
          setDragNote(ok ? "" : "Move within 3 blocks of a downed target.");
          stage?.rest(false);
        }}>Drag nearest</Button>
        <Button size="xs" variant="subtle" onClick={release}>Release</Button>
        {dragNote && <span role="status" className="text-small">{dragNote}</span>}
      </div>}
    </div>
  </details>;
}

function WallJumpControls({ player }: { player?: Player }) {
  const w = useWallJump();
  const [showTune, setShowTune] = React.useState(false);
  const num = (
    key: keyof typeof WALL_JUMP_RANGES,
    label: string,
    unit: string,
    factor = 1,
    step = 1,
  ) => {
    const [min, max] = WALL_JUMP_RANGES[key];
    const value = Math.round(w[key] * factor * 100) / 100;
    return <div>
      <div className="flex justify-between gap-1 text-fg-muted">{label}
        <b className="shrink-0 text-fg">{value}{unit}</b>
      </div>
      <Slider aria-label={label} min={min * factor} max={max * factor} step={step} value={[value]}
        onValueChange={([v]) => w.update({ [key]: v! / factor })} />
    </div>;
  };
  return <section className="space-y-1.5 border-t border-border pt-2" data-walljump-controls="">
    <div className="flex flex-wrap items-center justify-between gap-1">
      <h3 className="font-medium">Wall-Jump &amp; Gun Flip</h3>
      <Button size="xs" variant="subtle" onClick={w.reset} title="Reset wall-jump defaults">Reset</Button>
    </div>
    <label className="flex items-center justify-between gap-2 font-medium">
      Wall-Jump Physics
      <Switch size="sm" aria-label="Wall-Jump Physics" checked={w.enabled}
        onCheckedChange={enabled => w.update({ enabled })} />
    </label>
    <p className="text-small text-fg-muted">Press <Kbd>Space</Kbd> in mid-air next to any wall to kick off higher with momentum.</p>
    <div className="space-y-1">
      <div className="flex justify-between text-small text-fg-muted">Camera Flip Mode</div>
      <Segmented size="xs" aria-label="Camera Flip Mode" value={w.cameraMode}
        onChange={v => w.update({ cameraMode: v as CameraFlipMode })} options={cameraFlipModes} />
    </div>
    <div className="space-y-1">
      <div className="flex justify-between text-small text-fg-muted">Gun Flip Style (FOV-scaled)</div>
      <Segmented size="xs" aria-label="Gun Flip Style" value={w.gunStyle}
        onChange={v => w.update({ gunStyle: v as GunFlipStyle })} options={gunFlipStyles} />
    </div>
    <div className="space-y-1">
      <div className="flex justify-between text-small text-fg-muted">Wall Chains<b className="text-fg">{w.maxChains}×</b></div>
      <Segmented size="xs" aria-label="Wall Chains" value={String(w.maxChains)}
        onChange={v => w.update({ maxChains: Number(v) })}
        options={[{ value: "1", label: "Single" }, { value: "2", label: "Double" }, { value: "3", label: "Chain 3×" }]} />
    </div>
    <label className="flex items-center justify-between gap-2 text-small">
      <span>Survival Mode (No Double-Space Fly)</span>
      <Switch size="sm" aria-label="Survival Mode (No Double-Space Fly)" checked={w.survivalNoFly}
        onCheckedChange={survivalNoFly => {
          w.update({ survivalNoFly });
          if (survivalNoFly && player?.mode === "fly") player.setMode("walk");
        }} />
    </label>
    <label className="flex items-center justify-between gap-2 text-small">
      <span>Centered ADS Invert Flip</span>
      <Switch size="sm" aria-label="Centered ADS Invert Flip" checked={w.adsFlipEnabled}
        onCheckedChange={adsFlipEnabled => w.update({ adsFlipEnabled })} />
    </label>
    <label className="flex items-center justify-between gap-2 text-small">
      <span>Reverse Flip Roll Direction</span>
      <Switch size="sm" aria-label="Reverse Flip Roll Direction" checked={w.reverseRoll}
        onCheckedChange={reverseRoll => w.update({ reverseRoll })} />
    </label>
    <Button size="xs" variant="ghost" aria-expanded={showTune} onClick={() => setShowTune(!showTune)}>
      {showTune ? "Hide wall-jump tuning" : `Tune boost & speed · ${w.upBoost.toFixed(1)} up / ${Math.round(w.flipDuration * 1000)}ms`}
    </Button>
    {showTune && <div className="space-y-1.5 pt-1">
      {num("flipDuration", "Gun flip time", " ms", 1000, 10)}
      {num("cameraDuration", "Cam flip time", " ms", 1000, 10)}
      {w.cameraMode === "quick_whip" && num("cameraWhipDeg", "Cam whip angle", "°", 1, 1)}
      {num("upBoost", "Jump up boost", " b/s", 1, 0.5)}
      {num("forwardBoost", "Momentum boost", " b/s", 1, 0.5)}
      {num("kickAway", "Wall kick push", " b/s", 1, 0.5)}
      {num("wallSlideCap", "Wall slide grip", " b/s", 1, 0.2)}
    </div>}
  </section>;
}

function SlideSpeedControls() {
  const s = useModPhysics();
  const speed = (key: keyof typeof slideSpeedRanges, label: string, on: boolean) => {
    const [min, max] = slideSpeedRanges[key], value = Math.round(s[key] * 10) / 10;
    return <div>
      <div className="flex justify-between gap-1 text-fg-muted">{label}{on && " · on now"}
        <b className="shrink-0 text-fg">{value.toFixed(1)} blocks/s</b>
      </div>
      <Slider aria-label={label} min={min} max={max} step={.1} value={[value]} onValueChange={([v]) => s.update({ [key]: v! })} />
    </div>;
  };
  return <section className="space-y-1.5 border-t border-border pt-2" data-slide-speeds="">
    <div className="flex flex-wrap items-center justify-between gap-1">
      <h3 className="font-medium">Slide speed</h3>
      <Button size="xs" variant="subtle" onClick={s.resetSlideSpeeds} title="Put both slide speeds back to the mod's">Reset speeds</Button>
    </div>
    <label className="flex items-center justify-between gap-2 font-medium">Frost Walker boots
      <Switch size="sm" aria-label="Frost Walker boots" checked={s.frostWalker} onCheckedChange={frostWalker => s.update({ frostWalker })} />
    </label>
    <p className="text-small text-fg-muted">{s.frostWalker ? "The long glide: keeps your speed, gains downhill and on each hop." : "A quick slide that runs out in about a second."}</p>
    {speed("slideSpeed", "Normal slide", !s.frostWalker)}
    {speed("frostSlideSpeed", "Frost Walker slide", s.frostWalker)}
  </section>;
}

/** Why a slam did not happen, for a moment, just above the hotbar. */
function SlamNote() {
  const note = usePowerSlam(s => s.note);
  return <div role="status" data-slam-note="" className="absolute inset-x-0 bottom-20 flex justify-center">
    {note && <span className="rounded-md border border-border-strong bg-panel/95 px-2 py-1 text-fg shadow-lg">{note}</span>}
  </div>;
}

function SlideControls() {
  const s = useModPhysics();
  const [showDrop, setShowDrop] = React.useState(false);
  const control = (key: keyof SlideSettings, label: string, unit: string, factor = 1, step = 1) => {
    const [min, max] = slideRanges[key];
    const value = Math.round(s[key] * factor * 100) / 100;
    return <div>
      <div className="flex justify-between gap-1 text-fg-muted">{label}
        <b className="shrink-0 text-fg">{unit === "×" ? value.toFixed(2) : value}{unit}</b>
      </div>
      <Slider aria-label={label} min={min * factor} max={max * factor} step={step} value={[value]}
        onValueChange={([v]) => s.update({ [key]: v! / factor })} />
    </div>;
  };
  return <>
    <section className="space-y-1.5 border-t border-border pt-2">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h3 className="font-medium">Slide Feel</h3>
        <Button size="xs" variant="subtle" onClick={s.resetSlide} title="Reset slide feel only">Reset defaults</Button>
      </div>
      <p className="text-small text-fg-muted">FOV curve · degrees added to your normal view</p>
      <SlideCurve cfg={s} />
      {control("slideFovStart", "Start FOV offset", "°")}
      {control("slideFovPeak", "Peak FOV boost", "°")}
      {control("slideFovPeakAt", "Peak timing", "%", 100)}
      {control("slideFovEnd", "End FOV offset", "°")}
    </section>
    <section className="space-y-1.5 border-t border-border pt-2">
      <h3 className="font-medium">Hands &amp; gun</h3>
      {control("leftHandDrop", "Left-hand tuck", " cm", 100)}
      {control("armExtend", "Arm extension", " cm", 100)}
      {control("gunCantDeg", "Gun cant", "°")}
      <Button size="xs" variant="ghost" aria-expanded={showDrop} onClick={() => setShowDrop(!showDrop)}>
        {showDrop ? "Hide gun drop" : `Gun drop · ${Math.round(s.gunDrop * 100)} cm`}
      </Button>
      {showDrop && control("gunDrop", "Gun drop", " cm", 100)}
    </section>
    <section className="space-y-1.5 border-t border-border pt-2">
      <h3 className="font-medium">Camera &amp; sway</h3>
      {control("cameraDrop", "Camera drop", " cm", 100)}
      {control("cameraRollDeg", "Camera roll", "°")}
      {control("swayDamping", "Sway damping", "%", 100)}
    </section>
    <section className="space-y-1.5 border-t border-border pt-2">
      {control("slideHipfireSpread", "Slide hipfire spread", "×", 1, .05)}
      <p className="text-small text-fg-muted">Below 1× tightens hipfire. Above 1× widens it. Aiming keeps normal accuracy.</p>
    </section>
  </>;
}

type Point = { left: number; top: number };
const clamp = (v: number, hi: number) => Math.max(0, Math.min(v, hi));

// The stack supplies the initial positions. Drag offsets are in local pixels, even in a scaled viewer.
function move(node: HTMLElement, point: Point) {
  const stack = node.parentElement!, host = stack.parentElement!;
  const left = clamp(point.left, host.clientWidth - node.offsetWidth);
  const top = clamp(point.top, host.clientHeight - node.offsetHeight);
  node.style.transform = `translate(${left - stack.offsetLeft - node.offsetLeft}px, ${top - stack.offsetTop - node.offsetTop}px)`;
}

type Props = {
  stage: ModelStage | null;
  hidden: boolean;
  speed: number;
  superSpeed: boolean;
  openPanels: PanelId[];
  togglePanel: (id: PanelId) => void;
};

export function ModPhysicsPanel({ stage, hidden, speed, superSpeed, openPanels, togglePanel }: Props) {
  const s = useModPhysics();
  const mode = usePowerSlam(state => state.mode);
  const layer = React.useRef<HTMLDivElement>(null);
  const positions = React.useRef(new WeakMap<HTMLElement, Point>());
  const drag = React.useRef<Point | null>(null);
  const player = stage?.flyer?.player;
  const trees = React.useRef<ReturnType<typeof bindTreePhysics> | null>(null);
  const portals = React.useRef<ReturnType<typeof bindPortalReflect> | null>(null);
  const shield = usePortalReflect(s => s.shieldReflectEnabled);
  const [hint, setHint] = React.useState("Aim at a surface to place blue, then orange.");
  const [axeOut, setAxeOut] = React.useState(false);
  React.useEffect(() => {
    if (!stage || !player) return;
    const physics = bindModPhysics(stage, player);
    setAxeOut(false);
    trees.current = bindTreePhysics(stage, player, setAxeOut);
    portals.current = bindPortalReflect(stage, player);
    setHint("Aim at a surface to place blue, then orange.");
    const down = (e: KeyboardEvent) => {
      if (e.code !== "KeyX" || e.repeat || e.altKey || e.ctrlKey || e.metaKey || !stage.flyer?.play ||
          stage.flyer.cursor || (e.target as HTMLElement)?.closest?.("input,textarea,[contenteditable=true]")) return;
      e.preventDefault();
      physics.shoot();
    };
    const up = (e: KeyboardEvent) => { if (e.code === "KeyX") physics.release(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", physics.release);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", physics.release);
      portals.current?.dispose();
      portals.current = null;
      trees.current?.dispose();
      trees.current = null;
      physics.dispose();
    };
  }, [stage, player]);

  const gunHeld = stage?.playKit()?.holdsGun();
  React.useLayoutEffect(() => {
    if (hidden) return;
    const box = layer.current!, host = box.parentElement!;
    const root = host.closest("[data-float-model]") ?? host;
    const rail = box.querySelector<HTMLElement>("[data-mod-physics]")!;
    const stack = box.querySelector<HTMLElement>("[data-physics-stack]")!;
    const bar = host.querySelector<HTMLElement>("[data-play-hotbar]");
    const gun = host.querySelector<HTMLElement>("[data-ballistics]");
    const fit = () => {
      const rect = box.getBoundingClientRect();
      if (!rect.width) return;
      const scale = box.clientWidth / rect.width;
      const bottom = (bar?.offsetTop ?? host.clientHeight) - 6;
      box.style.height = Math.max(64, bottom) + "px";
      let left = 8;
      // Wrapped sandbox columns can extend past their container.
      for (const icon of root.querySelectorAll("[data-sandbox-panels] > *, [data-sandbox-panels]")) {
        const r = icon.getBoundingClientRect();
        const edge = (r.right - rect.left) * scale;
        if (r.height && (r.left - rect.left) * scale < left + rail.offsetWidth + 10 && edge + rail.offsetWidth + 8 < box.clientWidth)
          left = Math.max(left, edge + 8);
      }
      const changes = root.querySelector("[data-change-boxes]")?.getBoundingClientRect();
      if (changes && changes.height && (changes.left-rect.left)*scale < left+rail.offsetWidth+6)
        left = Math.max(left,(changes.right-rect.left)*scale+6);
      let top = (box.clientHeight - rail.offsetHeight) / 2;
      /* Never on the map (it stood in the middle of it): under it, or beside it when the window is too short. */
      const map = root.querySelector("[data-minimap]")?.getBoundingClientRect();
      if (map && map.height > 48 && (map.left - rect.left) * scale < left + rail.offsetWidth) {
        const under = (map.bottom - rect.top) * scale + 6;
        if (under + rail.offsetHeight <= box.clientHeight - 40) top = Math.max(top, under);
        else left = Math.max(left, (map.right - rect.left) * scale + 6);
      }
      let right = box.clientWidth;
      if (gun) {
        const edge = gun.offsetLeft + gun.offsetWidth + 6;
        const below = gun.offsetTop + gun.offsetHeight + 6;
        if (gun.offsetLeft < left + rail.offsetWidth && edge > left) {
          if (below + rail.offsetHeight <= box.clientHeight) top = Math.max(top, below);
          else if (edge + rail.offsetWidth + 160 < right) left = edge;
        }
        // Keep the top-right dock clear when Ballistics is dragged across it.
        if (right - edge < 180 && gun.offsetLeft > left + rail.offsetWidth + 180)
          right = gun.offsetLeft - 6;
      }
      /* 🛷 C129: beside a tall rating/Models here panel, or cleanly underneath a compact top-right strip so Crater Simulator stays clear of the center crosshair. */
      const rounds = root.querySelector<HTMLElement>("[data-sandrounds-bar]");
      let dockTop = rounds ? Math.max(8, (rounds.getBoundingClientRect().bottom - rect.top) * scale + 8) : 8;
      let rateBottom = 0, rateLeft = right;
      for (const card of rateCornerFor(host)?.querySelectorAll(RATE_CARDS) ?? []) {
        const r = card.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        rateBottom = Math.max(rateBottom, (r.bottom - rect.top) * scale);
        rateLeft = Math.min(rateLeft, (r.left - rect.left) * scale - 6);
      }
      if (rateBottom > 0) {
        if (rateBottom < box.clientHeight * 0.35) dockTop = Math.max(dockTop, rateBottom + 8);
        else if (rateLeft < right && rateLeft - left - rail.offsetWidth - 6 >= 200) right = rateLeft;
      }
      rail.style.left = left + "px";
      rail.style.top = top + "px";
      stack.style.top = dockTop + "px";
      stack.style.maxHeight = Math.max(48,box.clientHeight-dockTop)+"px";
      stack.style.right = (box.clientWidth - right) + "px";
      stack.style.width = Math.max(160, right - left - rail.offsetWidth - 6) + "px";
      for (const panel of stack.querySelectorAll<HTMLElement>("[data-physics-panel]")) {
        const point = positions.current.get(panel);
        if (point) move(panel, point);
      }
    };
    const resize = new ResizeObserver(fit), moved = new MutationObserver(fit);
    resize.observe(host);
    resize.observe(rail);
    for (const panel of stack.children) resize.observe(panel);
    for (const neighbour of [bar, gun, root.querySelector("[data-minimap]"), root.querySelector("[data-sandbox-panels]"), root.querySelector("[data-change-boxes]"), root.querySelector("[data-sandrounds-bar]"), rateCornerFor(host)]) {
      if (!neighbour) continue;
      resize.observe(neighbour);
      moved.observe(neighbour, { attributes: true, attributeFilter: ["style"], childList: true });
    }
    fit();
    return () => { resize.disconnect(); moved.disconnect(); };
  }, [openPanels, hidden, stage, gunHeld]);

  const toggle = (key: "slideEnabled" | "timeSlowEnabled" | "waterRunEnabled" | "verletRopeEnabled", title: string) =>
    <label className="flex items-center justify-between gap-2 font-medium">
      {title}<Switch size="sm" checked={s[key]} aria-label={title} onCheckedChange={value => s.update({ [key]: value })} />
    </label>;
  const slider = (key: "timeSlowRadius" | "timeSlowScale", label: string, min: number, max: number, unit: string) => {
    const factor = key === "timeSlowScale" ? 100 : 1;
    const value = Math.round(s[key] * factor);
    return <div>
      <div className="flex justify-between text-fg-muted">{label}<b className="text-fg">{value}{unit}</b></div>
      <Slider aria-label={label} min={min} max={max} step={1} value={[value]} onValueChange={([v]) => s.update({ [key]: v! / factor })} />
    </div>;
  };
  const crush = (key: keyof typeof crushRanges, label: string) => {
    const [min, max] = crushRanges[key];
    return <div>
      <div className="flex justify-between text-fg-muted">{label}<b className="text-fg">{s[key].toFixed(1)}×</b></div>
      <Slider aria-label={label} min={min} max={max} step={.1} value={[s[key]]} onValueChange={([v]) => s.update({ [key]: v! })} />
    </div>;
  };
  if (hidden) return null;
  const contents = {
    Move: (
      <>
        <WallJumpControls player={player} />
        <section className="space-y-1 border-t border-border pt-2">
          {toggle("slideEnabled", "Titanfall Slide & Slide-Hop")}
          <div className="flex justify-between text-small text-fg-muted">Crouch while sprinting<b className="text-accent">{speed.toFixed(1)} blocks/s</b></div>
        </section>
        <SlideSpeedControls />
        <SlideControls />
      </>
    ),
    Speed: (
      <section className="space-y-2">
        <label className="flex items-center justify-between gap-2 font-medium">Super Speed
          <Switch data-super-speed="" aria-label="Super Speed" size="sm" checked={superSpeed} disabled={!player}
            onCheckedChange={on => { if (player) player.superSpeed = on; }} />
        </label>
        {toggle("timeSlowEnabled", "Speedster Time-Slow Bubble")}
        <p className="text-small text-fg-muted">Turn on Super Speed and sprint to slow nearby objects or run on water.</p>
        {slider("timeSlowRadius", "Radius", 4, 24, " blocks")}
        {slider("timeSlowScale", "Time Scale", 10, 60, "%")}
        {toggle("waterRunEnabled", "Water Running")}
      </section>
    ),
    Crater: (
      <>
        <CraterSimulator kit={stage?.playKit()}/>
        <PixelGoreControls stage={stage} />
      </>
    ),
    Ring: <>
      <RingLab kit={stage?.playKit()}/>
      <section className="space-y-1">
        {toggle("verletRopeEnabled", "16-Seg Verlet Rope")}
        <p className="text-small text-fg-muted">Hold <Kbd>x</Kbd> to swing from a block or pull a mob.</p>
      </section>
      <section className="space-y-1 border-t border-border pt-2">
        <h3 className="font-medium">Tree Rip &amp; Axe</h3>
        <p className="text-small text-fg-muted">Aim at a trunk or try a practice tree.</p>
        <div className="flex flex-wrap gap-1">
          <Button size="xs" className="grow" disabled={!player} onClick={() => trees.current?.fell()}>Fell / Uproot Tree</Button>
          <Button size="xs" className="grow" disabled={!player} onClick={() => trees.current?.throwOrRecall()}>{axeOut ? "Recall Axe" : "Throw Axe"}</Button>
        </div>
      </section>
      <section className="space-y-1 border-t border-border pt-2">
        <h3 className="font-medium">Portals &amp; Shield Reflect</h3>
        <p aria-live="polite" className="text-small text-fg-muted">{hint}</p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button size="xs" disabled={!player} onClick={() => {
            const result = portals.current?.place();
            setHint(result || "Aim at a block within 48 blocks.");
          }}>Place Portals</Button>
          <label className="flex items-center gap-1">Shield Reflect
            <Switch size="sm" aria-label="Shield Reflect" checked={shield}
              onCheckedChange={usePortalReflect.getState().setShieldReflectEnabled} />
          </label>
        </div>
      </section>
      <Button className="w-full" size="sm" disabled={!player} onClick={s.dropBlackHole}><Orbit />Drop Black Hole</Button>
      <section className="space-y-1 border-t border-border pt-2">
        <h3 className="font-medium">Power Landing Mode</h3>
        <p className="text-small text-fg-muted">Slam: fly, then dive with <Kbd>Ctrl</Kbd> + <Kbd>Shift</Kbd>. In a fall, look down and tap <Kbd>Shift</Kbd>. Or hold <Kbd>Shift</Kbd>, then <Kbd>Space</Kbd> for a super jump.</p>
        <Segmented size="xs" aria-label="Power Landing Mode" value={mode} onChange={selectLanding}
          options={landingModes.map(value => ({ value, label: value[0]!.toUpperCase() + value.slice(1) }))} />
        <div data-landing-crush="" className="space-y-1 pt-1">
          <div className="flex items-center justify-between gap-1">
            <h4 className="font-medium">Crush what you land on</h4>
            <Button size="xs" variant="subtle" onClick={() => s.update(crushDefaults)} title="Back to an ordinary body">Reset</Button>
          </div>
          {crush("crushDensity", "Density")}
          {crush("crushStrength", "Strength")}
          <p className="text-small text-fg-muted">At 1× a landing only throws mobs. Higher hurts, then splatters, the ones under your feet. Big mobs take more.</p>
        </div>
      </section>
    </>,
  };
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return <div ref={layer} {...ctxProps("mod-physics", "play")}
    className="pointer-events-none absolute left-0 top-0 z-10 select-none text-plain text-fg tabular-nums"
    style={{ right: "calc(var(--pane-right, 0px) + var(--lab-w, 0px) + var(--rate-w, 0px) + 8px)" }}
    onWheel={stop} onPointerDown={stop} onPointerUp={stop}>
    <div data-mod-physics="" role="group" aria-label="Play abilities"
      className="pointer-events-auto absolute flex max-h-full flex-col gap-1 overflow-auto rounded-xl border border-border-strong bg-panel/95 p-1 shadow-lg">
      {(Object.keys(panels) as PanelId[]).map(id => {
        const active = openPanels.includes(id);
        return <Button key={id} size="xs" data-physics-btn={id} variant={active ? "subtle" : "ghost"} aria-pressed={active}
          title={panels[id].title} className="h-11 shrink-0 flex-col" onClick={() => togglePanel(id)}>
          <span aria-hidden="true" className="text-base leading-none">{panels[id].icon}</span>{id}
        </Button>;
      })}
    </div>
    <SlamNote />
    <div data-physics-stack="" className="absolute right-0 top-2 flex max-h-[calc(100%-0.5rem)] max-w-72 flex-col gap-2">
      {openPanels.map(id => <section key={id} data-physics-panel={id} aria-label={panels[id].title}
        className="pointer-events-auto relative flex min-h-8 flex-col overflow-hidden rounded-xl border border-border-strong bg-panel/95 shadow-lg backdrop-blur-md focus-within:z-10">
        <div className="flex shrink-0 items-center gap-1 bg-panel p-1">
          <Button variant="ghost" size="xs" aria-label={`Drag ${panels[id].title}`} className="min-w-0 flex-1 touch-none cursor-grab justify-start active:cursor-grabbing"
            onPointerDown={e => {
              if (e.button !== 0) return;
              const rect = e.currentTarget.closest("section")!.getBoundingClientRect();
              drag.current = { left: e.clientX - rect.left, top: e.clientY - rect.top };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={e => {
              if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const box = layer.current!, r = box.getBoundingClientRect();
              const panel = e.currentTarget.closest("section")!;
              const point = {
                left: (e.clientX - r.left - drag.current.left) * box.clientWidth / r.width,
                top: (e.clientY - r.top - drag.current.top) * box.clientHeight / r.height,
              };
              positions.current.set(panel, point);
              move(panel, point);
            }}
            onLostPointerCapture={() => { drag.current = null; }}>
            <GripVertical /><span className="truncate text-fg">{panels[id].title}</span>
          </Button>
          <Button variant="ghost" size="iconXs" aria-label={`Close ${panels[id].title}`} onClick={() => togglePanel(id)}><X /></Button>
        </div>
        <div className="space-y-3 overflow-auto overscroll-contain px-3 pb-3">
          {contents[id]}
        </div>
      </section>)}
    </div>
  </div>;
}

"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, GripVertical, Orbit, Zap } from "lucide-react";
import { Button, Kbd, Slider, Switch } from "@/core/ui";
import { ctxProps } from "@/core/context-menu/ctx";
import type { ModelStage } from "../models/viewer";
import { bindModPhysics, useModPhysics } from "./modPhysics";
import { bindPortalReflect, usePortalReflect } from "./portalReflect";
import { bindTreePhysics } from "./treePhysics";

type Point = { left: number; top: number };
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, hi));

// Work in the host's local pixels, including when the floating viewer is scaled.
// Keep the requested drag point in the nearest available strip around Ballistics.
function position(node: HTMLElement, desired: Point | null, open: boolean) {
  const host = node.parentElement!, cs = getComputedStyle(host);
  const inset = (key: string) => parseFloat(cs.getPropertyValue(key)) || 0;
  const hotbar = host.querySelector<HTMLElement>("[data-play-hotbar]");
  const gun = host.querySelector<HTMLElement>("[data-ballistics]");
  const right = host.clientWidth - inset("--pane-right") - inset("--lab-w") - inset("--rate-w") - 8;
  const bottom = (hotbar?.offsetTop ?? host.clientHeight) - 6;
  const width = (open ? 18 : 9.5) * parseFloat(getComputedStyle(document.documentElement).fontSize);
  const areas = gun ? [
    [gun.offsetLeft + gun.offsetWidth + 6, 6, right, bottom],
    [6, 6, gun.offsetLeft - 6, bottom],
    [6, 6, right, gun.offsetTop - 6],
    [6, gun.offsetTop + gun.offsetHeight + 6, right, bottom],
  ] as const : [[6, 6, right, bottom]] as const;
  let best = Infinity;
  for (const [x, y, r, b] of areas) {
    const w = Math.min(width, r - x), h = Math.min(node.scrollHeight + 2, b - y);
    if (w < 108 || h < 28) continue;
    const aim = desired ?? { left: right - w - 4, top: 8 };
    const left = clamp(aim.left, x, r - w), top = clamp(aim.top, y, b - h);
    const score = Math.hypot(left - aim.left, top - aim.top) + 8 * (width - w + node.scrollHeight + 2 - h);
    if (score >= best) continue;
    best = score;
    Object.assign(node.style, { left: left + "px", top: top + "px", width: w + "px", maxHeight: (b - y) + "px" });
  }
}

export function ModPhysicsPanel({ stage, hidden, speed }: { stage: ModelStage | null; hidden: boolean; speed: number }) {
  const s = useModPhysics();
  const [open, setOpen] = React.useState(false);
  const panel = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<Point | null>(null), desired = React.useRef<Point | null>(null);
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

  React.useLayoutEffect(() => {
    if (hidden) return;
    const node = panel.current!, host = node.parentElement!;
    const fit = () => position(node, desired.current, open);
    const resize = new ResizeObserver(fit), moved = new MutationObserver(fit);
    resize.observe(host);
    resize.observe(node);
    for (const neighbour of host.querySelectorAll<HTMLElement>("[data-ballistics],[data-play-hotbar]")) {
      resize.observe(neighbour);
      moved.observe(neighbour, { attributes: true, attributeFilter: ["style"] });
    }
    fit();
    return () => { resize.disconnect(); moved.disconnect(); };
  }, [open, hidden, stage, stage?.playKit()?.holdsGun()]);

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
  if (hidden) return null;
  return <div ref={panel} data-mod-physics="" {...ctxProps("mod-physics", "play")}
    className="absolute right-3 top-2 z-10 max-w-full select-none overflow-auto overscroll-contain rounded-xl border border-border-strong bg-panel/95 text-plain text-fg shadow-lg backdrop-blur-md tabular-nums"
    onWheel={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()}>
    <div className="sticky top-0 z-10 flex items-center gap-1 bg-panel p-1">
      <Button variant="ghost" size="xs" aria-label="Move Mod Physics panel" className="touch-none cursor-grab active:cursor-grabbing"
        onPointerDown={e => {
          if (e.button !== 0) return;
          const rect = panel.current!.getBoundingClientRect();
          drag.current = { left: e.clientX - rect.left, top: e.clientY - rect.top };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e => {
          if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const node = panel.current!, host = node.parentElement!, r = host.getBoundingClientRect();
          desired.current = { left: (e.clientX - r.left - drag.current.left) * host.clientWidth / r.width,
            top: (e.clientY - r.top - drag.current.top) * host.clientHeight / r.height };
          position(node, desired.current, open);
        }}
        onLostPointerCapture={() => { drag.current = null; }}><GripVertical /></Button>
      <Button variant="ghost" size="xs" className="min-w-0 flex-1" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Zap className="text-accent" />Mod Physics{open ? <ChevronUp /> : <ChevronDown />}
      </Button>
    </div>
    {open && <div className="space-y-3 px-3 pb-3">
      <section className="space-y-1">
        {toggle("slideEnabled", "Titanfall Slide & Slide-Hop")}
        <div className="flex justify-between text-small text-fg-muted">Crouch while sprinting<b className="text-accent">{speed.toFixed(1)} blocks/s</b></div>
      </section>
      <section className="space-y-2 border-y border-border py-2">
        {toggle("timeSlowEnabled", "Speedster Time-Slow Bubble")}
        <p className="text-small text-fg-muted">Turn on Super Speed and sprint to slow nearby objects or run on water.</p>
        {slider("timeSlowRadius", "Radius", 4, 24, " blocks")}
        {slider("timeSlowScale", "Time Scale", 10, 60, "%")}
        {toggle("waterRunEnabled", "Water Running")}
      </section>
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
    </div>}
  </div>;
}

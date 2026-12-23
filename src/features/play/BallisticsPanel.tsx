"use client";
import * as React from "react";
import { ChevronDown, ChevronUp, Crosshair, GripVertical, RotateCcw } from "lucide-react";
import { Button, Segmented, Slider } from "@/core/ui";
import { ctxProps } from "@/core/context-menu/ctx";
import { play } from "@/core/audio/engine";
import { selection, useOneFocus } from "../models/float/oneFocus";
import { drawnBoxes, gunSpot, modelBox } from "@/features/models/float/clear";
import { cyclicRate, defaultsFor, deriveBallistics, useBallistics, type Ballistics, type FireMode } from "./ballistics";

export type GunPanelData = { id: string; name: string; rate: number; damage: number; clip: number };
const tabs = ["Fire", "Ballistics", "Feel", "Tuning & Finish"].map(value => ({ value, label: value }));
const modes = ["Semi", "Burst", "Auto"].map(value => ({ value, label: value }));
const clamp = (v: number, max: number) => Math.max(0, Math.min(v, max));

function RateGraph({ rpm, limit, change }: { rpm: number; limit: number; change: (rpm: number) => void }) {
  // The shorter the interval, the faster the cycle, up to the gun and burst limits.
  const y = (rate: number) => 79 - clamp(rate - 60, 1140) * 70 / 1140;
  const curve = (cap: number) => Array.from({ length: 96 }, (_, i) =>
    (32 + i * 2.4) + "," + y(Math.min(cap, 60000 / (1000 - i * 10)))).join(" ");
  const drag = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const next = Math.round((60 + clamp(79 - (e.clientY - rect.top) * 100 / rect.height, 70) * 1140 / 70) / 10) * 10;
    if (next !== rpm) change(next);
  };
  return <svg viewBox="0 0 272 100" role="slider" aria-label="RPM limit" aria-orientation="vertical"
    aria-valuemin={60} aria-valuemax={1200} aria-valuenow={rpm} aria-valuetext={rpm + " RPM"} tabIndex={0}
    className="block w-full cursor-ns-resize touch-none rounded-md bg-elevated text-small text-fg-muted focus-visible:outline-accent"
    onPointerDown={e => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); play("tap"); drag(e); }}
    onPointerMove={e => { if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e); }}
    onKeyDown={e => {
      const v = ({ ArrowUp: rpm + 10, ArrowRight: rpm + 10, ArrowDown: rpm - 10, ArrowLeft: rpm - 10, Home: 60, End: 1200 } as Record<string, number>)[e.key];
      if (v !== undefined) { e.preventDefault(); change(v); }
    }}>
    {[1200, 900, 600, 300, 60].map(n => <g key={n}>
      <path d={"M32 " + y(n) + "h228"} stroke="var(--border)" />
      <text x={27} y={y(n) + 3} textAnchor="end" fill="currentColor">{n}</text>
    </g>)}
    <g fill="currentColor"><text x={32} y={94}>1 s</text><text x={145} y={94} textAnchor="middle">Shot interval</text><text x={260} y={94} textAnchor="end">50 ms</text></g>
    <polyline points={curve(limit)} stroke="currentColor" fill="none" strokeDasharray="3 3" />
    <polyline points={curve(Math.min(limit, rpm))} stroke="var(--fg)" strokeWidth={2} fill="none" />
    <path d={"M32 " + y(rpm) + "h228"} stroke="var(--accent)" strokeWidth={2} />
    <rect x={240} y={y(rpm) - 6} width={22} height={12} rx={5} fill="var(--accent)" />
    <path d={"M246 " + (y(rpm) - 1.5) + "h10m-10 3h10"} stroke="var(--panel)" />
  </svg>;
}

export function BallisticsPanel({ gun, label, children }: { children?: React.ReactNode; gun: GunPanelData; label: string }) {
  const { id, name, rate, damage, clip } = gun;
  useOneFocus();
  const rating = selection().focus;
  const b = useBallistics(s => s.guns[id]) ?? defaultsFor(name);
  const patch = (p: Partial<Ballistics>) => useBallistics.getState().update(id, name, p);
  const stats = deriveBallistics(name, b, damage);
  const limit = cyclicRate({ ...b, rpm: 1200 }, rate, clip);
  const [tab, setTab] = React.useState("Fire");
  const [open, setOpen] = React.useState(true);
  React.useEffect(() => {
    const tune = (e: KeyboardEvent) => {
      if (e.code !== "KeyB" || e.repeat || e.ctrlKey || e.altKey || e.metaKey ||
          (e.target as HTMLElement)?.closest?.("input,textarea,select,[contenteditable=true]")) return;
      setOpen(!open || tab !== "Tuning & Finish");
      setTab("Tuning & Finish");
    };
    window.addEventListener("keydown", tune);
    return () => window.removeEventListener("keydown", tune);
  }, [open,tab]);
  const panel = React.useRef<HTMLDivElement>(null);
  const drag = React.useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  /* `want`: where he put it. `pos`: there, or just clear of the Rounds bar while that lies on it. */
  const [want, move] = React.useState({ left: 56, top: 48 });
  const [pos, stand] = React.useState(want);
  React.useLayoutEffect(() => {
    const node = panel.current!, host = node.parentElement!;
    const resize = new ResizeObserver(() => move(p => ({
      left: clamp(p.left, host.clientWidth - node.offsetWidth),
      top: clamp(p.top, host.clientHeight - node.offsetHeight),
    })));
    resize.observe(host);
    resize.observe(node);
    return () => resize.disconnect();
  }, []);
  React.useLayoutEffect(() => {
    const fit = () => {
      const node = panel.current, host = node?.parentElement, at = host?.getBoundingClientRect();
      if (!node || !host || !at?.width || !at.height) return;
      const kx = host.clientWidth / at.width, ky = host.clientHeight / at.height;
      const bars = drawnBoxes(modelBox(host), "[data-sandrounds-bar],[data-sandrounds-unhide]").map(b =>
        ({ left: (b.left - at.left) * kx, right: (b.right - at.left) * kx, top: (b.top - at.top) * ky, bottom: (b.bottom - at.top) * ky }));
      const n = gunSpot(bars, { w: host.clientWidth, h: host.clientHeight }, node.offsetWidth, node.scrollHeight, want);
      stand(o => o.left === n.left && o.top === n.top ? o : n);
    };
    fit();
    const t = window.setInterval(fit, 300);
    return () => window.clearInterval(t);
  }, [want, open, tab]);
  const slider = (key: Exclude<keyof Ballistics, "mode">, title: string, max: number, min: number, step: number, unit: string) =>
    <div><div className="flex justify-between"><span className="text-fg-muted">{title}</span><b>{b[key]}{unit}</b></div>
      <Slider aria-label={title} value={[b[key]]} min={min} max={max} step={step} onValueChange={([value]) => patch({ [key]: value })} />
    </div>;
  return <div ref={panel} data-ballistics="" {...ctxProps("ballistics", id, name)}
    className="absolute z-10 max-w-full select-none overflow-auto overscroll-contain rounded-xl border border-border-strong bg-panel/95 text-plain text-fg shadow-lg backdrop-blur-md tabular-nums"
    style={{ ...pos, width: open ? "23rem" : "auto", maxHeight: "calc(100% - " + (pos.top > want.top ? pos.top + 8 : 8) + "px)" }}
    onWheel={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}>
    <div className="sticky top-0 z-10 flex items-center gap-1 bg-panel p-1">
      <Button variant="ghost" size="xs" aria-label="Move ballistics panel" className="touch-none cursor-grab active:cursor-grabbing"
        onPointerDown={e => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { ...pos, x: e.clientX, y: e.clientY };
        }}
        onPointerMove={e => {
          const start = drag.current, node = panel.current!, host = node.parentElement!;
          if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const bounds = host.getBoundingClientRect();
          move({ left: clamp(start.left + (e.clientX - start.x) * host.clientWidth / bounds.width, host.clientWidth - node.offsetWidth),
            top: clamp(start.top + (e.clientY - start.y) * host.clientHeight / bounds.height, host.clientHeight - node.offsetHeight) });
        }}
        onLostPointerCapture={() => { drag.current = null; }}><GripVertical /></Button>
      <Button data-ballistics-toggle="" variant="ghost" size="xs" aria-expanded={open} onClick={() => setOpen(!open)} className="flex-1">
        <Crosshair className="text-accent" />{open ? "Gun Panel" : "Gun · " + b.mode}{open ? <ChevronUp /> : <ChevronDown />}
      </Button>
      {open && <Button size="iconXs" variant="ghost" aria-label="Reset this gun" title="Reset this gun" onClick={() => patch(defaultsFor(name))}><RotateCcw /></Button>}
    </div>
    {open && <div className="space-y-2 px-3 pb-3">
      <div className="truncate text-fg-muted" title={label}>In hand: {label}</div>
      {rating && <div className="truncate text-accent" title={rating.name}>Rating: {rating.name}</div>}
      <Segmented aria-label="Gun panel section" options={tabs} value={tab} onChange={setTab}
        className="w-full [&_button]:flex-1 [&_button]:justify-center [&_button[data-state=on]]:text-accent" />
      {tab === "Tuning & Finish" && children}
      {tab === "Fire" && <>
        <Segmented aria-label="Fire mode" className="w-full [&_button]:flex-1 [&_button]:justify-center" options={modes} value={b.mode} onChange={mode => patch({ mode: mode as FireMode })} />
        {b.mode === "Burst" && <div className="grid grid-cols-2 gap-3">
          {slider("burstCount", "Shots", 5, 2, 1, "")}{slider("gapMs", "Burst gap", 1000, 0, 10, " ms")}
        </div>}
        <div className="flex justify-between"><b className="text-accent">Cap {b.rpm} RPM</b><span>Effective {Math.round(Math.min(limit, b.rpm))} RPM</span></div>
        <RateGraph rpm={b.rpm} limit={limit} change={rpm => patch({ rpm })} />
        <p className="text-small text-fg-muted">Drag the limit line. {b.mode === "Burst" ? "Gap applies between shots and bursts." : b.mode === "Auto" ? "Hold to fire." : "One shot per click."}</p>
      </>}
      {tab === "Ballistics" && <>
        {slider("bulletMm", "Bullet size", 25, 4, .01, " mm")}
        {slider("power", "Gun power", 6, .5, .1, "×")}
        {slider("chipScale", "Destruction / Chip force", 3, .2, .1, "×")}
        <dl className="grid grid-cols-2 gap-2 rounded-lg bg-elevated p-2">
          {Object.entries({ "Muzzle velocity": stats.velocity + " m/s", "Impact force": stats.impact.toFixed(2) + "×", Damage: stats.damage,
            "Destruction radius": stats.radius + (stats.radius === 1 ? " block" : " blocks") }).map(([key, value]) =>
            <div key={key}><dt className="text-small text-fg-muted">{key}</dt><dd className="text-large font-semibold">{value}</dd></div>)}
          <div className="col-span-2 flex justify-between border-t border-border pt-1">
            <dt>Head burst / tusk break</dt><dd className={stats.canBurst ? "text-up" : "text-fg-muted"}>{stats.canBurst ? "Eligible" : "Off"}</dd>
          </div>
        </dl>
      </>}
      {tab === "Feel" && <>
        {slider("kickScale", "Kickback / Recoil", 3, .2, .1, "×")}
        {slider("flashScale", "Muzzle flash", 3, 0, .1, "×")}
        <div className="flex items-center justify-between border-t border-border pt-2">
          <b>Gun position</b>
          <Button size="xs" variant="ghost" onClick={() => patch({ handX: 0, handY: 0, handZ: 0 })}>
            <RotateCcw /> Reset position
          </Button>
        </div>
        {slider("handX", "Position X", .25, -.25, .01, "")}
        {slider("handY", "Position Y", .25, -.25, .01, "")}
        {slider("handZ", "Position Z", .25, -.25, .01, "")}
      </>}
    </div>}
  </div>;
}

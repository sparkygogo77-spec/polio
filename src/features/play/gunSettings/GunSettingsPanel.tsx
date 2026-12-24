"use client";
/**
 * 🔧 C129GUNSET (J, 22 Dec 2026: "all of my gun settings should be one button"): the one "Gun settings" button, there while a gun is
 * in hand in Play, and the panel it opens. It stands beside the hotbar in Play's own box, put there by the gun as it comes into the
 * hand (`SniperAds.setHeld`), and takes the place of the older Gun Panel: it carries the same `data-ballistics` mark, so the keys,
 * the Rounds bar and the other panels treat it as that one.
 */
import * as React from "react";
import { createRoot } from "react-dom/client";
import { ChevronUp, Crosshair, GripVertical, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/core/ui";
import { ctxProps } from "@/core/context-menu/ctx";
import { boundStage } from "@/features/tune/stageSettings";
import type { PlayKit } from "../kit";
import { GunSettingsBody } from "./GunSettingsBody";
import { spotIn, WIDE, type Spot } from "./rules";
import { closeGunSettings, openGunSettings, useGunSettings } from "./store";

const HOME = { left: 56, top: 48 };
const typing = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.("input:not([type=range]),textarea,select,[contenteditable=true]");

function GunSettingsPanel({ kit, url, name, host }: { kit: PlayKit; url: string; name: string; host: HTMLElement }) {
  const { open, group, query } = useGunSettings();
  const [raise, setRaise] = React.useState(true);
  const panel = React.useRef<HTMLDivElement>(null), drag = React.useRef<{ x: number; y: number } | null>(null);
  const [want, setWant] = React.useState<{ left: number; top: number } | null>(null);
  const [spot, setSpot] = React.useState<Spot>({ ...HOME, width: WIDE, maxHeight: 400 });
  const aiming = open && raise && !query.trim() && (group === "aim" || group === "sights");

  const toggle = React.useCallback((on: boolean) => {
    const flyer = boundStage()?.flyer;
    if (on) { openGunSettings(); flyer?.freeMouse(); } else { closeGunSettings(); kit.lookOver = null; flyer?.takeMouse(); }
  }, [kit]);
  React.useEffect(() => { if (open) boundStage()?.flyer?.freeMouse(); }, [open]);
  React.useEffect(() => () => { kit.lookOver = null; }, [kit]);
  /* B: the settings of what is in hand, as for everything else he holds */
  React.useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.code !== "KeyB" || e.repeat || e.ctrlKey || e.altKey || e.metaKey || typing(e.target)) return;
      toggle(!useGunSettings.getState().open);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [toggle]);
  /* the sights stay up while he sets them, so every change shows as he aims */
  React.useEffect(() => {
    if (!aiming) return;
    const hold = () => { if (!kit.lookOver && !kit.gun.info().locked) { kit.gun.lockAim(); boundStage()?.wakeFights(); } };
    hold();
    const t = window.setInterval(hold, 300);
    return () => { window.clearInterval(t); kit.gun.aimDown(false); boundStage()?.wakeFights(); };
  }, [aiming, kit]);
  React.useLayoutEffect(() => {
    const fit = () => {
      const next = spotIn(host, panel.current?.scrollHeight ?? 0, want ?? HOME, !!want, open);
      if (next) setSpot((o) => (o.left === next.left && o.top === next.top && o.width === next.width && o.maxHeight === next.maxHeight ? o : next));
    };
    fit();
    const t = window.setInterval(fit, 300);
    return () => window.clearInterval(t);
  }, [host, want, open, group, query]);

  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return <div ref={panel} data-gun-settings={open ? "open" : "shut"} data-ballistics="" {...ctxProps("ballistics", kit.gun.gunId(), kit.gun.gunName())} onPointerDown={stop} onPointerUp={stop} onWheel={stop}
    className="absolute z-10 select-none overflow-auto overscroll-contain rounded-xl border border-border-strong bg-panel/95 text-plain text-fg shadow-lg backdrop-blur-md"
    style={{ left: spot.left, top: spot.top, width: open ? spot.width : "auto", maxHeight: spot.maxHeight }}>
    <div className="sticky top-0 z-10 flex items-center gap-1 bg-panel p-1">
      {open ? <Button variant="ghost" size="iconXs" aria-label="Move Gun settings" title="Drag to move · double click: back to its place" className="touch-none cursor-grab active:cursor-grabbing"
        onDoubleClick={() => setWant(null)}
        onPointerDown={(e) => { if (e.button !== 0) return; const r = panel.current!.getBoundingClientRect(); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX - r.left, y: e.clientY - r.top }; }}
        onPointerMove={(e) => {
          const d = drag.current; if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const at = host.getBoundingClientRect(), max = (n: number, m: number) => Math.max(0, Math.min(n, m));
          setWant({ left: max(e.clientX - at.left - d.x, host.clientWidth - WIDE), top: max(e.clientY - at.top - d.y, host.clientHeight - 160) });
        }}
        onLostPointerCapture={() => { drag.current = null; }}><GripVertical /></Button> : null}
      <Button data-gun-settings-button="" data-ballistics-toggle="" variant="ghost" size="xs" aria-expanded={open} title="Every setting for the gun in your hand (B)" onClick={() => toggle(!open)} className="flex-1 justify-start">
        <SlidersHorizontal className="text-accent" /> Gun settings{open ? <ChevronUp className="ml-auto" /> : null}
      </Button>
      {open ? <Button size="iconXs" variant="ghost" data-gun-tune-close="" aria-label="Close" onClick={() => toggle(false)}><X /></Button> : null}
    </div>
    {open ? <div className="space-y-2 px-2.5 pb-2.5">
      <div className="truncate text-fg-muted" title={name}>{name}</div>
      {group === "aim" || group === "sights" ? <Button size="xs" className="w-full" data-gun-settings-raise="" aria-pressed={raise} variant={raise ? "subtle" : "default"} onClick={() => setRaise(!raise)}>
        <Crosshair /> {raise ? "Aiming while you adjust" : "Aim while I adjust"}</Button> : null}
      <GunSettingsBody key={url} kit={kit} url={url} name={name} group={group} setGroup={(g) => useGunSettings.setState({ group: g })} query={query} setQuery={(q) => useGunSettings.setState({ query: q })} />
    </div> : null}
  </div>;
}

/** What is in hand in the Play box on screen, or null. */
function held() {
  const bar = document.querySelector<HTMLElement>("[data-play-hotbar]"), host = bar?.parentElement, kit = boundStage()?.playKit() ?? null;
  if (!host || !kit?.holdsGun() || document.querySelector("[data-play-inventory]")) return null;
  const { url, name } = kit.itemNow();
  return url ? { host, kit, url, name } : null;
}

let box: HTMLElement | null = null;
function Stand() {
  const [now, set] = React.useState<ReturnType<typeof held>>(null);
  React.useEffect(() => {
    const look = () => {
      const next = held();
      /* first in Play's box, so what looks for the gun panel finds this one */
      if (next && box!.parentElement !== next.host) next.host.prepend(box!);
      if (useGunSettings.getState().live !== !!next) useGunSettings.setState({ live: !!next });
      set((o) => (o?.host === next?.host && o?.kit === next?.kit && o?.url === next?.url && o?.name === next?.name ? o : next));
    };
    look();
    const t = window.setInterval(look, 250);
    return () => window.clearInterval(t);
  }, []);
  return now ? <>
    <style>{"[data-float-model]:has([data-gun-settings]) [data-ballistics]:not([data-gun-settings]){display:none!important}"
      + "[data-float-model]:has([data-gun-settings=open]) [data-minimap],[data-float-model]:has([data-gun-settings=open]) [data-minimap] *{visibility:hidden!important}"}</style>
    <GunSettingsPanel {...now} /></> : null;
}
/** Once a page: it looks for a gun in hand from here on. */
export function standGunSettings() {
  if (box) return;
  box = document.createElement("div");
  box.setAttribute("data-gun-settings-box", "");
  createRoot(box).render(<Stand />);
}

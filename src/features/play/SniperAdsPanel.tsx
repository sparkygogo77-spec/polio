"use client";

import { useSyncExternalStore } from "react";
import { Button, Segmented, Slider } from "@/core/ui";
import { boundStage } from "../tune/stageSettings";
import { useSounds } from "../sound/store";
import { keptFov } from "../playtest/fov";
import { throughScope } from "../models/held/scope";
import { TICK, TUNE, VANILLA } from "../playtest/physics";
import { openGunSettings, useGunSettings } from "./gunSettings/store";
import { advanceAds, controls, preset, restoreProfile, sampleAds, sights, sniperSight, type Profile, type Sight } from "./sniperAds";

const storageKey = "polio.play.sniperAds.v1";
const options = Object.entries(sights).map(([value, label]) => ({ value, label }));
type Settings = { open: boolean; profiles: Record<Sight, Profile>; selected: Partial<Record<Sight, Sight>> };
function read(): Settings {
  let raw: Partial<Settings> = {};
  try { raw = JSON.parse(localStorage.getItem(storageKey) ?? "{}") || {}; } catch { /* private browsing */ }
  const profiles = {} as Settings["profiles"];
  const selected: Settings["selected"] = {};
  for (const id of Object.keys(sights) as Sight[]) {
    profiles[id] = restoreProfile(id, raw.profiles?.[id]);
    const value = raw.selected?.[id];
    if (typeof value === "string" && Object.hasOwn(sights, value)) selected[id] = value;
  }
  return { open: raw.open === true, profiles, selected };
}

const groups: [string, (keyof Profile)[]][] = [
  ["Lens & timing", ["fov", "pull", "lean", "enter", "exit"]],
  ["Peripheral vision", ["vignette", "blur"]],
  ["Sound", ["ambient", "handling", "shot", "heartbeat", "breath"]],
  ["Movement", ["walk", "slide"]],
  ["Gun position", ["tilt", "x", "y", "z"]],
];

/** What the search in Gun settings finds these by. */
export const SNIPER_WORDS = ["sniper scope ads sight profile quick steady", ...groups.flatMap(([title, keys]) => [title, ...keys.map(key => controls[key][0])])].join(" ");

/** 🔧 C129GUNSET: the scope's own numbers, inside Gun settings (Aiming). `embedded`: in there; the lab's window sends you to it. */
export function SniperAdsPanel({ ads, embedded = false }: { ads: SniperAds; embedded?: boolean }) {
  const state = useSyncExternalStore(ads.subscribe, ads.snapshot, ads.snapshot);
  const sniper = useSyncExternalStore(ads.subscribe, ads.holdsSniper, ads.holdsSniper);
  const live = useGunSettings(s => s.live);
  // The lab can stay open while guns change: these sliders do nothing for any other gun.
  if (!sniper) return <p role="status" data-sniper-ads-off="" className="px-1 pb-1 text-fg-muted">Hold a sniper to tune its scope.</p>;
  if (live && !embedded) return <Button size="sm" className="w-full" onClick={() => openGunSettings("aim")}>Open in Gun settings</Button>;
  const sight = state.selected[ads.detected] ?? ads.detected;
  const profile = state.profiles[sight];
  const replace = (p: Profile) => ads.save({ ...state, profiles: { ...state.profiles, [sight]: p } });
  return <section aria-label="Sniper ADS">
      <Segmented size="xs" aria-label="Active sight profile" options={options} value={sight}
        onChange={v => ads.save({ ...state, selected: { ...state.selected, [ads.detected]: v as Sight } })} />
      <div className="my-2 flex items-center gap-1">
        <Button size="xs" variant="ghost" onClick={() => ads.save({ ...state, selected: { ...state.selected, [ads.detected]: undefined } })}>Auto · {sights[ads.detected]}</Button>
        {(["Quick", "Steady", "Standard"] as const).map(mode =>
          <Button key={mode} size="xs" onClick={() => replace(preset(sight, mode))}>{mode === "Standard" ? "Reset" : mode}</Button>)}
      </div>
      <div>
        {groups.map(([title, keys]) => <div key={title} className="border-t border-border py-2">
          <h4 className="mb-1 font-medium">{title}</h4>
          {keys.map(key => {
            const [label, min, max, step, unit] = controls[key];
            return <div key={key} className="flex items-center gap-2 py-0.5 text-plain">
              <span className="w-28 shrink-0 text-fg-muted">{label}</span>
              <Slider aria-label={label} min={min} max={max} step={step} value={[profile[key]]}
                readout={v => v + unit} onValueChange={([v]) => replace({ ...profile, [key]: v })} />
            </div>;
          })}
        </div>)}
      </div>
  </section>;
}

// Optional close-mic sounds. A double pulse and filtered air share a four-second loop.
function bodySounds() {
  const ctx = new AudioContext();
  function loop(heart: boolean) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    let air = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / ctx.sampleRate;
      if (heart) {
        const beat = t % .8, u = beat < .19 ? beat : beat - .19;
        samples[i] = (beat < .19 ? .09 : .055) * Math.sin(2 * Math.PI * 58 * u) * Math.exp(-26 * u);
      } else {
        air += .09 * (Math.random() * 2 - 1 - air);
        samples[i] = air * .07 * Math.sin(Math.PI * t / 2) ** 2 * (t < 2 ? 1 : .7);
      }
    }
    const source = ctx.createBufferSource(), level = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    level.gain.value = 0;
    source.connect(level).connect(ctx.destination);
    source.start();
    return level.gain;
  }
  const heart = loop(true), air = loop(false);
  return {
    mix(h: number, b: number) {
      heart.setTargetAtTime(h, ctx.currentTime, .025);
      air.setTargetAtTime(b, ctx.currentTime, .025);
    },
    close() { void ctx.close(); },
  };
}

// One adapter per gun. Only the active first-person sniper darkens the edges or modifies movement.
export class SniperAds {
  detected: Sight = "sniper_scope";
  private enabled = false;
  private held = false;
  /** A sniper is the gun in hand now (in first or third person). */
  holdsSniper = () => this.enabled && this.held;
  setHeld(on: boolean) {
    if (this.held === on) return;
    this.held = on;
    if (on && typeof document !== "undefined") void import("./gunSettings/GunSettingsPanel").then(m => m.standGunSettings()).catch(() => { /* the older gun panel stays */ });
    this.listeners.forEach(fn => fn());
  }
  private state?: Settings;
  /** The profile in use, as it came. */
  resetProfile() {
    const state = this.snapshot(), sight = state.selected[this.detected] ?? this.detected;
    this.save({ ...state, profiles: { ...state.profiles, [sight]: preset(sight, "Standard") } });
  }
  private edge?: HTMLElement;
  private progress = 0;
  private sounds?: ReturnType<typeof bodySounds>;
  private fallbackLens = 70;
  private pending?: { dm: number[]; x: number; z: number; appliedX: number; appliedZ: number };
  private listeners = new Set<() => void>();
  sample?: ReturnType<typeof sampleAds>;
  snapshot = () => this.state ??= read();
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };
  save(state: Settings) {
    this.state = state;
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* session only */ }
    this.listeners.forEach(fn => fn());
    boundStage()?.wakeFights();
  }
  equip(name: string, optic: string, dot: boolean, hasOptic?: boolean) {
    const sight = sniperSight(name, optic, dot, hasOptic);
    const was = this.enabled;
    this.enabled = !!sight;
    if (was !== this.enabled) this.listeners.forEach(fn => fn());
    if (!sight) return this.hide();
    if (this.detected !== sight) {
      this.detected = sight;
      // A lab can stay open across equipment changes, outside the HUD root.
      if (this.state) this.state = { ...this.state };
      this.listeners.forEach(fn => fn());
    }
    this.fallbackLens = keptFov();
  }
  attach(host: HTMLElement | null) {
    if (!this.enabled || !host || this.edge?.parentElement === host) return;
    this.detach();
    this.edge = document.createElement("div");
    this.edge.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:2;mask-image:radial-gradient(ellipse,transparent 30%,black 78%)";
    host.append(this.edge);
    this.paint();
  }
  private paint(lens = false) {
    const edge = this.edge, s = this.sample;
    if (!edge) return;
    edge.hidden = !s?.aim || lens;
    if (lens) {
      edge.style.background = "none";
      edge.style.backdropFilter = "none";
    } else if (s?.aim) {
      edge.style.background = `rgb(0 0 0 / ${s.vignette})`;
      edge.style.backdropFilter = s.blur ? `blur(${s.blur}px)` : "none";
    }
  }
  private detach() {
    this.edge?.remove();
    this.edge = undefined;
  }
  hide() {
    this.sounds?.close();
    this.sounds = undefined;
    this.detach();
    this.undoPending();
    this.progress = 0;
    this.sample = undefined;
  }
  private undoPending() {
    const old = this.pending;
    if (old) {
      if (old.dm[0] === old.appliedX && old.dm[2] === old.appliedZ) {
        old.dm[0] = old.x;
        old.dm[2] = old.z;
      }
      this.pending = undefined;
    }
  }
  frame(gun: object, aiming: boolean, dt: number) {
    if (!this.enabled) return;
    const state = this.snapshot();
    const p = state.profiles[state.selected[this.detected] ?? this.detected];
    this.progress = advanceAds(this.progress, aiming, dt * 1000, p);
    const flyer = boundStage()?.flyer;
    const active = flyer?.kit?.gun === gun ? flyer : null;
    const s = this.sample = sampleAds(p, this.progress, active?.fov ?? this.fallbackLens);
    const audible = dt > 0 && useSounds.getState().inModels;
    if (audible && (s.heartbeat || s.breath) && !this.sounds && typeof AudioContext !== "undefined") {
      try { this.sounds = bodySounds(); } catch { /* audio unavailable */ }
    }
    this.sounds?.mix(audible ? s.heartbeat : 0, audible ? s.breath : 0);
    // The gun applies this frame's aim after frame() returns.
    const optic = gun as { gunName?(): string; load?: number; over?: boolean; hasOptic?: boolean };
    this.paint(throughScope(optic.gunName?.() ?? "", s.aim, optic.load ?? 0,
      !optic.over && !!optic.hasOptic && this.detected === "sniper_scope", !!optic.hasOptic));
    this.undoPending();
    const player = active?.player;
    if (!s.aim || !player || player.mode !== "walk") return s;
    // Physics replaces dm each tick. Adjust the pending horizontal stride only once,
    // before collision checks, even if multiple draws happen between ticks.
    const b = player.body, dm = b.dm;
    if (!b.onGround || b.inWater || b.landing || b.line || b.onMoon) return s;
    const [x, , z] = dm;
    if (b.slide?.state === "slide") {
      dm[0] *= s.slide;
      dm[2] *= s.slide;
    } else {
      const input = player.input();
      if (input.sprint || input.crouch || b.sprinting) return s;
      const f = Number(!!input.forward) - Number(!!input.back);
      const r = Number(!!input.right) - Number(!!input.left);
      if (!f && !r) return s;
      // Offset the ground push in physics.ts without changing the shared walk setting.
      const push = (s.walk - 1) * TUNE.walk * TICK * (1 - VANILLA.groundKeep) / Math.max(1, Math.hypot(f, r) * VANILLA.input);
      const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
      dm[0] += push * (r * cos - f * sin);
      dm[2] -= push * (f * cos + r * sin);
    }
    this.pending = { dm, x, z, appliedX: dm[0], appliedZ: dm[2] };
    return s;
  }
}

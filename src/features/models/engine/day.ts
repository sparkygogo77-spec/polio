"use client";
/** 🔨 ANVILFORGE: the sandbox's hour, kept in this browser, and the sun set by it each frame (`daylight.ts` works it out). */
import * as THREE from "three";
import { create } from "zustand";
import type { ModelStage } from "../viewer";
import { DAY_S, SKYSET, START_HOUR, daylight } from "./daylight";
import { SKY_HORIZON, SKY_TOP } from "../gameLook";

const KEY = "polio.sandbox.day.v1";
type Day = { hour: number; /** the sun goes round by itself, a game day in 20 minutes */ run: boolean };
const read = (): Day => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<Day> | null; return { hour: typeof v?.hour === "number" && v.hour >= 0 && v.hour < 24 ? v.hour : START_HOUR, run: v?.run === true }; } catch { return { hour: START_HOUR, run: false }; } };
export const useDay = create<Day>()(() => (typeof window === "undefined" ? { hour: START_HOUR, run: false } : read()));
/** J's own time of day while a sandbox's lies over it. */
let own: Day | null = null;
/** The hour or the moving sun as J sets it: his, and saved (a sandbox's time lying over his is not). */
export const setDay = (p: Partial<Day>) => { if (own) own = { ...own, ...p }; useDay.setState(p); try { const { hour, run } = own ?? useDay.getState(); localStorage.setItem(KEY, JSON.stringify({ hour, run })); } catch { /* this visit only */ } };

/** A sandbox's own time: live now, never saved. */
export function overrideDay(p: Partial<Day>) { const { hour, run } = useDay.getState(); own ??= { hour, run }; useDay.setState({ ...own, ...p }); }
/** The sandbox is left: J's own time is back. */
export function clearDayOverride() { if (own) useDay.setState(own); own = null; }

type Was = { at: number; set?: string; hour: number; dim: number; ambient: [THREE.Light, number][]; env: number };
const was = new WeakMap<ModelStage, Was>();
/** Before a frame of a sandbox world. True while the sun is moving (the view keeps drawing). */
export function dayFrame(st: ModelStage): boolean {
  if (!st.world || !st.shadersNow()) return false;
  const now = performance.now(), s = useDay.getState(), dim = (st.scene.userData as { dimNow?: number }).dimNow ?? 1;
  let w = was.get(st);
  if (!w) {
    const ambient: [THREE.Light, number][] = [];
    for (const o of st.scene.children) { const l = o as THREE.Light; if (l.isLight && ((l as THREE.AmbientLight).isAmbientLight || (l as THREE.HemisphereLight).isHemisphereLight) && l !== st.plainLight) ambient.push([l, l.intensity / Math.max(0.05, dim)]); }
    w = { at: now, hour: NaN, dim, ambient, env: st.scene.environmentIntensity / Math.max(0.05, dim) };
    was.set(st, w);
  }
  if (s.run && !st.paused) {
    const next = (s.hour + (Math.min(0.5, (now - w.at) / 1000) * 24) / DAY_S) % 24;
    useDay.setState({ hour: next });
    if (!own && Math.floor(next * 2) !== Math.floor(s.hour * 2)) setDay({});
  }
  w.at = now;
  const set = `${SKYSET.turn}|${SKYSET.sky}`; if (set !== w.set) { w.set = set; w.hour = NaN; }
  const hour = useDay.getState().hour, d = daylight(hour), sun = st.sun, noon = st.floating ? 1.5 : 1.1;
  /* The light's own numbers each frame (others set them too: the look's colour, the deep sea's dark). */
  sun.light.color.setRGB(...d.colour);
  sun.light.intensity = noon * d.power * dim;
  if (Math.abs(hour - w.hour) < 1e-6 && dim === w.dim) return s.run;
  /* The shadows swing in steps of a minute of the day: never a full shadow pass every frame for nothing. */
  if (Number.isNaN(w.hour) || dim !== w.dim || Math.abs(hour - w.hour) >= 1 / 60 || !s.run) {
    w.hour = hour; w.dim = dim;
    sun.aim(new THREE.Vector3(...d.dir), new THREE.Color(...d.colour), d.moon);
    for (const [l, full] of w.ambient) l.intensity = full * d.sky * dim;
    st.scene.environmentIntensity = w.env * d.sky * dim;
    const look = st.shade;
    if (look) {
      const u = (look.sky.material as THREE.ShaderMaterial).uniforms;
      (u.sunDir!.value as THREE.Vector3).set(...d.dir); (u.sunCol!.value as THREE.Color).setRGB(...d.colour).multiplyScalar(d.moon ? 0.25 : 1);
      /* its own colours: the sky's are shared by every view */
      if (u.top!.value === SKY_TOP) { u.top!.value = SKY_TOP.clone(); u.horizon!.value = SKY_HORIZON.clone(); }
      (u.top!.value as THREE.Color).setRGB(...d.top); (u.horizon!.value as THREE.Color).setRGB(...d.horizon);
      /* 🌍 SANDWORLD: the stars and the moon come out as the sun goes down (gone by 2° over, full by 10° under) */
      if (u.night) u.night.value = Math.max(0, Math.min(1, (2 - d.height) / 12)) ** 1.5;
      look.haze.color.setRGB(...d.horizon);
    } else w.hour = NaN;
    st.isDirtyNow();
  }
  return s.run;
}

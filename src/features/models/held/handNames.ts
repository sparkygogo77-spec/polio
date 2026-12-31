/** 🎬 C131MOVES: the parts of a gun by the names the hands know, the same for the gun in your view and the one on your body. */
import type * as THREE from "three";
import { partName } from "@/features/sandrounds/rules";
import { SLIDE_TRACK } from "@/features/play/gunRules";
import { workSpan } from "@/features/play/handMoves";

/** 🎬 C131MOVES: what some guns load and work with, by the names the marks know: the Wunderwaffe's valves, a power cell, an M14's rod, an MP40's knob. */
const LOADS = /^(g_)?(valve_slide|lamps|mag_power_cell)$/i, HANDLE = /^(g_)?(oprod|bolt_handle|barrel_rails|pulse)$/i;
export function plainNames(c: THREE.AnimationClip): { duration: number; tracks: { name: string; times: ArrayLike<number>; values: ArrayLike<number> }[] } {
  return { duration: c.duration, tracks: c.tracks.map(t => { const [, node, end] = /^(.*)(\.position)$/.exec(t.name) ?? []; return node && LOADS.test(node) ? { name: "mag" + end, times: t.times, values: t.values } : node && HANDLE.test(node) ? { name: "bolt" + end, times: t.times, values: t.values } : t; }) };
}

/**
 * 🔫 C117: the hands find a gun's body, slide and magazine by the names `g_root`, `g_slide`, `g_mag`. Most of the B23R takes are
 * named plainly (`root`, `slide`), so the fists stayed still while the gun turned in them and nobody worked the slide. The parts
 * wear the names the hands know while `read` looks them up, and get their own back before a clip is bound.
 */
export function withHandNames<T>(root: THREE.Object3D, clips: readonly THREE.AnimationClip[], read: () => T): T {
  const was = new Map<THREE.Object3D, string>(), call = (o: THREE.Object3D, name: string) => { if (!was.has(o)) was.set(o, o.name); o.name = name; };
  const all: THREE.Object3D[] = []; root.traverse(o => { all.push(o); });
  const named = (re: RegExp) => all.find(o => re.test(o.name));
  const known = (n: string) => all.some(o => /^[gh]_/i.test(o.name) && partName(o.name) === n);
  if (!known("root")) { const b = named(/^root$/i); if (b) call(b, "g_root"); }
  if (!named(/^(g_|h_)?(mag|magazine)(_mesh)?(_\d+)*$/i)) { const shell = named(/^(g_)?shell$/i); if (shell) call(shell, "g_mag"); else { const load = named(LOADS); if (load) call(load, "g_mag"); } }
  const pump = named(/^(g_)?pump(_forend)?$/i);
  const handle = named(HANDLE);
  if (pump || handle || !["bolt", "charging", "lever", "slide"].some(known)) {
    /* of the parts a hand could work, the one the reload really moves: a handle before the bolt behind it */
    const moves = (o: THREE.Object3D) => clips.some(c => /reload|fire/i.test(c.name) && c.tracks.some(t => t.name === o.name + ".position" && SLIDE_TRACK.test(t.name)));
    const pick = pump ?? handle ?? [/^(g_)?(cocking|charging)_handle$/i, /^(g_)?slide$/i, /^(g_)?bolt(_carrier)?$/i].map(named).find(o => o && moves(o)) ?? named(/^slide$/i);
    if (pick) {
      for (const o of all) if (o !== pick && /^[gh]_/i.test(o.name) && /^(bolt|charging|lever|slide)$/.test(partName(o.name))) call(o, "_" + o.name);
      call(pick, "g_bolt");
    }
  }
  try { return read(); } finally { for (const [o, name] of was) o.name = name; }
}

export type Span = { from: number; to: number };
/** When each clip works the bolt by hand (clip name in small letters, no `g_`): every reload, and a bolt rifle's shot. */
export function boltSpans(clips: readonly THREE.AnimationClip[], bolt: string, right: boolean, magIn: (clip: string) => number | undefined): Map<string, Span> {
  const out = new Map<string, Span>();
  for (const c of clips) {
    const k = c.name.toLowerCase().replace(/^g_/, ""), fire = /^fire/.test(k);
    if (!fire && !/^reload/.test(k) || fire && (!right || c.duration < 0.8)) continue;
    const span = workSpan(c.tracks.filter(t => t.name === bolt + ".position" || t.name === bolt + ".quaternion"), fire ? 0.16 : magIn(k) ?? 0);
    if (span) out.set(k, span);
  }
  return out;
}

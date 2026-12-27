/**
 * 🔫 GUNHAND (J, 13 Dec 2026: "it should beable to float in a view that im already looking at and its a slight zoom so my arm can
 * vanish out of frame to view and drag the model while i min place"): what you hold comes up before your eyes and turns at a
 * drag; your arms slide down out of the view; let go, it is back in the hand.
 */
import * as THREE from "three";
import type { SkinArm } from "@/features/skins/body";

/** Turns in degrees (0 0: its left side to you), and how near. */
export type Over = { yaw: number; pitch: number; zoom: number };
/** As it first comes up: its left side to you. */
export const OVER_START: Readonly<Over> = { yaw: 0, pitch: 0, zoom: 1 };
/** Turned by a drag of `dx`, `dy` pixels. */
export const turnOver = (o: Over, dx: number, dy: number): Over => ({ ...o, yaw: o.yaw + dx * 0.5, pitch: Math.max(-89, Math.min(89, o.pitch + dy * 0.5)) });
/** Nearer or further by a turn of the wheel. */
export const zoomOver = (o: Over, wheel: number): Over => ({ ...o, zoom: Math.max(0.6, Math.min(3, o.zoom * Math.exp(-wheel * 0.001))) });
type Press = { clientX: number; clientY: number; pointerId: number; stopPropagation(): void; currentTarget: { setPointerCapture(id: number): void } };
/** Drag to turn, wheel to come nearer: the one set of handlers for whatever lies over the view. `held` keeps the drag between redraws. */
export function overDrag(held: { current: { x: number; y: number } | null }, read: () => Over | null, write: (o: Over) => void) {
  const end = () => { held.current = null; };
  return {
    onPointerDown(e: Press) { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); held.current = { x: e.clientX, y: e.clientY }; },
    onPointerMove(e: Pick<Press, "clientX" | "clientY">) {
      const d = held.current, o = read(); if (!d || !o) return;
      held.current = { x: e.clientX, y: e.clientY }; write(turnOver(o, e.clientX - d.x, e.clientY - d.y));
    },
    onPointerUp: end, onPointerCancel: end,
    onWheel(e: { deltaY: number; stopPropagation(): void }) { e.stopPropagation(); const o = read(); if (o) write(zoomOver(o, e.deltaY)); },
  };
}
/** Brings what `kit` holds up before your eyes; call what it gives back to put it in the hand again. */
export function floatHeld(kit: { lookOver: Over | null }) {
  kit.lookOver = { ...OVER_START };
  return () => { kit.lookOver = null; };
}
export class LookOver {
  /** 0 in the hand, 1 before your eyes. */
  k = 0;
  private at = { yaw: 0, pitch: 0, zoom: 1 };
  /** Moves `thing` (already placed in the hand) toward the middle. `mid`, `size`: its own box. `face`: the turn that shows its left side. */
  place(thing: THREE.Object3D, mid: THREE.Vector3, size: number, to: Over | null, dt: number, arms: SkinArm[], face = 0): boolean {
    this.k += ((to ? 1 : 0) - this.k) * (1 - Math.exp(-dt * 9)); if (Math.abs(this.k - (to ? 1 : 0)) < 2e-3) this.k = to ? 1 : 0;
    if (this.k <= 0) { this.at = { yaw: 0, pitch: 0, zoom: 1 }; for (const a of arms) this.limb(a, true); return false; }
    const s = 1 - Math.exp(-dt * 12); if (to) for (const i of ["yaw", "pitch", "zoom"] as const) this.at[i] += (to[i] - this.at[i]) * s;
    const e = this.k * this.k * (3 - 2 * this.k), D = THREE.MathUtils.degToRad;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(D(this.at.pitch), 0, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, D(this.at.yaw) + face, 0)));
    const scale = (0.6 * this.at.zoom) / Math.max(1e-3, size), p = new THREE.Vector3(-0.1, 0.02, -0.86).sub(mid.clone().multiplyScalar(scale).applyQuaternion(q));
    thing.position.lerp(p, e); thing.quaternion.slerp(q, e); thing.scale.lerp(new THREE.Vector3().setScalar(scale), e); thing.updateMatrix();
    for (const a of arms) { a.group.position.y -= 1.3 * e; a.group.position.z += 0.2 * e; this.limb(a, this.k < 0.97); }
    return this.k < 1 || (!!to && Math.abs(to.yaw - this.at.yaw) + Math.abs(to.pitch - this.at.pitch) + Math.abs(to.zoom - this.at.zoom) * 50 > 0.1);
  }
  /** The arm's own body out of the picture (what it wears stays). */
  private limb(a: SkinArm, on: boolean) { for (const c of a.group.children) if (c !== a.hand) c.visible = on; }
}

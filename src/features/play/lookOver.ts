/**
 * 🔫 GUNHAND (J, 13 Dec 2026: "it should beable to float in a view that im already looking at and its a slight zoom so my arm can
 * vanish out of frame to view and drag the model while i min place"): what you hold comes up before your eyes and turns at a
 * drag; your arms slide down out of the view; let go, it is back in the hand.
 */
import * as THREE from "three";
import type { SkinArm } from "@/features/skins/body";

/** Where it rests in the view (metres across and up, at its distance) and how much of its size it keeps there. */
export type OverSpot = { x: number; y: number; fit: number };
/** Turns in degrees (0 0: its left side to you), and how near. `at`: where it rests, when something else needs the room. */
export type Over = { yaw: number; pitch: number; zoom: number; at?: OverSpot };
/** Its resting place with the view to itself, how far ahead it floats, and how long it is there (metres). */
const OVER_SPOT: Readonly<OverSpot> = { x: -0.1, y: 0.02, fit: 1 }, OVER_FAR = 0.86, OVER_LONG = 0.6;
/** The hand view is 70 degrees tall: this many metres of it at the distance the thing floats. */
const OVER_TALL = 2 * OVER_FAR * Math.tan((35 * Math.PI) / 180);
/** A view in pixels, and what is taken along each of its edges. */
export type ViewRoom = { w: number; h: number; left: number; right: number; top: number; bottom: number };
export type PartsPlace = {
  side: "left" | "right" | "under";
  list: { left: number; top: number; width: number; height: number };
  /** The square the thing keeps to however it is turned about its upright line (its middle, its edge). */
  gun: { x: number; y: number; size: number };
  spot: OverSpot;
};
const LIST_W = 320, LIST_LOW = 200, GAP = 12, EDGE = 8;
/**
 * The part list and the floating gun, side by side in what is left free of the view: the list at the side with more room and
 * the gun in the middle of the rest, or, where that would squeeze the gun more, the gun above and the list under it.
 */
export function placeParts(v: ViewRoom): PartsPlace {
  const n = (x: number) => (Number.isFinite(x) ? Math.max(0, x) : 0), w = n(v.w), h = n(v.h), inside = (x: number, most: number) => Math.min(Math.max(EDGE, n(x)), most);
  let x0 = inside(v.left, w / 2), x1 = w - inside(v.right, w / 2), y0 = inside(v.top, h / 2), y1 = h - inside(v.bottom, h / 2);
  /* too little left between the bars to read a list: it may lie over them */
  if (x1 - x0 < LIST_LOW) { x0 = Math.min(EDGE, w / 2); x1 = w - x0; }
  if (y1 - y0 < LIST_LOW) { y0 = Math.min(EDGE, h / 2); y1 = h - y0; }
  const aw = x1 - x0, ah = y1 - y0, full = (h * OVER_LONG) / OVER_TALL * 1.06;
  const beside = Math.max(0, Math.min(full, aw - LIST_W - GAP, ah)), above = Math.max(0, Math.min(full, aw, ah - LIST_LOW - GAP));
  const spot = (x: number, y: number, size: number): OverSpot => ({ x: h ? ((x - w / 2) / h) * OVER_TALL : 0, y: h ? ((h / 2 - y) / h) * OVER_TALL : 0, fit: full ? size / full : 1 });
  if (beside >= above) {
    const width = Math.min(LIST_W, aw), left = w / 2 - x0 >= x1 - w / 2, from = left ? x0 + width + GAP : x0, to = left ? x1 : x1 - width - GAP;
    const x = (from + to) / 2, y = (y0 + y1) / 2;
    return { side: left ? "left" : "right", list: { left: left ? x0 : x1 - width, top: y0, width, height: ah }, gun: { x, y, size: beside }, spot: spot(x, y, beside) };
  }
  const width = Math.min(LIST_W, aw), x = (x0 + x1) / 2, y = y0 + above / 2, top = y0 + above + GAP;
  return { side: "under", list: { left: x - width / 2, top, width, height: y1 - top }, gun: { x, y, size: above }, spot: spot(x, y, above) };
}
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
const turns = ["yaw", "pitch", "zoom"] as const, places = ["x", "y", "fit"] as const;
const AT_REST = { yaw: 0, pitch: 0, zoom: 1, ...OVER_SPOT };
/** Scratch for place(), which runs every frame: used up inside one call, never kept. */
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler(), e2 = new THREE.Euler();
const vPos = new THREE.Vector3(), vMid = new THREE.Vector3(), vScale = new THREE.Vector3();
export class LookOver {
  /** 0 in the hand, 1 before your eyes. */
  k = 0;
  private at = { yaw: 0, pitch: 0, zoom: 1, ...OVER_SPOT };
  /** Moves `thing` (already placed in the hand) toward the middle. `mid`, `size`: its own box. `face`: the turn that shows its left side. */
  place(thing: THREE.Object3D, mid: THREE.Vector3, size: number, to: Over | null, dt: number, arms: SkinArm[], face = 0): boolean {
    // One bad frame time or size would otherwise stay in k and at for good.
    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(0.25, dt) : 0, safeSize = Number.isFinite(size) && size > 1e-3 ? size : 1;
    this.k += ((to ? 1 : 0) - this.k) * (1 - Math.exp(-safeDt * 9)); this.k = Math.max(0, Math.min(1, this.k)); if (Math.abs(this.k - (to ? 1 : 0)) < 2e-3) this.k = to ? 1 : 0;
    if (this.k <= 0) { Object.assign(this.at, AT_REST); for (const a of arms) this.limb(a, true); return false; }
    const s = 1 - Math.exp(-safeDt * 12); if (to) for (const i of turns) if (Number.isFinite(to[i])) this.at[i] += (to[i] - this.at[i]) * s;
    const spot = to?.at ?? OVER_SPOT; if (to) for (const i of places) if (Number.isFinite(spot[i])) this.at[i] += (spot[i] - this.at[i]) * s;
    const e = this.k * this.k * (3 - 2 * this.k), D = THREE.MathUtils.degToRad;
    const q = q1.setFromEuler(e1.set(D(this.at.pitch), 0, 0)).multiply(q2.setFromEuler(e2.set(0, D(this.at.yaw) + face, 0)));
    const scale = (OVER_LONG * this.at.zoom * this.at.fit) / safeSize, p = vPos.set(this.at.x, this.at.y, -OVER_FAR).sub(vMid.copy(mid).multiplyScalar(scale).applyQuaternion(q));
    thing.position.lerp(p, e); thing.quaternion.slerp(q, e); thing.scale.lerp(vScale.setScalar(scale), e); thing.updateMatrix();
    for (const a of arms) { a.group.position.y -= 1.3 * e; a.group.position.z += 0.2 * e; this.limb(a, this.k < 0.97); }
    const off = (i: (typeof places)[number]) => (Number.isFinite(spot[i]) ? Math.abs(spot[i] - this.at[i]) : 0);
    return this.k < 1 || (!!to && this.gap(to, "yaw") + this.gap(to, "pitch") + (this.gap(to, "zoom") + off("x") + off("y") + off("fit")) * 50 > 0.1);
  }
  /** How far one turn still has to go (a bad number has nowhere to go). */
  private gap(to: Over, i: (typeof turns)[number]) { return Number.isFinite(to[i]) ? Math.abs(to[i] - this.at[i]) : 0; }
  /** The arm's own body out of the picture (what it wears stays). */
  private limb(a: SkinArm, on: boolean) { for (const c of a.group.children) if (c !== a.hand) c.visible = on; }
}

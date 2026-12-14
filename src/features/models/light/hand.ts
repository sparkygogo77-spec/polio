/** 💎 LIGHTLAB: whoever draws something in the hand asks here, and the sandbox's light draws it (lab.ts `dressHand`); anywhere else it draws as it was. */
import type * as THREE from "three";

type Dress = (scene: THREE.Scene, draw: () => void) => void;
const dress = new WeakMap<THREE.WebGLRenderer, Dress>();
export function setHandLight(r: THREE.WebGLRenderer, f: Dress | null) { if (f) dress.set(r, f); else dress.delete(r); }
/** Is the hand drawn into the world's own picture now (so nobody turns the drawing back to the page)? */
export const handLit = (r: THREE.WebGLRenderer) => dress.has(r);
export function lightHand(r: THREE.WebGLRenderer, scene: THREE.Scene, draw: () => void) { const f = dress.get(r); if (f) f(scene, draw); else draw(); }

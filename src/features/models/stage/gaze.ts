/**
 * 👀 LOOKCURSOR (J, 3 Dec 2026: "the models seem to look at me ? instead make them look at the cursor unless i give
 * them a destination then let them look where they want randomly and dont consider my camera at all").
 *
 * Where each creature's head looks, decided here once for the first creature and every guest:
 *   1. a foe in a fight (as before);
 *   2. a creature you sent somewhere (Send, a ping on the ground) looks where it wants (its own random looks) while it
 *      goes there and for FREE_AFTER seconds after you sent it;
 *   3. else the spot on the ground under the pointer, while the pointer is over the view;
 *   4. else its own looks. The camera is never a target.
 */
import * as THREE from "three";
import type { ModelStage } from "../viewer";

/** Seconds a creature you sent somewhere keeps its own looks (it also keeps them for as long as it is still going). */
export const FREE_AFTER = 30;
/** The pointer's ground spot is forgotten when the pointer has not moved over the view for this long (ms). */
const CURSOR_STALE = 20_000;

/** The pointer moved over the view (client coordinates), or left it (null). Cheap: the spot is found when asked. */
export function setCursor(this: ModelStage, clientX: number | null, clientY = 0) {
  if (clientX === null || (typeof document !== "undefined" && document.pointerLockElement === this.renderer.domElement)) { this.cursor = null; return; }
  this.cursor = { x: clientX, y: clientY, at: performance.now(), spot: null, cam: "" };
}

/**
 * The spot on the ground under the pointer (null: the pointer is not over the view, or the ray meets no ground).
 * Walks the ray over the sandbox's one World; a scene with no blocks falls back to the creatures' ground level.
 */
export function cursorSpot(this: ModelStage): THREE.Vector3 | null {
  const c = this.cursor;
  if (!c || performance.now() - c.at > CURSOR_STALE) return null;
  /* 🌫 SANDREAL (J, 10 Dec: "the heads of the models are affected by my camera position find if thats a flaw"): it was.
     The spot was found again whenever the view changed, so with the pointer still, turning or zooming the camera swept
     the spot over the ground and every head followed the camera. Now the spot is found once, when the pointer moves,
     and stays where it is on the ground until the pointer moves again. */
  if (c.cam) return c.spot;
  c.cam = "found";
  const ray = this.rayAt(c.x, c.y);
  const w = this.oneWorld();
  const base = this.world?.base.y ?? 0;
  const p = new THREE.Vector3();
  let hit: THREE.Vector3 | null = null;
  for (let t = 0; t < 600; t += 0.5) {
    ray.at(t, p);
    const h = w.heightAt(p.x, p.z);
    const g = Number.isFinite(h) ? h : base;
    if (p.y <= g) { hit = new THREE.Vector3(p.x, g, p.z); break; }
  }
  if (!hit && ray.direction.y < -1e-3) { const t = (base - ray.origin.y) / ray.direction.y; if (t > 0) hit = ray.at(t, new THREE.Vector3()); }
  c.spot = hit;
  return hit;
}

/** You sent this creature somewhere ("main" or a guest's id): it looks where it wants for a while. */
export function freeLook(this: ModelStage, id: string) { this.freeUntil.set(id, performance.now() + FREE_AFTER * 1000); }

/** True while a creature you sent somewhere keeps its own looks. */
export function lookingFree(this: ModelStage, id: string): boolean {
  const going = id === "main" ? this.mainHold > 0 && this.life?.state === "move" && !!this.life.target : (() => { const g = this.guest(id); return !!g && !!g.mind.held && g.state === "move" && !!g.target; })();
  if (going && (this.freeUntil.get(id) ?? 0) > 0) this.freeUntil.set(id, Math.max(this.freeUntil.get(id)!, performance.now() + 1000));
  return (this.freeUntil.get(id) ?? 0) > performance.now();
}

/** What a creature's head looks at now (no foe): the pointer's ground spot, or null for its own looks. */
export function gazeOf(this: ModelStage, id: string): THREE.Vector3 | null {
  if (this.lookingFree(id)) return null;
  const s = this.cursorSpot();
  return s ? s.clone().setY(s.y + 0.5) : null;
}

/** Tests: each creature's look: "foe", "cursor" (and the spot), or "own"; and the pointer's ground spot. */
export function gazeState(this: ModelStage): { cursor: number[] | null; looks: { id: string; look: "foe" | "cursor" | "own"; at: number[] | null; free: boolean; base: number[] | null; yaw: number | null }[] } {
  const r = (v: THREE.Vector3 | null) => (v ? v.toArray().map((n) => Math.round(n * 100) / 100) : null);
  const spot = this.cursorSpot();
  const one = (id: string, foe: boolean, base: THREE.Vector3 | null, yaw: number | null) => { const free = this.lookingFree(id); const at = foe ? null : this.gazeOf(id); return { id, look: foe ? "foe" as const : at ? "cursor" as const : "own" as const, at: r(at), free, base: r(base), yaw }; };
  const looks = this.world ? [one("main", !!this.mainTask?.foe, this.world.base, this.mainHead?.head ? Math.round(this.mainHead.yaw * 100) / 100 : null)] : [];
  for (const g of this.guests) looks.push(one(g.id, !!g.foe, g.base, g.headYaw()));
  return { cursor: r(spot), looks };
}

/**
 * 📱 PHONEBUILD: thumbs for the sandbox's own walk (models/fly.ts, play/kit.ts): the stick presses the game's keys on the
 * same player the mouse and keyboard move, so the rules, the hand and the feel are the game's. No camera of its own.
 */
import type { ModelStage } from "../../models/viewer";

/** The stick's dead middle, and how far out it runs, as shares of its reach. */
export const DEAD = 0.22, RUN = 0.92;
/** Pure: the keys a stick pushed to (x right, y down; -1 to 1) holds. Eight ways, as the game's keys give. */
export function keysOf(x: number, y: number): string[] {
  const far = Math.hypot(x, y);
  if (far < DEAD) return [];
  const way = Math.round(Math.atan2(y, x) / (Math.PI / 4)), out: string[] = [];
  if ([-3, -2, -1].includes(way)) out.push("KeyW");
  if ([1, 2, 3].includes(way)) out.push("KeyS");
  if ([-1, 0, 1].includes(way)) out.push("KeyD");
  if (Math.abs(way) >= 3) out.push("KeyA");
  if (far >= RUN && out.includes("KeyW")) out.push("ControlLeft");
  return out;
}
/** A finger's point turns the view this much more than a mouse's (a phone is a hand wide). */
export const LOOK = 2.4;
/** The eye above the feet, blocks (models/stage/common.ts EYE). */
const EYE = 1.62;

export class Walker {
  private down = new Set<string>();
  readonly stage: ModelStage;
  constructor(stage: ModelStage) { this.stage = stage; }
  get flyer() { return this.stage.flyer; }
  wake() { this.stage.dirty = true; this.stage.wakeLoop(); }
  stick(x: number, y: number) {
    const want = new Set(keysOf(x, y));
    for (const k of [...this.down]) if (k !== "Space" && !want.has(k)) this.key(k, false);
    for (const k of want) this.key(k, true);
  }
  key(code: string, on: boolean) {
    const p = this.flyer?.player;
    if (!p || this.down.has(code) === on) return;
    if (on) { this.down.add(code); p.press(code, performance.now(), false); } else { this.down.delete(code); p.release(code); }
    this.wake();
  }
  look(dx: number, dy: number) { this.flyer?.player.look(dx * LOOK, dy * LOOK); this.wake(); }
  /** The big key: fires, hits or digs while it is held. */
  use(on: boolean) { this.stage.playKit()?.attack(on); this.wake(); }
  /** The other hand: aims the gun or puts the block down. */
  second(on: boolean) {
    const k = this.stage.playKit(), p = this.flyer?.player;
    if (k && p) { if (on) k.use({ x: p.x, feet: p.y - EYE, z: p.z }); else k.useUp(); }
    this.wake();
  }
  swap(): string { this.stage.playKit()?.slot(0); this.wake(); return this.held(); }
  held(): string { return this.stage.playKit()?.hotbar.held.label ?? ""; }
  letGo() { for (const k of [...this.down]) this.key(k, false); this.use(false); this.second(false); }
}

/**
 * 🕷 SPIDERACT (J, 3 Dec 2026, on spider_orb: "croc should be acapable of taking off the spiders leg and ripping it off,
 * THUS resulting in needing an animation of the spider missing each type of leg and it not regrowing it should ever be
 * seen"): a creature's legs can be torn off, one by one, for good.
 *
 * Legs are found by name (`<name>_leg<L|R><pair>_<part>`, the modelling lanes' layout: every part of a leg is its own
 * node under the body). A lost leg keeps a short stump of its first part with a raw end; the rest is gone and lies on the
 * ground where it was torn off. What is left carries the body differently for each leg that is missing:
 *   - the body sags and leans toward the missing leg (front: nose down; back: abdomen down; a side: it lists);
 *   - the two legs beside the gap spread toward it to take the weight;
 *   - while it walks it limps: a dip toward the gap on every stride, and it is slower for every leg gone.
 * All of it is put on top of the clip each frame (`undo` before the mixer, `apply` after), so every clip the creature
 * has (walk, run, strike, death …) plays with the legs it has left. Nothing here ever gives a leg back.
 */
import * as THREE from "three";

const LEG = /_leg([LR])(\d+)_([a-z0-9]+)$/i;
export type LegKey = string;
type Leg = { key: LegKey; side: "L" | "R"; pair: number; parts: THREE.Object3D[]; stump: THREE.Object3D; next: THREE.Object3D | null; hip: THREE.Vector3; angle: number };
type Saved = { o: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 };

const WOUND = new THREE.MeshStandardMaterial({ color: "#7a1418", roughness: 0.9 });
const WOUND_BOX = new THREE.BoxGeometry(1, 1, 1);
const Y = new THREE.Vector3(0, 1, 0);

/** A leg's plain name: "front left leg", "second right leg", "back left leg". */
export function legWords(key: LegKey, pairs = 4): string {
  const side = key[0] === "L" ? "left" : "right", n = Number(key.slice(1));
  const which = n === 1 ? "front" : n === pairs ? "back" : n === 2 ? "second" : n === 3 ? "third" : `${n}th`;
  return `${which} ${side} leg`;
}

export class LegLoss {
  readonly legs = new Map<LegKey, Leg>();
  /** Legs torn off, in the order they went. Never shorter again. */
  readonly lost: LegKey[] = [];
  readonly pairs: number;
  private saved: Saved[] = [];
  private wounds = new Map<LegKey, THREE.Mesh>();
  private phase = 0;
  private lean = new THREE.Vector3();
  private sag = 0;
  /** Its height from the ground to the hips (local units): how far a sag can go. */
  private tall = 1;

  readonly body: THREE.Object3D;
  constructor(body: THREE.Object3D) {
    this.body = body;
    const by = new Map<LegKey, THREE.Object3D[]>();
    for (const o of body.children) { const m = LEG.exec(o.name); if (m) { const k = `${m[1]!.toUpperCase()}${m[2]}`; (by.get(k) ?? by.set(k, []).get(k)!).push(o); } }
    let pairs = 0, tall = 0;
    for (const [key, parts] of by) {
      /* The part nearest the body's middle is the first (the stump); the next nearest tells where its far end is. */
      const near = [...parts].sort((a, b) => Math.hypot(a.position.x, a.position.z) - Math.hypot(b.position.x, b.position.z));
      const stump = near[0]!, pair = Number(key.slice(1));
      this.legs.set(key, { key, side: key[0] as "L" | "R", pair, parts, stump, next: near[1] ?? null, hip: stump.position.clone(), angle: Math.atan2(stump.position.x, stump.position.z) });
      pairs = Math.max(pairs, pair); tall = Math.max(tall, stump.position.y);
    }
    this.pairs = pairs; this.tall = tall || 1;
  }

  get any(): boolean { return this.legs.size > 0; }
  left(): LegKey[] { return [...this.legs.keys()].filter((k) => !this.lost.includes(k)); }

  /** How fast it travels on the legs it has left (1 = whole): a tenth slower for each leg gone, dragging itself under 3. */
  speed(): number { const n = this.lost.length; return n ? Math.max(0.25, (this.left().length < 3 ? 0.45 : 1) * (1 - 0.1 * n)) : 1; }

  /** The leg nearest a spot in the world (a blow's point), of those it still has. */
  nearest(at: THREE.Vector3 | null, r: () => number = Math.random): LegKey | null {
    const have = this.left();
    if (!have.length) return null;
    if (!at) return have[Math.floor(r() * have.length)]!;
    this.body.updateMatrixWorld(true);
    const local = this.body.worldToLocal(at.clone());
    return have.sort((a, b) => this.legs.get(a)!.hip.distanceTo(local) - this.legs.get(b)!.hip.distanceTo(local))[0]!;
  }

  /**
   * Tears a leg off for good. Hands back the torn-off leg as its own object in the world (to lay on the ground), or
   * null when it has no such leg left.
   */
  rip(key: LegKey): THREE.Object3D | null {
    const leg = this.legs.get(key);
    if (!leg || this.lost.includes(key)) return null;
    this.undo();
    this.body.updateMatrixWorld(true);
    const off = new THREE.Group();
    off.name = `${this.body.name}_severed_leg${key}`;
    const inv = new THREE.Matrix4();
    const mid = leg.parts.reduce((s, o) => s.add(o.getWorldPosition(new THREE.Vector3())), new THREE.Vector3()).multiplyScalar(1 / leg.parts.length);
    off.position.copy(mid); off.updateMatrixWorld(true); inv.copy(off.matrixWorld).invert();
    for (const o of leg.parts) {
      if (o === leg.stump) continue;
      const c = o.clone(true);
      c.name = `${o.name}_off`;
      c.visible = true;
      new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld).decompose(c.position, c.quaternion, c.scale);
      off.add(c);
    }
    this.lost.push(key);
    for (const o of leg.parts) if (o !== leg.stump) o.visible = false;
    const w = new THREE.Mesh(WOUND_BOX, WOUND);
    w.name = `${this.body.name}_stump${key}`;
    this.body.add(w); this.wounds.set(key, w);
    return off;
  }

  /** Before the mixer: everything this put on the clip last frame is taken off again. */
  undo() {
    for (const s of this.saved) { s.o.position.copy(s.p); s.o.quaternion.copy(s.q); s.o.scale.copy(s.s); }
    this.saved.length = 0;
  }
  private keep(o: THREE.Object3D) { this.saved.push({ o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() }); }

  /** After the mixer: stumps, the spread of the legs beside each gap, the sag and lean, and the limp while it moves. */
  apply(dt: number, moving: boolean, dead = false) {
    if (!this.lost.length) return;
    const want = new THREE.Vector3();
    for (const key of this.lost) {
      const leg = this.legs.get(key)!;
      for (const o of leg.parts) if (o !== leg.stump && o.visible) o.visible = false;
      /* The stump: the first part at 4 tenths of its length, a raw end where it was torn. */
      const tip = leg.next ? leg.next.position.clone().sub(leg.stump.position) : new THREE.Vector3();
      this.keep(leg.stump);
      leg.stump.scale.multiplyScalar(0.4);
      const w = this.wounds.get(key);
      if (w) { const size = Math.max(0.4, tip.length() * 0.14); w.position.copy(leg.stump.position).addScaledVector(tip, 0.4); w.quaternion.copy(leg.stump.quaternion); w.scale.setScalar(size); }
      const d = new THREE.Vector3(leg.hip.x, 0, leg.hip.z).normalize();
      want.add(d);
      /* The legs beside the gap on the same side turn toward it (about the body's middle), up to 14°. */
      for (const n of [leg.pair - 1, leg.pair + 1]) {
        const nb = this.legs.get(`${leg.side}${n}`);
        if (!nb || this.lost.includes(nb.key)) continue;
        let turn = leg.angle - nb.angle; if (turn > Math.PI) turn -= Math.PI * 2; if (turn < -Math.PI) turn += Math.PI * 2;
        const a = Math.max(-0.245, Math.min(0.245, turn * 0.32));
        const q = new THREE.Quaternion().setFromAxisAngle(Y, a);
        for (const o of nb.parts) { this.keep(o); o.position.sub(nb.hip).applyQuaternion(q).add(nb.hip); o.quaternion.premultiply(q); }
      }
    }
    /* Sag and lean toward what is missing; opposite losses cancel the lean but not the sag. */
    const n = this.lost.length, few = this.left().length < 3;
    this.phase += dt * (moving ? 7.5 : 1.2);
    const limp = moving && !dead ? 0.5 + 0.5 * Math.sin(this.phase) : 0.15 + 0.05 * Math.sin(this.phase);
    const k = Math.min(1, dt * 5);
    this.lean.lerp(want.multiplyScalar(0.07 + 0.09 * limp), dt > 0 ? k : 1);
    const sagTo = Math.min(few ? 0.78 : 0.42, 0.045 * n + (few ? 0.6 : 0)) * this.tall + (moving ? 0.035 * this.tall * limp * Math.min(3, n) : 0);
    this.sag += (sagTo - this.sag) * (dt > 0 ? k : 1);
    const a = this.lean.length();
    this.keep(this.body);
    if (a > 1e-5) this.body.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(this.lean.z, 0, -this.lean.x).normalize(), Math.min(0.5, a)));
    this.body.position.y -= this.sag;
  }

  /** What it looks like now (tests, the pane). */
  state(): { legs: number; lost: LegKey[]; speed: number; lean: [number, number]; sag: number } {
    return { legs: this.left().length, lost: [...this.lost], speed: Math.round(this.speed() * 100) / 100, lean: [Math.round(this.lean.x * 1000) / 1000, Math.round(this.lean.z * 1000) / 1000], sag: Math.round(this.sag * 100) / 100 };
  }
  dispose() { this.undo(); for (const w of this.wounds.values()) w.removeFromParent(); this.wounds.clear(); }
}

/**
 * Whether a blow tears a leg off: the attacker is a ripper (a croc, a crab: jaws and claws that take limbs) or lands a
 * heavy blow (a quarter of the victim's health), and the dice say so. A blow on a named leg part always counts as aimed.
 */
export function ripChance(from: string, damage: number, maxHp: number, part?: string): number {
  const ripper = /croc|purussaurus|crab|shark|megalodon|titanoboa/i.test(from);
  const aimed = !!part && /leg/i.test(part);
  const heavy = damage >= maxHp * 0.25;
  if (!ripper && !heavy) return 0;
  return Math.min(1, (ripper ? 0.45 : 0.2) + (aimed ? 0.4 : 0) + (heavy ? 0.15 : 0));
}

/**
 * 🎭 SKINFIT: a gauntlet, a ring or any other thing in your hand in sandbox Play, drawn by the very hands the rounds show it
 * in (`models/held/hands.ts`): its own pass after the world, in your skin.
 *
 * Left mouse: use it (the fist, the ring's shot, a swing). Right mouse held: it comes up before your eyes. T: its next own
 * move. R: its reload, when it has one (the ring charges).
 */
import type { HandPassNow } from "../models/select/held";
import { LookOver, type Over } from "./lookOver.ts";
import * as THREE from "three";
import { movesOf, type HeldKind, type Move } from "@/features/models/held/fit";
import { FpHands, HandPass } from "@/features/models/held/hands";
import { HeldCopy, loadHeld } from "@/features/models/held/item";
import { Recoil } from "./gunRules.ts";

/** What third person copies from first: the file, the clip now (and how many have started), how far it is raised. */
export type Mirror = { url: string; name: string; clip: string; loop: boolean; starts: number; aim: number; swing: number };
export type HeldCtx = { dt: number; sway: readonly [number, number]; bob: { x: number; y: number } };

export class HeldPlay {
  private pass = new HandPass();
  readonly hands = new FpHands();
  private url = "";
  private name = "";
  private recoil = new Recoil();
  moves: Move[] = [];
  now: Move | null = null;
  private t = 0;
  private aim = 0;
  private up = false;
  private swing = -1;
  private next = 0;
  starts = 0;
  /** 🔫 GUNHAND: before your eyes to turn over. */
  over: Over | null = null;
  private looked = new LookOver();
  private box: { mid: THREE.Vector3; size: number } | null = null;
  uses = 0;
  shown = false;
  onChange: (() => void) | null = null;
  /** Goes up with each file asked for: one that began under an older number came too late, also when it is the same file. */
  private loadSeq = 0;
  private disposed = false;
  constructor() { this.pass.scene.add(this.hands.group); }
  get kind(): HeldKind | null { return this.hands.item?.kind ?? null; }
  take(url: string, name: string) {
    if (this.disposed) return;
    this.up = false; this.box = null;
    if (url === this.url && this.hands.item) return;
    this.url = url; this.name = name; this.hands.hold(null); this.moves = []; this.now = null;
    const seq = ++this.loadSeq;
    void loadHeld(url, name).then((m) => {
      if (this.disposed || seq !== this.loadSeq || this.url !== url) return;
      this.hands.hold(new HeldCopy(m)); this.moves = movesOf(m.kind, m.clips.map((c) => c.name)); this.begin(this.moves[0] ?? null); this.onChange?.();
    }).catch(() => { /* the file is missing: your hand shows alone */ });
  }
  private begin(m: Move | null) {
    this.now = m; this.t = 0; this.starts++;
    const s = this.hands.item?.shot; if (!m || !s) return;
    if (m.clip) s.play(m.clip, !!m.loop); else s.rest();
    if (m.id === "use") { this.uses++; if (!m.clip) this.swing = 0; if (/fire/i.test(m.clip ?? "")) this.recoil.kick(0.4); }
  }
  private move(id: string) { const m = this.moves.find((x) => x.id === id); if (m) this.begin(m); this.onChange?.(); return !!m; }
  use(down: boolean) { if (down) this.move("use"); }
  /** 🔫 GUNHAND: one of its moves by name, in your hand now. */
  playMove(id: string) { return this.move(id); }
  raise(on: boolean) { if (this.up === on) return; this.up = on; if (!this.now || ["idle", "walk", "aim"].includes(this.now.id)) this.move(on ? "aim" : "idle"); }
  key(code: string) {
    if (code === "KeyR") return this.move("reload");
    if (code !== "KeyT") return false;
    const own = this.moves.filter((m) => m.own); if (!own.length) return false;
    this.begin(own[this.next++ % own.length]!); this.onChange?.(); return true;
  }
  /** One drawn frame. True while something moves. */
  frame(c: HeldCtx): boolean {
    if (this.disposed) return false;
    /* a frame time that is no number or runs backwards moves nothing; a long stall counts as a tenth of a second */
    const dt = Number.isFinite(c.dt) ? Math.max(0, Math.min(0.1, c.dt)) : 0;
    const s = this.hands.item?.shot, n = this.now, ends = n && !["idle", "aim"].includes(n.id);
    this.t += dt; s?.step(dt);
    /* a move that goes round (a beam, a fist held) runs two times, then it rests */
    if (ends && this.t > ((s?.clips.find((x) => x.name === n.clip)?.duration ?? n.for ?? 0.5) * (n.loop ? 2 : 1))) { const fist = n.id === "use" && this.up && this.moves.find((x) => /fist_hold$/i.test(x.clip ?? "")); this.begin(fist || (this.moves.find((x) => x.id === (this.up ? "aim" : "idle")) ?? null)); }
    if (this.swing >= 0) { this.swing += dt / 0.4; if (this.swing >= 1) this.swing = -1; }
    const to = this.up || (ends && n.aim) ? 1 : 0; this.aim += (to - this.aim) * (1 - Math.exp(-dt * 10));
    const kick = this.recoil.step(dt);
    this.hands.pose({ dt, aim: this.aim, swing: Math.max(0, this.swing), sway: c.sway, bob: c.bob, kick: this.recoil });
    const h = this.hands, it = h.item; let turning = false;
    if (it) {
      /* what is worn rides on an arm, so the whole pair turns round it; what is held turns by itself */
      const worn = it.kind === "glove" || it.kind === "ring", thing = worn ? h.group : h.holder;
      if (this.over && !this.box) { thing.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(it.root), inv = thing.matrixWorld.clone().invert(); this.box = { mid: b.getCenter(new THREE.Vector3()).applyMatrix4(inv), size: Math.max(...b.getSize(new THREE.Vector3()).toArray()) / Math.max(1e-6, thing.getWorldScale(new THREE.Vector3()).x) }; }
      if (!worn) thing.updateMatrix();
      if (this.box) { if (worn) thing.scale.setScalar(1); turning = this.looked.place(thing, this.box.mid, this.box.size, this.over, dt, [h.right, h.left]); if (!this.over && this.looked.k <= 0) { this.box = null; thing.scale.setScalar(1); } }
    }
    return turning || !!s || kick || Math.abs(this.aim - to) > 1e-3;
  }
  overlay(r: THREE.WebGLRenderer, aspect: number) { if (this.shown) this.pass.render(r, aspect, undefined, () => this.onChange?.()); }
  /** 🔫 GUNHAND: what Select can point at. */
  passNow(): HandPassNow { const h = this.hands, worn = h.item && h.item.kind !== "gun" ? [{ root: h.item.root, name: h.item.kind === "thing" ? this.name.replace(/[_-]+/g, " ") : h.item.kind, kind: "item" as const }] : []; return { scene: this.pass.scene, cam: this.pass.cam, roots: [...worn, { root: h.right.group, name: "right arm", kind: "arm" as const }, { root: h.left.group, name: "left arm", kind: "arm" as const }] }; }
  mirror(): Mirror { return { url: this.url, name: this.name, clip: this.now?.clip ?? "", loop: !!this.now?.loop, starts: this.starts, aim: this.aim, swing: Math.max(0, this.swing) }; }
  info() { return { url: this.url, kind: this.kind, move: this.now?.id ?? null, clip: this.hands.item?.shot.now ?? "", moves: this.moves.map((m) => m.id), aim: Math.round(this.aim * 1000) / 1000, uses: this.uses, shown: this.shown }; }
  /** Closed for good: what is still loading is not taken in hand any more. */
  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.loadSeq++;
    this.url = ""; this.moves = []; this.now = null; this.box = null; this.onChange = null;
    this.hands.hold(null); this.pass.scene.remove(this.hands.group); this.hands.dispose();
  }
}

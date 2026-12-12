/**
 * 🎭 SKINFIT: a gauntlet, a ring or any other thing in your hand in sandbox Play, drawn by the very hands the rounds show it
 * in (`models/held/hands.ts`): its own pass after the world, in your skin.
 *
 * Left mouse: use it (the fist, the ring's shot, a swing). Right mouse held: it comes up before your eyes. T: its next own
 * move. R: its reload, when it has one (the ring charges).
 */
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
  uses = 0;
  shown = false;
  onChange: (() => void) | null = null;
  constructor() { this.pass.scene.add(this.hands.group); }
  get kind(): HeldKind | null { return this.hands.item?.kind ?? null; }
  take(url: string, name: string) {
    this.up = false;
    if (url === this.url && this.hands.item) return;
    this.url = url; this.name = name; this.hands.hold(null); this.moves = []; this.now = null;
    void loadHeld(url, name).then((m) => {
      if (this.url !== url) return;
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
  raise(on: boolean) { if (this.up === on) return; this.up = on; if (!this.now || ["idle", "walk", "aim"].includes(this.now.id)) this.move(on ? "aim" : "idle"); }
  key(code: string) {
    if (code === "KeyR") return this.move("reload");
    if (code !== "KeyT") return false;
    const own = this.moves.filter((m) => m.own); if (!own.length) return false;
    this.begin(own[this.next++ % own.length]!); this.onChange?.(); return true;
  }
  /** One drawn frame. True while something moves. */
  frame(c: HeldCtx): boolean {
    const s = this.hands.item?.shot, n = this.now, ends = n && !["idle", "aim"].includes(n.id);
    this.t += c.dt; s?.step(c.dt);
    /* a move that goes round (a beam, a fist held) runs two times, then it rests */
    if (ends && this.t > ((s?.clips.find((x) => x.name === n.clip)?.duration ?? n.for ?? 0.5) * (n.loop ? 2 : 1))) { const fist = n.id === "use" && this.up && this.moves.find((x) => /fist_hold$/i.test(x.clip ?? "")); this.begin(fist || (this.moves.find((x) => x.id === (this.up ? "aim" : "idle")) ?? null)); }
    if (this.swing >= 0) { this.swing += c.dt / 0.4; if (this.swing >= 1) this.swing = -1; }
    const to = this.up || (ends && n.aim) ? 1 : 0; this.aim += (to - this.aim) * (1 - Math.exp(-c.dt * 10));
    const kick = this.recoil.step(c.dt);
    this.hands.pose({ dt: c.dt, aim: this.aim, swing: Math.max(0, this.swing), sway: c.sway, bob: c.bob, kick: this.recoil });
    return !!s || kick || Math.abs(this.aim - to) > 1e-3;
  }
  overlay(r: THREE.WebGLRenderer, aspect: number) { if (this.shown) this.pass.render(r, aspect, undefined, () => this.onChange?.()); }
  mirror(): Mirror { return { url: this.url, name: this.name, clip: this.now?.clip ?? "", loop: !!this.now?.loop, starts: this.starts, aim: this.aim, swing: Math.max(0, this.swing) }; }
  info() { return { url: this.url, kind: this.kind, move: this.now?.id ?? null, clip: this.hands.item?.shot.now ?? "", moves: this.moves.map((m) => m.id), aim: Math.round(this.aim * 1000) / 1000, uses: this.uses, shown: this.shown }; }
  dispose() { this.hands.dispose(); }
}

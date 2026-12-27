"use client";
/**
 * 📏 SIZECHART: the line-up: models standing side by side on one ground line, all at one scale, seen dead level (no
 * perspective, so a block is the same height everywhere and the ruler is true). Drawn only when something changed.
 */
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { lateSize } from "@/core/lib/lateSize";
import { letGo, watchContext, type ContextCare } from "@/features/hub/floor/contextCare";
import { makeVillager, noisy, pixelBox } from "@/features/models/anvil/pixels";
import { wearJSpider } from "@/features/creatures/looks";
import { standing } from "./measure";
import type { Dims } from "./chart";

/** Turned this far from side-on toward you, so a face shows. */
const TURN = 0.55;
export const GROUND = 30;
export type Figure = { id: string; group: THREE.Group; came: Dims; /** how wide it draws at its own size */ wide: number; k: number; x: number; at: number; fixed: boolean };
export type View = { /** the world's x at the picture's left edge */ x: number; /** pixels a block */ ppb: number };

type Paint = Parameters<typeof pixelBox>[4];
function steve(): THREE.Group {
  const g = new THREE.Group(), skin = "#b58263", hair = "#3b2413", shirt = "#19a6a6", jeans = "#3f3aa0", shoe = "#5b5b5b";
  const face: Paint = (c, w, h, f) => {
    noisy(f === "top" || f === "back" ? hair : skin, 0.07, 3)(c, w, h, f);
    if (f === "top" || f === "bottom" || f === "back") return;
    c.fillStyle = hair; c.fillRect(0, 0, w, 2); if (f !== "front") { c.fillRect(0, 2, w, 2); return; }
    c.fillStyle = "#ffffff"; c.fillRect(1, 4, 1, 1); c.fillRect(6, 4, 1, 1);
    c.fillStyle = "#46388c"; c.fillRect(2, 4, 1, 1); c.fillRect(5, 4, 1, 1);
    c.fillStyle = "#8a5a3f"; c.fillRect(3, 5, 2, 1); c.fillStyle = "#5c3320"; c.fillRect(2, 6, 4, 1);
  };
  const leg: Paint = (c, w, h, f) => { noisy(jeans, 0.08, 5)(c, w, h, f); if (f !== "top") { c.fillStyle = shoe; c.fillRect(0, h - 2, w, 2); } };
  const arm: Paint = (c, w, h, f) => { noisy(skin, 0.07, 7)(c, w, h, f); if (f !== "bottom") { c.fillStyle = shirt; c.fillRect(0, 0, w, f === "top" ? h : 4); } };
  g.add(pixelBox(8, 8, 8, [0, 24, 0], face), pixelBox(8, 12, 4, [0, 12, 0], noisy(shirt, 0.08, 4)));
  for (const s of [-1, 1]) g.add(pixelBox(4, 12, 4, [s * 2, 0, 0], leg), pixelBox(4, 12, 4, [s * 6, 12, 0], arm));
  return g;
}
function block(): THREE.Group {
  const g = new THREE.Group(), dirt = "#866043", grass = "#5f9f35";
  const p: Paint = (c, w, h, f) => { noisy(f === "top" ? grass : dirt, 0.16, 9)(c, w, h, f); if (f !== "top" && f !== "bottom") { c.fillStyle = grass; c.fillRect(0, 0, w, 3); for (let i = 0; i < w; i += 3) c.fillRect(i, 3, 2, 1); } };
  g.add(pixelBox(16, 16, 16, [0, 0, 0], p));
  return g;
}

/** A figure that stands on 0, centred, its nose along +X turned a little toward you, at its own size. */
function wrap(id: string, inner: THREE.Object3D, box: THREE.Box3, front: [number, number], came: Dims, fixed: boolean): Figure {
  const mid = box.getCenter(new THREE.Vector3()), hold = new THREE.Group(), group = new THREE.Group();
  inner.position.set(inner.position.x - mid.x, inner.position.y - box.min.y, inner.position.z - mid.z);
  hold.add(inner);
  hold.rotation.y = Math.PI / 2 - Math.atan2(front[0], front[1]) - TURN;
  group.add(hold);
  group.name = `lineup_${id}`;
  return { id, group, came, wide: came.l * Math.cos(TURN) + came.w * Math.sin(TURN), k: 1, x: 0, at: 0, fixed };
}
export function fixedFigure(id: "steve" | "villager" | "block"): Figure {
  const inner = id === "steve" ? steve() : id === "villager" ? makeVillager() : block();
  const tall = id === "steve" ? 1.8 : id === "villager" ? 1.95 : 1;
  const was = new THREE.Box3().setFromObject(inner);
  inner.scale.multiplyScalar(tall / Math.max(1e-6, was.max.y - was.min.y));
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner), s = box.getSize(new THREE.Vector3());
  return wrap(id, inner, box, [0, 1], { h: tall, l: s.z, w: s.x }, true);
}
/** A model from its file, standing at rest; null when the file has no body. */
export function modelFigure(id: string, gltf: GLTF): Figure | null {
  const inner = cloneSkinned(gltf.scene), s = standing(inner, gltf.animations ?? [], true);
  if (!s) return null;
  for (const o of s.hide) o.visible = false;
  wearJSpider(inner as unknown as Parameters<typeof wearJSpider>[0]);
  return wrap(id, inner, s.box, s.front, s.dims, false);
}

const gapOf = (a: Figure, b: Figure) => Math.max(0.35, 0.07 * Math.min(a.wide * a.k, b.wide * b.k) + 0.2);

export class Lineup {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -5000, 5000);
  figures: Figure[] = [];
  view: View = { x: 0, ppb: 20 };
  width = 1; height = 1; frames = 0;
  /** told after every frame: where things are now (the ruler, the names) */
  onFrame: (() => void) | null = null;
  private raf = 0;
  private gone = false;
  private care: ContextCare;
  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    /* the browser took the picture away and gave it back: it is empty until drawn again */
    this.care = watchContext(canvas, { onRestored: () => this.draw() });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0, 0);
    this.scene.add(new THREE.HemisphereLight(0xeaf0ff, 0x4a3a30, 1.9));
    const sun = new THREE.DirectionalLight(0xfff1dc, 2.6); sun.position.set(0.5, 1.1, 1.2); this.scene.add(sun);
    const rim = new THREE.DirectionalLight(0x9fc8ff, 0.9); rim.position.set(-1, 0.5, -0.6); this.scene.add(rim);
  }
  /** Who stands here, in this order. New ones appear in place; the rest glide to theirs (`still`: at once). */
  set(list: Figure[], still = false, hold: string | null = null) {
    /* the one he is working on stays where it is on his screen; the line moves round it */
    const held = hold ? this.figures.find((f) => f.id === hold) : undefined, px = held ? this.toPx(held.at, 0)[0] : 0;
    for (const f of this.figures) if (!list.includes(f)) this.scene.remove(f.group);
    const fresh = list.filter((f) => !this.figures.includes(f));
    for (const f of fresh) this.scene.add(f.group);
    this.figures = list;
    this.line();
    for (const f of still ? list : fresh) f.at = f.x;
    if (held && !still && list.includes(held)) {
      const by = held.x - held.at;
      for (const f of list) if (!fresh.includes(f) && f !== held) f.at += by;
      held.at = held.x; this.view = { ...this.view, x: held.x - px / this.view.ppb };
      /* grown past the top, or off to the side: seen whole again */
      if (held.came.h * held.k * this.view.ppb > this.height - GROUND - 20 || px < 0 || px > this.width) this.close([held.id]);
    }
    this.draw();
  }
  /** Each one's place on the ground line, by its width now. */
  line() {
    let x = 0, last: Figure | null = null;
    for (const f of this.figures) { if (last) x += gapOf(last, f); f.x = x + (f.wide * f.k) / 2; x += f.wide * f.k; last = f; }
  }
  get total() { const l = this.figures.at(-1); return l ? l.x + (l.wide * l.k) / 2 : 1; }
  get tallest() { return Math.max(1, ...this.figures.map((f) => f.came.h * f.k)); }
  size(w: number, h: number) {
    this.width = Math.max(1, w); this.height = Math.max(1, h);
    this.late.mark();
  }
  /* The canvas takes the new size in the frame that draws it (lateSize.ts), so it is never seen empty. */
  private late = lateSize(() => {
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(this.width, this.height, false);
  }, () => this.draw());
  /** Everyone in view. */
  fit(pad = 14, left = 0) {
    const room = this.width - left - pad * 2;
    const ppb = Math.min(room / this.total, (this.height - GROUND - 26) / this.tallest);
    this.look({ ppb, x: this.total / 2 - (left + pad + room / 2) / ppb });
  }
  /** Close on some of them: the tallest fills the height, or all of them the width. */
  close(ids: readonly string[], left = 0) {
    const l = this.figures.filter((f) => ids.includes(f.id));
    if (!l.length) return;
    const a = Math.min(...l.map((f) => f.x - (f.wide * f.k) / 2)), b = Math.max(...l.map((f) => f.x + (f.wide * f.k) / 2)), tall = Math.max(...l.map((f) => f.came.h * f.k));
    const ppb = Math.min(((this.height - GROUND) * 0.72) / tall, ((this.width - left) * 0.8) / (b - a));
    this.look({ ppb, x: (a + b) / 2 - (left + (this.width - left) / 2) / ppb });
  }
  look(v: Partial<View>) { this.view = { x: v.x ?? this.view.x, ppb: Math.max(0.2, Math.min(600, v.ppb ?? this.view.ppb)) }; this.draw(); }
  /** Nearer or further about a point of the picture. */
  zoom(k: number, px: number) { const x = this.view.x + px / this.view.ppb, ppb = Math.max(0.2, Math.min(600, this.view.ppb * k)); this.look({ ppb, x: x - px / ppb }); }
  toPx(x: number, y: number): [number, number] { return [(x - this.view.x) * this.view.ppb, this.height - GROUND - y * this.view.ppb]; }
  /** The figure under a point (the smallest, when a big one's box lies over it). */
  at(px: number, py: number): Figure | null {
    const x = this.view.x + px / this.view.ppb, y = (this.height - GROUND - py) / this.view.ppb, slack = 3 / this.view.ppb;
    return this.figures.filter((f) => Math.abs(x - f.at) <= (f.wide * f.k) / 2 + slack && y >= -slack && y <= f.came.h * f.k + slack * 2).sort((a, b) => a.came.h * a.k - b.came.h * b.k)[0] ?? null;
  }
  draw() { if (!this.raf && !this.gone) this.raf = requestAnimationFrame(() => { this.raf = 0; this.frame(); }); }
  private frame() {
    if (this.gone) return;
    let moving = false;
    for (const f of this.figures) {
      const d = f.x - f.at;
      if (Math.abs(d) * this.view.ppb > 0.4) { f.at += d * 0.22; moving = true; } else f.at = f.x;
      f.group.position.x = f.at; f.group.scale.setScalar(f.k);
      f.group.visible = (f.at + f.wide * f.k) > this.view.x && (f.at - f.wide * f.k) < this.view.x + this.width / this.view.ppb;
    }
    const c = this.cam, p = this.view.ppb;
    c.left = this.view.x; c.right = this.view.x + this.width / p; c.bottom = -GROUND / p; c.top = (this.height - GROUND) / p;
    c.updateProjectionMatrix();
    this.late.settle();
    this.renderer.render(this.scene, c);
    this.frames++;
    this.onFrame?.();
    if (moving) this.draw();
  }
  dispose() { this.gone = true; cancelAnimationFrame(this.raf); this.care.stop(); letGo(this.renderer); }
}
/** Steps for the ruler: 1, 2, 5, 10 … blocks, at least `gap` pixels apart. */
export function rulerStep(ppb: number, gap = 34): number {
  const want = gap / ppb, p = 10 ** Math.floor(Math.log10(want));
  return ([1, 2, 5, 10].find((m) => m * p >= want - 1e-9) ?? 10) * p;
}

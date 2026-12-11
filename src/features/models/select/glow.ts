/**
 * 🎯 SANDSELECT's glow, in a file of its own so a Node test can light a mesh (tests/modelfiles.mjs).
 */
import * as THREE from "three";
import { CAP, type Thing } from "./things.ts";

/** What the glow needs of a lit thing: its box, its blocks (a world thing) or its object (a creature or part). */
export type Lit = { box: THREE.Box3; thing?: Pick<Thing, "cells">; obj?: THREE.Object3D };

/* 🗂 MODELFILES (J, 11 Dec: "the select boxes should make the skin blue instead of this empty yellow box"): what is lit
   turns blue, skin and all; the box's edges show only for a thing too big for its blocks to be drawn. */
export const GLOW = 0x4da6ff;

/** The glow on what is lit: a creature's or part's own skin turned blue, a world thing's blocks as a blue see-through skin. */
export class Glow {
  readonly group = new THREE.Group();
  private skin: THREE.InstancedMesh;
  private edges: THREE.LineSegments;
  /** The meshes turned blue now, with the material each had; the blue copy of each material, made once. */
  private tinted = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private blues = new Map<THREE.Material, THREE.Material>();
  private blue(m: THREE.Material): THREE.Material {
    let b = this.blues.get(m);
    if (!b) {
      b = m.clone();
      const c = b as THREE.Material & { color?: THREE.Color; emissive?: THREE.Color; emissiveIntensity?: number };
      if (c.color) c.color.lerp(new THREE.Color(GLOW), 0.6);
      if (c.emissive) { c.emissive.setHex(GLOW); c.emissiveIntensity = 0.55; }
      this.blues.set(m, b);
    }
    return b;
  }
  /** Turn one object's meshes blue (null: put every material back). */
  tint(o: THREE.Object3D | null | undefined) {
    for (const [m, was] of this.tinted) m.material = was;
    this.tinted.clear();
    if (!o) return;
    o.traverse((x) => {
      const m = x as THREE.Mesh;
      if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || x.name === "__sandselect") return;
      this.tinted.set(m, m.material);
      m.material = Array.isArray(m.material) ? m.material.map((y) => this.blue(y)) : this.blue(m.material);
    });
  }
  /** For the check: how many meshes are blue now. */
  blueCount() { return this.tinted.size; }
  constructor() {
    this.group.name = "__sandselect";
    this.skin = new THREE.InstancedMesh(new THREE.BoxGeometry(1.04, 1.04, 1.04), new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.28, depthWrite: false }), CAP * 2);
    this.skin.count = 0;
    this.skin.frustumCulled = false;
    this.skin.renderOrder = 998;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Array(72).fill(0), 3));
    this.edges = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: GLOW, depthTest: false, transparent: true, opacity: 0.95 }));
    this.edges.frustumCulled = false;
    this.edges.renderOrder = 999;
    this.group.add(this.skin, this.edges);
    this.group.visible = false;
  }
  show(r: Lit | null) {
    this.group.visible = !!r;
    this.tint(r?.obj ?? null);
    if (!r) return;
    const m = new THREE.Matrix4();
    const cells = r.thing?.cells ?? [];
    this.skin.count = Math.min(cells.length, CAP * 2);
    for (let i = 0; i < this.skin.count; i++) { const [x, y, z] = cells[i]!; this.skin.setMatrixAt(i, m.makeTranslation(x + 0.5, y + 0.5, z + 0.5)); }
    this.skin.instanceMatrix.needsUpdate = true;
    this.edges.visible = !r.obj && (cells.length === 0 || cells.length > CAP * 2);
    this.box(r.box);
  }
  box(b: THREE.Box3) {
    const { min: a, max: c } = b;
    const p = (i: number, j: number, k: number) => [i ? c.x : a.x, j ? c.y : a.y, k ? c.z : a.z];
    const e = [[0, 0, 0, 1, 0, 0], [1, 0, 0, 1, 0, 1], [1, 0, 1, 0, 0, 1], [0, 0, 1, 0, 0, 0], [0, 1, 0, 1, 1, 0], [1, 1, 0, 1, 1, 1], [1, 1, 1, 0, 1, 1], [0, 1, 1, 0, 1, 0], [0, 0, 0, 0, 1, 0], [1, 0, 0, 1, 1, 0], [1, 0, 1, 1, 1, 1], [0, 0, 1, 0, 1, 1]];
    const pos = this.edges.geometry.attributes.position as THREE.BufferAttribute;
    e.forEach((s, i) => { pos.setXYZ(i * 2, ...(p(s[0]!, s[1]!, s[2]!) as [number, number, number])); pos.setXYZ(i * 2 + 1, ...(p(s[3]!, s[4]!, s[5]!) as [number, number, number])); });
    pos.needsUpdate = true;
  }
  dispose() {
    this.tint(null);
    for (const b of this.blues.values()) b.dispose();
    this.blues.clear();
    this.group.removeFromParent();
    this.skin.geometry.dispose(); (this.skin.material as THREE.Material).dispose();
    this.edges.geometry.dispose(); (this.edges.material as THREE.Material).dispose();
  }
}

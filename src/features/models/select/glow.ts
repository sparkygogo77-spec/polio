/**
 * 🎯 SANDSELECT's glow, in a file of its own so a Node test can light a mesh (tests/modelfiles.mjs).
 * 🖍 MARKNOTES (J, 13 Dec 2026): it wears the one selection look (`skin.ts`), in place of the blue tint (MODELFILES, 11 Dec).
 */
import * as THREE from "three";
import { CAP, type Thing } from "./things.ts";
import { SELECT_COLOUR, SKIN_NAME, selectSkin, wearSkin } from "./skin.ts";

/** What the glow needs of a lit thing: its box, its blocks (a world thing) or its object (a creature or part). */
export type Lit = { box: THREE.Box3; thing?: Pick<Thing, "cells">; obj?: THREE.Object3D };
export const GLOW = SELECT_COLOUR;

/** The glow on what is lit: a see-through skin over a creature or part, over a world thing's blocks, or over the box of one too big for that. */
export class Glow {
  readonly group = new THREE.Group();
  private mat = selectSkin();
  private skin: THREE.InstancedMesh;
  private big: THREE.Mesh;
  private worn: THREE.Mesh[] = [];
  private on: THREE.Object3D | null = null;
  constructor() {
    this.group.name = SKIN_NAME;
    this.skin = new THREE.InstancedMesh(new THREE.BoxGeometry(1.01, 1.01, 1.01), this.mat, CAP * 2);
    this.big = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.mat);
    const tick = () => { this.mat.uniforms.t!.value = performance.now() / 1000; };
    for (const m of [this.skin, this.big]) { m.frustumCulled = false; m.renderOrder = 998; m.raycast = () => {}; m.onBeforeRender = tick; }
    this.skin.count = 0;
    this.group.add(this.skin, this.big);
    this.group.visible = false;
  }
  /** Skin one object's meshes (null: take the skin off). */
  tint(o: THREE.Object3D | null | undefined) {
    if ((o ?? null) === this.on) return;
    for (const s of this.worn) s.removeFromParent();
    this.worn = o ? wearSkin(o, this.mat) : [];
    this.on = o ?? null;
  }
  /** For the check: how many meshes wear the skin now. */
  skinCount() { return this.worn.length; }
  show(r: Lit | null) {
    this.group.visible = !!r;
    this.tint(r?.obj ?? null);
    if (!r) return;
    const m = new THREE.Matrix4(), cells = r.thing?.cells ?? [], many = cells.length > CAP * 2;
    this.skin.count = many ? 0 : cells.length;
    for (let i = 0; i < this.skin.count; i++) { const [x, y, z] = cells[i]!; this.skin.setMatrixAt(i, m.makeTranslation(x + 0.5, y + 0.5, z + 0.5)); }
    this.skin.instanceMatrix.needsUpdate = true;
    this.big.visible = !r.obj && (cells.length === 0 || many);
    this.box(r.box);
  }
  box(b: THREE.Box3) {
    b.getCenter(this.big.position);
    b.getSize(this.big.scale).multiplyScalar(1.01).max(new THREE.Vector3(1e-3, 1e-3, 1e-3));
  }
  dispose() {
    this.tint(null);
    this.group.removeFromParent();
    this.skin.geometry.dispose(); this.skin.dispose(); this.big.geometry.dispose(); this.mat.dispose();
  }
}

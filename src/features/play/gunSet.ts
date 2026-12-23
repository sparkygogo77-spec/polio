/**
 * 🔨 ANVILFORGE: the gun in his hand wears what he set on the anvil: the parts he left on, each part's numbers, and a
 * torch that lights the world where he looks.
 */
import * as THREE from "three";
import { beamFor, lampFor } from "../models/anvil/partLook";
import { wearShape } from "../models/anvil/shape";
import { groupOf, handTune, slotOf, type HandTune, type PartKind, type Values } from "../models/anvil/forgeRules";
import { partBase, partOff, partValues, partWords } from "../models/anvil/tune";
import { rifleDefaults } from "./rifleDefaults";

export type Worn = { tune: HandTune; light: { values: Values; words: string } | null; /** a sight's own glowing dot, in the gun's space */ dot: THREE.Vector3 | null };
/** Puts his set on a loaded gun and says what the hand should do with it. */
export function wearSet(model: THREE.Object3D | null, url: string, name = url): Worn {
  let dot: THREE.Vector3 | null = null;
  model?.updateWorldMatrix(true, true);
  const off = partOff(url), on = new Map<string, { kind: PartKind; values: Values }>();
  model?.traverse((o) => {
    const s = slotOf(o.name);
    if (!s) return;
    if (s.kind === "Sight" && !off.includes("sight")) o.traverse((c) => { if (!dot && /^a_glow/i.test(c.name)) { const b = new THREE.Box3(), up = new THREE.Matrix4().copy(model.matrixWorld).invert(); c.updateWorldMatrix(true, true); c.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh) { m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld)); } }); if (!b.isEmpty()) dot = b.getCenter(new THREE.Vector3()).applyMatrix4(up); } });
    const g = groupOf(s.slot), values = { ...partBase(url, g), ...partValues(url, g) };
    o.visible = !off.includes(g);
    if (s.kind === "Laser") beamFor(o, values);
    if (o.visible) on.set(g, { kind: s.kind, values });
  });
  if (model) wearShape(model, url);
  const rail = [...on].find(([, p]) => p.kind === "Light" && p.values.width !== undefined) ?? [...on].find(([, p]) => p.kind === "Light");
  const tune = handTune({ ...rifleDefaults(name), ...partValues(url, "gun") }, [...on.values()]);
  return { tune, light: rail ? { values: rail[1].values, words: partWords(url, rail[0]) } : null, dot };
}

/** The torch in the world: from beside the eye along the look. */
export class HandLamp {
  private l: THREE.SpotLight | null = null;
  set(scene: THREE.Object3D, light: Worn["light"]) {
    if (!light) { if (this.l) this.l.intensity = 0; return; }
    if (!this.l) { this.l = new THREE.SpotLight(0xffffff, 0, 40, 0.4, 0.5, 1.4); this.l.name = "gun_lamp"; scene.add(this.l, this.l.target); }
    lampFor(this.l, null, light.values, light.words);
    this.l.intensity = this.l.userData.full as number;
  }
  aim(cam: THREE.Camera) {
    if (!this.l) return;
    const e = cam.matrixWorld;
    this.l.position.set(0.16, -0.14, -0.3).applyMatrix4(e);
    this.l.target.position.set(0, 0, -20).applyMatrix4(e);
    this.l.target.updateMatrixWorld();
  }
  get on() { return !!this.l && this.l.intensity > 0; }
}

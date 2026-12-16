/**
 * 🎭 DOOMBEAM (J, note 65, 15 Dec 2026: "missing my character shadow here, only my doom gauntlets have them"): your body's
 * shadow in first person. A blocky body the size of the game's player (8 by 32 pixels tall, arms and legs 4 wide) stands
 * at your feet and faces the way you look; you never see it (it draws nothing but its shadow), its arms and legs swing as
 * you walk. In third person the real body is there and this one steps aside.
 */
import * as THREE from "three";

const P = 1 / 16;
export class ShadowMe {
  readonly root = new THREE.Group();
  private parts: { arm: [THREE.Object3D, THREE.Object3D]; leg: [THREE.Object3D, THREE.Object3D]; head: THREE.Object3D };
  constructor() {
    this.root.name = "play_shadow_me";
    /* draws nothing (no colour, no depth) but still lands in the sun's shadow map */
    const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    const box = (w: number, h: number, d: number, x: number, y: number, pivot: number) => {
      const g = new THREE.Group(); g.position.set(x * P, (y + pivot) * P, 0);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w * P, h * P, d * P), mat); m.position.y = (h / 2 - pivot) * P; m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false;
      g.add(m); this.root.add(g); return g;
    };
    /* the game's player: legs 12, body 12, head 8 (pixels); arms hang from the shoulders */
    this.parts = {
      leg: [box(4, 12, 4, -2, 0, 12), box(4, 12, 4, 2, 0, 12)],
      head: box(8, 8, 8, 0, 24, 0),
      arm: [box(4, 12, 4, -6, 12, 12), box(4, 12, 4, 6, 12, 12)],
    };
    box(8, 12, 4, 0, 12, 0);
  }
  /** Feet, the way you face, how far you have walked (its swing) and whether to show. */
  set(feet: THREE.Vector3, yaw: number, walk: number, moving: number, shown: boolean) {
    this.root.visible = shown; if (!shown) return;
    this.root.position.copy(feet); this.root.rotation.y = yaw;
    const s = Math.sin(walk * Math.PI) * 0.75 * Math.min(1, moving);
    this.parts.leg[0].rotation.x = s; this.parts.leg[1].rotation.x = -s; this.parts.arm[0].rotation.x = -s * 0.8; this.parts.arm[1].rotation.x = s * 0.8;
  }
  dispose() { this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); }); ((this.root.children[0]?.children[0] as THREE.Mesh | undefined)?.material as THREE.Material | undefined)?.dispose(); this.root.removeFromParent(); }
}

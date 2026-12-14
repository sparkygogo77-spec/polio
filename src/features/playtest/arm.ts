/**
 * 🎬 ANIMPLAY (J, 3 Dec 2026: "my hand is gone"): your right arm in first person, the game's own (as 🔦 FPLAB3 measured
 * it for the Held view): the player model's arm, 4 × 12 × 4 px, placed by ItemInHandRenderer.renderPlayerArm at rest, so
 * it comes up from the lower right corner. One arm for every Play: the sandbox walk and Play's block world.
 *
 * The game draws the hand in its own 70° pass; here the arm is a child of the eye, widened by `fit` so it sits in the
 * same place on screen whatever the world's field of view is.
 */
import * as THREE from "three";
import { SkinArm } from "@/features/skins/body";
import { handScale } from "./fov";

const D = THREE.MathUtils.degToRad;

/** ItemInHandRenderer.renderPlayerArm at rest (no swing, fully equipped), then the arm part's pivot (-5, 2, 0) px. */
export function armRest(): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  const T = (x: number, y: number, z: number) => m.multiply(new THREE.Matrix4().makeTranslation(x, y, z));
  T(0.64000005, -0.6, -0.71999997);
  m.multiply(new THREE.Matrix4().makeRotationY(D(45)));
  T(-1, 3.6, 3.5);
  m.multiply(new THREE.Matrix4().makeRotationZ(D(120)));
  m.multiply(new THREE.Matrix4().makeRotationX(D(200)));
  m.multiply(new THREE.Matrix4().makeRotationY(D(-135)));
  T(5.6, 0, 0);
  T(-5 / 16, 2 / 16, 0);
  return m;
}

/** The arm's skin, pixel by pixel: skin down to the hand, the shirt's short sleeve at the shoulder. */
function armTexture(kind: "side" | "hand" | "sleeve") {
  const c = document.createElement("canvas");
  c.width = 4; c.height = kind === "side" ? 12 : 4;
  const g = c.getContext("2d")!;
  let seed = kind === "side" ? 11 : kind === "hand" ? 23 : 37;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < 4; x++) {
    const sleeve = kind === "sleeve" || (kind === "side" && y >= 8);
    const v = 0.9 + rnd() * 0.14;
    const [r, gg, b] = sleeve ? [0, 168, 168] : [198, 148, 119];
    g.fillStyle = `rgb(${Math.round(r * v)},${Math.round(gg * v)},${Math.round(b * v)})`;
    g.fillRect(x, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  return t;
}

export class GameArm {
  /** Add this to the camera. Its turn about x raises the arm (a held web). */
  readonly group = new THREE.Group();
  private mats: THREE.MeshLambertMaterial[];
  private cube: THREE.Mesh;
  private fistAt: THREE.Vector3;
  /** 🎭 SKINFIT: the arm of the skin you wear, where the plain arm stood. */
  private skin: SkinArm;

  /** `overlay`: drawn over the world whatever is in front of the eye (a wall the arm would poke into). `left`: this one is
   *  drawn mirrored, as your other arm. */
  constructor(overlay = false, left = false) {
    const side = armTexture("side"), end = armTexture("hand"), top = armTexture("sleeve");
    this.mats = [side, side, end, top, side, side].map((t) => new THREE.MeshLambertMaterial({ map: t, depthTest: !overlay, depthWrite: !overlay, fog: false }));
    const rest = armRest();
    const inner = new THREE.Group();
    inner.matrixAutoUpdate = false;
    inner.matrix.copy(rest);
    /* The cube runs -2..10 px down the arm from its pivot. */
    this.cube = new THREE.Mesh(new THREE.BoxGeometry(4 / 16, 12 / 16, 4 / 16), this.mats);
    this.cube.position.set(-1 / 16, 4 / 16, 0);
    this.cube.frustumCulled = false;
    if (overlay) this.cube.renderOrder = 999;
    /* the plain cube keeps the arm's place (its ends are measured on it); the skin is what shows. The game's arm hangs
       along +y with its back to +z: ours, turned half round x. */
    this.cube.visible = false;
    inner.add(this.cube);
    this.skin = new SkinArm(left ? 1 : -1, overlay, (left ? 1 : -1) / 16);
    this.skin.group.rotation.x = Math.PI;
    const side1 = new THREE.Group(); side1.scale.x = left ? -1 : 1; side1.add(this.skin.group); inner.add(side1);
    this.group.add(inner);
    this.group.name = "first-person arm";
    this.fistAt = new THREE.Vector3(-1 / 16, 9 / 16, 0).applyMatrix4(rest);
  }

  /** Keeps the arm where the game shows it, under a world view of `fov` degrees. */
  fit(fov: number) {
    const k = handScale(fov);
    if (Math.abs(this.group.scale.x - k) > 1e-4) this.group.scale.set(k, k, 1);
  }

  /** The fist in the world (where a held web leaves the hand). */
  fist(out: THREE.Vector3, cam: THREE.Camera): THREE.Vector3 {
    this.group.updateMatrix();
    return out.copy(this.fistAt).applyMatrix4(this.group.matrix).applyMatrix4(cam.matrixWorld);
  }

  /** Where the fist and the shoulder end are on screen, -1..1 across and up (tests: lower right, in from the edge). */
  onScreen(cam: THREE.Camera): { fist: [number, number]; root: [number, number] } {
    cam.updateMatrixWorld();
    this.group.updateMatrixWorld(true);
    const at = (y: number): [number, number] => {
      const v = new THREE.Vector3(-1 / 16, y, 0).applyMatrix4(this.cube.parent!.matrixWorld).project(cam);
      return [Math.round(v.x * 1000) / 1000, Math.round(v.y * 1000) / 1000];
    };
    return { fist: at(9 / 16), root: at(-2 / 16) };
  }

  dispose() {
    this.skin.dispose();
    this.group.removeFromParent();
    this.cube.geometry.dispose();
    for (const m of this.mats) { m.map?.dispose(); m.dispose(); }
  }
}

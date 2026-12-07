/**
 * 🏠 HUBPOLISH item 1b (J, 6 Dec 23:27: "they should ALL be shaded properly and accurate to the game with a light source
 * so it looks like they are out in the sun").
 *
 * One light rig for every Home model card (the still picture and the hover player alike): the game's daylight, a warm
 * sun high to the front-right that casts a soft shadow on the ground under the model, a blue-sky fill from above and a
 * brown ground bounce from below (Minecraft's overworld at noon, not a studio). The numbers sit in `SUN` so a test reads them.
 */
import * as THREE from "three";

export const SUN = {
  /** The sun's colour and strength, and where it stands (in body sizes from the middle: right, up, front). */
  colour: 0xfff4e0, strength: 3.2, at: [0.8, 1.9, 1.1] as const,
  /** The sky and the ground bounce. */
  sky: 0xbcd8ff, ground: 0x6b5236, fill: 1.25,
  /** How dark the shadow on the ground is (0 none, 1 black). */
  shadow: 0.38,
  exposure: 1.05,
};

/** Light a model's scene as daylight; `root` is the model (its meshes cast the shadow), `box` its body. */
export function sunRig(scene: THREE.Scene, root: THREE.Object3D, box: THREE.Box3) {
  const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const L = Math.max(size.length(), 1e-3);
  scene.add(new THREE.HemisphereLight(SUN.sky, SUN.ground, SUN.fill));
  const sun = new THREE.DirectionalLight(SUN.colour, SUN.strength);
  sun.position.set(mid.x + L * SUN.at[0], mid.y + L * SUN.at[1], mid.z + L * SUN.at[2]);
  sun.target.position.copy(mid);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02 * L;
  sun.shadow.radius = 3;
  const cam = sun.shadow.camera as THREE.OrthographicCamera;
  cam.left = cam.bottom = -L; cam.right = cam.top = L; cam.near = L * 0.1; cam.far = L * 6;
  scene.add(sun, sun.target);
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  /* The ground: only its shadow shows (the card's own background stays). */
  const ground = new THREE.Mesh(new THREE.CircleGeometry(L * 1.4, 48), new THREE.ShadowMaterial({ opacity: SUN.shadow }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(mid.x, box.min.y - L * 0.002, mid.z);
  ground.receiveShadow = true;
  ground.name = "hub-sun-ground";
  scene.add(ground);
}

/** A renderer set for the sun: soft shadows on, filmic tone, the game's exposure. */
export function sunRenderer(r: THREE.WebGLRenderer) {
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = SUN.exposure;
  r.outputColorSpace = THREE.SRGBColorSpace;
}

/** The same rig for the still card pictures (`poseTile`'s third argument). */
export const SUN_TILE = { id: "sun", scene: sunRig, renderer: sunRenderer };

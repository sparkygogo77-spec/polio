/**
 * ⚙ ENGINE (J, 29 Nov 2026: "give me a sun too like the game out far that lights up every workspace … far off in
 * space at one point i can look at. make it feel very similar or better").
 *
 * One sun for every model view and for Play: the same place in the sky everywhere (`SUN_DIR`, the direction Play's
 * light already came from), the game pack's noon colour, a disc J can look at, and shadows.
 *
 * Fast by doing less:
 * - the shadow map is drawn again only when something that casts moved (`stale`), never for a camera turn;
 * - its box is fitted to what is being looked at and moved in whole texels, so shadows stay sharp and do not swim;
 * - shells round the scene (a sky dome), glows and see-through parts do not cast.
 */
import * as THREE from "three";

/** Towards the sun, the same in every view (Play's own light: 30, 60, 20). */
export const SUN_DIR = new THREE.Vector3(30, 60, 20).normalize();
/** The pack's noon sun and ambient, linear (lightAndAmbientColors.glsl; the same numbers Play's Light Colors use). */
export const SUN_NOON = new THREE.Color(0.65 * 2.05, 0.55 * 2.05, 0.375 * 2.05);
/** How wide the disc is seen, degrees across (the game's sun is a few degrees; a real one is half a degree). */
const DISC_DEG = 5;
/** What "sideways" is measured from: up, or east when the sun stands (nearly) straight overhead or underfoot. */
const UP = new THREE.Vector3(0, 1, 0), EAST = new THREE.Vector3(1, 0, 0);

const DISC_VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
/* A bright core (over 1, so the bloom takes it) and a soft halo that fades to nothing. */
const DISC_FRAG = /* glsl */ `
uniform vec3 tint; uniform float power; varying vec2 vUv;
void main() {
  float d = length(vUv);
  float core = smoothstep(0.34, 0.30, d);
  float halo = pow(max(0.0, 1.0 - d), 3.0) * 0.55;
  float a = clamp(core + halo, 0.0, 1.0);
  if (a < 0.003) discard;
  gl_FragColor = vec4(tint * (core * power + halo * 1.6), a);
}`;

/** The sun J can look at: a bright disc with a soft halo. Put it in a scene and `placeSunDisc` it each frame. */
export function makeSunDisc(): THREE.Mesh {
  const max = Math.max(SUN_NOON.r, SUN_NOON.g, SUN_NOON.b);
  const tint = new THREE.Color(SUN_NOON.r / max, SUN_NOON.g / max, SUN_NOON.b / max);
  const disc = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({ vertexShader: DISC_VERT, fragmentShader: DISC_FRAG, uniforms: { tint: { value: tint }, power: { value: 9 } }, transparent: true, depthWrite: false, fog: false, toneMapped: false }),
  );
  disc.name = "__sunDisc";
  disc.frustumCulled = false;
  disc.renderOrder = -1;
  /* Looking for the part under the pointer never finds the sun. */
  disc.raycast = () => {};
  return disc;
}
/** Out far along the sun's direction from wherever the camera is, facing it, the same size in the sky at any distance. */
export function placeSunDisc(disc: THREE.Object3D, camera: THREE.PerspectiveCamera, dir: THREE.Vector3 = SUN_DIR) {
  const far = camera.far * 0.9;
  disc.position.copy(camera.position).addScaledVector(dir, far);
  disc.quaternion.copy(camera.quaternion);
  /* The bright core is the inner 0.32 of the square. */
  disc.scale.setScalar((far * Math.tan(THREE.MathUtils.degToRad(DISC_DEG / 2))) / 0.32);
  disc.updateMatrixWorld();
}

/** 🧹 SANDFIX: the shortest time between two draws of the shadow map (about 20 a second). */
export const SHADOW_GAP = 50;
export type SunStats ={ shadowDraws: number; mapSize: number; half: number; casting: number };

export class Sun {
  /** Towards this view's sun (`SUN_DIR` until the sandbox's hour moves it: 🔨 ANVILFORGE, engine/day.ts). */
  readonly dir = SUN_DIR.clone();
  readonly light = new THREE.DirectionalLight(0xffffff, 1);
  /** The disc in the sky: it rides with the camera, so it is always "out far". */
  readonly disc: THREE.Mesh;
  /** Something that casts moved: the next frame draws the shadow map again. */
  stale = true;
  shadowDraws = 0;
  private half = 0;
  private centre = new THREE.Vector3();
  private depth = 0;
  private tmp = new THREE.Vector3();
  private right = new THREE.Vector3();
  private upv = new THREE.Vector3();
  /** Dressed, but not in the sun's scene yet. Let go of as soon as they are seen in it: from then on the scene counts them. */
  private loose = new Set<THREE.Object3D>();
  /** Where the sun stood when `loose` was last looked through: what was dressed there is not taken along to another scene. */
  private home: THREE.Object3D | null = null;

  constructor(readonly mapSize = 2048) {
    const max = Math.max(SUN_NOON.r, SUN_NOON.g, SUN_NOON.b);
    this.light.color.setRGB(SUN_NOON.r / max, SUN_NOON.g / max, SUN_NOON.b / max);
    this.light.name = "__sun";
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(mapSize, mapSize);
    this.light.shadow.bias = -0.0004;
    this.light.shadow.normalBias = 0.03;
    this.light.shadow.radius = 2;
    this.disc = makeSunDisc();
    /* Its own basis: sideways and up across the light, for moving the box in whole texels. */
    this.basis();
  }
  private basis() { this.right.crossVectors(Math.abs(this.dir.y) > 0.99 ? EAST : UP, this.dir).normalize(); this.upv.crossVectors(this.dir, this.right).normalize(); }
  /** The sun (or the moon) somewhere else in the sky: the light, its shadows and the disc go with it. */
  aim(dir: THREE.Vector3, colour: THREE.Color, moon = false) {
    this.dir.copy(dir).normalize(); this.basis();
    this.half = 0; /* the shadow box is fitted again */
    this.light.position.copy(this.light.target.position).addScaledVector(this.dir, Math.max(1, this.depth));
    this.light.updateMatrixWorld();
    const u = (this.disc.material as THREE.ShaderMaterial).uniforms;
    (u.tint!.value as THREE.Color).copy(colour); u.power!.value = moon ? 1.4 : 9;
    this.stale = true;
  }

  /** Adds the light, its target and the disc to a scene. */
  addTo(scene: THREE.Scene) { scene.add(this.light, this.light.target, this.disc); this.settle(); }
  /** Whether `o` hangs somewhere under a thing that `is` says yes to. */
  private under(o: THREE.Object3D, is: (p: THREE.Object3D) => boolean): boolean {
    for (let p = o.parent; p; p = p.parent) if (is(p)) return true;
    return false;
  }
  /** Lets go of the loose ones that have come into the sun's scene or stand in another, and of all of them when the sun has left its scene. */
  private settle() {
    const scene = this.light.parent;
    if (scene !== this.home) { if (this.home) this.loose.clear(); this.home = scene; }
    if (scene && this.loose.size) for (const o of this.loose) if (o === scene || this.under(o, (p) => p === scene || (p as THREE.Scene).isScene)) this.loose.delete(o);
  }

  /**
   * Which parts cast and take shadows. A shell round everything (a sky), a glow, a see-through part or a light of its
   * own does not cast; everything takes shadows.
   */
  dress(root: THREE.Object3D) {
    root.updateMatrixWorld(true);
    const all = new THREE.Box3().setFromObject(root), whole = all.getSize(new THREE.Vector3());
    const box = new THREE.Box3(), size = new THREE.Vector3();
    let meshes = 0;
    root.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes++; });
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      const glow = mats.some((x) => {
        const s = x as THREE.MeshStandardMaterial;
        const lit = !!s.emissive && s.emissive.getHex() !== 0 && (s.emissiveIntensity ?? 1) > 0;
        return x.transparent || x.blending === THREE.AdditiveBlending || (lit && (!!s.color && s.color.getHex() === 0 || (s.emissiveIntensity ?? 1) > 1));
      });
      /* Its own box, without the parts that hang off it: a torso that carries its limbs is no shell. A skinned mesh is
         where its bones put it and an instanced one where all its copies are, not where the geometry says. */
      const own = m as THREE.SkinnedMesh | THREE.InstancedMesh;
      if ((own as THREE.SkinnedMesh).isSkinnedMesh || (own as THREE.InstancedMesh).isInstancedMesh) { if (!own.boundingBox) own.computeBoundingBox(); box.copy(own.boundingBox!); }
      else { m.geometry.computeBoundingBox(); box.copy(m.geometry.boundingBox!); }
      box.applyMatrix4(m.matrixWorld).getSize(size);
      const shell = meshes > 1 && size.x > 0.9 * whole.x && size.y > 0.9 * whole.y && size.z > 0.9 * whole.z;
      m.castShadow = !glow && !shell;
      m.receiveShadow = !glow;
    });
    this.settle(); /* first, so a sun that has just moved does not drop this one with the old */
    this.loose.add(root);
    this.settle();
    this.stale = true;
  }

  /**
   * Fits the shadow box round `centre` (what is looked at), `half` wide, deep enough for everything inside `reach` of
   * it to cast into it. Moves in whole texels; says "stale" only when the box really changed.
   */
  fit(centre: THREE.Vector3, half: number, reach: number) {
    const cam = this.light.shadow.camera;
    /* Sizes in steps of a quarter, so zooming a little does not redraw the map every frame. */
    const h = Math.max(1, 2 ** (Math.ceil(Math.log2(Math.max(half, 0.01)) * 4) / 4));
    const texel = (2 * h) / this.mapSize;
    const x = Math.round(centre.dot(this.right) / texel) * texel, y = Math.round(centre.dot(this.upv) / texel) * texel, z = centre.dot(this.dir);
    const c = this.tmp.set(0, 0, 0).addScaledVector(this.right, x).addScaledVector(this.upv, y).addScaledVector(this.dir, z);
    const depth = Math.max(reach, h) * 2 + 2;
    /* Along the light it only matters when it has gone a tenth of the depth: the picture is the same. */
    const same = h === this.half && Math.abs(depth - this.depth) < 1e-6 && Math.abs(x - this.centre.dot(this.right)) < texel / 2 && Math.abs(y - this.centre.dot(this.upv)) < texel / 2 && Math.abs(z - this.centre.dot(this.dir)) < depth * 0.1;
    if (same) return;
    this.half = h; this.depth = depth; this.centre.copy(c);
    cam.left = -h; cam.right = h; cam.top = h; cam.bottom = -h; cam.near = 0.5; cam.far = depth * 2 + 1;
    cam.updateProjectionMatrix();
    this.light.target.position.copy(c);
    this.light.position.copy(c).addScaledVector(this.dir, depth);
    this.light.target.updateMatrixWorld();
    this.light.updateMatrixWorld();
    this.stale = true;
  }

  /** Before a frame: the disc out far where the camera looks from, and whether the shadow map is drawn again. */
  frame(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera) {
    placeSunDisc(this.disc, camera, this.dir);
    this.settle();
    renderer.shadowMap.autoUpdate = false;
    /* 🧹 SANDFIX (J, 6 Dec: "find whats making the sandbox so laggy its not even many creatures"): the map was drawn
       again on every frame something moved (a second full pass of the world and every body, 60 times a second). It is
       drawn at most every SHADOW_GAP ms; a draw held back stays `stale` and `pending` tells the view to come back for it. */
    const now = performance.now();
    if (this.stale && this.light.castShadow && now - this.lastShadow < SHADOW_GAP) { this.pending = true; return; }
    if (this.stale && this.light.castShadow) { renderer.shadowMap.needsUpdate = true; this.shadowDraws++; this.lastShadow = now; }
    this.stale = false;
    this.pending = false;
  }
  /** A shadow draw was held back by the gap: the view keeps drawing frames until it goes through. */
  pending = false;
  private lastShadow = 0;

  /**
   * How many parts cast now, counted when asked: right after a guest comes, goes or is dressed again. All of the sun's
   * scene, and what was dressed but is not in it yet; each part once.
   */
  get casting(): number {
    let n = 0;
    const count = (o: THREE.Object3D) => { if ((o as THREE.Mesh).isMesh && o.castShadow) n++; };
    this.settle();
    this.light.parent?.traverse(count);
    for (const root of this.loose) if (!this.under(root, (p) => this.loose.has(p))) root.traverse(count);
    return n;
  }

  stats(): SunStats { return { shadowDraws: this.shadowDraws, mapSize: this.mapSize, half: this.half, casting: this.casting }; }

  dispose() {
    this.loose.clear(); this.home = null;
    this.light.shadow.map?.dispose();
    this.disc.geometry.dispose();
    (this.disc.material as THREE.Material).dispose();
    this.light.removeFromParent(); this.light.target.removeFromParent(); this.disc.removeFromParent();
  }
}

/**
 * ⚙ ENGINE: how sharp a view is drawn, so it keeps the frame rate. Give it each frame's time; it answers a pixel ratio
 * between `min` and `max`: down a step when frames run slow for a while, up again when there is room.
 */
/** 🔦 LABFIX (J, 16 Dec 2026: "the quality is low"): views are drawn at full sharpness by default; the old step-down that
 * keeps the frame rate is the switch "auto" (`localStorage["polio.quality.v1"] = "auto"`, or `setQuality("auto")`). */
let quality: "full" | "auto" | null = null;
export const qualityNow = (): "full" | "auto" => (quality ??= (() => { try { return localStorage.getItem("polio.quality.v1") === "auto" ? "auto" : "full"; } catch { return "full"; } })());
export function setQuality(q: "full" | "auto") { quality = q; try { localStorage.setItem("polio.quality.v1", q); } catch { /* this visit */ } }
export class Pace {
  ratio: number;
  private slow = 0;
  private quick = 0;
  /** The most this view may ever draw with, whatever the screen: a phone's view sets it lower (phone/home/light.ts). */
  cap = 2;
  constructor(public max: number, readonly min = 0.6, readonly target = 1000 / 58) { this.ratio = max; }
  /** The window is on a screen with other pixels: the most it may draw now. A view that was eased down stays so. True when it changed. */
  limit(max: number): boolean {
    max = Math.min(max, this.cap);
    if (!(max > 0) || max === this.max) return false;
    this.ratio = this.ratio >= this.max ? max : Math.min(this.ratio, max);
    this.max = max; this.slow = this.quick = 0;
    return true;
  }
  /** `ms`: the time since the last drawn frame. Returns true when the ratio changed. */
  tick(ms: number): boolean {
    if (qualityNow() === "full") { if (this.ratio === this.max) return false; this.ratio = this.max; return true; }
    if (!(ms > 0) || ms > 400) return false;
    if (ms > this.target * 1.25) { this.slow++; this.quick = 0; } else if (ms < this.target * 1.05) { this.quick++; this.slow = Math.max(0, this.slow - 1); }
    if (this.slow >= 20 && this.ratio > this.min) { this.ratio = Math.max(this.min, this.ratio * 0.85); this.slow = 0; return true; }
    /* Up only after two steady seconds, and slowly: no see-sawing. */
    if (this.quick >= 120 && this.ratio < this.max) { this.ratio = Math.min(this.max, this.ratio * 1.1); this.quick = 0; return true; }
    return false;
  }
}

/** ⚙ ENGINE: is this element on the screen (in the window, with a size, the tab showing)? Calls back on every change. */
export function watchInFrame(el: HTMLElement, on: (inFrame: boolean) => void): () => void {
  let seen = true, shown = !document.hidden, last: boolean | null = null, styled = true;
  const say = () => { const now = seen && shown; if (now !== last) { last = now; on(now); } };
  const io = typeof IntersectionObserver === "function" ? new IntersectionObserver((es) => { for (const e of es) seen = e.isIntersecting; say(); }, { rootMargin: "64px" }) : null;
  io?.observe(el);
  const vis = () => { shown = !document.hidden && styled; say(); };
  document.addEventListener("visibilitychange", vis);
  /* Hidden by a style (Play veils the model views while it is open): the observer does not see that, so ask now and then. */
  const check = () => {
    const ok = typeof el.checkVisibility === "function" ? el.checkVisibility({ visibilityProperty: true }) : true;
    if (ok !== styled) { styled = ok; shown = !document.hidden && styled; say(); }
  };
  const ask = window.setInterval(check, 400);
  /* The veils that hide a view are style sheets put in the head: seen the moment one comes or goes, so a swap is instant. */
  const mo = typeof MutationObserver === "function" ? new MutationObserver(check) : null;
  mo?.observe(document.head, { childList: true });
  return () => { io?.disconnect(); mo?.disconnect(); document.removeEventListener("visibilitychange", vis); window.clearInterval(ask); };
}

/**
 * THE STUDIO'S ONE 3D VIEW. Made once and kept for the window's life: tabs, lists and drags move round it. It draws only
 * when something moved. A new size is taken just before the next frame (lateSize), so a drag never paints an empty canvas,
 * and a new model takes the old one's place only once it is ready to draw.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { lateSize, watchDpr } from "@/core/lib/lateSize";
import { isView } from "./data";
import { letGo, watchContext } from "@/features/hub/floor/contextCare";

export interface View { at: [number, number, number]; to: [number, number, number] }
export interface Shown { clips: string[]; faces: number; size: [number, number, number] }

const triple = (v: THREE.Vector3): [number, number, number] => [v.x, v.y, v.z];

export class StudioStage {
  readonly renderer = new THREE.WebGLRenderer({ antialias: true });
  /** For the tests: how often it drew, and how often it took a size. */
  readonly counts = { draws: 0, sizes: 0 };
  onView: ((v: View) => void) | null = null;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(40, 1, 0.01, 1000);
  private readonly controls: OrbitControls;
  private readonly grid = new THREE.GridHelper(1, 16, 0x3a4650, 0x222a31);
  private readonly late = lateSize(() => this.takeSize(), () => this.ask());
  private readonly stops: (() => void)[] = [];
  private env: THREE.WebGLRenderTarget | null = null;
  private model: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private clips: THREE.AnimationClip[] = [];
  private action: THREE.AnimationAction | null = null;
  private frame = 0;
  private last = 0;
  private turn = 0;
  private gone = false;
  playing = true;

  constructor(private readonly host: HTMLElement) {
    const el = this.renderer.domElement;
    el.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
    el.dataset.studioCanvas = "";
    host.appendChild(el);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.scene.background = new THREE.Color(0x14191e);
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(3, 5, 4);
    this.scene.add(sun, this.grid);
    this.camera.position.set(1.6, 1.1, 2.2);
    this.light();
    this.controls = new OrbitControls(this.camera, el);
    this.controls.enableDamping = true;
    this.controls.addEventListener("change", () => this.ask());
    this.controls.addEventListener("end", () => this.onView?.(this.view()));
    const box = new ResizeObserver(() => this.late.mark());
    box.observe(host);
    const care = watchContext(el, { onRestored: () => { this.light(); this.late.mark(); } });
    this.lost = care.lost;
    const seen = () => { if (document.visibilityState === "visible") this.ask(); };
    document.addEventListener("visibilitychange", seen);
    this.stops.push(() => box.disconnect(), care.stop, watchDpr(() => this.late.mark()), () => document.removeEventListener("visibilitychange", seen));
    this.late.mark();
  }
  private readonly lost: () => boolean;

  /** The soft room light; drawn on the graphics card, so made again if the card took the view away. */
  private light() {
    const pm = new THREE.PMREMGenerator(this.renderer), room = new RoomEnvironment();
    this.env?.dispose();
    this.env = pm.fromScene(room, 0.04);
    this.scene.environment = this.env.texture;
    room.dispose(); pm.dispose();
  }
  private takeSize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.counts.sizes++;
  }
  private ask() { if (!this.frame && !this.gone) this.frame = requestAnimationFrame((t) => this.draw(t)); }
  private draw(t: number) {
    this.frame = 0;
    if (this.gone || this.lost()) return;
    const dt = Math.min(0.1, (t - (this.last || t)) / 1000), moving = this.playing && !!this.action;
    this.last = moving ? t : 0;
    this.late.settle();
    this.controls.update(); // asks for the next frame by itself while it is still gliding
    if (moving) this.mixer?.update(dt);
    this.renderer.render(this.scene, this.camera);
    this.counts.draws++;
    if (moving) this.ask();
  }

  /** Puts a .glb in the view. Answers null when a later one was asked for meanwhile. */
  async show(bytes: ArrayBuffer, view?: View | null): Promise<Shown | null> {
    const mine = ++this.turn;
    const got = await new GLTFLoader().parseAsync(bytes, "");
    if (mine !== this.turn || this.gone) { free(got.scene); return null; }
    got.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(got.scene, true);
    if (box.isEmpty()) { free(got.scene); throw new Error("There is nothing to see in that model"); }
    await this.renderer.compileAsync(got.scene, this.camera, this.scene).catch(() => {});
    if (mine !== this.turn || this.gone) { free(got.scene); return null; }
    this.clear();
    this.model = got.scene;
    this.scene.add(got.scene);
    this.clips = got.animations;
    if (this.clips.length) this.mixer = new THREE.AnimationMixer(got.scene);
    this.box = box;
    const size = box.getSize(new THREE.Vector3()), reach = Math.max(size.x, size.y, size.z) || 1;
    this.grid.scale.setScalar(reach * 2.4);
    this.grid.position.set((box.min.x + box.max.x) / 2, box.min.y, (box.min.z + box.max.z) / 2);
    this.camera.near = reach / 200; this.camera.far = reach * 60;
    this.camera.updateProjectionMatrix();
    if (isView(view)) { this.camera.position.set(...view.at); this.controls.target.set(...view.to); this.ask(); } else this.fit();
    this.play(this.clips.findIndex((c) => /idle/i.test(c.name)));
    return { clips: this.clips.map((c, i) => c.name || `Clip ${i + 1}`), faces: facesOf(got.scene), size: triple(size) };
  }
  private box = new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.5), new THREE.Vector3(0.5, 1, 0.5));

  /** The whole model in the view, from the front and a little above. */
  fit() {
    const ball = this.box.getBoundingSphere(new THREE.Sphere());
    const half = THREE.MathUtils.degToRad(this.camera.fov / 2), wide = Math.atan(Math.tan(half) * this.camera.aspect);
    const far = (ball.radius || 1) / Math.sin(Math.min(half, wide)) * 1.05;
    this.controls.target.copy(ball.center);
    this.camera.position.copy(ball.center).add(new THREE.Vector3(0.55, 0.35, 0.8).normalize().multiplyScalar(far));
    this.ask();
    this.onView?.(this.view());
  }
  view(): View { return { at: triple(this.camera.position), to: triple(this.controls.target) }; }
  /** Plays one clip round and round; -1 stands still. */
  play(i: number) {
    this.action?.stop();
    const clip = this.clips[i];
    this.action = clip && this.mixer ? this.mixer.clipAction(clip).reset().play() : null;
    this.mixer?.update(0); // its first pose shows even while paused
    this.last = 0;
    this.ask();
  }
  setPlaying(on: boolean) { this.playing = on; this.last = 0; this.ask(); }
  setGrid(on: boolean) { this.grid.visible = on; this.ask(); }

  private clear() {
    this.mixer?.stopAllAction();
    if (this.model) { this.mixer?.uncacheRoot(this.model); this.model.removeFromParent(); free(this.model); }
    this.model = this.mixer = this.action = null;
    this.clips = [];
  }
  dispose() {
    if (this.gone) return;
    this.gone = true;
    cancelAnimationFrame(this.frame);
    this.stops.forEach((f) => f());
    this.controls.dispose();
    this.clear();
    this.grid.geometry.dispose(); (this.grid.material as THREE.Material).dispose();
    this.env?.dispose();
    this.renderer.domElement.remove();
    letGo(this.renderer);
  }
}

function facesOf(root: THREE.Object3D) {
  let n = 0;
  root.traverse((o) => { const g = (o as THREE.Mesh).isMesh ? (o as THREE.Mesh).geometry : null; if (g) n += (g.index?.count ?? g.attributes.position?.count ?? 0) / 3; });
  return Math.round(n);
}
/** Gives back everything a model put on the graphics card. */
function free(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isMesh && !(o as THREE.Line).isLine && !(o as THREE.Points).isPoints) return;
    m.geometry.dispose();
    m.skeleton?.dispose();
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      for (const v of Object.values(mat)) if ((v as THREE.Texture | null)?.isTexture) { (v as THREE.Texture).dispose(); ((v as THREE.Texture).source.data as ImageBitmap | null)?.close?.(); }
      mat.dispose();
    }
  });
}

/**
 * 🎮 PLAYTEST part 2: the playable web swing, drawn. All the physics is in `physics.ts`; this file only draws blocks,
 * the line and the anchor, and turns the mouse and keys into an Input.
 *
 * Click to take the mouse (pointer lock), WASD walk, Ctrl sprint, Space jump, hold left click to shoot a web at the
 * crosshair and keep the line, let go to drop it, Shift or the right button reels in, R starts the scene again,
 * Esc gives the mouse back.
 */
import * as THREE from "three";
import {
  type Input, type Player, type Scene, type SceneName, type Vec3,
  STEPS_PER_SECOND, eyeOf, lookDir, readout, scene, startPlayer, step,
} from "./physics";

/** Mouse turn, radians per pixel (about Minecraft's default sensitivity). */
const TURN = 0.0024;
const LINE_GREEN = 0x5dffa8;

/** A canvas texture of one block with its edge lines: the grid J asked for on every face. */
function blockTexture(fill: string, line: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = fill; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = line; g.lineWidth = 3; g.strokeRect(1.5, 1.5, 61, 61);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.anisotropy = 4;
  return t;
}

export class PlayStage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene3 = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(70, 1, 0.05, 600);
  scene: Scene;
  player: Player;
  /** What is held now. Tests may set `script` to drive it instead of the mouse and keys. */
  input: Input;
  script: Input | null = null;
  private keys = new Set<string>();
  private buttons = 0;
  private world = new THREE.Group();
  private line: THREE.Mesh;
  private pad: THREE.Mesh;
  private raf = 0;
  private ro: ResizeObserver;
  private acc = 0;
  private last = 0;
  private disposed = false;
  private textures: THREE.Texture[] = [];

  constructor(private host: HTMLElement, name: SceneName) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    const el = this.renderer.domElement;
    el.style.cssText = "display:block;width:100%;height:100%;cursor:crosshair";
    el.setAttribute("data-playtest-canvas", "");
    host.appendChild(el);
    this.scene3.background = new THREE.Color(0x8fb8e8);
    this.scene3.fog = new THREE.Fog(0x8fb8e8, 60, 220);
    this.scene3.add(new THREE.HemisphereLight(0xffffff, 0x556070, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(30, 60, 20);
    this.scene3.add(sun);
    this.scene3.add(this.world);
    this.scene3.add(this.camera);
    this.line = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 1), new THREE.MeshBasicMaterial({ color: LINE_GREEN }));
    this.line.visible = false;
    this.pad = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshBasicMaterial({ color: LINE_GREEN }));
    this.pad.visible = false;
    this.scene3.add(this.line, this.pad);
    this.scene = scene(name);
    this.player = startPlayer(this.scene);
    this.input = { yaw: this.player.yaw, pitch: this.player.pitch };
    this.build();

    el.addEventListener("mousedown", this.onDown);
    el.addEventListener("contextmenu", this.onMenu);
    window.addEventListener("mouseup", this.onUp);
    window.addEventListener("mousemove", this.onMove);
    window.addEventListener("keydown", this.onKey);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.last = performance.now();
    const tick = (now: number) => {
      if (this.disposed) return;
      this.acc += Math.min(0.1, (now - this.last) / 1000);
      this.last = now;
      const dt = 1 / STEPS_PER_SECOND;
      while (this.acc >= dt) { step(this.scene.world, this.player, this.script ?? this.heldInput(), dt); this.acc -= dt; }
      this.draw();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  /** Another scene (or the same one again: R). */
  load(name: SceneName) {
    this.scene = scene(name);
    this.reset();
    this.build();
  }
  reset() {
    this.player = startPlayer(this.scene);
    this.input = { yaw: this.player.yaw, pitch: this.player.pitch };
  }
  readout() { return { ...readout(this.player), note: this.player.note, held: this.player.line?.kind ?? null }; }
  locked() { return document.pointerLockElement === this.renderer.domElement; }

  private heldInput(): Input {
    const k = this.keys;
    return {
      yaw: this.input.yaw, pitch: this.input.pitch,
      forward: k.has("KeyW"), back: k.has("KeyS"), left: k.has("KeyA"), right: k.has("KeyD"),
      jump: k.has("Space"), sprint: k.has("ControlLeft") || k.has("ControlRight"),
      fire: this.locked() && (this.buttons & 1) === 1,
      reel: k.has("ShiftLeft") || k.has("ShiftRight") || (this.buttons & 2) === 2,
    };
  }

  private build() {
    for (const c of [...this.world.children]) { this.world.remove(c); (c as THREE.Mesh).geometry?.dispose(); }
    for (const t of this.textures) t.dispose();
    const ground = blockTexture("#6f9e58", "#577f44");
    ground.repeat.set(240, 240);
    const stoneA = blockTexture("#8a8d92", "#55585d"), stoneB = blockTexture("#a3a6ab", "#6a6d72");
    this.textures = [ground, stoneA, stoneB];
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshLambertMaterial({ map: ground }));
    floor.rotation.x = -Math.PI / 2;
    this.world.add(floor);
    /* One cube per block, so every face shows the 1-block lines. */
    const cells: { p: Vec3; tone: number }[] = [];
    const seen = new Set<string>();
    for (const b of this.scene.boxes)
      for (let x = b.min[0]; x < b.max[0]; x++) for (let y = b.min[1]; y < b.max[1]; y++) for (let z = b.min[2]; z < b.max[2]; z++) {
        const key = `${x},${y},${z}`;
        if (seen.has(key)) continue;
        seen.add(key);
        cells.push({ p: [x, y, z], tone: b.tone ?? 0 });
      }
    const cube = new THREE.BoxGeometry(1, 1, 1);
    for (const tone of [0, 1]) {
      const mine = cells.filter((c) => c.tone === tone);
      if (!mine.length) continue;
      const mesh = new THREE.InstancedMesh(cube, new THREE.MeshLambertMaterial({ map: tone ? stoneB : stoneA }), mine.length);
      const m = new THREE.Matrix4();
      mine.forEach((c, i) => mesh.setMatrixAt(i, m.makeTranslation(c.p[0] + 0.5, c.p[1] + 0.5, c.p[2] + 0.5)));
      this.world.add(mesh);
    }
  }

  private draw() {
    const p = this.player;
    const eye = eyeOf(p);
    this.camera.position.set(eye[0], eye[1], eye[2]);
    const f = lookDir(p.yaw, p.pitch);
    this.camera.lookAt(eye[0] + f[0], eye[1] + f[1], eye[2] + f[2]);
    this.camera.updateMatrixWorld();
    /* The line from the right hand, low in the view (as the takes draw it), to the anchor (or as far as it has flown). */
    const ln = p.line;
    if (ln) {
      const hand = new THREE.Vector3(0.32, -0.28, -0.5).applyMatrix4(this.camera.matrixWorld);
      const anchor = new THREE.Vector3(...ln.anchor);
      const end = ln.kind === "flying" ? hand.clone().lerp(anchor, Math.min(1, ln.flown / ln.distance)) : anchor;
      const len = hand.distanceTo(end);
      this.line.visible = len > 0.01;
      this.line.position.copy(hand).lerp(end, 0.5);
      this.line.scale.set(1, 1, len);
      this.line.lookAt(end);
      this.pad.visible = ln.kind === "held";
      this.pad.position.copy(anchor);
    } else { this.line.visible = false; this.pad.visible = false; }
    this.renderer.render(this.scene3, this.camera);
  }

  private resize() {
    const r = this.host.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private onDown = (e: MouseEvent) => {
    if (!this.locked()) { this.renderer.domElement.requestPointerLock?.(); return; }
    this.buttons = e.buttons;
  };
  private onUp = (e: MouseEvent) => { this.buttons = e.buttons; };
  private onMenu = (e: Event) => e.preventDefault();
  private onMove = (e: MouseEvent) => {
    if (!this.locked()) return;
    this.input.yaw -= e.movementX * TURN;
    this.input.pitch = Math.max(-1.55, Math.min(1.55, this.input.pitch - e.movementY * TURN));
  };
  private onKey = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement)?.closest?.("input,textarea,[contenteditable]")) return;
    if (e.code === "KeyR") { this.reset(); return; }
    if (["KeyW", "KeyA", "KeyS", "KeyD", "Space", "ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight"].includes(e.code)) {
      this.keys.add(e.code);
      if (this.locked() || e.code === "Space") e.preventDefault();
    }
  };
  private onKeyUp = (e: KeyboardEvent) => { this.keys.delete(e.code); };
  private onBlur = () => { this.keys.clear(); this.buttons = 0; };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    if (this.locked()) document.exitPointerLock();
    const el = this.renderer.domElement;
    el.removeEventListener("mousedown", this.onDown);
    el.removeEventListener("contextmenu", this.onMenu);
    window.removeEventListener("mouseup", this.onUp);
    window.removeEventListener("mousemove", this.onMove);
    window.removeEventListener("keydown", this.onKey);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    this.ro.disconnect();
    this.scene3.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mat = m.material as THREE.Material | undefined; mat?.dispose?.(); });
    for (const t of this.textures) t.dispose();
    this.renderer.dispose();
    el.remove();
  }
}


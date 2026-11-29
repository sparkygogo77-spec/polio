/**
 * 🎮 PLAYTEST: the sandbox, drawn. All the physics is in `physics.ts`; this file draws blocks, the lines, the moon,
 * and turns the mouse and keys into an Input.
 *
 * Round 2 (J, 28 Nov 2026): it sits in the model workspace over the Builder's own background (the canvas is clear:
 * the nebula, or the background J chose, shows through; the sky only goes black with stars on the way to the moon).
 * Keys: click takes the mouse · WASD · double-tap W sprint (Ctrl too) · Shift crouch (hold to charge a super jump) ·
 * Space jump · double-tap Space flight · left hold web swing · right hold web zip · E reel · Q flip · R again.
 */
import * as THREE from "three";
import {
  type Input, type Player, type Scene, type SceneName, type Vec3,
  MOON, STEPS_PER_SECOND, TUNE, eyeOf, lookOf, readout, scene, startPlayer, step, upOf,
} from "./physics";
import { ShaderChain, loadShade } from "./shaders";

/** Mouse turn, radians per pixel. */
const TURN = 0.0024;
/** Two taps this close together are a double-tap, seconds (Minecraft: 7 ticks). */
const DOUBLE_TAP = 0.3;
const LINE_GREEN = 0x5dffa8;
/** The sky is clear (the Builder shows) up to here, then fades to black with stars by the second height (moon.md). */
const SKY_FADE = [320, 600] as const;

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
  readonly camera = new THREE.PerspectiveCamera(70, 1, 0.05, 6000);
  scene: Scene;
  player: Player;
  /** Where the mouse looks. */
  input: Input;
  /** Tests may set this to drive the player instead of the mouse and keys. */
  script: Input | null = null;
  /** Latched by double-taps. */
  sprintOn = false;
  flyOn = false;
  private keys = new Set<string>();
  private buttons = 0;
  private lastTap: Record<string, number> = {};
  private world = new THREE.Group();
  private far = new THREE.Group();
  private stars: THREE.Points;
  private line: THREE.Mesh;
  private zipLine: THREE.Mesh;
  private pad: THREE.Mesh;
  private raf = 0;
  private ro: ResizeObserver;
  private acc = 0;
  private last = 0;
  private disposed = false;
  private textures: THREE.Texture[] = [];
  /** 🌈 SHADERS: J's pack's effects, rebuilt (shaders.ts). */
  readonly shaders: ShaderChain;
  private solid: THREE.Object3D[] = [];
  private lastFrame = 0;

  constructor(private host: HTMLElement, name: SceneName) {
    /* A clear canvas: the Builder's background is the sky. */
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x000000, 0);
    const el = this.renderer.domElement;
    el.style.cssText = "display:block;width:100%;height:100%;cursor:crosshair";
    el.setAttribute("data-playtest-canvas", "");
    host.appendChild(el);
    const hemi = new THREE.HemisphereLight(0xcfd8ff, 0x3a2f55, 1.7);
    this.scene3.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(30, 60, 20);
    this.scene3.add(sun, sun.target, this.world, this.far, this.camera);
    loadShade();
    this.shaders = new ShaderChain(this.renderer, this.scene3, this.camera, sun, hemi);
    const thin = () => new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 1), new THREE.MeshBasicMaterial({ color: LINE_GREEN }));
    this.line = thin(); this.zipLine = thin();
    this.pad = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshBasicMaterial({ color: LINE_GREEN }));
    /* Stars at infinity: they ride with the eyes (MOON round 2) and show as the sky goes black. */
    const sp = new Float32Array(2200 * 3);
    for (let i = 0; i < 2200; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      sp.set([r * Math.cos(a) * 4000, u * 4000, r * Math.sin(a) * 4000], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.scene3.add(this.line, this.zipLine, this.pad, this.stars);
    this.scene = scene(name);
    this.player = startPlayer(this.scene);
    this.input = { yaw: this.player.yaw, pitch: this.player.pitch };
    this.build();

    el.addEventListener("mousedown", this.onDown);
    el.addEventListener("contextmenu", this.onMenu);
    window.addEventListener("mouseup", this.onUp);
    window.addEventListener("mousemove", this.onMove);
    window.addEventListener("keydown", this.onKey, true);
    window.addEventListener("keyup", this.onKeyUp, true);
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
      /* Minecraft's sprint ends when W is let go or a wall is hit. */
      if (this.player.flightEnded && this.flyOn) this.flyOn = false;
      if (this.sprintOn && !this.script && (!this.keys.has("KeyW") || /wall/.test(this.player.note))) this.sprintOn = false;
      this.draw();
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  load(name: SceneName) { this.scene = scene(name); this.reset(); this.build(); }
  reset() {
    this.player = startPlayer(this.scene);
    this.input = { yaw: this.player.yaw, pitch: this.player.pitch };
    this.sprintOn = this.flyOn = false;
  }
  readout() {
    const p = this.player;
    return { ...readout(p), note: p.note, held: p.line?.kind ?? null, sprinting: p.sprinting, crouching: p.crouching, flying: p.flying, onMoon: p.onMoon, charge: p.charge, flip: p.flip?.turned ?? null, zip: !!p.zip, superSpeed: p.sprinting && p.sprintTime >= TUNE.superSprintBuild, landing: p.landing?.kind ?? null };
  }
  locked() { return document.pointerLockElement === this.renderer.domElement; }
  /** Takes the mouse (from the settings menu's Resume). */
  lock() { this.renderer.domElement.requestPointerLock?.(); }

  private heldInput(): Input {
    const k = this.keys, on = this.locked();
    return {
      yaw: this.input.yaw, pitch: this.input.pitch,
      forward: k.has("KeyW"), back: k.has("KeyS"), left: k.has("KeyA"), right: k.has("KeyD"),
      jump: k.has("Space"), sprint: this.sprintOn || k.has("ControlLeft") || k.has("ControlRight"),
      crouch: k.has("ShiftLeft") || k.has("ShiftRight"),
      fire: on && (this.buttons & 1) === 1, zip: on && (this.buttons & 2) === 2,
      reel: k.has("KeyE"), flip: k.has("KeyQ"), fly: this.flyOn,
    };
  }

  private build() {
    for (const g of [this.world, this.far]) for (const c of [...g.children]) { g.remove(c); (c as THREE.Mesh).geometry?.dispose(); ((c as THREE.Mesh).material as THREE.Material | undefined)?.dispose?.(); }
    for (const t of this.textures) t.dispose();
    /* The Builder's own colours: a deep violet floor with thin lit lines, pale stone. */
    const ground = blockTexture("#2a2147", "#6b5bd6");
    ground.repeat.set(240, 240);
    const stoneA = blockTexture("#8a8d98", "#4c4f5c"), stoneB = blockTexture("#a9acb8", "#676a78");
    this.textures = [ground, stoneA, stoneB];
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshLambertMaterial({ map: ground }));
    floor.rotation.x = -Math.PI / 2;
    this.world.add(floor);
    this.solid = [floor];
    const cells: { p: Vec3; tone: number }[] = [];
    const seen = new Set<string>();
    for (const b of this.scene.boxes)
      for (let x = b.min[0]; x < b.max[0]; x++) for (let y = b.min[1]; y < b.max[1]; y++) for (let z = b.min[2]; z < b.max[2]; z++) {
        const key = `${x},${y},${z}`;
        if (seen.has(key)) continue;
        seen.add(key);
        cells.push({ p: [x, y, z], tone: b.tone ?? 0 });
      }
    for (const tone of [0, 1]) {
      const mine = cells.filter((c) => c.tone === tone);
      if (!mine.length) continue;
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ map: tone ? stoneB : stoneA }), mine.length);
      const m = new THREE.Matrix4();
      mine.forEach((c, i) => mesh.setMatrixAt(i, m.makeTranslation(c.p[0] + 0.5, c.p[1] + 0.5, c.p[2] + 0.5)));
      this.world.add(mesh);
      this.solid.push(mesh);
    }
    if (this.scene.world.moon) {
      /* MOON round 2: the moon overhead (300 across the half) and the planet under you once you are high. */
      const moon = new THREE.Mesh(new THREE.IcosahedronGeometry(MOON.radius, 5), new THREE.MeshLambertMaterial({ color: 0xc9cbd6, flatShading: true }));
      moon.position.set(...MOON.centre);
      const land = new THREE.Mesh(new THREE.CircleGeometry(2400, 64), new THREE.MeshBasicMaterial({ color: 0x2f6b4f }));
      land.rotation.x = -Math.PI / 2; land.position.y = -0.5;
      const sea = new THREE.Mesh(new THREE.RingGeometry(900, 2400, 64), new THREE.MeshBasicMaterial({ color: 0x1f4f8a }));
      sea.rotation.x = -Math.PI / 2; sea.position.y = -0.4;
      for (const m of [moon, land, sea]) (m.material as THREE.MeshBasicMaterial).fog = false;
      this.far.add(moon, land, sea);
    }
  }

  private draw() {
    const p = this.player;
    const eye = eyeOf(p), f = lookOf(p), up = upOf(p);
    this.camera.position.set(eye[0], eye[1], eye[2]);
    this.camera.up.set(up[0], up[1], up[2]);
    this.camera.lookAt(eye[0] + f[0], eye[1] + f[1], eye[2] + f[2]);
    /* A flip tips the view forward (or back) by a part of the turn (flipView); 0 keeps the eyes level. */
    if (p.flip) this.camera.rotateX((-p.flip.dir * p.flip.turned * TUNE.flipView * Math.PI) / 180);
    /* Sprint widens the view, as in the game (70° to 80°); flight a little more. */
    const fov = p.flying ? 84 : p.sprinting ? 80 : 70;
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * 0.2; this.camera.updateProjectionMatrix(); }
    this.camera.updateMatrixWorld();
    const hand = new THREE.Vector3(0.32, -0.28, -0.5).applyMatrix4(this.camera.matrixWorld);
    const lay = (mesh: THREE.Mesh, to: THREE.Vector3 | null) => {
      mesh.visible = !!to && hand.distanceTo(to) > 0.01;
      if (!to) return;
      mesh.position.copy(hand).lerp(to, 0.5);
      mesh.scale.set(1, 1, hand.distanceTo(to));
      mesh.lookAt(to);
    };
    const ln = p.line;
    const anchor = ln ? new THREE.Vector3(...ln.anchor) : null;
    lay(this.line, ln && anchor ? (ln.kind === "flying" ? hand.clone().lerp(anchor, Math.min(1, ln.flown / ln.distance)) : anchor) : null);
    lay(this.zipLine, p.zip ? new THREE.Vector3(...p.zip) : null);
    const stuck = ln?.kind === "held" ? anchor : p.zip ? new THREE.Vector3(...p.zip) : null;
    this.pad.visible = !!stuck;
    if (stuck) this.pad.position.copy(stuck);
    /* The sky: the Builder's background until 320 up, black with stars by 600 (only where there is a moon to fly to). */
    const dark = this.scene.world.moon ? Math.max(0, Math.min(1, (p.pos[1] - SKY_FADE[0]) / (SKY_FADE[1] - SKY_FADE[0]))) : 0;
    this.renderer.setClearColor(0x000000, dark);
    (this.stars.material as THREE.PointsMaterial).opacity = dark;
    this.stars.position.copy(this.camera.position);
    const now = performance.now();
    this.shaders.apply(this.solid, new THREE.Vector3(eye[0], 0, eye[2]));
    this.shaders.draw(now, this.lastFrame ? now - this.lastFrame : 0);
    this.lastFrame = now;
  }

  private resize() {
    const r = this.host.getBoundingClientRect();
    const w = Math.max(1, r.width), h = Math.max(1, r.height);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.shaders?.resize(w, h);
  }

  private onDown = (e: MouseEvent) => {
    if (!this.locked()) { this.lock(); return; }
    this.buttons = e.buttons;
  };
  private onUp = (e: MouseEvent) => { this.buttons = e.buttons; };
  private onMenu = (e: Event) => e.preventDefault();
  private onMove = (e: MouseEvent) => {
    if (!this.locked()) return;
    this.input.yaw -= e.movementX * TURN;
    this.input.pitch = Math.max(-1.55, Math.min(1.55, this.input.pitch - e.movementY * TURN));
  };
  /** The keys are the game's only while it has the mouse (or over the box for tests): typing elsewhere is left alone. */
  private mine(e: KeyboardEvent) {
    if ((e.target as HTMLElement)?.closest?.("input,textarea,select,[contenteditable]")) return false;
    return this.locked() || !!(e.target as HTMLElement)?.closest?.("[data-playtest]") || document.activeElement === document.body;
  }
  private onKey = (e: KeyboardEvent) => {
    if (!this.mine(e)) return;
    if (e.code === "KeyR") { this.reset(); return; }
    if (!["KeyW", "KeyA", "KeyS", "KeyD", "KeyE", "KeyQ", "Space", "ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight"].includes(e.code)) return;
    if (!e.repeat && !this.keys.has(e.code)) {
      const now = e.timeStamp / 1000, twice = now - (this.lastTap[e.code] ?? -9) < DOUBLE_TAP;
      this.lastTap[e.code] = twice ? -9 : now;
      if (twice && e.code === "KeyW") this.sprintOn = true;
      if (twice && e.code === "Space") this.flyOn = !this.flyOn;
    }
    this.keys.add(e.code);
    e.preventDefault();
    e.stopPropagation();
  };
  /* A tap counts from its press or its release, whichever is later (a slow first press still double-taps). */
  private onKeyUp = (e: KeyboardEvent) => { if (this.keys.delete(e.code) && (this.lastTap[e.code] ?? -9) > 0) this.lastTap[e.code] = e.timeStamp / 1000; };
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
    window.removeEventListener("keydown", this.onKey, true);
    window.removeEventListener("keyup", this.onKeyUp, true);
    window.removeEventListener("blur", this.onBlur);
    this.ro.disconnect();
    this.shaders.dispose();
    this.scene3.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); });
    for (const t of this.textures) t.dispose();
    this.renderer.dispose();
    el.remove();
  }
}

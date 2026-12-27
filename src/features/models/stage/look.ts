/**
 * 🧩 STAGESPLIT: The model itself: loading and preparing it, its rig and meshes, materials and recolouring, the glow and the solid look.
 * Moved out of `viewer.ts` unchanged: each function runs as a ModelStage method (`this` is the stage), and
 * ModelStage keeps a one-line stand-in that calls it, so callers and test hooks see the same stage as before.
 */
import { glowLevels } from "@/features/hub/glow";
import * as THREE from "three";
import { hexOf, partPalette, rgbOf } from "../partPalette";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { SKY } from "../float/light";
import { loadBody, sheetPaint } from "@/features/creatures/light";
import { type Look, bodyOf, followOfName, SOLID, partName, fitBox } from "./common";
import { freeScene } from "./kit";
import { actorKind, guestKinds, mainKind, modelKinds } from "./places";
import { canSpawnActor, isBossKind } from "@/features/creatures/biomegen";
import { onAnvil } from "../anvil/items";
import type { ModelStage } from "../viewer";
import { anatomyPaint, setAnatomyPaint } from "@/features/sandbox/anatomyLayers";
import { dayFrame } from "../engine/day";
import { GameLook, LOOK, WIND, keepLook, type SkyWhen } from "../gameLook";


/** The newest pick of each stage: every load takes the next number, and so does a model put in directly. A file that
 *  arrives under an older number (or on a closed stage) is let go of, so the last pick is always the one shown. */
const picks = new WeakMap<ModelStage, number>();
const nextPick = (stage: ModelStage) => { const n = (picks.get(stage) ?? 0) + 1; picks.set(stage, n); return n; };

/** Opens a model from a URL, or from dropped files (a .glb, or a .gltf with its .bin and pictures). */
export async function load(this: ModelStage, src: string | File[], name?: string): Promise<{ meshes: number; parts: string[] }> {
  const manager = new THREE.LoadingManager();
  const urls: string[] = [];
  let url: string;
  let source: string | File;
  if (typeof src === "string") {
    source = src;
    url = src;
  } else {
    const byName = new Map(src.map((f) => [f.name, f]));
    const main = src.find((f) => /\.(glb|gltf)$/i.test(f.name));
    if (!main) throw new Error("No .glb or .gltf among the files");
    source = main;
    manager.setURLModifier((u) => {
      const file = byName.get(decodeURIComponent(u.split("/").pop() || ""));
      if (!file) return u;
      const b = URL.createObjectURL(file);
      urls.push(b);
      return b;
    });
    url = URL.createObjectURL(main);
    urls.push(url);
    name = name ?? main.name;
  }
  const pick = nextPick(this);
  const late = () => this.disposed || picks.get(this) !== pick;
  /* Not a failure: a caller that takes one as "go back" would undo the newer pick. */
  const asItIs = () => (this.disposed ? { meshes: 0, parts: [] } : { meshes: this.meshes().length, parts: this.parts() });
  try {
    /* 🪶 LIGHTMOBS: its light body (same parts, clips and look) when it has one. */
    let gltf: Awaited<ReturnType<typeof loadBody>>;
    try { gltf = await loadBody(new GLTFLoader(manager), url); }
    catch (e) { if (late()) return asItIs(); throw e; }
    if (late()) { freeScene(gltf.scene); return asItIs(); }
    const label = name ?? url.split("/").pop() ?? "model";
    if (!this.setModel(gltf.scene, label, source)) {
      freeScene(gltf.scene);
      throw new Error("A boss is already in the sandbox.");
    }
    /* 🏮 MODELBOARD: the Models page plays the file's animation too (it has Play / Pause now). */
    this.play(gltf);
    this.fileCams.clear();
    for (const c of gltf.cameras ?? []) { const code = followOfName(c.name) ?? followOfName(c.parent?.name ?? ""); if (code && !this.fileCams.has(code)) this.fileCams.set(code, c); }
    /* 🐙 KRAKENVIEW (J, 1 Dec: "I also can't view .blend scenes"): a scene's own cameras (the Helper keeps them, and
       names the .blend's active one in the scene's extras): it opens from that shot, not a frame round everything. */
    this.sceneCams = (gltf.cameras ?? []).filter((c) => !followOfName(c.name) && !followOfName(c.parent?.name ?? ""));
    const active = (gltf.scene.userData as { polio_camera?: unknown } | undefined)?.polio_camera;
    /* three.js cleans node names (spaces to "_"): the extras keep Blender's. */
    if (typeof active === "string" && !this.follow) this.fromCamera(active) || this.fromCamera(THREE.PropertyBinding.sanitizeNodeName(active));
    if (this.follow) this.setFollow(this.follow);
  } finally {
    for (const u of urls) URL.revokeObjectURL(u);
  }
  return { meshes: this.meshes().length, parts: this.parts() };
}


// applyGuests runs inside the stage's guest queue, before parallel GLB loads.
// Reserve a slot during those loads so a main-model swap cannot race them.
const pending = new WeakMap<ModelStage, string[]>();
function guardGuests(stage: ModelStage) {
  if (pending.has(stage)) return;
  const loading: string[] = [];
  pending.set(stage, loading);
  const apply = stage.applyGuests.bind(stage);
  stage.applyGuests = async list => {
    const kept = new Map(stage.guests.map(g => [g.id, g]));
    const active = [mainKind(stage)];
    for (const entry of list) {
      const g = kept.get(entry.id);
      if (g && g.url === entry.url && !g.item) active.push(actorKind(g.name, g.url));
    }
    try {
      const allowed = list.filter(entry => {
        if (kept.get(entry.id)?.url === entry.url || onAnvil(entry.name, entry.url)) return true;
        const kind = actorKind(entry.name, entry.url);
        const force = (entry as { force?: boolean }).force;
        if (!canSpawnActor(kind, active, { force })) return false;
        if (isBossKind(kind)) { active.push(kind); loading.push(kind); }
        return true;
      });
      return await apply(allowed);
    } finally { loading.length = 0; }
  };
}

export function setModel(this: ModelStage, obj: THREE.Object3D, name: string, source: string | File | null = null) {
  // The old root is replaced, so it does not count against its successor.
  const kind = actorKind(name, typeof source === "string" ? source : source?.name);
  const active = [...guestKinds(this), ...(pending.get(this) ?? [])];
  if (!canSpawnActor(kind, active, { force: obj.userData.force === true })) return false;
  nextPick(this);
  guardGuests(this);
  modelKinds.set(obj, kind);
  this.src = typeof source === "string" ? source : null;
  if (this.root) {
    this.scene.remove(this.root);
    this.restoreLooks();
    freeScene(this.root);
  }
  this.clearMark();
  this.originals.clear();
  this.aimShotsCache = null;
  this.climaxCache = undefined;
  this.show = null;
  this.root = obj;
  this.sized = 1;
  this.life = null;
  this.glowLayer = null;
  this.findLoose(obj);
  this.name = name;
  this.scene.add(obj);
  const box = fitBox(obj);
  const size = box.getSize(new THREE.Vector3());
  this.radius = Math.max(size.length() / 2, 0.001);
  box.getCenter(this.center);
  this.ownFrame = { center: this.center.toArray() as [number, number, number], radius: this.radius };
  this.scene.remove(this.grid);
  this.grid = this.makeGrid(Math.max(size.x, size.z, 0.01));
  this.grid.position.y = box.min.y;
  if (!this.floating || this.floorOn) this.scene.add(this.grid);
  this.camera.near = this.radius / 500;
  this.camera.far = this.radius * 500;
  this.camera.updateProjectionMatrix();
  this.controls.minDistance = this.radius / 50;
  this.controls.maxDistance = this.radius * 50;
  this.setLook(this.look);
  const all = new THREE.Box3().setFromObject(obj);
  all.getCenter(this.whole.center);
  this.whole.radius = Math.max(all.getSize(new THREE.Vector3()).length() / 2, this.radius);
  this.sun.dress(obj);
  this.reset();
  this.dirty = true;
  return true;
}


/**
 * ⚙ ENGINE: before a frame. The far plane sits just behind the model (it was 500 radii out, so first person, with
 * its near plane at the hand, had too little depth left to tell two close faces apart: they flickered), and the
 * sun's shadow box goes round what is looked at.
 */
export function prepare(this: ModelStage) {
  const cam = this.camera, w = this.whole;
  const far = Math.max((cam.position.distanceTo(w.center) + w.radius) * 1.15, cam.near * 100);
  if (Math.abs(far - cam.far) > cam.far * 0.02) { cam.far = far; cam.updateProjectionMatrix(); }
  /* Free camera: as much as the view shows round its middle. A game camera: the game's shadow distance (112 across). */
  const looked = this.follow || this.show ? 56 : cam.position.distanceTo(this.controls.target) * 1.3;
  const half = Math.min(w.radius, Math.max(looked, w.radius / 64));
  const at = half >= w.radius ? w.center : this.follow ? cam.position : this.controls.target;
  if (!this.shaded) return;
  this.sun.fit(at, half, w.radius + at.distanceTo(w.center));
  this.sun.frame(this.renderer, cam);
  /* 🧹 SANDFIX: a shadow draw held back by the gap (engine/sun.ts) needs one more frame, even if nothing else moved. */
  if (this.sun.pending) this.isDirty = true;
}


/**
 * 🎬 SIMONE part 3 (J's dark lantern mark, 20:27): the lantern's glow file put on the lantern itself, drawn as light
 * (additive, no depth write) with a point light at its middle so it lights what is round it; `setGlow` sets its strength.
 */
export async function addGlow(this: ModelStage, url: string): Promise<boolean> {
  const root = this.root;
  if (!root) return false;
  const gltf = await new GLTFLoader().loadAsync(url);
  if (this.disposed || this.root !== root) { freeScene(gltf.scene); return false; }
  if (this.glowLayer) { this.glowLayer.obj.removeFromParent(); this.glowLayer.light.removeFromParent(); }
  const mats: THREE.MeshBasicMaterial[] = [];
  const col = new THREE.Color(0, 0, 0);
  let n = 0;
  gltf.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const was = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
    const c = was?.emissive && was.emissive.getHex() ? was.emissive.clone() : was?.color?.clone() ?? new THREE.Color(0x9f6bff);
    col.add(c); n++;
    const m = new THREE.MeshBasicMaterial({ color: c, map: was?.emissiveMap ?? was?.map ?? null, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    mats.push(m);
    mesh.material = m;
    mesh.renderOrder = 2;
  });
  if (n) col.multiplyScalar(1 / n);
  gltf.scene.name = "polio_glow";
  root.add(gltf.scene);
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const light = new THREE.PointLight(col, 1, Math.max(4, box.getSize(new THREE.Vector3()).length() * 6), 2);
  box.getCenter(light.position);
  root.worldToLocal(light.position);
  root.add(light);
  this.glowLayer = { obj: gltf.scene, mats, light, f: 1 };
  this.setGlow(1);
  /* 🧹 SANDFIX (J, 6 Dec, on dark_lantern from kl_assets: "why wasnt my pick acknowledged i still cant watch the glow
     animation here"): that file carries no baked charge (only dark_lantern_g3.glb does), so the glow stood still. A
     lantern with a glow layer and no charge of its own plays the G3 charge on its glow, on a loop, with no button. */
  if (!this.charge) void fetch("/models/lantern-charge.json").then((r) => (r.ok ? r.json() : null)).then((j: { fps: number; frames: number; peak: number; charge: number[] } | null) => {
    if (!j || this.disposed || this.root !== root || this.charge || !this.glowLayer) return;
    this.glowLoop = { t: 0, dur: j.frames / j.fps, fps: j.fps, charge: j.charge, peak: j.peak };
    this.stepGlowLoop(0);
  }).catch(() => {});
  return true;
}

/** 🧹 SANDFIX: the glow layer follows the G3 charge: 12% at rest, 1.5 times its strength at the climax (LIGHTLOOP's reading of the Lantern Ring rules). */
export function stepGlowLoop(this: ModelStage, dt: number) {
  const L = this.glowLoop;
  if (!L) return;
  L.t = (L.t + dt) % L.dur;
  const f = (L.t * L.fps) % L.charge.length, i = Math.floor(f), k = f - i;
  const c = L.charge[i]! * (1 - k) + L.charge[(i + 1) % L.charge.length]! * k;
  this.glowMul = 0.12 + (1.5 - 0.12) * Math.max(0, Math.min(1, c / L.peak));
  this.setGlow(this.glowLayer?.f ?? 1);
}

export function setGlow(this: ModelStage, f: number) {
  const g = this.glowLayer;
  if (!g) return;
  g.f = Math.max(0, f);
  const l = glowLevels(g.f * (this.glowLoop ? this.glowMul : 1));
  for (const m of g.mats) m.opacity = l.opacity;
  g.obj.visible = g.f > 0;
  g.light.intensity = l.light;
  this.dirty = true;
}

/** The glow's strength, or null when the model has no glow layer. */
export function glowNow(this: ModelStage): number | null { return this.glowLayer ? this.glowLayer.f : null; }
/** 🧹 SANDFIX (tests/sandfix.mjs): the strength it is drawn at now (the slider's strength times the loop's turn), and where the loop is. */
export function glowShown(this: ModelStage): { shown: number; loop: number | null } | null { return this.glowLayer ? { shown: Math.round(this.glowLayer.f * (this.glowLoop ? this.glowMul : 1) * 1000) / 1000, loop: this.glowLoop ? Math.round(this.glowLoop.t * 100) / 100 : null } : null; }


/** 🎥 TAKEVIEW (tests/takeview-firstperson.mjs): the parts hidden for first person now. */
/** 🎥 FPARM (tests/fparm.mjs): the player's body parts and whether each is drawn now (shown and with triangles to draw). */
export function bodyParts(this: ModelStage): { name: string; drawn: boolean }[] {
  const head = this.headNode(), root = this.root;
  if (!head || !root) return [];
  const body = bodyOf(head, root) ?? head, out: { name: string; drawn: boolean }[] = [];
  body.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    let shown = true;
    for (let n: THREE.Object3D | null = m; n; n = n.parent) if (!n.visible) shown = false;
    out.push({ name: m.name, drawn: shown && m.geometry.drawRange.count !== 0 });
  });
  return out;
}


/**
 * The light as Blender should rebuild it (for the comparison render): the sky (World), each sun's direction (in
 * Blender's axes, the way the light travels) and strength, the view transform and the Bloom.
 */
export function rig(this: ModelStage) {
  this.camera.updateMatrixWorld();
  const toB = (v: THREE.Vector3) => [v.x, -v.z, v.y].map((x) => Number(x.toFixed(5)));
  return {
    view: this.floating ? "Standard" : "Neutral",
    sky: { top: [...SKY.top], bottom: [...SKY.bottom] },
    suns: this.suns.map(({ light, name }) => {
      light.updateMatrixWorld();
      light.target.updateMatrixWorld();
      const from = new THREE.Vector3().setFromMatrixPosition(light.matrixWorld), to = new THREE.Vector3().setFromMatrixPosition(light.target.matrixWorld);
      return { name, strength: light.intensity, color: [light.color.r, light.color.g, light.color.b], travel: toB(to.sub(from).normalize()) };
    }),
    bloom: this.light ? { ...this.light.bloom } : null,
  };
}


export function meshes(this: ModelStage): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  /* 🧱 SANDROUNDS: with a round's model up on the anvil, that is the one picked, marked and recoloured */
  (this.rounds?.shown?.root ?? this.root)?.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.name !== "__sandselect") out.push(o as THREE.Mesh);
  });
  return out;
}


/**
 * The model's groups, for Frame: Blender's collections (a pass's takes and
 * shelves) when the export kept them, else its top-level objects. Walks past
 * a lone wrapper so a pass in one collection still lists what is in it.
 */
export function groups(this: ModelStage): { name: string; meshes: number }[] {
  let level: THREE.Object3D[] = this.root ? [this.root] : [];
  for (let i = 0; i < 4 && level.length === 1 && level[0]!.children.length; i++) level = level[0]!.children;
  const count = (o: THREE.Object3D) => {
    let n = 0;
    o.traverse((x) => {
      if ((x as THREE.Mesh).isMesh) n++;
    });
    return n;
  };
  return level
    .map((o) => ({ name: o.name || "unnamed", meshes: count(o) }))
    .filter((g) => g.meshes > 0);
}


/** Frames one group by name (Frame in the bar), or the whole model for "". */
export function frameGroup(this: ModelStage, name: string) {
  if (!name) return this.frameAll(false);
  let hit: THREE.Object3D | undefined;
  this.root?.traverse((o) => {
    if (!hit && o.name === name) hit = o;
  });
  if (hit) this.frame(hit);
}


export function parts(this: ModelStage): string[] {
  return [...new Set(this.meshes().map((m) => partName(m)))];
}

export function ownMaterials(this: ModelStage, m: THREE.Mesh): THREE.Material[] {
  return ([] as THREE.Material[]).concat(this.originals.get(m) ?? anatomyPaint(m));
}

/** The model's materials with their colours now (the palette, and what a part is made of). */
export function materials(this: ModelStage): { name: string; hex: string; was: string; parts: string[] }[] {
  const out = new Map<string, { name: string; hex: string; was: string; parts: Set<string> }>();
  for (const m of this.meshes()) for (const mat of this.ownMaterials(m)) {
    const c = (mat as THREE.MeshStandardMaterial).color;
    if (!c) continue;
    const name = mat.name || mat.uuid;
    const row = out.get(name) ?? { name, hex: `#${c.getHexString()}`, was: `#${(this.tinted.get(mat) ?? c).getHexString()}`, parts: new Set<string>() };
    row.parts.add(m.name || partName(m));
    out.set(name, row);
  }
  return [...out.values()].map((r) => ({ ...r, parts: [...r.parts] }));
}

/** The material of a mesh (its first, when it has several). */
export function materialOf(this: ModelStage, mesh: THREE.Mesh): string {
  const mat = this.ownMaterials(mesh)[0];
  return mat ? mat.name || mat.uuid : "";
}

/** 🎛 ROUNDDESK (J: "a drop picker to select a color and recolor it"): every part made of this material takes the colour; null puts its own back. */
export function recolour(this: ModelStage, material: string, hex: string | null): number {
  let n = 0;
  const seen = new Set<THREE.Material>();
  for (const m of this.meshes()) for (const mat of this.ownMaterials(m)) {
    if (seen.has(mat) || (mat.name || mat.uuid) !== material) continue;
    seen.add(mat);
    const c = (mat as THREE.MeshStandardMaterial).color;
    if (!c) continue;
    if (!this.tinted.has(mat)) this.tinted.set(mat, c.clone());
    if (hex) c.set(hex); else c.copy(this.tinted.get(mat)!);
    n++;
  }
  /* 🚀 RENDERFIX: a colour moves nothing, so the sun's shadows are not drawn again and the page is not told (the picker
     sends this on every move of a drag; each told the whole view to redraw). */
  this.isDirty = true;
  return n;
}

export function meshNamed(this: ModelStage, name: string): THREE.Mesh | null {
  return this.meshes().find((m) => (m.name || partName(m)) === name) ?? null;
}

export function paintOf(this: ModelStage, mesh: THREE.Mesh) {
  const own = mesh.geometry?.getAttribute("color") as THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined;
  /* 🪶 LIGHTMOBS: a light body's colours are dots on its sheet, not corners; they answer the same way. */
  const attr = own?.count && this.ownMaterials(mesh).some((m) => (m as THREE.MeshStandardMaterial).vertexColors) ? own : sheetPaint(mesh);
  if (!attr) return null;
  let p = this.paints.get(attr);
  if (!p) {
    const srgb = new Float32Array(attr.count * 3);
    const c = new THREE.Color(), t = { r: 0, g: 0, b: 0 };
    for (let i = 0; i < attr.count; i++) {
      c.setRGB(attr.getX(i), attr.getY(i), attr.getZ(i)).getRGB(t, THREE.SRGBColorSpace);
      srgb[i * 3] = t.r; srgb[i * 3 + 1] = t.g; srgb[i * 3 + 2] = t.b;
    }
    const pal = partPalette(srgb);
    const lists: number[][] = pal.centres.map(() => []);
    pal.assign.forEach((j, i) => lists[j]!.push(i));
    p = { attr, srgb, pal, idx: lists.map((l) => Uint32Array.from(l)) };
    this.paints.set(attr, p);
  }
  return p;
}

/** 🚀 RENDERFIX: the colours a part is painted with (a swatch each, biggest first): what it was and what it is now; null when the part is not vertex-painted. */
export function partColours(this: ModelStage, mesh: string): { was: string; hex: string; share: number }[] | null {
  const m = this.meshNamed(mesh), p = m ? this.paintOf(m) : null;
  if (!p) return null;
  return p.pal.centres.map((c, j) => {
    const i = p.idx[j]![0]!;
    const now = new THREE.Color().setRGB(p.attr.getX(i), p.attr.getY(i), p.attr.getZ(i)).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
    const moved = p.srgb[i * 3]! - c[0], g = p.srgb[i * 3 + 1]! - c[1], b = p.srgb[i * 3 + 2]! - c[2];
    return { was: hexOf(c), hex: hexOf([now.r - moved, now.g - g, now.b - b]), share: p.pal.share[j]! };
  });
}

/**
 * 🚀 RENDERFIX: one of a part's colours becomes `hex` (null: its own back). The mottling stays (each vertex moves by
 * the same step); only that colour's vertices are written and only its buffer goes up again: no material is rebuilt,
 * no shader compiled, the shadows not drawn again, so a drag of the picker keeps the frame rate.
 */
export function recolourPart(this: ModelStage, mesh: string, was: string, hex: string | null): boolean {
  const m = this.meshNamed(mesh), p = m ? this.paintOf(m) : null;
  const j = p ? p.pal.centres.findIndex((c) => hexOf(c) === was) : -1;
  if (!p || j < 0) return false;
  const c = p.pal.centres[j]!, to = hex ? rgbOf(hex) : c;
  const d = [to[0] - c[0], to[1] - c[1], to[2] - c[2]];
  const col = new THREE.Color(), cl = (v: number) => Math.min(1, Math.max(0, v));
  for (const i of p.idx[j]!) {
    col.setRGB(cl(p.srgb[i * 3]! + d[0]!), cl(p.srgb[i * 3 + 1]! + d[1]!), cl(p.srgb[i * 3 + 2]! + d[2]!), THREE.SRGBColorSpace);
    p.attr.setXYZ(i, col.r, col.g, col.b);
  }
  p.attr.needsUpdate = true;
  this.isDirty = true;
  return true;
}


/** Material: the model's own colours. Solid: Blender Workbench's flat studio grey, to judge the form. */
export function setLook(this: ModelStage, look: Look) {
  this.look = look;
  for (const m of this.meshes()) {
    if (!this.originals.has(m)) this.originals.set(m, anatomyPaint(m));
    setAnatomyPaint(m, look === "solid" ? SOLID : this.originals.get(m)!);
  }
  this.dirty = true;
  this.onChange();
}


/** The materials a look swapped out, back on their meshes, so they are freed with the model. */
export function restoreLooks(this: ModelStage) {
  for (const [m, mat] of this.originals) setAnatomyPaint(m, mat);
  this.originals.clear();
}

/** The view's lights: Blender's viewport ground and studio light, the rim, the one sun (moved from the constructor). */
export function lightUp(this: ModelStage, env: THREE.Texture | null) {
  /* Blender's viewport: a dark grey ground, studio light from the camera's side, soft fill. */
  if (this.floating) this.renderer.setClearColor(0x000000, 0);
  else this.scene.background = new THREE.Color(0x303030);
  if (this.floating) {
    /* One sky, light above and dark below, fills the model and shows in its reflections; Blender gets the same as its World. */
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.45;
  } else {
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.35;
    /* Kept low: a light grey part (Workbench's 0.8) under more than about 1.2 of light saturates to white. */
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x303030, 0.4));
  }
  const rim = new THREE.DirectionalLight(0xffffff, 0.15);
  rim.position.set(-4, 2, -3);
  this.scene.add(rim);
  this.suns.push({ light: rim, name: "rim" });
  /* ⚙ ENGINE (J: "give me a sun too like the game out far that lights up every workspace"): the one sun, in the same
     place in every view, with shadows. It is the main light now; the light that rode with the camera is a faint fill. */
  this.sun.light.intensity = this.floating ? 1.5 : 1.1;
  /* The game never leaves a face black: the under side of a block is half as bright as its top. A flat floor of light does that. */
  if (this.floating) this.scene.add(new THREE.AmbientLight(0xdfe6ff, 0.3));
  this.sun.addTo(this.scene);
  this.suns.push({ light: this.sun.light, name: "sun" });
}

/** What each scene was last warmed with: its materials, how many lights, which things
 *  right under the scene are or hold one, and what stood right under the scene, so a change that only took things away is told from one that also brought something. */
const warmed = new WeakMap<THREE.Scene, { seen: WeakSet<THREE.Material>; lights: number; lightKids: Set<THREE.Object3D>; known: WeakSet<THREE.Object3D> }>();
const isLight = (o: THREE.Object3D) => !!(o as THREE.Light).isLight;

export function warmUp(this: ModelStage): boolean {
  const now = performance.now();
  if (this.warming) { if (now - this.warming < 8000) return true; this.warming = 0; }
  const key = `${this.scene.children.length}|${this.root?.uuid ?? ""}|${this.guests.length}|${this.gen ? 1 : 0}`;
  if (key === this.warmKey) return false;
  const kept = (k: string) => k.slice(k.indexOf("|"));
  const same = kept(key) === kept(this.warmKey);
  const before = parseInt(this.warmKey, 10);
  this.warmKey = key;
  /* A browser that cannot build shaders beside the page has nothing to warm: no walk either. */
  if (!this.renderer.extensions.get("KHR_parallel_shader_compile")) return false;
  /* ⚡ ROWSONLY: a mark, a puff of dust or a mob that left changes the count too. Only a material not seen before, or
     another number of lights, needs new shaders; anything else skipped a frame to compile what was already there. */
  const looks = warmed.get(this.scene) ?? { seen: new WeakSet<THREE.Material>(), lights: -1, lightKids: new Set<THREE.Object3D>(), known: new WeakSet<THREE.Object3D>() };
  /* Things only left (a mark faded, dust settled): nothing new to build, unless a light went with them,
     on its own or inside a group. */
  const kids = this.scene.children;
  if (same && kids.length < before && kids.every((o) => looks.known.has(o)) && [...looks.lightKids].every((o) => kids.includes(o))) return false;
  /* Both start afresh on a full walk: nothing that left is held on to, and a lamp that comes back counts as new. */
  looks.known = new WeakSet(kids);
  looks.lightKids = new Set(kids.filter(isLight));
  let fresh = false, lights = 0;
  const visit = (o: THREE.Object3D) => {
    if (isLight(o)) {
      lights++;
      let kid = o;
      while (kid.parent && kid.parent !== this.scene) kid = kid.parent;
      looks.lightKids.add(kid);
    }
    const m = (o as THREE.Mesh).material;
    for (const x of Array.isArray(m) ? m : m ? [m] : []) if (!looks.seen.has(x)) { looks.seen.add(x); fresh = true; }
  };
  this.scene.traverseVisible(visit);
  if (looks.lights !== lights) { looks.lights = lights; fresh = true; }
  warmed.set(this.scene, looks);
  if (same && !fresh) return false;
  this.warming = now;
  this.counts.warmed++;
  this.prepare();
  const done = () => { this.warming = 0; this.isDirty = true; };
  this.renderer.compileAsync(this.scene, this.camera).then(done, done);
  return true;
}

export function shadeFrame(this: ModelStage) {
  if (!this.world) { if (this.light) this.light.game = false; return; }
  if (!this.shade) this.shade = new GameLook(this.scene);
  // Keep basic lighting local to this view. Other open stages can stay shaded.
  if (!this.shaded) {
    this.shade.plain(this.sun.light);
    if (this.light) this.light.game = false;
    return;
  }
  const before = this.shade.quality;
  const moving = this.shade.frame(this.camera, this.skyUp, this.sun.light, this.pace.ratio <= this.pace.min + 1e-3);
  if (this.light) this.light.game = LOOK.on;
  /* 🔨 ANVILFORGE: the sun where its hour puts it, with the light that comes through that much air */
  const sunMoves = dayFrame(this);
  if (this.shade.quality !== before && this.gen) {
    this.gen.group.traverse((o) => { if (/_(leaves|logs)$/.test(o.name)) o.castShadow = LOOK.leafShadows; });
    this.sun.stale = true;
  }
  /* wind, clouds and motes move by themselves: keep drawing (the shadow map is not drawn again for them) */
  if (moving || sunMoves) this.isDirty = true;
}

export function shadeFacts(this: ModelStage) {
  const by: Record<string, { n: number; cast: boolean; alphaTest: number; map: boolean; sway: boolean; side: number }> = {};
  this.gen?.group.traverse((o) => {
    const m = o as THREE.InstancedMesh;
    if (!m.isInstancedMesh) return;
    const kind = o.name.replace(/^(gen|place)_/, "");
    const mat = m.material as THREE.MeshStandardMaterial;
    const e = (by[kind] ??= { n: 0, cast: false, alphaTest: mat.alphaTest, map: !!mat.map, sway: /shadelook-/.test(mat.customProgramCacheKey?.() ?? ""), side: mat.side });
    e.n += m.count; e.cast ||= m.castShadow;
  });
  const fog = this.scene.fog as THREE.Fog | null;
  return {
    look: this.gameLookState(), meshes: by, grade: !!this.light?.game, sky: !!this.shade?.sky.visible, motes: !!this.shade?.motes.visible,
    background: this.scene.background ? "colour" : "clear", fog: fog && "near" in fog ? { near: Math.round(fog.near), far: Math.round(fog.far), colour: fog.color.getHexString() } : fog ? "exp" : null,
    firstPerson: !!this.flyer?.on || !!this.follow, wind: Math.round(WIND.value * 100) / 100,
  };
}

export function setGameLook(this: ModelStage, patch: Partial<{ on: boolean; sky: SkyWhen; sway: boolean; glow: boolean; beamDark: boolean }>) {
  Object.assign(LOOK, patch);
  keepLook();
  this.isDirty = true;
  if (this.world) this.rideWorld(0);
}

export function setFloor(this: ModelStage, on: boolean) {
  if (!this.floating || this.floorOn === on) return;
  this.floorOn = on;
  if (on) {
    this.faint(this.grid, this.grid.children[0]);
    this.scene.add(this.grid);
  } else this.scene.remove(this.grid);
  this.dirty = true;
}

export function faint(this: ModelStage, g: THREE.Object3D, lines: THREE.Object3D | undefined) {
  if (lines) lines.visible = false;
  g.traverse((o) => {
    const mat = (o as THREE.Line).material as THREE.Material | undefined;
    if (mat && o !== lines) { mat.transparent = true; mat.opacity = 0.45; mat.depthWrite = false; }
  });
}

export function floorState(this: ModelStage): { on: boolean; gridLines: boolean; axes: number } {
  return { on: this.floorOn && this.scene.children.includes(this.grid), gridLines: !!this.grid.children[0]?.visible, axes: this.grid.children.length - 1 };
}

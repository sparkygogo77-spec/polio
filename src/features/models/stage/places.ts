/**
 * 🧩 STAGESPLIT: The world round the model: generated and loaded places, its size and shaders, the loose blocks, riding the ground.
 * Moved out of `viewer.ts` unchanged: each function runs as a ModelStage method (`this` is the stage), and
 * ModelStage keeps a one-line stand-in that calls it, so callers and test hooks see the same stage as before.
 */
import { labOf } from "../light/lab";
import { galleryOf } from "../light/gallery";
import { deadZone, keepInBox, type V3 } from "@/features/hub/simRules";
import { blockProps } from "@/features/creatures/blockprops";
import { preyFieldOf } from "@/features/creatures/prey";
import { fly, isLooseBlock, seeded, throwFrom, touches, wentBack, type Vec } from "@/features/hub/shatter";
import * as THREE from "three";
import { GenWorld } from "../genWorld";
import { isSeaVessel, VESSEL_MARGIN } from "@/features/sandrounds/scene";
import { PlaceWorld } from "../placeWorld";
import { canSpawnActor, isBossKind } from "@/features/creatures/biomegen";
import { LOOK } from "../gameLook";
import { savedSettings, savedSize } from "@/features/creatures/sizes";
import { standing } from "@/features/sizechart/measure";
import { isTrunk, Place, type PlaceFile } from "@/features/creatures/place";
import { HeadLook, bodyRadius, footGap, mergeParts, setPieces, shrunk } from "@/features/creatures/guest";
import { wearJSpider } from "@/features/creatures/looks";
import { isSpider, pickSpider, slotOf, wearLook, type Pick, type SpiderTable } from "@/features/creatures/spiderBiome";
import SPIDER_TABLE from "@/data/spider-biomes.json";
import { hit } from "@/features/creatures/status";
import type { ModelStage } from "../viewer";
import { makePerson } from "./anvil";
import { inTreeZone, keepOnLand, landOf, looseWorld, nearestRoom, roomFor, type Land, type TreeZone, type World } from "@/features/world/world";


/** Labels and GLB paths can identify the same actor in different ways. */
export function actorKind(name: string, url?: string | null): string {
  let path = url ?? "";
  try { path = new URL(path, "http://local").searchParams.get("path") ?? decodeURIComponent(path.split(/[?#]/)[0] ?? ""); }
  catch { /* Keep the original label for malformed local URLs. */ }
  const labels = [name, path.split(/[\\/]/).pop(), /(?:^|[\\/])creatures[\\/]([^\\/]+)/i.exec(path)?.[1]]
    .map(label => (label ?? "").replace(/[^a-z0-9]+/gi, "_"));
  return labels.find(isBossKind) ?? name;
}

// Keep the file identity even when a dropped model has a custom display name.
export const modelKinds = new WeakMap<THREE.Object3D, string>();

// Guests can arrive after the terrain, and can be moved, resized or removed.
// Cache the URL test and the expensive hull traversal on the model itself.
const hulls = new WeakMap<THREE.Object3D, { url: string; vessel: boolean; matrix?: THREE.Matrix4; zone?: TreeZone }>();
const applied = new WeakMap<GenWorld | PlaceWorld, TreeZone[]>();

function hullZone(root: THREE.Object3D, url: string) {
  let hull = hulls.get(root);
  if (!hull || hull.url !== url) {
    hull = { url, vessel: isSeaVessel(url) };
    hulls.set(root, hull);
  }
  if (!hull.vessel) return;
  root.updateWorldMatrix(true, false);
  if (hull.matrix?.equals(root.matrixWorld)) return hull.zone;
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) return;
  hull.matrix = root.matrixWorld.clone();
  box.expandByScalar(VESSEL_MARGIN);
  return hull.zone = { minX: Math.floor(box.min.x), minZ: Math.floor(box.min.z), maxX: Math.ceil(box.max.x), maxZ: Math.ceil(box.max.z) };
}

// Saved places already have separate instanced tree meshes. Keep their original
// translations so a departing vessel restores them without editing the saved file.
function maskPlaceTrees(gen: PlaceWorld, zones: TreeZone[]) {
  // Keep collision and camera queries in sync. The backing cells are also used
  // to restore the sandbox after rounds, so leave those untouched.
  const p = gen.place;
  const trees = p.f.palette.map((name, i) => p.kinds[i] === "leaves" || isTrunk(name));
  const at = Place.prototype.at;
  p.at = zones.length ? (i, j, k) => {
    const id = at.call(p, i, j, k);
    return trees[id] && inTreeZone(zones, i - p.ox, k - p.oz) ? 0 : id;
  } : at;
  const m = new THREE.Matrix4();
  gen.group.traverse(o => {
    if (!(o instanceof THREE.InstancedMesh) || !/^place_(logs|leaves)$/.test(o.name)) return;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      const x = m.elements[12], y = m.elements[13], z = m.elements[14];
      const id = at.call(p, x - 0.5 + p.ox, y - 0.5 - p.yOf(0), z - 0.5 + p.oz);
      const s = trees[id] && inTreeZone(zones, x - 0.5, z - 0.5) ? 0 : 1;
      o.setMatrixAt(i, m.makeScale(s, s, s).setPosition(x, y, z));
    }
    o.instanceMatrix.needsUpdate = true;
  });
}

export function syncVessels(stage: ModelStage) {
  const gen = stage.gen;
  if (!gen || (gen instanceof PlaceWorld && gen.id.startsWith("arena_hijacked_sea_"))) return;
  const zones: TreeZone[] = [];
  const add = (root: THREE.Object3D | null, url: string) => {
    const zone = root && hullZone(root, url);
    if (zone) zones.push(zone);
  };
  add(stage.root, stage.src || stage.name);
  for (const g of stage.guests) add(g.root, g.url);
  for (const c of stage.rounds?.cells ?? []) add(c.root, c.item.url);
  const old = applied.get(gen) ?? [];
  if (old.length === zones.length && old.every((a, i) => {
    const b = zones[i]!;
    return a.minX === b.minX && a.minZ === b.minZ && a.maxX === b.maxX && a.maxZ === b.maxZ;
  })) return;
  applied.set(gen, zones);
  if (gen instanceof GenWorld) gen.setClearZones(zones);
  else maskPlaceTrees(gen, zones);
  stage.sun.stale = stage.dirty = true;
}

export function mainKind(stage: ModelStage): string {
  return (stage.root && modelKinds.get(stage.root)) ?? actorKind(stage.name, stage.src);
}

export function guestKinds(stage: ModelStage): string[] {
  return stage.guests.filter(g => !g.item).map(g => actorKind(g.name, g.url));
}

export function makeGrid(this: ModelStage, size: number) {
  /* Blender's floor: grey lines, a red X axis and a green Y axis (Blender's Y is -Z here). */
  const g = new THREE.Group();
  const step = 10 ** Math.floor(Math.log10(Math.max(size, 0.001)));
  const half = Math.ceil(size / step) * step * 2;
  const divisions = Math.round((half * 2) / step);
  const lines = new THREE.GridHelper(half * 2, divisions, 0x5a5a5a, 0x444444);
  g.add(lines);
  if (this.floorOn) this.faint(g, lines);
  const axis = (color: number, a: THREE.Vector3, b: THREE.Vector3) => {
    const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
    g.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color })));
  };
  axis(0xd2404f, new THREE.Vector3(-half, 0.0005, 0), new THREE.Vector3(half, 0.0005, 0));
  axis(0x6ea72a, new THREE.Vector3(0, 0.0005, -half), new THREE.Vector3(0, 0.0005, half));
  g.name = "__grid";
  return g;
}


/**
 * 🏠 HUB 5 (J, 1 Dec: "put everything into a shaded simulation that looks just like our blender models … in the
 * workspace"): the creature in its real scene (🦈 MOBS's patch of J's world, a .glb), lit and shadowed as this stage
 * lights every model, with the 1.8-block person for size. `anchor` is where the clips start (glTF y up; the ocean's
 * surface is y 0); `floor` stands it on the ground found under the spot. The camera follows `look` (the body node)
 * when a clip moves it. Props of the file (`<prefix>_prey|chunk|crab|splash|fish`) show only while a clip moves them.
 */
export async function setWorld(this: ModelStage, w: { envUrl: string; water: boolean; anchor: readonly [number, number, number]; floor: boolean; person: readonly [number, number, number]; look: string }) {
  const root = this.root;
  if (!root) return;
  /* 🌊 SIMVIEW part 2 (J: "they were walking off the generated area … I should have an entire optimally generated sea"):
     an endless generated world (sea or land) built in chunks round the creature as it goes, instead of a fixed patch. */
  this.gen?.dispose();
  const gen = new GenWorld(w.water ? "sea" : "land");
  this.gen = gen;
  const env = gen.group;
  this.scene.add(env);
  gen.follow(w.anchor[0], w.anchor[2]);
  const ground = (x: number, z: number): number | null => gen.groundAt(x, z);
  root.position.set(w.anchor[0], w.floor ? ground(w.anchor[0], w.anchor[2]) ?? w.anchor[1] : w.anchor[1], w.anchor[2]);
  root.updateMatrixWorld(true);
  /* 🔨 ANVIL (J, 11 Dec, on the plain stand-in: "give me a named villager that the simulation renames each time"). */
  const person = makePerson();
  const item = this.mainIsItem(), scenery = this.mainIsScenery();
  person.position.set(w.person[0], w.floor ? ground(w.person[0], w.person[2]) ?? w.person[1] : w.person[1], w.person[2]);
  this.scene.add(person);
  let look: THREE.Object3D | null = null;
  root.traverse((o) => { if (!look && o.name.toLowerCase().endsWith(w.look)) look = o; });
  const body: THREE.Object3D = look ?? root;
  const prefix = body.name.split("_")[0] ?? "";
  const propRe = new RegExp(`^${prefix}_(prey|chunk|crab|splash|fish|boulder|wolf)`, "i");
  const props: THREE.Object3D[] = [];
  if (prefix) root.traverse((o) => { if (o !== body && propRe.test(o.name) && !(o.parent && propRe.test(o.parent.name))) props.push(o); });
  /* Endless: the box is far out (nothing reaches it); the light and the far plane reach round the camera's spot. */
  const all = new THREE.Box3(new THREE.Vector3(-1e4, w.water ? -80 : -60, -1e4), new THREE.Vector3(1e4, 80, 1e4));
  this.whole.center.copy(root.position);
  this.whole.radius = Math.max(140, this.radius);
  const sky = new THREE.Color("#9cc8e8"), deep = new THREE.Color("#0b3550");
  /* 🎬 SIMSTUDIO part 2: the box it lives in (the scene's), how far its centre sits above its lowest point, the camera's still spot. */
  /* J, 1 Dec ~19:45 (camera inside the mammoth, "a mess of inner box faces … just the shell?"): a creature is drawn as a shell, front faces only. */
  if (!item) root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; for (const mat of (Array.isArray(m.material) ? m.material : [m.material])) if (mat && mat.side !== THREE.FrontSide) { mat.side = THREE.FrontSide; mat.needsUpdate = true; } });
  /* 🐺 PACKHUNT: no round boulder, no sculpted wolf among its props. */
  if (!item) blockProps(root, [...this.allClips, ...this.clips]);
  const restAt = body.getWorldPosition(new THREE.Vector3());
  const own = new THREE.Box3().setFromObject(root);
  const span = own.getSize(new THREE.Vector3());
  const bounds = { min: all.min.toArray() as V3, max: all.max.toArray() as V3 };
  /* J (2 Dec: "the spider should be freeroaming"): the clip's set pieces (a cave, a web no clip moves) are dropped. */
  if (!item) for (const p of setPieces(root, body, [...this.allClips, ...this.clips])) p.visible = false;
  /* 🌊 SIMVIEW3 (J, 03:25: "what happened to my spider recolor?"): a spider in its world wears J's colours; its head looks at you. */
  if (!item) wearJSpider(root as unknown as Parameters<typeof wearJSpider>[0]);
  this.mainHead = item ? null : new HeadLook(body);
  this.mainR = bodyRadius(body, props);
  this.mainBend = null;
  this.mainLegs = null;
  this.world = { env, person, look: body, last: restAt.clone(), base: root.position.clone(), bounds, margin: Math.min(6, Math.max(1, Math.max(span.x, span.z) * 0.35)), low: Math.max(0.2, Math.min(restAt.y - own.min.y, span.y * 0.5)), grounds: new Map(), follow: restAt.toArray() as V3, sway: Math.min(6, Math.max(1.5, Math.max(span.x, span.y, span.z) * 0.4)), hurtAt: -1, back: null, reds: new Map(), water: w.water, props, clips: mergeParts(this.clips), moves: {}, sky, deep, under: new THREE.FogExp2(deep.getHex(), 0.014), far: new THREE.Fog(sky.getHex(), 90, 320) };
  const at = body.getWorldPosition(new THREE.Vector3());
  const size = Math.min(60, Math.max(4, new THREE.Box3().setFromObject(body).getSize(new THREE.Vector3()).length()));
  this.controls.target.copy(at);
  this.camera.position.copy(at).add(new THREE.Vector3(size * 0.9, size * 0.3, size * 0.9));
  if (w.water && at.y < 0) this.camera.position.y = Math.min(this.camera.position.y, -1.5);
  this.camera.near = 0.05;
  this.camera.updateProjectionMatrix();
  this.controls.maxDistance = Math.max(this.controls.maxDistance, this.whole.radius * 2);
  /* 🌊 SIMVIEW: it lives here: one move or rest at a time (never the file's clips heaped together), acts on top. */
  /* 🔨 ANVIL: an item has no life: it lies on the anvil. */
  if (!item) this.startLife(w.floor);
  /* J (2 Dec: "why is the spider still floating"): its lowest foot on the ground, whatever height the file's origin is at. */
  this.footLift = 0;
  if (!item && w.floor && this.mixer) { this.mixer.update(0); root.position.copy(this.world.base); this.footLift = -footGap(root, body, props); }
  if (!this.life) {
    const first = scenery
      ? (this.world.clips.find((c) => /(^|[_ .-])(idle|ambient|loop|rest)([_ .-]|$)/i.test(c.name)) ?? this.world.clips[0])
      : this.world.clips.find((c) => (item ? /idle|rest/i : /swim|walk|idle|roam|crawl/i).test(c.name)) ?? (item ? undefined : this.world.clips[0]);
    if (first) this.playOnly(first.name);
  }
  /* 💍 ITEMFIX: a block is placed as a block (solid, still); an item goes on the anvil. */
  if (scenery) this.anvilOf();
  else if (item && this.mainIsBlock()) this.blockMain();
  else if (item) { if (!this.life && this.mixer && !this.world.clips.some((c) => /idle|rest/i.test(c.name))) this.mixer.stopAllAction(); this.anvilMain(); } else this.anvilOf();
  /* 🌫 SANDREAL3 (J: "my size and all these settings should autosave for me"): the size, pace and glow J last gave
     this model come back with it, pane open or not. */
  if (this.src && !(item && this.mainIsBlock())) {
    const was = savedSize(this.src, () => standing(root, this.allClips)?.dims ?? null) /* 📏 SIZECHART */, size = was && item && !scenery ? Math.max(0.5, Math.min(2, was)) : was, kept = savedSettings(this.src);
    if (size && Math.abs(this.sizeNow() - size) > 1e-3) this.setSize(size);
    if (kept.pace !== undefined) this.setPace(kept.pace);
    if (kept.glow !== undefined && this.glowNow() !== null) this.setGlow(kept.glow);
  }
  this.rideWorld();
  this.spawnFish(w.anchor[0], w.anchor[2]);
  this.dirty = true;
}

/**
 * 🌳 BIOMES (J, 2 Dec: "map the best parts of it and load in certain parts based on what i need"): the world becomes a
 * real place cut from the one Minecraft seed (null: back to the generated world). Every creature is set down again in
 * it: swimmers in its water, the rest on dry ground near the middle.
 */
export function loadPlace(this: ModelStage, file: PlaceFile | null, kinds?: string[]): boolean {
  const w = this.world, root = this.root;
  if (!w || !root) return false;
  this.gen?.dispose();
  /* 💬 SANDWORDS (🧫 SIMTEST: every loaded place had creepers and villagers only, no animals): the old ground's animals go */
  preyFieldOf(this.scene).reset();
  // Only the main model and guests survive a place change. Reserve each accepted
  // spawn immediately, without mutating the saved place or its spawn list.
  const active = [mainKind(this), ...guestKinds(this)];
  const admit = (name: string, force = false) => {
    const kind = actorKind(name);
    if (!canSpawnActor(kind, active, { force })) return false;
    if (isBossKind(kind)) active.push(kind);
    return true;
  };
  const mobs = (file as PlaceFile & { mobs?: { kind: string; force?: boolean }[] } | null)?.mobs;
  if (file && mobs) file = { ...file, mobs: mobs.filter(m => admit(m.kind, m.force)) } as PlaceFile;
  else if (kinds) kinds = kinds.filter(k => admit(k));
  const gen = file ? new PlaceWorld(file, kinds) : new GenWorld(w.water ? "sea" : "land");
  this.gen = gen;
  this.scene.add(gen.group);
  w.env = gen.group;
  w.grounds.clear();
  gen.follow(0, 0);
  /* 🐾 MOBWALK: a creature of the water starts where the water is deep enough for its whole body (else as deep as before). */
  /* 🪂 SANDGROUND (🧫 SIMTEST: the T-rex set down in Big cave stood 19 blocks up, its tail on a ledge): a walker is set
     down where its whole body has room on ground it can stand on, all of it on the land. */
  const land = landNow.call(this);
  // Hidden sandbox actors need no dry footing in a vessel round.
  const spot = (water: boolean, x: number, z: number, deep = 2, need = deep, r = 1): [number, number] =>
    file?.id.startsWith("arena_hijacked_sea_") ? [x, z] :
    (water ? gen.nearestWater(x, z, need) ?? gen.nearestWater(x, z, deep) : null) ?? nearestRoom(gen.world, x, z, r, { land }) ?? gen.nearestDry(x, z);
  /* 🌊 DEEPSEA2: in the deep dark sea the creature starts where the take's first creature lives (over 50+ deep water) */
  const first = file?.biome === "deepsea" ? (file as PlaceFile & { mobs?: { x: number; z: number }[] }).mobs?.[0] : undefined;
  const [mx, mz] = first ? [first.x, first.z] : spot(w.water, 0, 0, Math.min(4, Math.max(2, this.mainR * this.sized * 0.5)), w.water ? this.mainNeed() : 2, this.mainR * this.sized);
  const dx = mx - w.base.x, dz = mz - w.base.z;
  root.position.x += dx; root.position.z += dz;
  /* 🌊 DEEPSEA2: in the deep dark sea a swimmer starts well down, over the floor (not at the top of 80 blocks of water) */
  const deep = file?.biome === "deepsea";
  /* the box a creature is kept in reaches the trench's bottom (about 117 down), not the ocean's 80 */
  w.bounds.min[1] = deep ? Math.min(-140, (file?.y0 ?? 0) - (file?.sea ?? 62)) : w.water ? -80 : -60;
  root.position.y = w.water ? (deep ? Math.min(-6, gen.groundAt(mx, mz) + 10) : root.position.y) : gen.groundAt(mx, mz);
  w.base.set(mx, root.position.y, mz);
  w.last.add(new THREE.Vector3(dx, 0, dz));
  root.updateMatrixWorld(true);
  w.person.position.set(mx + 4, gen.groundAt(mx + 4, mz + 4), mz + 4);
  const ground = (x: number, z: number) => this.groundAt(x, z);
  this.guests.forEach((g, i) => {
    g.wet = { water: (x, z) => gen.waterAt(x, z), nearest: (x, z, deep) => gen.nearestWater(x, z, deep) };
    const a = (i + 1) * 2.4, r = 4 + i * 1.5;
    const [x, z] = spot(!!g.water, mx + Math.cos(a) * r, mz + Math.sin(a) * r, Math.min(4, Math.max(2, g.radius * 0.5)), g.needDepth, g.radius);
    g.place(x, z, ground);
  });
  if (this.life) this.life.home.copy(w.base);
  if (this.anvil) { if (this.anvil.has(root)) root.position.set(0, 0, 0); this.anvilSpot(); }
  this.controls.target.set(mx, w.base.y + 1, mz);
  /* a view from above and aside, so the place shows round the creature (not a tree trunk in the face) */
  let over = w.base.y + 22;
  if (gen instanceof PlaceWorld && !deep) for (let t = 0; t <= 1; t += 0.1) over = Math.max(over, gen.place.topAt(mx + 24 * t, mz + 34 * t) + 8 + 6 * t);
  /* 🌊 DEEPSEA2: under the water, a little above and aside, looking at it in the dark */
  if (deep) over = Math.min(-3, w.base.y + 8);
  this.camera.position.set(mx + (deep ? 16 : 24), over, mz + (deep ? 22 : 34));
  w.follow = w.look.getWorldPosition(new THREE.Vector3()).toArray() as V3;
  this.whole.center.copy(this.controls.target);
  if (file) { this.whole.radius = Math.max(140, (gen as PlaceWorld).place.half * 1.6); this.controls.maxDistance = Math.max(this.controls.maxDistance, this.whole.radius * 2); }
  if (this.fish) this.spawnFish(mx, mz);
  /* 🕸 SPIDERBIOME (J, 3 Dec: "the spider and its spiderlings … generated according to biome"): the biome's look, or a random existing one. */
  this.dressSpiders(file);
  syncVessels(this);
  this.sun.stale = true;
  this.dirty = true;
  return true;
}

type Painted = { name: string; color?: THREE.Color };
/** 🕸 SPIDERBIOME: every spider here (the main one and guests) and its spiderlings wear the place's biome slot, or (an
 *  empty slot) a random pick of the existing looks; back in the generated world they wear their files' own colours again. */
export function dressSpiders(this: ModelStage, place: { id?: string; biome?: string } | null, table?: SpiderTable): Pick | null {
  const roots = [this.root, ...this.guests.map((g) => g.root)].filter((r): r is THREE.Object3D => !!r && isSpider(r as never));
  const own = this.spiderOwn;
  for (const r of roots) r.traverse((o) => { const m = (o as THREE.Mesh).material; for (const x of (m ? (Array.isArray(m) ? m : [m]) : []) as Painted[]) if (x.color && !own.has(x)) own.set(x, x.color.getHexString()); });
  if (!place) {
    for (const r of roots) r.traverse((o) => { const m = (o as THREE.Mesh).material; for (const x of (m ? (Array.isArray(m) ? m : [m]) : []) as Painted[]) { const h = own.get(x); if (h && x.color) x.color.set(`#${h}`); } });
    this.spiderPick = null;
    this.dirty = true;
    return null;
  }
  const pick = pickSpider(slotOf(place), table ?? this.spiderTable ?? (SPIDER_TABLE as unknown as SpiderTable));
  for (const r of roots) wearLook(r as never, pick.look);
  this.spiderPick = roots.length ? pick : null;
  this.dirty = true;
  return this.spiderPick;
}

/** Tests: the loaded place's block census and the ground/water/depth at a spot. */
export function placeState(this: ModelStage, x = 0, z = 0): { id: string; biome: string; census: Record<string, number>; ground: number; water: number | null; depth: number; calls: number; mobs: ReturnType<PlaceWorld["mobs"]["state"]>; glow: number; fog: { colour: string; density: number } | null; camY: number; clear: boolean } | null {
  const g = this.gen;
  if (!(g instanceof PlaceWorld)) return null;
  /* 🌊 DEEPSEA2: the glowing draws and the water's murk now (tests/deepsea2.mjs) */
  let glow = 0;
  g.group.traverse((o) => { if (/^place_glow/.test(o.name)) glow += (o as THREE.InstancedMesh).count; });
  const f = this.scene.fog;
  return { id: g.id, biome: g.place.f.biome, census: g.census(), ground: g.groundAt(x, z), water: g.waterAt(x, z), depth: g.place.depthAt(x, z), calls: g.stats().calls, mobs: g.mobs.state(), glow, fog: f instanceof THREE.FogExp2 ? { colour: f.color.getHexString(), density: f.density } : null, camY: this.camera.position.y, clear: !!this.scene.userData.clearWater };
}

/** 🪂 SANDGROUND: the square of land the creatures live on now: a place's own edges, or the chunks drawn of the endless world. */
export function landNow(this: ModelStage): Land | null {
  const g = this.gen;
  if (!g) return null;
  if (g instanceof PlaceWorld) return landOf(g.world);
  return g.extent();
}
/** 🪂 SANDGROUND: how far a body of radius `r` at the spot is past the land's edge (0: all of it on the land). */
export function pastEdge(this: ModelStage, x: number, z: number, r: number, land = landNow.call(this)): number {
  if (!land) return 0;
  const [a, b] = keepOnLand(land, x, z, r);
  return Math.hypot(a - x, b - z);
}
/** 🪂 SANDGROUND: the endless world drawn big enough for its biggest creature (`roomFor`). */
export function roomForGiants(this: ModelStage) {
  const g = this.gen;
  if (!(g instanceof GenWorld) || !this.world) return;
  let r = this.mainIsItem() ? 1 : this.mainR * this.sized;
  for (const x of this.guests) if (!x.item && !x.isCityScenery && x.radius > r) r = x.radius;
  const n = roomFor(r);
  if (n > g.radius) setWorldSize.call(this, n);
}
export function setWorldSize(this: ModelStage, r: number) {
  const t = this.controls.target;
  if (this.gen?.setRadius(r, t.x, t.z)) { this.whole.radius = Math.max(140, (this.gen.radius * 2 + 1) * 32 * 0.75); this.controls.maxDistance = Math.max(this.controls.maxDistance, this.whole.radius * 2); this.sun.stale = true; this.dirty = true; }
}


/** 🌊 SIMVIEW (J: "this button is supposed to toggle shaders, it's making me look at the sun still"): shaded (sun, shadows, reflections) or plain light; the camera stays. */
export function setShaders(this: ModelStage, on: boolean) {
  this.shaded = on;
  this.sun.light.castShadow = on;
  this.sun.light.intensity = on ? (this.floating ? 1.5 : 1.1) : 0.35;
  this.sun.disc.visible = on;
  this.scene.environmentIntensity = on ? (this.floating ? 0.45 : 0.35) : 0;
  if (!this.plainLight) { this.plainLight = new THREE.AmbientLight(0xffffff, 0); this.scene.add(this.plainLight); }
  this.plainLight.intensity = on ? 0 : 1.6;
  this.sun.stale = true;
  this.dirty = true;
}

export function shadersNow(this: ModelStage): boolean { return this.shaded; }

/** 🌊 SIMVIEW part 2: the generated world now (tests; the per-frame cost note). */
export function genState(this: ModelStage): { ground: string; chunks: number; built: number; calls: number; groundHere: number | null } | null {
  const g = this.gen, w = this.world;
  return g && w ? { ground: g.ground, ...g.stats(), groundHere: g.groundAt(w.base.x, w.base.z) } : null;
}


/** 🌊 DEEPSEA2: "Clear water" (Load place, deep sea): no murk and no dark, to look over the whole generated floor. */
export function setClearWater(this: ModelStage, on: boolean) { this.scene.userData.clearWater = on; this.dirty = true; }
/** 🌊 DEEPSEA2: how dark the water is at a depth (0 at the top, 1 from about 70 blocks down), smooth. */
export function deepDark(depth: number): number { const t = Math.max(0, Math.min(1, depth / 70)); return t * t * (3 - 2 * t); }
const ABYSS = new THREE.Color("#01060c");
const lit = new WeakMap<THREE.Light, { base: number; last: number }>();
/** Every light (and the sky's light) at `dim` of what it was set to; a light set anew meanwhile (shaders on/off, a new
 *  light) takes its new value as its full one. Kept per scene; only walks the scene when the dim changes. */
function dimLights(scene: THREE.Scene, dim: number) {
  const q = Math.round(dim * 50) / 50, u = scene.userData as { dimNow?: number; envBase?: number; envLast?: number };
  if (q === (u.dimNow ?? 1)) return;
  if (u.envLast === undefined || Math.abs(scene.environmentIntensity - u.envLast) > 1e-6) u.envBase = scene.environmentIntensity;
  scene.traverse((o) => {
    const l = o as THREE.Light;
    if (!l.isLight) return;
    let st = lit.get(l);
    if (!st || Math.abs(l.intensity - st.last) > 1e-6) { st = { base: l.intensity, last: 0 }; lit.set(l, st); }
    l.intensity = st.last = st.base * q;
  });
  scene.environmentIntensity = u.envLast = (u.envBase ?? scene.environmentIntensity) * q;
  u.dimNow = q;
}

/** Each frame while a world is on: the camera moves with the body, the water's fog when under it, props only in use. */
/** A beam out on any creature: a beam/laser/ray part, every parent shown, drawn at size (not shrunk away by its clip). */
const BEAM = /(^|_)(beam|laser|lazer|ray)(_|\d|$)/i;
function beamOut(this: ModelStage): boolean {
  const u = this.scene.userData as { beams?: THREE.Object3D[]; beamsAt?: number };
  const now = performance.now();
  if (!u.beams || now - (u.beamsAt ?? 0) > 2000) {
    const list: THREE.Object3D[] = [];
    for (const r of [this.root, ...this.guests.map((g) => g.root)]) r?.traverse((o) => { if ((o as THREE.Mesh).isMesh && BEAM.test(o.name)) list.push(o); });
    u.beams = list; u.beamsAt = now;
  }
  return u.beams.some((o) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return !!o.parent && !shrunk(o); });
}

export function rideWorld(this: ModelStage, dt = 0) {
  const w = this.world;
  if (!w) return;
  /* 🌊 SIMVIEW part 2: the generated world grows round what the camera looks at; light and far plane go with it. */
  if (this.gen) { const t = this.controls.target; if (this.gen.follow(t.x, t.z)) { this.sun.stale = true; this.dirty = true; } this.whole.center.copy(t); }
  /* 🌳 BIOMES: the place's stand-in mobs live (creeper at the person, villagers away from creepers and creatures) */
  if (this.gen instanceof PlaceWorld && dt > 0) {
    const t = this.controls.target;
    const living = [...(this.mainIsItem() ? [] : [{ x: w.base.x, z: w.base.z }]), ...this.guests.filter((g) => !g.item && !g.isCityScenery && !g.block).map((g) => ({ x: g.base.x, z: g.base.z }))];
    this.gen.step(Math.min(dt, 0.1), { x: w.person.position.x, z: w.person.position.z }, living, { x: t.x, z: t.z });
  }
  /* 🎬 SIMSTUDIO part 2 (J: "every model is bound by its display box (sea floor, walls)"): the clip moves the body, the
     box pulls it back in: the root is shifted by however far the body went out, so it slides along a wall or the floor. */
  const root = this.root, laid = !!this.anvil?.has(root);
  if (root && !laid) {
    root.position.copy(w.base);
    root.position.y += this.footLift * this.sized;
    root.updateMatrixWorld(true);
    const raw = w.look.getWorldPosition(new THREE.Vector3());
    const kept = keepInBox(raw.toArray() as V3, w.bounds, w.margin, this.groundAt(raw.x, raw.z), w.low);
    if (kept[0] !== raw.x || kept[1] !== raw.y || kept[2] !== raw.z) { root.position.add(new THREE.Vector3(...kept).sub(raw)); root.updateMatrixWorld(true); }
    this.standMain();
  }
  syncVessels(this);
  const here = w.look.getWorldPosition(new THREE.Vector3());
  /* J: "the screen shouldn't move with the animation": the camera stays put while the body sways near its spot and is
     dragged only by the part of a move that goes somewhere. */
  const was = w.follow;
  w.follow = deadZone(was, here.toArray() as V3, w.sway);
  const d = new THREE.Vector3(w.follow[0] - was[0], w.follow[1] - was[1], w.follow[2] - was[2]);
  /* 🔊 SOUNDEAR: while something is up over the anvil the view is on that: the creature walking off does not drag it away */
  if (d.lengthSq() > 1e-8 && this.followId === "main" && !this.flyer?.on && !laid && this.anvil?.state !== "up" && !galleryOf(this)?.hold) { this.camera.position.add(d); this.controls.target.add(d); this.dirty = true; }
  /* J (same picture): the camera never goes inside a creature. 🎥 SANDCAM: nor inside any guest, a block, a tree or
     under the world; out along the line from what it looks at (stage/camclear.ts). The old push out of the first
     model's whole box threw the camera to the top of Godzilla (43 blocks up) in every view.
     🦅 PLAYIN: while you fly or walk the camera is yours (no follow, no push out of a body). */
  if (root && !this.flyer?.on && this.anvil?.state !== "up") this.clearCamera();
  if (here.distanceToSquared(w.last) > 1e-8) this.dirty = true;
  const step = here.clone().sub(w.last);
  w.last.copy(here);
  this.flashHurt();
  if (dt > 0 && this.mixer && step.length() < 20) for (const a of (this.mixer as unknown as { _actions: THREE.AnimationAction[] })._actions) {
    if (!a.isRunning()) continue;
    const m = (w.moves[a.getClip().name] ??= { distance: 0, time: 0 });
    m.distance += step.length(); m.time += dt;
  }
  /* 🌊 DEEPSEA2: the deep dark sea is water round any creature, a walker on its floor too */
  const under = (w.water || (this.gen instanceof PlaceWorld && this.gen.place.f.biome === "deepsea")) && this.camera.position.y < 0;
  /* 🌊 DEEPSEA2 (J, 9 Dec: "deep dark sea"; after the Depth Fog mod): the deeper the camera, the darker the water and the
     closer the murk, to near black by about 70 blocks down; the lights dim with it, so what glows is what you see. */
  const clear = !!this.scene.userData.clearWater;
  const dark = under && !clear ? deepDark(-this.camera.position.y) : 0;
  if (under) { w.under.color.copy(w.deep).lerp(ABYSS, dark); w.under.density = clear ? 0.004 : 0.014 + dark * 0.04; }
  /* 🌫 SANDREAL2 (J: "simulate the black hole area light dimming effects that godzillas beam should have"): while a beam
     is out (a beam, laser or ray part drawn at size), the light is pulled down round it, eased in and out over ~0.4 s. */
  const u = this.scene.userData as { beamDim?: number };
  const beam = LOOK.beamDark && beamOut.call(this) ? 1 : 0;
  u.beamDim = (u.beamDim ?? 0) + (beam - (u.beamDim ?? 0)) * Math.min(1, (dt || 0.016) * 5);
  if (u.beamDim < 0.01 && !beam) u.beamDim = 0;
  if (u.beamDim > 0) this.dirty = true;
  dimLights(this.scene, (1 - 0.8 * dark) * (1 - 0.65 * u.beamDim));
  /* 🕷 SPIDERACT (J, 3 Dec: "when i get far i can hardly see anything, i dont want fog like this … i want the bckground i
     actually choose in the top right!!"): on the board the canvas stays clear above water, so the background J picks
     (top right) shows behind the world, and there is no haze over land; under water keeps its deep colour and murk. */
  /* 🌿 SHADELOOK (J, 3 Dec, his game as the reference): the game sky with its border haze in Play/Fly/Held (or always,
     as the World pane says); on the board without it, the background J picks still shows, with no haze over land. */
  const skyUp = this.shaded && !under && !!this.shade?.skyOn(/* 💎 LIGHTLAB */ !!labOf(this)?.active || !!this.flyer?.on || !!this.follow || /* 🧱 SANDROUNDS (J, 12 Dec: "this also is a worse light … or even the sandbox"): a round is looked at in daylight */ !!this.rounds?.id || !!this.person?.view);
  if (skyUp && this.shade) this.shade.setReach(this.gen ? this.gen.radius * 32 + 16 : 160, this.flyer?.on ? 0 : this.camera.position.distanceTo(this.controls.target));
  this.skyUp = skyUp;
  const bg = under ? w.under.color : skyUp || (this.shaded && this.floating) ? null : w.sky;
  if (bg ? !(this.scene.background instanceof THREE.Color) || !this.scene.background.equals(bg) : this.scene.background !== null) { this.scene.background = bg ? bg.clone() : null; this.dirty = true; }
  const fog = under ? w.under : skyUp && this.shade!.fogOn() ? this.shade!.haze : null;
  if (this.scene.fog !== fog) { this.scene.fog = fog; this.dirty = true; }
  if (w.props.length && this.mixer) {
    const acts = (m: THREE.AnimationMixer) => (m as unknown as { _actions: THREE.AnimationAction[] })._actions;
    const on = [...acts(this.mixer), ...(this.life ? acts(this.life.layer) : [])].filter((a) => a.isRunning() || (a.paused && a.enabled)).map((a) => a.getClip());
    for (const o of w.props) { const n = THREE.PropertyBinding.sanitizeNodeName(o.name); o.visible = on.some((c) => c.tracks.some((t) => t.name.startsWith(`${n}.`))); }
  }
}


/** The World with a villager's house in it, by the drawn world and then by the villager; it asks him for his walls live. */
const housed = new WeakMap<World, WeakMap<NonNullable<ModelStage["person"]>, World>>();
/** The World of a scene that is not blocks, by that scene (by the stage while it has none). */
const loose = new WeakMap<object, World>();

/**
 * 🌍 ONEWORLD: the one World this sandbox stands in: the seeded world or the place it draws, else (a loaded scene
 * model) its ground by ray casts. The player (Play, Fly, Held) walks, swims and flies on it. The same object every time
 * while the world and the villager stay (it is asked for many times a frame).
 */
export function oneWorld(this: ModelStage): World {
  /* 🎪 SANDSTAGE: the villager's house stands in the world: you bump into it and stand on its roof */
  const p = this.person;
  if (this.gen && p?.hasHouse) {
    const w = this.gen.world;
    let byPerson = housed.get(w);
    if (!byPerson) housed.set(w, byPerson = new WeakMap());
    const had = byPerson.get(p);
    if (had) return had;
    const o = Object.create(w) as { -readonly [K in keyof World]: World[K] };
    o.solid = (x, y, z) => p.wallAt(x, y, z) || w.solid(x, y, z);
    o.fillAt = (x, y, z) => (p.wallAt(x, y, z) ? "solid" : w.fillAt(x, y, z));
    o.blockAt = (x, y, z) => (p.wallAt(x, y, z) ? "oak_planks" : w.blockAt(x, y, z));
    o.heightAt = (x, z) => Math.max(w.heightAt(x, z), p.roofAt(x, z) ?? -Infinity);
    byPerson.set(p, o);
    return o;
  }
  if (this.gen) return this.gen.world;
  const wScene = this.world;
  const key = wScene ?? this;
  let open = loose.get(key);
  if (!open) loose.set(key, open = looseWorld((x, z) => sceneGround(wScene, x, z), () => null));
  return open;
}

/** 🎬 SIMSTUDIO part 2: the scene's ground (not water) under a spot, asked once per 2-block cell. Counts dug craters & placed blocks. */
export function groundAt(this: ModelStage, x: number, z: number): number | null {
  const w = this.world;
  if (!w) return null;
  if (this.gen) {
    const h = this.gen.groundAt(x, z);
    const edits = this.playKit()?.edits ?? this.flyer?.edits;
    return edits ? edits.heightAt(this.oneWorld(), x, z, h) : h;
  }
  const baseH = sceneGround(w, x, z);
  if (baseH === null) return null;
  const edits = this.playKit()?.edits ?? this.flyer?.edits;
  return edits ? edits.heightAt(this.oneWorld(), x, z, baseH) : baseH;
}

// Loose-world solidity must sample the original scene, never the edits that query it.
function sceneGround(w: ModelStage["world"], x: number, z: number) {
  if (!w) return null;
  const key = `${Math.round(x / 2)},${Math.round(z / 2)}`;
  if (!w.grounds.has(key)) {
    const hit = new THREE.Raycaster(new THREE.Vector3(Math.round(x / 2) * 2, w.bounds.max[1] + 50, Math.round(z / 2) * 2), new THREE.Vector3(0, -1, 0)).intersectObject(w.env, true).find((h) => !/water/i.test(h.object.name));
    w.grounds.set(key, hit?.point.y ?? null);
  }
  return w.grounds.get(key) ?? null;
}


/**
 * 🎬 SIMSTUDIO part 2 (J: "hurt = instant damage and its hurt reaction with the red damage flash like in game, not a
 * video"): at once, the model goes red for half a second as in Minecraft and plays its hurt clip once (when the file
 * has one), then goes back to what it was doing.
 */
/** 🎬 SIMONE (J: "my sliders all should always be present"): the model's size (1 = as made) and every clip's pace, live. */
export function setSize(this: ModelStage, f: number) {
  if (!this.root) return;
  const k = Math.max(0.05, f);
  /* 🔨 ANVIL: on the anvil its holder carries the size */
  if (!this.anvil?.has(this.root)) this.root.scale.multiplyScalar(k / this.sized);
  this.sized = k;
  this.root.updateMatrixWorld(true);
  this.dirty = true;
}

export function sizeNow(this: ModelStage): number { return this.sized; }


/**
 * 🎬 SIMONE part 4 (J, crab wall mark 20:30: "the wall shatter should be instant on collision with the crab, blowing and
 * knocking the blocks away"): the blocks named `…_chunk_…` (not a prey's pieces) stand as the file has them until any
 * other part of the model, or a block already flying, touches one; that block is thrown at once, away from the touch,
 * spins, falls and settles on the floor, and knocks the ones it hits. When the clip starts over, the wall stands again.
 */
export function findLoose(this: ModelStage, obj: THREE.Object3D) {
  this.loose = []; this.hitters = []; this.looseBones = []; this.looseTime = 0; this.looseRand = seeded(7);
  const inLoose = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p; p = p.parent) if (isLooseBlock(p.name)) return true; return false; };
  obj.traverse((o) => {
    if (isLooseBlock(o.name) && !(o.parent && inLoose(o.parent))) this.loose.push({ node: o, rest: [o.position.clone(), o.quaternion.clone(), o.scale.clone()], free: false, moving: false, p: [0, 0, 0], v: [0, 0, 0], spin: [0, 0, 0], q: new THREE.Quaternion(), s: new THREE.Vector3(1, 1, 1), half: 0 });
    else if ((o as THREE.Mesh).isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh && !inLoose(o)) this.hitters.push(o);
  });
  /* A skinned body's mesh box stays where it was bound: its bones are where it really is, so each bone touches. */
  const bones = new Set<THREE.Object3D>();
  obj.traverse((o) => { const sk = (o as THREE.SkinnedMesh).isSkinnedMesh ? (o as THREE.SkinnedMesh).skeleton : null; if (sk && !inLoose(o)) for (const b of sk.bones) if (!inLoose(b)) bones.add(b); });
  this.looseBones = [...bones];
  if (this.loose.length) this.looseFloor = new THREE.Box3().setFromObject(obj).min.y;
}


export function standLoose(this: ModelStage) {
  for (const b of this.loose) {
    if (!b.free) continue;
    b.free = false; b.moving = false;
    b.node.position.copy(b.rest[0]); b.node.quaternion.copy(b.rest[1]); b.node.scale.copy(b.rest[2]);
  }
  this.looseRand = seeded(7);
}


export function boxOf(this: ModelStage, o: THREE.Object3D): [Vec, Vec] | null {
  const b = new THREE.Box3().expandByObject(o, false);
  return b.isEmpty() ? null : [b.min.toArray() as Vec, b.max.toArray() as Vec];
}


export function stepLoose(this: ModelStage, dt: number) {
  const root = this.root;
  if (!root) return;
  const on = this.clips[0] && this.mixer ? this.mixer.existingAction(this.clips[0])?.time ?? 0 : 0;
  if (wentBack(this.looseTime, on)) this.standLoose();
  this.looseTime = on;
  if (!this.shatterOn) return;
  root.updateMatrixWorld(true);
  const standing = this.loose.filter((b) => !b.free && b.node.visible && b.node.getWorldScale(new THREE.Vector3()).x > 0.01);
  if (standing.length) {
    const hits: { box: [Vec, Vec]; power: number; name: string }[] = [];
    for (const h of this.hitters) if (h.visible) { const box = this.boxOf(h); if (box) hits.push({ box, power: 1, name: h.name }); }
    const bp = new THREE.Vector3(), r = this.looseReach();
    for (const b of this.looseBones) { b.getWorldPosition(bp); hits.push({ box: [[bp.x - r, bp.y - r, bp.z - r], [bp.x + r, bp.y + r, bp.z + r]], power: 1, name: b.name }); }
    this.looseGap = Infinity;
    for (const b of this.loose) if (b.moving) { const box = this.boxOf(b.node); if (box) hits.push({ box, power: 0.6, name: b.node.name }); }
    for (const b of standing) {
      const box = this.boxOf(b.node);
      if (!box) continue;
      const hit = hits.find((h) => touches(box, h.box));
      for (const h of hits) { let g = 0; for (let i = 0; i < 3; i++) g = Math.max(g, h.box[0][i]! - box[1][i]!, box[0][i]! - h.box[1][i]!); if (g < this.looseGap) { this.looseGap = g; this.looseNear = `${h.name} → ${b.node.name} ${h.box[0].map((x) => x.toFixed(1))}..${h.box[1].map((x) => x.toFixed(1))} | ${box[0].map((x) => x.toFixed(1))}`; } }
      if (!hit) continue;
      const touch: Vec = [(hit.box[0][0] + hit.box[1][0]) / 2, (hit.box[0][1] + hit.box[1][1]) / 2, (hit.box[0][2] + hit.box[1][2]) / 2];
      const at = b.node.getWorldPosition(new THREE.Vector3());
      const thrown = throwFrom([(box[0][0] + box[1][0]) / 2, (box[0][1] + box[1][1]) / 2, (box[0][2] + box[1][2]) / 2], touch, hit.power, this.looseRand);
      b.free = true; b.moving = true;
      b.p = at.toArray() as Vec; b.v = thrown.v; b.spin = thrown.spin;
      b.q = b.node.getWorldQuaternion(new THREE.Quaternion()); b.s = b.node.getWorldScale(new THREE.Vector3());
      b.half = Math.max(0.01, at.y - box[0][1]);
    }
  }
  const turn = new THREE.Quaternion(), e = new THREE.Euler(), m = new THREE.Matrix4(), inv = new THREE.Matrix4();
  for (const b of this.loose) {
    if (!b.free) continue;
    if (b.moving && dt > 0) {
      const floor = this.world ? this.groundAt(b.p[0], b.p[2]) ?? this.looseFloor : this.looseFloor;
      b.moving = fly(b.p, b.v, b.spin, dt, floor, b.half);
      b.q.premultiply(turn.setFromEuler(e.set(b.spin[0] * dt, b.spin[1] * dt, b.spin[2] * dt)));
    }
    const parent = b.node.parent;
    if (!parent) continue;
    inv.copy(parent.matrixWorld).invert();
    m.compose(new THREE.Vector3(...b.p), b.q, b.s).premultiply(inv);
    m.decompose(b.node.position, b.node.quaternion, b.node.scale);
    b.node.updateMatrixWorld(true);
  }
  this.dirty = true;
}


/** A bone's reach: a tenth of a typical block's size in this model, at least a fifth of a block. */
export function looseReach(this: ModelStage): number {
  const b = this.loose[0] ? this.boxOf(this.loose[0].node) : null;
  return Math.max(0.2, b ? Math.max(b[1][0] - b[0][0], b[1][1] - b[0][1], b[1][2] - b[0][2]) * 0.5 : 0.3);
}

export function shatterState(this: ModelStage): { on: boolean; blocks: number; free: number; moving: number; hitters: number; bones: number; gap: number | null; near: string } {
  return { on: this.shatterOn, blocks: this.loose.length, free: this.loose.filter((b) => b.free).length, moving: this.loose.filter((b) => b.moving).length, hitters: this.hitters.length, bones: this.looseBones.length, gap: Number.isFinite(this.looseGap) ? Math.round(this.looseGap * 100) / 100 : null, near: this.looseNear };
}


/** 🏠 HUB 5: what the world shows now (tests, the Behaviour pane). */
export function worldState(this: ModelStage): { on: boolean; look: number[]; camera: number[]; inside: boolean; red: number; person: number[]; props: string[]; under: boolean; clips: { name: string; duration: number; running: boolean }[] } | null {
  const w = this.world;
  if (!w) return null;
  const r = (v: THREE.Vector3) => v.toArray().map((x) => Math.round(x * 100) / 100);
  const running = this.runningNames();
  const at = w.look.getWorldPosition(new THREE.Vector3());
  const inside = at.x >= w.bounds.min[0] && at.x <= w.bounds.max[0] && at.z >= w.bounds.min[2] && at.z <= w.bounds.max[2];
  return { on: true, look: r(at), camera: r(this.camera.position), inside, red: this.hurtNow(), person: r(w.person.position), props: w.props.filter((o) => o.visible).map((o) => o.name), under: w.water && this.camera.position.y < 0, clips: w.clips.map((c) => ({ name: c.name, duration: c.duration, running: running.has(c.name) })) };
}

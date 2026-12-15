/**
 * 🧩 STAGESPLIT: The other creatures in the sandbox: who is in it, their steps, walking, pings, the far ones culled, where each is.
 * Moved out of `viewer.ts` unchanged: each function runs as a ModelStage method (`this` is the stage), and
 * ModelStage keeps a one-line stand-in that calls it, so callers and test hooks see the same stage as before.
 */
import { isSpider, wearLook } from "@/features/creatures/spiderBiome";
import * as THREE from "three";
import { Guest, type Other } from "@/features/creatures/guest";
import { massOf } from "@/features/creatures/fight";
import { natureOf } from "@/features/creatures/mind";
import { savedSize } from "@/features/creatures/sizes";
import { standing } from "@/features/sizechart/measure";
import { separate, spots, type Body } from "@/features/creatures/herd";
import { ModelStage } from "../viewer";
import { preyFieldOf } from "@/features/creatures/prey";
import { beamIn } from "@/features/hub/sandui/beam";
import { onAnvil } from "../anvil/items";
import { landNow, pastEdge, roomForGiants } from "./places";


/**
 * J (2 Dec ~01:00: "each round just put all of the models into the same sandbox"): the other models of the sandbox, in
 * the same world as this one, each alive. A guest whose file changed (Swap) keeps its place, heading and size; new ones
 * stand in a row beside the first, each its own width apart. A model with no world gets the land one first.
 * Calls run one after another, so a quick add then remove never leaves a stray. Returns what did not load.
 */
export function setGuests(this: ModelStage, list: { id: string; name: string; url: string; floor: boolean; y: number; water?: boolean }[]): Promise<string[]> {
  const run = this.guestChain.then(() => this.applyGuests(list));
  this.guestChain = run.catch(() => {});
  return run;
}


export async function applyGuests(this: ModelStage, list: { id: string; name: string; url: string; floor: boolean; y: number; water?: boolean }[]): Promise<string[]> {
  if (!this.root || this.disposed) return [];
  /* 🔨 ANVIL (J: "the guns are in the sand box acting like mobs"): items go on the anvil, never among the creatures. */
  const items = list.filter((x) => onAnvil(x.name, x.url)), all = list.length;
  list = list.filter((x) => !onAnvil(x.name, x.url));
  if (all && !this.world) await this.setWorld({ envUrl: "", water: false, anchor: [0, 0, 0], floor: true, person: [4, 0, 4], look: "_root" });
  const errors: string[] = [];
  if (items.length || this.anvil?.shelf.length) errors.push(...((await this.anvilOf()?.setShelf(items.map(({ id, name, url }) => ({ id, name, url })))) ?? []));
  const want = new Map(list.map((g) => [g.id, g]));
  const kept = new Map<string, { x: number; z: number; heading: number; size: number }>();
  for (const g of [...this.guests]) {
    const w = want.get(g.id);
    if (w && w.url === g.url) continue;
    if (w) kept.set(g.id, { x: g.base.x, z: g.base.z, heading: g.heading, size: g.size });
    g.dispose();
    this.guests = this.guests.filter((x) => x !== g);
  }
  const ground = (x: number, z: number) => this.groundAt(x, z);
  const fresh = list.filter((w) => !this.guests.some((g) => g.id === w.id));
  const loaded = await Promise.all(fresh.map((w) => Guest.load(w.id, w.name, w.url, { floor: w.floor, y: w.y, water: w.water }).catch((e) => { errors.push(`${w.name}: ${(e as Error).message}`); return null; })));
  if (this.disposed) { for (const g of loaded) g?.dispose(); return errors; }
  const added: Guest[] = [];
  for (const g of loaded) {
    if (!g) continue;
    this.scene.add(g.root);
    this.sun.dress(g.root);
    this.guests.push(g);
    /* 🕸 SPIDERBIOME: a spider that comes into a place wears the look the place's spiders wear. */
    if (this.spiderPick && isSpider(g.root as never)) wearLook(g.root as never, this.spiderPick.look);
    const gen = this.gen;
    if (gen) g.wet = { water: (x, z) => gen.waterAt(x, z), nearest: (x, z, deep) => gen.nearestWater(x, z, deep) };
    const first = this.startClips.get(g.id);
    if (first) { this.startClips.delete(g.id); window.setTimeout(() => g.play(first), 60); }
    /* 🌊 SIMVIEW3 (J: "size needs to be saved"): the size J last gave this model, in any sandbox. */
    const saved = savedSize(g.url, () => standing(g.root, g.clips)?.dims ?? null); /* 📏 SIZECHART: at the size chart's size */
    if (saved) g.setSize(saved);
    const k = kept.get(g.id);
    if (k) { g.setSize(k.size); g.heading = k.heading; g.place(k.x, k.z, ground); } else added.push(g);
  }
  const firstFill = this.guests.length === added.length && added.length > 0;
  const order = (id: string) => list.findIndex((x) => x.id === id);
  this.guests.sort((a, b) => order(a.id) - order(b.id));
  if (added.length) {
    const w = this.world;
    const sp = spots([this.mainR * this.sized, ...this.guests.map((g) => g.radius)], 2, w ? { x: w.base.x, z: w.base.z } : { x: 0, z: 0 });
    /* 🌊 SIMVIEW3 (J, 03:24: "it should add it to the sandbox were in"): one model added later stands near where you look. */
    const t = this.controls.target;
    this.guests.forEach((g, i) => {
      if (!added.includes(g)) return;
      let x = firstFill ? sp[i + 1]!.x : t.x + (this.r01() - 0.5) * 6, z = firstFill ? sp[i + 1]!.z : t.z + (this.r01() - 0.5) * 6;
      /* J (03:21: "when swimming it needs to be placed in water, we need this 1 to 1"): a creature of the water starts in it. */
      /* 🐾 MOBWALK (J: the kraken "wouldnt come out here so shallow"): where the water is deep enough for its whole body. */
      if (g.water && this.gen) { const wet = this.gen.nearestWater(x, z, g.needDepth) ?? this.gen.nearestWater(x, z, Math.min(4, Math.max(2, g.radius * 0.5))); if (wet) [x, z] = wet; }
      else if (this.gen) [x, z] = this.gen.nearestDry(x, z);
      g.place(x, z, ground);
    });
    /* The far plane and the light reach the whole row. */
    const far = Math.max(...sp.map((s) => Math.hypot(s.x - (w?.base.x ?? 0), s.z - (w?.base.z ?? 0)))) + 20;
    this.whole.radius = Math.max(this.whole.radius, far);
    this.controls.maxDistance = Math.max(this.controls.maxDistance, far * 3);
    /* A sandbox just filled: the camera steps back (same angle) until the whole row is in view. */
    if (firstFill) {
      const xs = sp.map((s, i) => [s.x - (i ? this.guests[i - 1]!.radius : this.mainR * this.sized), s.x + (i ? this.guests[i - 1]!.radius : this.mainR * this.sized)]).flat();
      const lo = Math.min(...xs), hi = Math.max(...xs), mid = (lo + hi) / 2;
      const half = (hi - lo) / 2, fov = (this.camera.fov * Math.PI) / 180;
      const need = (half * 1.15) / Math.tan(Math.atan(Math.tan(fov / 2) * this.camera.aspect));
      const t = this.controls.target, dir = this.camera.position.clone().sub(t).normalize();
      t.set(mid, t.y, sp[0]!.z);
      this.camera.position.copy(t).addScaledVector(dir, Math.max(need, this.camera.position.distanceTo(t)));
    }
  }
  /* 🧭 SANDUI (J, 11 Dec: "generated from its feet up like it teleported in"): each one that joins is built from its feet up, where it stands. */
  for (const g of added) beamIn(this, g.root);
  this.sun.stale = true;
  this.dirty = true;
  return errors;
}

export function sandboxOthers(this: ModelStage): Other[] {
  const w = this.world, out: Other[] = [];
  const hunter = (key: string, name: string, r: number) => { let h = this.hunterOf.get(key); if (h === undefined) { h = natureOf(name, r).hunter; this.hunterOf.set(key, h); } return h; };
  /* 🔨 ANVIL: nor the view's own model when it is one. */
  if (w && !this.mainIsItem()) { const n = this.mainName(); out.push({ id: "main", name: n, at: w.base.clone(), radius: this.mainR * this.sized, dead: this.status.dead, hunter: hunter("main:" + n, n, this.mainR) }); }
  /* 🌫 SANDREAL3: an item (a lantern) is no creature: nobody takes it for kin, prey or a threat. */
  for (const g of this.guests) if (!g.item) out.push({ id: g.id, name: g.name, at: g.base.clone(), radius: g.radius, dead: g.status.dead, hunter: hunter(g.id + g.url, g.name + " " + g.url, g.radius) });
  /* 🦖 BEHAVE: the prey animals set out for the hunters (`prey.ts`). */
  out.push(...preyFieldOf(this.scene).others());
  return out;
}

/** 🦖 BEHAVE: the prey animals: set out by each hunter's sheet (about once a second), then they graze, run and fall. */
export function stepPrey(this: ModelStage, dt: number) {
  const pf = preyFieldOf(this.scene), gen = this.gen;
  if (!gen) return;
  const world = { ground: (x: number, z: number) => this.groundAt(x, z), water: (x: number, z: number) => gen.waterAt(x, z), onMap: (x: number, z: number) => gen.onMap(x, z) };
  const w = this.world;
  const hunters = [...(w && !this.mainIsItem() ? [{ id: "main", name: this.mainName(), at: w.base, radius: this.mainR * this.sized, dead: this.status.dead }] : []), ...this.guests.filter((g) => !g.item).map((g) => ({ id: g.id, name: g.name + " " + g.url, at: g.base, radius: g.radius, dead: g.status.dead }))];
  if (!pf.list.length || Math.random() < dt) pf.sync(hunters, world);
  /* 🐺 PACKHUNT: a wolf pack comes for a mammoth; it turns on the wolf that comes in (unless you set it on something). */
  const turn = (id: string, on: string | undefined) => (wolf: string) => { if (!on || on.startsWith("prey:wolf:")) this.attack(id, wolf); };
  const quarry = hunters.map((h) => { const g = h.id === "main" ? null : this.guest(h.id); return { id: h.id, name: h.name, busy: h.id === "main" ? this.mainHold > 0 : !!g?.holding, foe: () => this.foe(h.id), turnOn: turn(h.id, h.id === "main" ? this.mainTask?.foe.id : g?.foe?.id) }; });
  for (const e of pf.hunt(dt, quarry, world)) this.fightEvent(e);
  pf.step(dt, world, hunters, this.camera.position);
}


export function stepGuests(this: ModelStage, dt: number) {
  const ground = (x: number, z: number) => this.groundAt(x, z);
  stepPrey.call(this, dt);
  this.othersNow = this.sandboxOthers();
  const led = this.followId === "main" ? null : this.guest(this.followId);
  const from = led ? led.base.clone() : null;
  /* 👁 SENSES: each notices only what it sees, hears or feels; a fighter strikes with its real striking part. */
  this.feedShapes();
  /* 👀 LOOKCURSOR (J: "make them look at the cursor … dont consider my camera at all"): the pointer's ground spot, unless sent somewhere */
  /* 🪂 SANDGROUND: the endless world is drawn big enough for its biggest creature; nobody walks off the land. */
  roomForGiants.call(this);
  const land = landNow.call(this);
  const was = this.guests.map((g) => [g.base.x, g.base.z] as const);
  const mainWas = this.world ? [this.world.base.x, this.world.base.z] as const : null;
  for (const g of this.guests) { g.lookAt = () => this.gazeOf(g.id); g.others = () => this.perceivedBy(g.id); g.foeOf ??= (id) => this.foe(id); g.pastEdge ??= (x, z) => pastEdge.call(this, x, z, g.radius); g.step(dt, ground); }
  const w = this.world;
  /* ⚔ FIGHTS: what they sent out (hits, dodges, footfalls) shakes the camera and rings out; the first model is carried
     by a knockback; bodies that touch are pushed apart by weight (the lighter further), never through each other. */
  for (const g of this.guests) { for (const e of g.events) this.fightEvent(e); g.events.length = 0; }
  if (w && (this.mainKnock[0] || this.mainKnock[1])) {
    w.base.x += this.mainKnock[0] * dt; w.base.z += this.mainKnock[1] * dt;
    const k = Math.exp(-dt * 4); this.mainKnock[0] *= k; this.mainKnock[1] *= k;
    if (Math.hypot(this.mainKnock[0], this.mainKnock[1]) < 0.02) this.mainKnock = [0, 0];
  }
  {
    const all: { x: number; z: number; r: number; m: number; set: (x: number, z: number) => void }[] = [
      ...(w ? [{ x: w.base.x, z: w.base.z, r: this.apartR("main", this.mainR * this.sized), m: this.life ? massOf(this.mainR * this.sized) : 1e9, set: (x: number, z: number) => { w.base.x = x; w.base.z = z; } }] : []),
      ...this.guests.map((g) => ({ x: g.base.x, z: g.base.z, r: this.apartR(g.id, g.radius), m: g.mass, set: (x: number, z: number) => { g.base.x = x; g.base.z = z; if (g.fighter) { g.fighter.x = x; g.fighter.z = z; } } })),
    ];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i]!, b = all[j]!, dx = b.x - a.x, dz = b.z - a.z, d = Math.max(1e-6, Math.hypot(dx, dz)), over = a.r + b.r - d;
      if (over <= 0) continue;
      const wa = b.m / (a.m + b.m), wb = 1 - wa;
      a.x -= (dx / d) * over * wa; a.z -= (dz / d) * over * wa; b.x += (dx / d) * over * wb; b.z += (dz / d) * over * wb;
      a.set(a.x, a.z); b.set(b.x, b.z);
    }
  }
  this.stepTeams(dt);
  const av = this.anvil && !this.anvil.has(this.root) ? this.anvil.group.position : null;
  const bodies: Body[] = [...(w ? [{ x: w.base.x, z: w.base.z, r: this.apartR("main", this.mainR * this.sized), fixed: !this.life }] : []), ...this.guests.map((g) => ({ x: g.base.x, z: g.base.z, r: this.apartR(g.id, g.radius) })), /* nobody walks through the anvil */ ...(av ? [{ x: av.x, z: av.z, r: 0.6, fixed: true }] : [])];
  if (separate(bodies)) {
    let i = 0;
    if (w) { const b = bodies[i++]!; w.base.x = b.x; w.base.z = b.z; }
    for (const g of this.guests) { const b = bodies[i++]!; g.base.x = b.x; g.base.z = b.z; g.root.position.x = b.x; g.root.position.z = b.z; }
  }
  this.touchApart();
  /* 🪂 SANDGROUND: whatever moved it this frame (its walk, a fight, a knockback, a push apart), a body that went further
     past the land's edge goes back to where it stood (one already out may still come in). */
  if (land) {
    this.guests.forEach((g, i) => {
      const [x0, z0] = was[i]!;
      if (g.item || pastEdge.call(this, g.base.x, g.base.z, g.radius, land) <= pastEdge.call(this, x0, z0, g.radius, land) + 1e-6) return;
      g.base.x = x0; g.base.z = z0; g.root.position.x = x0; g.root.position.z = z0; if (g.fighter) { g.fighter.x = x0; g.fighter.z = z0; }
    });
    const r = this.mainR * this.sized;
    if (w && mainWas && pastEdge.call(this, w.base.x, w.base.z, r, land) > pastEdge.call(this, mainWas[0], mainWas[1], r, land) + 1e-6) { w.base.x = mainWas[0]; w.base.z = mainWas[1]; this.mainKnock = [0, 0]; }
  }
  /* The camera goes with the selected guest as it goes with the first model (only what it travels, not its sway). */
  if (led && from && !this.flyer?.on) { const d = led.base.clone().sub(from); this.camera.position.add(d); this.controls.target.add(d); }
  this.record(dt);
  this.dirty = true;
}


/** One guest, for its pane. */
export function guest(this: ModelStage, id: string): Guest | null { return this.guests.find((g) => g.id === id) ?? null; }


/** What is under the pointer: a model of the sandbox ("main" or a guest's id), else the spot on the ground. */
export function who(this: ModelStage, clientX: number, clientY: number): { id: string } | { ground: [number, number] } | null {
  const r = this.renderer.domElement.getBoundingClientRect();
  this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.camera);
  let best: { id: string; d: number } | null = null;
  const all: { id: string; o: THREE.Object3D }[] = [...(this.root ? [{ id: "main", o: this.root }] : []), ...this.guests.map((g) => ({ id: g.id, o: g.root }))];
  for (const c of all) {
    const h = this.ray.intersectObject(c.o, true).find((x) => (x.object as THREE.Mesh).isMesh && x.object.visible);
    if (h && (!best || h.distance < best.d)) best = { id: c.id, d: h.distance };
  }
  if (best) return { id: best.id };
  const g = this.gen ? this.ray.intersectObject(this.gen.group, true)[0] : null;
  return g ? { ground: [g.point.x, g.point.z] } : null;
}


/** J (0g: "click on the sandbox on the floor and it will travel to it"): the model walks there with its own move. */
export function walkTo(this: ModelStage, id: string, x: number, z: number): boolean {
  /* 🐊 CROCWALK (J, 3 Dec: "its not moving to my thing", paused): sending one somewhere plays the clock again, as
     pressing a clip does; paused, it stood there under its marker. */
  this.paused = false;
  if (id !== "main") { const g = this.guest(id); if (!g) return false; const ok = g.walkTo(x, z); if (ok) { g.mind.held = true; g.why = "you sent it there"; this.freeLook(id); } return ok; }
  this.mainHold = 30;
  /* 👀 LOOKCURSOR (J: "unless i give them a destination then let them look where they want randomly") */
  this.freeLook("main");
  this.mainWhy = "you sent it there";
  const L = this.life;
  if (!L || !L.sort.moves.length) return false;
  this.lifeMove();
  if (L.state !== "move") return false;
  L.target = [x, z];
  this.dirty = true;
  return true;
}

export function ping(this: ModelStage, id: string, x: number, z: number): number {
  let n = this.walkTo(id, x, z) ? 1 : 0;
  const y = this.groundAt(x, z) ?? this.world?.base.y ?? 0;
  const sender = id === "main" ? this.mainR * this.sized : this.guest(id)?.radius ?? 2;
  const r = Math.max(1.2, sender * 0.35);
  if (this.pingMark) { this.scene.remove(this.pingMark.group); this.pingMark.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }
  const group = new THREE.Group();
  group.name = "sim_ping";
  const mat = () => new THREE.MeshBasicMaterial({ color: 0x8dffc4, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.8, r, 48), mat());
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  const dot = new THREE.Mesh(new THREE.CircleGeometry(r * 0.18, 24), mat());
  dot.rotation.x = -Math.PI / 2;
  dot.position.y = 0.09;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.05, r * 0.05, r * 6, 8, 1, true), mat());
  beam.position.y = r * 3;
  group.add(ring, dot, beam);
  group.position.set(x, y, z);
  this.scene.add(group);
  this.pingMark = { group, left: 15 };
  /* The others: each to its own place on a circle round the spot (so they gather, not pile up). */
  const others = [...(id === "main" ? [] : ["main"]), ...this.guests.filter((g) => g.id !== id && !g.status.dead && !g.task).map((g) => g.id)];
  others.forEach((o, i) => {
    const or = o === "main" ? this.mainR * this.sized : this.guest(o)?.radius ?? 2;
    const a = (i / Math.max(1, others.length)) * Math.PI * 2, d = r + sender + or;
    if (this.walkTo(o, x + Math.cos(a) * d, z + Math.sin(a) * d)) n++;
  });
  this.isDirty = true;
  if (!this.raf) this.wakeLoop();
  return n;
}

export function stepPing(this: ModelStage, dt: number) {
  const p = this.pingMark;
  if (!p) return;
  p.left -= dt;
  const fade = Math.max(0, Math.min(1, p.left / 3));
  p.group.children.forEach((c, i) => { ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.85 * fade; if (i === 0) c.scale.setScalar(1 + 0.08 * Math.sin(p.left * 6)); });
  this.isDirty = true;
  if (p.left <= 0) { this.scene.remove(p.group); p.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); this.pingMark = null; }
}

export function cullFar(this: ModelStage) {
  const c = this.camera.position;
  for (const g of this.guests) {
    const far = Math.hypot(g.base.x - c.x, g.base.z - c.z) > ModelStage.FAR_DRAW + g.radius * 3;
    if (far && g.root.visible) { g.root.visible = false; this.farHidden.add(g); }
    else if (!far && this.farHidden.has(g)) { g.root.visible = true; this.farHidden.delete(g); }
  }
}


/** Where a model of the sandbox stands now (the first one's ground point, a guest's base). */
export function whereIs(this: ModelStage, id: string): [number, number, number] | null {
  if (id === "main") return this.world ? (this.world.base.toArray() as [number, number, number]) : null;
  const g = this.guest(id);
  return g ? (g.base.toArray() as [number, number, number]) : null;
}


/** The camera turns to look at one model of the sandbox (selecting it in the pane), keeping its angle and distance. */
export function lookAtMember(this: ModelStage, id: string) {
  const at = this.whereIs(id);
  if (!at) return;
  this.followId = id;
  /* 🔨 ANVIL: an item is looked at on its anvil; up for a look, the view is already over it. */
  if (id === "main" && this.anvil?.has(this.root)) { if (this.anvil.state === "up") return; at[1] = this.anvil.top.y; }
  const lift = id === "main" ? 0 : Math.min(3, (this.guest(id)?.radius ?? 1) * 0.6);
  const d = new THREE.Vector3(at[0], at[1] + lift, at[2]).sub(this.controls.target);
  this.camera.position.add(d);
  this.controls.target.add(d);
  this.dirty = true;
}

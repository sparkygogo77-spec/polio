/**
 * 🧩 STAGESPLIT: The camera that flies, follows (1st / 3rd person) and rides, the showcase climax and the shots it aims.
 * Moved out of `viewer.ts` unchanged: each function runs as a ModelStage method (`this` is the stage), and
 * ModelStage keeps a one-line stand-in that calls it, so callers and test hooks see the same stage as before.
 */
import * as THREE from "three";
import { AimOverlay } from "../aimOverlay";
import { findShots, type AimSample, type AimShot } from "@/features/playtest/aim";
import { PlaceWorld } from "../placeWorld";
import { tagSpot } from "@/features/creatures/guest";
import { Flyer, type FlyMode } from "../fly";
import { PlayKit, type Creature } from "@/features/play/kit";
import { ChargeRig } from "@/features/play/chargeRig";
import { toggleView } from "@/features/play/charge";
import { chosenFov, keepFov, keptFov } from "@/features/playtest/fov";
import { applyFeel, comfortAmount, feelIfAny, feelOf, viewAxes, WindStreaks } from "@/features/playtest/feel";
import { SlideMotion, useModPhysics } from "@/features/play/modPhysics";
import { WallJumpMotion, useWallJump } from "@/features/play/wallJump";
import { type FollowCode, EYE, type CarriedView, FIRST_FOV, ARM_PART, bodyOf, HEAD_PART, HEAD_SIZE, isEffect, THIRD } from "./common";
import type { ModelStage } from "../viewer";
import { openAnvil } from "../anvil/store";
import { heldFor } from "./anvil";
import { freeScene } from "./kit";
import { villagerFire, villagerShot } from "./life";
import { worldTargets, peelTargets } from "./targets";


/** 🖼 SHOWCASE (tests): the water being drawn (colour, see-through, both sides, tinted per block, has sides) and each
 *  name tag's bottom against the top of its creature on screen (px; + = above), with its font size. */
export function showcaseState(this: ModelStage) {
  const meshes: THREE.Mesh[] = [];
  this.gen?.group.traverse((o) => { if (/water/.test(o.name) && (o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  const water = meshes.slice(0, 1).map((m) => { const mat = m.material as THREE.MeshStandardMaterial; return { name: m.name, color: "#" + mat.color.getHexString(), opacity: mat.opacity, both: mat.side === THREE.DoubleSide, tinted: !!(m as THREE.InstancedMesh).instanceColor, sides: m.geometry.type === "BoxGeometry" }; })[0] ?? null;
  const r = this.renderer.domElement.getBoundingClientRect(), h = this.host.getBoundingClientRect();
  const tops: Record<string, number | null> = {};
  const w = this.world;
  const onScreen = (v: THREE.Vector3 | null) => { if (!v) return null; const p = v.clone().project(this.camera); return r.top - h.top + ((1 - p.y) / 2) * r.height; };
  if (w && this.root) tops.main = onScreen(tagSpot(this.root, w.look, w.props));
  for (const g of this.guests) tops[g.id] = onScreen(g.tagAt());
  const tags = [...this.labels].map(([id, d]) => ({ id, text: d.textContent, nametag: d.dataset.nametag !== undefined, font: parseFloat(d.style.fontSize), bottom: parseFloat(d.style.top), top: tops[id] ?? null, bg: d.style.background, radius: d.style.borderRadius }));
  return { water, place: this.gen instanceof PlaceWorld ? this.gen.id : null, tags };
}

export function fly(this: ModelStage, mode: FlyMode = "fly"): boolean {
  /* 🎬 ANIMPLAY: Play (walk) is seen through the game's field of view (70° unless J chose another); Fly keeps the view it left. */
  if (this.flyer?.on) { this.flyer.setMode(mode); this.flyer.fov = mode === "walk" ? keptFov() : this.flyer.start?.fov ?? null; this.isDirty = true; this.onChange(); return true; }
  const p = this.camera.position.clone(), q = this.camera.quaternion.clone(), fov = this.camera.fov;
  /* 🎥 SANDCAM (🧫 SIMTEST: Fly, Held and Rig started 0.6 blocks up inside a dirt block): in a sandbox the flight starts
     in open air, never inside a block, a creature or under the ground. */
  if (this.world) {
    // solidAt also treats open space below the highest roof as terrain.
    const w = this.oneWorld();
    const blocked = () => w.solid(p.x, p.y, p.z) || (p.y >= w.heightAt(p.x, p.z) && this.solidAt(p));
    for (let n = 0; n < 400 && (blocked() || this.inBody(p)); n++) p.y += 0.5;
  }
  this.flyFollow = this.follow;
  /* A game camera hands over its place and look; the body's head shows again (you left it). */
  if (this.follow) { this.hideOwnHead(false); this.aimOverlay?.hide(); this.follow = null; }
  this.camera.position.copy(p); this.camera.quaternion.copy(q);
  this.camera.fov = fov; this.camera.near = Math.min(this.camera.near, 0.05); this.camera.updateProjectionMatrix();
  this.camera.updateMatrixWorld();
  this.turntable = false;
  this.controls.enabled = false;
  this.flyer ??= new Flyer(this.renderer.domElement, () => { this.isDirty = true; if (!this.loop.running) this.wakeLoop(); });
  this.flyer.begin(this.camera, this.controls.target.clone(), mode);
  this.flyer.edits = kits.get(this)?.edits ?? null;
  this.flyer.fov = mode === "walk" ? keptFov() : null;
  this.rest(false);
  this.isDirty = true;
  this.onChange();
  return true;
}

/** Lands: back to the orbit view from where you are now (`back` = the view flight started from). */
export function land(this: ModelStage, back = false): boolean {
  const f = this.flyer;
  if (!f?.on) return false;
  f.end();
  const start = f.start;
  this.controls.enabled = true;
  if (back && start) {
    if (this.flyFollow) { this.setFollow(this.flyFollow); return true; }
    this.camera.fov = start.fov; this.camera.updateProjectionMatrix();
    this.setViewAt(start.p, start.t);
  } else {
    /* The orbit turns round a point ahead at the distance you started from, so the view stays where it is. */
    const d = new THREE.Vector3();
    this.camera.getWorldDirection(d);
    const far = start ? Math.max(2, Math.hypot(start.p[0] - start.t[0], start.p[1] - start.t[1], start.p[2] - start.t[2])) : 10;
    this.controls.target.copy(this.camera.position).addScaledVector(d, far);
    this.camera.fov = 40; this.camera.updateProjectionMatrix();
    this.controls.update();
  }
  this.isDirty = true;
  this.onChange();
  return true;
}

/**
 * 🎬 ANIMPLAY (J, 3 Dec 2026: "Fov is wrong and my hand is gone … doesnt look quite right in the simulation box"): each
 * frame while you Play in the sandbox: your arm on the eye (the game's own, as in the Held view), and no sense rings or
 * footfall waves across the view unless you ask for them (`setPlayRings`). Out of Play everything shows as before.
 */
export function playDress(this: ModelStage) {
  const playing = !!this.flyer?.on && this.flyer.play;
  /* ✋ PLAYHAND (J, 3 Dec 2026: "While im in play mode i need my hand swaying physics the lantern physics …"): the arm
     rides in the play kit (play/kit.ts): it sways, bobs and swings, holds the item under test, breaks and places. */
  let kit = kits.get(this);
  if (playing && !kit) {
    kit = new PlayKit();
    kits.set(this, kit);
    if (this.anvil) kit.syncShelf(this.anvil.shelf.filter(x => !x.id.startsWith("drop:")).map(heldFor));
    this.playArm = kit.arm;
    if (!this.camera.parent) this.scene.add(this.camera);
  }
  /* 🔨 ANVIL: 1st person on an item: it is in your hand from the first frame. */
  if (kit && playing && this.holding && held.get(this) !== this.holding) { held.set(this, this.holding); if (kit.hotbar.held !== this.holding) kit.equip(this.holding); }
  /* 🔨 ANVILFORGE: Aim: the sights come up with the gun */
  if (this.aimNext && kit && playing && this.holding) { this.aimNext = false; if (kit.holdsGun()) kit.gun.lockAim(); }
  if (playing && kit && this.holding) {
    this.holding = kit.hotbar.held.url ? kit.hotbar.held : null;
    if (this.holding) held.set(this, this.holding);
  }
  if (!playing || !this.holding) held.delete(this);
  /* 💍 ITEMFIX: the sandbox's block models are solid to walk against and stand on. */
  if (kit && playing) kit.edits.setModels(this.blockCells());
  if (kit) {
    /* 🌫 SANDREAL3: while the first-person lab rides on this Play, its arm is the one on screen. */
    kit.show(playing && !this.labRider());
    if (this.flyer?.on) {
      this.flyer.kit = playing ? kit : null;
      this.flyer.edits = kit.edits;
    }
  }
  if (kit && playing && this.flyer) {
    const now = performance.now();
    let frame = lastFrame.get(this);
    if (!frame) {
      frame = { at: now, slide: new SlideMotion(), wallJump: new WallJumpMotion() };
      lastFrame.set(this, frame);
    }
    /* 🔫 GUNHAND (J, 13 Dec 2026: "my in hand gun is not freezing when i press 2 it should freeze the entire in game setup"):
       held by Mark up, no time passes for the hand, the gun, its flash, the wind or the walking feel; all still drawn. */
    const still = this.paused, passed = still ? 0 : (now - frame.at) / 1000;
    frame.at = now;
    kit.frozen = still;
    const f = this.flyer;
    f.onDrop = () => this.dropHeld();
    f.onUse = () => { if (!this.anvilHere()) return false; f.freeMouse(); const r = this.renderer.domElement.getBoundingClientRect(); openAnvil({ x: r.width / 2, y: r.height / 2 }); return true; };
    const creatures = (): Creature[] => {
      const out: Creature[] = [];
      if (this.root && this.world && !this.status.dead && !this.mainIsItem()) out.push({ id: "main", root: this.root, name: this.mainName(), alive: () => !this.status.dead, hurt: (d, by = 1, hit) => { if (hit) villagerShot.call(this, "main", hit.caliber ?? "9mm", hit.zone ?? "chest", { x: d[0], z: d[1] }, hit.point); this.mainKnock[0] += d[0] * 0.4; this.mainKnock[1] += d[1] * 0.4; this.hurt(by); }, ignite: (where = "torso") => { villagerFire.call(this, "main", where); } });
      /* 🏙️ CITY96: architecture is no target */
      for (const g of this.guests) if (!g.isCityScenery) out.push({ id: g.id, root: g.root, name: g.name, alive: () => !g.status.dead, hurt: (d, by = 1, hit) => { if (hit) villagerShot.call(this, g.id, hit.caliber ?? "9mm", hit.zone ?? "chest", { x: d[0], z: d[1] }, hit.point); g.hurt(by, undefined, { from: "you", hit: { kind: "hit", from: "you", to: g.id, at: [g.root.position.x, g.root.position.z], gap: 0, damage: by, knock: 0.4, dir: d, mass: 70, speed: 4, blocked: false } }); }, ignite: (where = "torso") => { villagerFire.call(this, g.id, where); } });
      /* 🌍 SANDWORLD (note 63): the villagers, a place's stand-ins and the zombies take your shots too */
      out.push(...worldTargets(this));
      return peelTargets(this, out);
    };
    const fk = feelOf(this), body = f.player.body;
    const cfg = useModPhysics.getState(), wallCfg = useWallJump.getState(), comfort = comfortAmount(), dt = Math.min(.1, passed);
    const slide = frame.slide.step(dt, f.mode === "walk" && cfg.slideEnabled ? body.slide : null, f.yaw, cfg);
    const baseLens = this.camera.fov / f.feelFov;
    const wallJump = frame.wallJump.step(dt, f.mode === "walk" && wallCfg.enabled ? body.wallJump?.lastEvent ?? null : null, baseLens, wallCfg);
    this.camera.position.y -= fk.feel.num("slide.drop", .35) * slide.blend * comfort;
    const moving = kit.frame({ dt, slide, wallJump, camera: this.camera, scene: this.scene, worldRoot: this.gen?.group ?? null, world: this.oneWorld(), look: { yaw: f.yaw, pitch: f.pitch }, eye: f.pos, onGround: f.onGround, flying: f.mode === "fly", creatures, shake: { deg: body.shakeNow * comfort, t: body.time } });
    // Keep other feel events, but don't stack the old slide zoom, tilt and entry shake over this pose.
    const felt = fk.feel.advance(Math.min(.25, passed), () => fk.watch.tick(body.slide ? { ...body, slide: null } : body));
    const fs = fk.feel.sample(felt);
    fs.slideRoll = (slide.roll + wallJump.camRollDeg) * comfort;
    fs.pitch -= (slide.hopCamPitchDeg + wallJump.camPitchDeg) * comfort;
    // Flyer applied the previous multiplier this frame. Convert degrees against the unzoomed lens.
    const lens = baseLens;
    const previous = f.feelFov;
    f.feelFov = (fs.fov + (slide.fov + slide.hopFovDeg + wallJump.camFovDeg) * comfort / lens) * kit.zoom();
    applyFeel(this.camera, fs);
    this.camera.updateMatrixWorld();
    const host = this.renderer.domElement.parentElement;
    let wind = winds.get(this);
    if (!wind && host) { wind = new WindStreaks(host); winds.set(this, wind); }
    if (wind) { const ax = viewAxes(this.camera); wind.draw(fk.feel, fs.streak, body.vel, ax.fwd, ax.up, ax.left, fk.feel.clock + felt); }
    if (!still && (moving || fk.feel.liveKinds().length || fs.streak > 0.01 || slide.blend || slide.hopActive || wallJump.active || previous !== f.feelFov)) { this.isDirty = true; if (!this.loop.running) this.wakeLoop(); }
  } else { lastFrame.delete(this); const w = winds.get(this); if (w) { w.dispose(); winds.delete(this); } feelIfAny(this)?.feel.clear(); feelIfAny(this)?.watch.reset(); }
  const hide = playing && !this.playRings;
  /* (set every frame: the volumes' group is made the first time rings are asked for) */
  if (this.ringGroup) this.ringGroup.visible = !hide;
  for (const c of this.scene.children) if (c.name === "sim_senses") c.visible = !hide;
}
/** 🏮 CHARGE: after the look is set and before the world is drawn: the charge rig poses the player and lantern. */
export function chargeFrame(this: ModelStage) {
  const f = this.flyer, kit = kits.get(this), playing = !!f?.on && f.play && !!kit && !this.labRider();
  let rig = charges.get(this);
  if (!rig && playing) {
    rig = new ChargeRig(this.scene, this.camera);
    charges.set(this, rig);
    rig.wake = () => { this.isDirty = true; if (!this.loop.running) this.wakeLoop(); };
  }
  if (!rig) return;
  if (f) { const r = rig; f.charge = playing ? (down, b) => r.button(down, b) : null; f.lanternKey = playing ? () => r.lanternKey() : null; f.viewKey = playing ? () => { toggleView(); r.wake(); return true; } : null; }
  if (rig.frame(playing ? { kit: kit!, flyer: f!, motes: this.shade?.motes ?? null } : null)) rig.wake();
  // Pull the third-person camera in before a hillside or tree obscures the player.
  if (playing && f && this.world) {
    const cam = this.camera, distance = cam.position.distanceTo(f.pos);
    if (distance > 0.3) {
      const ray = cam.position.clone().sub(f.pos).normalize(), probe = f.pos.clone();
      for (let i = 1, count = Math.ceil(distance / 0.2); i <= count; i++) {
        const step = distance * i / count;
        probe.copy(f.pos).addScaledVector(ray, step);
        if (!this.solidAt(probe)) continue;
        cam.position.copy(f.pos).addScaledVector(ray, Math.max(0, step - 0.32));
        cam.updateMatrixWorld();
        break;
      }
    }
  }
}
/** 🏮 CHARGE: after the world: the hand pass. */
export function chargeOverlay(this: ModelStage) {
  charges.get(this)?.overlay(this.renderer);
  /* 🔫 GUN1911B: the gun in your hand, its own pass after the world (only while you Play in first person). */
  const kit = kits.get(this);
  if (kit && this.flyer?.on && this.flyer.play && !this.labRider()) kit.overlay(this.renderer);
}
/** 🏮 CHARGE: the rig, for the pane and tests. */
export function chargeRig(this: ModelStage): ChargeRig | null { return charges.get(this) ?? null; }
const held = new WeakMap<ModelStage, object>();
const charges = new WeakMap<ModelStage, ChargeRig>();
const kits = new WeakMap<ModelStage, PlayKit>();
const winds = new WeakMap<ModelStage, WindStreaks>();
const lastFrame = new WeakMap<ModelStage, { at: number; slide: SlideMotion; wallJump: WallJumpMotion }>();
/** The view closes: lets go of the play kit, the charge rig and the wind canvas. True when there was a kit (its arm, `playArm`, goes with it). */
export function disposePlay(this: ModelStage): boolean {
  const kit = kits.get(this);
  kit?.dispose();
  /* The kit takes its hand out of the scene, so the lantern still in it is freed here, not by the scene's own clear-out. */
  if (kit) freeScene(kit.hand, this.kit.env);
  kits.delete(this);
  charges.get(this)?.dispose(); charges.delete(this);
  winds.get(this)?.dispose(); winds.delete(this);
  lastFrame.delete(this);
  return !!kit;
}
/** ✋ PLAYHAND: the play kit (hand, hotbar, blocks) while it exists. */
export function playKit(this: ModelStage): PlayKit | null { return kits.get(this) ?? null; }
/** ✋ PLAYHAND (tests): the hand, item, blocks and moves now. */
export function playHand(this: ModelStage) {
  const k = kits.get(this), f = this.flyer;
  return k ? { ...k.state(), sprinting: !!f?.sprinting, fastFly: !!f?.sprinting && f?.mode === "fly", fov: Math.round(this.camera.fov * 100) / 100, mode: f?.on ? f.mode : null } : null;
}
/** 🎬 ANIMPLAY: Play's field of view (30 to 110, the game's slider), kept for every Play. */
export function setPlayFov(this: ModelStage, v: number): number {
  const f = keepFov(v);
  /* 🎞 ANIMAUDIT: 1st person follows the same setting (it reads it each frame): draw again. */
  this.isDirty = true;
  if (this.flyer?.on && this.flyer.play) { this.flyer.fov = f; this.rest(false); this.isDirty = true; }
  return f;
}
/** 🎬 ANIMPLAY: the rings and waves, shown while you Play only when asked. */
export function setPlayRings(this: ModelStage, on: boolean) { this.playRings = on; this.playHid = null; this.isDirty = true; }
/** 🎬 ANIMPLAY (tests, and the bar): Play in this sandbox right now. */
export function playState(this: ModelStage) {
  const f = this.flyer, playing = !!f?.on && f.play;
  let ringsShown = 0;
  if (this.ringGroup?.visible) ringsShown += this.ringGroup.children.length;
  for (const c of this.scene.children) if (c.name === "sim_senses" && c.visible) ringsShown += c.children.length;
  return {
    playing, flying: !!f?.on, mode: f?.on ? f.mode : null, look: f?.on ? f.lookNow() : null, fov: this.camera.fov, keptFov: keptFov(),
    arm: !!this.playArm?.group.visible && !!kits.get(this)?.hand.visible && kits.get(this)?.hand.parent === this.camera, hand: playing && this.playArm ? this.playArm.onScreen(this.camera) : null,
    rings: this.playRings, ringsShown, ringsAsked: this.ringIds.size,
  };
}

/** The camera's place and where it looks (unit vector): a test compares it before and after Fly. */
export function cameraPose(this: ModelStage): { p: number[]; d: number[]; fov: number } {
  const d = new THREE.Vector3();
  this.camera.updateMatrixWorld();
  this.camera.getWorldDirection(d);
  return { p: this.camera.position.toArray(), d: d.toArray(), fov: this.camera.fov };
}


export function setFollow(this: ModelStage, code: FollowCode | null) {
  if (this.flyer?.on) { this.flyer.end(); this.controls.enabled = true; }
  if (!code) { this.leaveFollow(); this.dirty = true; this.onChange(); return; }
  this.follow = code;
  this.turntable = false;
  this.controls.enabled = false;
  this.ride();
}


/** The body the game cameras follow: its head (a bone or part named head), else the biggest skinned part, else the model. */
export function bodyStage(this: ModelStage): { eye: THREE.Vector3; forward: THREE.Vector3 } | null {
  const root = this.root;
  if (!root) return null;
  root.updateMatrixWorld(true);
  const head = this.headNode();
  const q = new THREE.Quaternion();
  const eye = new THREE.Vector3();
  let from: THREE.Object3D = root;
  if (head) {
    from = head;
    (head as THREE.Object3D).getWorldPosition(eye);
    /* A Minecraft head turns on the neck: the eyes are about a quarter of the head up (0.12 of its 0.5), at any scale. */
    const hb = new THREE.Box3().setFromObject(head);
    if (!hb.isEmpty() && hb.max.y > eye.y) { const c = hb.getCenter(new THREE.Vector3()); eye.set(c.x, hb.min.y + 0.24 * (hb.max.y - hb.min.y), c.z); }
    else eye.y += 0.12;
  } else {
    /* No head: the body's box, feet at its bottom, eyes 1.62 up (or near its top when it is smaller than a player). */
    let body: THREE.Object3D = root;
    let most = -1;
    root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) { const n = m.geometry.attributes.position?.count ?? 0; if (n > most) { most = n; body = m; } } });
    const box = new THREE.Box3().setFromObject(body);
    if (box.isEmpty()) return null;
    box.getCenter(eye);
    const h = box.max.y - box.min.y;
    eye.y = box.min.y + (h >= EYE ? EYE : h * 0.9);
    from = body;
  }
  from.getWorldQuaternion(q);
  /* Blender's front is -Y, the exporter's +Z: a rig faces +Z here. */
  const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  if (forward.lengthSq() < 1e-6) forward.set(0, 0, 1);
  return { eye, forward: forward.normalize() };
}

export function hideOwnHead(this: ModelStage, on: boolean) {
  for (const o of this.hidden) o.visible = true;
  this.hidden = [];
  for (const e of this.emptied) e.geo.setDrawRange(e.start, e.count);
  this.emptied = [];
  /* Put the head bone back, unless the take's own clip has set its scale since (then the clip's value stands). */
  if (this.shrunk) { if (this.shrunk.bone.scale.x < 1e-3) this.shrunk.bone.scale.copy(this.shrunk.scale); this.shrunk = null; }
  /* 🎥 SANDCAM: the head of the creature 1st person rides (a guest's when its pane is open) */
  const root = this.followRoot();
  if (!on || !root) return;
  const eye = this.camera.position;
  const head = this.headNode(root);
  const hide = new Set<THREE.Object3D>();
  /*
   * 🎥 TAKEVIEW (J, 29 Nov 2026: "I should be able to see the hand in the 1st person views", "the flying boost and
   * EVERYTING"): with a head, only the head (and what hangs on it: hair, a hat) goes. The old "anything the eye is
   * near" rule also took the torso and the swinging arm (its padded box reached the eye) and the moon's sky layers.
   * A skinned body is one mesh: it is never hidden whole, its head bone is shrunk to nothing instead (the game's way).
   */
  if (head) {
    /* 🎥 TAKEVIEW part 2 (J: "i cant see my body in this question of the moon"): the moon takes' head node is a group
       that holds the whole body ("head group (hidden in 1st person)": legs, torso, skull); below a group only the
       parts that are the head (skull, hair, a hat, the eyes) go. A head mesh goes whole, with what hangs on it. */
    const headMesh: boolean = !!(head as THREE.Mesh).isMesh;
    head.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return;
      let headish: boolean = headMesh;
      for (let n: THREE.Object3D | null = m; n && n !== head && !headish; n = n.parent) headish = HEAD_PART.test(n.name);
      if (headish) hide.add(m);
    });
    if ((head as THREE.Bone).isBone) { this.shrunk = { bone: head, scale: head.scale.clone() }; head.scale.setScalar(1e-4); head.updateMatrixWorld(true); }
    /*
     * 🎥 FPARM (J, 30 Nov 2026, on webswing_r7_l4: "in 1st person here i would usually say i should only be able to see
     * my arm"): as in the game, the rest of the body goes too: legs, torso, head. Only the arms stay, with what they
     * hold (the hand, the ring). A part that holds an arm (the swing takes' torso) draws none of its own triangles
     * instead of going, so the arms under it still show.
     */
    const body = bodyOf(head, root);
    if (body) {
      const armish = (o: THREE.Object3D) => { for (let n: THREE.Object3D | null = o; n && n !== body.parent; n = n.parent) if (ARM_PART.test(n.name)) return true; return false; };
      body.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || isEffect(m) || armish(m)) return;
        let holds = false;
        m.traverse((c) => { if (c !== m && armish(c)) holds = true; });
        if (!holds) { hide.add(m); return; }
        const g = m.geometry;
        this.emptied.push({ geo: g, start: g.drawRange.start, count: g.drawRange.count });
        g.setDrawRange(0, 0);
      });
    }
  } else {
    /* No head anywhere: only a head-sized solid part the eye is inside (a helmet); never a body, an arm or an effect. */
    const box = new THREE.Box3(), size = new THREE.Vector3();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.visible || (m as THREE.SkinnedMesh).isSkinnedMesh || isEffect(m)) return;
      box.setFromObject(m);
      if (box.isEmpty() || box.getSize(size).length() > HEAD_SIZE) return;
      if (box.containsPoint(eye)) hide.add(m);
    });
  }
  for (const o of hide) if (o.visible) { o.visible = false; this.hidden.push(o); }
}

/**
 * 🎥 KEEPZOOM (J, 30 Nov 2026: "every time i move to a new file i have to zoom again … im properly zoomed every time
 * before i switch"): the camera as J left it, measured from the take's middle, so the next file opens at the same
 * zoom, angle and aim. A game camera (1st, 3rd) is carried by its name.
 */
export function carryView(this: ModelStage): CarriedView {
  const c = this.center, t = this.controls.target, p = this.camera.position;
  return { offset: [p.x - t.x, p.y - t.y, p.z - t.z], aim: [t.x - c.x, t.y - c.y, t.z - c.z], follow: this.follow };
}

export function applyView(this: ModelStage, v: CarriedView) {
  if (v.follow) { this.setFollow(v.follow); return; }
  const c = this.center;
  const t = [c.x + v.aim[0], c.y + v.aim[1], c.z + v.aim[2]];
  this.setViewAt([t[0]! + v.offset[0], t[1]! + v.offset[1], t[2]! + v.offset[2]], t);
}

export function shareFrame(this: ModelStage, center: readonly number[], radius: number) {
  if (center.length !== 3 || !(radius > 0)) return;
  if (this.center.distanceTo(new THREE.Vector3(center[0], center[1], center[2])) < 1e-4 && Math.abs(this.radius - radius) < 1e-4) return;
  this.center.set(center[0]!, center[1]!, center[2]!);
  this.radius = radius;
  this.camera.near = Math.min(0.05, radius / 500);
  this.camera.far = radius * 500;
  this.camera.updateProjectionMatrix();
  this.controls.minDistance = radius / 50;
  this.controls.maxDistance = radius * 50;
  if (!this.follow && !this.show) this.frameAll(false);
  this.dirty = true;
}

export function climax(this: ModelStage) {
  if (this.climaxCache !== undefined) return this.climaxCache;
  this.climaxCache = null;
  const t0 = this.timeline();
  if (!this.root || !t0 || !this.mixer || !(t0.duration > 0)) return null;
  const fps = Math.max(12, Math.min(60, this.fps() ?? 24));
  const n = Math.max(2, Math.round(t0.duration * fps));
  const head = this.headNode();
  const node = head ?? this.root;
  const q = new THREE.Quaternion(), prev = new THREE.Quaternion();
  const turn: number[] = [], where: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    this.seek((i / n) * t0.duration);
    this.root.updateMatrixWorld(true);
    node.getWorldQuaternion(q);
    const b = this.body();
    where.push(b ? b.eye.clone() : node.getWorldPosition(new THREE.Vector3()));
    turn.push(i ? prev.angleTo(q) : 0);
    prev.copy(q);
  }
  this.seek(t0.time);
  /* The fastest-turning half second (smoothed), held a little before and after. */
  const win = Math.max(1, Math.round(fps * 0.5));
  let best = 0, bestAt = 0;
  for (let i = 0; i + win <= turn.length; i++) {
    let s = 0;
    for (let k = i; k < i + win; k++) s += turn[k]!;
    if (s > best) { best = s; bestAt = i; }
  }
  /* No turn to speak of: the stretch where it moves fastest instead. */
  if (best < 0.35) {
    best = 0;
    for (let i = 0; i + win < where.length; i++) { const s = where[i]!.distanceTo(where[i + win]!); if (s > best) { best = s; bestAt = i; } }
    if (best < 1e-3) return null;
  }
  const pad = Math.round(fps * 0.4);
  const a = Math.max(0, bestAt - pad), z = Math.min(n, bestAt + win + pad);
  const box = new THREE.Box3();
  for (let i = a; i <= z; i++) box.expandByPoint(where[i]!);
  const at = box.getCenter(new THREE.Vector3());
  /* Seen from the side of the way it travels, so a flip reads as a flip. */
  const go = where[z]!.clone().sub(where[a]!);
  go.y = 0;
  if (go.lengthSq() < 1e-6) go.set(0, 0, 1);
  const across = new THREE.Vector3(-go.z, 0, go.x).normalize();
  this.climaxCache = { from: (a / n) * t0.duration, to: (z / n) * t0.duration, at: at.toArray() as [number, number, number], across: across.toArray() as [number, number, number], size: box.getSize(new THREE.Vector3()).length() };
  return this.climaxCache;
}

export function setShowcase(this: ModelStage, on: { distance: number } | null) {
  if (!on) {
    if (!this.show) return;
    this.show = null;
    this.controls.enabled = true;
    this.dirty = true;
    this.onChange();
    return;
  }
  const c = this.climax();
  this.leaveFollow();
  this.turntable = false;
  this.controls.enabled = false;
  if (!c) { this.show = null; this.frameAll(true); return; }
  this.show = { from: c.from, to: c.to, across: new THREE.Vector3(...c.across), distance: on.distance };
  this.paused = false;
  this.seek(c.from);
  this.trackShow();
  this.dirty = true;
  this.onChange();
}

/** 🎥 TAKEVIEW: the side camera rides along with the body, level with it, from the side of the way it goes. */
export function trackShow(this: ModelStage) {
  const s = this.show;
  if (!s) return;
  const b = this.body();
  if (!b) return;
  /* The middle of the body, not the eyes: about 0.7 below them. */
  const at = b.eye.clone().add(new THREE.Vector3(0, -0.7, 0));
  this.controls.target.copy(at);
  this.camera.position.copy(at).addScaledVector(s.across, s.distance).add(new THREE.Vector3(0, s.distance * 0.18, 0));
  this.camera.lookAt(at);
  this.isDirty = true;
}

/** 🎥 TAKEVIEW: the distance that fits a player and the room for a flip (about 2.4 blocks round) in this column. */
export function climaxDistance(this: ModelStage): number | null {
  return this.climax() ? this.fitDistance(2.4) : null;
}

/** The node the game cameras take as the head: the first named head. */
export function headNode(this: ModelStage, root: THREE.Object3D | null = this.root): THREE.Object3D | null {
  let head: THREE.Object3D | null = null;
  root?.traverse((o) => { if (!head && /head/i.test(o.name) && !/headset|header|headlight/i.test(o.name)) head = o; });
  return head;
}


/** Puts the camera where the game camera is this frame. */
export function ride(this: ModelStage) {
  this.hideOwnHead(false);
  const code = this.follow;
  if (!code) return;
  this.rideNow(code);
  if (code === "1P") this.hideOwnHead(true);
  if (code === "1P") {
    this.aimOverlay ??= new AimOverlay(this.host);
    const r = this.renderer.domElement.getBoundingClientRect();
    this.aimOverlay.update(this.camera, this.aimShots(), this.timeline()?.time ?? null, r.width, r.height);
  } else this.aimOverlay?.hide();
}


/**
 * 🎮 PLAYTEST: each web of this take measured against the 1st person crosshair (see playtest/aim.ts). Plays the take
 * through once out of sight (48 looks a second) the first time it is asked, then puts it back where it was.
 * A take with no web line (a node named …strand or …line) and anchor pad (…anchor…) has none.
 */
export function aimShots(this: ModelStage): AimShot[] {
  if (this.aimShotsCache) return this.aimShotsCache;
  this.aimShotsCache = [];
  const root = this.root, t0 = this.timeline();
  if (!root || !t0 || !this.mixer) return this.aimShotsCache;
  let line: THREE.Object3D | null = null, pad: THREE.Object3D | null = null;
  root.traverse((o) => {
    if (!line && /(strand|web_?line)$/i.test(o.name)) line = o;
    if (!pad && /anchor/i.test(o.name)) pad = o;
  });
  if (!line || !pad) return this.aimShotsCache;
  const L = line as THREE.Object3D, P = pad as THREE.Object3D;
  /* Shown: visible and not scaled to nothing (the takes hide the line and pad with scale 0; a zero matrix cannot be
     read back for its scale, so the scales are multiplied up the parents). */
  const shown = (o: THREE.Object3D) => {
    let k = 1;
    for (let n: THREE.Object3D | null = o; n; n = n.parent) {
      if (!n.visible) return false;
      k *= Math.min(Math.abs(n.scale.x), Math.abs(n.scale.y), Math.abs(n.scale.z));
    }
    return k > 0.05;
  };
  const samples: AimSample[] = [];
  for (let t = 0; t <= t0.duration + 1e-6; t += 1 / 48) {
    this.seek(t);
    const b = this.body();
    if (!b) break;
    const p = P.getWorldPosition(new THREE.Vector3());
    samples.push({ t, eye: b.eye.toArray() as [number, number, number], forward: b.forward.toArray() as [number, number, number], line: shown(L), pad: p.toArray() as [number, number, number], padOn: shown(P) });
  }
  this.seek(t0.time);
  this.aimShotsCache = findShots(samples);
  return this.aimShotsCache;
}

export function rideNow(this: ModelStage, code: FollowCode) {
  const own = this.fileCams.get(code);
  /* 🎥 SANDCAM (🧫 SIMTEST: 1st person 43 blocks up inside Godzilla's head looking down at his chest; 1st, 3rd back and
     3rd front under half a block apart): in a sandbox the game cameras ride the creature itself, from its eyes and the
     way its head looks (the head bone's own axis pointed Godzilla's view at his chest), see stage/camclear.ts. */
  if (!own && this.rideCreature(code)) return;
  if (own) {
    own.updateMatrixWorld(true);
    own.getWorldPosition(this.camera.position);
    own.getWorldQuaternion(this.camera.quaternion);
    const pc = own as THREE.PerspectiveCamera;
    /* 🎥 TAKEVIEW: 1st person is the game's view at Quake Pro's 110°; the other cameras keep the file's lens. */
    const lens = code === "1P" ? chosenFov() ?? FIRST_FOV : pc.isPerspectiveCamera ? pc.fov : this.camera.fov;
    if (Math.abs(lens - this.camera.fov) > 0.01) { this.camera.fov = lens; this.camera.near = 0.05; this.camera.updateProjectionMatrix(); }
    this.controls.target.copy(new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).add(this.camera.position));
  } else {
    const b = this.body();
    if (!b) return;
    /* The game's view (Quake Pro's 110° in first person, 70° behind and in front), with a near plane small enough for the hand. */
    const lens = code === "1P" ? chosenFov() ?? FIRST_FOV : 70;
    if (Math.abs(this.camera.fov - lens) > 0.01) { this.camera.fov = lens; this.camera.near = 0.05; this.camera.updateProjectionMatrix(); }
    const level = new THREE.Vector3(b.forward.x, 0, b.forward.z);
    if (level.lengthSq() < 1e-6) level.set(0, 0, 1);
    level.normalize();
    if (code === "1P") {
      this.camera.position.copy(b.eye);
      this.controls.target.copy(b.eye).add(b.forward);
    } else {
      const side = code === "3P-BACK" ? -1 : 1;
      this.camera.position.copy(b.eye).addScaledVector(level, side * THIRD);
      this.controls.target.copy(b.eye);
    }
    this.camera.lookAt(this.controls.target);
  }
  this.isDirty = true;
  this.onChange();
}


/** The free orbit again, with the viewer's own 40° lens. */
export function leaveFollow(this: ModelStage) {
  this.hideOwnHead(false);
  this.aimOverlay?.hide();
  if (!this.follow && this.camera.fov === 40) return;
  this.follow = null;
  this.controls.enabled = true;
  this.camera.fov = 40;
  this.camera.near = this.radius / 500;
  this.camera.updateProjectionMatrix();
}

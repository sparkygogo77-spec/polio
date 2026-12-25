import * as THREE from "three";
import {
  createBurnState, extinguish, stepBurn, touchFlame, VILLAGER_BURN_SIM_SPEC,
  type BurnState, type BurnZone, type Contact, type Extinguisher,
} from "../play/villagerBurn.ts";
import { simulateShot, type Caliber, type HitZone } from "../play/momentumKnockback.ts";

type Surface = (x: number, z: number) => number | null;
type Kick = (dir: THREE.Vector3, force: number, hit: THREE.Object3D) => void;
// Keep callbacks out of Object3D.userData (which is serialized when cloning).
export const corpseHits = new WeakMap<THREE.Object3D, Kick>();

type Joint = {
  node: THREE.Object3D; home: THREE.Quaternion; lever: THREE.Vector3;
  bend: THREE.Vector3; speed: THREE.Vector3; limit: THREE.Vector3;
  parts: THREE.Mesh[];
};
const step = 1 / 120, halfTurn = Math.PI / 2;
const down = new THREE.Vector3(), torque = new THREE.Vector3(), q = new THREE.Quaternion();
const angles = new THREE.Euler(), corner = new THREE.Vector3(), contact = new THREE.Vector3();
const supported = new THREE.Vector3(), hanging = new THREE.Vector3();

const finite = (value: number, fallback = 0) => Number.isFinite(value) ? value : fallback;
/** A joint that has gone non-finite goes back to rest. Finite vectors are left exactly as they are. */
function mend(v: THREE.Vector3) {
  if (!Number.isFinite(v.x) || !Number.isFinite(v.y) || !Number.isFinite(v.z)) v.set(0, 0, 0);
}

// Lowest supporting corner of the oriented boxes. Ignore pieces shot off since death.
function lowest(parts: THREE.Mesh[], point: THREE.Vector3) {
  let low = Infinity;
  for (const part of parts) {
    let node: THREE.Object3D | null = part;
    while (node && node.visible) node = node.parent;
    if (node) continue;
    const { min, max } = part.geometry.boundingBox!, e = part.matrixWorld.elements;
    corner.set(e[1] > 0 ? min.x : max.x, e[5] > 0 ? min.y : max.y, e[9] > 0 ? min.z : max.z).applyMatrix4(part.matrixWorld);
    if (corner.y < low) { low = corner.y; point.copy(corner); }
  }
  return low;
}

/** Fixed-step angular dynamics on the existing voxel pivots. */
export class Ragdoll {
  private fire?: BurnState;
  private burnCarry = 0;

  /** Read the six zones and AI state without starting a simulation on every body. */
  get burn() { return this.fire; }

  touchFlame(zone: BurnZone) {
    return touchFlame(this.fire ??= createBurnState(), zone);
  }

  extinguish(how: Extinguisher) {
    return !this.fire || extinguish(this.fire, how);
  }

  /** Use directly outside pose, or pass held contacts to pose. Advance only once per frame. */
  stepBurn(dt: number, contacts: readonly Contact[] = []) {
    if (!Number.isFinite(dt) || dt <= 0 || (!this.fire && !contacts.length)) return this.fire;
    const state = this.fire ??= createBurnState();
    // The shared simulator rounds each call to whole ticks. Preserve sub-tick frames.
    const tick = VILLAGER_BURN_SIM_SPEC.tickSeconds;
    this.burnCarry = finite(this.burnCarry) + dt;
    const seconds = Math.floor((this.burnCarry + 1e-9) / tick) * tick;
    if (!Number.isFinite(seconds)) { this.burnCarry = 0; return state; }
    this.burnCarry -= seconds;
    return stepBurn(state, seconds, contacts);
  }

  /** Direction points away from the shooter. Return velocity and effects for the caller. */
  recoil(caliber: Caliber, zone: HitZone, direction: { x: number; z: number }, vx = 0, vz = 0) {
    const hit = simulateShot(caliber, [{ mob: "villager", zone, vx, vz }], direction)[0]!;
    this.settled = undefined;
    this.elapsed = 0;
    const side = direction.x * Math.cos(this.heading) - direction.z * Math.sin(this.heading) < 0 ? -1 : 1;
    const kick = THREE.MathUtils.clamp(Math.abs(hit.pitch), .5, 4);
    if (hit.pose === "forward_stumble" || hit.pose === "backward_launch") {
      const sign = hit.pose === "forward_stumble" ? -1 : 1;
      if (!this.angle) this.axis.set(direction.z, 0, -direction.x).normalize().multiplyScalar(sign);
      this.speed += kick;
      if (sign > 0) this.vy += .6 * kick;
    }
    for (const { node, speed } of this.joints) {
      const name = node.name.toLowerCase();
      const leg = name.endsWith(" leg") || /^(leg|knee)_/.test(name);
      const arm = name === "arms" || name.startsWith("arm_");
      switch (hit.pose) {
        case "head_snap":
          if (name === "head") speed.z += side * 8 * kick;
          break;
        case "shoulder_spin":
          if (arm || name === "head") speed.y += side * 7 * kick;
          break;
        case "gut_fold":
          if (leg || name === "head") speed.x += (leg ? -5 : 6) * kick;
          break;
        case "leg_buckle":
          if (leg) speed.x += (name.startsWith("knee") ? 9 : -7) * kick;
          break;
      }
    }
    return hit;
  }

  private joints: Joint[] = [];
  private axis = new THREE.Vector3();
  private angle = 0;
  private speed: number;
  private height = 0;
  private vy = 0;
  private elapsed = 0;
  private carry = 0;
  private settled?: number;
  private heading: number;
  private torso: THREE.Mesh[] = [];
  private parts: THREE.Mesh[] = [];

  constructor(private root: THREE.Group, direction: [number, number], zone: string | undefined, power: number) {
    this.heading = root.rotation.y;
    const [x,z] = direction;
    this.axis.set(z,0,-x).normalize();
    if (this.axis.lengthSq() < 0.5) this.axis.set(1,0,0);
    const strength = THREE.MathUtils.clamp(power, 0.6, 1.65);
    this.speed = (zone === "head" ? 3.3 : 2.25) * strength;
    this.vy = strength * 0.7;
    root.updateWorldMatrix(true, true);
    const owners = new Map<THREE.Object3D, Joint>();
    root.traverseVisible(node => {
      const key = node.name.toLowerCase();
      const leg = key.endsWith(" leg") || key.startsWith("leg_"), arm = key.startsWith("arm_");
      const hinge = /^(elbow|knee)_/.test(key);
      if ((leg || arm || hinge || key === "arms" || key === "head") && (!(node instanceof THREE.Mesh) || key === "arms")) {
        const side = Math.sign(node.position.x) || 1;
        const hit = zone?.includes(leg || key.startsWith("knee") ? "leg" : key === "head" ? "head" : "arm");
        const speed = new THREE.Vector3((Math.random() - .5) * 2, Math.random() - .5, side * (1 + Math.random()));
        const limit = hinge ? [1.65, .08, .13] : arm ? [1.55, .8, 1.4] : leg ? [.95, .45, .8] : [.65, .6, .55];
        const joint = { node, home: node.quaternion.clone(), lever: new THREE.Vector3(),
          bend: new THREE.Vector3(), speed: speed.multiplyScalar((hit ? 4 : 1.6) * strength),
          limit: new THREE.Vector3().fromArray(limit), parts: [] as THREE.Mesh[] };
        owners.set(node, joint);
        this.joints.push(joint);
      }
      if (!(node instanceof THREE.Mesh) || node instanceof THREE.SkinnedMesh || node.parent?.name.startsWith("wound")) return;
      if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
      this.parts.push(node);
      let parent: THREE.Object3D | null = node;
      while (parent && !owners.has(parent)) parent = parent.parent;
      (parent ? owners.get(parent)!.parts : this.torso).push(node);
    });
    for (const j of this.joints) {
      const box = new THREE.Box3(), inv = j.node.matrixWorld.clone().invert();
      for (const m of j.parts) box.union(m.geometry.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)));
      box.getCenter(j.lever);
      // Folded arms are a single box with a central origin.
      if (j.lever.lengthSq() < 1e-6) j.lever.set(0, -.13, 0);
    }
    corpseHits.set(root, (dir, force, hit) => {
      this.settled = undefined;
      this.elapsed = 0;
      const kick = THREE.MathUtils.clamp(force, .5, 4);
      this.vy = .35 * kick;
      for (const j of this.joints) {
        const local = down.copy(dir).applyQuaternion(j.node.getWorldQuaternion(q).invert());
        torque.crossVectors(j.lever, local).normalize();
        j.speed.addScaledVector(torque, kick * (j.node.getObjectById(hit.id) ? 4 : 1.2));
        j.speed.y += (Math.random() - .5) * kick;
      }
    });
  }

  private orient(weight: number) {
    this.root.rotation.set(0,this.heading,0);
    this.root.rotateOnWorldAxis(this.axis, this.angle * weight);
    for (const { node, home, bend } of this.joints) {
      angles.set(bend.x * weight, bend.y * weight, bend.z * weight);
      node.quaternion.copy(home).multiply(q.setFromEuler(angles));
    }
    this.root.updateWorldMatrix(true, true);
  }

  private integrate() {
    // A bad kick (NaN force or direction) must not stay in the body for good.
    this.elapsed = finite(this.elapsed) + step;
    this.angle = finite(this.angle);
    this.speed = finite(this.speed);
    this.height = finite(this.height);
    this.vy = finite(this.vy);
    mend(this.axis);
    if (!this.axis.lengthSq()) this.axis.set(1, 0, 0);
    for (const { bend, speed } of this.joints) { mend(bend); mend(speed); }
    this.speed += (10 * Math.sin(this.angle) - 1.25 * this.speed) * step;
    this.angle += step * this.speed;
    if (this.angle >= halfTurn) {
      this.angle = halfTurn;
      this.speed = this.speed > .65 ? -.16 * this.speed : 0;
    }
    this.vy -= 14 * step;
    this.height += this.vy * step;
    if (this.height < 0) { this.height = 0; this.vy = this.vy < -.65 ? -.17*this.vy : 0; }
    this.orient(1);
    // Allow for the width of the skull and the shoulder on the underside.
    // Otherwise an unreachable torso plane keeps forcing the neck to twist.
    let floor = lowest(this.torso, contact);
    for (const { node, parts } of this.joints) {
      if (!parts.length || !node.visible) continue;
      const size = parts[0]!.geometry.boundingBox!.getSize(corner);
      const radius = Math.min(size.x, size.z) * .5 * parts[0]!.getWorldScale(contact).x;
      floor = Math.min(floor, node.matrixWorld.elements[13] - radius);
    }
    floor -= this.height + .055;
    for (const { node, lever, speed, bend, limit, parts } of this.joints) {
      // r × g in the rotating joint frame, including all parent rotations.
      node.getWorldQuaternion(q).invert();
      down.set(0, -1, 0).applyQuaternion(q);
      torque.crossVectors(lever, down).multiplyScalar(9.8 / Math.max(.045, lever.lengthSq()));
      speed.addScaledVector(torque, step).multiplyScalar(.948);
      const gap = lowest(parts, contact) - floor;
      if (gap < .015 && this.angle > 1.1 && Number.isFinite(gap)) {
        // A soft unilateral constraint. Only damp motion into the floor.
        contact.sub(corner.setFromMatrixPosition(node.matrixWorld)).applyQuaternion(q);
        const normal = torque.crossVectors(down, contact);
        const length = normal.length();
        if (length > .001) {
          normal.divideScalar(length);
          const approach = speed.dot(normal);
          speed.addScaledVector(normal, Math.min(.8, Math.max(0, -gap) * 550 * step / length) - Math.min(0, approach) * 1.09);
        }
        speed.multiplyScalar(.91);
      }
      mend(speed);
      bend.addScaledVector(speed, step);
      // Hips cannot scissor through the other thigh on a side landing.
      if (node.name.endsWith(" leg") && node.position.x && bend.z * Math.sign(node.position.x) < .025) {
        bend.z = Math.sign(node.position.x) * .025;
        speed.z *= -.1;
      }
      for (const axis of ["x", "y", "z"] as const) {
        if (Math.abs(bend[axis]) <= limit[axis]) continue;
        bend[axis] = Math.sign(bend[axis]) * limit[axis];
        speed[axis] *= -.12;
      }
    }
  }

  private tumble = new THREE.Quaternion();
  private drift = new THREE.Vector3();
  /** 🦖 C129FIGHT: how fast it is rolling (radians a second, about this line): it keeps it until the ground or water takes it. */
  private spin = new THREE.Vector3();
  /** Tests: how far it has rolled in all (radians), and how fast it still goes. */
  rolled = 0;
  get rollingNow() { return this.spin.length(); }
  private fallY?: number;
  private fallSpeed = 0;
  private submerged = false;

  private bank(dt: number, ground: number, terrain: Surface, water?: Surface) {
    const root = this.root;
    root.quaternion.premultiply(this.tumble);
    root.updateWorldMatrix(true, true);
    supported.set(0, 0, 0);
    hanging.set(0, 0, 0);
    let mass = 0, free = 0, lift = -Infinity, surface = -Infinity;
    for (const mesh of this.parts) {
      if (!mesh.visible) continue;
      const box = mesh.geometry.boundingBox!, size = box.getSize(corner);
      const weight = Math.abs(mesh.matrixWorld.determinant()) * size.x * size.y * size.z / 9;
      // The centre and eight corners sample both ends of long limbs.
      for (let i = 0; i < 9; i++) {
        if (i === 8) box.getCenter(contact);
        else contact.set(i&1 ? box.max.x : box.min.x, i&2 ? box.max.y : box.min.y, i&4 ? box.max.z : box.min.z);
        contact.applyMatrix4(mesh.matrixWorld);
        const {x,y,z} = contact, floor = finite(terrain(x,z) ?? NaN, ground - 32);
        const level = water?.(x,z);
        if (level != null && Number.isFinite(level) && level > floor) surface = Math.max(surface, level);
        lift = Math.max(lift, floor - y);
        mass += weight;
        if (floor < ground - .35) { free += weight; hanging.addScaledVector(contact,weight); }
        else supported.addScaledVector(contact,weight);
      }
    }
    if (!mass) return;
    const fraction = free / mass;
    if (fraction > .45 && fraction < .99999) {
      hanging.divideScalar(free).sub(supported.divideScalar(mass-free)).setY(0).normalize();
      this.drift.addScaledVector(hanging, 12 * fraction * dt).clampLength(0, 3);
      torque.crossVectors(hanging, down.set(0,-1,0));
      this.spin.addScaledVector(torque, 9 * fraction * dt);
    }
    const floorY = root.position.y + lift;
    let y = this.fallY ?? ground;
    const wet = y <= surface, touching = y <= floorY + .06;
    /* 🦖 C129FIGHT (J: "they seem to have a limited roll over limit of like a half or full rotation"): it only turned
       while it hung over an edge. Now the turn it got carries on through the fall and over the ground: moving, it rolls
       as a wheel does; slow, its long side comes down flat and it stops. */
    const pace = this.drift.length();
    if (touching && pace > .35) this.spin.lerp(torque.set(this.drift.z, 0, -this.drift.x).divideScalar(.55), Math.min(1, 5*dt));
    if (touching && pace < .8) {
      const long = corner.set(0,1,0).applyQuaternion(root.quaternion);
      torque.set(0, long.y > 0 ? -1 : 1, 0).cross(long).multiplyScalar(-Math.abs(long.y));
      this.spin.addScaledVector(torque, 14*dt).multiplyScalar(Math.exp(-5*dt));
    }
    this.spin.multiplyScalar(Math.exp(-(wet ? 1.6 : touching ? .8 : .05)*dt)).clampLength(0, 9);
    const turn = this.spin.length();
    if (turn > .02) this.tumble.premultiply(q.setFromAxisAngle(torque.copy(this.spin).divideScalar(turn), turn*dt)).normalize();
    this.rolled += turn*dt;
    if (wet && !this.submerged) this.fallSpeed = this.fallSpeed * .32 + .65;
    this.submerged = wet;
    this.fallSpeed += (wet ? -1.1 : -14 - 6*fraction) * dt;
    this.fallSpeed *= Math.exp(-(wet ? 3 : .1)*dt);
    y += this.fallSpeed * dt;
    if (y <= floorY) { y = floorY; this.fallSpeed = 0; }
    this.drift.multiplyScalar(Math.exp(-(wet ? 4 : fraction > .45 ? .5 : 1.5)*dt));
    root.position.addScaledVector(this.drift,dt);
    root.position.y = this.fallY = y;
  }

  pose(dt: number, ground: number, recovery: number, terrain?: Surface, water?: Surface, contacts?: readonly Contact[]) {
    const safeDt = Number.isFinite(dt) ? THREE.MathUtils.clamp(dt, 0, .1) : 0;
    // The burn keeps the real frame time (it refuses a bad one itself), so a slow frame still burns its full length.
    if (this.fire || contacts?.length) this.stepBurn(dt, contacts);
    if (!terrain && this.settled !== undefined && !recovery) { this.root.position.y = ground + this.settled; return; }
    this.carry += safeDt;
    while (this.carry + 1e-9 >= step && this.elapsed < 2.4) { this.integrate(); this.carry -= step; }
    const weight = 1 - recovery * recovery * (3 - 2 * recovery);
    this.root.position.y = ground;
    this.orient(weight);
    if (!weight) { corpseHits.delete(this.root); return; }
    const low = lowest(this.parts, contact);
    if (Number.isFinite(low)) this.root.position.y += ground - low + this.height * weight;
    if (terrain && !recovery && this.angle > 1.15) {
      if (safeDt > 0) this.bank(Math.min(.05, safeDt), ground, terrain, water);
      else if (this.fallY !== undefined) {
        // No time passed: hold the body where it had rolled to, or the body snaps upright onto the ledge for a frame.
        this.root.quaternion.premultiply(this.tumble);
        this.root.position.y = this.fallY;
        this.root.updateWorldMatrix(true, true);
      }
      return;
    }
    if (this.elapsed >= 2.4 && !recovery) this.settled = this.root.position.y - ground;
  }
}

export { Ragdoll as VillagerFall };

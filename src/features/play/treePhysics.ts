import * as THREE from "three";
import { Vector3 as V } from "three";
import type { ModelStage } from "../models/viewer";
import type { Player } from "../world/player";

const HZ = 20;
/** A frame time that is a number and runs forward. */
const runs = (dt: number) => Number.isFinite(dt) && dt > 0;
/** The most of a stall a falling tree catches up in one step (s). */
const MOST = .25;
type Probe = (x: number, y: number, z: number) => boolean;
type Piece = { at: V; leaf: boolean };
const faces = [new V(1,0,0), new V(-1,0,0), new V(0,1,0), new V(0,-1,0), new V(0,0,1), new V(0,0,-1)];

/** Integer cell corners. Finish the wood first so touching crowns cannot lead to another trunk. */
export function findConnectedTree(origin: V, isWood: Probe, isLeaf: Probe, maxBlocks = 128) {
  const pieces: Piece[] = [];
  const seen = new Set<string>();
  function visit(at: V, canopy: boolean) {
    const { x, y, z } = at, key = [x,y,z].join(",");
    if (pieces.length >= maxBlocks || seen.has(key)) return;
    seen.add(key);
    if ((canopy ? isLeaf : isWood)(x,y,z)) pieces.push({ at, leaf: canopy });
  }
  visit(origin.clone(), false);
  for (const canopy of [false, true]) {
    seen.clear();
    for (const p of pieces) seen.add(p.at.toArray().join(","));
    for (const p of pieces) {
      if (pieces.length >= maxBlocks) break;
      for (const d of faces) visit(p.at.clone().add(d), canopy);
    }
  }
  return pieces;
}

export class ChainsawKerf {
  progress = 0;
  readonly ticks: number;
  constructor(thickness = 1) {
    this.ticks = 9 + 7 * (Math.max(1, thickness) - 1);
  }
  /** True only on separation. */
  cut(dt: number) {
    if (this.progress === 1 || !runs(dt)) return false;
    this.progress += dt * HZ / this.ticks;
    if (this.progress < 1 - 1e-12) return false;
    this.progress = 1;
    return true;
  }
}

export class FallingTreeSim {
  theta = THREE.MathUtils.degToRad(1.2);
  omega = .12;
  landed = false;
  readonly length: number;
  readonly axis: V;
  readonly pivot: V;
  readonly pieces: Piece[];
  constructor(pieces: Piece[], base: V, direction: V) {
    this.pieces = pieces;
    this.pivot = base.clone().add(new V(.5, 0, .5));
    this.axis = new V(direction.z, 0, -direction.x).normalize();
    if (!this.axis.lengthSq()) this.axis.x = 1;
    this.length = Math.max(2, ...pieces.map(p => p.at.y - base.y + 1));
  }
  step(dt: number) {
    if (this.landed || !runs(dt)) return [];
    dt = Math.min(dt, MOST);
    // FallingTree's quarter-tick integration, using g/L for this simulator.
    while (dt > 0 && this.theta < Math.PI / 2) {
      const h = Math.min(dt, .05 / 4);
      this.omega += 9.8 / this.length * Math.sin(this.theta) * h;
      this.theta += this.omega * h;
      dt -= h;
    }
    if (this.theta < Math.PI / 2) return [];
    this.theta = Math.PI / 2;
    this.landed = true;
    this.omega = 0;
    return this.pieces.flatMap(({ at, leaf }) => {
      const pos = at.clone().addScalar(.5).sub(this.pivot).applyAxisAngle(this.axis, this.theta).add(this.pivot);
      pos.y = Math.max(pos.y, this.pivot.y + .1);
      return Array.from({ length: leaf ? 4 : 6 }, () => ({
        leaf, pos: pos.clone(),
        vel: new V(Math.random() - .5, .35 + Math.random(), Math.random() - .5).multiplyScalar(.15 * HZ),
      }));
    });
  }
}

export class ThrownAxeSim {
  pos: V;
  vel: V;
  gravity = .05 * HZ ** 2;
  spinRadPerSec = THREE.MathUtils.degToRad(38) * HZ;
  spin = 0;
  state: "flying" | "embedded" | "returning" | "caught" = "flying";
  private start = new V();
  private t = 0;
  private duration = 0;
  constructor(hand: V, direction: V, heldTicks = 20) {
    this.pos = hand.clone();
    const charge = THREE.MathUtils.clamp(heldTicks, 7, 20) / 20;
    this.vel = direction.clone().normalize().multiplyScalar((1.1 + 1.4 * charge) * HZ);
  }
  recall(hand: V) {
    if (this.state === "returning" || this.state === "caught") return;
    this.start.copy(this.pos);
    this.duration = Math.max(.35, hand.distanceTo(this.pos) / 35);
    this.state = "returning";
  }
  step(dt: number, hand: V, trace?: (from: V, dir: V, distance: number) => number | undefined) {
    if (this.state === "caught" || this.state === "embedded" || !runs(dt)) return;
    if (this.state === "returning") {
      this.t = Math.min(1, this.t + dt / this.duration);
      this.pos.lerpVectors(this.start, hand, this.t);
      this.pos.y += 6 * this.t * (1 - this.t);
      if (this.t === 1) this.state = "caught";
    } else {
      const delta = this.vel.clone().multiplyScalar(dt);
      delta.y -= .5 * this.gravity * dt ** 2;
      const length = delta.length(), dir = delta.normalize();
      const hit = trace?.(this.pos, dir, length);
      this.pos.addScaledVector(dir, hit ?? length);
      this.vel.y -= this.gravity * dt;
      if (hit !== undefined) {
        this.state = "embedded";
        this.vel.setScalar(0);
        /* it turns only for the part it flew; stuck where it was, not at all */
        dt = length > 1e-9 ? dt * hit / length : 0;
      }
    }
    this.spin += this.spinRadPerSec * dt;
  }
}

/** Use the same player clock as the rope. All meshes belong to this panel binding. */
export function bindTreePhysics(stage: ModelStage, player: Player, onAxe: (out: boolean) => void) {
  const cube = new THREE.BoxGeometry();
  const material = new THREE.MeshLambertMaterial();
  function boxes(count: number) {
    const mesh = new THREE.InstancedMesh(cube, material, count);
    mesh.frustumCulled = false;
    stage.scene.add(mesh);
    return mesh;
  }
  const matrix = new THREE.Matrix4();
  function box(mesh: THREE.InstancedMesh, i: number, pos: V, size: V, color?: THREE.Color) {
    mesh.setMatrixAt(i, matrix.makeScale(size.x, size.y, size.z).setPosition(pos));
    if (color) mesh.setColorAt(i, color);
    mesh.instanceMatrix.needsUpdate = true;
    if (color && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  function remove(mesh: THREE.InstancedMesh) { mesh.removeFromParent(); mesh.dispose(); }
  const eye = () => new V(player.x, player.y, player.z);
  const look = () => new V(...player.dir());
  const hand = () => eye().addScaledVector(look(), .55).add(new V(.28 * Math.cos(player.yaw), -.26, -.28 * Math.sin(player.yaw)));
  const wake = () => { stage.isDirty = true; if (!stage.loop.running) stage.wakeLoop(); };

  function makeTree() {
    const edits = stage.playKit()?.edits, world = stage.oneWorld();
    const hit = edits?.target(world, eye(), look(), 12);
    const forward = look().setY(0).normalize();
    const base = eye().addScaledVector(forward, 7).floor();
    let pieces: Piece[];
    const real = hit?.kind === "log" && edits;
    if (real) {
      base.set(...hit.at);
      const wood: Probe = (x,y,z) => real.kindOf(world,x,y,z) === "log";
      for (let i = 0; i < 64 && wood(base.x,base.y-1,base.z); i++) base.y--;
      // Keep a continuous forest canopy from consuming the entire block budget.
      pieces = findConnectedTree(base, wood, (x,y,z) =>
        Math.abs(x-base.x) <= 3 && Math.abs(z-base.z) <= 3 && real.kindOf(world,x,y,z) === "leaves");
    } else {
      const ground = world.heightAt(base.x + .5, base.z + .5);
      base.y = Number.isFinite(ground) ? ground : player.body.pos[1];
      pieces = findConnectedTree(base,
        (x,y,z) => x === base.x && z === base.z && y >= base.y && y < base.y + 4,
        (x,y,z) => y >= base.y + 3 && y <= base.y + 5 &&
          Math.abs(x-base.x) + Math.abs(z-base.z) <= (y === base.y + 5 ? 1 : 2) && !(y < base.y+4 && x === base.x && z === base.z));
    }
    const sim = new FallingTreeSim(pieces, base, forward);
    const kerf = new ChainsawKerf(pieces.filter(p => !p.leaf && p.at.y === base.y).length);
    const trunk = boxes(pieces.length), cut = boxes(1);
    trunk.position.copy(sim.pivot);
    pieces.forEach(({at, leaf}, i) => {
      const color = real ? real.colourAt(world,at.x,at.y,at.z) : new THREE.Color(leaf ? 0x548f37 : 0x805235);
      box(trunk,i,at.clone().addScalar(.5).sub(sim.pivot),new V(1,1,1),color);
    });
    trunk.visible = !real;
    cut.position.copy(sim.pivot);
    cut.rotation.y = Math.atan2(forward.x,forward.z);
    let chips: ReturnType<FallingTreeSim["step"]> = [];
    let debris: THREE.InstancedMesh | undefined;
    const flake = new V(.16,.05,.14), splinter = new V(.07,.2,.06);
    let elapsed = 0;
    return {
      step(dt: number) {
        if (kerf.progress < 1) {
          const done = kerf.cut(dt);
          box(cut,0,new V(0,.2,(kerf.progress-1)/2),new V(1.02,.07,kerf.progress+.02),new THREE.Color(0x321908));
          if (!done) return true;
          cut.visible = false;
          if (real) {
            if (stage.playKit()?.edits !== real || pieces.some(({at,leaf}) =>
              real.kindOf(world,at.x,at.y,at.z) !== (leaf ? "leaves" : "log"))) return false;
            for (const {at} of pieces) real.breakAt(world,[at.x,at.y,at.z],"block",true);
          }
          trunk.visible = true;
          dt = 0;
        }
        if (!sim.landed) {
          chips = sim.step(dt);
          trunk.quaternion.setFromAxisAngle(sim.axis,sim.theta);
          if (!sim.landed) return true;
          debris = boxes(chips.length);
          chips.forEach(({leaf},i) => debris!.setColorAt(i,new THREE.Color(leaf ? 0x7fba42 : 0xe6b571)));
        }
        elapsed += dt;
        trunk.visible = elapsed < 12 / HZ;
        chips.forEach(({pos,vel,leaf},i) => {
          vel.y -= 9.8 * dt;
          pos.addScaledVector(vel,dt);
          pos.y = Math.max(sim.pivot.y + .04,pos.y);
          box(debris!,i,pos,leaf ? flake : splinter);
        });
        return elapsed < 1;
      },
      dispose() { remove(trunk); remove(cut); if (debris) remove(debris); },
    };
  }
  let tree: ReturnType<typeof makeTree> | undefined;
  let axe: ThrownAxeSim | undefined;
  let disposed = false;
  const tool = boxes(3);
  tool.visible = false;
  box(tool,0,new V(0,-.1,0),new V(.08,.85,.08),new THREE.Color(0xa65f2d));
  box(tool,1,new V(0,.23,-.06),new V(.14,.18,.38),new THREE.Color(0x657887));
  box(tool,2,new V(0,.23,-.26),new V(.1,.33,.12),new THREE.Color(0xd9edf5));
  const previous = player.onPhysicsFrame;
  function frame(dt: number) {
    previous?.(dt);
    if (!runs(dt)) return;
    if (stage.paused || (!tree && (!axe || axe.state === "embedded"))) return;
    if (tree && !tree.step(dt)) { tree.dispose(); tree = undefined; }
    if (axe && axe.state !== "embedded") {
      const grip = hand();
      axe.step(dt,grip,(p,d,n) => stage.playKit()?.edits.target(stage.oneWorld(),p,d,n)?.dist);
      // An open sky shot should never leave an unreachable projectile running forever.
      if (axe.state === "flying" && axe.pos.distanceTo(grip) >= 120) axe.recall(grip);
      tool.position.copy(axe.pos);
      tool.rotation.x = -axe.spin;
      if (axe.state === "caught") { tool.visible = false; axe = undefined; onAxe(false); }
    }
    stage.isDirty = true;
  }
  player.onPhysicsFrame = frame;
  return {
    fell() { if (disposed) return; tree ??= makeTree(); wake(); },
    throwOrRecall() {
      if (disposed) return;
      if (axe) axe.recall(hand());
      else {
        axe = new ThrownAxeSim(hand(),look());
        tool.rotation.set(0,player.yaw,0,"YXZ");
        tool.position.copy(axe.pos);
        tool.visible = true;
        onAxe(true);
      }
      wake();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (player.onPhysicsFrame === frame) player.onPhysicsFrame = previous;
      tree?.dispose();
      tree = undefined;
      axe = undefined;
      remove(tool);
      cube.dispose();
      material.dispose();
    },
  };
}

import * as T from "three";
import { create } from "zustand";
import type { ModelStage } from "../models/viewer";
import type { Player } from "../world/player";
import type { Standins } from "../creatures/standins";
import { feelIfAny } from "../playtest/feel/index.ts";

const V = T.Vector3;
type Vec = T.Vector3;
export type Surface = { pos: Vec; normal: Vec };
type Side = "blue" | "orange";
const width = .75, height = 1.2, depth = .35, cooldown = 15 / 20;
const emerald = 0x27ffa1;
const forward = new V(0, 0, 1);
/** Shield sparks alive at once. Past this the oldest go first. */
const MAX_BURSTS = 16;
// Scratch, one set per function so a caller's scratch can be passed in. Never returned or kept.
const crossRel = new V(), crossTurn = new T.Quaternion(), shieldRel = new V();
const mobDelta = new V(), mobStart = new V(), mobShift = new V();
const playerVel = new V(), playerStart = new V(), travel = new V();
const moving = (v: Vec) => v.lengthSq() > 1e-12;

function unit(n: Vec) {
  if (!n.lengthSq()) throw new RangeError("Expected a nonzero surface normal");
  return n.clone().normalize();
}

// The simulator funnels all momentum along the outgoing normal, including floor exits.
export function transferVelocity(inVel: Vec, entryNormal: Vec, exitNormal: Vec) {
  unit(entryNormal);
  return unit(exitNormal).multiplyScalar(inVel.length());
}

export function reflectProjectile(dir: Vec, speed: number, shieldNormal: Vec) {
  const n = unit(shieldNormal), direction = dir.clone().normalize();
  const reflected = speed > 0 && direction.dot(n) < 0;
  if (reflected) direction.reflect(n);
  const rotation = new T.Quaternion().setFromUnitVectors(forward, n);
  const sparks = Array.from({ length: reflected ? 12 : 0 }, (_, i) => {
    const a = i * Math.PI / 6;
    return { color: emerald, impulse: new V(Math.cos(a), Math.sin(a), .4 + i % 3 * .2)
      .multiplyScalar(2 + i % 2).applyQuaternion(rotation) };
  });
  return { reflected, direction, speed, velocity: direction.clone().multiplyScalar(speed), sparks };
}

function disposeGroup(group: T.Group) {
  group.removeFromParent();
  group.traverse(o => {
    if (o instanceof T.Mesh || o instanceof T.Points) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
  group.clear();
}

export class PortalPair {
  readonly group = new T.Group();
  readonly rings = { blue: new T.Group(), orange: new T.Group() };
  readonly surfaces: Partial<Record<Side, Surface>> = {};

  constructor() {
    for (const side of ["blue", "orange"] as const) {
      const ring = this.rings[side];
      const color = side === "blue" ? 0x259aff : 0xff892b;
      for (const [inner, outer, opacity] of [[0, .88, .14], [.89, .91, .7], [.95, 1, 1], [1, 1.09, .24]] as const) {
        const mesh = new T.Mesh(new T.RingGeometry(inner, outer, 64),
          new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide }));
        mesh.scale.set(width, height, 1);
        ring.add(mesh);
      }
      ring.visible = false;
      this.group.add(ring);
    }
  }

  place(side: Side, surface: Surface) {
    const normal = unit(surface.normal), pos = surface.pos.clone();
    this.surfaces[side] = { pos, normal };
    const ring = this.rings[side];
    ring.position.copy(pos).addScaledVector(normal, .015);
    ring.quaternion.setFromUnitVectors(forward, normal);
    ring.visible = true;
  }

  // Sweep to the contact plane so fast shots cannot skip a ring.
  cross(start: Vec, delta: Vec, radius = 0, halfHeight = radius) {
    const { blue, orange } = this.surfaces;
    if (!blue || !orange || !Number.isFinite(delta.lengthSq())) return;
    let best: { distance: number; pos: Vec; velocity: Vec } | undefined;
    for (const [from, to] of [[blue, orange], [orange, blue]] as const) {
      const n = from.normal, closing = -delta.dot(n);
      if (closing <= 0) continue;
      const rel = crossRel.copy(start).sub(from.pos);
      const extent = radius + (halfHeight - radius) * Math.abs(n.y);
      const gap = rel.dot(n) - extent;
      if (gap < -.001 || gap > closing + (radius ? depth : 0)) continue;
      const t = Math.max(0, gap / closing);
      const local = rel.addScaledVector(delta, t).applyQuaternion(crossTurn.setFromUnitVectors(n, forward));
      // Written so that NaN misses.
      if (!((local.x / width) ** 2 + (local.y / height) ** 2 <= 1)) continue;
      const distance = t * delta.length();
      if (best && distance >= best.distance) continue;
      const clearance = .6 + radius + (halfHeight - radius) * Math.abs(to.normal.y);
      best = { distance, pos: to.pos.clone().addScaledVector(to.normal, clearance),
        velocity: transferVelocity(delta, n, to.normal) };
    }
    return best;
  }

  dispose() {
    disposeGroup(this.group);
    this.rings.blue.clear();
    this.rings.orange.clear();
    delete this.surfaces.blue;
    delete this.surfaces.orange;
  }
}

export const usePortalReflect = create<{
  shieldReflectEnabled: boolean;
  setShieldReflectEnabled: (enabled: boolean) => void;
  placements: number;
  placePortals: () => void;
}>(set => ({
  shieldReflectEnabled: false,
  setShieldReflectEnabled: shieldReflectEnabled => set({ shieldReflectEnabled }),
  placements: 0,
  placePortals: () => set(s => ({ placements: s.placements + 1 })),
}));

// ShieldReflect.OUTLINE, measured from the player's feet.
const outline: [number, number][] = [[.15,.52],[.4,.7],[1.55,.7],[1.7,.52],[2.4,.52],[2.6,.38]];
function shieldHit(start: Vec, delta: Vec, face: Vec, normal: Vec) {
  const closing = -delta.dot(normal);
  if (!(closing > 0)) return;
  const t = shieldRel.copy(start).sub(face).dot(normal) / closing;
  if (!(t >= 0 && t <= 1)) return;
  const rel = shieldRel.addScaledVector(delta, t);
  const y = T.MathUtils.clamp(rel.y, .15, 2.6);
  if (Math.abs(rel.y - y) > .35) return;
  const i = outline.findIndex(([h], i) => i > 0 && y <= h);
  const [a, wa] = outline[i - 1]!, [b, wb] = outline[i]!;
  if (Math.hypot(rel.x, rel.z) <= .35 + T.MathUtils.lerp(wa, wb, (y-a)/(b-a)))
    return { point: start.clone().addScaledVector(delta, t), distance: t * delta.length() };
}

export function bindPortalReflect(stage: ModelStage, player: Player) {
  const pair = new PortalPair(), group = pair.group;
  const shape = new T.Shape([...outline.map(([y,x]) => new T.Vector2(x,y)),
    ...outline.map(([y,x]) => new T.Vector2(-x,y)).reverse()]);
  const shield = new T.Mesh(new T.ShapeGeometry(shape), new T.MeshBasicMaterial({
    color: emerald, transparent: true, opacity: .12, depthWrite: false, side: T.DoubleSide,
  }));
  shield.visible = false;
  group.add(shield);
  stage.scene.add(group);
  const normal = new V();
  const bursts = new Map<T.Points, { age: number; impulses: Vec[] }>();
  let disposed = false;
  function dropBurst(dots: T.Points) {
    dots.removeFromParent();
    dots.geometry.dispose();
    (dots.material as T.PointsMaterial).dispose();
    bursts.delete(dots);
  }
  function updateShield() {
    normal.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    shield.position.set(...player.body.pos).addScaledVector(normal, .9);
    shield.quaternion.setFromUnitVectors(forward, normal);
    shield.visible = usePortalReflect.getState().shieldReflectEnabled;
  }
  function trace(start: Vec, delta: Vec) {
    const portal = pair.cross(start, delta);
    const hit = shield.visible && shieldHit(start, delta, shield.position, normal);
    if (!hit || (portal && portal.distance < hit.distance)) return portal;
    const bounce = reflectProjectile(delta, delta.length(), normal);
    const dots = new T.Points(new T.BufferGeometry().setFromPoints(bounce.sparks.map(() => new V())),
      new T.PointsMaterial({ color: emerald, size: .045 }));
    dots.position.copy(hit.point);
    group.add(dots);
    // A Map lists its oldest first.
    for (const old of bursts.keys()) {
      if (bursts.size < MAX_BURSTS) break;
      dropBurst(old);
    }
    bursts.set(dots, { age: 0, impulses: bounce.sparks.map(s => s.impulse) });
    return { distance: hit.distance, pos: hit.point, velocity: bounce.velocity };
  }

  let next: Side = "blue";
  function place() {
    const eye = new V(player.x, player.y, player.z), dir = new V(...player.dir());
    const hit = stage.playKit()?.edits.target(stage.oneWorld(), eye, dir, 48);
    if (!hit) return false;
    const n = new V(...hit.face);
    if (!n.lengthSq()) return false;
    pair.place(next, { pos: eye.addScaledVector(dir, hit.dist), normal: n });
    next = next === "blue" ? "orange" : "blue";
    usePortalReflect.getState().placePortals();
    return next === "orange" ? "Blue placed. Aim again to place orange." : "Linked. Place again to move blue.";
  }

  // Gun pellets resolve instantly. Split the tracer at the portal and let the
  // original pellet handler own damage, penetration and effects at the far end.
  type Gun = NonNullable<ReturnType<ModelStage["playKit"]>>["gun"];
  let bound: Gun | undefined, restore = () => {};
  function bindGun(gun?: Gun) {
    if (bound === gun) return;
    restore();
    bound = gun;
    if (!gun) return;
    const original = gun["pellet"];
    const pellet: Gun["pellet"] = (eye, dir, ctx, name, index, count, muzzle, shot) => {
      updateShield();
      // Bound travel even when a pair faces itself.
      for (let hop = 0; hop < 2 && !disposed; hop++) {
        const ray = dir.clone().multiplyScalar(150);
        if (!pair.cross(eye, ray) && !(shield.visible && shieldHit(eye, ray, shield.position, normal))) break;
        const wall = ctx.world && ctx.blocks?.target(ctx.world, eye, dir, 150);
        const reach = Math.min(wall?.dist ?? 150, gun["cast"](eye, dir, ctx)?.dist ?? 150);
        const path = trace(eye, ray.setLength(reach + .0001));
        if (!path || !moving(path.velocity)) break;
        gun["tracer"](muzzle, eye.clone().addScaledVector(dir, path.distance), shot.velocity);
        eye = muzzle = path.pos;
        dir = path.velocity.normalize();
      }
      original.call(gun, eye, dir, ctx, name, index, count, muzzle, shot);
    };
    gun["pellet"] = pellet;
    restore = () => { if (gun["pellet"] === pellet) gun["pellet"] = original; };
  }
  const previous = player.onPhysicsFrame;
  let time = 0, ready = 0;
  const mobs = new WeakMap<T.Object3D, { last: Vec; velocity: Vec; ready: number }>();
  function moveMob(root: T.Object3D, base: Vec, dt: number) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const m = mobs.get(root) ?? { last: base.clone(), velocity: new V(), ready: 0 };
    const delta = mobDelta.copy(base).sub(m.last);
    if (m.ready > time) {
      base.addScaledVector(m.velocity, dt);
      m.velocity.y -= 32 * dt;
      const floor = stage.groundAt(base.x, base.z);
      if (floor != null && base.y < floor) { base.y = floor; m.velocity.set(0,0,0); }
    } else {
      const hit = pair.cross(mobStart.set(m.last.x, m.last.y + .9, m.last.z), delta, .3, .9);
      if (hit) {
        base.copy(hit.pos).y -= .9;
        m.velocity.copy(hit.velocity).divideScalar(dt);
        m.ready = time + cooldown;
      }
    }
    if (base !== root.position) root.position.add(mobShift.copy(base).sub(m.last).sub(delta));
    m.last.copy(base);
    mobs.set(root, m);
  }
  function frame(dt: number) {
    previous?.(dt);
    if (disposed || stage.paused || !Number.isFinite(dt) || dt <= 0) return;
    time += dt;
    updateShield();
    if (!pair.surfaces.orange && !shield.visible && !bursts.size) return;
    const kit = stage.playKit();
    bindGun(kit?.gun);
    if (pair.surfaces.orange) {
      const b = player.body;
      if (player.mode === "walk" && time >= ready) {
        const v = playerVel.set(...b.vel);
        const hit = pair.cross(playerStart.set(b.pos[0], b.pos[1] + .9, b.pos[2]),
          travel.copy(v).multiplyScalar(Math.max(dt, 1 / 20)), .3, .9);
        if (hit) {
          const lift = player.y - b.pos[1];
          hit.pos.y -= .9;
          hit.pos.toArray(b.pos);
          hit.velocity.setLength(v.length()).toArray(b.vel);
          player.x = b.pos[0]; player.y = b.pos[1] + lift; player.z = b.pos[2];
          player.vy = b.vel[1];
          b.onGround = player.onGround = false;
          // A fall is counted from the far portal: the body sizes its crater by it, the feel its thump.
          b.peak = b.pos[1];
          const watch = feelIfAny(stage)?.watch;
          if (watch) watch["peakY"] = NaN;
          ready = time + cooldown;
          updateShield();
        }
      }
      if (stage.root && stage.world && !stage.status.dead && !stage.mainIsItem())
        moveMob(stage.root, stage.world.base, dt);
      for (const g of stage.guests) if (!g.item && !g.block && !g.isCityScenery && !g.status.dead)
        moveMob(g.root, g.base, dt);
      for (const z of stage.zombieMode?.zs ?? []) if (z.alive && z.rise <= 0) moveMob(z.fig.root, z.p, dt);
      const standins = (stage.gen as { mobs?: Standins } | null)?.mobs;
      for (const m of standins?.list ?? []) if (m.down === null && m.root.visible) {
        moveMob(m.root, m.root.position, dt);
        m.x = m.root.position.x; m.z = m.root.position.z;
      }
    }
    for (const shot of kit?.doom["shots"] ?? []) {
      const path = trace(shot.at, travel.copy(shot.dir).multiplyScalar(shot.speed * dt));
      if (path && moving(path.velocity)) { shot.at.copy(path.pos); shot.dir.copy(path.velocity).normalize(); }
    }
    for (const [dots, burst] of bursts) {
      burst.age += dt;
      if (burst.age >= .24) dropBurst(dots);
      else {
        const p = dots.geometry.attributes.position!;
        burst.impulses.forEach((v,i) => p.setXYZ(i, v.x * burst.age, v.y * burst.age, v.z * burst.age));
        p.needsUpdate = true;
      }
    }
    stage.isDirty = true;
  }
  player.onPhysicsFrame = frame;
  const wake = () => {
    updateShield();
    stage.isDirty = true;
    if (!stage.loop.running) stage.wakeLoop();
  };
  const unsubscribe = usePortalReflect.subscribe(wake);
  wake();
  return { place, dispose() {
    // Something else may still hold our frame or pellet hook. It must not bind the gun again.
    disposed = true;
    unsubscribe();
    restore();
    restore = () => {};
    bound = undefined;
    if (player.onPhysicsFrame === frame) player.onPhysicsFrame = previous;
    pair.dispose();
    bursts.clear();
    stage.isDirty = true;
  } };
}

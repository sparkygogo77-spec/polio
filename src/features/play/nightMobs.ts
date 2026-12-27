import * as THREE from "three";
import type { Creature, PlayCtx } from "./kit";
import { postFeel } from "../playtest/feel/bus.ts";
import { clearLine, type EditedGround } from "../zombies/standing.ts";
import { buildFlow, flowDir, type Flow } from "../zombies/flow.ts";

export const NIGHT_MOB_SPAWN_EGGS = [
  { name: "Skeleton", shell: "#dedbcf", spots: "#777379" },
  { name: "Zombie", shell: "#62975a", spots: "#316f87" },
  { name: "Spider", shell: "#392935", spots: "#f44940" },
  { name: "Creeper", shell: "#72bb49", spots: "#22462e" },
  { name: "Enderman", shell: "#242139", spots: "#be77ff" },
  { name: "Phantom", shell: "#45519d", spots: "#9cebb8" },
  { name: "Witch", shell: "#74449c", spots: "#c0ba81" },
  { name: "Drowned", shell: "#317778", spots: "#a1d7b2" },
] as const;
export type Egg = typeof NIGHT_MOB_SPAWN_EGGS[number];

type Limb = { pivot: THREE.Object3D; axis: "x" | "z"; rest: number; swing: number };
/** How it goes to you: straight, by the path round a wall, or not at all (no way in: it waits where it is). */
type Way = "straight" | "path" | "wait";
/** One mob's own way of moving: `phase` and `pace` differ per mob; `stunT` above 0 holds it still after a hit. */
type Life = { way: Way; look: number; phase: number; pace: number; stunT: number; swipeCd: number; swipeT: number; reach: Limb[]; limbs: Limb[]; head: THREE.Object3D; jaw?: THREE.Object3D; jawRest: number };

function build(egg: Egg) {
  const root = new THREE.Group(), kind = egg.name;
  root.name = kind;
  const box = (name: string, x: number, y: number, z: number, w: number, h: number, d: number, colour: string = egg.shell, on: THREE.Object3D = root) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshLambertMaterial({ color: colour }));
    mesh.name = name;
    mesh.castShadow = true;
    mesh.position.set(x,y,z);
    on.add(mesh);
    return mesh;
  };
  const joint = (name: string, x: number, y: number, z: number, on: THREE.Object3D = root) => {
    const pivot = new THREE.Group();
    pivot.name = name;
    pivot.position.set(x,y,z);
    on.add(pivot);
    return pivot;
  };
  const limbs: Limb[] = [];
  const swings = (pivot: THREE.Object3D, axis: "x" | "z", rest: number, swing: number) => {
    pivot.rotation[axis] = rest;
    limbs.push({ pivot, axis, rest, swing });
  };
  const fly = kind === "Phantom", spider = kind === "Spider", tall = kind === "Enderman";
  const rots = kind === "Zombie" || kind === "Drowned";
  const face = fly || spider ? .42 : tall ? 2.54 : 1.58;
  const front = fly || spider ? .51 : 0;
  // The neck: a flying or crawling head turns about its back instead.
  const neck = face-.21, head = joint("head",0,neck,front);
  let jaw: THREE.Object3D | undefined;
  if (rots) {
    // As the sandbox zombie (zombies/figure.ts): a cranium with a dark roof to its mouth, and a jaw hinged at the back.
    box("head",0,.28,0,.46,.28,.44,egg.shell,head);
    box("head",0,.138,0,.4,.006,.38,"#1c1012",head);
    jaw = joint("jaw",0,.135,-.18,head);
    box("jaw",0,-.0675,.18,.42,.135,.4,egg.shell,jaw);
    box("jaw",0,.002,.18,.36,.006,.34,"#1c1012",jaw);
    for (const x of [-.12,-.03,.09]) box("jaw",x,.015,.365,.035,.03,.025,"#beb496",jaw);
  } else box("head",0,.21,0,.46,.42,.44,egg.shell,head);
  box("body",0,front ? .45 : face-.55,0,.43,front ? .28 : .7,front ? .85 : .26,front || tall ? egg.shell : egg.spots);
  for (const side of [-1,1]) {
    const s = side < 0 ? "r" : "l"; // it faces +z, so its left is +x
    box("eye",side*.11,.25,.23,.1,.055,.035,egg.spots,head);
    if (fly) {
      const wing = joint("wing_"+s,side*.18,.52,0);
      box("wing_"+s,side*.55,0,0,1.1,.07,.45,egg.shell,wing);
      swings(wing,"z",side*.16,side*.3);
    } else if (spider) {
      for (let i=0; i<4; i++) {
        const leg = joint("leg_"+s,side*.175,.425,(i-1.5)*.25);
        box("leg_"+s,side*.4,0,0,.8,.095,.095,egg.shell,leg);
        swings(leg,"z",-side*.48,(i%2 ? .16 : -.16));
      }
    } else if (kind === "Creeper") {
      for (const z of [-.17,.17]) {
        const leg = joint("leg_"+s,side*.14,.62,z);
        box("leg_"+s,0,-.31,0,.23,.62,.22,egg.shell,leg);
        swings(leg,"x",0,side*Math.sign(z)*.4);
      }
    } else {
      const width = kind === "Skeleton" || tall ? .11 : .19, long = tall ? 1.32 : .7, shoulder = face-(tall ? .24 : .21);
      const leg = joint("leg_"+s,side*.12,face-.9,0), arm = joint("arm_"+s,side*.33,shoulder,0);
      box("leg_"+s,0,-(face-.9)/2,0,width,face-.9,width,egg.shell,leg);
      swings(leg,"x",0,side*.45);
      if (rots) {
        box("arm_"+s,0,-.27,0,width,.54,width,egg.shell,arm);
        const hand = joint("hand_"+s,0,-.54,0,arm);
        box("hand_"+s,0,-.08,0,width,.16,width,egg.shell,hand);
      } else box("arm_"+s,0,-long/2,0,width,long,width,egg.shell,arm);
      swings(arm,"x",rots ? -Math.PI/2+.25 : 0,-side*(rots ? .1 : .35));
    }
  }
  if (kind === "Witch") {
    box("brim",0,1.8-neck,0,.76,.07,.72,egg.shell,head);
    box("hat",0,2-neck,0,.36,.36,.36,egg.shell,head);
  }
  // What it hits with: its arms or wings, else its front two legs (a creeper's, a spider's).
  const arms = limbs.filter(l => /^(arm|wing)/.test(l.pivot.name));
  const reach = arms.length ? arms : [...limbs].sort((a,b) => b.pivot.position.z-a.pivot.position.z).slice(0,2);
  return { root, limbs, reach, head, jaw };
}

/** Seconds a hit holds a mob, and the least time before another can: fast fire never pins one in place. */
const STAGGER = .16, STEADY = .4;
/** Blocks two mobs keep between them. */
const APART = .75;

/** Seconds between two looks for a way in, how far the path search goes, and how near a wall with no way in a mob waits. */
const LOOK_EVERY = .5, SEARCH = 24, WAIT_AT = 1.2;

/** Blocks a mob stops at, how near it must be to land a swipe, how much higher or lower you can be, and seconds between two. */
const STOP = 1.6, REACH = 2, LEVEL = 1.5, SWIPE_EVERY = 1;
/** The shake a zombie's swipe gives (stage/zombies.ts); the kick is the same `player_hurt`. */
export const SWIPE_SHAKE = .65;
/** One swipe that landed: `side` is which way the view rolls. */
export type Swipe = { id: string; name: string; shake: number; side: -1 | 1 };

/** The floor a mob at height `near` stands on: under a cave's roof, not on top of it (heightAt is the highest block). */
export function floorNear(world: Pick<PlayCtx["world"], "heightAt" | "solid">, x: number, z: number, near: number) {
  const top = world.heightAt(x,z);
  if (!Number.isFinite(top)) return near;
  if (!(top > near+3)) return top;
  for (let y = Math.floor(near+1.5); y > near-24; y--)
    if (world.solid(x,y-.5,z) && !world.solid(x,y+.5,z) && !world.solid(x,y+1.5,z)) return y;
  return top;
}

/** The same for a path search from height `near`: a rise on the way is floor too, not a wall (two or three blocks, or six up a ramp from a lower room). */
export function floorOnWay(world: Pick<PlayCtx["world"], "heightAt" | "solid">, x: number, z: number, near: number) {
  let y = floorNear(world,x,z,near);
  for (const rise of [3,6]) if (y > near+rise+1) { const up = floorNear(world,x,z,near+rise); if (up <= near+rise+1) y = up; }
  return y;
}

export class NightPack {
  private serial = 0;
  readonly targets: Creature[] = [];
  private lives = new WeakMap<Creature, Life>();
  /** The stage's own blocks dug and placed in Play, when it is told of them: a wall J builds stops a swipe. */
  solid?: (x: number, y: number, z: number) => boolean;
  /** The same blocks for walking: a wall J builds is walked along, not climbed. */
  edited?: EditedGround;
  /** How high your eye is over your feet now (1.27 crouched, 0.4 swimming), when the kit tells it; else you stand. */
  eyeLift?: number;
  private yourFeet(ctx: PlayCtx) { return Math.round((ctx.eye.y-(this.eyeLift ?? 1.62))*1e6)/1e6; }
  /** The way to you round the walls: one search shared by the whole pack, made only when one of them is walled off. */
  private field: Flow | null = null;
  private fieldAge = Infinity;
  /** Path searches made so far. */
  searches = 0;
  /** Swipes landed and not yet shaken: whoever holds the stage takes them. */
  private landed: Swipe[] = [];
  takeSwipes(): Swipe[] { return this.landed.length ? this.landed.splice(0) : []; }
  spawn(ctx: PlayCtx, eggs: readonly Egg[]) {
    const forward = ctx.camera.getWorldDirection(new THREE.Vector3());
    const bearing = Math.atan2(forward.x, forward.z);
    eggs.forEach((egg,i) => {
      const { root, limbs, reach, head, jaw } = build(egg), n = ++this.serial;
      // Spread by the golden ratio, so neighbours are never in step.
      const own = (n*.618034)%1;
      const life: Life = { way: "straight", look: own*LOOK_EVERY, phase: own*Math.PI*2, pace: .85+.3*((n*.7548777)%1), stunT: 0, swipeCd: 0, swipeT: 0, reach, limbs, head, jaw, jawRest: .3+.06*own };
      const yaw = bearing + (i-(eggs.length-1)/2)*.18;
      const x = ctx.eye.x + 8*Math.sin(yaw), z = ctx.eye.z + 8*Math.cos(yaw);
      root.position.set(x, floorNear(ctx.world,x,z,this.yourFeet(ctx)) + (egg.name === "Phantom" ? 2 : 0), z);
      root.rotation.y = yaw + Math.PI;
      ctx.scene.add(root);
      let hp = 20;
      const mob: Creature = {
        root, name: egg.name, id: "night_"+egg.name+"_"+n,
        alive: () => hp > 0,
        hurt: (dir, by=1, hit) => {
          hp -= hit?.burst ? 100 : hit?.damage ?? by*4;
          root.position.x += dir[0]*.18;
          root.position.z += dir[1]*.18;
          if (life.stunT <= -STEADY) life.stunT = STAGGER;
        },
      };
      life.stunT = -STEADY;
      this.lives.set(mob,life);
      this.pose(life,0,0);
      this.targets.push(mob);
    });
  }
  /** Moves them all one frame. Hands back the swipes that landed in it. */
  step(ctx: PlayCtx, stunned?: ReadonlyMap<string, number>): Swipe[] {
    const swipes: Swipe[] = [];
    this.fieldAge += ctx.dt;
    for (const mob of [...this.targets]) {
      if (!mob.alive?.() || mob.root.parent !== ctx.scene) { this.remove(mob); continue; }
      if ((stunned?.get(mob.id) ?? 0) > 0) continue;
      const p = mob.root.position, dx = ctx.eye.x-p.x, dz = ctx.eye.z-p.z;
      const distance = Math.hypot(dx,dz), life = this.lives.get(mob);
      if (life) {
        life.stunT = Math.max(-STEADY,life.stunT-ctx.dt);
        if (life.stunT > 0) { this.pose(life,ctx.dt,0); continue; }
      }
      const fromX = p.x, fromZ = p.z, feet = p.y - (mob.name === "Phantom" ? 2 : 0);
      if (life) {
        life.swipeT = Math.max(0,life.swipeT-ctx.dt*2.5);
        life.swipeCd = Math.max(0,life.swipeCd-ctx.dt);
        if (ctx.dt > 0 && life.swipeCd <= 0 && distance <= REACH && Math.abs(this.yourFeet(ctx)-feet) <= LEVEL && this.clear(ctx,p.x,feet,p.z)) {
          life.swipeCd = SWIPE_EVERY; life.swipeT = 1;
          const right = new THREE.Vector3(1,0,0).applyQuaternion(ctx.camera.quaternion);
          const swipe: Swipe = { id: mob.id, name: mob.name ?? "", shake: SWIPE_SHAKE, side: dx*right.x+dz*right.z > 0 ? -1 : 1 };
          postFeel("player_hurt",1,swipe.side);
          swipes.push(swipe);
        }
      }
      if (life && (life.look -= ctx.dt) <= 0) { life.look = LOOK_EVERY; life.way = this.wayFrom(ctx,p.x,feet,p.z,distance); }
      const path = life?.way === "path" && this.field ? flowDir(this.field,p.x,p.z) : null;
      const waits = life?.way === "wait";
      mob.root.rotation.y = path ? Math.atan2(path[0],path[1]) : Math.atan2(dx,dz);
      const speed = !waits && (path || distance > STOP) ? (mob.name === "Spider" ? 1.4 : .75)*(life?.pace ?? 1) : 0;
      if (speed) {
        const k = ctx.dt*speed;
        p.x += (path ? path[0] : dx/distance)*k;
        p.z += (path ? path[1] : dz/distance)*k;
      }
      for (const other of this.targets) {
        if (other === mob || !other.alive?.()) continue;
        const ox = p.x-other.root.position.x, oz = p.z-other.root.position.z, gap = Math.hypot(ox,oz);
        if (gap >= APART) continue;
        // Right on top of each other: each steps off its own way.
        const away = gap > 1e-4 ? Math.atan2(ox,oz) : life?.phase ?? 0, push = Math.min(APART-gap,ctx.dt*1.2);
        p.x += Math.sin(away)*push;
        p.z += Math.cos(away)*push;
      }
      if (life) this.pose(life,ctx.dt,mob.name === "Phantom" ? 1 : speed);
      let ground = this.floor(ctx,p.x,p.z,feet);
      // A wall or pillar is walked along: climbing it would come out on top of the cave, or of J's house.
      if (this.barred(ctx,fromX,fromZ,feet,p.x,p.z,ground)) {
        const toX = p.x, toZ = p.z;
        let open = false;
        for (const [x,z] of [[toX,fromZ],[fromX,toZ],[fromX,fromZ]] as const) {
          p.x = x; p.z = z;
          ground = this.floor(ctx,x,z,feet);
          open = !this.barred(ctx,fromX,fromZ,feet,x,z,ground);
          if (open) break;
        }
        if (!open) ground = feet;
      }
      if (ground != null) p.y = ground + (mob.name === "Phantom" ? 2 : 0);
    }
    this.landed = [...this.landed,...swipes].slice(-8);
    return swipes;
  }
  /** Whether a step from one spot to another is into a wall: over one block up onto what J built, over three under a roof. */
  private barred(ctx: PlayCtx, fromX: number, fromZ: number, feet: number, x: number, z: number, ground: number): boolean {
    if (this.edited?.has(x,z) ? ground > feet+1.05 : ground > feet+3 && ctx.world.heightAt(fromX,fromZ) > feet+3) return true;
    // Two of his blocks meeting at a corner leave no gap to slip through.
    if (!this.edited?.any || Math.floor(x) === Math.floor(fromX) || Math.floor(z) === Math.floor(fromZ)) return false;
    return [[x,fromZ],[fromX,z]].every(([a,b]) => this.edited!.has(a!,b!) && this.floor(ctx,a!,b!,feet) > feet+1.05);
  }
  /** How far it can walk straight at you before a wall; Infinity when nothing is in the way. */
  private walledAt(ctx: PlayCtx, x: number, feet: number, z: number, distance: number): number {
    // Open ground J has not built on has nothing it would not climb.
    if (!this.edited?.any && !(ctx.world.heightAt(x,z) > feet+3)) return Infinity;
    const ux = (ctx.eye.x-x)/(distance || 1), uz = (ctx.eye.z-z)/(distance || 1);
    let atX = x, atZ = z, y = feet;
    for (let d = .25; d < Math.min(distance,SEARCH*1.5); d += .25) {
      const nx = x+ux*d, nz = z+uz*d, ground = this.floor(ctx,nx,nz,y);
      if (this.barred(ctx,atX,atZ,y,nx,nz,ground)) return d;
      atX = nx; atZ = nz; y = ground;
    }
    return Infinity;
  }
  /** Straight at you when it can; else the zombies' path search (zombies/flow.ts) says the way round, or that there is none. */
  private wayFrom(ctx: PlayCtx, x: number, feet: number, z: number, distance: number): Way {
    const wall = this.walledAt(ctx,x,feet,z,distance);
    if (wall === Infinity) return "straight";
    if (this.fieldAge >= LOOK_EVERY) {
      const level = this.yourFeet(ctx);
      this.field = buildFlow(ctx.eye.x,ctx.eye.z,SEARCH,(a,b) => this.edited?.has(a,b) ? this.floor(ctx,a,b,level) : floorOnWay(ctx.world,a,b,level));
      this.fieldAge = 0;
      this.searches++;
    }
    if (flowDir(this.field!,x,z)) return "path";
    if (wall <= WAIT_AT) return "wait";
    // Behind others that wait, it waits too: pushing on would only jostle them along the wall.
    for (const other of this.targets) {
      const o = other.root.position;
      if (this.lives.get(other)?.way === "wait" && Math.hypot(o.x-x,o.z-z) < APART+.35 && Math.hypot(o.x-x,o.z-z) > 1e-4) return "wait";
    }
    return "straight";
  }
  /** Nothing solid between its chest and you. */
  private clear(ctx: PlayCtx, x: number, feet: number, z: number) {
    return clearLine(this.solid ?? ((a,b,c) => ctx.world.solid(a,b,c)), { x, y: feet+1.2, z }, { x: ctx.eye.x, y: ctx.eye.y-.4, z: ctx.eye.z });
  }
  /** The floor a mob at `feet` stands on, J's own blocks counted. */
  private floor(ctx: PlayCtx, x: number, z: number, feet: number): number {
    if (!this.edited?.has(x,z)) return floorNear(ctx.world,x,z,feet);
    return this.edited.floor(x,z,feet,ctx.world.heightAt(x,z)) ?? feet;
  }
  /** Limbs in stride with its speed; the jaw hangs, lower once a round has knocked it loose (wounds.ts). */
  private pose(life: Life, dt: number, speed: number) {
    life.phase += dt*(speed ? 2+speed*5 : 1.2);
    const swing = Math.sin(life.phase)*(speed ? 1 : .12);
    for (const l of life.limbs) l.pivot.rotation[l.axis] = l.rest+l.swing*swing;
    if (life.swipeT > 0) {
      const out = Math.sin((1-life.swipeT)*Math.PI);
      for (const l of life.reach) l.pivot.rotation[l.axis] += out*(l.axis === "x" ? -.9 : Math.sign(l.pivot.position.x || 1)*.7);
    }
    const loose = Number(life.jaw?.userData.jawDrop) || 0;
    // A loose jaw opens by the head tipping back, or the chin would go into the chest.
    life.head.rotation.x = -loose-(life.stunT > 0 ? .35*life.stunT/STAGGER : 0);
    life.head.rotation.z = Math.sin(life.phase*.5)*.05;
    if (life.jaw) life.jaw.rotation.x = life.jawRest+Math.sin(life.phase*.7)*.02+loose;
  }
  private remove(mob: Creature) {
    this.targets.splice(this.targets.indexOf(mob),1);
    mob.root.removeFromParent();
    mob.root.traverse(o => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        for (const material of [o.material].flat()) material.dispose();
      }
    });
  }
  dispose() { this.landed = []; this.field = null; this.fieldAge = Infinity; for (const mob of [...this.targets]) this.remove(mob); }
}

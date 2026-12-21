import * as THREE from "three";
import type { Creature, PlayCtx } from "./kit";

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

function build(egg: Egg) {
  const root = new THREE.Group(), kind = egg.name;
  root.name = kind;
  const box = (name: string, x: number, y: number, z: number, w: number, h: number, d: number, colour: string = egg.shell) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshLambertMaterial({ color: colour }));
    mesh.name = name;
    mesh.castShadow = true;
    mesh.position.set(x,y,z);
    root.add(mesh);
    return mesh;
  };
  const fly = kind === "Phantom", spider = kind === "Spider", tall = kind === "Enderman";
  const face = fly || spider ? .42 : tall ? 2.54 : 1.58;
  const front = fly || spider ? .51 : 0;
  box("head",0,face,front,.46,.42,.44);
  box("torso",0,front ? .45 : face-.55,0,.43,front ? .28 : .7,front ? .85 : .26,front || tall ? egg.shell : egg.spots);
  for (const side of [-1,1]) {
    box("eye",side*.11,face+.04,front+.23,.1,.055,.035,egg.spots);
    if (fly) box("wing",side*.73,.52,0,1.1,.07,.45).rotation.z = side*.16;
    else if (spider) {
      for (let i=0; i<4; i++) box("leg",side*.53,.24,(i-1.5)*.25,.8,.095,.095).rotation.z = -side*.48;
    } else if (kind === "Creeper") {
      for (const z of [-.17,.17]) box("leg",side*.14,.31,z,.23,.62,.22);
    } else {
      const width = kind === "Skeleton" || tall ? .11 : .19;
      box("leg",side*.12,(face-.9)/2,0,width,face-.9,width);
      box("arm",side*.33,face-(tall ? .9 : .56),0,width,tall ? 1.32 : .7,width);
    }
  }
  if (kind === "Witch") {
    box("brim",0,1.8,0,.76,.07,.72);
    box("hat",0,2,0,.36,.36,.36);
  }
  return root;
}

export class NightPack {
  private serial = 0;
  readonly targets: Creature[] = [];
  spawn(ctx: PlayCtx, eggs: readonly Egg[]) {
    const forward = ctx.camera.getWorldDirection(new THREE.Vector3());
    const bearing = Math.atan2(forward.x, forward.z);
    eggs.forEach((egg,i) => {
      const root = build(egg);
      const yaw = bearing + (i-(eggs.length-1)/2)*.18;
      const x = ctx.eye.x + 8*Math.sin(yaw), z = ctx.eye.z + 8*Math.cos(yaw);
      root.position.set(x, (ctx.world.heightAt(x,z) ?? ctx.eye.y-1.62) + (egg.name === "Phantom" ? 2 : 0), z);
      root.rotation.y = yaw + Math.PI;
      ctx.scene.add(root);
      let hp = 20;
      this.targets.push({
        root, name: egg.name, id: "night_"+egg.name+"_"+(++this.serial),
        alive: () => hp > 0,
        hurt: (dir, by=1, hit) => {
          hp -= hit?.burst ? 100 : hit?.damage ?? by*4;
          root.position.x += dir[0]*.18;
          root.position.z += dir[1]*.18;
        },
      });
    });
  }
  step(ctx: PlayCtx, stunned?: ReadonlyMap<string, number>) {
    for (const mob of [...this.targets]) {
      if (!mob.alive?.() || mob.root.parent !== ctx.scene) { this.remove(mob); continue; }
      if ((stunned?.get(mob.id) ?? 0) > 0) continue;
      const p = mob.root.position, dx = ctx.eye.x-p.x, dz = ctx.eye.z-p.z;
      const distance = Math.hypot(dx,dz);
      mob.root.rotation.y = Math.atan2(dx,dz);
      if (distance > 1.6) {
        const k = ctx.dt * (mob.name === "Spider" ? 1.4 : .75)/distance;
        p.x += dx*k;
        p.z += dz*k;
      }
      const ground = ctx.world.heightAt(p.x,p.z);
      if (ground != null) p.y = ground + (mob.name === "Phantom" ? 2 : 0);
    }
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
  dispose() { for (const mob of [...this.targets]) this.remove(mob); }
}

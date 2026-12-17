import * as T from 'three';
import { energyAt, shotPattern } from '../../play/shotPattern';
import { Damage, MATERIALS, propagate, type Material } from '../../play/shred';
import { Debris } from '../../play/debris';

/**
 * Replaceable practice board. Each tile leaves the collision set as soon as it breaks.
 * 💥 BLAST96 (J: "i should be shredding whatever i shoot apart with the physics properly with my shotgun for sure, same with
 * explosions for everything"): the rings are materials (plaster, brick, steel, wood), every pellet lands on its own and its
 * damage adds up on the tile it hits, a broken tile throws pieces of its own material, a round through a hole goes on by,
 * and a blast spreads out tile by tile and falls off with distance (a steel ring that holds shields what is behind it).
 */
const BLAST_POWER = 26, TILE = 0.35, SPLASH = 0.45;
type Tile = T.Mesh & { userData: { i: number; j: number; material: Material } };

export class PracticeBoard {
  readonly root = new T.Group();
  private geo = new T.BoxGeometry(.098,.098,.12);
  /** A tile is a tenth of a block across: it takes about a third of what a block of its material does. */
  private ring = [MATERIALS.brick!, MATERIALS.plaster!, MATERIALS.wood!, MATERIALS.steel!].map(m => ({ ...m, hp: m.hp * TILE }));
  private colors = this.ring.map(m => new T.MeshStandardMaterial({color: m.colour, metalness: m.name === 'steel' ? .55 : 0, roughness: m.name === 'steel' ? .4 : .85}));
  private tiles: Tile[] = [];
  private at = new Map<string, Tile>();
  private damage = new Damage(2000);
  readonly debris = new Debris(700, 'board_debris');
  last = 0;
  /** What the shots so far did (tests and the panel read it). */
  stats = { pellets: 0, hits: 0, through: 0, broke: 0, chipped: 0, blasts: 0, energy: [] as number[] };
  get remaining(){ return this.tiles.length; }
  reset(){
    this.root.clear(); this.tiles=[]; this.at.clear(); this.damage.reset(); this.debris.reset(); this.last=0;
    this.stats = { pellets: 0, hits: 0, through: 0, broke: 0, chipped: 0, blasts: 0, energy: [] };
    for(let i=-12;i<=12;i++) for(let j=-10;j<=10;j++){
      const r=Math.hypot(i,j), ring=r<2?0:r<4?1:r<6?0:r<8?1:r<10?3:2;
      const m=new T.Mesh(this.geo,this.colors[ring]) as unknown as Tile;
      m.position.set(i/10,j/10,0); m.receiveShadow=true; m.name=`board_${this.ring[ring]!.name}`;
      m.userData={i,j,material:this.ring[ring]!};
      this.tiles.push(m); this.at.set(`${i},${j},0`,m); this.root.add(m);
    }
    this.root.add(this.debris.mesh);
  }
  /** The tile's material (by ring), or null where there is none now. */
  materialAt(i:number,j:number){ return this.at.get(`${i},${j},0`)?.userData.material ?? null; }
  private remove(m:Tile, push:T.Vector3, energy:number){
    const k=`${m.userData.i},${m.userData.j},0`;
    if(!this.at.has(k)) return;
    this.at.delete(k); this.damage.forget(k);
    const idx=this.tiles.indexOf(m); if(idx>=0) this.tiles.splice(idx,1);
    m.removeFromParent();
    const mat=m.userData.material, n=Math.max(2,Math.round(mat.shards*Math.min(1.6,.6+energy*.25)));
    this.debris.throw(m.position, push, mat, n, 1.1+mat.brittle);
    this.last++; this.stats.broke++;
  }
  /** One pellet's `energy` lands on tile `m`; the tiles round it take some (more for a brittle material). */
  private land(m:Tile, energy:number){
    const mat=m.userData.material, k=`${m.userData.i},${m.userData.j},0`;
    const h=this.damage.hit(k,mat,energy);
    const push=new T.Vector3((Math.random()-.5)*.8,.6+Math.random()*1.2,-(1+Math.random()*1.6)*Math.min(2,energy));
    if(h.broke){
      this.remove(m,push,energy);
      const splash=energy*SPLASH*mat.brittle;
      if(splash>.02) for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]] as const){
        const n=this.at.get(`${m.userData.i+di},${m.userData.j+dj},0`);
        if(n&&this.damage.hit(`${m.userData.i+di},${m.userData.j+dj},0`,n.userData.material,splash).broke) this.remove(n,push.clone().add(new T.Vector3(di*.6,dj*.6,0)),splash);
      }
    } else { this.debris.throw(m.position.clone().setZ(.07), push.multiplyScalar(.6), mat, 1+Math.round(mat.brittle*2), .8); this.stats.chipped++; }
  }
  /** A blast centred on the board at `local` (the board's own space). */
  private blastAt(local:T.Vector3, power=BLAST_POWER){
    const c:[number,number,number]=[local.x*10+.5,local.y*10+.5,.5];
    const res=propagate(c,power,(x,y)=>this.at.has(`${x},${y},0`),(x,y)=>this.at.get(`${x},${y},0`)?.userData.material.name ?? 'stone',this.damage,true);
    for(const r of res){
      if(!r.broke) continue;
      const m=this.at.get(`${r.at[0]},${r.at[1]},0`); if(!m) continue;
      const out=new T.Vector3(r.at[0]+.5-c[0],r.at[1]+.5-c[1],0).normalize().multiplyScalar(1.5+r.energy*.15);
      out.y+=.7+Math.random()*1.45; out.z=-(.5+Math.random()*2);
      this.remove(m,out,r.energy);
    }
    this.stats.blasts++;
    return res;
  }
  strike(eye:T.PerspectiveCamera,name:string,index:number,aim:number,blast=false){
    this.root.updateWorldMatrix(true,true);this.last=0;
    const ray=new T.Raycaster(), from=eye.getWorldPosition(new T.Vector3());
    if(blast){
      const v=new T.Vector3(0,0,-1).transformDirection(eye.matrixWorld);
      ray.set(from,v);
      const plane = new T.Plane(new T.Vector3(0,0,1),0).applyMatrix4(this.root.matrixWorld);
      const center = ray.ray.intersectPlane(plane,new T.Vector3());
      if(center)this.blastAt(this.root.worldToLocal(center));
      return;
    }
    for(const p of shotPattern(name,index,aim)){
      const v=new T.Vector3(p.x,p.y,-1).normalize().transformDirection(eye.matrixWorld);
      ray.set(from,v); this.stats.pellets++;
      /* only the tiles still there: a pellet through a hole goes on by */
      const hit=ray.intersectObjects(this.tiles,false)[0];
      if(!hit){ this.stats.through++; continue; }
      const e=energyAt(name,hit.distance); this.stats.hits++; this.stats.energy.push(Math.round(e*100)/100);
      if(this.stats.energy.length>60) this.stats.energy.shift();
      this.land(hit.object as Tile,e);
    }
  }
  step(dt:number){ return this.debris.step(dt,null,()=>-1.55); }
  dispose(){this.geo.dispose();for(const m of this.colors)m.dispose();this.debris.dispose();this.root.clear();this.tiles=[];this.at.clear();}
}

import * as THREE from "three";
import { loadHeld, type HeldModel } from "./item";

export const series = ["Regent", "Relay", "Dustfall"];
export const finishes = ["Steel", "Blued", "Charcoal", "Bronze", "Nickel"];
export const designs = series.flatMap(name => ["1","2","3"].map(n => name.toLowerCase()+"_"+n));
const known = [...designs,...designs.map(id=>id+"_v3")];
const file = /mag96_((?:regent|relay|dustfall)_[123](?:_v3)?)\.glb/i;
export const magnumId = (url:string) => url.match(file)?.[1]?.toLowerCase();
export const caption = (id: string) => {
  const index = designs.indexOf(id.replace(/_v3$/,""));
  return series[Math.floor(index/3)] + " " + "ABC"[index%3];
};
export type Assembly = { parts:Record<string,string>; finish:number };
export const stock: Assembly = {parts:{},finish:0};
const storageKey = (id:string) => id.endsWith("_v3") ? "polio.magnum.3."+id.slice(0,-3) : "polio.magnum.2."+id;
export function savedAssembly(id: string): Assembly {
  try {
    const a = JSON.parse(localStorage.getItem(storageKey(id)) ?? "null");
    if (a && a.parts !== null && typeof a.parts === "object" && !Array.isArray(a.parts) && Object.values(a.parts).every(v=>known.includes(String(v))) && Number.isInteger(a.finish) && finishes[a.finish]) return a;
  } catch { /* storage off */ }
  return stock;
}
export function storeAssembly(id:string, value:Assembly) {
  try { localStorage.setItem(storageKey(id),JSON.stringify(value)); } catch { /* keep this session */ }
}

/** Load once per donor. Resolve the entire change before touching the three visible copies. */
export async function prepare(base:HeldModel, selection:Assembly) {
  const id=magnumId(base.url);
  if (!id) throw Error("Missing base design");
  const models = new Map([[id,base]]);
  await Promise.all([...new Set(Object.values(selection.parts))].map(async donor=>{
    if (id!==donor && known.includes(donor)) models.set(donor,await loadHeld(base.url.replace(file,"mag96_"+donor+".glb"),"gun"));
  }));
  const barrel = models.get(selection.parts.Barrel ?? id) ?? base;
  const end = Number(barrel.scene.getObjectByName("g_barrel")?.userData.end);
  const pieces=new Map<string,THREE.Mesh>();
  for(const model of models.values())model.scene.traverse(n=>{
    if(n instanceof THREE.Mesh && n.userData.slot && (selection.parts[n.userData.slot] ?? id)===magnumId(model.url)) pieces.set(n.name,n);
  });
  if(pieces.size!==11||!Number.isFinite(end)) throw Error("Incomplete donor");
  return {pieces,end};
}

export function applyAssembly(root: THREE.Object3D, source: Awaited<ReturnType<typeof prepare>>, finish:number, materials:Map<THREE.Material,THREE.MeshStandardMaterial>) {
  for (const [name,piece] of source.pieces) {
    const mesh=root.getObjectByName(name);
    if (!(mesh instanceof THREE.Mesh)) continue;
    mesh.geometry=piece.geometry;
    mesh.position.copy(piece.position);
    mesh.userData={...piece.userData};
    if (name==="g_sight_front"||name==="g_crown") mesh.position.x+=(source.end-Number(piece.userData.end))*.00203;
    const raw=piece.material as THREE.MeshStandardMaterial;
    if (!finish || name==="g_grip" || name==="g_sight_front") { mesh.material=raw; continue; }
    let coat=materials.get(raw);
    /* the caller keeps this map between calls: a coat of another finish is replaced, never worn */
    if(!coat||coat.userData.magnumFinish!==finish){
      coat?.dispose();
      coat=raw.clone();
      coat.userData.magnumFinish=finish;
      coat.color.setHex([0xffffff,0x7195be,0x737477,0xf7ba7a,0xffffff][finish]??0xffffff);
      coat.roughness=finish === 2 ? .68 : finish === 4 ? .23 : .38;
      if(finish===4)coat.color.multiplyScalar(1.65);
      materials.set(raw,coat);
    }
    mesh.material=coat;
  }
}

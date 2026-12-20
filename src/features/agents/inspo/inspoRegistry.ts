export type Inspiration={id:string;title:string;category:string;source:string;notes:string;thumbnail?:string;aliases?:string[]};
const seeds=[
 ["Iron Man Mark III","Armor","Marvel · Iron Man","Broad red shoulders, circular reactor, tapered gold faceplate","ironmanmk3","ironmanmark3","markiii","ironmanmkiii"],
 ["Iron Man Mark VII","Armor","Marvel · The Avengers","Layered shoulder pods and a wide chest around a round reactor","ironmanmk7","ironmanmark7","markvii","ironmanmkvii"],
 ["Doctor Doom Mask","Mask","Marvel · Fantastic Four","Deep eye slits, squared jaw and vertical grille","drdoommask","doommask"],
 ["Doctor Doom Suit","Armor","Marvel · Fantastic Four","Heavy shoulder plates under a long green hood and cape","drdoomsuit","doomsuit","doctordoom"],
 ["Infinity Gauntlet","Prop","Marvel · Infinity War","Oversized cuff with six distinct stone settings"],
 ["Wunderwaffe DG-2","Prop","Call of Duty · Zombies","Long silhouette, exposed coils and a glowing tube cluster","wunderwaffe"],
 ["Ray Gun Mk II","Prop","Call of Duty · Zombies","Chunky rear housing and bright parallel barrel details","raygunmk2","raygunmarkii","raygunmark2"],
 ["Dark Lantern","Prop","Lantern concept","Dark frame around a bright central emblem"],
 ["Lantern Rings","Accessory","DC · Green Lantern","Raised round crest on a thick band","lanternring"],
 ["1911","Sidearm","M1911","Long flat slide and angled grip","m1911"],
 ["Desert Eagle .50 AE","Sidearm","Desert Eagle","Tall slide with a broad angular muzzle","deserteagle"],
 ["Thompson M1928","Long gun","Thompson","Wood stock, deep receiver and prominent drum","thompson"],
 ["AK-74u","Long gun","AKS-74U","Short fore-end, curved magazine and skeletal stock","aks74u"],
 ["SPAS-12","Long gun","Franchi","Long perforated shroud over a broad pump grip"],
 ["Godzilla","Creature","Toho · Godzilla","Heavy hips, tapering tail and jagged dorsal plates"],
 ["Mammoth","Creature","Woolly mammoth","High shoulder hump, small ears and sweeping tusks"]
];
const key=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
export const inspirations:Inspiration[]=seeds.map(([title="",category="",source="",notes="",...aliases])=>({
  id:key(title),title,category,source,aliases,notes:notes+". "+(["Long gun","Sidearm","Prop"].includes(category)?"Aim for 320–480 chunky blocks.":"Block count open. Prioritize silhouette.")
}));
const storage="polio.inspo.overrides.v1";
function overrides(){try{return JSON.parse(localStorage.getItem(storage)??"{}")??{}}catch{return {}}}
export function mergeInspo(...sources:unknown[]){
  const map=new Map(inspirations.map(i=>[i.id,i]));
  for(const source of sources){
    if(!source||typeof source!=="object")continue;
    const list=(source as {items?:unknown;models?:unknown}).items??(source as {models?:unknown}).models??source;
    for(const [name,value] of Object.entries(list as object)){
      if(!value||typeof value!=="object")continue;
      const row=value as Record<string,unknown>;
      const id=key(String(row.id??row.modelId??(Array.isArray(list)?row.title??"":name)));
      if(!id)continue;
      const old=map.get(id)??[...map.values()].find(i=>i.aliases?.includes(id));
      const field=(k:string,fallback:string)=>typeof row[k]==="string"?String(row[k]):fallback;
      map.set(old?.id??id,{id:old?.id??id,title:field("title",old?.title??id),category:field("category",old?.category??"Model"),source:field("source",old?.source??""),notes:field("notes",old?.notes??""),thumbnail:field("thumbnail",old?.thumbnail??""),aliases:Array.isArray(row.aliases)?row.aliases.filter(x=>typeof x==="string").map(key):old?.aliases});
    }
  }
  return [...map.values()];
}
export function matchInspo(modelId:string,registry=inspirations){
  const query=key(modelId);
  let best:Inspiration|undefined, length=0;
  for(const item of registry)for(const alias of [item.id,key(item.title),...(item.aliases??[])]){
    if(alias.length>length&&query.includes(alias)){best=item;length=alias.length}
  }
  return best;
}
let manifest:unknown, local:Record<string,Inspiration>|undefined, cache:Inspiration[]|undefined;
const listeners=new Set<()=>void>();
export function subscribeInspo(fn:()=>void){listeners.add(fn);return ()=>{listeners.delete(fn)}}
export function registry(){return cache??=mergeInspo(manifest,local??overrides())}
export function setManifest(value:unknown){manifest=value;cache=undefined;listeners.forEach(fn=>fn())}
export function saveInspo(item:Inspiration){
  local={...(local??overrides()),[item.id]:item};
  try{localStorage.setItem(storage,JSON.stringify(local))}catch{/* session only */}
  setManifest(manifest);
}

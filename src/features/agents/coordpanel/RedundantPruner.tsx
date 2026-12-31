"use client";
import * as React from "react";
import { Button } from "@/core/ui";
import { HELPER_ORIGIN } from "../context";

const capKey="polio.cpanel.maxAstraLanes.v1", zoomKey="polio.layout.zoom.v1", pruneKey="polio.layout.pruned.v1";
function read(key:string){
  try { return JSON.parse(localStorage.getItem(key) ?? "null"); } catch { return null; }
}
function save(key:string,value:unknown){
  try { localStorage.setItem(key,JSON.stringify(value)); } catch { /* private browsing */ }
}
const clamp=(n:number,min:number,max:number,fallback:number)=>Number.isFinite(n)?Math.max(min,Math.min(max,Math.round(n))):fallback;
export const readMaxAstraLanes=()=>clamp(read(capKey),1,4,4);
export function setMaxAstraLanes(n:number){
  const value=clamp(n,1,4,4);
  save(capKey,value);
  if(typeof window!=="undefined"){
    window.dispatchEvent?.(new Event(capKey));
    if(typeof fetch==="function")void fetch(HELPER_ORIGIN+"/lanes/settings",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({maxParallelAstraLanes:value})}).catch(()=>{});
  }
  return value;
}
export const LaneSwitch=React.memo(function LaneSwitch(){
  const [max,set]=React.useState(4);
  React.useEffect(()=>{
    const sync=()=>set(readMaxAstraLanes());
    sync();
    window.addEventListener(capKey,sync);
    window.addEventListener("storage",sync);
    return ()=>{window.removeEventListener(capKey,sync);window.removeEventListener("storage",sync)};
  },[]);
  return <span data-astra-lanes="" className="inline-flex items-center gap-1 text-plain">Lanes: {[1,2,3,4].map(n=>
    <Button key={n} size="xs" variant={n===max?"primary":"ghost"} aria-pressed={n===max} onClick={()=>set(setMaxAstraLanes(n))}>{n}</Button>)}</span>;
});

export const clampZoom=(n:number)=>clamp(n,70,130,100);
type Entry={key?:string;title?:string};
const keyOf=(e:Entry)=>(e.key?.trim()||e.title||"").trim().toLowerCase().replace(/\s+/g," ");
export function findRedundantPanels<T extends Entry>(entries:T[]){
  const seen=new Set<string>();
  return entries.filter(e=>{
    const key=keyOf(e);
    if(!key)return false;
    if(seen.has(key))return true;
    seen.add(key);
    return false;
  });
}
const panels="[data-allinone-box],[data-gun-panel],[data-floating-panel],[data-float-panel],[data-own-board]";
export function RedundantPruner(){
  const [keys,setKeys]=React.useState<string[]>([]);
  const [duplicates,setDuplicates]=React.useState<string[]>([]);
  React.useEffect(()=>{
    const saved=read(pruneKey);
    if(Array.isArray(saved))setKeys(saved.filter(k=>typeof k==="string"));
  },[]);
  React.useEffect(()=>{
    const hidden=new Set<HTMLElement>();
    function scan(){
      const entries=Array.from(document.querySelectorAll<HTMLElement>(panels)).map(el=>{
        const d=el.dataset;
        const title=el.getAttribute("aria-label")||el.querySelector("header,h1,h2,h3,[data-panel-title]")?.textContent||"";
        return {el,key:d.allinoneBox?"box:"+d.allinoneBox:d.gunPanel?"gun:"+d.gunPanel:"",title};
      }).filter(({el})=>!el.querySelector("canvas")&&!el.parentElement?.closest("[data-pruned]"));
      const extra=findRedundantPanels(entries);
      const next=new Set(extra.filter(e=>keys.includes(keyOf(e))).map(e=>e.el));
      for(const el of hidden)if(!next.has(el)){el.removeAttribute("data-pruned");hidden.delete(el)}
      for(const el of next){el.dataset.pruned="";hidden.add(el)}
      const pending=extra.filter(e=>!next.has(e.el)).map(keyOf);
      setDuplicates(old=>JSON.stringify(old)===JSON.stringify(pending)?old:pending);
    }
    scan();
    let timer=0;
    const observer=new MutationObserver(records=>{
      if(timer)return;
      const relevant=records.some(r=>{
        if(r.target.parentElement?.closest("header,h1,h2,h3,[data-panel-title]"))return true;
        return [...r.addedNodes,...r.removedNodes].some(n=>n instanceof window.HTMLElement && (n.matches(panels)||n.querySelector(panels)));
      });
      if(relevant)timer=window.setTimeout(()=>{timer=0;scan()},250);
    });
    observer.observe(document.body,{childList:true,subtree:true});
    return ()=>{observer.disconnect();clearTimeout(timer);hidden.forEach(el=>el.removeAttribute("data-pruned"))};
  },[keys]);
  function apply(next:string[]){save(pruneKey,next);setKeys(next)}
  return <><style>{"[data-pruned]{display:none!important}"}</style>
    {!!duplicates.length&&<Button size="xs" title={duplicates.join(", ")} onClick={()=>apply([...new Set([...keys,...duplicates])])}>Prune {duplicates.length} duplicates</Button>}
    {!!keys.length&&<Button size="xs" onClick={()=>apply([])}>Restore panels</Button>}</>;
}
const labels={top:"C-Panel Top",body:"C-Panel Body",bar:"Top Bar",hud:"Workspace HUD"};
type Zoom=Record<keyof typeof labels,number>;
/** The three panes J sizes on their own; the C-Panel's top and body move together here. */
export const ZOOM_PANES=[
  {id:"cpanel",name:"C-Panel",keys:["top","body"]},
  {id:"bar",name:"Top Bar",keys:["bar"]},
  {id:"workspace",name:"Workspace tools",keys:["hud"]},
] as const satisfies readonly {id:string;name:string;keys:readonly (keyof Zoom)[]}[];
export function useZoom(){
  const [zoom,set]=React.useState<Zoom>({top:100,body:100,bar:100,hud:100});
  React.useEffect(()=>{
    const sync=()=>{const z=read(zoomKey);
    set({top:clampZoom(z?.top),body:clampZoom(z?.body),bar:clampZoom(z?.bar),hud:clampZoom(z?.hud)});};
    sync();window.addEventListener(zoomKey,sync);
    return ()=>window.removeEventListener(zoomKey,sync);
  },[]);
  const change=(keys:readonly (keyof Zoom)[],value:number)=>{
    const next={...zoom};
    for(const k of keys)next[k]=clampZoom(value);
    set(next);save(zoomKey,next);window.dispatchEvent(new Event(zoomKey));
  };
  return [zoom,change] as const;
}
export function LayoutStyles(){
  const [zoom]=useZoom();
  return <style>{":root{--cp-top:"+zoom.top/100+";--cp-body:"+zoom.body/100+";--cp-hud:"+zoom.hud/100+"}"+layoutCSS+barCSS(zoom.bar/100)}</style>;
}
/* The bar's height is a length the whole page is laid out by, so that grows with it and nothing slides under the bar. */
const barCSS=(z:number)=>z===1?"":"\n:root{--topbar-h:"+44*z+"px}\n[data-app-topbar]{zoom:"+z+";height:44px}";
const layoutCSS=[
  "[data-cp-top],[data-agents-docked] [data-manager-head]:not(:has(canvas)){zoom:var(--cp-top)}",
  "[data-allinone-box]:not(:has(canvas)),[data-manager-column-body][data-fifth]:not(:has(canvas,[data-cp-top])){zoom:var(--cp-body)}",
  ":is([data-workspace-hud],[data-gun-hud],[data-gun-panel],[data-held-tools],[data-bench-hud],[data-zombies-hud],[data-model-board-foot],[data-model-bar],[data-anvil-bar],[data-left-physics-rail]):not(:has(canvas)):not(canvas){zoom:var(--cp-hud)}",
  "[data-model-bar] [data-held-tools],[data-gun-hud] [data-gun-panel]{zoom:1}"
].join("\n");
export const LayoutControls=React.memo(function LayoutControls(){
  const [zoom,change]=useZoom();
  return <>
    <details data-layout-zoom="" className="text-plain">
      <summary className="cursor-pointer text-accent">Layout &amp; Zoom</summary>
      {(Object.keys(labels) as (keyof typeof labels)[]).map(k=><label key={k} className="flex items-center justify-between gap-2 py-1">{labels[k]} {zoom[k]}%
        <input type="range" min={70} max={130} value={zoom[k]} onChange={e=>change([k],e.target.valueAsNumber)}/></label>)}
    </details><RedundantPruner/>
  </>;
});

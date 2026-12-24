"use client";
import * as React from "react";
import {createPortal} from "react-dom";
import {Button} from "@/core/ui";
import {HELPER_ORIGIN} from "../context";
import {inspirations,registry,subscribeInspo,setManifest,matchInspo,saveInspo,type Inspiration} from "./inspoRegistry";

let loading=false;
function load(){
  if(loading)return;
  loading=true;
  void fetch(HELPER_ORIGIN+"/lanes/file/inspiration-manifest.json",{signal:AbortSignal.timeout(8_000)}).then(r=>r.ok?r.json():null).then(data=>{
    if(data)setManifest(data);else loading=false;
  }).catch(()=>{loading=false});
}
export function Reference({item}:{item:Inspiration}){
  const [draft,edit]=React.useState<Inspiration|null>(null);
  const [confirmed,confirm]=React.useState(false);
  return <div className="space-y-2 p-3 text-large">
    {item.thumbnail&&<img key={item.thumbnail} src={item.thumbnail} referrerPolicy="no-referrer" alt="" className="max-h-28 w-full rounded object-contain" onError={e=>e.currentTarget.hidden=true}/>}
    <span className="rounded bg-accent-soft px-1 text-accent">{item.category}</span>
    <h3 className="text-base font-semibold">{item.title}</h3>
    <p className="text-fg-muted">{item.source}</p><p>{item.notes}</p>
    {draft?<form className="space-y-1" onSubmit={e=>{e.preventDefault();saveInspo(draft);edit(null);confirm(true)}}>
      {(["title","category","source","notes","thumbnail"] as const).map(k=><label className="block capitalize" key={k}>{k}
        <input className="block w-full rounded border border-border bg-panel p-1" required={k==="title"} value={draft[k]??""} onChange={e=>edit({...draft,[k]:e.target.value})}/>
      </label>)}
      <Button size="xs" type="submit">Save</Button><Button type="button" size="xs" onClick={()=>edit(null)}>Cancel</Button>
    </form>:<><Button size="xs" onClick={()=>edit(item)}>Wrong Ref? Swap / Edit Inspo</Button>
      <Button size="xs" variant="ghost" onClick={()=>{saveInspo(item);confirm(true)}}>{confirmed?"Confirmed":"Confirm"}</Button></>}
  </div>;
}
export function InspoWikiCard({modelId,children}:{modelId:string;children?:React.ReactNode}){
  const items=React.useSyncExternalStore(subscribeInspo,registry,()=>inspirations);
  const item=matchInspo(modelId,items);
  const [box,set]=React.useState<DOMRect|null>(null);
  const timer=React.useRef(0);
  React.useEffect(()=>{load();return ()=>clearTimeout(timer.current)},[]);
  if(!item)return <>{children}</>;
  function show(e:React.SyntheticEvent<HTMLElement>){
    load();
    clearTimeout(timer.current);
    if(e.currentTarget.contains(e.target as Node))set(e.currentTarget.getBoundingClientRect());
  }
  return <span data-inspo={item.id} tabIndex={0} onPointerEnter={show} onFocus={show} onClick={show}
    onPointerLeave={()=>{clearTimeout(timer.current);timer.current=window.setTimeout(()=>set(null),300)}}
    onKeyDown={e=>{if(e.key==="Escape")set(null)}}>
    {children??item.title}
    {box&&createPortal(<aside role="dialog" aria-label="Inspiration" data-markup-pass=""
      onPointerEnter={()=>clearTimeout(timer.current)} onPointerLeave={e=>{if(!e.currentTarget.contains(document.activeElement))set(null)}}
      onBlur={e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))set(null)}}
      onClick={e=>e.stopPropagation()} onPointerDown={e=>e.stopPropagation()}
      className="pointer-events-auto fixed z-[160] max-h-[48vh] w-72 max-w-[95vw] overflow-auto rounded-xl border border-border bg-panel text-fg shadow-xl"
      style={{left:Math.max(4,Math.min(box.left,window.innerWidth-300)),...(box.bottom<window.innerHeight/2?{top:box.bottom+4}:{bottom:window.innerHeight-box.top+4})}}>
      <Button size="xs" className="float-right" aria-label="Close reference" onClick={()=>set(null)}>×</Button>
      <Reference key={item.id} item={item}/>
    </aside>,document.body)}
  </span>;
}

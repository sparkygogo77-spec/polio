"use client";
import * as React from "react";
import { codeOf, type QueueChat } from "./queue";
import { saveSmall } from "@/core/keepSmall";

type Choice={hidden?:boolean;note?:string;avoid?:string};
type Choices=Record<string,Choice>;
const key="astra.start.choices.v1";
const subscribers=new Set<()=>void>();
const empty:Choices={};
let choices:Choices|undefined;
const current=():Choices=>{
  if(!choices){
    try { const saved=JSON.parse(localStorage.getItem(key)||"{}"); choices=saved&&typeof saved==="object"?saved:{}; }
    catch { choices=empty; }
  }
  return choices??empty;
};
const subscribe=(fn:()=>void)=>{subscribers.add(fn);return ()=>{subscribers.delete(fn)}};
export const useChoices=()=>React.useSyncExternalStore(subscribe,current,()=>empty);
const id=(x:QueueChat)=>x.id+"-"+(x.cardNo??x.begun??x.sentAt??"");
export const removed=(x:QueueChat,all:Choices)=>!!all[id(x)]?.hidden;
const save=(x:QueueChat,patch:Choice)=>{
  const k=id(x);
  choices={...current(),[k]:{...current()[k],...patch}};
  saveSmall(key,JSON.stringify(choices));subscribers.forEach(fn=>fn());
};
export function guidance(run:readonly QueueChat[]){
  return run.flatMap(x=>{
    const choice=current()[id(x)], note=choice?.note?.trim(), avoid=choice?.avoid?.trim();
    return note||avoid?[codeOf(x)+" · "+[note,avoid&&"Leave out "+avoid].filter(Boolean).join(" · ")]:[];
  }).join("\n");
}
export function guidedLink(link:string,run:readonly QueueChat[]){
  const extra=guidance(run);
  if(!extra)return link;
  const u=new URL(link);
  u.searchParams.set("q",(u.searchParams.get("q")??"")+"\n"+extra);
  return u.toString().replaceAll("+","%20");
}
export function QueueChoice({x}:{x:QueueChat}){
  const data=useChoices()[id(x)]??{};
  const code=codeOf(x);
  return <div data-card-choice={code} style={{display:"flex",alignItems:"flex-start",gap:6,fontSize:12,padding:"0 6px 5px",color:"#cedaeb"}}>
    <details style={{flex:1,minWidth:0}}>
      <summary style={{cursor:"pointer",color:"#b8deef"}}>{data.note||data.avoid?"Edit instructions":"Add instructions"}</summary>
      {(["note","avoid"] as const).map(k=><label key={k} style={{display:"block",marginTop:4}}>{k==="note"?"Include":"Leave out"}
        <textarea data-card-input={k} value={data[k]??""} rows={2} maxLength={400} onKeyDown={e=>e.stopPropagation()} onChange={e=>save(x,{[k]:e.target.value})} style={{width:"100%",display:"block",padding:6,borderRadius:7,background:"#172942",color:"white",border:"1px solid #3c536a",resize:"vertical"}}/>
      </label>)}
    </details>
    <button type="button" data-card-remove={code} onClick={()=>save(x,{hidden:!data.hidden})} style={{background:"none",border:0,color:data.hidden?"#8cffd9":"#ffb1ad",cursor:"pointer"}}>{data.hidden?"Restore":"Remove"}</button>
  </div>;
}

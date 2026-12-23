"use client";
import * as React from "react";
import { scrub } from "../privacy";
import { teamSummary, workersOf, type WorkerEvent } from "./workerReports";

export function WorkerList({events,priv,now,onGuide}:{
  events:WorkerEvent[];priv:boolean;now:number;onGuide:(id:string)=>void;
}) {
 const rows=workersOf(events,now);
 if(!rows.length)return null;
 const stats=teamSummary(rows);
 return <section data-worker-list="" style={{gridColumn:"1 / -1",minWidth:0}}>
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:5,marginBottom:6}}>
   <strong>Agents · {rows.length}</strong>
   <small role="status" style={{color:"#a9c9e0"}}>{stats.title} · C96</small>
  </div>
  {rows.map(r=>{
    const color=r.busy?"#ffcf84":r.status==="Done"?"#83e3c3":r.status==="Blocked"||r.status==="Failed"?"#ffa2a7":"#bcc8d8";
    return <details key={r.id} data-worker={r.id} style={{borderLeft:"3px solid "+color,background:"#192a40",borderRadius:6,marginBottom:5,overflowWrap:"anywhere"}}>
     <summary style={{cursor:"pointer",listStylePosition:"outside",marginLeft:20,padding:"6px 9px 6px 0"}}>
      <span style={{display:"flex",justifyContent:"space-between",gap:6}}>
       <span style={{minWidth:0}}>
        <strong style={{color:"#eef6ff"}}>{r.id}</strong>
        <span style={{marginLeft:6,fontSize:11,color:"#bbccde"}}>{priv?(/opus/i.test(r.model)?"Opus worker":/claude/i.test(r.model)?"Claude worker":/neon/i.test(r.model)?"Neon coordinator":"Codex worker"):r.model}</span>
       </span>
       <span style={{flex:"none",color,fontWeight:650}}>{r.busy?"● ":r.status==="Done"?"✓ ":""}{r.status}</span>
      </span>
      <span style={{display:"block",color:"#d0e1ef"}}>{scrub(priv,r.task)}</span>
     </summary>
     <div style={{padding:"0 10px 10px 19px"}}>
      <button type="button" data-worker-guide={r.id} onClick={()=>onGuide(r.id)}>Guide through Astra</button>
      {r.logs.map((e,i)=><article key={e.index} style={{paddingTop:8}}>
        <small style={{color:"#aec5da"}}>{e.lane} · {e.state} · <time dateTime={e.at}>{new Date(e.at).toLocaleString()}</time></small>
        {i>0&&<b style={{display:"block"}}>{scrub(priv,e.task)}</b>}
        <div style={{whiteSpace:"pre-wrap",lineHeight:1.5}}>{scrub(priv,e.detail).split(/\*\*([^*\n]+)\*\*/g).map((s,k)=>k%2?<strong key={k}>{s}</strong>:s)}</div>
      </article>)}
     </div>
    </details>;
  })}
  <strong style={{display:"block",marginTop:12}}>Work areas</strong>
 </section>;
}

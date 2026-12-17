"use client";
import * as React from "react";
import { useLive, usePrivate } from "../feed";
import { scrub } from "../privacy";
import { useTokenStore } from "../graph/useTokens";
import { nowOf, type LiveChat } from "../replies/coordLive";
import { useAnswers } from "../replies/NoteTicks";
import { loadSentNotes, useSentNotes } from "../coordpanel/sentNotes";
import { saveSmall } from "@/core/keepSmall";

const key = "polio.group.style.v1";
type Style = {color:string;size:number};
const defaults = (name:string):Style => ({
  size:16, color:name==="Neon"?"#70baff":name.startsWith("Astra")?"#c6acff":name==="You"?"#7ae9c2":
    ["#ffcd89","#ff9ebb","#7edce6","#ddbcff","#a7db86"][[...name].reduce((n,c)=>n+c.charCodeAt(0),0)%5]!
});
export const astraName = (name?:string) => name?.match(/Astra A\d+/i)?.[0] ?? "Astra A1";

export function GroupChat(){
 const feed=useLive(s=>s.lanes.feed);
 const priv=usePrivate(s=>s.on);
 const answers=useAnswers();
 const tokens=useTokenStore(s=>s.byId);
 const sent=useSentNotes(s=>s.list);
 const [now,tick]=React.useState(Date.now);
 const [styles,setStyles]=React.useState<Record<string,Style>>({});
 const [limit,more]=React.useState(25);
 const [filter,choose]=React.useState("");
 React.useEffect(()=>{
   loadSentNotes();
   try {const data=JSON.parse(localStorage.getItem(key)??"{}");if(data&&typeof data==="object")setStyles(data)}catch{}
   const id=setInterval(()=>tick(Date.now()),5000);return ()=>clearInterval(id);
 },[]);
 const chats=feed?.coordinators.flatMap(c=>c.chats).filter(c=>!c.archived&&!c.hidden)??[];
 const coord=chats.find(c=>c.code==="C96");
 const name=astraName(coord?.name);
 const active=chats.flatMap(c=>{
   const live=nowOf(tokens[c.id] as LiveChat|undefined,now);
   const own=c===coord;
   const last=own?c.history.at(-1):null;
   const recent=last && now-Date.parse(last.at)<15*60000 && /\| (Working|Test) \|/.test(last.text);
   if(!live?.busy&&!own)return [];
   return [{id:c.id,name:own?name:c.code||c.name,icon:c.emoji||"●",model:c.model,
     busy:!!live?.busy||!!recent,detail:live?.doing||last?.text.replace(/^\[Work\] /,"")||"Last checkpoint unavailable"}];
 });
 const rows=[
  ...sent.map(n=>({id:n.id,at:n.at,who:"You",text:n.text,meta:n.to?.label||"Sent"})),
  ...(answers??[]).map(a=>{
   const who=/^Astra\b/i.test(a.words)?astraName(a.words):/^Neon\b/i.test(a.words)||/\bneon\b/i.test(a.chats[0]??"")?"Neon":a.chats[0]||"Coordinator";
   return {id:"#"+a.n,at:a.at,who,text:a.words.replace(/^Astra(?: A\d+)? · /i,""),meta:"#"+a.n+(a.done?" · Done":" · Open")};
  })
 ].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 const speakers=Array.from(new Set([name,"Neon","You",...active.map(a=>a.name),...rows.map(r=>r.who)]));
 const [person,pick]=React.useState(name);
 const style=(who:string)=>styles[who]??defaults(who);
 const edit=(patch:Partial<Style>)=>{
   const next={...styles,[person]:{...style(person),...patch}};
   setStyles(next);saveSmall(key,JSON.stringify(next));
 };
 const tag=(who:string,icon:string)=><b style={{color:style(who).color,overflowWrap:"anywhere"}}><span aria-hidden style={{fontSize:style(who).size}}>{icon}</span> {scrub(priv,who)}</b>;
 const shown=rows.filter(r=>!filter||r.who===filter);
 return <section data-astra-group="" style={{font:"12px/1.45 system-ui",padding:8,background:"#101725",color:"#e6eefc",borderRadius:8}}>
  <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
    <strong>Active · {active.filter(a=>a.busy).length}</strong>
    <select aria-label="Chat pane" style={{background:"#1d2d43",maxWidth:"55%"}} value={filter} onChange={e=>{choose(e.target.value);more(25)}}>
      <option value="">All in one</option>{speakers.map(s=><option value={s} key={s}>{scrub(priv,s)}</option>)}
    </select>
    <details><summary style={{cursor:"pointer"}}>Appearance</summary>
      <select aria-label="Choose speaker" style={{background:"#1d2d43",maxWidth:"100%"}} value={person} onChange={e=>pick(e.target.value)}>{speakers.map(s=><option value={s} key={s}>{scrub(priv,s)}</option>)}</select>
      <label> Color <input type="color" value={style(person).color} onChange={e=>edit({color:e.target.value})}/></label>
      <label> Icon <input type="range" min={12} max={30} value={style(person).size} onChange={e=>edit({size:Number(e.target.value)})}/></label>
    </details>
  </div>
  {active.map(a=><details key={a.id} data-chat-active={a.busy?"yes":"no"} open style={{borderLeft:"2px solid "+style(a.name).color,paddingLeft:7,margin:"6px 0"}}>
   <summary style={{cursor:"pointer"}}>{tag(a.name,a.icon)} · {a.busy?"Active":"Last update"} · {scrub(priv,a.model)}</summary>
   <div style={{overflowWrap:"anywhere",color:"#bed0eb"}}>{scrub(priv,a.detail)}</div>
  </details>)}
  <div style={{maxHeight:"33vh",overflowY:"auto",overscrollBehavior:"contain"}}>
   {shown.slice(0,limit).map(r=><details key={r.id} data-speaker={priv?"":r.who} open style={{margin:"6px 0",marginLeft:r.who==="You"?"8%":0,marginRight:r.who==="You"?0:"8%",padding:"5px 8px",background:"#1b2739",borderRadius:8}}>
     <summary style={{cursor:"pointer"}}>{tag(r.who,r.who==="You"?"●":r.who==="Neon"?"◆":"✦")} <small style={{color:"#bfcce1"}}>{scrub(priv,r.meta)} · {new Date(r.at).toLocaleString()}</small></summary>
     <div style={{overflowWrap:"anywhere",whiteSpace:"pre-wrap",color:r.who==="Neon"?style(r.who).color:undefined}}>{scrub(priv,r.text)}</div>
   </details>)}
   {shown.length>limit&&<button type="button" onClick={()=>more(limit+25)}>Older messages</button>}
   {!shown.length&&<p>{answers?"No messages yet":"Checking the Helper…"}</p>}
  </div>
 </section>;
}

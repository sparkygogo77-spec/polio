"use client";

import * as React from "react";
import { HELPER_ORIGIN } from "../context";
import { boardShown, useLive, usePrivate } from "../feed";
import { ITEMS } from "../../play/hotbar";
import { modelTake } from "../shownOption";
import { useAnswers } from "../replies/NoteTicks";
import { teamSummary,workerEvents,workersOf } from "./workerReports";
import { GroupChat, astraName } from "./GroupChat";
import { keepSentNotes } from "../coordpanel/sentNotes";
import { scrub } from "../privacy";

const lanes = [
  ["PANEL96", "Panel", "#c5adff"],
  ["CITY96", "City", "#75d9ff"],
  ["ONEVIEW", "Editor", "#70e6ba"],
  ["ARMORY96", "Models", "#ffcb77"],
  ["MOTION96", "Motion", "#ff9fd6"],
] as const;
const marks: Record<string,string> = { Working:"▶", Test:"◈", Open:"!", Ready:"✓" };

export function laneUpdates(history: readonly {at:string; text:string; public?:boolean}[]) {
  const found = new Map<string,{at:string; status:string; detail:string}>();
  for (const entry of history) {
    if (entry.public === false || !Number.isFinite(Date.parse(entry.at))) continue;
    const match = /^\[Work\] (?:[^|]* )?([A-Z0-9]+) \| (Working|Test|Ready|Open) \| ([\s\S]+)$/.exec(entry.text);
    if (!match) continue;
    const code = match[1]!, status = match[2]!, detail = match[3]!;
    const prev = found.get(code);
    if (!prev || Date.parse(prev.at) <= Date.parse(entry.at)) found.set(code,{at:entry.at,status,detail});
  }
  return found;
}

export function SandboxWork({ dock = false }: {dock?: boolean}) {
  const coord = useLive(s => s.lanes.feed?.coordinators.flatMap(c=>c.chats).find(c=>c.code==="C96" && !c.archived));
  const rounds=useLive(s=>s.lanes.feed?.rounds);
  React.useEffect(()=>{
    if (dock || !rounds) return;
    for(const round of rounds){
      if(!["astra96-four-8s","astra96-armory-4"].includes(round.id))continue;
      for(const option of round.options){
        const ref=modelTake(option,HELPER_ORIGIN);
        if(!ref || !/^astra96_gun_(olympia_laurel|mp5_v4|mp40_v4|ak74u_v4)$/i.test(ref.name))continue;
        if(!ITEMS.some(i=>i.id===ref.name||i.url===ref.url))ITEMS.push({id:ref.name,take:ref.name,label:option.label,url:ref.url,kind:"gun"});
      }
    }
  },[rounds,dock]);
  const lastAnswer=useAnswers()?.at(-1)?.n??0;
  const [seen,changeSeen]=React.useState(0);
  React.useEffect(()=>{
    const sync=()=>{try{changeSeen(Number(localStorage.getItem("astra.seen"))||0)}catch{}};
    sync();window.addEventListener("astraSeen",sync);return ()=>window.removeEventListener("astraSeen",sync);
  },[]);
  const priv = usePrivate(s=>s.on);
  const [group,showGroup] = React.useState(false);
  const [tab,setTab]=React.useState("Chat");
  const events=React.useMemo(()=>workerEvents(coord?.history??[]),[coord?.history]);
  const [now,tick]=React.useState(Date.now);
  React.useEffect(()=>{const id=setInterval(()=>tick(Date.now()),30000);return ()=>clearInterval(id)},[]);
  const team=workersOf(events,now);
  const stats=teamSummary(team), working=stats.active;
  const [selected,select] = React.useState<number|null>(null);
  const [drafts,write] = React.useState<Record<string,string>>({});
  const [notice,setNotice] = React.useState<Record<string,string>>({});
  const sending = React.useRef(false);
  const [busy,setBusy] = React.useState(false);
  React.useEffect(()=>dock ? undefined : boardShown(),[dock]);
  const updates = React.useMemo(()=>laneUpdates(coord?.history ?? []),[coord?.history]);
  if (!coord || typeof document === "undefined") return null;
  const [code,label,color] = lanes[selected ?? 0]!;
  const current = updates.get(code);
  const draft = drafts[code] ?? "";
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending.current || !draft.trim()) return;
    sending.current = true;
    setBusy(true);
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(),12000);
    try {
      const response = await fetch(HELPER_ORIGIN+"/lanes/press",{
        method:"POST", headers:{"Content-Type":"application/json"}, signal:controller.signal,
        body:JSON.stringify({kind:"say",target:coord.id,text:"["+code+"] "+draft.trim()})
      });
      if (!response.ok || !(await response.json()).ok) throw Error("not saved");
      keepSentNotes("["+code+"] "+draft.trim(),{id:coord.id,label:astraName(coord.name)});
      write(d=>({...d,[code]:""}));
      setNotice(n=>({...n,[code]:"Saved to Astra’s inbox. Read during an active turn."}));
    } catch {
      setNotice(n=>({...n,[code]:"Save unconfirmed. Check the Helper and inbox before retrying."}));
    } finally {clearTimeout(timer); sending.current=false; setBusy(false);}
  };
  const root = <aside data-astra-line={dock?"dock":"sandbox"} aria-label="Astra work and guidance"
    onPointerDown={e=>e.stopPropagation()} onMouseDown={e=>e.stopPropagation()} onPointerUp={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()} onWheel={e=>e.stopPropagation()}
    onKeyDown={e=>{e.stopPropagation(); if(e.key==="Escape"){select(null);showGroup(false)}}}
    style={{...(dock?{marginTop:6}:{position:"relative",marginInline:"auto",flex:"0 1 530px",minWidth:0}),
      color:"#eef6ff",background:"#0d1421f7",border:"1px solid #40516b",borderRadius:10,boxShadow:"0 3px 12px #0003",containerType:"inline-size",font:"12px/1.4 system-ui"}}>
    <style>{`
      body:has([data-astra-line="sandbox"]) [data-astra-line="dock"]{display:none}
      [data-split-kind=model]:has([data-astra-line=sandbox]){container-type:inline-size}
      header:has([data-astra-line=sandbox]){z-index:50}
      [data-astra-line=sandbox] [data-astra-lane]{padding:0 2px;height:18px}
      [data-astra-line=sandbox] > :is(form,[data-astra-pop]){position:absolute;top:100%;left:0;width:100%;border-radius:8px;background:#0d1421;box-shadow:0 8px 20px #0006}
      @container (max-width:680px){
        header:has([data-astra-line=sandbox]){flex-wrap:wrap;height:54px!important;gap:1px 5px}
        [data-astra-line=sandbox]{order:10;flex:1 0 100%!important}
        header:has([data-astra-line=sandbox])>span{max-width:65%}
      }
      [data-astra-line] button {cursor:pointer}
      [data-astra-line] button:focus-visible{outline:2px solid white;outline-offset:-2px}
      [data-astra-lane]{display:flex;align-items:center;justify-content:center;gap:4px;min-width:0;padding:7px 2px;border-radius:6px;font-weight:600}
      [data-astra-lane]:hover,[data-astra-lane][aria-expanded=true]{background:#ffffff18}
      @container (max-width:365px){[data-astra-lane]{font-size:10px;gap:2px}[data-astra-brand]{font-size:10px}}
      @container (max-width:396px){[data-astra-mark]{display:none}[data-astra-lane]{font-size:9px}}
    `}</style>
    <div style={{display:"grid",gridTemplateColumns:team.length?"auto auto repeat(5,minmax(0,1fr))":"auto repeat(5,minmax(0,1fr))",alignItems:"center",padding:3}}>
      <button type="button" data-astra-brand="" aria-expanded={group} aria-label="Astra group chat" onClick={()=>{setTab("Chat");showGroup(!group||tab!=="Chat")}} style={{padding:"0 4px",fontWeight:700,color:"#deccff",position:"relative"}}>{astraName(coord.name)}{lastAnswer>seen&&<span aria-label="New replies" style={{background:"#65f2c5",boxShadow:"0 0 6px #65f2c5",position:"absolute",right:0,top:0,width:5,height:5,borderRadius:"50%"}}/>}</button>
      {!!team.length&&<button type="button" data-worker-count={team.length} aria-label={"View "+team.length+" subagents, "+working+" working"} title={stats.title+" · "+team.map(t=>t.id+" "+t.status).join(" · ")} aria-expanded={group&&tab==="Agents"} onClick={()=>{setTab("Agents");showGroup(!group||tab!=="Agents")}} style={{padding:"0 4px",color:working?"#ffd37a":"#89e7cb",fontWeight:750,fontSize:11}} data-opus-active={stats.opus}>◉ {working}/{team.length} · {stats.opus ? "Opus "+stats.opus : "Opus idle"}</button>}
      {lanes.map(([id,name,tone],i)=>{
        const v=updates.get(id),summary=v?v.status+" · "+scrub(priv,v.detail):"No checkpoint yet";
        return <button key={id} type="button" data-astra-lane={id} style={{color:tone}} title={summary}
          aria-label={name+" · "+summary} aria-expanded={!group&&i===selected} onClick={()=>{showGroup(false);select(!group&&i===selected?null:i)}}>
          <span data-astra-mark="" aria-hidden>{marks[v?.status??""]??"·"}</span>{name}
        </button>;
      })}
    </div>
    {group && <div data-astra-pop="" style={{maxHeight:"min(74vh,680px)",overflowY:"auto",overscrollBehavior:"contain"}}><GroupChat key={tab} start={tab} guide={id=>{const i=lanes.findIndex(x=>x[0]===id);if(i>=0){showGroup(false);select(i)}}}/></div>}
    {selected!==null && !group && <form onSubmit={send} style={{padding:12,borderTop:"1px solid #354359",maxHeight:"48vh",overflowY:"auto"}}>
      <strong style={{color}}>{label} · {current?.status??"Waiting"}</strong>
      {current && <time style={{marginLeft:8,color:"#bac8db"}} dateTime={current.at}>{new Date(current.at).toLocaleString()}</time>}
      <p role="status" style={{overflowWrap:"anywhere",margin:"6px 0 10px"}}>{current?scrub(priv,current.detail):"Awaiting the first checkpoint."}</p>
      <textarea aria-label={"Guide "+label+" through Astra"} placeholder={"Guide "+label+" through Astra…"} rows={2}
        disabled={busy} value={draft} onChange={e=>{write({...drafts,[code]:e.target.value});setNotice({...notice,[code]:""})}}
        style={{boxSizing:"border-box",width:"100%",borderRadius:6,background:"#1b2a40",color:"white",padding:8,resize:"vertical"}}/>
      <div style={{display:"flex",alignItems:"center",gap:8,marginTop:6}}>
        <span role="status" style={{flex:1,color:"#c3d3eb",fontSize:11}}>{notice[code]||"Astra inbox · Does not start a chat"}</span>
        <button type="submit" disabled={busy||!draft.trim()} style={{padding:"6px 10px",borderRadius:6,background:color,color:"#101622",fontWeight:700,opacity:busy || !draft.trim() ? 0.6 : 1}}>Send to Astra</button>
      </div>
    </form>}
  </aside>;
  return root;
}

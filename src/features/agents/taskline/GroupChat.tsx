"use client";
import { MessageWords } from "../panel/MessageWords";
import * as React from "react";
import { teamSummary, workerEvents, workersOf } from "./workerReports";
import { WorkerList } from "./WorkerList";
import { useLive, usePrivate } from "../feed";
import { badgeOf, scrub } from "../privacy";
import { veilFeed } from "../lanes";
import { useTokenStore } from "../graph/useTokens";
import { nowOf, type LiveChat } from "../replies/coordLive";
import { useAnswers } from "../replies/NoteTicks";
import { HELPER_ORIGIN } from "../context";
import { keepSentNotes, loadSentNotes, useSentNotes } from "../coordpanel/sentNotes";
import { saveSmall } from "@/core/keepSmall";
import { chatFinder, replySender, replySpeaker } from "../coordpanel/senderName";
import { displayChatTitle, isRealDesktopTitle } from "../desktopTitle";
import { EFFORT_INFO, MODEL_INFO, bubbleColorFor, effortOf, loadBubbleColors, modelKeyOfWords, type ColorMap } from "../coordpanel/groupChatModel";

const key = "polio.group.style.v1";
type Style = {color:string;size:number};
/** Each model keeps the colour J picked for it in the C-Panel group chat (🎨 Colors), so a speaker reads the same everywhere. */
const defaults = (name:string, models:ColorMap={}):Style => {
  const model = name==="You" ? "j" : modelKeyOfWords(name);
  return {size:16, color:model?bubbleColorFor(model,models):
    ["#ffcd89","#ff9ebb","#7edce6","#ddbcff","#a7db86"][[...name].reduce((n,c)=>n+c.charCodeAt(0),0)%5]!};
};
/** The little effort mark in a message's corner: bars and low/med/high/xhigh, the words on hover. */
function Effort({text}:{text:string}){
  const e=effortOf({text});
  if(!e)return null;
  const info=EFFORT_INFO[e];
  return <span data-effort-badge={e} title={info.words} style={{float:"right",marginLeft:6,padding:"0 5px",borderRadius:99,fontSize:9,fontWeight:900,textTransform:"uppercase",color:info.color,border:"1px solid "+info.color+"88"}}>{"▮".repeat(info.bars)} {info.label}</span>;
}
/** A chat's own icon stays with its name ("🏷 ICONS3"); a model's mark does not, since each row already draws one. */
const ownIcon = (label:string,n:{icon:string;name:string}) => n.icon&&label.startsWith(n.icon)?n.icon+" "+n.name:n.name;
export const astraName = (name?: string, desktopTitle?: string) => {
  if (isRealDesktopTitle(desktopTitle)) return desktopTitle.trim();
  const explicit = name?.match(/Astra A\d+/i)?.[0];
  if (explicit) return explicit;
  if (isRealDesktopTitle(name)) return name.trim();
  return "Astra A1";
};

export function GroupChat({guide,start="Chat"}:{guide?:(id:string)=>void;start?:string}={}){
 const read=useLive(s=>s.lanes.feed);
 const priv=usePrivate(s=>s.on);
 /* While private, badges in place of every name and desktop title. */
 const feed=React.useMemo(()=>read&&veilFeed(read,priv,badgeOf),[read,priv]);
 const answers=useAnswers();
 const tokens=useTokenStore(s=>s.byId);
 const sent=useSentNotes(s=>s.list);
 const [layout,setLayout]=React.useState(start);
 const [now,tick]=React.useState(Date.now);
 const [styles,setStyles]=React.useState<Record<string,Style>>({});
 const [models,setModels]=React.useState<ColorMap>({});
 const [thread,openThread]=React.useState("");
 const [drafts,writeDraft]=React.useState<Record<string,string>>({});
 const [notice,notify]=React.useState("");
 const [busy,setBusy]=React.useState(false);
 const [lastSeen,markSeen]=React.useState(0);
 const sending=React.useRef(false);
 const [limit,more]=React.useState(25);
 const [filter,choose]=React.useState("");
 React.useEffect(()=>{
   loadSentNotes();
   try{markSeen(Number(localStorage.getItem("astra.seen"))||0)}catch{}
   try {const data=JSON.parse(localStorage.getItem(key)??"{}");if(data&&typeof data==="object")setStyles(data)}catch{}
   try {setModels(loadBubbleColors(localStorage))}catch{}
   const id=setInterval(()=>tick(Date.now()),5000);return ()=>clearInterval(id);
 },[]);
 const chats=feed?.coordinators.flatMap(c=>c.chats).filter(c=>!c.archived&&!c.hidden)??[];
 const coord=chats.find(c=>c.code==="C96");
 const events=React.useMemo(()=>workerEvents(coord?.history??[]),[coord?.history]);
 const workers=workersOf(events,now);
 const name=coord?.namedAt&&coord.code?coord.code:astraName(priv?undefined:coord?.name, coord?.desktopTitle);
 const active=chats.flatMap(c=>{
   const live=nowOf(tokens[c.id] as LiveChat|undefined,now);
   const own=c===coord;
   const last=own?c.history.at(-1):null;
   const recent=last && now-Date.parse(last.at)<15*60000 && /\| (Working|Test) \|/.test(last.text);
   if(!live?.busy&&!own)return [];
   return [{id:c.id,name:own?name:displayChatTitle(c),icon:c.emoji||"●",model:c.model,
     busy:!!live?.busy||!!recent,detail:live?.doing||last?.text.replace(/^\[Work\] /,"")||"Last checkpoint unavailable"}];
 });
 const laneIds=["PANEL96","CITY96","ONEVIEW","ARMORY96","MOTION96"];
 const records=[...events.map(e=>({id:e.id,state:e.state,text:e.task,at:e.at})),...(coord?.history??[]).flatMap(row=>{
   if(("public" in row && row.public===false) || !Number.isFinite(Date.parse(row.at)))return [];
   const m=/^\[Work\] ([^|]+) \| (Working|Test|Open|Ready) \| ([\s\S]+)$/.exec(row.text);
   return m?[{id:m[1]!.match(/(?:^| )([A-Z0-9]+)$/)?.[1]??"C96",state:m[2]!,text:m[3]!,at:row.at}]:[];
 })].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 const latestByLane=laneIds.map(id=>({id,row:records.find(r=>r.id===id)}));
 const {opus}=teamSummary(workers);
 const rootOf=(text:string)=>/^\[Thread ([A-Za-z0-9#_-]+)\]/.exec(text)?.[1];
 const draft=drafts[thread]??"";
 async function send(e:React.FormEvent){
   e.preventDefault();
   if(!coord || !draft.trim() || sending.current || !thread)return;
   const text="[Thread "+thread+"] "+draft.trim();
   sending.current=true;setBusy(true);notify("");
   try{
    const res=await fetch(HELPER_ORIGIN+"/lanes/press",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"say",target:coord.id,text}),signal:AbortSignal.timeout(12000)});
    if(!res.ok||!(await res.json()).ok)throw Error();
    keepSentNotes(text,{id:coord.id,label:name});
    writeDraft(d=>({...d,[thread]:""}));notify("Saved to Astra. Read during an active turn.");
   }catch{notify("Delivery unconfirmed. Check the inbox before retrying.")}
   finally{sending.current=false;setBusy(false)}
 }
 const chatOf=React.useMemo(()=>chatFinder(feed?.coordinators.flatMap(c=>c.chats)??[]),[feed]);
 const isNeon=(who:string)=>modelKeyOfWords(who)==="neon";
 /* Kept between renders: this view redraws on a 5 s tick and on every key typed into a reply. */
 const rows=React.useMemo(()=>[
  ...events.map(e=>({id:"agent-"+e.index,thread:e.id,n:0,at:e.at,who:e.id,text:e.task+"\n"+e.detail,meta:e.model+" · "+e.state})),
  ...sent.map(n=>({id:n.id,thread:rootOf(n.text)||n.id,at:n.at,who:"You",text:n.text,meta:(!priv&&n.to?.label)||"Sent",n:0})),
  ...(answers??[]).map(a=>{
   const {speaker,rest}=replySpeaker(a.words);
   /* A bare "Astra ·" about no other chat is the coordinator this view is named after. */
   const who=/^Astra$/i.test(speaker)&&(!a.chats[0]||!chatOf(a.chats[0])||chatOf(a.chats[0])===coord)?name:ownIcon(a.chats[0]??"",replySender(a.chats[0],a.words,chatOf));
   const sentNote=sent.find(n=>n.replyNumber===a.n||n.at===a.at);
   return {id:"#"+a.n,n:a.n,thread:rootOf(rest)||(sentNote&&(rootOf(sentNote.text)||sentNote.id))||"#"+a.n,at:a.at,who,text:rest,meta:"#"+a.n+(a.done?" · Done":" · Open")};
  })
 ].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)),[events,sent,answers,chatOf,coord,name,priv]);
 const speakers=Array.from(new Set([name,"Neon",MODEL_INFO.opus.name,"You",...active.map(a=>a.name),...rows.map(r=>r.who)]));
 const [picked,pick]=React.useState(name);
 /* A name picked before Private went on (or before a rename) is no longer in the list. */
 const person=speakers.includes(picked)?picked:name;
 /* A colour J saved for plain "Neon" still counts for a Neon that now reads by its own name. */
 const style=(who:string)=>styles[who]??(isNeon(who)?styles.Neon:undefined)??defaults(who,models);
 const edit=(patch:Partial<Style>)=>{
   const next={...styles,[person]:{...style(person),...patch}};
   setStyles(next);saveSmall(key,JSON.stringify(next));
 };
 const tag=(who:string,icon:string)=><b style={{color:style(who).color,overflowWrap:"anywhere"}}><span aria-hidden style={{fontSize:style(who).size}}>{icon}</span> {scrub(priv,who)}</b>;
 const latest=answers?.at(-1)?.n??0;
 const shown=rows.filter(r=>thread?r.thread===thread:!filter||r.who===filter);
 function locate(text:string){
   const selector=/fit room|pose|finish|v3|v4/i.test(text)?"[data-swap] iframe, [data-held-view], [data-cpage-key-box=questions]":
     /city|sandbox|frame|model/i.test(text)?"[data-split-kind=model], [data-held-view]":
     /helper/i.test(text)?"[data-helper-update-press], [data-helper-key]":"[data-astra-line=sandbox], [data-cpage-key-box=notes], [data-astra-line=dock]";
   const el=Array.from(document.querySelectorAll<HTMLElement>(selector)).find(x=>x.offsetWidth>0);
   if(!el){notify("Open the related view first, then press Locate.");return}
   el.scrollIntoView({block:"nearest",behavior:"smooth"});
   el.animate([{outline:"3px solid #79efd5",outlineOffset:"-4px"},{outline:"3px solid transparent",outlineOffset:"-4px"}],{duration:1500,iterations:2});
   notify("Highlighted "+(el.getAttribute("aria-label")||el.getAttribute("title")||"the related view")+".");
 }
 return <section data-astra-group="" style={{font:"12px/1.45 system-ui",padding:12,background:"linear-gradient(#132032,#0b121f)",color:"#e6eefc",borderRadius:12,boxShadow:"0 14px 35px #03081566",whiteSpace:"normal"}}>
  <style>{`
   [data-astra-group] :is(select,button){border:1px solid #35485e;border-radius:7px;padding:4px 8px;background:#18283b;color:#dce8f7;cursor:pointer}
   [data-astra-group] button:hover{border-color:#79efd5;color:#92f9e1}
   [data-astra-group] summary{list-style:none}
   [data-astra-group] details:not([open])>summary::before{content:"▸ ";color:#89a5c6}
   [data-astra-group] details[open]>summary::before{content:"▾ ";color:#89a5c6}
  `}</style>
  <nav aria-label="Team layout" style={{display:"flex",alignItems:"center",gap:4,flexWrap:"wrap",paddingBottom:8,borderBottom:"1px solid #36465d",marginBottom:8}}>
    {["Chat","Agents","Timeline"].map((tab,i)=><button type="button" key={tab} data-team-layout={tab} aria-pressed={layout===tab}
      style={layout===tab?{color:"#071f24",background:"#8be8d1",fontWeight:700}:undefined} onClick={()=>setLayout(tab)}>{["✉","◉","◷"][i]} {tab}{tab==="Agents"&&workers.length?" · "+workers.length:""}</button>)}
    <small data-team-opus="" style={{marginLeft:"auto",color:opus?"#9df2c2":"#bbcadb"}}>{opus?opus+" Opus active in C96":"Opus idle in C96"}</small>
  </nav>
  {layout!=="Chat" ? <div data-team-view={layout} style={{display:"grid",gap:6,gridTemplateColumns:layout==="Agents"?"repeat(auto-fit,minmax(min(202px,100%),1fr))":"1fr"}}>
    {layout==="Agents" && <WorkerList events={events} priv={priv} now={now} onGuide={id=>{setLayout("Chat");openThread(id);notify("Guidance goes to Astra’s inbox. Completed workers stay stopped.")}}/>}
    {layout==="Agents" && latestByLane.map(({id,row})=>{
      const c=chats.find(a=>a.code===id),live=c && nowOf(tokens[c.id] as LiveChat|undefined,now);
      return <article key={id} data-team-member={id} style={{background:"#192738",border:"1px solid #344961",borderRadius:9,padding:9,minWidth:0,display:"grid",gap:5,alignContent:"start",overflowWrap:"anywhere"}}>
        <strong style={{color:style(id).color}}>{id} · {live?.busy?"Active":row?.state??"No report"}</strong>
        <small style={{color:"#b9cbe0"}}>{scrub(priv,c?.model||"Model unreported")} · {row?new Date(row.at).toLocaleTimeString():"No checkpoint"}</small>
        <span><MessageWords>{scrub(priv,live?.doing||row?.text||"Waiting for a report")}</MessageWords></span>
        {guide&&<button type="button" data-team-guide={id} onClick={()=>guide(id)}>Guide through Astra</button>}
      </article>;
    })}
    {layout==="Timeline" && records.slice(0,32).map((row,i)=><article key={i} style={{padding:"5px 10px",borderLeft:"2px solid "+style(row.id).color,overflowWrap:"anywhere"}}>
      <strong style={{color:style(row.id).color}}>{row.id} · {row.state}</strong>
      <time dateTime={row.at} style={{marginLeft:8,color:"#a3bddb"}}>{new Date(row.at).toLocaleString()}</time>
      <div><MessageWords>{scrub(priv,row.text)}</MessageWords></div>
    </article>)}
    {layout==="Timeline"&&!records.length&&<p>Waiting for the first report.</p>}
  </div> : <>

  {latest>lastSeen&&<button type="button" role="status" onClick={()=>{choose("");openThread("");markSeen(latest);saveSmall("astra.seen",String(latest));window.dispatchEvent(new Event("astraSeen"))}} style={{display:"block",width:"100%",color:"#8aedd9",marginBottom:8}}>New replies · #{latest} · Mark read</button>}
  <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
    <strong>Active · {active.filter(a=>a.busy).length+workers.filter(w=>w.busy).length}</strong>
    <select aria-label="Chat pane" style={{background:"#1d2d43",maxWidth:"55%"}} value={filter} onChange={e=>{choose(e.target.value);openThread("");notify("");more(25)}}>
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
   <div style={{overflowWrap:"anywhere",color:"#bed0eb"}}><MessageWords>{scrub(priv,a.detail)}</MessageWords></div>
  </details>)}
  {thread&&<form onSubmit={send} style={{display:"grid",gap:5,marginTop:8}}>
    <div><button type="button" onClick={()=>{openThread("");notify("")}}>← All messages</button> Thread {thread}</div>
    <textarea rows={2} value={draft} disabled={busy} autoFocus aria-label="Reply in thread" placeholder="Reply through Astra…" onChange={e=>{writeDraft({...drafts,[thread]:e.target.value});notify("")}} style={{padding:8,background:"#101926",color:"white",border:"1px solid #52708f",borderRadius:8,width:"100%"}}/>
    <button type="submit" disabled={!coord||busy||!draft.trim()}>Send reply</button>
  </form>}
  {notice&&<div role="status" style={{color:"#90e9dc",padding:5}}>{notice}</div>}
  <div style={{maxHeight:"33vh",overflowY:"auto",overscrollBehavior:"contain"}}>
   {shown.slice(0,limit).map(r=><details key={r.id} data-speaker={priv?"":r.who} open style={{margin:"6px 0",marginLeft:r.who==="You"?"8%":0,marginRight:r.who==="You"?0:"8%",padding:"5px 8px",background:"#1b2739",borderRadius:8}}>
     <summary style={{cursor:"pointer",borderLeft:"3px solid "+style(r.who).color,paddingLeft:6}}><Effort text={r.text+" "+r.meta}/>{tag(r.who,r.who==="You"?"●":isNeon(r.who)?"◆":/opus/i.test(r.who+r.meta)?MODEL_INFO.opus.icon:"✦")} <small style={{color:"#bfcce1"}}>{scrub(priv,r.meta)} · {new Date(r.at).toLocaleString()}</small></summary>
     <div style={{overflowWrap:"anywhere",whiteSpace:"pre-wrap",color:isNeon(r.who)?style(r.who).color:undefined}}><MessageWords mine={r.who==="You"}>{scrub(priv,r.text)}</MessageWords></div>
     <div style={{display:"flex",gap:5,marginTop:6}}>
       {!thread&&<button type="button" onClick={()=>{openThread(r.thread);notify("");more(25)}}>Reply · {rows.filter(x=>x.thread===r.thread).length}</button>}
       <button type="button" onClick={()=>locate(r.text)}>Locate</button>
     </div>
   </details>)}
   {shown.length>limit&&<button type="button" onClick={()=>more(limit+25)}>Older messages</button>}
   {!shown.length&&<p>{answers?"No messages yet":"Checking the Helper…"}</p>}
  </div>
  </>}
 </section>;
}

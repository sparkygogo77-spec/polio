"use client";
import { inspectionChips, NoteUpload } from "./ModelNote";
import { usePromptPictures, picturesBody } from "../park/promptPictures";
import { MessageWords } from "../panel/MessageWords";
import { requestRound } from "@/features/previews/rounds";
import * as React from "react";
import { saveSmall } from "@/core/keepSmall";
import { useLive, usePrivate } from "../feed";
import { scrub } from "../privacy";
import { useTokenStore } from "../graph/useTokens";
import { nowOf, type LiveChat } from "../replies/coordLive";
import { useAnswers } from "../replies/NoteTicks";
import { HELPER_ORIGIN } from "../context";
import { keepSentNotes, useSentNotes } from "../coordpanel/sentNotes";
import { astraName } from "../taskline/GroupChat";

type Reply = { id:string; root:string; who:string; text:string };
type GroupMsg = { id:string; at:string; fromId:string; to:string; text:string };
type TargetKey = "neon" | "astra" | "group";
const sessionKey="astra.notes.compose.v1";
const targetKey="polio.notes.target.v1";
const clean = (s:string) => s.replace(/^\[Thread [\w#-]+\]\s*/, "").replace(/^\[Reply [\w#-]+\]\s*/, "");
const thread = (s:string) => /^\[Thread ([\w#-]+)\]/.exec(s)?.[1];
const ref = (s:string) => /^\[Thread [\w#-]+\]\s*\[Reply ([\w#-]+)\]/.exec(s)?.[1];
const clock = (s:string) => new Date(s).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
export function Conversation({now}:{now:number}) {
  const feed=useLive(s=>s.lanes.feed), priv=usePrivate(s=>s.on);
  const tokens=useTokenStore(s=>s.byId);
  const answers=useAnswers(), sent=useSentNotes(s=>s.list);
  const people=feed?.coordinators.flatMap(c=>c.chats).filter(c=>!c.archived&&!c.hidden)??[];
  const astraCoord=people.find(c=>c.code==="C96");
  const neonCoord=people.find(c=>c.id==="antigravity-neon-1"||/\bneon\b/i.test(c.code??"")||/\bneon\b/i.test(c.name??""));
  const [whoTo,setWhoTo]=React.useState<TargetKey>("neon");
  const [groupMsgs,setGroupMsgs]=React.useState<GroupMsg[]>([]);
  const astraLabel=astraName(astraCoord?.name);
  const activeId = whoTo==="neon" ? (neonCoord?.id||"antigravity-neon-1") : whoTo==="astra" ? (astraCoord?.id||"C96") : "all";
  const activeName = whoTo==="neon" ? "⚡ NEON" : whoTo==="astra" ? `✦ ${astraLabel}` : "💬 All Coordinators";
  const activeShort = whoTo==="neon" ? "Neon" : whoTo==="astra" ? astraLabel : "all coordinators";
  const opus=people.filter(c=>c.code==="RELAY96" && /opus/i.test(c.model??"") && nowOf(tokens[c.id] as LiveChat|undefined,now)?.busy);
  const [draft,write]=React.useState(""),[quote,reply]=React.useState<Reply|null>(null),[search,find]=React.useState("");
  const [limit,more]=React.useState(40),[busy,pending]=React.useState(false),[notice,notify]=React.useState("");
  const pictures = usePromptPictures(draft, write, sessionKey);
  const [loaded,ready]=React.useState(false);
  const pane=React.useRef<HTMLDivElement>(null),field=React.useRef<HTMLTextAreaElement>(null);
  const saving=React.useRef(false),stick=React.useRef(true);
  React.useEffect(()=>{
    try {
      const old=JSON.parse(localStorage.getItem(sessionKey)||"{}");
      if(typeof old.draft==="string")write(old.draft);
      if(old.quote&&typeof old.quote.id==="string"&&typeof old.quote.text==="string")reply(old.quote);
      const savedTarget=localStorage.getItem(targetKey) as TargetKey|null;
      if(savedTarget==="neon"||savedTarget==="astra"||savedTarget==="group")setWhoTo(savedTarget);
    }catch{}
    ready(true);
  },[]);
  React.useEffect(()=>{if(loaded)saveSmall(sessionKey,JSON.stringify({draft,quote}))},[draft,quote,loaded]);
  React.useEffect(()=>{if(loaded)saveSmall(targetKey,whoTo)},[whoTo,loaded]);
  React.useEffect(()=>{
    let live=true;
    const pull=async()=>{
      try{
        const r=await fetch(`${HELPER_ORIGIN}/lanes/groupchat`,{cache:"no-store"});
        if(!r.ok||!live)return;
        const j=(await r.json()) as {messages?:GroupMsg[]};
        if(Array.isArray(j.messages)&&live)setGroupMsgs(j.messages.slice(-25));
      }catch{}
    };
    void pull();
    const t=window.setInterval(()=>{if(!document.hidden)void pull()},8000);
    return ()=>{live=false;window.clearInterval(t)};
  },[]);
  const rows=React.useMemo(()=>{
    const mine=sent.map(n=>({id:n.id,root:thread(n.text)||n.id,at:n.at,who:"You",text:clean(n.text),from:ref(n.text),mark:n.to?.label||"Saved",accent:"#155d59"}));
    const replies=(answers??[]).map(a=>{
      const parent=sent.find(n=>n.replyNumber===a.n||n.at===a.at);
      const isNeon=/^⚡?\s*Neon\b/i.test(a.words)||a.chats.some(c=>/neon/i.test(c));
      const words=a.words.replace(/^(?:Astra(?: A\d+)?|⚡?\s*Neon) · /i,"");
      const who=isNeon?"⚡ NEON":/^Astra\b/i.test(a.words)?astraName(a.words):a.chats[0]||"Coordinator";
      return {id:"#"+a.n,root:thread(words)||(parent&&(thread(parent.text)||parent.id))||"#"+a.n,
        at:parent?.at?new Date(Date.parse(parent.at)+500).toISOString():a.at,who,text:clean(words),from:parent?.id||ref(words),mark:"#"+a.n+(a.done?"  ✓":""),accent:isNeon?"#143558":"#233650"};
    });
    const gc=groupMsgs.filter(m=>m.fromId!=="j").map(m=>{
      const isNeon=/neon/i.test(m.fromId);
      const who=isNeon?"⚡ NEON":/astra/i.test(m.fromId)?"✦ Astra A1":/fable/i.test(m.fromId)?"📖 Fable":/opus/i.test(m.fromId)?"🧠 Opus":m.fromId;
      return {id:"gc:"+m.id,root:"gc:"+m.id,at:m.at,who,text:m.text,from:undefined,mark:"Group",accent:isNeon?"#143558":"#233650"};
    });
    return [...mine,...replies,...gc].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
  },[answers,sent,groupMsgs]);
  const all=rows.filter(r=>!search||(r.text+" "+r.who+" "+r.mark).toLowerCase().includes(search.toLowerCase()));
  const shown=all.slice(-limit);
  React.useLayoutEffect(()=>{
    const el=pane.current;
    if(el&&stick.current)el.scrollTop=el.scrollHeight;
  },[rows,search]);
  async function send(e:React.FormEvent){
    e.preventDefault();
    if(saving.current||pictures.reading||(!draft.trim()&&!pictures.count))return;
    const text=(quote?"[Thread "+quote.root+"] [Reply "+quote.id+"] ":"")+[inspectionChips(), draft.trim()].filter(Boolean).join(" ");
    saving.current=true;pending(true);notify("");
    try {
      if(whoTo==="group"){
        const r=await fetch(HELPER_ORIGIN+"/lanes/groupchat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fromId:"j",to:"all",text,pictures:picturesBody(pictures.pics)}),signal:AbortSignal.timeout(12000)});
        const j=(await r.json()) as {ok?:boolean;state?:{messages?:GroupMsg[]};message?:{refs?:{kind:string}[]}};
        if(!r.ok||!j.ok)throw Error();
        if(pictures.count && j.message?.refs?.filter(ref => ref.kind==="picture").length !== pictures.count) {
          notify("Group received the text only. Update Helper to send images. Draft kept.");
          return;
        }
        if(j.state?.messages)setGroupMsgs(j.state.messages.slice(-25));
      } else {
        const r=await fetch(HELPER_ORIGIN+"/lanes/press",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(pictures.press({kind:"say",target:activeId,text})),signal:AbortSignal.timeout(12000)});
        if(!r.ok||!(await r.json()).ok)throw Error();
      }
      stick.current=true;find("");keepSentNotes(text.replace(/\n/g," "),{id:activeId,label:activeName});
      pictures.clear();write("");reply(null);notify(`Saved to ${activeShort}'s inbox`);
    } catch { notify("Delivery unconfirmed. Your draft is here."); }
    finally { pending(false);saving.current=false; }
  }
  return <section data-notes-conversation="" style={{display:"flex",flexDirection:"column",height:"clamp(315px,54dvh,720px)",background:"#0e1828",borderRadius:15,padding:10,gap:8,font:"13px/1.42 system-ui",color:"#e7f1ff",whiteSpace:"normal",minWidth:0}}>
    <style>{`
      [data-notes-conversation] button{color:#9fe8ef;cursor:pointer;background:transparent;border:0;font:inherit}
      [data-notes-conversation] button:hover{color:#fff;text-decoration:underline}
      [data-notes-conversation] button:disabled{cursor:default;opacity:.55}
      [data-notes-conversation] :is(input,textarea){border-radius:15px;padding:7px 10px;min-width:0;font:inherit;background:#16273d;color:#f5f8ff;border:1px solid #364a62}
    `}</style>
    <header style={{display:"flex",alignItems:"center",gap:5,flexWrap:"wrap"}}>
      {([["neon","⚡ NEON","#60a5fa"],["astra",`✦ ${astraLabel}`,"#34e3a2"],["group","💬 Group","#c9bdff"]] as const).map(([k,lbl,col])=>(
        <button key={k} type="button" aria-pressed={whoTo===k} onClick={()=>setWhoTo(k)}
          style={{padding:"2px 7px",borderRadius:999,border:`1px solid ${whoTo===k?col:"rgba(255,255,255,.18)"}`,background:whoTo===k?`${col}28`:"transparent",color:whoTo===k?"#fff":"#9fb2c9",fontSize:11.5,fontWeight:800,textDecoration:"none"}}>
          {lbl}
        </button>
      ))}
      {opus.map(c=><span key={c.id} style={{color:"#ffd595",fontSize:11}}>● {scrub(priv,c.model)}</span>)}
      <button type="button" data-preview-launch="" onClick={()=>requestRound("rounds")} style={{color:"#89dfc5",fontSize:11.5}}>Sandbox rounds</button>
      <button type="button" data-wounds-launch="" onClick={()=>requestRound("wounds")} style={{color:"#ffcf90",fontSize:11.5}}>Shoot mobs</button>
      <input type="search" aria-label="Search messages" placeholder="Search" value={search} onChange={e=>{stick.current=true;find(e.target.value)}} style={{width:86,marginLeft:"auto"}}/>
    </header>
    <div ref={pane} role="log" aria-label="Messages" onScroll={e=>{const t=e.currentTarget;stick.current=t.scrollHeight-t.scrollTop-t.clientHeight<45}} style={{flex:1,minHeight:0,overflowY:"auto",display:"flex",flexDirection:"column",gap:10,paddingRight:4,overscrollBehavior:"contain"}}>
      {all.length>limit&&<button type="button" onClick={()=>{const el=pane.current,old=el?.scrollHeight??0;more(limit+40);requestAnimationFrame(()=>{if(el)el.scrollTop+=el.scrollHeight-old})}}>Earlier messages</button>}
      {!shown.length&&<span>{search?"No matches":"Messages will appear here."}</span>}
      {shown.map(r=>{
        const mine=r.who==="You",parent=r.from&&rows.find(x=>x.id===r.from);
        return <article key={r.id} data-message-id={r.id} style={{alignSelf:mine?"flex-end":"flex-start",maxWidth:"91%",flexShrink:0,overflowWrap:"anywhere"}}>
          <small style={{display:"block",color:"#a8bbd4",fontSize:10,textAlign:mine?"right":"left"}}>{scrub(priv,r.who)} · {clock(r.at)} · {scrub(priv,r.mark)}</small>
          <div style={{background:r.accent,borderRadius:mine?"16px 16px 4px 16px":"16px 16px 16px 4px",padding:"8px 11px",whiteSpace:"pre-wrap",border:r.who==="⚡ NEON"?"1px solid rgba(96,165,250,.45)":undefined}}>
            {parent&&<div style={{borderLeft:"2px solid #70e1d4",marginBottom:5,paddingLeft:7,color:"#cfe1ec",fontSize:11}}>{scrub(priv,parent.who+" · "+parent.text.slice(0,90))}</div>}
            <MessageWords mine={mine}>{scrub(priv,r.text)}</MessageWords>
          </div>
          <button type="button" disabled={busy} onClick={()=>{reply({id:r.id,root:r.root,who:r.who,text:r.text.slice(0,130)});notify("");field.current?.focus()}} style={{fontSize:11}}>↩ Reply</button>
        </article>;
      })}
    </div>
    {quote&&<div data-quoted-note="" style={{borderLeft:"3px solid #7be7d3",paddingLeft:8,fontSize:11,overflowWrap:"anywhere"}}><button aria-label="Cancel reply" type="button" disabled={busy} onClick={()=>reply(null)} style={{float:"right"}}>✕</button>{scrub(priv,quote.who+" · "+quote.text)}</div>}
    {pictures.row}
    <form onSubmit={send} style={{display:"flex",alignItems:"center",gap:5}}>
      <NoteUpload pictures={pictures} busy={busy} />
      <textarea {...pictures.field} ref={field} aria-label={`Message ${activeShort}`} placeholder={quote?"Reply…":`Message ${activeShort}…`} rows={2} value={draft} onChange={e=>{write(e.target.value);notify("")}} disabled={busy} onKeyDown={e=>{e.stopPropagation();if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit()}}} style={{flex:1,resize:"vertical",maxHeight:120}}/>
      <button type="submit" aria-label={`Send to ${activeShort}`} disabled={busy||pictures.reading||(!draft.trim()&&!pictures.count)} style={{background:"#75e5cb",borderRadius:"50%",width:34,height:34,fontSize:19,color:"#122739"}}>↑</button>
    </form>
    <small role="status" style={{color:"#a8bbd4"}}>{notice||`${activeShort} reads & replies to notes live here.`}</small>
  </section>;
}

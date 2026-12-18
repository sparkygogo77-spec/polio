"use client";
import { MessageWords } from "../panel/MessageWords";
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
const sessionKey="astra.notes.compose.v1";
const clean = (s:string) => s.replace(/^\[Thread [\w#-]+\]\s*/, "").replace(/^\[Reply [\w#-]+\]\s*/, "");
const thread = (s:string) => /^\[Thread ([\w#-]+)\]/.exec(s)?.[1];
const ref = (s:string) => /^\[Thread [\w#-]+\]\s*\[Reply ([\w#-]+)\]/.exec(s)?.[1];
const clock = (s:string) => new Date(s).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
export function Conversation({now}:{now:number}) {
  const feed=useLive(s=>s.lanes.feed), priv=usePrivate(s=>s.on);
  const tokens=useTokenStore(s=>s.byId);
  const answers=useAnswers(), sent=useSentNotes(s=>s.list);
  const people=feed?.coordinators.flatMap(c=>c.chats).filter(c=>!c.archived&&!c.hidden)??[];
  const coord=people.find(c=>c.code==="C96"), name=astraName(coord?.name);
  const opus=people.filter(c=>c.code==="RELAY96" && /opus/i.test(c.model??"") && nowOf(tokens[c.id] as LiveChat|undefined,now)?.busy);
  const [draft,write]=React.useState(""),[quote,reply]=React.useState<Reply|null>(null),[search,find]=React.useState("");
  const [limit,more]=React.useState(40),[busy,pending]=React.useState(false),[notice,notify]=React.useState("");
  const [loaded,ready]=React.useState(false);
  const pane=React.useRef<HTMLDivElement>(null),field=React.useRef<HTMLTextAreaElement>(null);
  const saving=React.useRef(false),stick=React.useRef(true);
  React.useEffect(()=>{
    try {
      const old=JSON.parse(localStorage.getItem(sessionKey)||"{}");
      if(typeof old.draft==="string")write(old.draft);
      if(old.quote&&typeof old.quote.id==="string"&&typeof old.quote.text==="string")reply(old.quote);
    }catch{}
    ready(true);
  },[]);
  React.useEffect(()=>{if(loaded)saveSmall(sessionKey,JSON.stringify({draft,quote}))},[draft,quote,loaded]);
  const rows=React.useMemo(()=>{
    const mine=sent.map(n=>({id:n.id,root:thread(n.text)||n.id,at:n.at,who:"You",text:clean(n.text),from:ref(n.text),mark:n.to?.label||"Saved"}));
    const replies=(answers??[]).map(a=>{
      const parent=sent.find(n=>n.replyNumber===a.n||n.at===a.at);
      const words=a.words.replace(/^Astra(?: A\d+)? · /i,"");
      const who=/^Astra\b/i.test(a.words)?astraName(a.words):a.chats[0]||"Coordinator";
      return {id:"#"+a.n,root:thread(words)||(parent&&(thread(parent.text)||parent.id))||"#"+a.n,
        at:parent?.at??a.at,who,text:clean(words),from:parent?.id||ref(words),mark:"#"+a.n+(a.done?"  ✓":"")};
    });
    return [...mine,...replies].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
  },[answers,sent]);
  const all=rows.filter(r=>!search||(r.text+" "+r.who+" "+r.mark).toLowerCase().includes(search.toLowerCase()));
  const shown=all.slice(-limit);
  React.useLayoutEffect(()=>{
    const el=pane.current;
    if(el&&stick.current)el.scrollTop=el.scrollHeight;
  },[rows,search]);
  async function send(e:React.FormEvent){
    e.preventDefault();
    if(!coord||saving.current||!draft.trim())return;
    const text=(quote?"[Thread "+quote.root+"] [Reply "+quote.id+"] ":"")+draft.trim();
    saving.current=true;pending(true);notify("");
    try {
      const r=await fetch(HELPER_ORIGIN+"/lanes/press",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"say",target:coord.id,text}),signal:AbortSignal.timeout(12000)});
      if(!r.ok||!(await r.json()).ok)throw Error();
      stick.current=true;find("");keepSentNotes(text.replace(/\n/g," "),{id:coord.id,label:name});
      write("");reply(null);notify("Saved to Astra’s inbox");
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
    <header style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
      <strong style={{color:"#c9bdff"}}>✦ {name}</strong>
      {opus.map(c=><span key={c.id} style={{color:"#ffd595"}}>● {scrub(priv,c.model)} · RELAY96</span>)}
      <a data-preview-launch="" href="/test-servers" target="_blank" rel="noreferrer" style={{color:"#89dfc5",fontSize:12}}>Test servers</a>
      <input type="search" aria-label="Search messages" placeholder="Search" value={search} onChange={e=>{stick.current=true;find(e.target.value)}} style={{width:95,marginLeft:"auto"}}/>
    </header>
    <div ref={pane} role="log" aria-label="Messages" onScroll={e=>{const t=e.currentTarget;stick.current=t.scrollHeight-t.scrollTop-t.clientHeight<45}} style={{flex:1,minHeight:0,overflowY:"auto",display:"flex",flexDirection:"column",gap:10,paddingRight:4,overscrollBehavior:"contain"}}>
      {all.length>limit&&<button type="button" onClick={()=>{const el=pane.current,old=el?.scrollHeight??0;more(limit+40);requestAnimationFrame(()=>{if(el)el.scrollTop+=el.scrollHeight-old})}}>Earlier messages</button>}
      {!shown.length&&<span>{search?"No matches":"Messages will appear here."}</span>}
      {shown.map(r=>{
        const mine=r.who==="You",parent=r.from&&rows.find(x=>x.id===r.from);
        return <article key={r.id} data-message-id={r.id} style={{alignSelf:mine?"flex-end":"flex-start",maxWidth:"91%",flexShrink:0,overflowWrap:"anywhere"}}>
          <small style={{display:"block",color:"#a8bbd4",fontSize:10,textAlign:mine?"right":"left"}}>{scrub(priv,r.who)} · {clock(r.at)} · {scrub(priv,r.mark)}</small>
          <div style={{background:mine?"#155d59":"#233650",borderRadius:mine?"16px 16px 4px 16px":"16px 16px 16px 4px",padding:"8px 11px",whiteSpace:"pre-wrap"}}>
            {parent&&<div style={{borderLeft:"2px solid #70e1d4",marginBottom:5,paddingLeft:7,color:"#cfe1ec",fontSize:11}}>{scrub(priv,parent.who+" · "+parent.text.slice(0,90))}</div>}
            <MessageWords mine={mine}>{scrub(priv,r.text)}</MessageWords>
          </div>
          <button type="button" disabled={busy} onClick={()=>{reply({id:r.id,root:r.root,who:r.who,text:r.text.slice(0,130)});notify("");field.current?.focus()}} style={{fontSize:11}}>↩ Reply</button>
        </article>;
      })}
    </div>
    {quote&&<div data-quoted-note="" style={{borderLeft:"3px solid #7be7d3",paddingLeft:8,fontSize:11,overflowWrap:"anywhere"}}><button aria-label="Cancel reply" type="button" disabled={busy} onClick={()=>reply(null)} style={{float:"right"}}>✕</button>{scrub(priv,quote.who+" · "+quote.text)}</div>}
    <form onSubmit={send} style={{display:"flex",alignItems:"center",gap:5}}>
      <textarea ref={field} aria-label="Message Astra" placeholder={quote?"Reply…":"Message Astra…"} rows={2} value={draft} onChange={e=>{write(e.target.value);notify("")}} disabled={busy} onKeyDown={e=>{e.stopPropagation();if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit()}}} style={{flex:1,resize:"vertical",maxHeight:120}}/>
      <button type="submit" aria-label="Send to Astra" disabled={busy||!coord||!draft.trim()} style={{background:"#75e5cb",borderRadius:"50%",width:34,height:34,fontSize:19,color:"#122739"}}>↑</button>
    </form>
    <small role="status" style={{color:"#a8bbd4"}}>{notice||"Astra reads saved messages during an active turn."}</small>
  </section>;
}

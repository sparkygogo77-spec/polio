"use client";
import { inspectionChips, NoteUpload } from "./ModelNote";
import { usePromptPictures, picturesBody } from "../park/promptPictures";
import { MessageWords } from "../panel/MessageWords";
import { requestRound } from "@/features/previews/rounds";
import * as React from "react";
import { saveSmall } from "@/core/keepSmall";
import { useLive, usePrivate } from "../feed";
import { scrub } from "../privacy";
import { useTokenStore, useTokensLive } from "../graph/useTokens";
import { tok, type TokenChat } from "../graph/tokenLay";
import { dotsOf, doneWords } from "../coordpanel/taskDots";
import { chatsAbout, isOpen, pictureUrl, type LanesFeed } from "../lanes";
import type { Slide } from "../manager";
import { chooseIn, useSlides } from "@/features/hub/sandui/Questions";
import { CompactQuestion } from "../coordpanel/QuestionInChat";
import { LiveDock, noteStyle } from "../coordpanel/CoordGroupChat";
import { askRoundFor, wantRound } from "@/features/sandrounds/store";
import { Button } from "@/core/ui";
import { nowOf, type LiveChat } from "../replies/coordLive";
import { useAnswers } from "../replies/NoteTicks";
import { HELPER_ORIGIN } from "../context";
import { keepSentNotes, useSentNotes } from "../coordpanel/sentNotes";
import { astraName } from "../taskline/GroupChat";

type Reply = { id:string; root:string; who:string; text:string };
type GroupMsg = { from?:string; id:string; at:string; fromId:string; to:string; text:string };
type TargetKey = "neon" | "astra" | "group";
const sessionKey="astra.notes.compose.v1";
export const defaultTarget: TargetKey = "group";

export function badge(id?: string | null, label?: string | null) {
  const safeId = String(id ?? "");
  const safeLabel = String(label ?? safeId);
  if (safeId.startsWith("neon:")) return "✦ Astra · " + (safeLabel === safeId ? safeId.slice(5) : safeLabel);
  const name = safeId + " " + safeLabel;
  if (/neon|gemini/i.test(name)) return "⚡ Neon";
  if (/astra|codex|\bc96\b/i.test(name)) return "✦ Astra";
  if (/opus/i.test(name)) return "👑 Opus";
  if (/fable|\bc97\b/i.test(name)) return "👑 Fable";
  return safeLabel || "Agent";
}

type Chat = TokenChat & LiveChat & { contextPct?: number };
export function laneStatus(chat: Chat, now: number, contextPct?: number) {
  const live = nowOf(chat, now);
  return {
    running: !!live?.busy, doing: live?.doing,
    dots: dotsOf(chat, [], now).filter(d => !d.merge),
    tokens: chat.total, pct: chat.contextPct ?? contextPct,
  };
}

export function SenderUsage({id}:{id?:string|null}) {
  const safeId = String(id ?? "");
  const tokens = useTokenStore(s=>s.byId);
  const feed = useLive(s=>s.lanes.feed);
  const lane = React.useMemo(()=>{
    if (!safeId) return undefined;
    const people = feed?.coordinators?.flatMap(c=>c?.chats ?? []).filter(c=>c && !c.hidden && !c.archived);
    const key = safeId.toLowerCase();
    return people?.find(c=>c.id===safeId || c.code?.toLowerCase()===key)
      ?? people?.find(c=>(c.name ?? "").toLowerCase()===key || (key==="astra" && c.code==="C96"));
  },[feed,safeId]);
  if (!safeId) return null;
  const chat = tokens[safeId] ?? tokens[lane?.id ?? (safeId.toLowerCase()==="neon"?"antigravity-neon-1":"")];
  if (!chat) return null;
  const status = laneStatus(chat,Date.now(),lane?.contextPct);
  return <span className="text-plain tabular-nums"> · {tok(status.tokens)} tok{status.pct!=null && " · "+status.pct+"% ctx"}
    {status.running && <span className="animate-pulse rounded-full bg-up/10 px-1.5 text-up"> ● Running</span>}
  </span>;
}

export function LaneStrip() {
  useTokensLive();
  const tokens = useTokenStore(s => s.byId);
  const feed = useLive(s => s.lanes.feed), priv = usePrivate(s => s.on);
  const people = React.useMemo(() => new Map(feed?.coordinators?.flatMap(c => (c?.chats ?? []).filter(x=>x?.id).map(x => [x.id, x] as const))), [feed]);
  const now = Date.now();
  const lanes = Object.values(tokens).flatMap(chat => {
    if (!chat?.id) return [];
    const person = people.get(chat.id);
    if (person?.hidden || person?.archived) return [];
    const status = laneStatus(chat, now, person?.contextPct);
    return status.running || status.dots.length ? [{ id: chat.id, name: badge(chat.id, person?.code || person?.name), ...status }] : [];
  }).sort((a,b) => Number(b.running) - Number(a.running));
  if (!lanes.length) return null;
  return <div aria-label="Live lanes" className="flex shrink-0 gap-2 overflow-x-auto pb-1 text-plain">
    {lanes.map(l => <div key={l.id} data-live-lane={l.id} className="shrink-0 rounded-xl border border-border bg-panel px-2 py-1 text-fg" style={{maxWidth:"min(100%, 20rem)"}}>
      <div className="flex items-center gap-2">
        <b className="truncate">{scrub(priv,l.name)}</b>
        {l.running && <span className="rounded-full bg-up/10 px-1.5 text-up"><span className="animate-pulse">●</span> Running</span>}
        <span className="tabular-nums text-fg-muted">{tok(l.tokens)} tok{l.pct != null && " · "+l.pct+"% ctx"}</span>
      </div>
      {l.doing && <div className="truncate text-fg-muted">{scrub(priv,l.doing)}</div>}
      {!!l.dots.length && <details>
        <summary className="cursor-pointer text-accent">{doneWords(l.dots)} · Tasks</summary>
        <ul className="max-h-28 overflow-auto whitespace-normal">
          {l.dots.map(d => <li key={d.key} className="flex gap-1.5"><span aria-label={d.state} className={d.state==="completed"?"text-up":d.state==="in_progress"?"animate-pulse text-accent":"text-fg-muted"}>{d.state==="pending"?"○":"●"}</span>{scrub(priv,d.words)}</li>)}
        </ul>
      </details>}
    </div>)}
  </div>;
}

export function questionCards(feed: LanesFeed, slides: Slide[], tokens: Record<string, TokenChat>) {
  const unique = new Map(slides.filter(s=>s?.id).map(s => [s.id, s]));
  for (const d of feed.questions) {
    if (!d?.id) continue;
    if (!isOpen(d)) { unique.delete(d.id); continue; }
    if (!unique.has(d.id)) unique.set(d.id, {kind:"question", id:d.id, title:d.question, who:d.about, chat:d.about ? chatsAbout(feed,d.about)[0] : undefined, d});
  }
  return [...unique.values()].flatMap(s => {
    if (s.kind==="round" && s.r.chosen) return [];
    const options = s.kind==="round" ? s.r.options : s.d.options;
    const at = Date.parse(s.kind==="round" ? s.r.at || "" : s.d.asked || s.d.askedAt);
    const owner = (s.kind==="question" && s.d.owner) || s.chat?.id || (s.kind==="round" ? s.r.lane : s.d.about);
    const run = tokens[owner ?? '']?.turns?.findLast(t => t.at <= at);
    return [{s, owner, at, options, picture:options.find(o => o.picture)?.picture, model:options.find(o => o.glb), usage:run?.tokens}];
  }).sort((a,b) => (a.at || 0)-(b.at || 0));
}

function QuestionCard({card, base}: {card: ReturnType<typeof questionCards>[number]; base:string}) {
  const {s, owner, options, picture, model, usage} = card;
  const priv = usePrivate(s=>s.on);
  const [notice, say] = React.useState(""), [picked, pick] = React.useState<string[]>([]);
  const [busy, pending] = React.useState(false);
  const visual = !!model || !!picture || s.kind==="round";
  async function open() {
    if (model) {
      const {openAllTakes, optionsOf} = await import("../RoundSwap");
      const reason = openAllTakes(optionsOf(s).filter(o => o.key===model.key));
      if (reason) return say(reason);
      askRoundFor(s.id, model.key);
    } else {
      wantRound([]);
      askRoundFor(s.id, "");
      requestRound("rounds");
    }
  }
  const [expanded, setExpanded] = React.useState(false);
  const title = scrub(priv,s.title ?? "");
  return <article data-chat-question={s.id} className="min-w-0 shrink-0">
    <CompactQuestion title={title} src={picture ? pictureUrl(base,picture) : undefined}
      badge={scrub(priv,badge(owner,s.who))}
      hint={visual ? "Open in sandbox" : "Show question and options"}
      onOpen={visual ? open : ()=>setExpanded(!expanded)}>
      {options.map(o => visual
        ? <span key={o.key} title={scrub(priv,o.label ?? "")} className="rounded bg-accent-soft px-1.5 text-plain text-accent">{o.key}</span>
        : <Button key={o.key} size="xs" disabled={busy} aria-pressed={picked.includes(o.key)} variant={picked.includes(o.key)?"primary":"outline"}
            onClick={()=>pick(picked.includes(o.key)?picked.filter(k=>k!==o.key):s.kind==="question" && s.d.multi===false?[o.key]:[...picked,o.key])}>{o.key} · {scrub(priv,o.label ?? "")}</Button>)}
      {!visual && <Button size="xs" disabled={!picked.length || busy} onClick={async()=>{pending(true); const error=await chooseIn(s,picked.join(", ")); say(error || "Sent"); pending(false)}}>Send answer</Button>}
      <span className="text-plain text-fg-muted">{model?"3D model":picture?"Image":"Question"}{usage!=null && " · "+tok(usage)+" tok/run"}</span>
    </CompactQuestion>
    {expanded && <p className="break-words text-large">{title}</p>}
    {notice && <small role="status">{notice}</small>}
  </article>;
}

export function GroupQuestions({search=""}:{search?:string}) {
  const {slides,base} = useSlides();
  const feed = useLive(s=>s.lanes.feed), tokens = useTokenStore(s=>s.byId);
  const [count, setCount] = React.useState(2);
  const cards = React.useMemo(()=>feed ? questionCards(feed,slides,tokens).filter(c=>(c.s.title ?? "").toLowerCase().includes(search.toLowerCase())) : [],[feed,slides,tokens,search]);
  return <>
    {cards.length>count && <Button size="xs" onClick={()=>setCount(count+4)}>Earlier questions ({cards.length-count})</Button>}
    {cards.slice(-count).map(card=><QuestionCard key={card.s.id} card={card} base={base}/>)}
  </>;
}
const clean = (s:string) => s.replace(/^\[Thread [\w#-]+\]\s*/, "").replace(/^\[Reply [\w#-]+\]\s*/, "");
const thread = (s:string) => /^\[Thread ([\w#-]+)\]/.exec(s)?.[1];
const ref = (s:string) => /^\[Thread [\w#-]+\]\s*\[Reply ([\w#-]+)\]/.exec(s)?.[1];
const clock = (s:string) => new Date(s).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
export function Conversation({now}:{now:number}) {
  const feed=useLive(s=>s.lanes.feed), priv=usePrivate(s=>s.on);
  const tokens=useTokenStore(s=>s.byId);
  const answers=useAnswers(), sent=useSentNotes(s=>s.list);
  const people=feed?.coordinators?.flatMap(c=>c?.chats ?? []).filter(c=>c?.id&&!c.archived&&!c.hidden)??[];
  const astraCoord=people.find(c=>c.code==="C96");
  const neonCoord=people.find(c=>c.id==="antigravity-neon-1"||/\bneon\b/i.test(c.code??"")||/\bneon\b/i.test(c.name??""));
  const [whoTo,setWhoTo]=React.useState<TargetKey>(defaultTarget);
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
      if (old.draft || old.quote) {
        const target = old.target ?? localStorage.getItem("polio.notes.target.v1");
        if (target==="neon" || target==="astra") setWhoTo(target);
      }
    }catch{}
    ready(true);
  },[]);
  React.useEffect(()=>{if(loaded)saveSmall(sessionKey,JSON.stringify({draft,quote,target:whoTo}))},[draft,quote,whoTo,loaded]);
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
    const mine=sent.filter(n=>n?.id).map((n,i)=>({note:noteStyle(clean(n.text),i+1),id:n.id,sender:undefined,root:thread(n.text)||n.id,at:n.at,who:"You",text:clean(n.text),from:ref(n.text),mark:n.to?.label||"Saved",accent:"#155d59"}));
    const replies=(answers??[]).map(a=>{
      const parent=sent.find(n=>n.replyNumber===a.n||n.at===a.at);
      const isNeon=/^⚡?\s*Neon\b/i.test(a.words ?? "")||(a.chats ?? []).some(c=>typeof c==="string" && !c.startsWith("neon:") && /neon/i.test(c));
      const words=(a.words ?? "").replace(/^(?:Astra(?: A\d+)?|⚡?\s*Neon) · /i,"");
      const who=isNeon?"⚡ Neon":/^Astra\b/i.test(a.words)?"✦ "+astraName(a.words):badge(a.chats?.[0]||"Coordinator");
      return {note:undefined,id:"#"+a.n,root:thread(words)||(parent&&(thread(parent.text)||parent.id))||"#"+a.n,
        sender:a.chats?.[0],at:parent?.at?new Date(Date.parse(parent.at)+500).toISOString():a.at,who,text:clean(words),from:parent?.id||ref(words),mark:"#"+a.n+(a.done?"  ✓":""),accent:isNeon?"#143558":"#233650"};
    });
    const gc=groupMsgs.filter(m=>m?.id && (m.fromId || m.from)!=="j").map(m=>{
      const fromId=m.fromId || m.from || "";
      const who=badge(fromId);
      const isNeon=who.includes("Neon");
      return {note:undefined,id:"gc:"+m.id,root:"gc:"+m.id,at:m.at,who,sender:fromId,text:m.text ?? "",from:undefined,mark:"Group",accent:isNeon?"#143558":"#233650"};
    });
    return [...mine,...replies,...gc].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
  },[answers,sent,groupMsgs]);
  const all=rows.filter(r=>!search||(r.text+" "+r.who+" "+r.mark).toLowerCase().includes(search.toLowerCase()));
  const shown=all.slice(-limit);
  React.useLayoutEffect(()=>{
    const el=pane.current;
    if(el&&stick.current)el.scrollTop=el.scrollHeight;
  },[rows,search,whoTo,feed]);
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
      [data-notes-conversation] button:not(.tactile){color:#9fe8ef;cursor:pointer;background:transparent;border:0;font:inherit}
      [data-notes-conversation] button:not(.tactile):hover{color:#fff;text-decoration:underline}
      [data-notes-conversation] button:not(.tactile):disabled{cursor:default;opacity:.55}
      [data-notes-conversation] :is(input,textarea){border-radius:15px;padding:7px 10px;min-width:0;font:inherit;background:#16273d;color:#f5f8ff;border:1px solid #364a62}
    `}</style>
    <header style={{display:"flex",alignItems:"center",gap:5,flexWrap:"wrap"}}>
      {([["group","💬 All Group Chat","#c9bdff"],["neon","⚡ NEON","#60a5fa"],["astra",`✦ ${astraLabel}`,"#34e3a2"]] as const).map(([k,lbl,col])=>(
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
    {whoTo==="group" && <LiveDock/>}
    <div ref={pane} role="log" aria-label="Messages" onScroll={e=>{const t=e.currentTarget;stick.current=t.scrollHeight-t.scrollTop-t.clientHeight<45}} style={{flex:1,minHeight:0,overflowY:"auto",display:"flex",flexDirection:"column",gap:10,paddingRight:4,overscrollBehavior:"contain"}}>
      {all.length>limit&&<button type="button" onClick={()=>{const el=pane.current,old=el?.scrollHeight??0;more(limit+40);requestAnimationFrame(()=>{if(el)el.scrollTop+=el.scrollHeight-old})}}>Earlier messages</button>}
      {!shown.length&&whoTo!=="group"&&<span>{search?"No matches":"Messages will appear here."}</span>}
      {shown.map(r=>{
        const note=r.note, mine=!!note,parent=r.from&&rows.find(x=>x.id===r.from);
        return <article key={r.id} data-message-id={r.id} style={{alignSelf:mine?"flex-end":"flex-start",maxWidth:"91%",flexShrink:0,overflowWrap:"anywhere"}}>
          <small style={{display:"block",marginBottom:6,color:"#a8bbd4",fontSize:10,textAlign:mine?"right":"left"}}><b className="rounded-full bg-panel px-2 py-1 text-plain text-fg" style={{color:note?.color}}>{note && note.label+" · "}{scrub(priv,r.who)}</b> · {clock(r.at)} · {scrub(priv,r.mark)}{r.sender && <SenderUsage id={r.sender}/>}</small>
          <div style={{background:note?.background ?? r.accent,borderRadius:mine?"16px 16px 4px 16px":"16px 16px 16px 4px",padding:"10px 13px",whiteSpace:"pre-wrap",border:r.who==="⚡ Neon"?"1px solid var(--accent)":undefined}}>
            {parent&&<div style={{borderLeft:"2px solid #70e1d4",marginBottom:5,paddingLeft:7,color:"#cfe1ec",fontSize:11}}>{scrub(priv,parent.who+" · "+parent.text.slice(0,90))}</div>}
            <MessageWords mine={mine}>{scrub(priv,r.text)}</MessageWords>
          </div>
          <button type="button" disabled={busy} onClick={()=>{reply({id:r.id,root:r.root,who:r.who,text:r.text.slice(0,130)});notify("");field.current?.focus()}} style={{fontSize:11}}>↩ Reply</button>
        </article>;
      })}
      {whoTo==="group" && <GroupQuestions search={search}/>}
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

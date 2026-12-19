"use client";
import { useEffect, useState } from "react";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { byChat, catalog, destinations, type Preview } from "./catalog";
import { requestRound, wildlife, type Round } from "./rounds";
import s from "./servers.module.css";

const names = ["Orb spider", "Mammoth", "Crocodile", "Titanoboa", "Spider crab"];
const legacy = new Set(["player-wounds","game"]);
const helperList = HELPER_ORIGIN + "/lanes/file/sessions/test-servers.json";

async function readRounds(signal: AbortSignal) {
  const local = ["127.0.0.1","localhost"].includes(location.hostname);
  const options = {signal,credentials:"omit",cache:"no-store",redirect:"error"} as const;
  if (local) {
    const response = await fetch("/preview-catalog",{...options,headers:{"x-builder-previews":"1"}}).catch(()=>null);
    if (response?.ok && response.headers.get("content-type")?.includes("application/json"))
      return catalog(await response.json()).filter(p=>p.online && !legacy.has(p.id));
  }
  if (!local && location.origin !== "https://polio-two.vercel.app") return [];
  const response = await fetch(helperList,options);
  if (!response.ok) throw Error();
  const registered = catalog(await response.json()).filter(p=>p.online!==false && !legacy.has(p.id));
  // The Helper's registry can outlive a preview. Only check the validated, registered pages.
  const available = await Promise.all(registered.map(async p=>{
    try {
      const r = await fetch(p.url,{...options,method:"HEAD",mode:"no-cors",signal:AbortSignal.any([signal,AbortSignal.timeout(1800)])});
      return r.ok || r.type === "opaque";
    } catch { return false; }
  }));
  return registered.filter((_,i)=>available[i]);
}

export default function TestServers({close}:{close:()=>void}) {
  const [items,setItems] = useState<Preview[]>([]);
  const [selected,select] = useState("");
  const [refresh,reload] = useState(0);
  const [status,setStatus] = useState("");
  useEffect(()=>{
    const c = new AbortController();
    let timer = 0;
    async function sync() {
      try {
        const list = await readRounds(AbortSignal.any([c.signal,AbortSignal.timeout(6500)]));
        if(c.signal.aborted)return;
        setItems(list);setStatus(list.length ? "" : "No other chats running");
        select(old=>list.some(x=>x.id===old)?old:"");
      } catch {
        if(c.signal.aborted)return;
        setItems([]);select("");setStatus("Local previews unavailable");
      }
      if(!c.signal.aborted) timer=window.setTimeout(sync,30000);
    }
    void sync();
    return ()=>{c.abort();clearTimeout(timer)};
  },[refresh]);
  const groups=byChat(items), current=items.find(p=>p.id===selected);
  function play(key:Round){close();requestRound(key)}
  return <section data-chat-previews="" className={s.root}>
    <nav aria-label="Rounds by chat">
      <button aria-pressed={!current} onClick={()=>select("")}>Wounds</button>
      {groups.map(rows=><button key={rows[0]!.thread} aria-pressed={rows.some(p=>p.id===selected)}
        onClick={()=>select(rows[0]!.id)}>{rows[0]!.name}{rows.length>1?" · "+rows.length:""}</button>)}
      <button aria-label="Refresh rounds" onClick={()=>reload(n=>n+1)}>↻</button>
    </nav>
    {current ? <>
      <div className={s.actions}>{items.filter(p=>p.thread===current.thread).map(p=>
        <button key={p.id} aria-pressed={selected===p.id} onClick={()=>select(p.id)}>{p.name}</button>)}</div>
      <small>{current.update}</small>
      {current.embedded || current.online===null ? <iframe key={current.url} title={current.name} src={current.url}
        sandbox="allow-scripts allow-same-origin allow-pointer-lock" referrerPolicy="no-referrer"/> : null}
      <div className={s.actions}>{destinations(current).map(([label,url])=><a key={label} href={url} target="_blank" rel="noreferrer">Open {label} ↗</a>)}</div>
    </> : <>
      <h3>First-person shooting</h3>
      <div className={s.actions}>
        <button className={s.primary} data-play-wounds="" onClick={()=>play("wounds")}>Play with crocodile &amp; mammoth</button>
        <button onClick={()=>play("current")}>Use selected model</button>
      </div>
      <small>Click the world to look around. Click again to shoot, right-click to aim and press R to reload. Empty hands start with a 1911.</small>
      <div className={s.actions}>{wildlife.map((id,i)=><button key={id} data-target={id} onClick={()=>play(id)}>{names[i]}</button>)}</div>
      <small>Pick a creature to face it. Missing creatures join the same sandbox.</small>
      <small role="status">{status}</small>
    </>}
  </section>
}

"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight, Boxes, ExternalLink, RefreshCw, X } from "lucide-react";
import { HELPER_ORIGIN } from "@/features/agents/context";
import { byChat, catalog, destinations, type Preview } from "./catalog";
import s from "./servers.module.css";

const gallery = "http://127.0.0.1:39496/previews";
const helperList = HELPER_ORIGIN + "/lanes/file/sessions/test-servers.json";
const publicBuilder = "https://polio-two.vercel.app";
const when = (at: string) => new Date(at).toLocaleString(undefined, { month:"short", day:"numeric", hour:"numeric", minute:"2-digit" });
const keyOf = (p: Preview) => [p.id,p.thread,p.url,p.build].join("|");

export default function TestServers({compact = false}: {compact?:boolean}) {
  const [items, setItems] = useState<Preview[] | null>(null);
  const [source, setSource] = useState("Loading registered previews…");
  const [failed, setFailed] = useState(false);
  const [refresh, reload] = useState(0);
  const [chosen, choose] = useState("");
  const [view, change] = useState(0);
  const [show, setShow] = useState(false);
  useEffect(() => {
    let stopped = false, timer = 0;
    const local = location.hostname === "127.0.0.1" || location.hostname === "localhost";
    const controller = new AbortController();
    async function sync() {
      try {
        if (!local && location.origin !== publicBuilder) throw Error();
        const r = await fetch(local ? "/preview-catalog" : helperList, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(6500)]),
          headers: local ? { "x-builder-previews":"1" } : undefined,
          credentials:"omit", cache:"no-store", redirect:"error",
        });
        if (!r.ok || !r.headers.get("content-type")?.includes("application/json")) throw Error();
        const list = catalog(await r.json()).map((p) => {
          if (!local || p.online !== false) return p;
          try { return new URL(p.url).origin === location.origin ? { ...p, online: true } : p; } catch { return p; }
        });
        if (stopped) return;
        setItems(list);
        setSource(local ? "Local registry · Same list as Helper" : "Connected to Helper");
        setFailed(false);
        setShow(was => was && list.some(p => keyOf(p) === chosen && p.online !== false));
      } catch {
        if (stopped) return;
        setItems(null); setShow(false); setFailed(true);
        setSource(local ? "Open this page on the Builder test server." : "Start the Helper and allow local access in Builder.");
      }
      if (!stopped) timer = window.setTimeout(sync, 10000);
    }
    void sync();
    const resume = () => { if (!document.hidden) reload(n=>n+1); };
    document.addEventListener("visibilitychange",resume);
    return () => { stopped=true; clearTimeout(timer); controller.abort(); document.removeEventListener("visibilitychange",resume); };
  }, [refresh,chosen]);

  const groups = byChat(items ?? []);
  const current = items?.find(p => keyOf(p) === chosen) ?? (!chosen && items ? items.find(p => p.online) ?? items[0] : undefined);
  const views = current ? destinations(current) : [];
  const active = views[view] ?? views[0];
  const actionable = current && current.online !== false && active;
  function select(p: Preview) { setShow(false); choose(keyOf(p)); change(0); }
  return <section className={s.root} data-chat-previews="" onKeyDown={e=>e.stopPropagation()}>
    <header className={s.header}>
      <div><h1><Boxes size={20}/>Test servers</h1><small role="status">{source}</small></div>
      <div className={s.tools}>
        <a href={gallery} target="_blank" rel="noreferrer">Helper gallery <ArrowUpRight size={14}/></a>
        <button type="button" onClick={()=>reload(n=>n+1)} aria-label="Refresh test servers"><RefreshCw size={15}/></button>
      </div>
    </header>
    {failed ? <p className={s.empty}>Previews are unavailable. Reconnect and press Refresh.</p> :
      items?.length === 0 ? <p className={s.empty}>No chats have registered a test server yet.</p> :
      items ? <div className={s.body}>
      <nav aria-label="Previews by chat">
        <h2>{groups.length} {groups.length === 1 ? "chat" : "chats"} · {items.length} previews</h2>
        {groups.map((rows,n) => <div key={rows[0]!.thread} className={s.group}>
          <small>Chat {n+1}</small>
          {rows.map(p=><button key={keyOf(p)} data-preview={p.id} type="button" aria-pressed={current===p} onClick={()=>select(p)}>
            <span><i data-online={String(p.online)}/>{p.name}</span>
            <small>{p.online===false?"Offline":p.online===true?"Online":"Registered"} · {p.build?"Full Builder":new URL(p.url).pathname.startsWith("/builder")?"Builder":"Standalone"}</small>
          </button>)}
        </div>)}
      </nav>
      {current && active ? <article>
        <div className={s.title}><h2>{current.name}</h2><small>Updated {when(current.at)}</small></div>
        <p>{current.update}</p>
        <div className={s.actions}>
          {views.length > 1 && views.map(([label],i)=><button type="button" key={label} aria-pressed={view===i} onClick={()=>{change(i);setShow(false);}}>{label}</button>)}
        </div>
        {actionable ? <div className={s.actions}>
          {!compact && (current.embedded || current.build || current.online === null) && <button type="button" className={s.primary} onClick={()=>{choose(keyOf(current));setShow(!show);}}>{show?<><X size={15}/> Close preview</>:"Preview here"}</button>}
          <a href={active[1]} target="_blank" rel="noreferrer" data-open-preview="">Open {active[0]} <ExternalLink size={14}/></a>
        </div> : <p>This server is offline. Restart this chat’s test build to reconnect.</p>}
        {show && actionable && !compact ?
          <iframe title={current.name + " · " + active[0]} key={keyOf(current)+active[1]} src={active[1]} sandbox="allow-scripts allow-same-origin allow-pointer-lock" allowFullScreen referrerPolicy="no-referrer"/> :
          <div className={s.hint}>
            {current.build && <small>Build {current.build.slice(6)}</small>}
            <p>Changes run on this PC. Opening a preview leaves the public Builder unchanged.</p>
            {compact && <a href="/test-servers" target="_blank" rel="noreferrer">Full test server view <ArrowUpRight size={14}/></a>}
          </div>}
      </article> : <p className={s.empty}>This chat updated its build. Select the latest preview to open it.</p>}
    </div> : null}
  </section>;
}

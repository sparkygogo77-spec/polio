"use client";
import { useEffect, useRef, useState } from "react";
import { ignite, duration, type Run } from "./fire";
import s from "./singe.module.css";

export default function Singe(){
  const canvas=useRef<HTMLCanvasElement>(null);
  const [model,setModel]=useState("cinder");
  const [status,setStatus]=useState("Loading model…");
  const [part,setPart]=useState("");
  const [r,set]=useState<Run>({time:0,playing:false,wind:0,speed:1,ash:false});
  const state=useRef({...r});
  function change(p:Partial<Run>){set({...Object.assign(state.current,p)});}
  useEffect(()=>{
    const controller=new AbortController();
    setStatus("Loading model…");
    state.current.time=0;
    state.current.playing=false;
    ignite(canvas.current!,model,state.current,controller.signal,(name)=>{
      setPart(name);
      setStatus("");
      set({...state.current});
    }).catch(()=>{if(!controller.signal.aborted) setStatus("Couldn’t load this model. Check WebGL and reopen Singed.");});
    return ()=>controller.abort();
  },[model]);
  const end=duration(r);
  return <section className={s.lab} data-singe="">
    <div className={s.row}>
      {["cinder","villager"].map(m=><button key={m} aria-pressed={m===model} onClick={()=>setModel(m)}>{m==="cinder"?"Zombie":"Villager"}</button>)}
      <span style={{flex:1}}/>
      {["Singe","Incinerate"].map((name,i)=><button key={name} aria-pressed={r.ash===!!i}
        onClick={()=>change({ash:!!i,time:0,playing:false})}>{name}</button>)}
    </div>
    <div className={s.view}>
      <canvas ref={canvas} aria-label="Click the figure to ignite it. Drag to rotate and scroll to zoom."/>
      <small>{status|| (r.time===0?"Click anywhere on the body to ignite":part+" · "+(r.time===end?(r.ash?"Ash":"Singed"):r.playing?"Burning":"Paused"))}</small>
      <small>Drag to orbit · Scroll to zoom</small>
    </div>
    <fieldset disabled={!!status}>
      <div className={s.row}>
        <button onClick={()=>change({time:r.time>=end?0:r.time,playing:!r.playing})}>{r.playing?"Pause":r.time===end?"Replay":r.time?"Play":"Ignite"}</button>
        <button onClick={()=>change({time:0,playing:false})}>Reset</button>
        <input aria-label="Time" type="range" min="0" max={end} step=".01" value={r.time} onChange={e=>change({time:+e.target.value,playing:false})}/>
        <output>{r.time.toFixed(2)} / {end.toFixed(1)} s</output>
      </div>
      <div className={s.row}>
        {[.25,.5,1].map(speed=><button key={speed} aria-pressed={r.speed===speed} onClick={()=>change({speed})}>{speed}×</button>)}
        <label htmlFor="singe-drift">Wind</label>
        <input id="singe-drift" type="range" min="-2" max="2" step=".1" value={r.wind} onChange={e=>change({wind:+e.target.value})}/>
        <output>{r.wind.toFixed(1)}</output>
      </div>
    </fieldset>
  </section>;
}

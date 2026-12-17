"use client";
import * as React from "react";
import { FrameTrace, traces } from "./stage/frameTrace";
import type { ModelStage } from "./viewer";

export function FrameMeter({ stage }: { stage: () => ModelStage | null }) {
  const label = React.useRef<HTMLSpanElement>(null), graph = React.useRef<HTMLCanvasElement>(null);
  const [detail, setDetail] = React.useState(false);
  const info = React.useRef<HTMLSpanElement>(null);
  React.useEffect(() => {
    const trace = new FrameTrace();
    let current: ModelStage | null = null;
    const attach = () => {
      const next = stage();
      if (next === current) return;
      if (current && traces.get(current) === trace) traces.delete(current);
      current = next; trace.reset();
      if (current) traces.set(current, trace);
    };
    const reset = () => trace.reset();
    trace.paint = (fps, frames) => {
      const ctx = graph.current?.getContext("2d");
      if (!ctx || !label.current) return;
      label.current.textContent = fps + " fps";
      ctx.clearRect(0,0,144,36);
      frames.slice(-72).forEach((s,i,all) => {
        ctx.fillStyle = s.ms > 50 ? "#ff867c" : s.ms > 25 ? "#ffc964" : "#6ce9b2";
        const h = Math.min(36, Math.max(2, Math.round(s.ms * .46)));
        ctx.fillRect(2 * (72 - all.length + i),36-h,2,h);
      });
      const spikes = frames.filter(s => s.ms > 50).slice(-3).reverse();
      if (info.current) info.current.textContent = spikes.map(s => Math.round(s.ms)+"ms · "+(s.notes || "outside measured phases")).join("  /  ") || "No intervals over 50ms in recent frames";
    };
    attach();
    const timer = window.setInterval(attach, 1000);
    document.addEventListener("visibilitychange", reset);
    return () => {
      clearInterval(timer); document.removeEventListener("visibilitychange", reset);
      if (current && traces.get(current) === trace) traces.delete(current);
    };
  }, [stage]);
  return <button type="button" data-frame-meter="" aria-expanded={detail} onClick={()=>setDetail(d=>!d)}
    title="Scene updates per second. Red marks frame gaps over 50ms. Click for recent activity."
    style={{display:"inline-flex",alignItems:"center",gap:5,borderRadius:5,padding:"2px 6px",background:"#0e1725",color:"#deedff",fontSize:11,fontVariantNumeric:"tabular-nums",maxWidth:"100%",flexWrap:"wrap"}}>
    <span ref={label} style={{minWidth:41}}>– fps</span><canvas ref={graph} width={144} height={36} style={{width:72,height:18}} />
    <span ref={info} hidden={!detail} style={{maxWidth:320,whiteSpace:"normal",textAlign:"left"}}>Collecting frames…</span>
  </button>;
}

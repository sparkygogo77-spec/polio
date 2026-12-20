"use client";
import * as React from "react";
import {createPortal} from "react-dom";
import {Button} from "@/core/ui";
import {showsAt} from "@/features/models/float/store";
import {liveSessions} from "./model/lines";
import type {Mark3d} from "./model/session";
import {palette,widths,tools,clampWidth,touches,commit,undo,redo,type History,type Brush} from "./drawTools";

type Snapshot=ReturnType<Mark3d["saved"]>;
export function useModelBrush(){
  const [brush,set]=React.useState<Brush|null>(null);
  const [settings,change]=React.useState<Brush>({tool:"Pen",color:palette.Red,width:5});
  const history=React.useRef<{session:Mark3d;model:Mark3d["model"];steps:History<Snapshot>;version:number}|null>(null);
  const [message,say]=React.useState("");
  function apply(session:Mark3d,snapshot:Snapshot){
    session.clear();
    session.restore(snapshot);
  }
  // Camera changes also bump the renderer's version. Only invalidate history on note edits.
  function current(h:NonNullable<typeof history.current>){
    return h.version===h.session.getSnapshot().version ||
      JSON.stringify(h.steps.present)===JSON.stringify(h.session.saved());
  }
  function travel(forward:boolean){
    const h=history.current;
    if(!h||!h.session.alive()||h.model!==h.session.model)return;
    if(!current(h)){say("Model notes changed. Start a new stroke.");return}
    const steps=(forward?redo:undo)(h.steps);
    if(h.steps===steps)return;
    apply(h.session,steps.present);
    history.current={...h,steps:{...steps,present:h.session.saved()},version:h.session.getSnapshot().version};
    say("");
  }
  function draw(points:[number,number][],clear=false){
    if(!brush)return;
    const [x,y]=points[0]??[0,0];
    const session=clear?history.current?.session:liveSessions().find(s=>{
      const canvas=s.stage.renderer.domElement,r=canvas.getBoundingClientRect();
      return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom&&showsAt(canvas.closest("[data-float-model]")??canvas,x,y);
    });
    if(!session?.alive()||(clear&&session.model!==history.current?.model)){say("Draw on a model first");return}
    const h=history.current;
    const steps=h&&h.session===session&&h.model===session.model&&current(h)?h.steps:{past:[],present:session.saved(),future:[]};
    if(clear||brush.tool==="Eraser"){
      const snapshot=session.saved();
      let changed=false;
      for(const c of snapshot.corrections){
        c.strokes=c.strokes.filter(s=>{
          if(s.picked||!s.brush||(!clear&&!touches(session.projectedStroke(s.id),points,(brush.width+s.brush.width)/2+3)))return true;
          changed=true;
          return false;
        });
      }
      if(!changed){say("No brush strokes here");return;}
      snapshot.corrections=snapshot.corrections.filter(c=>c.strokes.length);
      apply(session,snapshot);
    }else if(!session.addStroke(points,brush.tool==="Arrow"?"arrow":"draw",brush)){
      say("Could not add this stroke. Check the model and its note limit.");return;
    }
    say("");
    history.current={session,model:session.model,version:session.getSnapshot().version,steps:commit(steps,session.saved())};
  }
  function update(patch:Partial<Brush>){
    const next={...settings,...patch};
    change(next);set(next);
  }
  const controls=<span className="relative" data-model-brush="">
    <Button size="xs" aria-pressed={!!brush} onClick={()=>set(brush?null:settings)}>Model brush</Button>
    {brush&&createPortal(<div data-markup-pass="" className="fixed left-1/2 top-[15vh] z-[120] flex w-96 max-w-[95vw] -translate-x-1/2 flex-wrap items-center gap-1 rounded-xl border border-border bg-panel p-2 text-plain text-fg shadow-xl">
      {tools.map(tool=><Button key={tool} size="xs" variant={tool===brush.tool?"primary":"ghost"} onClick={()=>update({tool})}>{tool}</Button>)}
      <div className="flex w-full items-center gap-1">{widths.map(width=><Button key={width} size="xs" aria-pressed={brush.width===width} onClick={()=>update({width})}>{width}px</Button>)}
        <input className="min-w-0 flex-1" aria-label="Line width" type="range" min={1} max={28} value={brush.width} onChange={e=>update({width:clampWidth(e.target.valueAsNumber)})}/>{brush.width}px</div>
      {Object.entries(palette).map(([name,color])=><Button size="xs" key={name} aria-label={name} title={name} style={{background:color}} className={"size-5 rounded-full border border-border "+(brush.color===color?"ring-2 ring-accent":"")} onClick={()=>update({color})}/>)}
      <input type="color" aria-label="Custom brush color" value={brush.color} onChange={e=>update({color:e.target.value})}/>
      <div className="flex w-full gap-1">
        <Button size="xs" onClick={()=>travel(false)}>Undo</Button><Button size="xs" onClick={()=>travel(true)}>Redo</Button>
        <Button size="xs" title="Clear model brush strokes on the last model" onClick={()=>draw([],true)}>Clear</Button>
        <Button size="xs" className="ml-auto" onClick={()=>set(null)}>Done</Button>
      </div>{message}
    </div>,document.body)}
  </span>;
  return {brush,controls,draw,travel,close:()=>set(null)};
}

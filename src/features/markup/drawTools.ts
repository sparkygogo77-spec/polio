import {smoothInk,type InkPt as Point} from "./smoothInk";
export const widths=[2,5,10,18];
export const palette={Red:"#ff3030",Orange:"#ff8500",Yellow:"#ffed00","Neon Green":"#39ff14",Cyan:"#00ffff",Blue:"#246bff",Purple:"#923aff",Magenta:"#ff00bf",White:"#ffffff",Black:"#000000"};
export const tools=["Pen","Line","Arrow","Rectangle","Ellipse","Eraser"] as const;
export type Brush={tool:typeof tools[number];width:number;color:string};
export const clampWidth=(n:number)=>Number.isFinite(n)?Math.min(28,Math.max(1,n)):5;
export function geometry(tool:Brush["tool"],points:Point[]):Point[]{
  if(points.length<2)return points;
  const a=points[0]!,b=points.at(-1)!;
  const [x,y]=a,[u,v]=b;
  switch(tool){
    case "Line":case "Arrow":return [a,b];
    case "Rectangle":return [a,[u,y],b,[x,v],a];
    case "Ellipse":return Array.from({length:65},(_,i)=>{
      const t=i%64*Math.PI/32;
      return [(x+u+(u-x)*Math.cos(t))/2,(y+v+(v-y)*Math.sin(t))/2];
    });
    default:return smoothInk(points);
  }
}
export function touches(stroke:Point[],eraser:Point[],radius:number){
  return stroke.some(([x,y])=>eraser.some(([u,v],i)=>{
    const [a,b]=eraser[i-1]??[u,v],dx=u-a,dy=v-b;
    const t=Math.min(1,Math.max(0,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
    return Math.hypot(a+t*dx-x,b+t*dy-y)<=radius;
  }));
}
export type History<T>={past:T[];present:T;future:T[]};
export function commit<T>(h:History<T>,value:T):History<T>{
  return {past:[...h.past.slice(-29),h.present],present:value,future:[]};
}
export function undo<T>(h:History<T>):History<T>{
  return h.past.length?{past:h.past.slice(0,-1),present:h.past.at(-1)!,future:[h.present,...h.future]}:h;
}
export function redo<T>(h:History<T>):History<T>{
  return h.future.length?{past:[...h.past,h.present],present:h.future[0]!,future:h.future.slice(1)}:h;
}

// Covers: src/features/agents/coordpanel/RedundantPruner.tsx, src/features/agents/inspo/InspoCard.tsx, src/features/markup/drawTools.ts, src/features/whatsnew/WhatsNew.tsx
// node --import ./tests/lib/ts-resolve.mjs tests/cpanel-clean.mjs
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";
import * as React from "react";
import * as jsx from "react/jsx-runtime";
import {renderToStaticMarkup as render} from "react-dom/server";
import {JSDOM} from "jsdom";
import {createRoot} from "react-dom/client";
const draw=await import("../src/features/markup/drawTools.ts");
const wiki=await import("../src/features/agents/inspo/inspoRegistry.ts");
const news=await import("../src/features/whatsnew/registry.ts");
import "./cpanel-polish.mjs";

const storage=new Map();
globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};
const modules={react:React,"react/jsx-runtime":jsx,"react-dom":{createPortal:children=>children},
  "@/core/ui":{Button:"button"},"@/core/shell/workspacePages":{useWorkspacePages:f=>f({shown:false,active:null})},"../context":{HELPER_ORIGIN:"http://helper"},"./inspoRegistry":wiki};
function client(path){
  const source=readFileSync(new URL("../src/features/"+path+".tsx",import.meta.url),"utf8");
  const out={};
  const code=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  new Function("exports","require",code)(out,k=>modules[k]??{});
  return out;
}
const layout=client("agents/coordpanel/RedundantPruner");
assert.equal(layout.readMaxAstraLanes(),4);
globalThis.window={dispatchEvent(){}};
let sent;
globalThis.fetch=async (url,opts)=>{sent=[url,opts.method,JSON.parse(opts.body)]};
for(const [n,want] of [[0,1],[2,2],[3,3],[5,4],[NaN,4]]){
  layout.setMaxAstraLanes(n);
  assert.equal(layout.readMaxAstraLanes(),want);
  assert.deepEqual(sent,["http://helper/lanes/settings","POST",{maxParallelAstraLanes:want}]);
}
assert.deepEqual([12,101,160,NaN].map(layout.clampZoom),[70,101,130,100]);
const boxes=[{key:"A"},{title:" Stats "},{key:"A"},{title:"stats"},{key:"A"},{}];
const extra=layout.findRedundantPanels(boxes);
assert.deepEqual(extra,boxes.slice(2,5));
assert.deepEqual(layout.findRedundantPanels(boxes.filter(b=>!extra.includes(b))),[]);
assert.deepEqual(draw.widths,[2,5,10,18]);
assert.deepEqual([0,7,40].map(draw.clampWidth),[1,7,28]);
assert.equal(new Set(Object.values(draw.palette)).size,10);
const points=[[0,0],[5,7],[20,30]];
for(const t of ["Line","Arrow"])assert.deepEqual(draw.geometry(t,points),[[0,0],[20,30]]);
assert.deepEqual(draw.geometry("Rectangle",points),[[0,0],[20,0],[20,30],[0,30],[0,0]]);
const oval=draw.geometry("Ellipse",points);
assert.deepEqual(oval[0],oval.at(-1));
assert.deepEqual(oval[0],[20,15]);
assert.ok(draw.touches(points,[[5,0],[5,20]],2));
assert.ok(!draw.touches(points,[[100,0]],2));
const h=draw.commit({past:[],present:[],future:[]},points);
assert.deepEqual(draw.undo(h).present,[]);
assert.deepEqual(draw.redo(draw.undo(h)),h);
assert.deepEqual(draw.commit(draw.undo(h),[]).future,[]);
const card=client("agents/inspo/InspoCard");
assert.match(wiki.matchInspo("iron-man-mark-7.glb").title,/VII/);
assert.match(wiki.matchInspo("Doctor Doom mask").title,/Mask/);
const item=wiki.matchInspo("AK_74U.glb");
assert.match(render(React.createElement(card.InspoWikiCard,{modelId:item.id})),/data-inspo/);
assert.match(render(React.createElement(card.Reference,{item})),/Swap .* Edit Inspo/);
wiki.setManifest({items:[{id:item.id,title:"Manifest title"}]});
assert.equal(wiki.matchInspo(item.id,wiki.registry()).title,"Manifest title");
wiki.saveInspo({...item,title:"Corrected"});
assert.equal(wiki.matchInspo(item.id,wiki.registry()).title,"Corrected");
assert.match(storage.get("polio.inspo.overrides.v1"),/Corrected/);
const dom=new JSDOM('<main></main><section data-allinone-box="live"></section><section data-allinone-box="live"></section>',{url:"http://localhost/"});
globalThis.window=dom.window;
globalThis.document=window.document;
globalThis.MutationObserver=window.MutationObserver;
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const root=createRoot(document.querySelector("main"));
const mount=async (Component,props)=>React.act(async()=>root.render(React.createElement(Component,props)));
const click=async label=>React.act(async()=>{
  const button=[...document.querySelectorAll("button")].find(b=>b.textContent.includes(label));
  assert.ok(button,label);
  button.click();
});
await mount(layout.LayoutControls);
await click("Prune 1");
assert.equal(document.querySelectorAll("[data-pruned]").length,1);
await click("Restore panels");
assert.equal(document.querySelectorAll("[data-pruned]").length,0);
await mount(card.InspoWikiCard,{modelId:item.id});
await React.act(async()=>document.querySelector("[data-inspo]").dispatchEvent(new window.MouseEvent("mouseover",{bubbles:true})));
await React.act(async()=>document.querySelector("[data-inspo]").dispatchEvent(new window.MouseEvent("pointerover",{bubbles:true})));
assert.equal(document.querySelector("aside h3").textContent,"Corrected");
await click("Swap");
assert.ok(document.querySelector("form input"));
const state={queue:[],done:[],replay:false};
let started=0;
state.startNew=()=>{started++;state.queue=news.WHATS_NEW.slice(0,3).map(e=>e.id)};
Object.assign(modules,{"@/features/studio/board/store":{useStudio:{getState:()=>({})}},"next/navigation":{usePathname:()=>"/"},"./registry":{...news,onScreen:()=>null},
  "./summary":await import("../src/features/whatsnew/summary.ts"),
  "./corner":{...await import("../src/features/whatsnew/corner.ts"),useNewsSpot:()=>({}),useFoldForPanel(){}},
  "./store":{autoAllowed:()=>true,useWhatsNew:Object.assign(f=>f(state),{getState:()=>state})}});
const whats=client("whatsnew/WhatsNew");
assert.deepEqual(["/","/builder","/builder/a","/studio/design","/home","/api","/phone","/builderish"].map(whats.builderRoute),[true,true,true,true,true,false,false,false]);
window.setTimeout=fn=>{fn();return 1};
await mount(whats.WhatsNew);
assert.equal(started,1);
await mount(whats.WhatsNew);
/* Home starts folded to the pill (shouldAutoExpandNews), so the list is one press away. */
assert.match(document.body.textContent,/New \(3 updates\)/);
assert.ok(!document.body.textContent.includes("Mark all seen"));
await click("What's New");
const summary=document.body.textContent;
assert.match(summary,/Mark all seen/);
for(const e of news.WHATS_NEW.slice(0,3))assert.ok(summary.includes(e.text));
await click("Hide");
assert.ok(!document.body.textContent.includes("Mark all seen"));
assert.match(document.body.textContent,/New \(3 updates\)/); /* the pill counts "3 updates" now */
await React.act(async()=>root.unmount());
dom.window.close();
console.log("PASS lane settings, zoom, duplicates, brush history, inspiration overrides and unseen summaries");

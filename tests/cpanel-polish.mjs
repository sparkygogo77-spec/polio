// Covers: src/features/agents/coordpanel/QuestionInChat.tsx, src/features/agents/coordpanel/CoordGroupChat.tsx, src/features/agents/cpages/Conversation.tsx, src/features/agents/cpages/AllInOneCoordPanel.tsx, src/features/sandrounds/RoundUi.tsx
// node --import ./tests/lib/ts-resolve.mjs tests/cpanel-polish.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as React from "react";
import * as jsx from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import "./lib/ts-resolve.mjs";
const prefs=await import("../src/features/agents/panel/textPrefs.ts");
const dots=await import("../src/features/agents/coordpanel/taskDots.ts");
const live=await import("../src/features/agents/replies/coordLive.ts");
const graph=await import("../src/features/agents/graph/tokenLay.ts");
const lanes=await import("../src/features/agents/lanes.ts");
const titles=await import("../src/features/agents/desktopTitle.ts");
const compactPanel=await import("../src/features/agents/panel/compact.ts");
const senders=await import("../src/features/agents/coordpanel/senderName.ts"), groupModel=await import("../src/features/agents/coordpanel/groupChatModel.ts");

const now = Date.now(), at = new Date(now).toISOString();
const ids = ["antigravity-neon-1", "neon:alpha", "neon:beta"];
const byId = Object.fromEntries(ids.map((id,i)=>[id,{
  id, total: 100+i, at:now, steps:[{at:now,what:"Review",kind:"think"}],
  turns:[{at:now-30,tokens:31+i},{at:now+30,tokens:999}],
  plan:{at:now,done:false,items:[{content:"Inspect "+id,status:"in_progress"}]},
}]));
const feed = {coordinators:[{chats:ids.map((id,i)=>({id,name:id,contextPct:40+i}))}],
  questions:[{id:"words",question:"Which?",about:"",answer:"",options:[{key:"A",label:"First"}]},
    {id:"answered",answer:"A"},{id:"closed",answer:"",closed:true}]};
const round = {kind:"round",id:"model",title:"Select a model",who:"Astra",
  r:{at,lane:ids[1],options:[{key:"A",glb:"a.glb"},{key:"B",glb:"b.glb"}]}};
const slides = [round,round,{...round,id:"chosen",r:{...round.r,chosen:"A"}},
  {kind:"question",id:"image",title:"Image?",who:"Neon",d:{asked:at,about:ids[0],options:[{key:"A",picture:"demo.png"}]}}];

// Compile the actual client components in memory. Substitute the browser stores and
// network hooks so both entry points can be rendered without a running Helper.
const modules = {
  "../coordpanel/senderName":senders, "./senderName":senders, "../coordpanel/groupChatModel":groupModel, "./groupChatModel":groupModel,
  "../since":{sinceStart:()=>({}),pollHelper:()=>()=>{},readSince:async()=>null},
  "./UsageStrip":{useUsageFeed:()=>({raw:null,index:new Map()}),UsageStrip:()=>null}, "../coordpanel/UsageStrip":{useUsageSnapshot:()=>({})},
  "../panel/textPrefs":prefs,
  "../panel/MessageWords":{MessageWords:({children})=>children},
  react:React, "react/jsx-runtime":jsx, "../graph/tokenLay":graph, "../lanes":lanes,
  "../cpages/agentchats/store":{deskTitleOf:titles.exactDesktopTitle}, "./agentchats/store":{deskTitleOf:titles.exactDesktopTitle},
  "../desktopTitle":titles, "../park/VoicePromptButton":{VoicePromptButton:()=>null}, "./files/DocOver":{openDoc(){}}, "../coordpanel/files/DocOver":{openDoc(){}},
  "../coordpanel/taskDots":dots, "../replies/coordLive":live,
  "../graph/useTokens":{useTokensLive(){},useTokenStore:f=>f({byId})},
  "../feed":{useLive:f=>f({lanes:{feed}}),usePrivate:f=>f({on:false})},
  "../privacy":{scrub:(_,s)=>s}, "../coordpanel/sentNotes":{loadSentNotes(){},useSentNotes:f=>f({list:[]})},
  "../park/promptPictures":{usePromptPictures:()=>({})}, "./ModelNote":{NoteUpload:()=>null},
  "../replies/NoteTicks":{useAnswers:()=>[]}, "../taskline/GroupChat":{astraName:()=>"Astra"},
  "@/features/hub/sandui/Questions":{useSlides:()=>({slides,base:""})},
  "@/core/ui":{Button:"button",VirtualList:({items,renderItem})=>items.map((x,i)=>React.createElement(React.Fragment,{key:i},renderItem(x,i)))}, "./PcLanesBox":{PcLanesBox:()=>null},
  "@/features/home/helperWatch":{useHelperWatch:f=>f({}),watchHelper:()=>()=>{}}, "../panel/compact":compactPanel, "@/features/rounds/AskPic":{AskPic:"img"},
};
function load(name) {
  const src = readFileSync(new URL("../src/features/agents/cpages/"+name+".tsx",import.meta.url),"utf8");
  const {outputText} = ts.transpileModule(src,{compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}});
  const out = {};
  new Function("exports","require",outputText)(out,key=>modules[key]??{});
  return out;
}
Object.assign(modules, {
  "../inbox/BoardLookBar": {useTextZoom:()=>1},
  "../shownOption": {useShownOption:f=>f({})},
  "../chatTone": {useChatColour:()=>null},
  "@/features/agents/park/promptPictures": {useDraft:()=>["",()=>{}], usePromptPictures:()=>({})},
  "../RoundSwap": {optionsOf:s=>(s.d??s.r).options,pickPicture:s=>(s.d??s.r).options[0]?.picture},
});
modules["./tokenCostModel"]=await import("../src/features/agents/coordpanel/tokenCostModel.ts");
modules["./swarmStackModel"]=await import("../src/features/agents/coordpanel/swarmStackModel.ts");
modules["./FullReportDrawer"]=modules["../coordpanel/FullReportDrawer"]=load("../coordpanel/FullReportDrawer");
modules["./UnifiedGroupDeck"]=modules["../coordpanel/UnifiedGroupDeck"]=load("../coordpanel/UnifiedGroupDeck");
modules["./modelUsage"]=await import("../src/features/agents/cpages/modelUsage.ts");
modules["../coordpanel/RedundantPruner"]=load("../coordpanel/RedundantPruner");
modules["../inspo/InspoCard"]={InspoWikiCard:({children})=>children};
const questions = modules["../coordpanel/QuestionInChat"] = load("../coordpanel/QuestionInChat");
const compact = renderToStaticMarkup(React.createElement(questions.QuestionInChat,{
  slides:[{...slides.at(-1),d:{options:Array.from("ABCD",key=>({key,label:key,picture:"missing.png"}))}}],
  openAt:null,
}));
assert.match(compact,/data-compact-question/);
assert.match(compact,/width="28" height="28"/);
assert.match(compact,/class="line-clamp-2 break-words">Image\?/);
assert.match(compact,/⚡ Neon/);
assert.match(compact,/Open ↗/);
assert.equal(compact.match(/data-chat-question-letter=/g).length,4);
assert.doesNotMatch(compact,/data-chat-question-own/);
const thumbnail = src => questions.CompactQuestion({src}).props.children[0];
const img = {hidden:false};
thumbnail("missing.png").props.onError({currentTarget:img});
assert.equal(img.hidden,true);
assert.ok(!thumbnail(undefined));
// Both modules reference each other through functions called after initialization.
modules["../coordpanel/CoordGroupChat"] = {};
const chat = modules["./Conversation"] = load("Conversation");
modules["../cpages/Conversation"] = chat;
modules["./QuestionInChat"] = questions;
const group = Object.assign(modules["../coordpanel/CoordGroupChat"], load("../coordpanel/CoordGroupChat"));
const hub = renderToStaticMarkup(React.createElement(group.CoordGroupChat));
assert.equal(hub.match(/data-compact-question=/g).length,3);
assert.ok(hub.indexOf("data-live-thinking") < hub.indexOf("data-compact-question"));
const dock = renderToStaticMarkup(React.createElement(group.LiveDock,{
  profiles:[{id:"claude",name:"Claude",state:"work",statusLine:"Checking the build"}],
}));
assert.match(dock,/data-live-thinking/);
/* Since C131 a chat whose only name is its family goes by its model: "Claude" is drawn as Opus. */
assert.match(dock,/👑 Opus · Checking the build/);
assert.match(dock,/⚡ Neon · Thinking · Review/);
assert.match(dock,/data-chat-panes/);
assert.ok(dock.indexOf("data-live-thinking") < dock.indexOf("data-live-lane"));
const numbered = group.groupNotes(Array.from({length:6},(_,i)=>({id:String(i),fromId:"j",text:"note"})));
assert.deepEqual([...numbered.values()].map(n=>n.color),["#facc15","#38bdf8","#f472b6","#a3e635","#c084fc","#fb923c"]);
assert.equal(group.noteStyle("N4: keep it",1).color,"#a3e635");
assert.equal(group.groupNotes([{id:"unknown",text:"test"}]).size,0);
for(const font of prefs.FONT_ORDER) {
  const colors=Array.from({length:10},(_,i)=>group.noteStyle("",i+1,font).color);
  assert.equal(new Set(colors).size,10);
  assert.deepEqual(colors,prefs.NOTE_PALETTES[font]);
  assert.equal(group.noteStyle("N11",5,font).color,colors[0]);
}
const events=[{kind:"think"},{kind:"tool",what:"Reading data"},{kind:"tool",text:"Editing files"},{kind:"bash",what:"npm run typecheck"},{kind:"error"}];
for(const [i,t] of group.triggers.entries()) assert.deepEqual(group.filterStatusEvents(events,[t]),[events[i]]);
assert.deepEqual(group.filterStatusEvents(events,[]),[]);
const quick=(ms,fromId="j")=>({fromId,at:new Date(now+ms).toISOString()});
const groups=chat.groupConsecutiveNotes([quick(0),quick(90000),quick(180001),quick(180002,"neon:alpha"),quick(180003)]);
assert.deepEqual(groups.map(g=>g.rows.length),[2,1,1,1]);
assert.equal(groups[0].at,quick(90000).at);
byId[ids[0]].startedAt=now-2;
byId[ids[1]].startedAt=now-1;
byId[ids[2]].startedAt=now-3;
const stack=renderToStaticMarkup(React.createElement(chat.LaneStrip,{enabled:[]}));
assert.deepEqual([...stack.matchAll(/data-live-lane="([^"]+)"/g)].map(m=>m[1]),[ids[2],ids[0],ids[1]]);
assert.doesNotMatch(stack,/Review/);
assert.match(stack,/flex flex-col gap-2/);
assert.match(stack,/<details open/);
/* The live rows, their triggers with them, stand behind the group chat's Live key in a narrow panel (its first draw). */
assert.match(dock,/Status Triggers/);
assert.match(hub,/aria-expanded="false"[^>]*>Live</);
assert.match(compact,/Reply/);
/* The panel's chat box opens on the coordinators now; its other view is the conversation checked below, so it is drawn on that one. */
modules.react={...React,useState:first=>React.useState(first==="agents"?"notes":first)};
const {AllInOneCoordPanel} = load("AllInOneCoordPanel");
modules.react=React;
modules["../coordpanel/sentNotes"].useSentNotes = f=>f({list:[{id:"saved",text:"N4: keep it",at}]});
modules["../replies/NoteTicks"].useAnswers = ()=>[{n:1,words:"Hello",chats:null,at}];
/* A wide panel: the size is only measured in a browser, and until then the header draws narrow with its rows folded. */
modules["../coordpanel/CoordGroupChat"].useChatHeader = () => ({ref:{current:null},compact:false,toggle:()=>null,options:true,live:true});
const notes = renderToStaticMarkup(React.createElement(chat.Conversation,{now}));
const panel = renderToStaticMarkup(React.createElement(AllInOneCoordPanel));
assert.match(notes,/aria-pressed="true"[^>]*>💬 All Group Chat/);
assert.match(notes,/#a3e635">N4 · You/);
assert.match(notes,/Send to all coordinators/);
assert.equal(panel.match(/data-allinone-box="(\w+)"/)[1],"groupchat");
for (const html of [notes,panel]) {
  assert.match(html,/data-live-thinking/);
  assert.match(html,/<details[^>]*data-chat-panes/);
  assert.equal(html.match(/data-compact-question=/g)?.length,2);
  assert.ok(html.indexOf("data-live-thinking") < html.indexOf("data-compact-question"));
  for (const [i,id] of ids.entries()) {
    assert.ok(html.includes("Inspect "+id));
    assert.ok(html.includes((100+i)+" tok · "+(40+i)+"% ctx"));
  }
  assert.match(html,/⚡ Neon/);
  assert.match(html,/✦ Astra/);
  assert.match(html,/Running/);
  assert.match(html,/3D model · 32 tok\/run/);
  assert.match(html,/src="\/demo.png"/);
  assert.match(html,/Open in sandbox/);
}
modules["../coordpanel/sentNotes"].useSentNotes = f=>f({list:[
  {id:"n1",text:"N70 first",at},{id:"n2",text:"N71 second",at},
]});
modules["../replies/NoteTicks"].useAnswers = ()=>[];
const folded=renderToStaticMarkup(React.createElement(chat.Conversation,{now}));
assert.match(folded,/N70–N71 · 2 notes/);
assert.match(folded,/aria-expanded="false"/);
assert.match(folded,/N70 first/);
assert.match(folded,/N71 second/);
assert.match(folded,/Group Chat font and palette/);
const noTelemetry={...byId};
for(const id of ids) delete byId[id];
const idle=renderToStaticMarkup(React.createElement(group.LiveDock));
assert.doesNotMatch(idle,/data-live-lane|data-chat-panes/);
assert.match(idle,/Show idle \(3\)/);
for(const state of ["work","busy","running"]){
  const active=renderToStaticMarkup(React.createElement(group.LiveDock,{profiles:[{id:ids[0],state}]}));
  assert.match(active,/data-live-lane="antigravity-neon-1"/);
  assert.doesNotMatch(active,/data-live-lane="neon:alpha"/);
}
Object.assign(byId,noTelemetry);
const cards = chat.questionCards(feed,slides,byId);
assert.deepEqual(cards.map(c=>c.s.id),["words","model","image"]);
assert.equal(cards[1].usage,32);
assert.equal(cards[1].model.glb,"a.glb");
assert.deepEqual(cards[1].options.map(o=>o.key),["A","B"]);
assert.equal(cards[2].picture,"demo.png");
assert.equal(cards[0].usage,undefined);
assert.equal(chat.badge(undefined), "Agent");
assert.equal(chat.badge(null, "⚡ Neon"), "⚡ Neon");
assert.equal(renderToStaticMarkup(React.createElement(chat.SenderUsage, { id: undefined })), "");
console.log("PASS compact questions, triggers, chronological lanes, lead fallback, ten-color palettes, grouped notes, usage, dotted tasks and both chat views");

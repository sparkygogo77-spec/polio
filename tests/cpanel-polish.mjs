// Covers: src/features/agents/coordpanel/QuestionInChat.tsx, src/features/agents/coordpanel/CoordGroupChat.tsx, src/features/agents/cpages/Conversation.tsx, src/features/agents/cpages/AllInOneCoordPanel.tsx, src/features/sandrounds/RoundUi.tsx
// node --import ./tests/lib/ts-resolve.mjs tests/cpanel-polish.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as React from "react";
import * as jsx from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import * as dots from "../src/features/agents/coordpanel/taskDots.ts";
import * as live from "../src/features/agents/replies/coordLive.ts";
import * as graph from "../src/features/agents/graph/tokenLay.ts";
import * as lanes from "../src/features/agents/lanes.ts";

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
  "../panel/MessageWords":{MessageWords:({children})=>children},
  react:React, "react/jsx-runtime":jsx, "../graph/tokenLay":graph, "../lanes":lanes,
  "../coordpanel/taskDots":dots, "../replies/coordLive":live,
  "../graph/useTokens":{useTokensLive(){},useTokenStore:f=>f({byId})},
  "../feed":{useLive:f=>f({lanes:{feed}}),usePrivate:f=>f({on:false})},
  "../privacy":{scrub:(_,s)=>s}, "../coordpanel/sentNotes":{useSentNotes:f=>f({list:[]})},
  "../park/promptPictures":{usePromptPictures:()=>({})}, "./ModelNote":{NoteUpload:()=>null},
  "../replies/NoteTicks":{useAnswers:()=>[]}, "../taskline/GroupChat":{astraName:()=>"Astra"},
  "@/features/hub/sandui/Questions":{useSlides:()=>({slides,base:""})},
  "@/core/ui":{Button:"button"}, "@/features/rounds/AskPic":{AskPic:"img"},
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
const questions = modules["../coordpanel/QuestionInChat"] = load("../coordpanel/QuestionInChat");
const compact = renderToStaticMarkup(React.createElement(questions.QuestionInChat,{
  slides:[{...slides.at(-1),d:{options:Array.from("ABCD",key=>({key,label:key,picture:"missing.png"}))}}],
  openAt:null,
}));
assert.match(compact,/data-compact-question/);
assert.match(compact,/width="28" height="28"/);
assert.match(compact,/class="truncate">Image\?/);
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
  profiles:[{id:"claude",name:"Claude",statusLine:"Checking the build"}],
}));
assert.match(dock,/data-live-thinking/);
assert.match(dock,/Claude · Checking the build/);
assert.match(dock,/⚡ Neon · Thinking · Review/);
assert.match(dock,/data-chat-panes/);
assert.ok(dock.indexOf("data-live-thinking") < dock.indexOf("data-live-lane"));
const numbered = group.groupNotes(Array.from({length:6},(_,i)=>({id:String(i),fromId:"j",text:"note"})));
assert.deepEqual([...numbered.values()].map(n=>n.color),["#facc15","#38bdf8","#f472b6","#a3e635","#c084fc","#facc15"]);
assert.equal(group.noteStyle("N4: keep it",1).color,"#a3e635");
assert.equal(group.groupNotes([{id:"unknown",text:"test"}]).size,0);
const {AllInOneCoordPanel} = load("AllInOneCoordPanel");
modules["../coordpanel/sentNotes"].useSentNotes = f=>f({list:[{id:"saved",text:"N4: keep it",at}]});
modules["../replies/NoteTicks"].useAnswers = ()=>[{n:1,words:"Hello",chats:null,at}];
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
console.log("PASS compact questions, thumbnail errors, thinking, note colors, group defaults, live usage and dotted tasks in both views, open question previews, run tokens and null-safe badges");

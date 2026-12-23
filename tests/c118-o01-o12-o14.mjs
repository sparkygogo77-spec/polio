import "./lib/node-ts.mjs";
import assert from "node:assert/strict";
import * as THREE from "three";

/* ---- SKIPPED: O12, the sandbox slam ---- the slam is tested by tests/c129-slide-slam.mjs */
const SKIP_SLAM = true;
if (SKIP_SLAM) console.log("skipped O12: the slam is tested by tests/c129-slide-slam.mjs");
else {
const { Player, EYE } = await import("../src/features/world/player.ts");
const { sandboxSlams } = await import("../src/features/play/powerSlam.ts");
const { specialAudio } = await import("../src/features/play/specialWeaponsAudio.ts");
const { BlockEdits } = await import("../src/features/play/blocks.ts");

function slam(heightAt, water, fly = false) {
  const world = { heightAt, waterAt: () => water, solid: (x,y,z) => y < heightAt(x,z), blockAt: () => "stone" };
  const player = new Player();
  player.place(.5, EYE + 4, .5, 0, -1);
  if (!fly) player.setMode("walk");
  const flyer = { player, on: true, play: true, get mode() { return player.mode; }, setMode: m => player.setMode(m) };
  const edits = new BlockEdits(), scene = new THREE.Scene();
  const fighter = { vx:0, vy:0, vz:0 };
  const guests = [2, 20].map(z => ({base:new THREE.Vector3(.5,1,z), status:{}, fighter:z===2 ? fighter : null}));
  const stage = { flyer, scene, oneWorld: () => world, playKit: () => ({ edits }),
    mainKnock: [0,0], guests, status: {}, world: { base: new THREE.Vector3(2,1,.5) },
    mainIsItem: () => false, mainIsScenery: () => false, wakeFights() {} };
  const bridge = sandboxSlams(stage, () => 40);
  specialAudio.played.length = 0;
  player.press("ShiftLeft", 100);
  let touchdown;
  for (let i=0; i<35; i++) {
    bridge.frame();
    player.step(1/60, edits.world(world, () => player.body.pos[1]));
    touchdown ??= player.body.landing;
    if (i === 0) player.release("ShiftLeft");
  }
  const dry = water == null || water <= heightAt(.5,.5);
  assert.equal(touchdown?.kind, dry ? "slam" : undefined);
  assert.equal(stage.mainKnock[0] > 0, dry);
  assert.equal(fighter.vz > 0 && fighter.vy > 0, dry);
  assert.equal(guests[1].base.z, 20);
  assert.equal(specialAudio.played.length, dry ? 1 : 0);
  assert.equal(edits.stats.broken > 0, dry);
  if (dry) assert.ok(Math.abs(touchdown.at[1] - heightAt(.5,.5)) < .001);
  for (let i=0; i<90; i++) player.step(1/60, edits.world(world, () => player.body.pos[1]));
  assert.equal(player.body.landing, null);
  assert.equal(specialAudio.played.length, dry ? 1 : 0);
  bridge.dispose();
  assert.equal(player.body.onLandingImpact, undefined);
  assert.equal(scene.children.length, 0);
}
slam(() => 1, null);
slam(x => 1.25 + x/4, null);
slam(() => 1, 1, true);
slam(() => 1, 1.2);
console.log("O12 shared Shift tap, dive, slope, water, crater, knockback, sound and recovery");
}
/* ---- end of the skipped slam cases ---- */

import { registerHooks } from "node:module";
registerHooks({ load(url, ctx, next) {
  return next(url, url.endsWith(".json") ? {...ctx, importAttributes:{type:"json"}} : ctx);
}});
const { Companion } = await import("../src/features/creatures/companion/companion.ts");
const { PersonBody } = await import("../src/features/creatures/companion/body.ts");
const { nextName, VILLAGER_NAMES } = await import("../src/features/models/anvil/items.ts");
globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) };
const person = new PersonBody();
person.root.userData.body = person;
person.root.userData.name = nextName("Chud", (VILLAGER_NAMES.indexOf("Boris")+.5)/VILLAGER_NAMES.length);
assert.equal(person.root.userData.name, "Boris");
const group = new THREE.Group();
const logs = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 5);
logs.name = "gen_logs";
for(let i=0;i<5;i++) logs.setMatrixAt(i,new THREE.Matrix4().makeTranslation(.5,i+.5,.5));
group.add(logs);
person.root.position.set(.5,0,.5);
const npc = new Companion({ gen: { group, waterAt: () => null }, groundAt: () => 0 }, person.root);
npc.look();
npc.clearTrunk();
assert.ok(!new THREE.Box3().setFromObject(person.root).intersectsBox(new THREE.Box3().setFromObject(logs)));
assert.equal(logs.count, 5);
assert.equal(person.head.visible, true);
delete globalThis.document;
console.log("O14 Boris and the rendered log column have disjoint bounds");

globalThis.window = globalThis;
globalThis.fetch = () => Promise.reject(Error("offline"));
const storage = new Map();
globalThis.localStorage = { getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k) };
const listeners = [];
globalThis.addEventListener = (type, fn) => { if(type === "storage") listeners.push(fn); };
const { viewModel } = await import("../src/features/models/float/store.ts");
const { useSandbox } = await import("../src/features/creatures/sandbox.ts");
const { bindStage } = await import("../src/features/tune/stageSettings.ts");
const { selection, ratingIsCurrent, focusActor, syncRatingHand, joinWorld, takeKey } = await import("../src/features/models/float/oneFocus.ts");
const { setDraft, useDrafts, clearDrafts, restoreDrafts } = await import("../src/features/verdict/drafts.ts");
const gun = label => ({ kind: "gun", label, name: label, url: "/models/"+label+".glb" });
const an = gun("AN-94"), b = gun("B23R"), hotbar = { held: an };
const view = viewModel(an, null);
useSandbox.getState().bind(view, an.url, an.name);
const mob = joinWorld({name:"spider",url:"/models/spider.glb"});
const unbind = bindStage(() => ({ src: an.url, flyer: {on:true,play:true}, playKit: () => ({hotbar}) }));
const shown = () => ({...selection().focus, held: selection().held});
const old = shown();
hotbar.held = b;
assert.equal(ratingIsCurrent(view, old), false);
assert.equal(shown().name, "B23R");
focusActor(mob);
assert.equal(shown().name, "spider");
assert.equal(shown().held, null);
hotbar.held = an;
syncRatingHand(view);
hotbar.held = b;
const now = shown();
assert.equal(now.name, "B23R");
assert.ok(ratingIsCurrent(view,now));
const row = {question:takeKey(now.name), option:"take", draft:{score:9, at:1}};
// Mount the actual drawer with the app shell, live feed and network controls stubbed.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import ts from "typescript";
import React, { act } from "react";
const require = createRequire(import.meta.url);
const { JSDOM } = require("jsdom");
const dom = new JSDOM("<main></main>", {url:"http://localhost"});
Object.assign(globalThis, {window:dom.window, document:dom.window.document, IS_REACT_ACT_ENVIRONMENT:true});
const { createRoot } = require("react-dom/client");
const empty = read => read({lanes:{}, all:{}, open:[]});
const sentFns = new Set();
const imports = {
  "./oneFocus": await import("../src/features/models/float/oneFocus.ts"),
  "./store": await import("../src/features/models/float/store.ts"),
  "../spawn": await import("../src/features/models/spawn.ts"),
  "../modelGrid": await import("../src/features/models/modelGrid.ts"),
  "@/core/lib/atRest": {viewInterval: (fn, ms) => setInterval(fn, ms).unref?.()},
  "./drawerRules": { versionsOf: () => [], shownVersions: () => ({shown: []}) },
  "./modelVersionNav": { groupByModel: () => [], pickFamily: () => null },
  "./consoleLook": {railRates: () => false},
  "@/features/creatures/sandbox": {useSandbox},
  "@/features/agents/feed": {useLive:empty},
  "@/features/hub/pane/panels": {usePanels:empty},
  "@/features/models/roundmix": {roundOfTake: () => null},
  "@/features/verdict/drafts": await import("../src/features/verdict/drafts.ts"),
  "@/features/verdict/verdictStore": {useVerdicts:Object.assign(read => empty(read), {getState: () => ({all:{}})})},
  "@/features/verdict/verdictRules": {SCORES:[1,9], SCORE_FACE:{}, scoreColour: () => "white"},
  "@/features/verdict/autoSave": {recoverDraftOnClear: () => () => {}},
  "@/features/verdict/roundSend": {useSentRounds:{subscribe: fn => { sentFns.add(fn); return () => sentFns.delete(fn); }}},
  "@/features/verdict/reviewOrder": await import("../src/features/verdict/reviewOrder.ts"),
  "@/features/verdict/draftRules": await import("../src/features/verdict/draftRules.ts"),
  "@/features/verdict/VerdictButtons": {VerdictButtons: () => null},
  "@/features/rounds/rates": {useRates:empty, ratesOf: () => ({})},
  "@/features/rounds/rateRules": {hasRates: () => false},
  "lucide-react":require("lucide-react"), three:THREE,
};
const drawer = {};
const code = ts.transpileModule(readFileSync("src/features/models/float/RateDrawer.tsx","utf8"), {
  fileName:"RateDrawer.tsx", compilerOptions:{module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022, jsx:ts.JsxEmit.ReactJSX},
}).outputText;
new Function("require","exports",code)(id => imports[id] ?? (id.startsWith("react") ? require(id) : {}),drawer);
const root = createRoot(document.querySelector("main"));
const render = () => act(async () => root.render(React.createElement(drawer.RateDrawer,
  {name:an.name,viewId:view,open:true,setOpen:()=>{},stage:()=>null,Toolbar:({models})=>models})));
const score = () => document.querySelector('[data-one-panel-score="9"]');
try {
  hotbar.held = an;
  await render();
  assert.equal(document.querySelector("[data-one-panel-focus]").dataset.onePanelFocus, an.name);
  hotbar.held = b;
  await act(async () => score().click());
  assert.deepEqual(useDrafts.getState().all,{});
  await render();
  assert.equal(document.querySelector('[aria-checked="true"][data-one-panel-model]').textContent,b.name);
  await act(async () => score().click());
  assert.equal(useDrafts.getState().all[row.question].take.score,9);
  row.draft = useDrafts.getState().all[row.question].take;
  await act(async () => focusActor(mob));
  assert.equal(document.querySelector("[data-one-panel-focus]").dataset.onePanelFocus,"spider");
  assert.equal(score().getAttribute("aria-checked"),"false");
  /* A low score on the mob, once sent, moves on to the thing in hand, which is no sandbox actor. */
  useDrafts.setState({all:{[takeKey("AN-94")]:{take:{score:1,at:1}}}});
  await act(async () => document.querySelector('[data-one-panel-score="1"]').click());
  assert.equal(useDrafts.getState().all[takeKey("spider")].take.score,1);
  const low = {question:takeKey("spider"), option:"take", draft:{score:1, at:1}};
  await act(async () => { for (const fn of [...sentFns]) fn({list:[{id:low.question, rows:[low]}]},{list:[]}); });
  await render();
  assert.equal(document.querySelector("[data-one-panel-focus]").dataset.onePanelFocus,b.name);
  assert.equal(selection().focus.id,"held");
  clearDrafts([low, {...low, question:takeKey("AN-94")}]);
} finally {
  await act(async () => root.unmount());
  dom.window.close();
  globalThis.window = globalThis;
}
clearDrafts([row]);
focusActor(mob);
restoreDrafts([row]);
useDrafts.setState({all:{}});
for (const fn of listeners) fn({key:"polio.round.drafts"});
assert.deepEqual(useDrafts.getState().all, {"take:B23R":{take:row.draft}});
unbind();
console.log("O01 stale gun blocked, explicit mob pick, swap, draft, undo and storage reload");


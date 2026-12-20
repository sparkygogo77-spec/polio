// No server. node --import ./tests/lib/ts-resolve.mjs tests/tree-rip-sim.mjs
// Covers: src/features/play/treePhysics.ts, src/features/play/ModPhysicsPanel.tsx
import assert from "node:assert/strict";
import { Color, Scene, Vector3 as V } from "three";
import { findConnectedTree, FallingTreeSim, ThrownAxeSim, ChainsawKerf, bindTreePhysics } from "../src/features/play/treePhysics.ts";

const near = (a,b) => assert.ok(Math.abs(a-b) < 1e-8, `${a} != ${b}`);
const wood = (x,y,z) => (x === 0 || x === 3) && z === 0 && y >= 0 && y <= 3;
const leaf = (x,y,z) => y === 4 && x >= 0 && x <= 3 && z === 0;
const pieces = findConnectedTree(new V(0,2,0),wood,leaf);
assert.equal(pieces.length,8);
assert.equal(pieces.filter(p => p.leaf).length,4);
assert.ok(pieces.every(p => p.leaf || p.at.x === 0));
assert.equal(findConnectedTree(new V(0,4,0),wood,leaf).length,0);
assert.equal(findConnectedTree(new V(),wood,leaf,3).length,3);
assert.equal(findConnectedTree(new V(),() => true,leaf).length,128);

const saw = new ChainsawKerf(2);
assert.equal(saw.cut(.75),false);
near(saw.progress,15/16);
assert.equal(saw.cut(.05),true);
assert.equal(saw.cut(.05),false);
assert.equal(saw.progress,1);
const tree = new FallingTreeSim(pieces,new V(),new V(1,0,0));
const initial = tree.theta;
tree.step(.0125);
near(tree.omega,.12 + .0125 * 9.8 / 5 * Math.sin(initial));
let debris;
for (let i=0; i<200 && !tree.landed; i++) {
  const speed = tree.omega;
  debris = tree.step(.05);
  if (!tree.landed) assert.ok(tree.omega > speed);
}
assert.ok(tree.landed);
near(tree.theta,Math.PI/2);
assert.equal(debris.filter(p => p.leaf).length,16);
assert.equal(debris.filter(p => !p.leaf).length,24);
assert.ok(debris.every(p => p.vel.y > 0 && p.pos.x > 0));
assert.deepEqual(tree.step(1),[]);

const hand = new V(), axe = new ThrownAxeSim(hand,new V(4,3,0));
near(axe.vel.length(),50);
axe.step(1,hand);
near(axe.pos.y,20);
near(axe.spin,760*Math.PI/180);
axe.step(1,hand);
assert.ok(axe.vel.y < 0);
axe.step(.1,hand,() => .5);
assert.equal(axe.state,"embedded");
const stop = axe.pos.clone(), spin = axe.spin;
axe.step(1,hand);
assert.ok(axe.pos.equals(stop));
near(axe.spin,spin);
axe.recall(hand);
axe.step(.1,hand);
assert.ok(axe.pos.y > stop.y * axe.pos.x / stop.x);
hand.x = 1;
axe.step(4,hand);
assert.equal(axe.state,"caught");
assert.ok(axe.pos.equals(hand));

const scene = new Scene(), removed = [];
let target = { kind:"log", at:[0,2,0] };
const edits = {
  target: () => target,
  kindOf: (_,x,y,z) => wood(x,y,z) ? "log" : leaf(x,y,z) ? "leaves" : "air",
  colourAt: () => new Color(),
  breakAt: (_,at) => removed.push(at),
};
const stage = { scene, loop:{running:true}, playKit:()=>({edits}), oneWorld:()=>({heightAt:()=>0}) };
let frames = 0;
const previous = () => frames++;
const player = {x:0,y:2,z:5,yaw:0,dir:()=>[0,0,-1],onPhysicsFrame:previous};
const changes = [];
const panel = bindTreePhysics(stage,player,out=>changes.push(out));
const run = n => { for(let i=0;i<n;i++) player.onPhysicsFrame(.05); };
panel.fell();
run(8);
assert.equal(removed.length,0);
run(1);
assert.equal(removed.length,8);
assert.equal(frames,9);
run(120);
assert.equal(scene.children.length,1);
target = null;
panel.fell();
run(20);
assert.ok(scene.children.some(m => m.visible && m.rotation.x !== 0));
assert.equal(removed.length,8);
panel.throwOrRecall();
run(2);
assert.ok(scene.children[0].rotation.x !== 0);
panel.throwOrRecall();
run(12);
assert.deepEqual(changes,[true,false]);
panel.dispose();
assert.equal(scene.children.length,0);
assert.equal(player.onPhysicsFrame,previous);
console.log("Tree rip passed: BFS, kerf, tipping, debris, axe flight, embedding, recall and scene cleanup.");

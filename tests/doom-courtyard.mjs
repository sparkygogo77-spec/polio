// The cut, crater, collision and impact counters must describe the same geometry.
import assert from "node:assert/strict";
import { Texture, Vector3 } from "three";
import { Courtyard } from "../src/features/skins/doom/courtyard.ts";

const down = new Vector3(0,-1,0);
const center = new Vector3();
const eye = new Vector3(0,35,0);
const map = new Texture();
const c = new Courtyard(map);
try {
  assert.equal(c.trace(eye,down,1000),35);
  c.split(center, new Vector3(0,-0.3,1),false);
  assert.equal(c.removed,3*34);
  assert.equal(c.height(0,0),-34*16);
  assert.equal(c.height(16,0),-34*16);
  assert.equal(c.height(32,0),0);
  assert.ok(Math.abs(c.trace(eye,down,1000)-35-34*16)<3);
  assert.equal(c.trace(eye,down,90),90);
  c.split(center, new Vector3(0,-0.3,1),false);
  assert.equal(c.removed,3*34);
  c.split(new Vector3(0,0,48), new Vector3(0,-0.3,1),false);
  assert.equal(c.removed,4*3*34);
  c.stop();
  c.split(new Vector3(0,0,112), new Vector3(0,-0.3,1),true);
  assert.equal(c.height(0,80),0);
  assert.equal(c.removed,4*3*34+5*41);
  assert.equal(c.deepest,41);
  const before=c.removed;
  c.crater(new Vector3(0,180,0),144);
  assert.equal(c.removed,before);
  c.crater(new Vector3(0,14,0),144);
  assert.ok(c.removed>before);
  assert.equal(c.height(0,0),-34*16);
  assert.ok(c.height(32,0)<c.height(128,0));
  assert.equal(c.height(144,0),0);
  console.log("Passed beam width, depth, re-hit, continuity, release, collision, charge crater and air burst.");
} finally {
  c.dispose();
  map.dispose();
}

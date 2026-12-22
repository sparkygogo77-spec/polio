#!/usr/bin/env node
/**
 * ⚡ ROWSONLY (21 Dec 2026): the sandbox's faster ways give the same answers as the slow ones.
 *
 *   1. a bullet's nearest hit in the generated world is the one a test of every mesh finds, for less time;
 *   2. a zombie's head and arms are the same boxes with the same faces, in two draws each instead of six;
 *   3. walking over a border builds the near ground at once and the far edge one piece a frame, all of it in the end;
 *   4. usage and the group chat answer "same" while nothing changed, whole again once it did, and an older Helper is read.
 *
 *   node tests/rowsonly-sandbox.mjs        (no browser)
 * Covers: src/features/play/castNearest.ts, src/features/zombies/figure.ts, src/features/models/genWorld.ts, src/features/agents/since.ts, helper/server/since.ts, helper/server/groupchat.ts
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import "./lib/node-ts.mjs";
import * as THREE from "three";

const { castNearest } = await import("../src/features/play/castNearest.ts");
const { joinSides } = await import("../src/features/zombies/figure.ts");
const { GenWorld } = await import("../src/features/models/genWorld.ts");
const { readSince, sinceStart } = await import("../src/features/agents/since.ts");
const { sinceText } = await import("../helper/server/since.ts");
const { groupChatText } = await import("../helper/server/groupchat.ts");
const ok = (s) => console.log(`  ok   ${s}`);
let seed = 11;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };

/* 1 ---- */
{
  const THIN = /plant|flower|fern|reed|cane|bamboo|tall|water|vine|kelp/i;
  const gen = new GenWorld("land", 77);
  gen.follow(0, 0);
  const mob = new THREE.Group(), skin = new THREE.MeshBasicMaterial();
  for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.6, 24, 16), skin); m.position.set(rnd() * 8 - 4, gen.world.heightAt(0, 0) + rnd() * 5, rnd() * 8 - 4); m.scale.setScalar(0.5 + rnd()); m.visible = i % 9 !== 0; mob.add(m); }
  gen.group.add(mob);
  gen.group.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), y = gen.world.heightAt(0, 0) + 4, counts = (o) => o.visible && !THIN.test(o.name);
  let hits = 0, slow = 0, fast = 0;
  for (let i = 0; i < 150; i++) {
    ray.set(new THREE.Vector3(rnd() * 20 - 10, y + rnd() * 8, rnd() * 20 - 10), new THREE.Vector3(rnd() - 0.5, rnd() * 0.6 - 0.45, rnd() - 0.5).normalize());
    ray.near = 0.05; ray.far = i % 5 ? 150 : 6;
    let t = performance.now();
    const old = ray.intersectObject(gen.group, true).find((x) => x.object.isMesh && counts(x.object));
    slow += performance.now() - t; t = performance.now();
    const now = castNearest(ray, [gen.group], counts);
    fast += performance.now() - t;
    assert.equal(!!now, !!old);
    assert.equal(ray.far, i % 5 ? 150 : 6);
    if (!old) continue;
    hits++;
    assert.ok(Math.abs(now.distance - old.distance) < 1e-9, `${now.distance} ${old.distance}`);
    assert.ok(now.point.distanceTo(old.point) < 1e-9);
    assert.ok(now.object.isMesh && now.face && now.object.isInstancedMesh === old.object.isInstancedMesh);
  }
  assert.ok(hits > 60, `${hits}`);
  assert.ok(fast < slow, `${fast} ${slow}`);
  ok(`150 bullets land where they did (${hits} hits): ${(slow / 150).toFixed(2)} ms each before, ${(fast / 150).toFixed(2)} ms now`);
  gen.dispose();
}
/* 2 ---- */
{
  const a = {}, b = {};
  for (const sides of [[a, a, a, a, b, a], [a, a, a, b, a, a], [a, b, a, b, a, b]]) {
    const faces = (g) => g.groups.flatMap((r) => Array.from({ length: r.count / 3 }, (_, i) => `${sides[r.materialIndex] === a ? "a" : "b"}:${[0, 1, 2].map((k) => g.index.getX(r.start + i * 3 + k))}`)).sort();
    const was = new THREE.BoxGeometry(0.5, 0.7, 0.2), now = joinSides(new THREE.BoxGeometry(0.5, 0.7, 0.2), sides);
    assert.deepEqual(faces(now), faces(was));
    assert.equal(now.groups.length, 2);
    assert.equal(now.groups.reduce((n, g) => n + g.count, 0), 36);
  }
  ok("a zombie's boxes keep every face and its material, in two draws instead of six");
}
/* 3 ---- */
{
  const gen = new GenWorld("land", 5), names = () => gen.group.children.map((c) => c.name).filter((n) => n.startsWith("gen_chunk_")).sort();
  const count = () => names().length, side = gen.radius * 2 + 1;
  assert.equal(gen.follow(1, 1), true);
  assert.equal(count(), side * side);
  assert.equal(gen.follow(2, 2), false);
  assert.equal(gen.follow(33, 1), true);
  const at = count();
  assert.ok(at > side * side - side && gen.onMap(33 + gen.radius * 32, 1), `${at}`);
  let frames = 1;
  while (gen.follow(33, 1)) { assert.ok(count() <= at + frames); frames++; }
  const whole = new GenWorld("land", 5); whole.follow(33, 1);
  for (const n of whole.group.children.map((c) => c.name)) assert.ok(gen.group.children.some((c) => c.name === n), n);
  gen.follow(3200, 3200);
  for (const [x, z] of [[0, 0], [32, 0], [-32, -32], [32, 32]]) assert.ok(names().includes(`gen_chunk_${100 + x / 32}_${100 + z / 32}`));
  assert.equal(gen.setRadius(gen.radius + 1, 3200, 3200), true);
  assert.equal(gen.follow(3200, 3200), false);
  assert.ok(count() >= (side + 2) ** 2);
  gen.dispose(); whole.dispose();
  ok(`a border crossed: the far edge comes over ${frames} frames, a jump has its ground at once`);
}
/* 4 ---- */
{
  const real = globalThis.fetch, dir = mkdtempSync(join(tmpdir(), "rowsonly-")), file = join(dir, "chat.json");
  try {
    const write = (n) => writeFileSync(file, JSON.stringify({ coordinators: [{ id: "one" }], messages: Array.from({ length: n }, (_, i) => ({ id: `m${i}`, at: "2026-12-21T00:00:00Z", from: "one", fromId: "one", to: "all", text: `t${i}` })) }));
    write(1);
    let sent = 0;
    globalThis.fetch = async (url) => { const t = sinceText(groupChatText(file), new URL(url).searchParams.get("have") ?? ""); sent = t.length; return new Response(t); };
    const held = sinceStart(), first = await readSince("http://x/g", held);
    assert.equal(first.messages.length, 1);
    assert.equal(await readSince("http://x/g", held), "same");
    assert.ok(sent < 20);
    write(3);
    assert.equal((await readSince("http://x/g", held)).messages.length, 3);
    globalThis.fetch = async () => new Response('{"ok":true,"messages":[1]}');
    assert.deepEqual((await readSince("http://x/g", held)).messages, [1]);
    assert.deepEqual((await readSince("http://x/g", held)).messages, [1]);
    globalThis.fetch = async () => new Response("no", { status: 500 });
    assert.equal(await readSince("http://x/g", held), null);
    assert.equal(sinceText("[1]", "new"), "[1]");
    assert.equal(typeof JSON.parse(sinceText("{}", "new")).tag, "string");
    ok("usage and group chat: \"same\" while nothing changed, whole once it did, an older Helper read as before");
  } finally { globalThis.fetch = real; rmSync(dir, { recursive: true, force: true }); }
}
console.log("\nall ok");

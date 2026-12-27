// No server. node --import ./tests/lib/ts-resolve.mjs tests/osw6-gun-land.mjs
// Covers: src/features/models/fly.ts, tests/lib/ts-resolve-hooks.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import { Flyer, FLY_SPEED } from "../src/features/models/fly.ts";
import { MOD_HUB_PRESETS } from "../src/features/play/modHubPresets.ts";

const world = { heightAt: () => 0, waterAt: () => null, solid: (_, y) => y < 0 };

/** A real Flyer on a page stood in by plain event targets, begun on foot. */
function flight(t, mode = "walk") {
  const was = [globalThis.window, globalThis.document];
  globalThis.window = new EventTarget();
  globalThis.document = Object.assign(new EventTarget(), { querySelector: () => null });
  const el = Object.assign(new EventTarget(), { closest: () => null, querySelector: () => null });
  const cam = new PerspectiveCamera(), target = new Vector3();
  cam.position.set(0, 1.62, 0);
  const f = new Flyer(el, () => {});
  f.begin(cam, target, mode);
  t.after(() => { f.end(); [globalThis.window, globalThis.document] = was; });
  const key = (type) => window.dispatchEvent(Object.assign(new Event(type), { code: "Space", repeat: false }));
  return {
    f,
    step: (n = 2) => { for (let i = 0; i < n; i++) f.step(1 / 60, cam, target, world); },
    wheel: (deltaY) => el.dispatchEvent(Object.assign(new Event("wheel", { cancelable: true }), { deltaY })),
    twice: () => { for (let i = 0; i < 2; i++) { key("keydown"); key("keyup"); } },
  };
}
const ways = {
  "Space twice": (p) => p.twice(),
  "the view's own switch": (p) => p.f.setMode("fly"),
  "Mod Hub and the physics settings": (p) => p.f.player.setMode("fly"),
};
/** Both ways back to the ground a flight can end by, each seen by a frame. */
const landings = { "Space twice": (p) => p.twice(), "the player's own switch": (p) => p.f.player.setMode("walk") };

for (const [way, go] of Object.entries(ways)) for (const [down, land] of Object.entries(landings))
  test(`${way}: a flight starts at the normal speed, and again after ${down} lands it`, (t) => {
    const p = flight(t);
    p.step();
    go(p); p.step();
    assert.equal(p.f.mode, "fly");
    assert.equal(p.f.speed, FLY_SPEED);
    for (let i = 0; i < 5; i++) p.wheel(-1);
    p.step(30);
    assert.ok(p.f.speed > FLY_SPEED * 3, `the wheel works and holds during the flight: ${p.f.speed}`);
    p.wheel(1);
    assert.ok(Math.abs(p.f.speed - FLY_SPEED * 1.25 ** 5 * .8) < 1e-9);
    land(p); p.step();
    assert.equal(p.f.mode, "walk");
    p.f.setMode("walk"); // Play again, hand and all, whichever way it landed
    go(p); p.step();
    assert.equal(p.f.mode, "fly");
    assert.equal(p.f.speed, FLY_SPEED, "the last flight's speed is not kept");
  });

test("the free camera's own speed slider is kept", (t) => {
  const p = flight(t, "fly");
  p.step();
  p.f.speed = 40; // the anvil's slider
  p.step(30);
  assert.equal(p.f.speed, 40);
});
test("a boost set together with the take-off is kept", (t) => {
  const q = flight(t);
  q.step();
  q.f.player.speed = 24; q.f.player.setMode("fly"); // how Mod Hub starts a low-gravity preset
  q.step(30);
  assert.equal(q.f.speed, 24);
  assert.ok(Object.values(MOD_HUB_PRESETS).some((x) => x.config.gravity.lowGFlightBoost), "such presets exist");
});

test("the loader finds the site config and Next's entry points", async () => {
  const [site, file] = await Promise.all([import("@site"), import("../site.config.ts")]);
  assert.equal(site, file, "one config, not a second copy");
  for (const name of ["navigation", "link", "image", "dynamic", "headers", "server", "script"]) {
    const [a, b] = await Promise.all([import(`next/${name}`), import(`next/${name}.js`)]);
    assert.equal(a, b, name);
  }
});

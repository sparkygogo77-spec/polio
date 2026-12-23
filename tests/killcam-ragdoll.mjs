// node tests/killcam-ragdoll.mjs
// Covers: src/features/play/killCam.ts, src/features/play/KillCamPanel.tsx, src/features/play/wounds.ts
import test from "node:test";
import assert from "node:assert/strict";
import { KillCam, KillCamRecorder, deathPose, killCamSettings } from "../src/features/play/killCam.ts";

const near = (a, b, eps = 1e-7) => assert.ok(Math.abs(a - b) <= eps, a + " vs " + b);
const sub = (a, b) => [a.x - b.x, a.y - b.y, a.z - b.z];
const length = a => Math.hypot(...a);
const unit = a => a.map(x => x / length(a));
const dot = (a,b) => a.reduce((sum,x,i) => sum + x*b[i], 0);
const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];
const victim = { id: "you", x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
const killer = { ...victim, id: "k", name: "North", z: -8, yaw: Math.PI, pitch: -.05 };
const death = { time: 10, victim, killer, weapon: "M1911", zone: "chest" };
const hit = { time: 10, actor: killer.id, weapon: death.weapon, kind: "hit", target: victim.id };
const fire = { ...hit, kind: "fire", time: 9.983 };

function record(cam) {
  // Irregular clock, moving shooter, same mutable input object throughout.
  const moving = { ...killer };
  let prev = -1;
  for (let t = 0, i = 0; t < 10; t += [1/90,1/30,1/60][i++%3]) {
    moving.x = t - 10;
    cam.record(t, [victim, moving], fire.time > prev && fire.time <= t ? [fire] : []);
    prev = t;
  }
  cam.record(10, [victim, killer], prev < fire.time ? [fire, hit] : [hit]);
  moving.x = 999;
}

test("25 Hz ring wraps, preserves a full four-second clip, exact events and post-shot frames", () => {
  const r = new KillCamRecorder();
  record(r);
  for (let i = 1; i <= 7; i++) r.record(10 + i/25, [victim, { ...killer, pitch: i/25 }]);
  const cut = r.cut(death);
  near(cut.end - cut.from, 4);
  near(cut.from, 6.25);
  near(cut.fatalTime, 10);
  assert.equal(cut.frames.length, 102); // both fractional endpoints plus 100 regular ticks
  for (const [i,f] of cut.frames.entries()) {
    if (i > 1 && i < cut.frames.length - 1) near(f.time - cut.frames[i-1].time, .04);
    const actor = f.actors.find(a => a.id === "k");
    if (f.time <= 10) near(actor.x, f.time - 10);
    else near(actor.pitch, f.time - death.time);
  }
  assert.deepEqual(cut.events.map(e => e.time), [9.983, 10]);
  assert.equal(cut.events.at(-1).fatal, true);
  for (const duration of [2, 6]) near(r.cut(death,duration).from, 10.25-duration);
  r.record(50, [victim]);
  near(cut.frames[0].actors[1].x, -3.75);
  r.clear();
  near(r.cut(death).from, death.time);
});

test("aim interpolation takes the short path across the yaw seam", () => {
  const r = new KillCamRecorder();
  r.record(9.8, [{ ...killer, yaw: Math.PI - .1 }]);
  r.record(9.88, [{ ...killer, yaw: -Math.PI + .1 }]);
  near(r.cut(death).frames[1].actors[0].yaw, Math.PI);
});

test("instant third person, settled hold, killer eyes, time dip and a clean return to live", () => {
  const cam = new KillCam();
  assert.equal(cam.phase, "live");
  record(cam);
  const first = cam.die(death);
  assert.equal(first.phase, "death_3p");
  assert.equal(first.body.state, "settling");
  assert.deepEqual(first.hud, { killer: "North", weapon: "M1911", distance: 8, zone: "chest" });
  assert.equal(cam.step(2).body.state, "settled");
  let view = cam.step(.1);
  assert.equal(view.phase, "killcam");
  near(view.camera.position.x, -3.75);
  near(view.camera.position.y, 1.62);
  near(view.camera.target.y, 1.62 + Math.sin(killer.pitch));
  near(view.camera.target.z, -8 + Math.cos(killer.pitch));
  const played = [];
  let min = 1, previous = view.frame.time, tail = 0;
  for (let i = 0; i < 350 && view.phase === "killcam"; i++) {
    assert.ok(view.frame.time >= previous && view.frame.time <= previous + .02);
    previous = view.frame.time;
    played.push(...view.events);
    if (view.speed < .99) assert.ok(Math.abs(view.frame.time - 10) < .23);
    min = Math.min(min, view.speed);
    if (view.body) {
      assert.deepEqual(view.body, deathPose(death, view.frame.time - 10));
      tail++;
    }
    view = cam.step(1/60);
  }
  near(min, .6, .003);
  assert.ok(tail > 10);
  assert.deepEqual(played.map(e => e.kind), ["fire", "hit"]);
  assert.ok(played[1].fatal);
  assert.deepEqual(view, { phase: "live" });
  assert.equal(cam.phase, "live");
});

test("skip in either phase, short history, invalid tuning and long ticks", () => {
  const cam = new KillCam();
  assert.deepEqual(killCamSettings({ settle: -1, slowMo: 99, replay: 400, damping: NaN, impulse: 0 }),
    { settle: 1.8, slowMo: 75, replay: 6, damping: 1, impulse: .25 });
  cam.die(death);
  assert.equal(cam.skip().phase, "live");
  cam.die(death, { slowMo: 0 });
  const v = cam.step(2.15);
  near(v.frame.time, 10.05);
  near(v.speed, 1);
  assert.equal(v.events[0].fatal, true);
  cam.skip();
  assert.deepEqual(cam.step(1), { phase: "live" });
  record(cam);
  cam.die(death);
  assert.equal(cam.step(30).phase, "live");
});

test("head drops early, a leg buckles first, a front hit carries the head back", () => {
  const leg = deathPose({ ...death, zone: "left_leg" }, .2);
  const chest = deathPose(death, .2);
  assert.ok(leg.knee > chest.knee + 1 && leg.hip.y < chest.hip.y && leg.tilt < chest.tilt);
  assert.ok(deathPose({ ...death, zone: "head" }, .55).skull.y < deathPose(death, .55).skull.y - .5);
  const back = deathPose(death, 2);
  near(back.tilt, Math.PI/2);
  assert.ok(back.skull.z > back.hip.z && back.hip.z > 0);
  assert.ok(deathPose(death, 2, { impulse: 2 }).hip.z > back.hip.z);
  assert.ok(deathPose(death, 2, { damping: 2 }).hip.z < back.hip.z);
});

test("50 seeded directions and zones keep joints connected, bounded, framed and grounded", () => {
  let seed = 3421;
  const random = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 2**32;
  for (let i = 0; i < 50; i++) {
    const yaw = random()*Math.PI*2, groundY = random()*10 - 5;
    const d = { ...death, groundY, zone: ["head","leg","chest","arm","stomach"][i%5],
      victim: { ...victim, yaw: random()*Math.PI*2, y: groundY + random()*.9 },
      killer: { ...killer, x: -8*Math.sin(yaw), z: -8*Math.cos(yaw), y: groundY } };
    const tuning = { settle: 1.8 + random()*.6, impulse: .25 + random()*1.75, damping: .5 + random()*1.5 };
    const cam = new KillCam();
    let view = cam.die(d, tuning), previous;
    for (let tick = 0; tick < 120; tick++) {
      const { body: p, camera: { position, target } } = view;
      const fwd = unit(sub(target, position)), right = unit(cross(fwd,[0,1,0])), up = cross(right,fwd);
      assert.ok(dot(fwd, [-Math.sin(yaw),0,-Math.cos(yaw)]) > .87);
      assert.ok(position.y > p.hip.y);
      assert.ok(Math.abs(p.twist) <= .42 && p.knee >= 0 && p.knee <= 2.32);
      const points = [p.hip,p.chest,p.skull];
      for (const { thigh, kneecap, ankle, shoulder, joint, hand, elbow } of [p.left,p.right]) {
        points.push(thigh,kneecap,ankle,shoulder,joint,hand);
        assert.ok(elbow >= 0 && elbow <= 2.4);
        const leg = sub(kneecap,thigh), shin = sub(ankle,kneecap);
        const arm = sub(joint,shoulder), forearm = sub(hand,joint);
        near(length(leg), .4); near(length(shin), .4);
        near(length(arm), .29); near(length(forearm), .26);
        near(dot(unit(leg),unit(shin)),Math.cos(p.knee));
        near(dot(unit(arm),unit(forearm)),Math.cos(elbow));
        const axis = [Math.cos(p.yaw),0,-Math.sin(p.yaw)];
        assert.ok(dot(cross(leg,shin),axis) <= 1e-8);
        assert.ok(dot(cross(arm,forearm),axis) >= -1e-8);
      }
      for (const pt of points) {
        const ray = sub(pt,position);
        assert.ok(ray.every(Number.isFinite) && pt.y >= groundY + .055);
        const half = dot(ray,fwd)*Math.tan(Math.PI/6);
        assert.ok(Math.abs(dot(ray,up)) < half && Math.abs(dot(ray,right)) < half*16/9);
      }
      if (previous && p.skull.y > groundY + .2) assert.notDeepEqual(p.skull,previous);
      previous = p.skull;
      view = cam.step(tuning.settle / 120);
    }
    assert.equal(view.phase,"killcam");
    const end = deathPose(d,tuning.settle,tuning);
    assert.equal(end.state,"settled");
    for (const point of [end.skull,end.chest,end.hip]) near(point.y,groundY + .14);
    assert.deepEqual(deathPose(d,120,tuning),end);
    near(dot(unit(sub(end.hip,end.skull)),[-Math.sin(yaw),0,-Math.cos(yaw)]),1);
  }
});

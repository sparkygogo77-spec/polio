#!/usr/bin/env node
/**
 * How the Heart, Faults and OC Map 3D views behave while they live: what can be clicked, resizing, a lost graphics
 * context, the Faults clock, camera flights, restarting one view, and the drawers of a narrow floating tab.
 *
 * Run with:
 *   node tests/learning-stage-lifecycle.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { registerHooks } from "node:module";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (rel) => readFileSync(join(ROOT, "src", "features", ...rel.split("/")), "utf8");

let passed = 0;
let failed = 0;
async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (err) {
    failed++;
    console.error(` FAIL  ${name}`);
    console.error(`       ${err instanceof Error ? err.message : String(err)}`);
  }
}

// ── Stand-ins for the graphics card and the browser ─────────────────────────
const FAKES = `
  class FakeRenderer {
    draws = 0; sizes = 0; losses = 0; disposals = 0;
    domElement = Object.assign(new EventTarget(), {
      style: {}, remove() {}, setPointerCapture() {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    });
    setPixelRatio() {}
    setSize() { this.sizes++; }
    dispose() { this.disposals++; }
    forceContextLoss() { this.losses++; }
    render(scene, camera) { this.draws++; scene.updateMatrixWorld(); camera.updateMatrixWorld(); }
  }
  class FakeControls extends EventTarget {
    target = new THREE.Vector3();
    constructor(camera) { super(); this.camera = camera; }
    update() { this.camera.lookAt(this.target); }
    dispose() {}
  }
`;
const hooks = registerHooks({
  load(url, context, next) {
    if (!/\/(heart|faults|ocmap)\/scene\.ts$/.test(url)) return next(url, context);
    const source = readFileSync(fileURLToPath(url), "utf8")
      .replace("new THREE.WebGLRenderer(", "new FakeRenderer(")
      .replace("new OrbitControls(", "new FakeControls(");
    return { format: "module-typescript", shortCircuit: true, source: source + FAKES };
  },
});
const { HeartStage } = await import("../src/features/heart/scene.ts");
const { FaultsStage } = await import("../src/features/faults/scene.ts");
const { OcMapStage } = await import("../src/features/ocmap/scene.ts");
hooks.deregister();
const { sampleCardiacCycle } = await import("../src/features/heart/data/physiology.ts");
const { getScenarioById } = await import("../src/features/faults/data/faults.ts");
const { getScenarioWeatherSnapshot } = await import("../src/features/ocmap/data/weather.ts");
const { createLatestRequest, placeTooltip } = await import("../src/features/ocmap/stageKit.ts");
const { drawersAtWidth, withDrawer } = await import("../src/features/ocmap/pageDrawers.ts");
const { createSoftCloudTexture, createWaterAlbedoTexture, createWaterNormalTexture } = await import(
  "../src/features/ocmap/surfaceTextures.ts"
);
const THREE = await import("three");

globalThis.window = { devicePixelRatio: 1 };
const observers = [];
globalThis.ResizeObserver = class {
  constructor(cb) { observers.push(cb); }
  observe() {}
  disconnect() {}
};
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};
// Only the OC map's name labels may ask for a canvas; without a 2D context they come out blank.
let canvases = 0;
globalThis.document = {
  createElement: () => { canvases++; return { getContext: () => null }; },
};

const makeContainer = () => ({
  clientWidth: 800,
  clientHeight: 600,
  appendChild(el) { el.parentElement = this; },
  removeChild(el) { el.parentElement = null; },
});
const pointer = (stage, type, clientX, clientY) =>
  stage.renderer.domElement.dispatchEvent(Object.assign(new Event(type), { clientX, clientY }));
const click = (stage, x, y) => { pointer(stage, "pointerdown", x, y); pointer(stage, "pointerup", x, y); };

const LAYERS_ON = { cutawayWall: true, bloodFlow: true, conduction: true, valves: true };
const LAYERS_OFF = { cutawayWall: false, bloodFlow: false, conduction: false, valves: false };
const heartFrame = (stage, layers = LAYERS_ON, dt = 0.016) =>
  stage.renderFrame(sampleCardiacCycle(0.3, "normal_sinus"), layers, null, dt, "normal_sinus");

const FAULT_STATE = {
  selectedFaultId: null, activeScenarioId: "shakeout-78", elapsedSec: 12, playing: false, depthSliceKm: 10,
  surfaceOpacity: 0.45, showPWaves: true, showSWaves: true, showFaultRibbons: true, showCityBeacons: true,
};
const OC_LAYERS = {
  shadingMode: "elevation", verticalExaggeration: 2, showContours: false, populationMode: "city",
  populationMetric: "population", showRainAndClouds: true, showWeatherBeacons: true, showFreeways: true,
  showRivers: true, showPeaks: true,
};

const MAKERS = {
  Heart: (callbacks = {}) => {
    const container = makeContainer();
    return { container, stage: new HeartStage(container, { onSelect() {}, ...callbacks }), frame: heartFrame };
  },
  Faults: (callbacks = {}, state = {}) => {
    const container = makeContainer();
    let now = performance.now();
    return {
      container,
      stage: new FaultsStage({ container, state: { ...FAULT_STATE, ...state }, callbacks }),
      frame: (stage, ms = 16) => stage.tick((now += ms)),
    };
  },
  "OC Map": (callbacks = {}, layers = {}) => {
    const container = makeContainer();
    const stage = new OcMapStage({
      container, layers: { ...OC_LAYERS, ...layers }, weather: getScenarioWeatherSnapshot("pacific_rainstorm"),
      selected: { kind: "landmark", id: "santiago-peak" }, callbacks,
    });
    let now = performance.now();
    return { container, stage, frame: () => stage.animate((now += 16)) };
  },
};

console.log("\nLearning stages: picking, resize, lost context, clock, drawers");
console.log("──────────────────────────────────────────────────────────────");

// ── Picking ─────────────────────────────────────────────────────────────────
/** Every part the user can hit over a grid of clicks, as a set of names. */
function clickAround(stage, picked, step = 25) {
  picked.clear();
  for (let x = 0; x <= 800; x += step) for (let y = 0; y <= 600; y += step) click(stage, x, y);
  return new Set(picked);
}

await check("Heart: parts of a layer that is off cannot be clicked, parts that are on can", () => {
  const picked = new Set();
  const { stage } = MAKERS.Heart({ onSelect: (id) => id && picked.add(id) });
  heartFrame(stage, LAYERS_ON);
  const on = clickAround(stage, picked);
  assert.ok(on.has("left_ventricle"), "left ventricle must be clickable with its layer on");
  assert.ok([...on].some((id) => id.endsWith("_valve")), "a valve must be clickable with its layer on");

  heartFrame(stage, LAYERS_OFF);
  const off = clickAround(stage, picked);
  for (const id of ["mitral_valve", "tricuspid_valve", "aortic_valve", "pulmonary_valve", "sa_node", "av_node"]) {
    assert.ok(!off.has(id), `${id} was clicked while hidden`);
  }
  // The left ventricle's inner chamber is always drawn; its outer walls are not. So each click must name exactly
  // what a ray through the drawn meshes alone meets first.
  const drawn = [];
  stage.rig.heartBody.traverseVisible((o) => { if (o.isMesh) drawn.push(o); });
  const ray = new THREE.Raycaster();
  for (let x = 10; x < 800; x += 40) {
    for (let y = 10; y < 600; y += 40) {
      ray.setFromCamera(new THREE.Vector2(x / 400 - 1, 1 - y / 300), stage.camera);
      const seen = ray.intersectObjects(drawn, false).map((h) => stage.findStructureId(h.object)).find(Boolean) ?? null;
      assert.equal(stage.pickAtEvent({ clientX: x, clientY: y }), seen, `at ${x},${y}`);
    }
  }
});

await check("Faults: ribbons and cities that are switched off cannot be clicked, ones that are on can", () => {
  const picked = new Set();
  const { stage, frame } = MAKERS.Faults({ onSelect: (e) => picked.add(e.kind) });
  frame(stage);
  assert.deepEqual([...clickAround(stage, picked)].sort(), ["city", "fault"]);
  stage.setState({ ...FAULT_STATE, showFaultRibbons: false });
  assert.deepEqual([...clickAround(stage, picked)], ["city"]);
  stage.setState({ ...FAULT_STATE, showCityBeacons: false });
  assert.deepEqual([...clickAround(stage, picked)], ["fault"]);
  stage.setState({ ...FAULT_STATE, showFaultRibbons: false, showCityBeacons: false });
  assert.equal(clickAround(stage, picked).size, 0);
});

await check("Heart and Faults: leaving the view clears the hover and forgets a half-made click", () => {
  for (const name of ["Heart", "Faults"]) {
    const hovers = [];
    const selects = [];
    const { stage, frame } = MAKERS[name]({ onHover: (h) => hovers.push(h), onSelect: (s) => selects.push(s) });
    frame(stage);
    for (let x = 0; x <= 800 && !hovers.at(-1); x += 10) {
      for (let y = 0; y <= 600 && !hovers.at(-1); y += 10) pointer(stage, "pointermove", x, y);
    }
    assert.ok(hovers.at(-1), `${name}: nothing to hover`);
    pointer(stage, "pointerdown", 400, 300);
    pointer(stage, "pointerleave", 900, 300);
    assert.equal(hovers.at(-1), null, `${name}: hover stayed`);
    pointer(stage, "pointerup", 400, 300);
    assert.equal(selects.length, 0, `${name}: selected after leaving`);
  }
});

// ── Resize, lost context, dispose: the same promise from all three ──────────
for (const name of Object.keys(MAKERS)) {
  await check(`${name}: a resize draws once, the same size again draws nothing`, () => {
    const { stage, container, frame } = MAKERS[name]();
    frame(stage);
    const resize = observers.at(-1);
    const { renderer } = stage;
    let [draws, sizes] = [renderer.draws, renderer.sizes];
    resize();
    assert.deepEqual([renderer.draws, renderer.sizes], [draws, sizes], "same size must do nothing");
    container.clientWidth = 640;
    resize();
    assert.deepEqual([renderer.draws, renderer.sizes], [draws + 1, sizes + 1], "new size: one setSize, one draw");
    assert.equal(stage.camera.aspect, 640 / 600);
    resize();
    assert.deepEqual([renderer.draws, renderer.sizes], [draws + 1, sizes + 1], "same size must do nothing");
  });

  await check(`${name}: nothing is drawn while the graphics context is lost, and it draws when it is back`, () => {
    const lost = [];
    const { stage, container, frame } = MAKERS[name]({ onContextLost: (l) => lost.push(l) });
    const resize = observers.at(-1);
    frame(stage);
    const { renderer } = stage;
    const event = new Event("webglcontextlost", { cancelable: true });
    renderer.domElement.dispatchEvent(event);
    assert.ok(event.defaultPrevented, "the browser only gives the context back if the event is stopped");
    const draws = renderer.draws;
    frame(stage);
    container.clientWidth = 500;
    resize();
    assert.equal(renderer.draws, draws, "drew while lost");
    renderer.domElement.dispatchEvent(new Event("webglcontextrestored"));
    assert.equal(renderer.draws, draws + 1, "must draw as soon as it is back");
    assert.deepEqual(lost, [true, false]);
  });

  await check(`${name}: dispose twice is safe, releases the context once and unhooks everything`, () => {
    let calls = 0;
    const count = () => calls++;
    const { stage, container, frame } = MAKERS[name]({ onContextLost: count, onHover: count, onHoverEntity: count, onProbe: count });
    const resize = observers.at(-1);
    frame(stage);
    stage.dispose();
    stage.dispose();
    const { renderer } = stage;
    assert.deepEqual([renderer.disposals, renderer.losses], [1, 1]);
    const draws = renderer.draws;
    calls = 0;
    pointer(stage, "pointerleave", 0, 0);
    renderer.domElement.dispatchEvent(new Event("webglcontextlost"));
    renderer.domElement.dispatchEvent(new Event("webglcontextrestored"));
    container.clientWidth = 300;
    resize();
    assert.deepEqual([calls, renderer.draws], [0, draws], "a disposed stage must stay silent");
  });
}

await check("Heart and Faults: starting a drag cancels a camera flight", () => {
  for (const [name, fly] of [["Heart", "valves_top"], ["Faults", "top_down"]]) {
    const { stage, frame } = MAKERS[name]();
    frame(stage);
    const start = stage.camera.position.clone();
    stage.setCameraPreset(fly);
    for (let i = 0; i < 3; i++) frame(stage);
    const mid = stage.camera.position.clone();
    assert.ok(mid.distanceTo(start) > 0.001, `${name}: the flight never started`);
    stage.controls.dispatchEvent(new Event("start"));
    for (let i = 0; i < 5; i++) frame(stage);
    assert.ok(stage.camera.position.distanceTo(mid) < 1e-9, `${name}: the flight kept pulling`);
  }
});

// ── The Faults clock ────────────────────────────────────────────────────────
await check("Faults clock: a stale setState while playing does not move time back, seek does", () => {
  const { stage, frame } = MAKERS.Faults({}, { playing: true, elapsedSec: 12 });
  for (let i = 0; i < 30; i++) frame(stage);
  const at = stage.state.elapsedSec;
  assert.ok(at > 13, `should have run on from 12, is ${at}`);
  stage.setState({ ...FAULT_STATE, playing: true, elapsedSec: 12, surfaceOpacity: 0.8 });
  assert.equal(stage.state.elapsedSec, at);
  assert.equal(stage.state.surfaceOpacity, 0.8, "the rest of the state still lands");
  stage.seek(0);
  assert.equal(stage.state.elapsedSec, 0);
  stage.seek(NaN);
  assert.equal(stage.state.elapsedSec, 0);
});

await check("Faults clock: runs at 3x, tells the page about 10 times a second, and at once on a wrap", () => {
  const times = [];
  const { stage, frame } = MAKERS.Faults({ onTimeUpdate: (t) => times.push(t) }, { playing: true, elapsedSec: 10 });
  frame(stage);
  const from = stage.state.elapsedSec;
  times.length = 0;
  for (let i = 0; i < 125; i++) frame(stage); // 125 x 16 ms = 2 s
  assert.ok(Math.abs(stage.state.elapsedSec - from - 6) < 1e-6, "2 s at 3x is 6 s");
  assert.ok(times.length >= 15 && times.length <= 20, `${times.length} updates in 2 s`);

  const end = getScenarioById("shakeout-78").simDurationSec;
  stage.seek(end - 0.01);
  times.length = 0;
  frame(stage);
  assert.deepEqual(times, [0], "the wrap must be told at once");
});

await check("Faults clock: pausing keeps the exact moment and tells the page; paused, the page sets the time", () => {
  const times = [];
  const { stage, frame } = MAKERS.Faults({ onTimeUpdate: (t) => times.push(t) }, { playing: true });
  for (let i = 0; i < 10; i++) frame(stage);
  const at = stage.state.elapsedSec;
  times.length = 0;
  stage.setState({ ...FAULT_STATE, playing: false, elapsedSec: 12 });
  assert.equal(stage.state.elapsedSec, at);
  assert.deepEqual(times, [at]);
  stage.setState({ ...FAULT_STATE, playing: false, elapsedSec: 40 });
  frame(stage);
  assert.equal(stage.state.elapsedSec, 40);
  assert.equal(times.length, 1, "no updates while paused");
});

// ── OC map: moving the height slider ────────────────────────────────────────
await check("OC Map: no new label or rain pool per frame while heights animate, and the end state is a fresh build's", () => {
  const { stage, frame } = MAKERS["OC Map"]();
  frame();
  let pools = 0;
  const rebuild = stage.rebuildRainPool;
  stage.rebuildRainPool = function () { pools++; rebuild.call(this); };
  const label = stage.selectionSprite;
  const y0 = label.position.y;
  const made = canvases;
  stage.setLayers({ ...OC_LAYERS, verticalExaggeration: 4 });
  for (let i = 0; i < 5; i++) frame();
  assert.ok(stage.currentExag > 2 && stage.currentExag < 4, "should be mid-animation");
  assert.ok(stage.selectionSprite === label, "the label was remade mid-animation");
  assert.ok(label.position.y > y0, "the label must ride up with the ground");
  assert.deepEqual([pools, canvases - made], [0, 0]);
  for (const d of stage.rainDrops) assert.ok(d.y >= d.bottomY - 1e-6 && d.y <= d.topY + 1e-6, "a drop left its column");

  for (let i = 0; i < 300 && stage.currentExag !== 4; i++) frame();
  assert.equal(stage.currentExag, 4);
  assert.equal(pools, 1, "one rebuild once settled");

  const fresh = MAKERS["OC Map"]({}, { verticalExaggeration: 4 }).stage;
  const spot = (s) => [s.selectionSprite, s.selectionRing, s.selectionHalo].map((o) => o.position.toArray());
  assert.deepEqual(spot(stage), spot(fresh));
  const columns = (s) => s.rainDrops.map((d) => [d.stationIdx, d.bottomY, d.topY, d.speed]);
  assert.deepEqual(columns(stage), columns(fresh));
});

await check("OC Map: water and cloud pictures are smooth pixel data, canvas is only used for text", () => {
  for (const [make, size, space, wrap, repeat] of [
    [createWaterNormalTexture, 256, THREE.NoColorSpace, THREE.RepeatWrapping, 9],
    [createWaterAlbedoTexture, 256, THREE.SRGBColorSpace, THREE.RepeatWrapping, 6],
    [createSoftCloudTexture, 128, THREE.SRGBColorSpace, THREE.ClampToEdgeWrapping, 1],
  ]) {
    const before = canvases;
    const tex = make();
    assert.equal(canvases, before, `${make.name} made a canvas`);
    assert.ok(tex.isDataTexture && tex.version > 0, `${make.name}: needs a DataTexture marked for upload`);
    assert.equal(tex.image.data.length, size * size * 4);
    assert.deepEqual(
      [tex.magFilter, tex.minFilter, tex.generateMipmaps, tex.colorSpace, tex.wrapS, tex.wrapT, tex.repeat.x],
      [THREE.LinearFilter, THREE.LinearMipmapLinearFilter, true, space, wrap, wrap, repeat],
      make.name,
    );
  }
  const cloud = createSoftCloudTexture().image.data;
  assert.equal(cloud[(64 * 128 + 64) * 4 + 3], Math.round(0.92 * 255), "solid middle");
  assert.equal(cloud[3], 0, "clear corner");
  assert.equal(read("ocmap/scene.ts").match(/createElement\("canvas"\)/g).length, 2, "the two label canvases only");
});

// ── Pages ───────────────────────────────────────────────────────────────────
await check("Weather: only the newest request may answer; a new one or leaving the page aborts the old", () => {
  const requests = createLatestRequest();
  const first = requests.start();
  assert.ok(first.isCurrent() && !first.signal.aborted);
  const second = requests.start();
  assert.ok(!first.isCurrent() && first.signal.aborted, "the older request must be dropped");
  assert.ok(second.isCurrent() && !second.signal.aborted);
  requests.cancel();
  assert.ok(!second.isCurrent() && second.signal.aborted);
  assert.ok(requests.start().isCurrent(), "usable again after a cancel (React mounts twice in development)");

  const src = read("ocmap/OcMapPage.tsx");
  assert.match(src, /fetch\(url, \{[^}]*signal/);
  assert.match(src, /return \(\) => weatherRequest\.cancel\(\)/, "abort on unmount");
  assert.match(src, /\} else \{\s*weatherRequest\.cancel\(\);/, "abort when a scenario is chosen");
  for (const set of ["setWeather(payload)", "setWeatherLoading(false)"]) {
    assert.ok(src.includes(`if (isCurrent()) ${set}`), `${set} must be guarded`);
  }
  assert.match(src, /catch \(err\) \{\s*if \(!isCurrent\(\)\) return;/);
});

await check("Pages: a graphics hiccup restarts one view and never reloads the Builder", () => {
  for (const page of ["heart/HeartPage.tsx", "faults/FaultsPage.tsx", "ocmap/OcMapPage.tsx"]) {
    const src = read(page);
    assert.doesNotMatch(src, /location\.reload/, page);
    assert.match(src, /Restart 3D view/, page);
    assert.match(src, /onClick=\{restartStage\}/, page);
    assert.match(src, /\}, \[stageEpoch[^\]]*\]\);/, `${page}: the mount effect must follow the epoch`);
  }
  const oc = read("ocmap/OcMapPage.tsx");
  for (const ref of ["initialLayersRef", "initialWeatherRef", "initialSelectedRef"]) {
    assert.ok(oc.includes(`${ref}.current = `), `${ref} must be refreshed before a restart`);
  }
  assert.match(oc, /openPage\("\/faults"/);
  assert.match(oc, /openPage\("\/learn"/);
});

await check("Heart page: the animation loop owns the phase, React never writes its late copy back", () => {
  const src = read("heart/HeartPage.tsx");
  assert.doesNotMatch(src, /simRef\.current\.phase = phase/);
  assert.match(src, /simRef\.current\.phase = norm/, "scrubbing still writes it");
});

await check("Faults page: scrub, restart and launching a scenario all go through seek", () => {
  const src = read("faults/FaultsPage.tsx");
  assert.match(src, /stageRef\.current\?\.seek\(sec\)/);
  assert.equal(src.match(/\bseekTo\(/g).length, 3);
  assert.equal(src.match(/\bsetElapsedSec\(/g).length, 2, "only seekTo and the stage's own updates set the time");
});

await check("Tooltip stays inside a view of any size", () => {
  const tip = { width: 180, height: 40 };
  assert.deepEqual(placeTooltip({ x: 100, y: 100 }, tip, { width: 1200, height: 700 }), { left: 114, top: 88 });
  assert.deepEqual(placeTooltip({ x: 1190, y: 695 }, tip, { width: 1200, height: 700 }), { left: 1012, top: 652 });
  assert.deepEqual(placeTooltip({ x: 330, y: 2 }, tip, { width: 340, height: 300 }), { left: 152, top: 8 });
});

await check("Narrow tab: one drawer at a time, and the user's choice stands until the width crosses the line", () => {
  let d = { left: true, right: true, narrow: false };
  d = drawersAtWidth(d, 1200);
  assert.deepEqual(d, { left: true, right: true, narrow: false });
  d = drawersAtWidth(d, 640);
  assert.deepEqual(d, { left: true, right: false, narrow: true });
  d = withDrawer(d, "right", true);
  assert.deepEqual(d, { left: false, right: true, narrow: true });
  assert.equal(drawersAtWidth(d, 700), d, "still narrow: hands off");
  assert.equal(drawersAtWidth(d, 0), d, "a hidden tab measures 0 and must not count");
  assert.deepEqual(withDrawer(d, "right", false), { left: false, right: false, narrow: true });
  d = drawersAtWidth(d, 1000);
  assert.deepEqual(d, { left: false, right: true, narrow: false });
  d = withDrawer(d, "left", true);
  assert.deepEqual(d, { left: true, right: true, narrow: false }, "wide: both may be open");
  assert.equal(withDrawer(d, "left", true), d, "nothing changed: no new render");
});

await check("Narrow tab: no drawer may take more than half the page", () => {
  for (const page of ["heart/HeartPage.tsx", "faults/FaultsPage.tsx", "ocmap/OcMapPage.tsx"]) {
    const src = read(page);
    assert.match(src, /usePageDrawers\(pageRef/, page);
    assert.match(src, /ref=\{pageRef\}/, page);
    assert.equal(src.match(/w-\[\d+px\] max-w-\[50%\]/g)?.length, 2, `${page}: both drawers`);
  }
});

console.log("──────────────────────────────────────────────────────────────");
console.log(`Result: ${passed} passed, ${failed} failed\n`);
process.exit(failed > 0 ? 1 : 0);

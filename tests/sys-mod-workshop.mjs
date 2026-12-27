#!/usr/bin/env node
/**
 * 🔩 UNIVERSAL MOD WORKSHOP — the whole studio, mounted and clicked
 * Run: node tests/sys-mod-workshop.mjs
 * Mounts the real ModWorkshopSystem with its real panels in jsdom and works it the way a person does. jsdom has no
 * graphics card, so the 3D bay is swapped for a stand-in that records its props (that is how "click a 3D part" is
 * done here); the last check mounts the real bay to prove a machine without WebGL still gets a working page.
 * It does not judge how the bay looks: that needs a real browser.
 */
import "./lib/ts-resolve.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import { JSDOM } from "jsdom";

const FILE = "src/systems/mod-workshop/ModWorkshopSystem.tsx";
const KEY = "polio.mod-workshop.v1";

const dom = new JSDOM("<!doctype html><body></body>", { url: "http://localhost/", pretendToBeVisual: true });
const { window } = dom;
const { document } = window;
Object.assign(globalThis, { window, document, HTMLElement: window.HTMLElement, IS_REACT_ACT_ENVIRONMENT: true });

const STAND_IN = `data:text/javascript,${encodeURIComponent(
  "export function Workshop3DCanvas(props) { globalThis.__bay = props; return null; }",
)}`;
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "./Workshop3DCanvas" && ctx.parentURL?.endsWith("/ModWorkshopSystem.tsx")) {
      return { url: STAND_IN, shortCircuit: true };
    }
    return next(spec, ctx);
  },
});

const React = (await import("react")).default;
const { act } = await import("react");
const { createRoot } = await import("react-dom/client");
const { ModWorkshopSystem } = await import("../src/systems/mod-workshop/ModWorkshopSystem.tsx");
const { WORKSHOP_PACKS } = await import("../src/systems/mod-workshop/packs.ts");
const { getDefaultSelections } = await import("../src/systems/mod-workshop/carPhysics.ts");
const { evaluateWorkshopBuild } = await import("../src/systems/mod-workshop/boatPhysics.ts");

let passed = 0;
async function test(name, fn) {
  await fn();
  passed++;
  console.log(`  ok   ${name}`);
}

/* ---- a person at the screen ---- */
let unmount = () => {};
async function open(saved) {
  await unmount();
  window.localStorage.clear();
  if (saved !== undefined) window.localStorage.setItem(KEY, saved);
  await mount();
}
async function mount(node = React.createElement(ModWorkshopSystem, { systemId: "mod-workshop" })) {
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  await act(async () => root.render(React.createElement(React.StrictMode, null, node)));
  unmount = async () => {
    await act(async () => root.unmount());
    host.remove();
    unmount = () => {};
  };
  return host;
}
const bay = () => globalThis.__bay;
const $ = (sel) => document.querySelector(sel);
const parts = () => $('[data-workshop-column="parts"]');
const why = () => $('[data-workshop-column="why"]');
const bench = () => $('[data-workshop-column="bay"]');
const button = (area, text) => {
  const hits = [...area.querySelectorAll("button")].filter((b) => b.textContent.trim().startsWith(text));
  assert.ok(hits.length > 0, `no "${text}" button`);
  return hits[0];
};
const click = async (el) => {
  assert.ok(el, "nothing to click");
  assert.equal(el.disabled, false, `"${el.textContent}" is disabled`);
  await act(async () => el.click());
};
const slide = (input, value) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(input, String(value));
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
  });
const click3D = (slotId) => act(async () => bay().onSelectSlot(slotId));
const vehicle = (pack) => click(button(parts(), pack.name));
const charts = () => [...why().querySelectorAll("section svg[viewBox]")];
const ghosts = (chart) => chart.querySelectorAll('path[stroke-dasharray="4 3"]').length;
const saved = () => JSON.parse(window.localStorage.getItem(KEY));
const [vette, civic, bmw, boat] = WORKSHOP_PACKS;

console.log("Universal Mod Workshop — mounted studio checks");

await test("opens on a stock Corvette with all three columns filled in", async () => {
  await open();
  assert.equal(bay().pack, vette);
  assert.deepEqual(bay().selections, getDefaultSelections(vette));
  assert.equal(bay().activeSlotId, null);
  assert.equal(bay().bench.coverOpen, false);
  assert.match(parts().textContent, /Everything is stock/);
  assert.match(why().textContent, /What Changed & Why/);
  assert.match(bench().textContent, /Open hood/);
  assert.equal($("[data-workshop-reset-all]").disabled, true);
});

for (const pack of WORKSHOP_PACKS) {
  await test(`${pack.name}: every part clicked in 3D gets focus, its camera, and the ${pack === boat ? "hatch" : "hood"} only when needed`, async () => {
    await open();
    if (pack !== vette) await vehicle(pack);
    assert.equal(bay().pack, pack);
    assert.equal(bay().report.kind, pack.specs.kind);
    for (const slot of pack.slots) {
      if (bay().bench.coverOpen) await click(button(bench(), pack === boat ? "Hatch open" : "Hood open"));
      await click3D(slot.id);
      const camera = pack.cameraPresets.find((c) => c.id === slot.cameraPresetId);
      assert.equal(bay().activeSlotId, slot.id);
      assert.equal(bay().cameraPresetId, camera.id);
      assert.equal(bay().bench.coverOpen, Boolean(slot.needsCoverOpen || camera.openCover), slot.id);
      const tab = [...parts().querySelectorAll('[role="tab"][aria-selected="true"]')].map((t) => t.textContent);
      assert.ok(tab.includes(slot.label), `${slot.id}: its tab should be open, got ${tab}`);
    }
  });

  await test(`${pack.name}: fitting each part updates the bay, the numbers and the saved build`, async () => {
    for (const slot of pack.slots) {
      await click3D(slot.id);
      for (const option of slot.options) {
        await click(button(parts(), option.name));
        assert.equal(bay().selections.slots[slot.id], option.id);
        assert.equal(saved().builds[pack.id].slots[slot.id], option.id);
        assert.deepEqual(bay().report, evaluateWorkshopBuild(pack, bay().selections, false));
      }
      const other = slot.options.find((o) => o.id !== slot.defaultOptionId);
      await click(button(parts(), other.name));
      await click(button(parts(), "Reset"));
      assert.equal(bay().selections.slots[slot.id], slot.defaultOptionId, `${slot.id} did not reset`);
    }
    assert.deepEqual(bay().selections, getDefaultSelections(pack));
  });

  await test(`${pack.name}: every preset loads whole, and stock lines sit on every chart`, async () => {
    for (const preset of [...pack.presets].reverse()) {
      await click(button(parts(), preset.name));
      const stock = getDefaultSelections(pack);
      assert.deepEqual(bay().selections, {
        slots: { ...stock.slots, ...preset.selections },
        tuning: { ...stock.tuning, ...preset.tuning },
      });
      assert.equal(button(parts(), preset.name).getAttribute("aria-pressed"), "true");
      assert.ok(charts().length >= (pack === boat ? 2 : 4), `only ${charts().length} charts`);
      for (const c of charts()) assert.ok(ghosts(c) > 0, `${preset.id}: no stock line on "${c.getAttribute("aria-label")}"`);
      assert.doesNotMatch(document.body.textContent, /NaN|undefined|Infinity/);
    }
    // The factory preset is listed first, so it was applied last: it must be exactly stock.
    assert.match(parts().textContent, /Everything is stock/);
  });
}

await test("Compare against stock hides and brings back every ghost line", async () => {
  await open();
  await click(button(parts(), "Track Day"));
  const toggle = parts().querySelector('input[role="switch"]');
  await click(toggle);
  assert.equal(charts().reduce((n, c) => n + ghosts(c), 0), 0);
  await click(toggle);
  for (const c of charts()) assert.ok(ghosts(c) > 0);
});

await test("stock ghost lines are the factory car on the same road: they ignore your parts but follow Dry/Wet", async () => {
  await open();
  const ghostPaths = () => charts().flatMap((c) => [...c.querySelectorAll('path[stroke-dasharray="4 3"]')].map((p) => p.getAttribute("d")));
  const buildPaths = () => charts().flatMap((c) => [...c.querySelectorAll('path[stroke-linecap="round"]')].map((p) => p.getAttribute("d")));
  assert.deepEqual(ghostPaths(), buildPaths(), "a stock car must sit exactly on its own ghost");
  await click(button(bench(), "Wet"));
  assert.deepEqual(ghostPaths(), buildPaths(), "still true in the wet, so stock was tested on the wet road too");
  assert.deepEqual(bay().report, evaluateWorkshopBuild(vette, getDefaultSelections(vette), true));
  await click(button(parts(), "Track Day"));
  assert.notDeepEqual(ghostPaths(), buildPaths());
});

await test("sliders tune by hand without refitting the 3D parts, and one Reset puts them back", async () => {
  await open();
  await click3D("suspension");
  await click(button(parts(), "Adjustable coilovers"));
  const slots = bay().selections.slots;
  const before = bay().report.bumpSettleMs;
  await slide($("#mw-knob-stiffness"), 9);
  assert.equal(bay().selections.tuning.stiffness, 9);
  assert.equal(bay().selections.slots, slots, "the same slots object, or the bay replays its fit animation on every tick");
  assert.notEqual(bay().report.bumpSettleMs, before);
  await click(button(parts(), "Reset"));
  assert.deepEqual(bay().selections, getDefaultSelections(vette));
});

await test("Reset whole build and presets can be undone, until you change something by hand", async () => {
  await open();
  await click3D("brakes");
  await click(button(parts(), vette.slots.find((s) => s.id === "brakes").options[2].name));
  const mine = bay().selections;
  await click($("[data-workshop-reset-all]"));
  assert.deepEqual(bay().selections, getDefaultSelections(vette));
  await click($("[data-workshop-undo]"));
  assert.deepEqual(bay().selections, mine);
  await click(button(parts(), "Track Day"));
  await click3D("tires");
  await click(button(parts(), vette.slots.find((s) => s.id === "tires").options[0].name));
  assert.equal($("[data-workshop-undo]"), null);
});

await test("each vehicle keeps its own build, through a switch and through a reload", async () => {
  await open();
  await click(button(parts(), "Twin-Turbo Monster"));
  const monster = bay().selections;
  await click(button(bench(), "8 Hard Stops"));
  await vehicle(boat);
  assert.equal(bay().bench.activeTest, "idle", "a boat has no brake test");
  assert.equal(bay().cameraPresetId, boat.cameraPresets[0].id);
  await click(button(parts(), "Ski Day"));
  const ski = bay().selections;
  await vehicle(vette);
  assert.deepEqual(bay().selections, monster);
  await vehicle(boat);
  await unmount();
  await mount();
  assert.equal(bay().pack, boat);
  assert.deepEqual(bay().selections, ski);
  await vehicle(vette);
  assert.deepEqual(bay().selections, monster);
});

await test("damaged, outdated or blocked storage never breaks it", async () => {
  for (const bad of ["{oops", "null", "[]", '"x"', '{"packId":7,"builds":[]}', '{"packId":"gone","builds":{"corvette-v8":null}}']) {
    await open(bad);
    assert.equal(bay().pack, vette, bad);
    assert.deepEqual(bay().selections, getDefaultSelections(vette), bad);
  }
  await open(JSON.stringify({
    packId: bmw.id,
    builds: { [bmw.id]: { slots: { brakes: "carbon-ceramic", tires: "moon-boots", extra: "x" }, tuning: { camberDeg: -99, stiffness: "9", boostTarget: 2 } } },
  }));
  const stock = getDefaultSelections(bmw);
  assert.equal(bay().pack, bmw);
  assert.deepEqual(bay().selections, {
    slots: { ...stock.slots, brakes: "carbon-ceramic" },
    tuning: { ...stock.tuning, camberDeg: -5, boostTarget: 2 },
  });

  const proto = window.Storage.prototype;
  const { getItem, setItem } = proto;
  proto.getItem = proto.setItem = () => {
    throw new Error("blocked");
  };
  try {
    await unmount();
    await mount();
    await vehicle(civic);
    assert.equal(bay().pack, civic);
  } finally {
    Object.assign(proto, { getItem, setItem });
  }
});

await test("a \"what changed\" note jumps to the part that caused it", async () => {
  await open();
  await click(button(parts(), "Track Day"));
  const note = [...why().querySelectorAll("button")].find((b) => vette.slots.some((s) => b.textContent.includes(s.label)));
  await click(note);
  assert.ok(bay().activeSlotId, "a part should be focused");
  assert.ok(note.textContent.includes(vette.slots.find((s) => s.id === bay().activeSlotId).label));
});

await test("narrow screens show one panel at a time, and touching a 3D part brings the parts panel back", async () => {
  await open();
  const shown = () => [parts(), why()].map((el) => el.classList.contains("block"));
  assert.deepEqual(shown(), [true, false]);
  await click($('[data-workshop-pane="why"]'));
  assert.deepEqual(shown(), [false, true]);
  await click3D("brakes");
  assert.deepEqual(shown(), [true, false]);
  for (const el of [parts(), why()]) assert.ok(el.classList.contains("@min-[960px]:block"), "wide screens always show both");
});

await test("the real 3D bay takes the same props, and without WebGL says so instead of taking the page down", async () => {
  await open();
  const props = bay();
  await unmount();
  const { Workshop3DCanvas } = await import("../src/systems/mod-workshop/Workshop3DCanvas.tsx");
  const { error } = console;
  console.error = () => {};
  try {
    const host = await mount(React.createElement(Workshop3DCanvas, props));
    assert.ok(host.querySelector(`[data-workshop-bay="${vette.id}"]`));
    assert.match(host.textContent, /Your build is safe/);
  } finally {
    console.error = error;
  }
});

await test("the studio file itself stays free of Three.js and Builder imports", () => {
  const src = fs.readFileSync(FILE, "utf8");
  assert.doesNotMatch(src, /from\s+["'](three|@\/)/);
});

await unmount();
window.close();
console.log(`All ${passed} checks passed.`);

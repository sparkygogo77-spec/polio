// node --import ./tests/lib/ts-resolve.mjs tests/left-physics-panels.mjs
// Covers: src/features/play/ModPhysicsPanel.tsx, src/features/play/PlayBar.tsx
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { JSDOM } from "jsdom";
import React, { act, createElement } from "react";
import { usePowerSlam } from "../src/features/play/powerSlam.ts";

// Resolve the shell's config alias and Next's extensionless entry points in Node.
registerHooks({ resolve(spec, ctx, next) {
  if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
  if (spec.startsWith("next/")) spec += ".js";
  return next(spec, ctx);
} });
const { ModPhysicsPanel, openPanel } = await import("../src/features/play/ModPhysicsPanel.tsx");
const two = ["Move", "Speed"];
assert.deepEqual(openPanel([], "Move"), ["Move"]);
assert.deepEqual(openPanel(["Move"], "Move"), []);
assert.deepEqual(openPanel(two, "Ring"), ["Speed", "Ring"]);
assert.deepEqual(openPanel(two, "Move"), ["Speed"]);
assert.deepEqual(two, ["Move", "Speed"]);

const { window } = new JSDOM("<div id='host'></div>", { pretendToBeVisual: true, url: "http://localhost" });
for (const key of ["document", "HTMLElement", "HTMLFormElement", "HTMLInputElement", "Element", "Node", "MutationObserver", "CustomEvent", "Event", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame"])
  globalThis[key] = window[key];
globalThis.window = window;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.ResizeObserver = class { observe() {} disconnect() {} };
const { createRoot } = await import("react-dom/client");
const host = document.querySelector("#host");
const root = createRoot(host);
function Play() {
  const [openPanels, set] = React.useState([]);
  return createElement(ModPhysicsPanel, { stage: null, hidden: false, speed: 12.3, superSpeed: false,
    openPanels, togglePanel: id => set(list => openPanel(list, id)) });
}
const click = async button => act(() => button.click());
const rail = () => [...host.querySelectorAll("[data-mod-physics] button")];
const ids = () => [...host.querySelectorAll("[data-physics-panel]")].map(p => p.dataset.physicsPanel);
const controls = {
  Move: ["Titanfall Slide & Slide-Hop", "Crouch while sprinting", "12.3 blocks/s"],
  Speed: ["Super Speed", "Speedster Time-Slow Bubble", "Radius10 blocks", "Time Scale", "Water Running"],
  Crater: ["Drop Crater", "Reset Terrain"],
  Ring: ["16-Seg Verlet Rope", "Drop Black Hole", "Fell / Uproot Tree", "Throw Axe", "Place Portals", "Shield Reflect", "Power Landing Mode"],
};
await act(() => root.render(createElement(Play)));
assert.deepEqual(ids(), []);
assert.equal(rail().length, 4);
for (const [index, id] of Object.keys(controls).entries()) {
  assert.ok(rail()[index].textContent.endsWith(id));
  await click(rail()[index]);
  assert.deepEqual(ids(), [id]);
  for (const [group, labels] of Object.entries(controls))
    for (const label of labels) assert.equal(host.textContent.includes(label), group === id, id + " / " + label);
  assert.equal(!!host.querySelector("[data-super-speed]"), id === "Speed");
  if (id === "Ring") {
    for (const label of ["Plough", "Stop", "Dissolve"]) {
      const button = [...host.querySelectorAll("button")].find(b => b.textContent === label);
      await click(button);
      assert.equal(usePowerSlam.getState().mode, label.toLowerCase());
      assert.equal(button.dataset.state, "on");
    }
  }
  await click(rail()[index]);
  assert.deepEqual(ids(), []);
}
for (const button of rail()) await click(button);
assert.deepEqual(ids(), ["Crater", "Ring"]);
await click(rail()[Object.keys(controls).indexOf("Speed")]);
assert.deepEqual(ids(), ["Ring", "Speed"]);

// JSDOM has no layout. Simulate a half-scale viewer and drag beyond both edges.
const panel = host.querySelector("[data-physics-panel='Speed']");
const handle = panel.querySelector("[aria-label='Drag Speedster']");
const stack = panel.parentElement, layer = stack.parentElement;
Object.defineProperties(layer, { clientWidth: { value: 800 }, clientHeight: { value: 600 } });
Object.defineProperties(panel, { offsetWidth: { value: 280 }, offsetHeight: { value: 200 } });
Object.defineProperty(stack, "offsetLeft", { value: 520 });
layer.getBoundingClientRect = () => ({ left: 10, top: 10, width: 400, height: 300 });
panel.getBoundingClientRect = () => ({ left: 270, top: 10 });
handle.setPointerCapture = () => {};
handle.hasPointerCapture = () => true;
const point = (type, clientX, clientY) => handle.dispatchEvent(new window.MouseEvent(type, { bubbles: true, clientX, clientY }));
point("pointerdown", 275, 15);
point("pointermove", 115, 65);
assert.equal(panel.style.transform, "translate(-320px, 100px)");
point("pointermove", -20, 500);
assert.equal(panel.style.transform, "translate(-520px, 400px)");
await click(host.querySelector("[aria-label='Close Speedster']"));
assert.deepEqual(ids(), ["Ring"]);
await act(() => root.unmount());
window.close();
console.log("ok  Play rail, category controls, two-panel queue and Power Landing");

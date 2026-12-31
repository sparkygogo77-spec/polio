// The PC HUD and the BMW screen ask this computer for its numbers only in a Builder on localhost with the tab in view.
// Anywhere else (the public site) "127.0.0.1" is the visitor's own PC, so no request may leave, and samples say so.
// Mounts the two real screens in jsdom with a stand-in fetch and hand-driven timers. No browser, no server.
// Run: node tests/pc-feed-local-only.mjs
// Covers: src/systems/pc-benchmark-hud/localFeed.ts, src/systems/pc-benchmark-hud/store.ts, src/systems/pc-benchmark-hud/SystemView.tsx, src/systems/pc-benchmark-hud/HudInfographic.tsx, src/systems/pc-benchmark-hud/FloatView.tsx, src/systems/bmw-car-screen/store.ts, src/systems/bmw-car-screen/SystemView.tsx
import "./lib/ts-resolve.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, readdirSync } from "node:fs";
import { JSDOM } from "jsdom";

const FEED = "http://127.0.0.1:47829/api/hud-feed";
const metrics = { totalCpuPct: 13, ramPct: 57, totalProcesses: 345, totalRamMB: 32000, usedRamMB: 18240, worthyProcs: 3, worthyRamMB: 99 };
const dom = new JSDOM("<!doctype html><body></body>", { url: "http://localhost:3000/builder" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const React = await import("react");
const { createRoot } = await import("react-dom/client");
const { PcBenchmarkHudSystemView } = await import("../src/systems/pc-benchmark-hud/SystemView.tsx");
const { PcBenchmarkHudFloatView } = await import("../src/systems/pc-benchmark-hud/FloatView.tsx");
const { BmwCarScreenSystemView } = await import("../src/systems/bmw-car-screen/SystemView.tsx");
const SCREENS = { hud: PcBenchmarkHudSystemView, corner: PcBenchmarkHudFloatView, bmw: BmwCarScreenSystemView };

/** Mounts one screen at an address and hands back what it asked for and what it says. */
async function open(name, url, { visible = true, answer = true } = {}) {
  dom.reconfigure({ url });
  dom.window.localStorage.clear();
  let state = visible ? "visible" : "hidden";
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
  Object.defineProperty(document, "hidden", { configurable: true, get: () => state !== "visible" });
  const timers = new Map();
  let n = 0;
  window.setInterval = (fn) => { timers.set(++n, fn); return n; };
  window.clearInterval = (id) => timers.delete(id);
  const asked = [];
  globalThis.fetch = async (u) => {
    asked.push(String(u));
    if (!answer) throw new TypeError("refused");
    return new Response(JSON.stringify({ ok: true, metrics }));
  };
  const settle = (fn) => React.act(async () => { fn(); await new Promise((r) => setTimeout(r, 5)); });
  const box = document.body.appendChild(document.createElement("div"));
  const root = createRoot(box);
  await settle(() => root.render(React.createElement(SCREENS[name], { onExit() {} })));
  return {
    asked,
    text: () => box.textContent,
    tick: () => settle(() => [...timers.values()].forEach((f) => f())),
    show: (on) => settle(() => { state = on ? "visible" : "hidden"; document.dispatchEvent(new dom.window.Event("visibilitychange")); }),
    close: async () => { await settle(() => root.unmount()); box.remove(); assert.equal(timers.size, 0, "timers stop on close"); },
  };
}

const PUBLIC = ["https://polio-two.vercel.app/builder", "https://localhost.evil.test/", "https://127.0.0.1.nip.io/", "http://192.168.1.20:3000/"];
for (const name of Object.keys(SCREENS)) {
  test(`${name}: the public site asks for nothing and says its numbers are samples`, async () => {
    for (const url of PUBLIC) {
      const s = await open(name, url);
      await s.tick();
      await s.show(false);
      await s.show(true);
      await s.tick();
      assert.deepEqual(s.asked, [], url);
      assert.match(s.text(), name === "bmw" ? /SAMPLE CPU[\s\S]*Sample numbers, not your PC/ : /SAMPLE DATA/);
      assert.doesNotMatch(s.text(), /LIVE PC|LIVE: Connected|HOME PC|Live feed from|MEASURED GAIN/);
      await s.close();
    }
  });

  test(`${name}: a local Builder still shows the live numbers`, async () => {
    for (const url of ["http://localhost:3000/builder", "http://127.0.0.1:3000/workspace", "http://[::1]:3000/"]) {
      const s = await open(name, url);
      assert.deepEqual(s.asked, [FEED], url);
      assert.match(s.text(), /345/);
      assert.match(s.text(), name === "bmw" ? /HOME PC CPU13%[\s\S]*Live feed from PC Control Center/ : /LIVE PC/);
      assert.doesNotMatch(s.text(), /SAMPLE DATA|SAMPLE CPU|SIMULATED GAIN|Sample numbers/);
      await s.tick();
      assert.equal(s.asked.length, 2, "keeps polling");
      await s.close();
    }
  });

  test(`${name}: a hidden tab stops asking, keeps its numbers, and catches up when shown`, async () => {
    const s = await open(name, "http://localhost:3000/builder");
    await s.show(false);
    await s.tick();
    await s.tick();
    assert.equal(s.asked.length, 1);
    assert.match(s.text(), /345/);
    await s.show(true);
    assert.equal(s.asked.length, 2, "asks at once when shown");
    await s.close();
    await s.show(true);
    assert.equal(s.asked.length, 2, "closed screens stay quiet");
    const h = await open(name, "http://localhost:3000/builder", { visible: false });
    await h.tick();
    assert.deepEqual(h.asked, [], "opened hidden");
    await h.close();
  });

  test(`${name}: with PC Control Center off, a local Builder falls back to labelled samples`, async () => {
    const s = await open(name, "http://localhost:3000/builder", { answer: false });
    assert.equal(s.asked.length, 1);
    assert.match(s.text(), name === "bmw" ? /SAMPLE CPU/ : /SAMPLE DATA/);
    await s.close();
  });
}

test("neither system reaches the network except through the guard", () => {
  for (const dir of ["pc-benchmark-hud", "bmw-car-screen"]) {
    for (const f of readdirSync(`src/systems/${dir}`)) {
      if (f === "localFeed.ts") continue;
      assert.doesNotMatch(readFileSync(`src/systems/${dir}/${f}`, "utf8"), /\bfetch\(|47829|XMLHttpRequest|WebSocket|EventSource|sendBeacon/, `${dir}/${f}`);
    }
  }
});

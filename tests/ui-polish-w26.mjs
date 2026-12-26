// Covers: src/features/play/SandboxLabs.tsx, src/features/agents/cpages/AllInOneCoordPanel.tsx, src/features/models/float/FloatModels.tsx
// Pure Node + jsdom, no server: the real thumbnail press (openShipped) reaching the lab dock and the C-Panel, the status
// checklist's words, and the one Cycle control.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";
import React, { act, createElement as h } from "react";
import ts from "typescript";
import * as model from "../src/features/agents/coordpanel/groupChatModel.ts";
import * as usage from "../src/features/agents/cpages/modelUsage.ts";
import * as desktopTitle from "../src/features/agents/desktopTitle.ts";

const require = createRequire(import.meta.url);
const { JSDOM } = require(require.resolve("jsdom", { paths: [process.cwd(), join(homedir(), "PolioHelper/polio")] }));
const { window } = new JSDOM("<main></main>", { url: "http://localhost", pretendToBeVisual: true });
const { document } = window;
Object.assign(globalThis, { window, document, localStorage: window.localStorage, CustomEvent: window.CustomEvent,
  HTMLDetailsElement: window.HTMLDetailsElement, IS_REACT_ACT_ENVIRONMENT: true });
/* jsdom lays nothing out: a thing has a size unless a shut <details> or a hidden box holds it. */
for (const k of ["offsetWidth", "offsetHeight"]) Object.defineProperty(window.HTMLElement.prototype, k, { get() { return this.isConnected && !this.closest("details:not([open]), [hidden]") ? 100 : 0; } });
window.HTMLElement.prototype.scrollIntoView = () => {};
const { createRoot } = require("react-dom/client");

let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log("  ok " + name); };
const read = (p) => readFileSync(new URL("../src/features/" + p, import.meta.url), "utf8");
const nothing = new Proxy({}, { get: (_t, k) => (k === "__esModule" ? true : () => null) });
function load(path, imports) {
  const { outputText } = ts.transpileModule(read(path), { fileName: path, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } });
  const exports = {};
  new Function("exports", "require", outputText)(exports, (id) => imports[id] ?? (/^react(-dom)?(\/|$)/.test(id) ? require(id) : nothing));
  return exports;
}
const ui = {
  Button: ({ size, variant, ...p }) => h("button", { type: "button", ...p }), Slider: () => null, Switch: () => null,
  VirtualList: ({ items, renderItem }) => h("div", null, items.map((x, i) => h("div", { key: i }, renderItem(x)))),
};
const wait = (ms) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const find = (s) => document.querySelector(s);
const press = async (m) => { let d; await act(async () => { d = chat.openShipped(m); }); return d; };
const pulse = () => find("[data-highlight-pulse]");

const chat = load("agents/coordpanel/CoordGroupChat.tsx", { "./groupChatModel": model, "@/core/ui": ui });
const labs = load("play/SandboxLabs.tsx", {
  "@/core/ui": ui, "../agents/coordpanel/groupChatModel": model, "./craterSim": { yields: {} },
  "./modHubPresets": { useModHubHost: () => ({ open: false, here: false }) },
  "./DoomBossCoopPanel": { DoomBossCoopPanel: () => h("aside", { "aria-label": "Doom boss co-op" }) },
});
let watching = 0, helper = { lag: null, s: null }, feed = { providers: [], chats: [] };
const panel = load("agents/cpages/AllInOneCoordPanel.tsx", {
  "@/core/ui": ui, "../coordpanel/CoordGroupChat": { ...chat, CoordGroupChat: () => null }, "../coordpanel/groupChatModel": model, "./modelUsage": usage,
  "../desktopTitle": desktopTitle,
  "../coordpanel/UsageStrip": { useUsageSnapshot: () => feed },
  "@/features/home/helperWatch": { useHelperWatch: (pick) => pick(helper), watchHelper: () => { watching++; return () => { watching--; }; } },
});
const shipped = (extra) => ({ id: "m1", at: "2026-12-21T10:00:00Z", fromId: "opus", text: "Shipped", ...extra });
async function mount(el, run) {
  const root = createRoot(find("main"));
  await act(async () => root.render(el));
  try { await run(root); } finally { await act(async () => root.unmount()); }
}
const dockIn = (Wrap) => h(Wrap, null, h("summary", null, "Crater"), h(labs.CraterSimulator, { kit: { gun: { ads: {} } } }));

await test("a Hub shortcut only opens the lab dock for its own kit", async () => {
  const a = {}, b = {};
  await mount(h("div", null, ...[a,b].map((kit, key) => h("div", {key}, h(labs.SandboxLabs, {kit})))), async () => {
    const detail = { from: "modhub", kit: b, panel: "sandbox", selector: '[data-lab="doomBoss"]' };
    await act(async () => window.dispatchEvent(new window.CustomEvent(model.HIGHLIGHT_EVENT, {detail})));
    assert.deepEqual([...document.querySelectorAll('[data-lab="doomBoss"]')].map(el => el.getAttribute("aria-pressed")), ["false","true"]);
  });
});

await test("a sandbox thumbnail unfolds the section, traces the lab dock, and the glow ends after 2.2 s", () => mount(dockIn("details"), async () => {
  assert.equal(find("details").open, false);
  const d = await press(shipped({ text: "Shipped the sandbox lab dock" }));
  assert.equal(d.handled, true);
  await wait(120);
  assert.equal(find("details").open, true);
  assert.equal(pulse(), find("[data-lab-dock]"));
  assert.match(find("#polio-highlight-css").textContent, /polio-edge-trace/);
  await wait(1900);
  assert.ok(pulse(), "still lit just before the end");
  await wait(500);
  assert.equal(pulse(), null);
}));

await test("a thumbnail that names a lab opens it and traces its panel, by selector or by name", async () => {
  for (const target of [{ panel: "sandbox", selector: "[data-lab=doomBoss]" }, { panel: "sandbox", label: "Doom Boss Co-op Lab" }])
    await mount(dockIn("div"), async () => {
      assert.equal(find("aside"), null);
      await press(shipped({ target }));
      await wait(250);
      assert.ok(find("aside"));
      assert.equal(pulse(), find("aside"));
    });
});

await test("the dock leaves alone: other panels, another named spot, and itself when hidden", () => mount(dockIn("div"), async () => {
  const send = (detail) => { const d = { ms: 2200, from: "x", label: "", ...detail }; window.dispatchEvent(new window.CustomEvent(model.HIGHLIGHT_EVENT, { detail: d })); return !!d.handled; };
  assert.equal(send({ panel: "usage", selector: "[data-highlight-target=usage]" }), false);
  assert.equal(send({ panel: "sandbox", selector: "#somewhere-else" }), false);
  find("main").hidden = true;
  assert.equal(send({ panel: "sandbox", selector: model.PANEL_INFO.sandbox.selector }), false);
  find("main").hidden = false;
}));

await test("leaving the page takes the listener and the glow with it", async () => {
  await mount(dockIn("div"), async () => { await press(shipped({ text: "Shipped the sandbox lab" })); await wait(100); assert.ok(pulse()); });
  assert.equal(chat.openShipped(shipped({ text: "Shipped the sandbox lab" })).handled, undefined);
});

await test("a usage thumbnail unfolds the quotas box in the C-Panel and traces it", async () => {
  localStorage.setItem("polio.cpanel.allinone.fold.v1", JSON.stringify({ quotas: true }));
  await mount(h(panel.AllInOneCoordPanel), async () => {
    const box = find("[data-highlight-target=usage]");
    assert.equal(box.children.length, 1, "starts folded");
    await press(shipped({ text: "Shipped the usage graph" }));
    await wait(150);
    assert.equal(box.children.length > 1, true);
    assert.equal(pulse(), box);
  });
});

const lag = (x) => ({ late: false, merges: 0, since: null, live: "abc", vercel: null, error: null, ...x });
await test("checklist words: live, waiting, working, and never a tick when the check failed", () => {
  const say = (...a) => { const s = panel.liveChecklist(...a); return [s.badge, s.tone, s.rows[0].text]; };
  assert.deepEqual(say(lag(), "current", []), ["Live · 0 working", "ok", "Every merged update is on the live site"]);
  const late = say(lag({ merges: 2, since: Date.parse("2026-12-21T10:00:00Z"), vercel: "Rate limited" }), "current", ["C96"]);
  assert.deepEqual(late.slice(0, 2), ["2 not live · 1 working", "wait"]);
  assert.match(late[2], /^2 merged updates are not on the live site yet since .+ \(Vercel: Rate limited\)$/);
  assert.deepEqual(say(lag({ error: "GitHub said 500", merges: 3 }), "current", []), ["Live ? · 0 working", "unknown", "Could not check the live site: GitHub said 500"]);
  for (const x of [say(null, "none", []), say(null, null, []), say(lag({ live: null }), "current", [])]) assert.equal(x[1], "unknown");
  assert.match(panel.liveChecklist(null, null, [..."abcdefgh"]).rows.at(-1).text, /a, b, c, d, e, f \+2 more$/);
});

await test("the badge sits at the right end of the header's top row, opens on a press, and counts every running chat", async () => {
  helper = { lag: lag({ merges: 1 }), s: { k: "behind" } };
  feed = { providers: [], chats: [{ id: "a", code: "C96", kind: "lane", model: "gpt-6.3-astra", state: "working" }, { id: "b", code: "C97", kind: "lane", model: "fable", state: "done" }] };
  await mount(h(panel.AllInOneCoordPanel), async () => {
    assert.equal(watching, 1);
    const badge = find("[data-live-status]");
    const title = find("[data-cp-top]").firstElementChild;
    assert.equal(badge, title.lastElementChild);
    assert.equal(title.style.flexBasis, "100%");
    assert.equal(badge.style.marginLeft, "auto");
    assert.match(badge.textContent, /1 not live · 1 working/);
    assert.equal(find("[data-live-checklist]"), null);
    await act(async () => badge.click());
    assert.deepEqual([...document.querySelectorAll("[data-live-row]")].map((x) => x.dataset.liveRow), ["pushed", "helper", "working"]);
    assert.match(find("[data-live-row=working]").textContent, /C96/);
    await act(async () => badge.click());
    assert.equal(find("[data-live-checklist]"), null);
  });
  assert.equal(watching, 0);
});

await test("every lab panel has a root the trace can find", () => {
  const src = read("play/SandboxLabs.tsx");
  for (const [, name, from] of src.matchAll(/import \{ (\w+Panel|FpsStutterHud) \} from "(\.[^"]+)"/g)) {
    const body = read(from.startsWith("./") ? "play/" + from.slice(2) + ".tsx" : from.slice(3) + ".tsx");
    if (["AnatomyPanel", "SniperAdsPanel", "MountainLiftPanel"].includes(name)) continue; // drawn inside the dock's own section, or not a dock lab
    assert.match(body, /role="dialog"|<aside|<section[^>]*aria-label|data-moon-ring-panel|data-iron-man-rig/, name);
  }
});

await test("one Cycle control: the pill hides the anvil's old Preview Cycle and its pause key", () => {
  const floats = read("models/float/FloatModels.tsx"), anvil = read("models/anvil/AnvilUi.tsx");
  const css = /const OLD_CYCLE_CSS = "([^"]+)"/.exec(floats)?.[1];
  assert.ok(css && floats.includes("<style>{OLD_CYCLE_CSS}</style>"));
  assert.equal(floats.match(/data-preview-cycle-open=""/g).length, 1);
  assert.match(anvil, /data-anvil-cycle=""[^\n]*<\/Button>\s*<Button[^>]*title="Change the pause between stages"/, "the old pair is still laid out as the rule expects");
  const page = new JSDOM(`<style>${css}</style><button data-anvil-spin></button><button data-anvil-cycle></button><button id="pause"></button><button id="next"></button>`).window;
  const shown = (s) => page.getComputedStyle(page.document.querySelector(s)).display !== "none";
  assert.deepEqual(["[data-anvil-spin]", "[data-anvil-cycle]", "#pause", "#next"].map(shown), [true, false, false, true]);
});

await test("the rating panel's toolbar is what a rating thumbnail traces", () => {
  assert.match(read("models/float/FloatModels.tsx"), /<div data-highlight-target="rating"/);
  assert.match(model.PANEL_INFO.rating.selector, /^\[data-highlight-target=rating\]/);
});

window.close();
console.log(`PASS ${passed} checks: highlight trace, status checklist, one Cycle control`);
process.exit(0);

// Covers: src/features/play/SandboxLabs.tsx, src/features/models/held/ringOrientation.ts, src/features/agents/replies/NoteMass.tsx
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import { Euler, Quaternion, Vector3 } from "three";
import { faceRingOutward, ringOrientation } from "../src/features/models/held/ringOrientation.ts";

const read = path => readFileSync(new URL("../src/features/" + path, import.meta.url), "utf8");
const require = createRequire(import.meta.url);
function load(path, mocks = {}) {
  const { outputText } = ts.transpileModule(read(path), { fileName: path, compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
  } });
  const exports = {};
  new Function("exports", "require", "document", outputText)(exports, name => mocks[name] ?? require(name), { body: {} });
  return exports;
}

const { NoteMass, useLanded } = load("agents/replies/NoteMass.tsx");
assert.equal(NoteMass({ coordId: "test", lastAt: () => "", onGrow() {} }), null);
assert.deepEqual(useLanded.getState().list, []);

// Press the lab dock's real chips, with every panel a lightweight stand-in named after its component.
const stubs = new Proxy({}, { get: (_t, key) => (key === "__esModule" ? true : String(key)) });
const components = new Map();
let slots = [], cursor = 0;
const React = {
  Fragment: "fragment", useRef: current => ({ current }), useLayoutEffect: fn => fn(),
  useState(initial) {
    const own = slots, i = cursor++;
    if (!(i in own)) own[i] = typeof initial === "function" ? initial() : initial;
    return [own[i], next => { own[i] = typeof next === "function" ? next(own[i]) : next; }];
  },
};
const { CraterSimulator } = load("play/SandboxLabs.tsx", new Proxy({ react: React, "react-dom": { createPortal: node => node }, "./craterSim": { yields: {} },
  "./modHubPresets": { useModHubHost: () => ({ open: false, here: false, toggle() {}, close() {} }) } }, {
  get: (own, name) => own[name] ?? (name.startsWith("react/") ? undefined : stubs),
}));
function nodes(el) {
  if (Array.isArray(el)) return el.flatMap(nodes);
  if (!el?.props) return [];
  if (typeof el.type !== "function") return [el, ...nodes(el.props.children)];
  // Each component keeps its own state between renders.
  const outer = [slots, cursor];
  if (!components.has(el.type)) components.set(el.type, []);
  slots = components.get(el.type); cursor = 0;
  const out = nodes(el.type(el.props));
  [slots, cursor] = outer;
  return out;
}
const kit = { gun: { ads: {} } };
let given = kit;
const render = () => nodes({ type: CraterSimulator, props: { kit: given } });
const labsToTry = [
  ["mobs", "Intelligent Mobs & MIB AI Lab", "IntelligentMobsPanel"],
  ["sniper", "Sniper ADS Tuning", "SniperAdsPanel"],
  ["anatomy", "Anatomy Wound Lab", "AnatomyPanel"],
];
for (const [id, title, type] of labsToTry) {
  const chip = () => render().find(n => n.props["data-lab"] === id);
  assert.ok(chip() && !chip().props.disabled, title);
  assert.equal(chip().props["aria-label"], title, "the short chip keeps its full spoken name");
  assert.equal(chip().props["aria-pressed"], false);
  chip().props.onClick();
  assert.equal(chip().props["aria-pressed"], true);
  const panel = render().find(n => n.type === type);
  assert.ok(panel, title);
  if (id === "sniper") assert.equal(panel.props.ads, kit.gun.ads);
  if (id === "mobs") assert.equal(panel.props.kit, kit);
  chip().props.onClick();
  assert.ok(!render().some(n => n.type === type));
}
// Without a player in the sandbox the two labs that need one are off; the rest still open.
given = null;
assert.deepEqual(labsToTry.map(([id]) => !!render().find(n => n.props["data-lab"] === id).props.disabled), [true, true, false]);

function check(q, forward) {
  assert.ok(new Vector3(0, 0, 1).applyQuaternion(q).distanceTo(forward) < 1e-8);
  assert.ok(new Vector3(0, 1, 0).applyQuaternion(q).distanceTo(new Vector3(0, 1, 0)) < 1e-8);
}
check(ringOrientation(), new Vector3(1, 0, 0));
const wrist = new Quaternion().setFromEuler(new Euler(.4, -.8, 1.2));
check(wrist.clone().multiply(faceRingOutward(new Quaternion(), wrist)), new Vector3(0, 0, -1));
for (const path of ["models/held/hands.ts", "play/kit.ts"]) assert.match(read(path), /faceRingOutward\(/);
// Exercise the actual panels and their state machines without running the fight clock.
await import("./lib/node-ts.mjs");
const hub = await import("../src/features/play/modHubPresets.ts");
const boss = await import("../src/features/play/doomBossCoop.ts");
const snd = await import("../src/features/play/sndMatch.ts");
const combat = await import("../src/features/play/mpCombatRules.ts");
const effects = [];
const panelReact = {
  ...React, useRef: current => React.useState(() => ({ current }))[0],
  useCallback: fn => fn, useReducer: () => [0, () => {}], useEffect: fn => effects.push(fn),
};
const deps = new Proxy({
  react: panelReact, "react-dom": { createPortal: node => node },
  "./modHubPresets": { ...hub, useModHub: Object.assign(select => select(hub.useModHub.getState()), hub.useModHub) },
  "./doomBossCoop": boss, "./sndMatch": snd, "./mpCombatRules": combat,
}, { get: (own, key) => own[key] ?? (key.startsWith("react/") ? undefined : stubs) });
const { DoomBossCoopPanel } = load("play/DoomBossCoopPanel.tsx", deps);
const { SndMatchPanel } = load("play/SndMatchPanel.tsx", deps);
const state = hub.useModHub.getState();
state.patchConfig({ mobs: { boss: { wingman: true } }, combat: {
  sndMap: "hijacked", sndRules: { teamSize: 2, roundsToWin: 7 }, skillPreset: "agility", bulletsToKillBody: 8,
} });
slots = []; cursor = 0;
const first = DoomBossCoopPanel({});
const fight = slots[0].current;
assert.ok(fight.player(boss.WINGMAN_ID));
assert.ok(nodes(first).some(n => n.type === "Switch" && n.props.checked));
assert.doesNotMatch(read("play/DoomBossCoopPanel.tsx"), /window.addEventListener\("pointermove"/);
state.patchConfig({ mobs: { boss: { wingman: false } } });
cursor = 0; effects.length = 0;
DoomBossCoopPanel({});
effects[0]();
assert.equal(slots[0].current, fight);
assert.ok(!fight.player(boss.WINGMAN_ID));
slots = []; cursor = 0;
SndMatchPanel({});
assert.equal(slots[2], "hijacked");
assert.equal(slots[3].teamSize, 2);
assert.equal(slots[3].roundsToWin, 7);
assert.equal(slots[3].plantMs, snd.DEFAULT_SND_RULES.plantMs);
assert.equal(slots[4].bulletsToKillBody, 8);
assert.deepEqual(slots[4].skill, combat.SKILL_PRESETS.agility);
console.log("PASS sandbox dock, boss wingman, S&D rules, upright forward rings and hidden NoteMass");

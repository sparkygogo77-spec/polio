#!/usr/bin/env node
/**
 * SPELL TRAINER in the sandbox: the rules by the numbers, then the real lab dock pressed in jsdom.
 *
 *   1. spells: three dials and the shape set hit, cost and effect; skills change them; a new student cannot craft a master's spell;
 *   2. three trees: needs, levels, points and coins hold; unlearning gives every point back; every skill can be reached and does something;
 *   3. each villager talks, teaches, drills and remembers; what is saved reads back the same, and a tampered save is put right;
 *   4. the panel is fetched when its chip is pressed, opens over the sandbox, works end to end, and is as you left it when it reopens.
 *
 * No server needed. Run: node tests/spell-trainer-mount.mjs
 * Covers: src/features/play/SandboxLabs.tsx, src/features/hub/uiStudio/SpellTrainerPanel.tsx, src/features/hub/uiStudio/spellTrainerLayout.ts
 */
import "./lib/node-ts.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import { JSDOM } from "jsdom";

const T = await import("../src/features/hub/uiStudio/spellTrainerLayout.ts");
let passed = 0;
const test = async (name, fn) => { await fn(); passed++; console.log("  ok   " + name); };
const always = () => 0;
/** Practise until this level, resting when spent. */
const grow = (s, level) => { for (let i = 0; i < 5000 && s.level < level; i++) s = T.talk(s, i % 2 ? "sword" : "wizard", "drill", always); return s; };
const master = () => { let s = { ...grow(T.newStudent(), T.MAX_LEVEL), coins: 99999, points: 99 }; for (let i = 0; i < 60; i++) for (const n of T.SKILLS) s = T.learn(s, n.id); return s; };

await test("a spell's dials and shape set what it does, and skills change it", () => {
  const s = T.newStudent(), base = { id: "x", school: "frost", name: "X", shape: "bolt", power: 2, reach: 2, hold: 2 }, n = T.spellNumbers(s, base);
  assert.ok(T.spellNumbers(s, { ...base, power: 4 }).hit > n.hit && T.spellNumbers(s, { ...base, power: 4 }).cost > n.cost);
  assert.ok(T.spellNumbers(s, { ...base, reach: 4 }).metres > n.metres && T.spellNumbers(s, { ...base, hold: 4 }).lasts > n.lasts);
  assert.ok(T.spellNumbers(s, { ...base, shape: "wall" }).hit < n.hit);
  const wise = { ...s, ranks: { cold_focus: 3, thrift: 3, lantern_focus: 3 } }, w = T.spellNumbers(wise, base);
  assert.ok(w.hit > n.hit && w.cost < n.cost && w.lasts > n.lasts);
  assert.equal(T.spellNumbers(wise, { ...base, school: "fire" }).hit, T.spellNumbers(s, { ...base, school: "fire" }).hit, "Cold Focus is for frost only");
});
await test("crafting: kept, edited, removed; too strong or too many is refused", () => {
  let s = T.newStudent();
  const mine = { ...T.blankSpell(s, "fire"), name: "  Sun Drop ", power: 3 };
  s = T.saveSpell(s, mine);
  assert.deepEqual(s.spells.map((x) => x.name), ["Ice Lance", "Ember Fan", "Sun Drop"]);
  assert.equal(T.saveSpell(s, { ...mine, power: 5, reach: 5, hold: 5 }), s, "a master's spell needs a master");
  s = T.saveSpell(s, { ...mine, shape: "burst" }); assert.equal(s.spells.length, 3); assert.equal(s.spells[2].shape, "burst");
  while (s.spells.length < T.MAX_SPELLS) s = T.saveSpell(s, T.blankSpell(s, "frost"));
  assert.equal(new Set(s.spells.map((x) => x.id)).size, T.MAX_SPELLS);
  assert.equal(T.saveSpell(s, T.blankSpell(s, "frost")), s);
  assert.equal(T.removeSpell(s, "s1").spells.length, T.MAX_SPELLS - 1);
});
await test("casting spends mana, hurts the dummy and teaches; frost slows, fire burns on", () => {
  const s = T.newStudent(), a = T.castSpell(s, "s1");
  assert.ok(a.s.mana < s.mana && a.s.dummy.hp < s.dummy.hp && a.s.dummy.chill > 0 && a.s.xp > 0 && a.s.coins > s.coins);
  const b = T.castSpell(a.s, "s2"); assert.ok(b.s.dummy.burn > 0);
  const dry = T.castSpell({ ...s, mana: 1 }, "s1"); assert.equal(dry.s.mana, 1); assert.match(dry.said, /needs \d+ mana/);
  const hot = { ...s, dummy: { hp: 200, chill: 0, burn: 5 } }, shock = { ...hot, ranks: { thermal_shock: 2 } };
  assert.ok(T.castSpell(shock, "s1").s.dummy.hp < T.castSpell(hot, "s1").s.dummy.hp);
});
await test("the trees: Wizard, Sword and Gunsmith, two skills in each of three tiers, needs that exist and come first", () => {
  for (const t of ["wizard", "sword", "gunsmith"]) for (const tier of [1, 2, 3]) assert.equal(T.SKILLS.filter((n) => n.tree === t && n.tier === tier).length, 2, `${t} ${tier}`);
  for (const n of T.SKILLS) for (const x of n.needs) assert.ok(T.SKILL_BY_ID[x].tree === n.tree && T.SKILL_BY_ID[x].tier < n.tier, `${n.id} needs ${x}`);
  const s = T.newStudent();
  assert.match(T.whyNot(s, "riposte"), /Learn Guard Stance first/);
  assert.match(T.whyNot({ ...s, ranks: { guard_stance: 1 } }, "riposte"), /Needs level 3/);
  assert.match(T.whyNot({ ...s, points: 0 }, "footwork"), /No skill points/);
  assert.match(T.whyNot({ ...s, coins: 0 }, "footwork"), /coins/);
  assert.equal(T.learn(s, "whirlwind"), s);
});
await test("learning costs a point and coins, trust makes the next lesson cheaper, and unlearning gives the points back", () => {
  const s = { ...grow(T.newStudent(), 8), coins: 5000 }, price = T.lessonCost(s, "footwork"), a = T.learn(s, "footwork");
  assert.deepEqual([a.points, a.coins, a.ranks.footwork, a.bonds.sword.trust], [s.points - 1, 5000 - price, 1, 1]);
  assert.ok(T.lessonCost(a, "guard_stance") < T.lessonCost(s, "guard_stance"));
  const back = T.unlearn(T.learn(a, "cross_cut"), "sword");
  assert.deepEqual([back.points, back.ranks], [s.points, {}]);
});
await test("every skill can be fully learned and every one changes something", () => {
  const m = master();
  for (const n of T.SKILLS) assert.equal(T.rank(m, n.id), n.max, n.id);
  const s = { ...grow(T.newStudent(), 8), mana: 500, dummy: { hp: 200, chill: 30, burn: 3 } };
  const feel = (x) => JSON.stringify([T.maxMana(x), T.lessonCost(x, "footwork"), ["s1", "s2"].map((id) => [T.spellNumbers(x, x.spells.find((y) => y.id === id)), { ...T.castSpell(x, id).s, ranks: 0 }]), ["sword", "gunsmith"].map((t) => [0, 0.52, 0.6].map((v) => ({ ...T.runDrill(x, t, () => v).s, ranks: 0 })))]);
  for (const n of T.SKILLS) assert.notEqual(feel({ ...s, ranks: { [n.id]: n.max } }), feel({ ...s, ranks: {} }), `${n.id} does nothing`);
});
await test("each villager greets, advises, teaches only their own craft, drills, and remembers what they said", () => {
  for (const t of T.TREE_IDS) {
    let s = T.newStudent();
    assert.equal(T.lineOf(s, t), T.TREES[t].hello);
    const say = T.talkChoices(s, t);
    assert.ok(say.some((c) => c.id.startsWith("learn:") && !c.off) && say.some((c) => c.id === "drill") && say.some((c) => c.id === "advice"));
    s = T.talk(s, t, "drill", always); assert.match(T.lineOf(s, t), /damage|hits|target/); assert.ok(s.xp > 0);
    s = T.talk(s, t, "advice"); assert.match(T.lineOf(s, t), /ready for it now/);
    s = T.talk(s, t, say[0].id); assert.equal(T.rank(s, say[0].id.slice(6)), 1);
    const other = T.SKILLS.find((n) => n.tree !== t && n.tier === 1);
    const no = T.talk(s, t, `learn:${other.id}`); assert.equal(T.rank(no, other.id), 0); assert.match(T.lineOf(no, t), /do not teach/);
    assert.equal(T.talk(s, t, "nonsense"), s);
  }
  const s = grow(T.newStudent(), 3); assert.ok(s.points === 4 && s.level === 3);
});
await test("what is saved reads back the same; a broken or cheated save is put right", () => {
  const m = T.talk(T.learn({ ...grow(T.newStudent(), 6), coins: 500 }, "cold_focus"), "gunsmith", "drill", always);
  assert.deepEqual(T.readStudent(JSON.stringify(m)), m);
  for (const bad of [null, "", "{", "[]", "7", '{"v":9}']) assert.deepEqual(T.readStudent(bad), T.newStudent());
  const cheat = T.readStudent(JSON.stringify({ v: 1, level: 1, points: 999, coins: 1e12, ranks: { whirlwind: 3, footwork: 3, constructor: 5 }, spells: [{ id: "a", school: "ice" }, { id: "b", school: "fire", shape: "bolt", power: 99, name: 7 }, null], bonds: { sword: { trust: 40, said: 3 } }, slots: { frost: [{ id: "f", school: "frost", label: 4 }, { id: "f", school: "frost" }], visit: 5 } }));
  assert.deepEqual([cheat.points, cheat.ranks, cheat.coins, cheat.bonds.sword], [0, { footwork: 2 }, 99999, { trust: 5, said: "" }]);
  assert.deepEqual([cheat.spells.length, cheat.spells[0].power, cheat.slots.frost.length, cheat.slots.visit.schoolFocus], [1, 5, 1, "mixed"]);
});

/* ── the real dock ── */
await test("the trainer's code is fetched on demand, not with the sandbox", () => {
  const src = fs.readFileSync(new URL("../src/features/play/SandboxLabs.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(src, /^import .*SpellTrainerPanel/m);
  assert.match(src, /import\("\.\.\/hub\/uiStudio\/SpellTrainerPanel"\)/);
});
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "@site") spec = new URL("../site.config.ts", import.meta.url).href;
    if (spec.startsWith("next/")) spec += ".js";
    return next(spec, ctx);
  },
  load(url, ctx, next) {
    if (/^file:.*\/src\/.*\.json$/.test(url)) {
      const text = fs.readFileSync(new URL(url), "utf8");
      return { format: "module", source: `export default ${text};`, shortCircuit: true };
    }
    return next(url, ctx);
  },
});
const { window } = new JSDOM("<main></main>", { pretendToBeVisual: true, url: "http://localhost" });
for (const k of ["document", "localStorage", "HTMLElement", "HTMLDetailsElement", "HTMLFormElement", "HTMLInputElement", "HTMLButtonElement", "Element", "Node", "NodeFilter", "DocumentFragment", "MutationObserver", "CustomEvent", "Event", "KeyboardEvent", "StorageEvent", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame"]) globalThis[k] = window[k];
globalThis.window = window; globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.ResizeObserver = window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
const React = (await import("react")).default, { act, createElement: h } = await import("react"), { createRoot } = await import("react-dom/client");
void React;
const { SandboxLabs } = await import("../src/features/play/SandboxLabs.tsx");
const $ = (s) => window.document.querySelector(s), all = (s) => [...window.document.querySelectorAll(s)];
const click = (el) => act(async () => { assert.ok(el, "nothing to press"); el.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, button: 0 })); el.click(); });
const tab = (name) => click(all('[role="tab"]').find((t) => t.textContent === name));
const type = (el, v) => act(async () => { Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(el, v); el.dispatchEvent(new window.Event("input", { bubbles: true })); });
const root = createRoot($("main"));
const openTrainer = async () => { await click($('[data-lab="spellTrainer"]')); for (let i = 0; i < 100 && !$("[data-spell-trainer]"); i++) await act(async () => { await new Promise((r) => setTimeout(r, 20)); }); assert.ok($("[data-spell-trainer]"), "the panel opens"); };
await act(async () => root.render(h(SandboxLabs, { kit: null })));

await test("its chip opens it over the sandbox, on the villager, with four named tabs", async () => {
  assert.equal($("[data-spell-trainer]"), null);
  await openTrainer();
  assert.equal($("[data-spell-trainer]").parentElement, window.document.body);
  assert.deepEqual(all('[role="tab"]').map((t) => t.textContent), ["Trainers", "Craft spells", "Skill trees", "Layouts"]);
  assert.match($("[data-npc-line]").textContent, /left candle/);
});
await test("talk: a drill earns xp, a lesson is learned, and another villager has their own line", async () => {
  await click($('[data-say="drill"]')); assert.match($("[data-npc-line]").textContent, /Ice Lance hits for/);
  await click($('[data-say="learn:cold_focus"]')); assert.match($("[data-npc-line]").textContent, /Cold Focus, rank 1/);
  await click($('[data-teacher="gunsmith"]')); assert.match($("[data-npc-line]").textContent, /If it rattles/);
  await click($('[data-say="drill"]')); assert.match($("[data-npc-line]").textContent, /of 5 on target/);
});
await test("craft: name a fire spell, keep it, cast it at the dummy", async () => {
  await tab("Craft spells"); await click($('[data-new-spell="fire"]'));
  assert.ok($("[data-cast-spell]").disabled, "not until it is kept");
  await type($('input[aria-label="Spell name"]'), "Sun Drop"); await click($('[data-shape="burst"]')); await click($("[data-save-spell]"));
  assert.ok(all("[data-spell]").some((b) => b.textContent === "Sun Drop"));
  await click($("[data-cast-spell]")); assert.match($("[data-spell-trainer]").textContent, /Sun Drop hits for \d+/);
});
await test("skill trees: ranks show, a locked skill says why, keys typed here never reach the game", async () => {
  await tab("Skill trees"); await click($('[data-teacher="wizard"]'));
  assert.equal($('[data-skill="cold_focus"]').dataset.rank, "1");
  assert.match($('[data-skill="thermal_shock"] button').textContent, /Learn Deep Well and Thrift first/);
  let leaked = 0; const on = () => { leaked++; }; window.addEventListener("keydown", on);
  await act(async () => { $('[data-skill="cold_focus"] button').dispatchEvent(new window.KeyboardEvent("keydown", { key: "w", bubbles: true })); });
  window.removeEventListener("keydown", on); assert.equal(leaked, 0);
});
await test("closed and opened again, everything is as it was left; Layouts still goes to UI Studio", async () => {
  const kept = JSON.parse(window.localStorage.getItem(T.STUDENT_KEY));
  await click($('[aria-label="Close trainer"]')); assert.equal($("[data-spell-trainer]"), null);
  await openTrainer();
  assert.match($("[data-npc-line]").textContent, /Cold Focus, rank 1/);
  assert.equal($("[data-student-coins]").dataset.studentCoins, String(kept.coins));
  assert.ok(kept.spells.some((x) => x.name === "Sun Drop" && x.shape === "burst"));
  await tab("Layouts"); await click(all("button").find((b) => b.textContent === "Add Slot"));
  assert.equal(JSON.parse(window.localStorage.getItem(T.STUDENT_KEY)).slots.frost.length, 4);
  await click(all("button").find((b) => b.textContent === "Open in UI Studio"));
  assert.equal($("[data-spell-trainer]"), null);
  assert.equal($('[data-lab="uiStudio"]').getAttribute("aria-pressed"), "true");
});
await act(async () => root.unmount());
window.close();
console.log(`All ${passed} checks passed.`);
process.exit(0);

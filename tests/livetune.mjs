// 🎛 LIVETUNE: the registry (no server). node tests/livetune.mjs
// Covers: src/features/tune/registry.ts
import * as R from "../src/features/tune/registry.ts";

let fails = 0;
const ok = (c, m) => { console.log(`${c ? "ok  " : "FAIL"} ${m}`); if (!c) fails++; };
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m }; };

R.clearForTests();
const box = { sight: 1, mood: "calm", on: true };
R.registerSettings([
  { key: "senses.sight", label: "Sight range", group: "Senses", kind: "number", min: 0, max: 5, step: 0.05, def: 1, owner: "x", get: () => box.sight, set: (v) => { box.sight = v; } },
  { key: "creature.mood", label: "Mood", group: "Creature", kind: "choice", choices: [{ value: "calm", label: "Calm" }, { value: "enraged", label: "Enraged" }], def: "calm", owner: "x", get: () => box.mood, set: (v) => { box.mood = v; } },
  { key: "world.shaders", label: "Sun", group: "World", kind: "toggle", def: true, owner: "x", get: () => box.on, set: (v) => { box.on = v; } },
]);
const store = mem();
R.bindScope("view-a", store);

let r = R.change("senses.sight", 9, "🎛 LIVETUNE");
ok(r.ok && box.sight === 5, "1 a change clamps to the range and reaches the owner");
ok(R.history().at(-1).who === "🎛 LIVETUNE", "2 the change is logged with who made it");
ok(!R.change("creature.mood", "sleepy").ok && box.mood === "calm", "3 a value that doesn't fit is refused");
R.change("creature.mood", "enraged"); R.change("world.shaders", false);
ok(R.changed().length === 3, "4 changed() lists the three");
R.undo(); ok(box.on === true, "5 undo puts the last change back");
R.redo(); ok(box.on === false, "6 redo puts it on again");
R.reset("senses.sight"); ok(box.sight === 1, "7 reset restores the default");
ok(JSON.parse(store.m.get(R.scopeKey("view-a"))).world?.shaders === undefined && JSON.parse(store.m.get(R.scopeKey("view-a")))["world.shaders"] === false, "8 kept per sandbox under its key");
R.bindScope("view-b"); ok(Object.keys(R.keptNow()).length === 0, "9 another sandbox keeps nothing of the first");
box.on = true; box.mood = "calm"; R.bindScope("view-a"); ok(box.on === false && box.mood === "enraged", "10 reopening the first puts its values back");
ok(R.search("sun").length === 1 && R.search("").length === 3, "11 search by words");
R.resetAll(); ok(R.changed().length === 0, "12 reset all");
console.log(fails ? `${fails} failed` : "all green");
process.exit(fails ? 1 : 0);

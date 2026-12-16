#!/usr/bin/env node
/**
 * 🪟 SANDFACE (J, 13 Dec 2026), the rules, with no page: slot 9 is gone, a gun is an item, the models list sorts, moves and
 * hides baked twins, names are readable, and the overlap check knows the middle of the view.
 *   node --experimental-strip-types tests/sandface.mjs
 */
import { SLOTS, controlOfCode } from "../src/features/play/hotbar.ts";
import { isItem } from "../src/features/creatures/behave.ts";
import { moveKind, newestRounds, plainName, readSorting, sorted, withoutTwins } from "../src/features/models/modelGrid.ts";
import { START, roundTimesOf, versionOf } from "../src/features/version/version.ts";
import { inCentre } from "./lib/no-overlap.mjs";
import { checker } from "./header-lib.mjs";
const { check, done } = checker();
/* 🧠 SIMFABLE: the hotbar is items only now (1-9); 0 is still the key that leaves Play. */
check("1. Old world is gone, 0 still leaves", !SLOTS.some((s) => s.control === "oldworld") && controlOfCode("Digit0") === "leave");
check("2. guns are items, animals are not", ["rn_deagle_2_C", "gundepth_Q", "gun1911b_F", "an94_A", "desert eagle"].every((n) => isItem(n)) && !["Bald eagle", "croc", "Titanoboa"].some((n) => isItem(n)));
const s0 = readSorting("not json"), s1 = moveKind(s0, "Guns", "Mobs"), s2 = moveKind(s0, "Mobs", "Items");
check("3. a group dropped on another takes its place, either way", s1.order.join() === "Guns,Mobs,Items" && s2.order.join() === "Guns,Items,Mobs", `${s1.order} / ${s2.order}`);
const rows = sorted([{ id: "a" }, { id: "b" }], { ...s0, moved: { b: "Items" } }, () => "Mobs");
check("4. a model he moved stays where he put it, empty groups stay", rows.length === 3 && rows[0].items[0].id === "a" && rows[2].items[0].id === "b");
check("5. baked twins leave; a baked file with no other stays", withoutTwins([{ path: "x/k.glb" }, { path: "x/k.baked.glb" }, { path: "x/m.baked.glb" }]).map((x) => x.path).join() === "x/k.glb,x/m.baked.glb");
check("6. names are readable", plainName("rn_deagle_2_C") === "Desert Eagle 2 · C" && plainName("gundepth_Q.baked") === "Pistol · Q" && plainName("Croc") === "Croc", [plainName("rn_deagle_2_C"), plainName("gundepth_Q.baked")].join(" / "));
const view = { x: 0, y: 0, width: 900, height: 600 };
check("7. the middle check finds a centred panel and passes an edge one", inCentre([{ name: "m", x: 400, y: 250, w: 100, h: 100 }], view).length === 1 && !inCentre([{ name: "e", x: 0, y: 0, w: 290, h: 600 }], view).length);
const after = (h) => ({ at: new Date(Date.parse(START.at) + h * 3600e3).toISOString() }), times = roundTimesOf([{ at: "2026-12-01T00:00:00Z" }, after(1), after(2), {}]);
check("8. the version starts at 1.1.1; a merge raises the second number, a round the third, up to 999", versionOf(START.updates) === "1.1.1" && versionOf(START.updates + 2, times) === "1.3.3" && versionOf(START.updates, times, Date.parse(START.at) + 5400e3) === "1.1.2" && versionOf(START.updates, Array(2000).fill(after(1).at)) === "1.1.999");
const nr = newestRounds([{ name: "rn_deagle_1_A" }, { name: "rn_deagle_2_C" }, { name: "rn_deagle_2_B" }, { name: "gundepth_Q" }]);
check("9. only the newest round stays, the replaced one is still reachable", nr.now.map((x) => x.name).join() === "rn_deagle_2_C,rn_deagle_2_B,gundepth_Q" && nr.old.length === 1);
done();

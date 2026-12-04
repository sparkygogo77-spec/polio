/**
 * 🎒 LOADOUT: the create-a-class menu's state (`src/features/loadout/menu.ts`) and its made-up catalogue.
 *
 *   node tests/loadout-menu.mjs
 */
import * as m from "../src/features/loadout/menu.ts";
import { DEMO } from "../src/features/loadout/demo.ts";

let failed = 0;
const check = (name, ok) => {
  if (!ok) failed++;
  console.log(`${ok ? "  ok  " : " FAIL "} ${name}`);
};
const cat = DEMO;
let s = m.initMenu(cat);

check("five classes, seven sockets each", s.classes.length === 5 && Object.keys(s.classes[0].picks).length === 7);
check("two gear sockets start with different items", s.classes[0].picks.gear1.item !== s.classes[0].picks.gear2.item);
s = m.move(cat, s, -1);
check("up from the top wraps, and the slot follows", s.cursor === 4 && s.slot === 4);
s = m.jumpSlot(s, 1);
check("a number key jumps to a slot", s.slot === 1 && s.cursor === 1);
s = m.enter(cat, s);
check("enter opens the sockets", s.level === "sockets" && s.cursor === 0);
s = m.enter(cat, s);
check("enter opens the items of that socket", s.level === "items" && m.rowCount(cat, s) === m.itemsFor(cat, "primary").length);
s = m.move(cat, s, 1);
check("the cursor item is previewed", m.preview(cat, s).item.id === m.itemsFor(cat, "primary")[1].id);
s = m.enter(cat, s);
check("picking a weapon leads to attachments", s.level === "attach" && s.classes[1].picks.primary.item === m.itemsFor(cat, "primary")[1].id);
for (let i = 0; i < 4; i++) s = m.enter(cat, m.point(cat, s, i));
check("a fourth attachment is refused and said", s.classes[1].picks.primary.attachments.length === 3 && s.note !== "");
s = m.enter(cat, m.point(cat, s, 0));
check("pressing a fitted one takes it off", s.classes[1].picks.primary.attachments.length === 2);
check("the breadcrumb has four steps", m.crumbs(cat, s).length === 4);
s = m.back(cat, s);
check("back goes to the items, on the one held", s.level === "items" && s.cursor === 1);
s = m.backTo(cat, s, "slots");
check("a breadcrumb goes straight back", s.level === "slots" && s.cursor === 1);
check("back at the top stays", m.back(cat, s) === s);

s = m.enter(cat, s);
s = m.enter(cat, m.point(cat, s, 2));
const [g1, g2] = [s.classes[1].picks.gear1.item, s.classes[1].picks.gear2.item];
s = m.enter(cat, m.point(cat, s, m.itemsFor(cat, "gear").findIndex((i) => i.id === g2)));
check("picking the other gear socket's item swaps them", s.classes[1].picks.gear1.item === g2 && s.classes[1].picks.gear2.item === g1);
check("gear has no attachments: back at the sockets", s.level === "sockets");

s = m.rename(s, 1, "  Night shift  ");
const back = m.restore(cat, m.serialise(s));
check("selection survives serialise and restore", JSON.stringify(back.classes) === JSON.stringify(s.classes) && back.slot === 1);
check("a renamed class keeps its name", back.classes[1].name === "Night shift");
check("rubbish restores to a fresh menu", m.restore(cat, "{nope").classes[0].name === "Class 1");
const bad = JSON.parse(m.serialise(s));
bad.classes[0].picks.primary = { item: "gone", attachments: ["x"] };
check("an item the catalogue lost falls back", m.restore(cat, JSON.stringify(bad)).classes[0].picks.primary.item === m.initMenu(cat).classes[0].picks.primary.item);

console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);

#!/usr/bin/env node
/**
 * 🧠 SIMFABLE (no server): the simulator's hotbar holds only items (no Dark Lantern coming up by itself), number keys
 * never hand control to the lantern, Mark up is its own key (M) that holds the world still while you can still walk,
 * and the 1-10 rail stops at 1.
 *   node tests/simfable.mjs
 * Red on base: SLOTS had controls (2 was Mark up) and 1 cycled to the next item, the lantern first.
 */
import { readFileSync } from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const B = await import("../src/features/play/hotbar.ts");
const src = (f) => readFileSync(f, "utf8");

{
  const b = new B.Hotbar();
  const seen = [];
  for (let i = 0; i < 9; i++) { b.press(0); seen.push(b.held.id); }
  check("1. Pressing 1 again and again keeps the same item (never cycles to the Dark Lantern)", new Set(seen).size === 1 && !seen[0].startsWith("dark_lantern"), seen.join(","));
  const lanternSlot = b.slots.findIndex((x) => x && x.startsWith("dark_lantern"));
  check("2. The Dark Lantern is in one slot only, the last one, never the first", lanternSlot === 8 && b.slots.filter((x) => x && x.startsWith("dark_lantern")).length === 1, `slot ${lanternSlot + 1}`);
  check("3. Every slot is an item or empty; no controls in the hotbar", B.SLOTS.every((s) => s.control === "item") && b.slots.every((x) => x === null || B.ITEMS.some((i) => i.id === x)), b.slots.join(","));
}
{
  const b = new B.Hotbar();
  b.press(1);
  const power = b.held;
  b.nextPower();
  check("4. With a Doom power in hand, the hand holds it (not the lantern); R swaps power in the same slot", power.kind === "power" && b.held.kind === "power" && b.held.id !== power.id && b.selected === 1, `${power.id} -> ${b.held.id}`);
  const slot = b.give({ id: "test_gun", label: "Test gun", kind: "gun", url: "/models/x.glb" });
  const kept = b.held.id;
  check("5. A picked-up item goes into the first empty slot and does not change what is in hand", slot === 6 && b.slots[6] === "test_gun" && kept === b.held.id, `slot ${slot + 1}`);
  b.pick("test_gun");
  const out = b.takeOut();
  check("6. Taking it in hand picks its slot; dropping (Q) empties that slot", out?.id === "test_gun" && b.slots[6] === null && b.held.kind === "hand", `${out?.id} slots ${b.slots.join(",")}`);
}
{
  const keys = B.KEYS.map((k) => k.code);
  check("7. The controls are their own keys: M Mark up, F2 still, N rings, L shaders, G rig, Home back, 0 leave; none a hotbar key", B.controlOfCode("KeyM") === "markup" && B.controlOfCode("F2") === "still" && B.controlOfCode("Digit0") === "leave" && new Set(keys).size === keys.length && keys.every((c) => B.slotOfCode(c) < 0), keys.join(" "));
}
{
  const fly = src("src/features/models/fly.ts"), bar = src("src/features/models/ViewBar.tsx"), turn = src("src/features/models/stage/turn.ts"), kit = src("src/features/play/kit.ts");
  check("8. Number keys pick a slot; letter keys run controls (fly.ts controlOfCode → kit.control)", /controlOfCode\(e\.code\)/.test(fly) && /this\.kit!\.control\(ctl\)/.test(fly) && /control\(c: Exclude<Control, "item">\)/.test(kit) && !/this\.onControl\?\.\(c\)[\s\S]{0,40}return c;\n  }\n\n  \/\*\* Left/.test(kit));
  check("9. While Mark up is open you still walk (moves pass through), and M again ends it", /data-markup-layer[\s\S]{0,700}MOVE_KEYS\.has\(e\.code\)[\s\S]{0,200}this\.player\.press/.test(fly) && /KeyM"[\s\S]{0,80}control\("markup"\)/.test(fly) && /useMarkup\.getState\(\)\.on\) \{ closeMarkup\(\); return; \}/.test(bar));
  check("10. Held still, the Flyer still steps (only a replay holds you); a pause he had before Mark up stays after it", /flyer\.step\(this\.replaying \? 0 : dt/.test(turn) && /s\.paused = was/.test(bar));
}
{
  const rail = src("src/features/rounds/RateRail.tsx");
  const m = /PIP_H = (\d+), RAIL_H = ([^;]+);/.exec(rail);
  const railH = m ? Function(`const PIP_H=${m[1]};return ${m[2]}`)() : 0;
  check("11. The 1-10 rail is as tall as its face and ten buttons (no box under 1); the rest of its room catches no presses", railH > 250 && railH < 360 && /maxHeight: RAIL_H, pointerEvents: "auto"/.test(rail) && /\.\.\.style, pointerEvents: "none"/.test(rail) && !/maxHeight: 30/.test(rail), `rail ${railH}px`);
}
{
  const pb = src("src/features/play/PlayBar.tsx");
  check("12. Each hotbar slot draws its own item's icon (a power is a bolt, never the lantern)", /function ItemIcon/.test(pb) && /item\.kind === "power"\) return <Zap/.test(pb) && /data-slot-item=/.test(pb));
}
process.exit(done());

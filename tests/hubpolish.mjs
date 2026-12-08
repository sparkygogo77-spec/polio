#!/usr/bin/env node
/**
 * 🏠 HUBPOLISH (J, 6-7 Dec, Home's model cards): a polish icon per kind with a one-line prompt on the card (1a), every
 * card lit as in the game in sun (1b), the loop plays on hover of the whole card (1c), one icon per kind of thing with
 * colours, clickable to filter (2), and the look box without its description lines, the Trash inside it (3).
 *
 *   node tests/hubpolish.mjs          (Node only, no server)
 *
 * Red on base: src/features/hub/polish/ does not exist; the looks carry hint lines; the Trash sits above the look box.
 */
import fs from "node:fs";
import { checker } from "./header-lib.mjs";

const { check, done } = checker();
const read = (p) => { try { return fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8"); } catch { return ""; } };

let k = null, pl = null;
try { k = await import("../src/features/hub/polish/kinds.ts"); } catch (e) { check("0. The kinds exist", false, String(e.message).slice(0, 120)); }
try { pl = await import("../src/features/hub/polish/polishLine.ts"); } catch (e) { check("0. The polish line exists", false, String(e.message).slice(0, 120)); }
if (k) {
  const of = (name, path, kind = "Item") => k.kindOf({ name, kind, path });
  const lan = of("Nebula Lantern", "models_glb/nebula_lantern.glb"), red = of("Red Lantern", "lanterns_drill/red_lantern.glb");
  check("2a. Lanterns are one kind, with their colour", lan.kind === "lantern" && lan.colour === "nebula" && red.kind === "lantern" && red.colour === "red", JSON.stringify([lan, red]));
  check("2b. A drill in the lanterns folder is a construct, not a lantern (the folder is not the kind)", of("Blast Drill", "lanterns_drill/blast_drill.glb").kind === "construct");
  check("2c. Rings, forges, relics and creatures", of("Power Ring", "x/power_ring.glb").kind === "ring" && of("Ring Forge Port", "x/ring_forge_port.glb").kind === "forge" && of("Time Stone", "x/time_stone.glb").kind === "relic" && of("Spider", "creatures/spider/a.glb", "Creature").kind === "creature");
  check("2d. The battery is the lantern's (a red battery is a red lantern)", of("Red Battery", "red_battery_final/red_battery.glb").kind === "lantern");
  const list = [["Red Lantern"], ["Blue Lantern"], ["Red Battery"], ["Power Ring"]].map(([n]) => ({ name: n, kind: "Item" }));
  const counts = k.kindCounts(list);
  const lanRow = counts.find((c) => c.id === "lantern");
  check("2e. Counts per kind and per colour", lanRow?.n === 3 && lanRow.colours.find((c) => c.id === "red")?.n === 2 && counts.find((c) => c.id === "ring")?.n === 1, JSON.stringify(counts));
  check("2f. A kind (and a colour) filters; nothing chosen shows all", list.filter((m) => k.inGroup(m, { kind: "lantern", colour: "red" })).length === 2 && list.filter((m) => k.inGroup(m, { kind: null, colour: null })).length === 4);
}
if (pl) {
  check("1a-i. Three polish kinds: texture/detail/lines, animation smoothness, show the animations", pl.POLISH_KINDS.map((x) => x.id).join(",") === "texture,motion,anims" && pl.POLISH_KINDS.find((x) => x.id === "anims").prompt === false);
  const t = pl.polishText("texture", { name: "Nebula Lantern", path: "models_glb/nebula_lantern.glb" }, "Lanterns", " sharper rim lines ");
  check("1a-ii. The queued line names the kind, the model, its folder and J's words", t === "🏠 Polish · texture, detail and lines · Nebula Lantern (Lanterns, models_glb, models_glb/nebula_lantern.glb): sharper rim lines", t);
  check("1a-iii. A creature's folder is its own", pl.folderOf("creatures/spider/walk/spider_r2.glb") === "creatures/spider");
}

const page = read("src/features/hub/ModPage.tsx");
const look = read("src/features/hub/cardLook.ts");
const player = read("src/features/hub/CardPlayer.tsx");
const bar = read("src/features/hub/polish/PolishBar.tsx");
const sun = read("src/features/hub/polish/sun.ts");
check("3a. The looks carry no description lines", !/Thin edge|picture fills the card|warm lantern glow/.test(look + page));
const lookBar = page.slice(page.indexOf("<LookBar>"), page.indexOf("</LookBar>"));
check("3b. The Trash sits inside the look box (after Card size)", /data-hub-trash/.test(lookBar) && /Card size[^]{0,200}?\{children\}/.test(page));
check("1a-iv. Each card has the polish bar; Send is a say press to the coordinator", /<PolishBar /.test(page) && /lanes\/press[^]{0,80}?kind: "say"/.test(bar));
check("1b. Stills and the hover player draw in one sun rig with a ground shadow", /poseTile\(url, CARD_PX, SUN_TILE\)/.test(page) && /sunRig\(scene, root, box\)/.test(player) && /castShadow = true/.test(sun) && /ShadowMaterial/.test(sun));
check("1c. The whole card plays its loop on hover and freezes on leave (a pressed take keeps going)", /onPointerEnter=\{[^]{0,120}?hoverCard\(/.test(page) && /onPointerLeave=\{\(\) => leaveCard\(/.test(page) && /by === "hover"\) useCardPlay\.setState\([^]{0,120}?frozen: kept\(card\)/.test(player));
check("1c-ii. A model with no moves turns in the sun while hovered", /if \(!clips\.length\) \{ offset\.applyAxisAngle/.test(player));
check("2g. A kind badge on every card and the kind chips above the grid", /<KindBadge /.test(page) && /<KindBar /.test(page) && /inGroup\(/.test(page));

done();
